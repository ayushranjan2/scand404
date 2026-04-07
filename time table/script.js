// State Management
let tasks = JSON.parse(localStorage.getItem('tasks')) || [];
let exams = JSON.parse(localStorage.getItem('exams')) || [];
// Fix potentially broken exams without ID
exams.forEach(e => { if(!e.id) e.id = 'exam_' + Date.now() + Math.random().toString(36).substr(2, 5); });
let resources = JSON.parse(localStorage.getItem('resources')) || [];
let quickNotes = localStorage.getItem('quickNotes') || "";
let productivityData = JSON.parse(localStorage.getItem('productivityData')) || {};
let reminders = JSON.parse(localStorage.getItem('reminders')) || [];
let trackedEventId = localStorage.getItem('trackedEventId') || null;
let isDarkMode = localStorage.getItem('darkMode') === 'true';

let currentUserId = null;

function saveToFirestore() {
    // 1. Save Locally
    localStorage.setItem('tasks', JSON.stringify(tasks));
    localStorage.setItem('exams', JSON.stringify(exams));
    localStorage.setItem('resources', JSON.stringify(resources));
    localStorage.setItem('quickNotes', quickNotes);
    localStorage.setItem('productivityData', JSON.stringify(productivityData));
    localStorage.setItem('reminders', JSON.stringify(reminders));
    if (trackedEventId) localStorage.setItem('trackedEventId', trackedEventId);
    else localStorage.removeItem('trackedEventId');

    // 2. Save to Cloud if authenticated
    if (!currentUserId || !db) return;
    db.collection("users").doc(currentUserId).set({
        tasks, exams, resources, quickNotes, productivityData, reminders, trackedEventId
    }, { merge: true }).catch(err => console.error("Error saving to Firestore:", err));
}

// Auth and Init
if (!auth) {
    document.body.innerHTML = '<h2 style="padding:2rem;">Firebase Not Configured. Please check firebase-config.js</h2>';
} else {
    auth.onAuthStateChanged((user) => {
        const authBtn = document.getElementById('logout-btn');
        if (user) {
            currentUserId = user.uid;
            authBtn.textContent = 'Account (Log Out)';
            authBtn.onclick = () => {
                auth.signOut().then(() => window.location.reload());
            };
            
            db.collection("users").doc(currentUserId).get().then((doc) => {
                if (doc.exists) {
                    const data = doc.data();
                    // If cloud has data, override. Otherwise, keep whatever is local and push it.
                    if (data.tasks) tasks = data.tasks;
                    if (data.exams) exams = data.exams;
                    if (data.resources) resources = data.resources;
                    if (data.quickNotes !== undefined) quickNotes = data.quickNotes;
                    if (data.productivityData) productivityData = data.productivityData;
                    if (data.reminders) reminders = data.reminders;
                    if (data.trackedEventId !== undefined) trackedEventId = data.trackedEventId;
                    
                    saveToFirestore(); // sync local with new cloud pull
                }
                init(); // Start application after data loads
            }).catch(console.error);
        } else {
            currentUserId = null;
            authBtn.textContent = 'Log In / Register';
            authBtn.title = 'Create an account to save data across devices';
            authBtn.onclick = () => window.location.href = 'login.html';
            init(); // Start application strictly locally
        }
    });
}

// Productivity Helpers
function getTodayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function initProductivityToday() {
    const today = getTodayStr();
    if (!productivityData[today]) {
        productivityData[today] = { focusSessions: 0, completedTasks: 0 };
        saveProductivity();
    }
}

function saveProductivity() {
    saveToFirestore();
}

let productivityChart;

// Timer State
let timerInterval;
let timeLeft = 25 * 60; // 25 minutes in seconds
let isTimerRunning = false;

// Calendar State
let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();

// DOM Elements
const body = document.body;
const themeToggle = document.getElementById('theme-toggle');
const dateHeader = document.getElementById('current-date-header');
const taskForm = document.getElementById('task-form');
const taskInput = document.getElementById('task-input');
const taskList = document.getElementById('task-list');
const examForm = document.getElementById('exam-form');
const examNameInput = document.getElementById('exam-name');
const examDateInput = document.getElementById('exam-date');
const examList = document.getElementById('exam-list');
const timerDisplay = document.getElementById('timer-display');
const btnStart = document.getElementById('timer-start');
const btnPause = document.getElementById('timer-pause');
const btnReset = document.getElementById('timer-reset');
const timerSound = document.getElementById('timer-sound');
const modeBtns = document.querySelectorAll('.mode-btn');

const monthYearDisplay = document.getElementById('month-year-display');
const calendarGrid = document.getElementById('calendar-grid');
const btnPrevMonth = document.getElementById('prev-month');
const btnNextMonth = document.getElementById('next-month');
const trackingBanner = document.getElementById('tracking-banner');
const trackingText = document.getElementById('tracking-text');
const btnCancelTrack = document.getElementById('cancel-track-btn');

const reminderModal = document.getElementById('reminder-modal');
const reminderForm = document.getElementById('reminder-form');
const reminderTextInput = document.getElementById('reminder-text');
const reminderDateDisplay = document.getElementById('reminder-date-display');
const btnReminderCancel = document.getElementById('reminder-cancel');
let selectedReminderDatePattern = null;

const notesTextarea = document.getElementById('quick-notes');
const resourceForm = document.getElementById('resource-form');
const resourceTitleInput = document.getElementById('resource-title');
const resourceUrlInput = document.getElementById('resource-url');
const resourceList = document.getElementById('resource-list');

// Theme Management
function initTheme() {
    if (isDarkMode) body.classList.add('dark-mode');
    else body.classList.remove('dark-mode');
    updateThemeIcon();
}

themeToggle.addEventListener('click', () => {
    isDarkMode = !isDarkMode;
    localStorage.setItem('darkMode', isDarkMode);
    body.classList.toggle('dark-mode');
    updateThemeIcon();
    initChart(); // Recolor chart
});

function updateThemeIcon() {
    if (isDarkMode) {
        themeToggle.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="sun-icon"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>';
    } else {
        themeToggle.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="moon-icon"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
    }
}

// Date Header
function initDateHeader() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    dateHeader.textContent = new Date().toLocaleDateString(undefined, options);
}

// Daily Tasks Logic
function renderTasks() {
    taskList.innerHTML = '';
    tasks.forEach((task, index) => {
        const li = document.createElement('li');
        li.className = `list-item ${task.completed ? 'completed' : ''}`;
        li.innerHTML = `
            <label class="task-content">
                <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} onchange="toggleTask(${index})">
                <span class="task-text">${task.text}</span>
            </label>
            <button class="delete-btn" onclick="deleteTask(${index})" aria-label="Delete Task">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
            </button>
        `;
        taskList.appendChild(li);
    });
    saveTasks();
}

function toggleTask(index) {
    tasks[index].completed = !tasks[index].completed;
    
    initProductivityToday();
    if (tasks[index].completed) {
        productivityData[getTodayStr()].completedTasks++;
    } else {
        productivityData[getTodayStr()].completedTasks = Math.max(0, productivityData[getTodayStr()].completedTasks - 1);
    }
    saveProductivity();
    initChart();
    
    renderTasks();
}

function deleteTask(index) {
    if (tasks[index].completed) {
        initProductivityToday();
        productivityData[getTodayStr()].completedTasks = Math.max(0, productivityData[getTodayStr()].completedTasks - 1);
        saveProductivity();
        initChart();
    }
    tasks.splice(index, 1);
    renderTasks();
    renderCalendar(); // Update calendar indicators
}

taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = taskInput.value.trim();
    if (text) {
        tasks.push({ text, completed: false, date: new Date().toISOString().split('T')[0] });
        taskInput.value = '';
        renderTasks();
        renderCalendar();
    }
});

function saveTasks() {
    saveToFirestore();
}

// Exam Tracker Logic
function renderExams() {
    examList.innerHTML = '';
    
    // Sort exams by closest date
    exams.sort((a, b) => new Date(a.date) - new Date(b.date));
    
    const today = new Date();
    today.setHours(0,0,0,0);

    exams.forEach((exam, index) => {
        const examDate = new Date(exam.date);
        const timeDiff = examDate.getTime() - today.getTime();
        const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));
        
        let dateStr = examDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
        
        let urgentClass = '';
        let daysText = '';
        if (daysDiff < 0) {
            daysText = ' (Past)';
        } else if (daysDiff === 0) {
            daysText = ' (Today)';
            urgentClass = 'exam-urgent';
        } else {
            daysText = ` (${daysDiff} days left)`;
            if (daysDiff <= 7) {
                urgentClass = 'exam-urgent';
            }
        }

        const li = document.createElement('li');
        li.className = `list-item ${urgentClass}`;
        li.innerHTML = `
            <div class="exam-info">
                <span class="exam-title">${exam.name}</span>
                <span class="exam-meta"><strong>${dateStr}</strong> <span>${daysText}</span></span>
            </div>
            <div class="row">
                <button class="delete-btn" onclick="deleteExam(${index})" aria-label="Delete Exam">
                   <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                </button>
            </div>
        `;
        
        // Track Button Logic
        const trackBtn = document.createElement('button');
        trackBtn.className = 'btn-secondary';
        trackBtn.style.padding = '0.2rem 0.5rem';
        trackBtn.style.fontSize = '0.75rem';
        trackBtn.textContent = (trackedEventId === exam.id) ? 'Tracking' : 'Track';
        if (trackedEventId === exam.id) {
            trackBtn.style.backgroundColor = 'var(--text-secondary)';
            trackBtn.style.color = 'var(--surface-color)';
        }
        trackBtn.onclick = () => {
            if (trackedEventId === exam.id) trackedEventId = null;
            else trackedEventId = exam.id;
            saveToFirestore();
            renderExams();
            renderCalendar();
        };
        
        const rowDiv = li.querySelector('.row');
        rowDiv.insertBefore(trackBtn, rowDiv.firstChild);

        examList.appendChild(li);
    });
    saveExams();
}

function deleteExam(index) {
    if (exams[index].id === trackedEventId) {
        trackedEventId = null;
        saveToFirestore();
    }
    exams.splice(index, 1);
    renderExams();
    renderCalendar(); // Update calendar indicators
}

examForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = examNameInput.value.trim();
    const date = examDateInput.value;
    if (name && date) {
        exams.push({ id: 'exam_' + Date.now() + Math.random().toString(36).substr(2, 5), name, date });
        examNameInput.value = '';
        examDateInput.value = '';
        renderExams();
        renderCalendar();
    }
});

function saveExams() {
    saveToFirestore();
}

// Timer Logic
let currentTimerMode = 'focus';
const timerDurations = {
    focus: 25 * 60,
    shortBreak: 5 * 60,
    longBreak: 15 * 60
};

function setTimerMode(mode) {
    if (isTimerRunning) {
        if (!confirm("Timer is running. Are you sure you want to switch modes?")) return;
        pauseTimer();
    }
    
    currentTimerMode = mode;
    timeLeft = timerDurations[mode];
    
    // Update active button
    modeBtns.forEach(btn => {
        if (btn.dataset.mode === mode) btn.classList.add('active');
        else btn.classList.remove('active');
    });
    
    updateTimerDisplay();
}

modeBtns.forEach(btn => {
    btn.addEventListener('click', () => setTimerMode(btn.dataset.mode));
});

function updateTimerDisplay() {
    const minutes = Math.floor(timeLeft / 60).toString().padStart(2, '0');
    const seconds = (timeLeft % 60).toString().padStart(2, '0');
    timerDisplay.textContent = `${minutes}:${seconds}`;
    
    let modeLabel = 'Focus';
    if(currentTimerMode === 'shortBreak') modeLabel = 'Short Break';
    if(currentTimerMode === 'longBreak') modeLabel = 'Long Break';
    
    document.title = isTimerRunning ? `${minutes}:${seconds} • ${modeLabel}` : 'Day Scheduler • Minimal';
}

function startTimer() {
    if (isTimerRunning) return;
    isTimerRunning = true;
    timerInterval = setInterval(() => {
        timeLeft--;
        updateTimerDisplay();
        
        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            isTimerRunning = false;
            timerSound.play().catch(e=>console.log("Audio play failed:", e));
            timeLeft = timerDurations[currentTimerMode];
            updateTimerDisplay();
            
            if (currentTimerMode === 'focus') {
                // Record productivity only for focus sessions
                initProductivityToday();
                productivityData[getTodayStr()].focusSessions++;
                saveProductivity();
                initChart();
                alert("Focus session completed! Time for a break.");
            } else {
                alert("Break is over! Ready to focus?");
            }
        }
    }, 1000);
}

function pauseTimer() {
    clearInterval(timerInterval);
    isTimerRunning = false;
    updateTimerDisplay();
}

function resetTimer() {
    clearInterval(timerInterval);
    isTimerRunning = false;
    timeLeft = timerDurations[currentTimerMode];
    updateTimerDisplay();
}

btnStart.addEventListener('click', startTimer);
btnPause.addEventListener('click', pauseTimer);
btnReset.addEventListener('click', resetTimer);

// Calendar Logic
function renderCalendar() {
    calendarGrid.innerHTML = '';
    
    const date = new Date(currentYear, currentMonth, 1);
    const lastDay = new Date(currentYear, currentMonth + 1, 0).getDate();
    const firstDayIndex = date.getDay(); // 0 (Sun) to 6 (Sat)
    
    monthYearDisplay.textContent = date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    
    // Fill empty slots before first day
    for (let x = 0; x < firstDayIndex; x++) {
        const emptyDiv = document.createElement('div');
        emptyDiv.classList.add('calendar-day', 'empty');
        calendarGrid.appendChild(emptyDiv);
    }
    
    const today = new Date();
    const todayStr = getTodayStr();
    
    // Check tracked event
    let targetDateStr = null;
    let eventName = null;
    let targetDaysLeft = null;
    
    if (trackedEventId) {
        const trExam = exams.find(e => e.id === trackedEventId);
        if (trExam) {
            targetDateStr = trExam.date;
            eventName = trExam.name;
        }
    }
    
    if (targetDateStr) {
        const td = new Date(); td.setHours(0,0,0,0);
        const trd = new Date(targetDateStr + 'T00:00:00');
        const diff = Math.ceil((trd.getTime() - td.getTime()) / (1000 * 3600 * 24));
        targetDaysLeft = diff;
        
        trackingBanner.classList.remove('hidden');
        if (diff < 0) trackingText.textContent = `${eventName} has passed.`;
        else if (diff === 0) trackingText.textContent = `${eventName} is TODAY!`;
        else trackingText.textContent = `${diff} Days Left until ${eventName}`;
    } else {
        trackingBanner.classList.add('hidden');
    }
    
    btnCancelTrack.onclick = () => {
        trackedEventId = null;
        saveToFirestore();
        renderExams();
        renderCalendar();
    };

    // Fill days
    for (let i = 1; i <= lastDay; i++) {
        const dayDiv = document.createElement('div');
        dayDiv.classList.add('calendar-day');
        
        const currentIterDate = new Date(currentYear, currentMonth, i);
        const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
        
        if (i === today.getDate() && currentMonth === today.getMonth() && currentYear === today.getFullYear()) {
            dayDiv.classList.add('today');
        }
        
        dayDiv.textContent = i;
        dayDiv.title = "Click to add a reminder";
        dayDiv.onclick = () => openReminderModal(dateStr);
        
        // Apply Highlight Tracking Path
        if (targetDateStr && targetDaysLeft >= 0) {
            if (dateStr >= todayStr && dateStr <= targetDateStr) {
                dayDiv.classList.add('tracked-path');
            }
            if (dateStr === targetDateStr) {
                dayDiv.classList.add('tracked-target');
            }
        }
        
        // Add indicators
        const indicatorsDiv = document.createElement('div');
        indicatorsDiv.className = 'calendar-indicators';
        
        // Check for tasks
        const hasTasks = tasks.some(t => t.date === dateStr && !t.completed);
        if (hasTasks) {
            const taskDot = document.createElement('div');
            taskDot.classList.add('indicator', 'task');
            indicatorsDiv.appendChild(taskDot);
        }
        
        // Check for exams
        const hasExams = exams.some(e => e.date === dateStr);
        if (hasExams) {
            const examDot = document.createElement('div');
            examDot.classList.add('indicator', 'exam');
            indicatorsDiv.appendChild(examDot);
        }
        
        // Check for reminders
        const dayReminders = reminders.filter(r => r.date === dateStr);
        if (dayReminders.length > 0) {
            const remDot = document.createElement('div');
            remDot.classList.add('indicator', 'reminder');
            remDot.title = dayReminders.map(r => '• ' + r.text).join('\n'); // Show text on hover
            indicatorsDiv.appendChild(remDot);
        }
        
        dayDiv.appendChild(indicatorsDiv);
        calendarGrid.appendChild(dayDiv);
    }
}

btnPrevMonth.addEventListener('click', () => {
    currentMonth--;
    if (currentMonth < 0) {
        currentMonth = 11;
        currentYear--;
    }
    renderCalendar();
});

btnNextMonth.addEventListener('click', () => {
    currentMonth++;
    if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
    }
    renderCalendar();
});

// Reminder Modal Logic
function openReminderModal(dateStr) {
    selectedReminderDatePattern = dateStr;
    const dateObj = new Date(dateStr + 'T12:00:00'); // ensure local timezone doesn't shift the day preview
    reminderDateDisplay.textContent = dateObj.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
    reminderModal.classList.remove('hidden');
    reminderTextInput.focus();
}

reminderForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = reminderTextInput.value.trim();
    if (text && selectedReminderDatePattern) {
        reminders.push({
            id: 'rem_' + Date.now(),
            text: text,
            date: selectedReminderDatePattern
        });
        saveToFirestore();
        reminderTextInput.value = '';
        reminderModal.classList.add('hidden');
        renderCalendar();
        
        alert("Reminder saved! Hover over the purple dot on the calendar to see your note.");
    }
});

btnReminderCancel.addEventListener('click', () => {
    reminderModal.classList.add('hidden');
});

// Quick Notes Logic
function renderNotes() {
    notesTextarea.value = quickNotes;
}

notesTextarea.addEventListener('input', (e) => {
    quickNotes = e.target.value;
    saveToFirestore();
});

// Resources Logic
function renderResources() {
    resourceList.innerHTML = '';
    resources.forEach((resource, index) => {
        const li = document.createElement('li');
        li.className = 'list-item';
        li.innerHTML = `
            <div class="task-content">
                <a href="${resource.url}" target="_blank" rel="noopener noreferrer" class="resource-link">${resource.title}</a>
            </div>
            <button class="delete-btn" onclick="deleteResource(${index})" aria-label="Delete Resource">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
            </button>
        `;
        resourceList.appendChild(li);
    });
    saveToFirestore();
}

function deleteResource(index) {
    resources.splice(index, 1);
    renderResources();
}

resourceForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = resourceTitleInput.value.trim();
    let url = resourceUrlInput.value.trim();
    if (title && url) {
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            url = 'https://' + url;
        }
        resources.push({ title, url });
        resourceTitleInput.value = '';
        resourceUrlInput.value = '';
        renderResources();
    }
});

// Chart Logic
function initChart() {
    const canvas = document.getElementById('productivity-chart');
    if (!canvas) return; // Not ready yet
    const ctx = canvas.getContext('2d');
    
    initProductivityToday();
    const dates = Object.keys(productivityData).sort();
    
    // Show last 7 days optimally
    const displayDates = dates.slice(-7);
    const labels = displayDates.map(d => {
        const [y, m, day] = d.split('-');
        return `${m}/${day}`;
    });
    
    const focusData = displayDates.map(d => productivityData[d].focusSessions);
    const taskData = displayDates.map(d => productivityData[d].completedTasks);
    
    const textColor = isDarkMode ? '#ffffff' : '#111111';
    const gridColor = isDarkMode ? '#333333' : '#e5e5e5';
    const accentColor = isDarkMode ? '#ffffff' : '#000000';
    const softAccent = isDarkMode ? 'rgba(255, 255, 255, 0.4)' : 'rgba(0, 0, 0, 0.4)';

    Chart.defaults.color = textColor;
    Chart.defaults.font.family = "'Inter', sans-serif";

    if (productivityChart) {
        productivityChart.destroy();
    }

    productivityChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Tasks Completed',
                    data: taskData,
                    type: 'line',
                    borderColor: accentColor,
                    backgroundColor: accentColor,
                    borderWidth: 2,
                    tension: 0.3,
                    pointBackgroundColor: accentColor
                },
                {
                    label: 'Focus Sessions',
                    data: focusData,
                    backgroundColor: softAccent,
                    borderColor: softAccent,
                    borderWidth: 1,
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { precision: 0 },
                    grid: { color: gridColor }
                },
                x: {
                    grid: { display: false }
                }
            },
            plugins: {
                legend: { position: 'top' }
            }
        }
    });
}

// Init all
function init() {
    initTheme();
    initDateHeader();
    renderTasks();
    renderExams();
    renderCalendar();
    updateTimerDisplay();
    renderNotes();
    renderResources();
    initChart();
}

// init() is now handled by Firebase auth state change
