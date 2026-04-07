// Theme Management (Shared logic)
let isDarkMode = localStorage.getItem('darkMode') === 'true';
const body = document.body;
const themeToggle = document.getElementById('theme-toggle');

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
});

function updateThemeIcon() {
    if (isDarkMode) {
        themeToggle.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="sun-icon"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>';
    } else {
        themeToggle.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="moon-icon"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
    }
}
initTheme();

// Firebase Initialization Check
if (!auth) {
    document.getElementById('config-warning').style.display = 'block';
} else {
    // If already logged in, go to index.html
    auth.onAuthStateChanged((user) => {
        if (user) {
            window.location.href = 'index.html';
        }
    });
}

// UI State
let isSignUpMode = false;
const formTitle = document.getElementById('form-title');
const authForm = document.getElementById('auth-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const submitBtn = document.getElementById('submit-btn');
const toggleModeBtn = document.getElementById('toggle-auth-mode');
const authError = document.getElementById('auth-error');
const authSuccess = document.getElementById('auth-success');
const forgotPasswordContainer = document.getElementById('forgot-password-container');
const forgotPasswordLink = document.getElementById('forgot-password');
const googleLoginBtn = document.getElementById('google-login-btn');

toggleModeBtn.addEventListener('click', () => {
    isSignUpMode = !isSignUpMode;
    if (isSignUpMode) {
        formTitle.textContent = 'Create an Account';
        submitBtn.textContent = 'Sign Up';
        toggleModeBtn.innerHTML = 'Already have an account? <span>Log In</span>';
        forgotPasswordContainer.style.display = 'none';
    } else {
        formTitle.textContent = 'Welcome Back';
        submitBtn.textContent = 'Log In';
        toggleModeBtn.innerHTML = "Don't have an account? <span>Sign Up</span>";
        forgotPasswordContainer.style.display = 'block';
    }
    authError.style.display = 'none';
    authSuccess.style.display = 'none';
});

authForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!auth) {
        alert("Please configure Firebase in firebase-config.js first.");
        return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Please wait...";
    authError.style.display = 'none';
    authSuccess.style.display = 'none';

    if (isSignUpMode) {
        auth.createUserWithEmailAndPassword(email, password)
            .then((userCredential) => {
                // Initial data structure setup in Firestore
                const user = userCredential.user;
                db.collection("users").doc(user.uid).set({
                    tasks: [],
                    exams: [],
                    resources: [],
                    quickNotes: "",
                    productivityData: {},
                    reminders: [],
                    trackedEventId: null
                }).then(() => {
                    window.location.href = 'index.html';
                }).catch(err => {
                    console.error("Error setting up user data:", err);
                    window.location.href = 'index.html'; // Fallback
                });
            })
            .catch((error) => {
                showError(error.message);
            });
    } else {
        auth.signInWithEmailAndPassword(email, password)
            .then((userCredential) => {
                window.location.href = 'index.html';
            })
            .catch((error) => {
                showError("Invalid email or password.");
            });
    }
});

// Google Login Handler
googleLoginBtn.addEventListener('click', () => {
    if (!auth) {
        alert("Please configure Firebase in firebase-config.js first.");
        return;
    }
    
    const provider = new firebase.auth.GoogleAuthProvider();
    auth.signInWithPopup(provider)
        .then((result) => {
            const user = result.user;
            // Initialize data structure if first time logging in through Google
            db.collection("users").doc(user.uid).get().then(doc => {
                if (!doc.exists) {
                    db.collection("users").doc(user.uid).set({
                        tasks: [],
                        exams: [],
                        resources: [],
                        quickNotes: "",
                        productivityData: {},
                        reminders: [],
                        trackedEventId: null
                    }, { merge: true }).then(() => {
                        window.location.href = 'index.html';
                    });
                } else {
                    window.location.href = 'index.html';
                }
            }).catch(() => {
                window.location.href = 'index.html'; // Fallback
            });
        }).catch((error) => {
            showError(error.message);
        });
});

// Forgot Password Handler
forgotPasswordLink.addEventListener('click', (e) => {
    e.preventDefault();
    if (!auth) return;

    const email = emailInput.value.trim();
    if (!email) {
        showError("Please enter your email address in the field above to reset your password.");
        return;
    }

    authError.style.display = 'none';
    authSuccess.style.display = 'none';

    auth.sendPasswordResetEmail(email)
        .then(() => {
            authSuccess.textContent = "If an account exists for " + email + ", a password reset email has been sent.";
            authSuccess.style.display = 'block';
        })
        .catch((error) => {
            showError(error.message);
        });
});

function showError(msg) {
    authSuccess.style.display = 'none';
    authError.textContent = msg;
    authError.style.display = 'block';
    
    submitBtn.disabled = false;
    submitBtn.textContent = isSignUpMode ? "Sign Up" : "Log In";
}
