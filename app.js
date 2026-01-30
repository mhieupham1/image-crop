// State
let originalImage = null;
let originalFileName = '';
let croppedTiles = [];
let cropSettings = {};

// DOM Elements
const uploadArea = document.getElementById('uploadArea');
const imageInput = document.getElementById('imageInput');
const imageInfo = document.getElementById('imageInfo');
const imageName = document.getElementById('imageName');
const imageSize = document.getElementById('imageSize');
const removeImageBtn = document.getElementById('removeImage');
const previewOriginal = document.getElementById('previewOriginal');
const originalImageEl = document.getElementById('originalImage');
const gridOverlay = document.getElementById('gridOverlay');
const settingsSection = document.getElementById('settingsSection');
const resultsSection = document.getElementById('resultsSection');
const croppedGrid = document.getElementById('croppedGrid');
const llmPrompt = document.getElementById('llmPrompt');
const toast = document.getElementById('toast');

// Settings Elements
const cropModeRadios = document.querySelectorAll('input[name="cropMode"]');
const gridSettings = document.getElementById('gridSettings');
const pixelSettings = document.getElementById('pixelSettings');
const gridCols = document.getElementById('gridCols');
const gridRows = document.getElementById('gridRows');
const tileWidth = document.getElementById('tileWidth');
const tileHeight = document.getElementById('tileHeight');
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

// Initialize
function init() {
    setupEventListeners();
    updateGridPreview();
}

function setupEventListeners() {
    // Upload Events
    uploadArea.addEventListener('click', () => imageInput.click());
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);
    imageInput.addEventListener('change', handleFileSelect);
    removeImageBtn.addEventListener('click', removeImage);

    // Settings Events
    cropModeRadios.forEach(radio => {
        radio.addEventListener('change', handleCropModeChange);
    });

    [gridCols, gridRows, tileWidth, tileHeight, overlapValue, overlapUnit].forEach(el => {
        el.addEventListener('change', updateGridPreview);
        el.addEventListener('input', updateGridPreview);
    });

    outputFormat.addEventListener('change', () => {
        qualityGroup.style.display = outputFormat.value === 'png' ? 'none' : 'block';
    });

    quality.addEventListener('input', () => {
        qualityValue.textContent = quality.value;
    });

    cropBtn.addEventListener('click', cropImage);
    promptLanguage.addEventListener('change', generatePrompt);
    copyPromptBtn.addEventListener('click', copyPrompt);
    downloadAllBtn.addEventListener('click', downloadAllImages);
    downloadPromptBtn.addEventListener('click', downloadPrompt);
}

// Drag & Drop Handlers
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
        processFile(files[0]);
    }
}

function handleFileSelect(e) {
    const files = e.target.files;
    if (files.length > 0) {
        processFile(files[0]);
    }
}

function processFile(file) {
    if (!file.type.startsWith('image/')) {
        showToast('Vui lòng chọn file ảnh!', 'error');
        return;
    }

    originalFileName = file.name;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            originalImage = img;
            displayImage(img, file);
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function displayImage(img, file) {
    // Show image info
    imageName.textContent = file.name;
    imageSize.textContent = `${img.width} × ${img.height} px | ${formatFileSize(file.size)}`;
    imageInfo.style.display = 'flex';

    // Show preview
    originalImageEl.src = img.src;
    previewOriginal.style.display = 'block';

    // Show settings
    settingsSection.style.display = 'block';

    // Update default tile size based on image
    tileWidth.value = Math.min(512, Math.floor(img.width / 2));
    tileHeight.value = Math.min(512, Math.floor(img.height / 2));

    // Update grid preview
    updateGridPreview();

    // Hide results
    resultsSection.style.display = 'none';
    croppedTiles = [];
}

function removeImage() {
    originalImage = null;
    originalFileName = '';
    imageInput.value = '';
    imageInfo.style.display = 'none';
    previewOriginal.style.display = 'none';
    settingsSection.style.display = 'none';
    resultsSection.style.display = 'none';
    croppedTiles = [];
}

function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// Crop Mode Handler
function handleCropModeChange(e) {
    const mode = e.target.value;
    if (mode === 'grid') {
        gridSettings.style.display = 'block';
        pixelSettings.style.display = 'none';
    } else {
        gridSettings.style.display = 'none';
        pixelSettings.style.display = 'block';
    }
    updateGridPreview();
}

// Grid Preview
function updateGridPreview() {
    if (!originalImage) return;

    const mode = document.querySelector('input[name="cropMode"]:checked').value;
    const imgWidth = originalImage.width;
    const imgHeight = originalImage.height;
    
    // Calculate overlap in pixels
    let overlapPx = parseInt(overlapValue.value) || 0;
    if (overlapUnit.value === 'percent') {
        const baseDimension = mode === 'grid' 
            ? Math.min(imgWidth / parseInt(gridCols.value), imgHeight / parseInt(gridRows.value))
            : Math.min(parseInt(tileWidth.value), parseInt(tileHeight.value));
        overlapPx = Math.floor(baseDimension * overlapPx / 100);
    }

    gridOverlay.innerHTML = '';
    
    const previewImg = originalImageEl;
    const scaleX = previewImg.clientWidth / imgWidth;
    const scaleY = previewImg.clientHeight / imgHeight;

    if (mode === 'grid') {
        const cols = parseInt(gridCols.value) || 2;
        const rows = parseInt(gridRows.value) || 2;
        
        // Draw vertical lines
        for (let i = 1; i < cols; i++) {
            const x = (imgWidth / cols) * i;
            const line = document.createElement('div');
            line.className = 'grid-line-v';
            line.style.left = (x * scaleX) + 'px';
            gridOverlay.appendChild(line);
        }
        
        // Draw horizontal lines
        for (let i = 1; i < rows; i++) {
            const y = (imgHeight / rows) * i;
            const line = document.createElement('div');
            line.className = 'grid-line-h';
            line.style.top = (y * scaleY) + 'px';
            gridOverlay.appendChild(line);
        }
    } else {
        const tw = parseInt(tileWidth.value) || 512;
        const th = parseInt(tileHeight.value) || 512;
        const stepX = tw - overlapPx;
        const stepY = th - overlapPx;
        
        // Draw vertical lines
        for (let x = stepX; x < imgWidth; x += stepX) {
            const line = document.createElement('div');
            line.className = 'grid-line-v';
            line.style.left = Math.min(x * scaleX, previewImg.clientWidth - 2) + 'px';
            gridOverlay.appendChild(line);
        }
        
        // Draw horizontal lines
        for (let y = stepY; y < imgHeight; y += stepY) {
            const line = document.createElement('div');
            line.className = 'grid-line-h';
            line.style.top = Math.min(y * scaleY, previewImg.clientHeight - 2) + 'px';
            gridOverlay.appendChild(line);
        }
    }
}

// Crop Image
function cropImage() {
    if (!originalImage) {
        showToast('Vui lòng chọn ảnh trước!', 'error');
        return;
    }

    cropBtn.classList.add('loading');
    cropBtn.disabled = true;

    // Use setTimeout to allow UI to update
    setTimeout(() => {
        try {
            performCrop();
            showToast('Cắt ảnh thành công!');
        } catch (error) {
            showToast('Có lỗi xảy ra: ' + error.message, 'error');
        } finally {
            cropBtn.classList.remove('loading');
            cropBtn.disabled = false;
        }
    }, 50);
}

function performCrop() {
    const mode = document.querySelector('input[name="cropMode"]:checked').value;
    const imgWidth = originalImage.width;
    const imgHeight = originalImage.height;
    const format = outputFormat.value;
    const qual = parseInt(quality.value) / 100;

    // Calculate overlap in pixels
    let overlapPx = parseInt(overlapValue.value) || 0;
    
    let tiles = [];
    let tileW, tileH;

    if (mode === 'grid') {
        const cols = parseInt(gridCols.value) || 2;
        const rows = parseInt(gridRows.value) || 2;
        tileW = Math.floor(imgWidth / cols);
        tileH = Math.floor(imgHeight / rows);
        
        if (overlapUnit.value === 'percent') {
            overlapPx = Math.floor(Math.min(tileW, tileH) * overlapPx / 100);
        }

        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const x = Math.max(0, col * tileW - (col > 0 ? overlapPx : 0));
                const y = Math.max(0, row * tileH - (row > 0 ? overlapPx : 0));
                const w = tileW + (col > 0 ? overlapPx : 0) + (col < cols - 1 ? overlapPx : 0);
                const h = tileH + (row > 0 ? overlapPx : 0) + (row < rows - 1 ? overlapPx : 0);
                
                // Ensure we don't exceed image bounds
                const actualW = Math.min(w, imgWidth - x);
                const actualH = Math.min(h, imgHeight - y);

                tiles.push({
                    x, y,
                    width: actualW,
                    height: actualH,
                    row: row + 1,
                    col: col + 1,
                    index: row * cols + col + 1
                });
            }
        }
    } else {
        tileW = parseInt(tileWidth.value) || 512;
        tileH = parseInt(tileHeight.value) || 512;
        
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
                const actualW = Math.min(tileW, imgWidth - x);
                const actualH = Math.min(tileH, imgHeight - y);
                
                tiles.push({
                    x, y,
                    width: actualW,
                    height: actualH,
                    row,
                    col,
                    index
                });
                index++;
                col++;
            }
            row++;
        }
    }

    // Store crop settings for prompt generation
    cropSettings = {
        mode,
        originalWidth: imgWidth,
        originalHeight: imgHeight,
        tileWidth: tileW,
        tileHeight: tileH,
        overlap: overlapPx,
        overlapUnit: overlapUnit.value,
        overlapOriginal: parseInt(overlapValue.value) || 0,
        totalTiles: tiles.length,
        format
    };

    // Create canvas and crop tiles
    croppedTiles = [];
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    tiles.forEach(tile => {
        canvas.width = tile.width;
        canvas.height = tile.height;
        ctx.drawImage(
            originalImage,
            tile.x, tile.y, tile.width, tile.height,
            0, 0, tile.width, tile.height
        );

        const mimeType = format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
        const dataUrl = canvas.toDataURL(mimeType, format === 'png' ? undefined : qual);

        croppedTiles.push({
            ...tile,
            dataUrl,
            filename: `tile_${tile.row}_${tile.col}.${format}`
        });
    });

    // Display results
    displayResults();
}

function displayResults() {
    resultsSection.style.display = 'block';
    
    // Update stats
    document.getElementById('totalTiles').textContent = croppedTiles.length;
    document.getElementById('tileSize').textContent = 
        `${cropSettings.tileWidth} × ${cropSettings.tileHeight} px`;

    // Display cropped images
    croppedGrid.innerHTML = '';
    croppedTiles.forEach((tile, index) => {
        const item = document.createElement('div');
        item.className = 'cropped-item';
        item.innerHTML = `
            <img src="${tile.dataUrl}" alt="Tile ${tile.index}">
            <div class="tile-label">
                [${tile.row}, ${tile.col}] - ${tile.width}×${tile.height}
            </div>
            <button class="tile-download" data-index="${index}" title="Tải xuống">📥</button>
        `;
        croppedGrid.appendChild(item);
    });

    // Add download event listeners
    croppedGrid.querySelectorAll('.tile-download').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = parseInt(e.target.dataset.index);
            downloadSingleTile(index);
        });
    });

    // Generate prompt
    generatePrompt();

    // Scroll to results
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
    const baseName = originalFileName.replace(/\.[^/.]+$/, '');
    
    let prompt = `Đây là tập hợp ${s.totalTiles} ảnh được cắt từ một ảnh gốc.

📐 THÔNG TIN ẢNH GỐC:
- Tên file: ${originalFileName}
- Kích thước: ${s.originalWidth} × ${s.originalHeight} pixels

✂️ THÔNG TIN CẮT ẢNH:
- Chế độ cắt: ${s.mode === 'grid' ? 'Theo lưới (Grid)' : 'Theo kích thước pixel'}
- Kích thước mỗi mảnh: ${s.tileWidth} × ${s.tileHeight} pixels
- Overlap (chồng lấn): ${s.overlapOriginal}${s.overlapUnit === 'percent' ? '%' : 'px'} (${s.overlap}px thực tế)
- Định dạng: ${s.format.toUpperCase()}
- Tổng số mảnh: ${s.totalTiles}

🗺️ VỊ TRÍ CÁC MẢNH (theo thứ tự hàng, cột):
`;

    croppedTiles.forEach(tile => {
        prompt += `\n• ${tile.filename}: Hàng ${tile.row}, Cột ${tile.col}
  - Vị trí bắt đầu: (${tile.x}, ${tile.y})
  - Kích thước thực tế: ${tile.width} × ${tile.height}px`;
    });

    prompt += `

💡 GỢI Ý SỬ DỤNG:
Khi phân tích các ảnh này, hãy lưu ý:
1. Các mảnh được sắp xếp theo thứ tự từ trái sang phải, từ trên xuống dưới
2. Nếu có overlap, các mảnh liền kề sẽ có phần nội dung trùng nhau
3. Để hiểu toàn bộ bức ảnh, cần xem xét mối liên hệ giữa các mảnh liền kề
4. Vị trí [hàng, cột] giúp xác định vị trí tương đối của mỗi mảnh trong ảnh gốc`;

    return prompt;
}

function generateEnglishPrompt() {
    const s = cropSettings;
    const baseName = originalFileName.replace(/\.[^/.]+$/, '');
    
    let prompt = `This is a collection of ${s.totalTiles} images cropped from a single original image.

📐 ORIGINAL IMAGE INFO:
- Filename: ${originalFileName}
- Dimensions: ${s.originalWidth} × ${s.originalHeight} pixels

✂️ CROPPING DETAILS:
- Crop mode: ${s.mode === 'grid' ? 'Grid-based' : 'Pixel-based'}
- Tile size: ${s.tileWidth} × ${s.tileHeight} pixels
- Overlap: ${s.overlapOriginal}${s.overlapUnit === 'percent' ? '%' : 'px'} (${s.overlap}px actual)
- Format: ${s.format.toUpperCase()}
- Total tiles: ${s.totalTiles}

🗺️ TILE POSITIONS (row, column order):
`;

    croppedTiles.forEach(tile => {
        prompt += `\n• ${tile.filename}: Row ${tile.row}, Column ${tile.col}
  - Start position: (${tile.x}, ${tile.y})
  - Actual size: ${tile.width} × ${tile.height}px`;
    });

    prompt += `

💡 USAGE TIPS:
When analyzing these images, please note:
1. Tiles are arranged left-to-right, top-to-bottom
2. If overlap exists, adjacent tiles share some content
3. To understand the complete image, consider relationships between adjacent tiles
4. The [row, col] position helps identify each tile's relative location in the original`;

    return prompt;
}

// Copy & Download Functions
function copyPrompt() {
    const text = llmPrompt.textContent;
    navigator.clipboard.writeText(text).then(() => {
        showToast('Đã sao chép prompt!');
    }).catch(() => {
        showToast('Không thể sao chép!', 'error');
    });
}

function downloadSingleTile(index) {
    const tile = croppedTiles[index];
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
        const folder = zip.folder('cropped_images');

        // Add images to zip
        for (const tile of croppedTiles) {
            const base64Data = tile.dataUrl.split(',')[1];
            folder.file(tile.filename, base64Data, { base64: true });
        }

        // Add prompt file
        const promptText = llmPrompt.textContent;
        folder.file('prompt.txt', promptText);

        // Generate zip
        const content = await zip.generateAsync({ type: 'blob' });
        
        // Download
        const link = document.createElement('a');
        link.href = URL.createObjectURL(content);
        const baseName = originalFileName.replace(/\.[^/.]+$/, '');
        link.download = `${baseName}_cropped.zip`;
        link.click();
        URL.revokeObjectURL(link.href);

        showToast('Đã tải xuống thành công!');
    } catch (error) {
        showToast('Có lỗi khi tạo file ZIP!', 'error');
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
    const baseName = originalFileName.replace(/\.[^/.]+$/, '');
    link.download = `${baseName}_prompt.txt`;
    link.click();
    URL.revokeObjectURL(link.href);
    showToast('Đã tải prompt!');
}

// Toast Notification
function showToast(message, type = 'success') {
    toast.textContent = message;
    toast.className = 'toast ' + type;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Window resize handler for grid preview
window.addEventListener('resize', updateGridPreview);

// Initialize app
init();
