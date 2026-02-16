document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const fileInput = document.getElementById('pdf-upload');
    const nameInput = document.getElementById('output-name');
    const convertBtn = document.getElementById('convert-btn');
    const downloadBtn = document.getElementById('download-btn');
    const previewContainer = document.querySelector('.pdf-viewer-container');
    const previewFrame = document.getElementById('pdf-preview-frame');
    const screenDisplay = document.getElementById('screen-display');
    const processingLight = document.getElementById('processing-light');
    const completedLight = document.getElementById('completed-light');
    const previewPanel = document.getElementById('preview-panel-container');

    // Modal Elements (New)
    const modal = document.getElementById('format-modal');
    const btnFmtPdf = document.getElementById('btn-fmt-pdf');
    const btnFmtDocx = document.getElementById('btn-fmt-docx');
    const btnCancelModal = document.getElementById('btn-cancel-modal');

    let selectedFile = null;
    let currentState = 'idle'; 

    // ==========================================
    // HELPER: Function to switch MODERN HUD scenes (YOUR ORIGINAL CODE)
    // ==========================================
    function setMonitorScene(sceneType) {
        processingLight.classList.remove('on');
        completedLight.classList.remove('on');
        screenDisplay.innerHTML = ''; 

        let htmlContent = '';
        const containerStart = `<div class="story-container story-${sceneType}"><div class="scene-wrap">`;
        
        const statusBlock = (stateClass, label, mainText, includeProgress = false) => `
            <div class="status-block ${stateClass}">
                <div class="status-label">${label}</div>
                <div class="main-status-text">${mainText}</div>
                ${includeProgress ? `<div class="progress-bar-container"><div class="progress-bar-fill" id="hud-progress-fill"></div></div>` : ''}
            </div>
        `;

        switch(sceneType) {
            case 'idle':
                 htmlContent = `${containerStart}
                    <span class="import-arrow-icon">⬇️</span>
                    ${statusBlock('state-idle', 'SYSTEM STATUS', 'AWAITING FILE INPUT')}
                </div></div>`;
                 break;
            case 'importing':
                htmlContent = `${containerStart}
                    ${statusBlock('state-idle', 'DOCUMENT STATUS', 'IMPORTED SUCCESSFULLY')}
                    <div style="margin-top: 15px; font-size: 0.9rem; color: #aaa;">FILE: ${selectedFile ? selectedFile.name : 'N/A'}</div>
                </div></div>`;
                break;
            case 'reviewing':
                htmlContent = `${containerStart}
                    ${statusBlock('state-review', 'CURRENT ACTION', 'UNDER REVIEW BY USER')}
                </div></div>`;
                break;
            case 'processing':
                 processingLight.classList.add('on');
                 htmlContent = `${containerStart}
                    ${statusBlock('state-processing', 'ACTIVE CONVERSION', 'PROCESSING FILE...', true)}
                </div></div>`;
                
                setTimeout(() => {
                    const progressBar = document.getElementById('hud-progress-fill');
                    if (progressBar) progressBar.style.width = '100%';
                }, 100);

                break;
            case 'completed':
                completedLight.classList.add('on');
                htmlContent = `${containerStart}
                    ${statusBlock('state-complete', 'OPERATION COMPLETE', 'BOOKLET READY FOR PRINTER!')}
                </div></div>`;
                break;
        }
        screenDisplay.innerHTML = htmlContent;
    }

    // Set initial idle state
    setMonitorScene('idle');

    // STEP 1: FILE UPLOAD & PREVIEW
    fileInput.addEventListener('change', function(event) {
        const file = event.target.files[0];
        if (file && file.type === 'application/pdf') {
            selectedFile = file;
            previewFrame.src = URL.createObjectURL(file);
            previewContainer.classList.add('has-file');
            nameInput.disabled = false;
            nameInput.focus();
            currentState = 'ready';
            setMonitorScene('importing'); 
        } else {
            resetUIState();
        }
    });

    // HOVER HANDLER FOR "REVIEWING" STATE (Panel 3)
    previewPanel.addEventListener('mouseenter', function() {
        if (currentState === 'ready') setMonitorScene('reviewing');
    });
    previewPanel.addEventListener('mouseleave', function() {
        if (currentState === 'ready') setMonitorScene('importing');
    });

    // STEP 2: ENABLE CONVERT BUTTON
    nameInput.addEventListener('input', function(event) {
        convertBtn.disabled = event.target.value.trim().length === 0;
    });

    // STEP 3: CONVERT CLICK -> OPEN MODAL (Modified to trigger popup)
    convertBtn.addEventListener('click', function() {
        if (!selectedFile) return;
        modal.style.display = 'flex'; // Show Popup
    });

    // --- Modal Logic ---
    btnFmtPdf.addEventListener('click', () => startConversion('pdf'));
    btnFmtDocx.addEventListener('click', () => startConversion('docx'));
    
    btnCancelModal.addEventListener('click', () => {
        modal.style.display = 'none';
    });

    // --- Actual Conversion Logic (Moved from old button click) ---
    function startConversion(format) {
        modal.style.display = 'none';
        
        currentState = 'processing';
        fileInput.disabled = true; nameInput.disabled = true; convertBtn.disabled = true; downloadBtn.disabled = true; 
        
        setMonitorScene('processing'); // Uses your original function

        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('outputName', nameInput.value.trim());
        formData.append('outputFormat', format); // Add format

        fetch('/convert', { method: 'POST', body: formData })
        .then(response => response.json())
        .then(data => {
            setTimeout(() => {
                 if (data.status === 'success') {
                    currentState = 'completed';
                    downloadBtn.disabled = false;
                    setMonitorScene('completed'); // Uses your original function
                    downloadBtn.dataset.filename = data.download_filename; 
                }
            }, 3000);
        })
        .catch(error => { console.error('Error:', error); resetUIState(); });
    }

    downloadBtn.addEventListener('click', function() { 
        const fname = downloadBtn.dataset.filename;
        if(fname) window.location.href = `/download/${fname}`;
    });

    function resetUIState() {
        previewFrame.src = "about:blank"; previewContainer.classList.remove('has-file'); nameInput.disabled = true; nameInput.value = ""; convertBtn.disabled = true; selectedFile = null; currentState = 'idle'; setMonitorScene('idle');
    }
});