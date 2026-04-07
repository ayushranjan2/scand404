// -----------------------------------------------------------------------------
// pdf-app.js: Handles Realtime PDF rendering and Canvas Annotations
// -----------------------------------------------------------------------------

// DOM Elements
const pdfUploadInput = document.getElementById('pdf-upload');
const pdfModal = document.getElementById('pdf-modal');
const btnPdfClose = document.getElementById('pdf-close');
const btnPdfPrev = document.getElementById('pdf-prev');
const btnPdfNext = document.getElementById('pdf-next');
const pdfTitleDisplay = document.getElementById('pdf-title');
const pdfPageNumDisplay = document.getElementById('pdf-page-num');
const pdfPageCountDisplay = document.getElementById('pdf-page-count');
const wrapper = document.querySelector('.canvas-wrapper');
const renderCanvas = document.getElementById('pdf-render-canvas');
const drawCanvas = document.getElementById('pdf-draw-canvas');
const renderCtx = renderCanvas.getContext('2d');
const drawCtx = drawCanvas.getContext('2d');

const toolBtns = document.querySelectorAll('.pdf-toolbar-group .mode-btn');
const btnClear = document.getElementById('tool-clear');

// State Variables
let pdfDoc = null;
let pageNum = 1;
let pageIsRendering = false;
let pageNumIsPending = null;

let isDrawing = false;
let currentTool = 'pen'; // 'pen', 'highlighter', 'eraser'
let drawingPaths = []; // Array of stroke objects for current page
let currentStroke = null;
let sessionAnnotations = {}; // Store annotations per page in memory

// -----------------------------------------------------------------------------
// PDF Library Management
// -----------------------------------------------------------------------------

pdfUploadInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file && file.type === 'application/pdf') {
        pdfTitleDisplay.textContent = file.name;
        
        const fileReader = new FileReader();
        fileReader.onload = function(ev) {
            const typedarray = new Uint8Array(ev.target.result);
            setupPdfViewer(pdfjsLib.getDocument(typedarray));
        };
        fileReader.readAsArrayBuffer(file);
        
        pdfUploadInput.value = ''; // Reset for re-upload
    } else {
        alert('Please select a valid PDF file.');
    }
});

// -----------------------------------------------------------------------------
// PDF Viewer Engine
// -----------------------------------------------------------------------------

function setupPdfViewer(loadingTask) {
    pdfModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden'; 
    
    renderCtx.clearRect(0, 0, renderCanvas.width, renderCanvas.height);
    drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
    pdfPageCountDisplay.textContent = "...";
    
    loadingTask.promise.then(pdf => {
        pdfDoc = pdf;
        pdfPageCountDisplay.textContent = pdfDoc.numPages;
        pageNum = 1;
        sessionAnnotations = {}; // Clear annotations on new document
        queueRenderPage(pageNum);
    }).catch(err => {
        console.error("Error rendering PDF:", err);
        alert("Failed to load PDF.");
    });
}

function closePdf() {
    pdfModal.classList.add('hidden');
    document.body.style.overflow = '';
    pdfDoc = null;
    drawingPaths = [];
    sessionAnnotations = {};
    
    renderCtx.clearRect(0, 0, renderCanvas.width, renderCanvas.height);
    drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
}

btnPdfClose.onclick = closePdf;

// Pagination
function queueRenderPage(num) {
    if (pageIsRendering) {
        pageNumIsPending = num;
    } else {
        renderPage(num);
    }
}

function renderPage(num) {
    pageIsRendering = true;
    
    pdfDoc.getPage(num).then(page => {
        const viewport = page.getViewport({ scale: 1.5 });
        
        wrapper.style.width = `${viewport.width}px`;
        wrapper.style.height = `${viewport.height}px`;
        
        renderCanvas.width = viewport.width;
        renderCanvas.height = viewport.height;
        drawCanvas.width = viewport.width;
        drawCanvas.height = viewport.height;
        
        const renderContext = {
            canvasContext: renderCtx,
            viewport: viewport
        };
        
        page.render(renderContext).promise.then(() => {
            pageIsRendering = false;
            if (pageNumIsPending !== null) {
                renderPage(pageNumIsPending);
                pageNumIsPending = null;
            }
            
            // After page renders, overlay annotations
            loadAnnotations();
        });
        
        pdfPageNumDisplay.textContent = num;
    });
}

btnPdfPrev.onclick = () => {
    if (pageNum <= 1) return;
    pageNum--;
    queueRenderPage(pageNum);
};

btnPdfNext.onclick = () => {
    if (pageNum >= pdfDoc.numPages) return;
    pageNum++;
    queueRenderPage(pageNum);
};

// -----------------------------------------------------------------------------
// Annotation Engine
// -----------------------------------------------------------------------------

function setTool(tool, btnElement) {
    currentTool = tool;
    toolBtns.forEach(btn => btn.classList.remove('active'));
    btnElement.classList.add('active');
    
    if(tool === 'eraser') drawCanvas.style.cursor = 'cell';
    else drawCanvas.style.cursor = 'crosshair';
}

toolBtns.forEach(btn => {
    btn.onclick = () => setTool(btn.dataset.tool, btn);
});

// Helper for coordinates
function getCoords(e) {
    const rect = drawCanvas.getBoundingClientRect();
    const scaleX = drawCanvas.width / rect.width;
    const scaleY = drawCanvas.height / rect.height;
    
    let clientX = e.clientX;
    let clientY = e.clientY;
    
    if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    }
    
    return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
    };
}

function startDrawing(e) {
    if(!pdfDoc) return;
    e.preventDefault();
    isDrawing = true;
    
    const coords = getCoords(e);
    currentStroke = {
        tool: currentTool,
        points: [coords],
        color: getToolColor(),
        width: getToolWidth()
    };
    
    drawCtx.beginPath();
    drawCtx.moveTo(coords.x, coords.y);
    applyToolStyles(drawCtx, currentTool);
}

function draw(e) {
    if (!isDrawing || !pdfDoc) return;
    e.preventDefault();
    
    const coords = getCoords(e);
    currentStroke.points.push(coords);
    
    drawCtx.lineTo(coords.x, coords.y);
    drawCtx.stroke();
}

function stopDrawing() {
    if(!isDrawing) return;
    isDrawing = false;
    
    if (currentStroke && currentStroke.points.length > 1) {
        drawingPaths.push(currentStroke);
        saveAnnotations();
    }
    currentStroke = null;
    
    if(currentTool === 'eraser') redrawAnnotations();
}

drawCanvas.addEventListener('mousedown', startDrawing);
drawCanvas.addEventListener('mousemove', draw);
drawCanvas.addEventListener('mouseup', stopDrawing);
drawCanvas.addEventListener('mouseout', stopDrawing);

drawCanvas.addEventListener('touchstart', startDrawing, {passive: false});
drawCanvas.addEventListener('touchmove', draw, {passive: false});
drawCanvas.addEventListener('touchend', stopDrawing);

function getToolColor() {
    if(currentTool === 'pen') {
        return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? '#ffffff' : '#000000';
    }
    return 'rgba(255, 230, 0, 0.4)';
}

function getToolWidth() {
    if(currentTool === 'pen') return 2;
    if(currentTool === 'highlighter') return 16;
    if(currentTool === 'eraser') return 20;
    return 2;
}

function applyToolStyles(ctx, tool, strokeColor) {
    if (tool === 'pen') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = strokeColor || '#000000';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
    } else if (tool === 'highlighter') {
        ctx.globalCompositeOperation = 'multiply';
        ctx.strokeStyle = strokeColor || 'rgba(255, 230, 0, 0.5)';
        ctx.lineWidth = 16;
        ctx.lineCap = 'butt';
        ctx.lineJoin = 'round';
    } else if (tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.lineWidth = 20;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
    }
}

function redrawAnnotations() {
    drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
    
    drawingPaths.forEach(stroke => {
        if(stroke.points.length === 0) return;
        
        drawCtx.beginPath();
        drawCtx.moveTo(stroke.points[0].x, stroke.points[0].y);
        applyToolStyles(drawCtx, stroke.tool, stroke.color);
        
        for (let i = 1; i < stroke.points.length; i++) {
            drawCtx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        drawCtx.stroke();
    });
    
    drawCtx.globalCompositeOperation = 'source-over';
}

// -----------------------------------------------------------------------------
// In-Memory Annotation Persistence
// -----------------------------------------------------------------------------

function saveAnnotations() {
    if(!pdfDoc) return;
    sessionAnnotations[pageNum] = [...drawingPaths];
}

function loadAnnotations() {
    if(!pdfDoc) return;
    drawingPaths = sessionAnnotations[pageNum] ? [...sessionAnnotations[pageNum]] : [];
    redrawAnnotations();
}

btnClear.onclick = () => {
    if(!confirm("Are you sure you want to clear all notes and highlights on THIS page?")) return;
    drawingPaths = [];
    saveAnnotations();
    redrawAnnotations();
};
