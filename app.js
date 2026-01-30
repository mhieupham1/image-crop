// State
let images = []; // Array of {img, name, file}
let currentImageIndex = 0;
let croppedTiles = [];
let allCroppedResults = []; // Store results for all images
let cropSettings = {};
let manualLines = { horizontal: [], vertical: [] };

// DOM Elements
const uploadArea = document.getElementById('uploadArea');
const imageInput = document.getElementById('imageInput');
const imageList = document.getElementById('imageList');
const imageCount = document.getElementById('imageCount');
const imageThumbnails = document.getElementById('imageThumbnails');
const removeAllImagesBtn = document.getElementById('removeAllImages');
const previewOriginal = document.getElementById('previewOriginal');
const originalImageEl = document.getElementById('originalImage');
const originalContainer = document.getElementById('originalContainer');
const gridOverlay = document.getElementById('gridOverlay');
const manualLinesContainer = document.getElementById('manualLines');
const previewHint = document.getElementById('previewHint');
const imageNav = document.getElementById('imageNav');
const prevImageBtn = document.getElementById('prevImage');
const nextImageBtn = document.getElementById('nextImage');
const currentImageIndexEl = document.getElementById('currentImageIndex');
const totalImagesEl = document.getElementById('totalImages');
const currentImageName = document.getElementById('currentImageName');
const settingsSection = document.getElementById('settingsSection');
const resultsSection = document.getElementById('resultsSection');
const croppedGrid = document.getElementById('croppedGrid');
const llmPrompt = document.getElementById('llmPrompt');
const toast = document.getElementById('toast');

// Settings Elements
const cropModeRadios = document.querySelectorAll('input[name="cropMode"]');
const gridSettings = document.getElementById('gridSettings');
const pixelSettings = document.getElementById('pixelSettings');
const horizontalSettings = document.getElementById('horizontalSettings');
const verticalSettings = document.getElementById('verticalSettings');
const manualSettings = document.getElementById('manualSettings');
const gridCols = document.getElementById('gridCols');
const gridRows = document.getElementById('gridRows');
const tileWidth = document.getElementById('tileWidth');
const tileHeight = document.getElementById('tileHeight');
const horizontalParts = document.getElementById('horizontalParts');
const verticalParts = document.getElementById('verticalParts');
const overlapValue = document.getElementById('overlapValue');
const overlapUnit = document.getElementById('overlapUnit');
const outputFormat = document.getElementById('outputFormat');
const quality = document.getElementById('quality');
const qualityValue = document.getElementById('qualityValue');
const qualityGroup = document.getElementById('qualityGroup');
const cropBtn = document.getElementById('cropBtn');
const promptLanguage = document.getElementById('promptLanguage');
const copyPromptBtn = document.getElementById('copyPrompt');
const downloadAllBtn = document.getElementById('downloadAll');
const downloadPromptBtn = document.getElementById('downloadPrompt');
const clearLinesBtn = document.getElementById('clearLines');

function init() {
    setupEventListeners();
    updateGridPreview();
}

function setupEventListeners() {
    uploadArea.addEventListener('click', () => imageInput.click());
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);
    imageInput.addEventListener('change', handleFileSelect);
    removeAllImagesBtn.addEventListener('click', removeAllImages);

    // Image navigation
    prevImageBtn.addEventListener('click', () => navigateImage(-1));
    nextImageBtn.addEventListener('click', () => navigateImage(1));

    cropModeRadios.forEach(radio => {
        radio.addEventListener('change', handleCropModeChange);
    });

    [gridCols, gridRows, tileWidth, tileHeight, horizontalParts, verticalParts, overlapValue, overlapUnit].forEach(el => {
        el.addEventListener('change', updateGridPreview);
        el.addEventListener('input', updateGridPreview);
    });

    outputFormat.addEventListener('change', () => {
        qualityGroup.style.display = outputFormat.value === 'png' ? 'none' : 'block';
    });

    quality.addEventListener('input', () => {
        qualityValue.textContent = quality.value;
    });

    cropBtn.addEventListener('click', cropAllImages);
    promptLanguage.addEventListener('change', generatePrompt);
    copyPromptBtn.addEventListener('click', copyPrompt);
    downloadAllBtn.addEventListener('click', downloadAllImages);
    downloadPromptBtn.addEventListener('click', downloadPrompt);

    originalContainer.addEventListener('click', handleManualClick);
    clearLinesBtn.addEventListener('click', clearManualLines);
}

function handleDragOver(e) {
    e.preventDefault();
    uploadArea.classList.add('dragover');
}

function handleDragLeave(e) {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
}

function handleDrop(e) {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        processFiles(files);
    }
}

function handleFileSelect(e) {
    const files = e.target.files;
    if (files.length > 0) {
        processFiles(files);
    }
}

function processFiles(files) {
    const imageFiles = Array.from(files).filter(file => file.type.startsWith('image/'));
    
    if (imageFiles.length === 0) {
        showToast('Vui long chon file anh!', 'error');
        return;
    }

    let loadedCount = 0;
    
    imageFiles.forEach(file => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                images.push({
                    img: img,
                    name: file.name,
                    file: file,
                    src: e.target.result
                });
                loadedCount++;
                
                if (loadedCount === imageFiles.length) {
                    onAllImagesLoaded();
                }
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

function onAllImagesLoaded() {
    updateImageList();
    
    if (images.length > 0) {
        currentImageIndex = images.length - 1;
        if (images.length === 1) {
            currentImageIndex = 0;
        }
        displayCurrentImage();
        settingsSection.style.display = 'block';
    }
    
    resultsSection.style.display = 'none';
    allCroppedResults = [];
    
    showToast('Da them ' + images.length + ' anh');
}

function updateImageList() {
    if (images.length === 0) {
        imageList.style.display = 'none';
        return;
    }
    
    imageList.style.display = 'block';
    imageCount.textContent = images.length;
    
    imageThumbnails.innerHTML = '';
    images.forEach((imgData, index) => {
        const thumb = document.createElement('div');
        thumb.className = 'thumbnail-item' + (index === currentImageIndex ? ' active' : '');
        thumb.innerHTML = '<img src="' + imgData.src + '" alt="' + imgData.name + '">' +
            '<button class="remove-thumb" data-index="' + index + '">x</button>';
        
        thumb.addEventListener('click', (e) => {
            if (!e.target.classList.contains('remove-thumb')) {
                selectImage(index);
            }
        });
        
        thumb.querySelector('.remove-thumb').addEventListener('click', (e) => {
            e.stopPropagation();
            removeImage(index);
        });
        
        imageThumbnails.appendChild(thumb);
    });
    
    // Update navigation
    if (images.length > 1) {
        imageNav.style.display = 'flex';
        totalImagesEl.textContent = images.length;
    } else {
        imageNav.style.display = 'none';
    }
}

function selectImage(index) {
    currentImageIndex = index;
    displayCurrentImage();
    updateImageList();
}

function navigateImage(direction) {
    currentImageIndex += direction;
    if (currentImageIndex < 0) currentImageIndex = images.length - 1;
    if (currentImageIndex >= images.length) currentImageIndex = 0;
    
    displayCurrentImage();
    updateImageList();
}

function displayCurrentImage() {
    if (images.length === 0) return;
    
    const imgData = images[currentImageIndex];
    originalImageEl.src = imgData.src;
    previewOriginal.style.display = 'block';
    
    currentImageIndexEl.textContent = currentImageIndex + 1;
    currentImageName.textContent = imgData.name + ' (' + imgData.img.width + ' x ' + imgData.img.height + ')';
    
    // Update tile size suggestion
    tileWidth.value = Math.min(512, Math.floor(imgData.img.width / 2));
    tileHeight.value = Math.min(512, Math.floor(imgData.img.height / 2));
    
    manualLines = { horizontal: [], vertical: [] };
    updateGridPreview();
}

function removeImage(index) {
    images.splice(index, 1);
    
    if (images.length === 0) {
        removeAllImages();
        return;
    }
    
    if (currentImageIndex >= images.length) {
        currentImageIndex = images.length - 1;
    }
    
    updateImageList();
    displayCurrentImage();
}

function removeAllImages() {
    images = [];
    currentImageIndex = 0;
    imageInput.value = '';
    imageList.style.display = 'none';
    previewOriginal.style.display = 'none';
    settingsSection.style.display = 'none';
    resultsSection.style.display = 'none';
    allCroppedResults = [];
    manualLines = { horizontal: [], vertical: [] };
}

function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function handleCropModeChange(e) {
    const mode = e.target.value;
    
    gridSettings.style.display = 'none';
    pixelSettings.style.display = 'none';
    horizontalSettings.style.display = 'none';
    verticalSettings.style.display = 'none';
    manualSettings.style.display = 'none';
    
    switch (mode) {
        case 'grid':
            gridSettings.style.display = 'block';
            break;
        case 'pixel':
            pixelSettings.style.display = 'block';
            break;
        case 'horizontal':
            horizontalSettings.style.display = 'block';
            break;
        case 'vertical':
            verticalSettings.style.display = 'block';
            break;
        case 'manual':
            manualSettings.style.display = 'block';
            break;
    }
    
    if (mode === 'manual') {
        originalContainer.classList.add('manual-mode');
        previewHint.textContent = '(Click de them duong cat)';
    } else {
        originalContainer.classList.remove('manual-mode');
        previewHint.textContent = '';
    }
    
    updateGridPreview();
}

function handleManualClick(e) {
    const mode = document.querySelector('input[name="cropMode"]:checked').value;
    if (mode !== 'manual') return;
    
    if (e.target.classList.contains('manual-line')) {
        removeManualLine(e.target);
        return;
    }
    
    const rect = originalContainer.getBoundingClientRect();
    const direction = document.querySelector('input[name="manualDirection"]:checked').value;
    
    if (direction === 'horizontal') {
        const y = e.clientY - rect.top;
        const percent = (y / rect.height) * 100;
        if (percent > 2 && percent < 98) {
            manualLines.horizontal.push(percent);
            manualLines.horizontal.sort((a, b) => a - b);
        }
    } else {
        const x = e.clientX - rect.left;
        const percent = (x / rect.width) * 100;
        if (percent > 2 && percent < 98) {
            manualLines.vertical.push(percent);
            manualLines.vertical.sort((a, b) => a - b);
        }
    }
    
    renderManualLines();
}

function removeManualLine(lineEl) {
    const direction = lineEl.dataset.direction;
    const index = parseInt(lineEl.dataset.index);
    
    manualLines[direction].splice(index, 1);
    renderManualLines();
}

function renderManualLines() {
    manualLinesContainer.innerHTML = '';
    
    manualLines.horizontal.forEach((percent, index) => {
        const line = document.createElement('div');
        line.className = 'manual-line horizontal';
        line.style.top = percent + '%';
        line.dataset.direction = 'horizontal';
        line.dataset.index = index;
        line.addEventListener('click', (e) => {
            e.stopPropagation();
            removeManualLine(line);
        });
        manualLinesContainer.appendChild(line);
    });
    
    manualLines.vertical.forEach((percent, index) => {
        const line = document.createElement('div');
        line.className = 'manual-line vertical';
        line.style.left = percent + '%';
        line.dataset.direction = 'vertical';
        line.dataset.index = index;
        line.addEventListener('click', (e) => {
            e.stopPropagation();
            removeManualLine(line);
        });
        manualLinesContainer.appendChild(line);
    });
}

function clearManualLines() {
    manualLines = { horizontal: [], vertical: [] };
    renderManualLines();
    showToast('Da xoa tat ca duong cat');
}

function updateGridPreview() {
    if (images.length === 0) return;

    const currentImg = images[currentImageIndex].img;
    const mode = document.querySelector('input[name="cropMode"]:checked').value;
    const imgWidth = currentImg.width;
    const imgHeight = currentImg.height;
    
    let overlapPx = parseInt(overlapValue.value) || 0;
    if (overlapUnit.value === 'percent') {
        const baseDimension = mode === 'grid' 
            ? Math.min(imgWidth / parseInt(gridCols.value), imgHeight / parseInt(gridRows.value))
            : Math.min(parseInt(tileWidth.value), parseInt(tileHeight.value));
        overlapPx = Math.floor(baseDimension * overlapPx / 100);
    }

    gridOverlay.innerHTML = '';
    
    if (mode === 'manual') {
        renderManualLines();
        return;
    }
    
    const previewImg = originalImageEl;
    const scaleX = previewImg.clientWidth / imgWidth;
    const scaleY = previewImg.clientHeight / imgHeight;

    if (mode === 'grid') {
        const cols = parseInt(gridCols.value) || 2;
        const rows = parseInt(gridRows.value) || 2;
        
        for (let i = 1; i < cols; i++) {
            const x = (imgWidth / cols) * i;
            const line = document.createElement('div');
            line.className = 'grid-line-v';
            line.style.left = (x * scaleX) + 'px';
            gridOverlay.appendChild(line);
        }
        
        for (let i = 1; i < rows; i++) {
            const y = (imgHeight / rows) * i;
            const line = document.createElement('div');
            line.className = 'grid-line-h';
            line.style.top = (y * scaleY) + 'px';
            gridOverlay.appendChild(line);
        }
    } else if (mode === 'pixel') {
        const tw = parseInt(tileWidth.value) || 512;
        const th = parseInt(tileHeight.value) || 512;
        const stepX = Math.max(1, tw - overlapPx);
        const stepY = Math.max(1, th - overlapPx);
        
        for (let x = stepX; x < imgWidth; x += stepX) {
            const line = document.createElement('div');
            line.className = 'grid-line-v';
            line.style.left = Math.min(x * scaleX, previewImg.clientWidth - 2) + 'px';
            gridOverlay.appendChild(line);
        }
        
        for (let y = stepY; y < imgHeight; y += stepY) {
            const line = document.createElement('div');
            line.className = 'grid-line-h';
            line.style.top = Math.min(y * scaleY, previewImg.clientHeight - 2) + 'px';
            gridOverlay.appendChild(line);
        }
    } else if (mode === 'horizontal') {
        const parts = parseInt(horizontalParts.value) || 2;
        
        for (let i = 1; i < parts; i++) {
            const y = (imgHeight / parts) * i;
            const line = document.createElement('div');
            line.className = 'grid-line-h';
            line.style.top = (y * scaleY) + 'px';
            gridOverlay.appendChild(line);
        }
    } else if (mode === 'vertical') {
        const parts = parseInt(verticalParts.value) || 2;
        
        for (let i = 1; i < parts; i++) {
            const x = (imgWidth / parts) * i;
            const line = document.createElement('div');
            line.className = 'grid-line-v';
            line.style.left = (x * scaleX) + 'px';
            gridOverlay.appendChild(line);
        }
    }
}

function cropAllImages() {
    if (images.length === 0) {
        showToast('Vui long chon anh truoc!', 'error');
        return;
    }

    const mode = document.querySelector('input[name="cropMode"]:checked').value;
    
    if (mode === 'manual' && manualLines.horizontal.length === 0 && manualLines.vertical.length === 0) {
        showToast('Vui long them it nhat mot duong cat!', 'error');
        return;
    }

    cropBtn.classList.add('loading');
    cropBtn.disabled = true;

    setTimeout(() => {
        try {
            allCroppedResults = [];
            
            // Crop each image
            images.forEach((imgData, imgIndex) => {
                const tiles = cropSingleImage(imgData.img, imgData.name, imgIndex);
                allCroppedResults.push({
                    originalName: imgData.name,
                    originalWidth: imgData.img.width,
                    originalHeight: imgData.img.height,
                    tiles: tiles
                });
            });
            
            displayResults();
            showToast('Da cat ' + images.length + ' anh thanh cong!');
        } catch (error) {
            showToast('Co loi xay ra: ' + error.message, 'error');
        } finally {
            cropBtn.classList.remove('loading');
            cropBtn.disabled = false;
        }
    }, 50);
}

function cropSingleImage(originalImage, fileName, imageIndex) {
    const mode = document.querySelector('input[name="cropMode"]:checked').value;
    const imgWidth = originalImage.width;
    const imgHeight = originalImage.height;
    const format = outputFormat.value;
    const qual = parseInt(quality.value) / 100;

    let overlapPx = parseInt(overlapValue.value) || 0;
    
    let tiles = [];
    let tileW, tileH;
    let modeDescription = '';

    if (mode === 'grid') {
        const cols = parseInt(gridCols.value) || 2;
        const rows = parseInt(gridRows.value) || 2;
        tileW = Math.floor(imgWidth / cols);
        tileH = Math.floor(imgHeight / rows);
        modeDescription = 'Luoi ' + cols + 'x' + rows;
        
        if (overlapUnit.value === 'percent') {
            overlapPx = Math.floor(Math.min(tileW, tileH) * overlapPx / 100);
        }

        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const x = Math.max(0, col * tileW - (col > 0 ? overlapPx : 0));
                const y = Math.max(0, row * tileH - (row > 0 ? overlapPx : 0));
                const w = tileW + (col > 0 ? overlapPx : 0) + (col < cols - 1 ? overlapPx : 0);
                const h = tileH + (row > 0 ? overlapPx : 0) + (row < rows - 1 ? overlapPx : 0);
                
                const actualW = Math.min(w, imgWidth - x);
                const actualH = Math.min(h, imgHeight - y);

                tiles.push({
                    x, y, width: actualW, height: actualH,
                    row: row + 1, col: col + 1,
                    index: row * cols + col + 1
                });
            }
        }
    } else if (mode === 'pixel') {
        tileW = parseInt(tileWidth.value) || 512;
        tileH = parseInt(tileHeight.value) || 512;
        modeDescription = 'Pixel ' + tileW + 'x' + tileH;
        
        if (overlapUnit.value === 'percent') {
            overlapPx = Math.floor(Math.min(tileW, tileH) * overlapPx / 100);
        }

        const stepX = Math.max(1, tileW - overlapPx);
        const stepY = Math.max(1, tileH - overlapPx);
        
        let index = 1;
        let row = 1;
        for (let y = 0; y < imgHeight; y += stepY) {
            let col = 1;
            for (let x = 0; x < imgWidth; x += stepX) {
                tiles.push({
                    x, y,
                    width: Math.min(tileW, imgWidth - x),
                    height: Math.min(tileH, imgHeight - y),
                    row, col, index
                });
                index++; col++;
            }
            row++;
        }
    } else if (mode === 'horizontal') {
        const parts = parseInt(horizontalParts.value) || 2;
        tileW = imgWidth;
        tileH = Math.floor(imgHeight / parts);
        modeDescription = 'Chia ngang ' + parts + ' phan';
        
        if (overlapUnit.value === 'percent') {
            overlapPx = Math.floor(tileH * overlapPx / 100);
        }
        
        for (let i = 0; i < parts; i++) {
            const y = Math.max(0, i * tileH - (i > 0 ? overlapPx : 0));
            const h = tileH + (i > 0 ? overlapPx : 0) + (i < parts - 1 ? overlapPx : 0);
            tiles.push({
                x: 0, y, width: imgWidth, height: Math.min(h, imgHeight - y),
                row: i + 1, col: 1, index: i + 1
            });
        }
    } else if (mode === 'vertical') {
        const parts = parseInt(verticalParts.value) || 2;
        tileW = Math.floor(imgWidth / parts);
        tileH = imgHeight;
        modeDescription = 'Chia doc ' + parts + ' phan';
        
        if (overlapUnit.value === 'percent') {
            overlapPx = Math.floor(tileW * overlapPx / 100);
        }
        
        for (let i = 0; i < parts; i++) {
            const x = Math.max(0, i * tileW - (i > 0 ? overlapPx : 0));
            const w = tileW + (i > 0 ? overlapPx : 0) + (i < parts - 1 ? overlapPx : 0);
            tiles.push({
                x, y: 0, width: Math.min(w, imgWidth - x), height: imgHeight,
                row: 1, col: i + 1, index: i + 1
            });
        }
    } else if (mode === 'manual') {
        modeDescription = 'Thu cong (Manual)';
        overlapPx = 0;
        
        const hLines = [0, ...manualLines.horizontal.map(p => Math.round(imgHeight * p / 100)), imgHeight];
        const vLines = [0, ...manualLines.vertical.map(p => Math.round(imgWidth * p / 100)), imgWidth];
        
        let index = 1;
        for (let row = 0; row < hLines.length - 1; row++) {
            for (let col = 0; col < vLines.length - 1; col++) {
                tiles.push({
                    x: vLines[col], y: hLines[row],
                    width: vLines[col + 1] - vLines[col],
                    height: hLines[row + 1] - hLines[row],
                    row: row + 1, col: col + 1, index
                });
                index++;
            }
        }
        
        tileW = Math.round(tiles.reduce((sum, t) => sum + t.width, 0) / tiles.length);
        tileH = Math.round(tiles.reduce((sum, t) => sum + t.height, 0) / tiles.length);
    }

    // Store crop settings
    cropSettings = {
        mode, modeDescription,
        tileWidth: tileW, tileHeight: tileH,
        overlap: overlapPx,
        overlapUnit: overlapUnit.value,
        overlapOriginal: parseInt(overlapValue.value) || 0,
        format
    };

    // Create canvas and crop tiles
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const baseName = fileName.replace(/\.[^/.]+$/, '');

    const croppedTileData = tiles.map(tile => {
        canvas.width = tile.width;
        canvas.height = tile.height;
        ctx.drawImage(originalImage, tile.x, tile.y, tile.width, tile.height, 0, 0, tile.width, tile.height);

        const mimeType = format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
        const dataUrl = canvas.toDataURL(mimeType, format === 'png' ? undefined : qual);

        return {
            ...tile,
            dataUrl,
            filename: baseName + '_tile_' + tile.row + '_' + tile.col + '.' + format
        };
    });

    return croppedTileData;
}

function displayResults() {
    resultsSection.style.display = 'block';
    
    // Count total tiles
    const totalTiles = allCroppedResults.reduce((sum, r) => sum + r.tiles.length, 0);
    document.getElementById('totalTiles').textContent = totalTiles + ' (tu ' + allCroppedResults.length + ' anh)';
    
    const mode = cropSettings.mode;
    let sizeText = cropSettings.tileWidth + ' x ' + cropSettings.tileHeight + ' px';
    if (mode === 'manual') sizeText = 'Kich thuoc khac nhau';
    document.getElementById('tileSize').textContent = sizeText;

    // Display cropped images grouped by original
    croppedGrid.innerHTML = '';
    
    allCroppedResults.forEach((result, resultIndex) => {
        // Add image header
        const header = document.createElement('div');
        header.className = 'result-image-header';
        header.innerHTML = '<strong>' + result.originalName + '</strong> (' + result.tiles.length + ' manh)';
        header.style.cssText = 'grid-column: 1 / -1; padding: 0.75rem; background: var(--bg); border-radius: 8px; margin-top: ' + (resultIndex > 0 ? '1rem' : '0') + ';';
        croppedGrid.appendChild(header);
        
        result.tiles.forEach((tile, index) => {
            const item = document.createElement('div');
            item.className = 'cropped-item';
            item.innerHTML = '<img src="' + tile.dataUrl + '" alt="Tile ' + tile.index + '">' +
                '<div class="tile-label">[' + tile.row + ', ' + tile.col + '] - ' + tile.width + 'x' + tile.height + '</div>' +
                '<button class="tile-download" data-result="' + resultIndex + '" data-index="' + index + '" title="Tai xuong">📥</button>';
            croppedGrid.appendChild(item);
        });
    });

    croppedGrid.querySelectorAll('.tile-download').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const resultIndex = parseInt(e.target.dataset.result);
            const tileIndex = parseInt(e.target.dataset.index);
            downloadSingleTile(resultIndex, tileIndex);
        });
    });

    generatePrompt();
    resultsSection.scrollIntoView({ behavior: 'smooth' });
}

function generatePrompt() {
    const lang = promptLanguage.value;
    let prompt = '';

    if (lang === 'vi') {
        prompt = generateVietnamesePrompt();
    } else {
        prompt = generateEnglishPrompt();
    }

    llmPrompt.textContent = prompt;
}

function generateVietnamesePrompt() {
    const s = cropSettings;
    const totalTiles = allCroppedResults.reduce((sum, r) => sum + r.tiles.length, 0);
    
    let prompt = 'Day la tap hop ' + totalTiles + ' anh duoc cat tu ' + allCroppedResults.length + ' anh goc.\n\n';
    prompt += 'THONG TIN CAT ANH:\n';
    prompt += '- Che do cat: ' + (s.modeDescription || s.mode) + '\n';
    prompt += '- Kich thuoc moi manh: ' + (s.mode === 'manual' ? 'Tuy chinh' : s.tileWidth + ' x ' + s.tileHeight + ' pixels') + '\n';
    prompt += '- Overlap: ' + s.overlapOriginal + (s.overlapUnit === 'percent' ? '%' : 'px') + '\n';
    prompt += '- Dinh dang: ' + s.format.toUpperCase() + '\n\n';
    
    allCroppedResults.forEach((result, idx) => {
        prompt += '=== ANH ' + (idx + 1) + ': ' + result.originalName + ' ===\n';
        prompt += 'Kich thuoc goc: ' + result.originalWidth + ' x ' + result.originalHeight + ' pixels\n';
        prompt += 'So manh: ' + result.tiles.length + '\n';
        
        result.tiles.forEach(tile => {
            prompt += '- ' + tile.filename + ': [' + tile.row + ',' + tile.col + '] tai (' + tile.x + ',' + tile.y + ') - ' + tile.width + 'x' + tile.height + 'px\n';
        });
        prompt += '\n';
    });

    prompt += 'GOI Y: Cac manh duoc sap xep tu trai sang phai, tu tren xuong duoi.';
    return prompt;
}

function generateEnglishPrompt() {
    const s = cropSettings;
    const totalTiles = allCroppedResults.reduce((sum, r) => sum + r.tiles.length, 0);
    
    let modeEn = s.mode;
    if (s.mode === 'horizontal') modeEn = 'Horizontal strips';
    else if (s.mode === 'vertical') modeEn = 'Vertical strips';
    else if (s.mode === 'manual') modeEn = 'Manual selection';
    else if (s.mode === 'grid') modeEn = 'Grid-based';
    else if (s.mode === 'pixel') modeEn = 'Pixel-based';
    
    let prompt = 'This is a collection of ' + totalTiles + ' images cropped from ' + allCroppedResults.length + ' original images.\n\n';
    prompt += 'CROPPING DETAILS:\n';
    prompt += '- Crop mode: ' + modeEn + '\n';
    prompt += '- Tile size: ' + (s.mode === 'manual' ? 'Variable' : s.tileWidth + ' x ' + s.tileHeight + ' pixels') + '\n';
    prompt += '- Overlap: ' + s.overlapOriginal + (s.overlapUnit === 'percent' ? '%' : 'px') + '\n';
    prompt += '- Format: ' + s.format.toUpperCase() + '\n\n';
    
    allCroppedResults.forEach((result, idx) => {
        prompt += '=== IMAGE ' + (idx + 1) + ': ' + result.originalName + ' ===\n';
        prompt += 'Original size: ' + result.originalWidth + ' x ' + result.originalHeight + ' pixels\n';
        prompt += 'Tiles: ' + result.tiles.length + '\n';
        
        result.tiles.forEach(tile => {
            prompt += '- ' + tile.filename + ': [' + tile.row + ',' + tile.col + '] at (' + tile.x + ',' + tile.y + ') - ' + tile.width + 'x' + tile.height + 'px\n';
        });
        prompt += '\n';
    });

    prompt += 'TIP: Tiles are arranged left-to-right, top-to-bottom.';
    return prompt;
}

function copyPrompt() {
    const text = llmPrompt.textContent;
    navigator.clipboard.writeText(text).then(() => {
        showToast('Da sao chep prompt!');
    }).catch(() => {
        showToast('Khong the sao chep!', 'error');
    });
}

function downloadSingleTile(resultIndex, tileIndex) {
    const tile = allCroppedResults[resultIndex].tiles[tileIndex];
    const link = document.createElement('a');
    link.href = tile.dataUrl;
    link.download = tile.filename;
    link.click();
}

async function downloadAllImages() {
    downloadAllBtn.classList.add('loading');
    downloadAllBtn.disabled = true;

    try {
        const zip = new JSZip();

        allCroppedResults.forEach((result, idx) => {
            const folderName = result.originalName.replace(/\.[^/.]+$/, '');
            const folder = zip.folder(folderName);
            
            result.tiles.forEach(tile => {
                const base64Data = tile.dataUrl.split(',')[1];
                folder.file(tile.filename, base64Data, { base64: true });
            });
        });

        // Add prompt file
        zip.file('prompt.txt', llmPrompt.textContent);

        const content = await zip.generateAsync({ type: 'blob' });
        
        const link = document.createElement('a');
        link.href = URL.createObjectURL(content);
        link.download = 'cropped_images.zip';
        link.click();
        URL.revokeObjectURL(link.href);

        showToast('Da tai xuong thanh cong!');
    } catch (error) {
        showToast('Co loi khi tao file ZIP!', 'error');
    } finally {
        downloadAllBtn.classList.remove('loading');
        downloadAllBtn.disabled = false;
    }
}

function downloadPrompt() {
    const text = llmPrompt.textContent;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'prompt.txt';
    link.click();
    URL.revokeObjectURL(link.href);
    showToast('Da tai prompt!');
}

function showToast(message, type = 'success') {
    toast.textContent = message;
    toast.className = 'toast ' + type;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

window.addEventListener('resize', updateGridPreview);

init();
