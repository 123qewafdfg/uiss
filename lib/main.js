// ========== 全局变量定义 ==========
var selectedCarriers = []; // 自动选择的载体列表
var hiddenFileTotalSize = 0; // 隐藏文件总大小（字节）
var extractedChunks = []; // 存储提取到的分块数据
var expectedChunkCount = 0; // 预期的分块总数
var processedImagesForDownload = []; // 存储处理后的图片数据，用于下载按钮
var imagesToDecode = []; // 存储所有导入的待提取图片

// 固定高强度密码（用户未输入密码时自动使用，对用户完全透明）
var DEFAULT_HIGH_STRENGTH_PASSWORD = 'PlSt3g0_S3cur3_K3y_2024!@#$QwErTyUiOp';

// 动态调整容器样式，确保完美衔接
function updateContainerStyles() {
	var hasImages = imageListBox.innerHTML.trim() !== '';
	
	if(hasImages) {
		// 有图片/文件列表
		toolBar1.style.borderBottomLeftRadius = '0';
		toolBar1.style.borderBottomRightRadius = '0';
		toolBar1.style.borderBottom = 'none';
		
		imageListBox.style.borderTop = 'none';
		imageListBox.style.borderBottom = 'none';
		imageListBox.style.borderLeft = '2px solid #4CAF50';
		imageListBox.style.borderRight = '2px solid #4CAF50';
		
		mainBox.style.borderTopLeftRadius = '0';
		mainBox.style.borderTopRightRadius = '0';
		mainBox.style.borderTop = 'none';
	} else {
		// 没有图片/文件列表
		toolBar1.style.borderBottomLeftRadius = '0';
		toolBar1.style.borderBottomRightRadius = '0';
		toolBar1.style.borderBottom = 'none';
		
		mainBox.style.borderTopLeftRadius = '0';
		mainBox.style.borderTopRightRadius = '0';
		mainBox.style.borderTop = 'none';
	}
}

// 动态调整提取页面容器样式
function updateDecodeContainerStyles() {
	var hasImages = imageListBoxDecode.innerHTML.trim() !== '';
	
	if(hasImages) {
		mainBoxDecode.style.borderTopLeftRadius = '15px';
		mainBoxDecode.style.borderTopRightRadius = '15px';
		mainBoxDecode.style.borderTop = '2px solid rgba(76, 175, 80, 0.4)';
	} else {
		mainBoxDecode.style.borderTopLeftRadius = '15px';
		mainBoxDecode.style.borderTopRightRadius = '15px';
		mainBoxDecode.style.borderTop = '2px solid rgba(76, 175, 80, 0.4)';
	}
}

//to load a file into the main box - 支持多个文件
function loadFileAsURL(){
	var files = mainFile.files;
	if(!files || files.length === 0) return;
	
	// 检查是否为文件尾追加模式
	var encodeMode = document.getElementById('encodeModeSelect');
	var isTailMode = encodeMode && encodeMode.value === 'tail';
	
	// 处理所有选中的文件
	for(var f = 0; f < files.length; f++) {
		(function(fileToLoad) {
			// 在文件尾追加模式下，读取二进制数据并显示预览
			if (isTailMode && fileToLoad.type.slice(0,4) != "text") {
				// 读取二进制数据用于嵌入
				var binaryReader = new FileReader();
				binaryReader.onload = function(e) {
					binaryFilesForTail.push({
						name: fileToLoad.name,
						type: fileToLoad.type,
						data: e.target.result
					});
				};
				binaryReader.readAsArrayBuffer(fileToLoad);
				
				// 同时读取为 data URL 用于显示预览
				var previewReader = new FileReader();
				previewReader.onload = function(e) {
					var dataUrl = e.target.result;
					// 根据文件类型显示不同的预览
					if(fileToLoad.type.startsWith('image/')) {
						imageListBox.innerHTML += DOMPurify.sanitize('<div class="image-list-item"><img src="' + dataUrl.replace(/=+$/,'') + '" data-filename="' + fileToLoad.name + '"><span class="image-filename">' + fileToLoad.name + '</span></div>', {ADD_DATA_URI_TAGS: ['img']});
					} else {
						imageListBox.innerHTML += DOMPurify.sanitize('<div class="file-list-item"><a download="' + fileToLoad.name + '" href="' + dataUrl.replace(/=+$/,'') + '"><span class="file-icon">📄</span> ' + fileToLoad.name + '</a></div>', {ADD_DATA_URI_TAGS: ['a']});
					}
					updateContainerStyles();
				};
				previewReader.readAsDataURL(fileToLoad);
			} else {
				// 非文件尾追加模式，或文本文件，正常处理
				var fileReader = new FileReader();
				fileReader.onload = function(fileLoadedEvent){
					var fileName = fileToLoad.name,
						URLFromFileLoaded = fileLoadedEvent.target.result;

					if(fileToLoad.type.slice(0,4) == "text"){
						if(URLFromFileLoaded.slice(0,2) == '==' && URLFromFileLoaded.slice(-2) == '=='){
							mainBox.innerHTML += decryptSanitizer('<a download="' + fileName + '" href="data:,' + URLFromFileLoaded + '">' + fileName + '</a>')
						}else{
							mainBox.innerHTML += DOMPurify.sanitize('<br>' + URLFromFileLoaded.replace(/  /g,' &nbsp;'))
						}
					}else{
						imageListBox.innerHTML += decryptSanitizer('<div class="file-list-item"><a download="' + fileName + '" href="' + URLFromFileLoaded.replace(/=+$/,'') + '"><span class="file-icon">📄</span> ' + fileName + '</a></div>')
					}
					updateContainerStyles();
				};
				
				if(fileToLoad.type.slice(0,4) == "text"){
					fileReader.readAsText(fileToLoad, "UTF-8");
				}else{
					fileReader.readAsDataURL(fileToLoad, "UTF-8");
				}
				
				// 同时读取为二进制数据，用于新的文件尾追加功能
				var binaryReader = new FileReader();
				binaryReader.onload = function(e) {
					binaryFilesForTail.push({
						name: fileToLoad.name,
						type: fileToLoad.type,
						data: e.target.result
					});
				};
				binaryReader.readAsArrayBuffer(fileToLoad);
			}
		})(files[f]);
	}
	
	// 更新消息
	imageMsg.textContent = '已加载 ' + files.length + ' 个文件';
	
	// 重置文件输入
	mainFile.type = '';
	mainFile.type = 'file';
}

//to load an image into the main box - 支持多个图片
function loadImage(){
	var files = imgFile.files;
	if(!files || files.length === 0) return;
	
	// 检查是否为文件尾追加模式
	var encodeMode = document.getElementById('encodeModeSelect');
	var isTailMode = encodeMode && encodeMode.value === 'tail';
	
	// 处理所有选中的图片
	for(var f = 0; f < files.length; f++) {
		(function(fileToLoad) {
			// 在文件尾追加模式下，读取二进制数据并显示预览
			if (isTailMode) {
				// 读取二进制数据用于嵌入
				var binaryReader = new FileReader();
				binaryReader.onload = function(e) {
					binaryFilesForTail.push({
						name: fileToLoad.name,
						type: fileToLoad.type,
						data: e.target.result
					});
				};
				binaryReader.readAsArrayBuffer(fileToLoad);
				
				// 同时读取为 data URL 用于显示预览
				var previewReader = new FileReader();
				previewReader.onload = function(e) {
					var dataUrl = e.target.result;
					if(dataUrl.slice(0,10) == 'data:image') {
						// 显示图片预览
						imageListBox.innerHTML += DOMPurify.sanitize('<div class="image-list-item"><img src="' + dataUrl.replace(/=+$/,'') + '" data-filename="' + fileToLoad.name + '"><span class="image-filename">' + fileToLoad.name + '</span></div>', {ADD_DATA_URI_TAGS: ['img']});
						updateContainerStyles();
					}
				};
				previewReader.readAsDataURL(fileToLoad);
			} else {
				// 非文件尾追加模式，正常处理
				var fileReader = new FileReader();

				fileReader.onload = function(fileLoadedEvent){
					var URLFromFileLoaded = fileLoadedEvent.target.result;
					
					if(URLFromFileLoaded.slice(0,10) != 'data:image'){
						imageMsg.textContent = '文件 ' + fileToLoad.name + ' 不是可识别的图像类型';
						return;
					}
					
					imageListBox.innerHTML += DOMPurify.sanitize('<div class="image-list-item"><img src="' + URLFromFileLoaded.replace(/=+$/,'') + '" data-filename="' + fileToLoad.name + '"><span class="image-filename">' + fileToLoad.name + '</span></div>', {ADD_DATA_URI_TAGS: ['img']});
					updateContainerStyles();
				};
				fileReader.readAsDataURL(fileToLoad);
			}
		})(files[f]);
	}
	
	// 更新消息
	imageMsg.textContent = '已加载 ' + files.length + ' 张图片';
	
	// 重置文件输入
	imgFile.type = '';
	imgFile.type = 'file';
}

// load image for hiding text
var importImage = function(e) {
    var file = e.target.files[0];
    originalCoverFile = file; // 保存原始文件
    var reader = new FileReader();
    reader.onload = function(event) {
        originalCoverDataURL = event.target.result; // 保存原始 data URL
        // set the preview
        document.getElementById('previewContainer').style.display = 'block';
        document.getElementById('preview').src = event.target.result;
        document.getElementById('previewFilename').textContent = file.name;
        
        // 检查是否为文件尾追加模式
        var encodeMode = document.getElementById('encodeModeSelect');
        var isTailMode = encodeMode && encodeMode.value === 'tail';
        
        // 显示图像详细信息
        const previewElement = document.getElementById('preview');
        if (previewElement) {
            previewElement.onload = function() {
                // 只在非文件尾追加模式下计算容量
                if (!isTailMode) {
                    updateCapacity();
                }
                updateImageDetails(previewElement, file, 'imageDetails');
            }
        }
    }
    reader.readAsDataURL(file);
}

// 更新图像详细信息
function updateImageDetails(imgElement, file, detailsElementId) {
    var detailsContainer = document.getElementById(detailsElementId);
    if (!detailsContainer) return;
    
    detailsContainer.innerHTML = '';
    
    // 获取文件扩展名
    var ext = file.name.split('.').pop().toUpperCase();
    
    // 获取文件大小（格式化）
    var fileSize = formatFileSize(file.size);
    
    // 获取图像尺寸
    var width = imgElement.naturalWidth;
    var height = imgElement.naturalHeight;
    
    // 计算PNG和JPG容量
    var pngBits = width * height * 3 - 270;
    var pngMB = (pngBits / (8 * 1024 * 1024)).toFixed(2);
    var jpgBits = Math.floor(pngBits / 20);
    var jpgMB = (jpgBits / (8 * 1024 * 1024)).toFixed(2);
    
    // 创建标签
    var tags = [
        { label: ext, icon: '' },
        { label: width + ' × ' + height, icon: '' },
        { label: fileSize, icon: '' }
    ];
    
    tags.forEach(function(tag) {
        var tagElement = document.createElement('span');
        tagElement.className = 'detail-tag';
        tagElement.textContent = tag.label;
        detailsContainer.appendChild(tagElement);
    });
}

// 格式化文件大小
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    var k = 1024;
    var sizes = ['Bytes', 'KB', 'MB', 'GB'];
    var i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// 防抖机制变量
var updateCapacityTimeout = null;
var lastImageSrc = null;
var cachedPngBits = null;
var cachedJpgBits = null;
var isEncodingInProgress = false; // 标志位：是否正在进行编码操作
var encodingCompleteCooldown = 0; // 编码完成后的冷却时间（毫秒）

//show how much text can be hidden in the image - 优化版，带防抖和缓存
function updateCapacity(forceRecalculate = false){
	// 如果正在进行编码操作，或者在冷却时间内，直接跳过，完全避免卡顿
	if(isEncodingInProgress || Date.now() < encodingCompleteCooldown) {
		return;
	}

	// 检查是否为文件尾追加模式，如果是则不计算容量
	var encodeMode = document.getElementById('encodeModeSelect');
	var isTailMode = encodeMode && encodeMode.value === 'tail';
	if(isTailMode) {
		imageMsg.textContent = '文件尾追加模式：不限制容量';
		return;
	}

	// 防抖：清除之前的定时器
	if(updateCapacityTimeout) {
		clearTimeout(updateCapacityTimeout);
	}

	var combinedContent = getCombinedContent();
	var	textSize = b64EncodeUnicode(combinedContent).replace(/=+$/,'').length * 6;							//text size in bits
	var textSizeMB = (textSize / (8 * 1024 * 1024)).toFixed(2);											//text size in MB

	// 显示处理中消息
	imageMsg.innerHTML = '<span class="blink">处理中</span>';
	
	// 防抖延迟执行
	updateCapacityTimeout = setTimeout(function(){
		// 再次检查编码状态
		if(isEncodingInProgress) {
			return;
		}
		
		try {
			// 检查是否需要重新计算图像容量
			var currentImageSrc = document.getElementById('preview').src;
			var needRecalculateImage = forceRecalculate || lastImageSrc !== currentImageSrc;
			
			var pngBits, jpgBits;
			
			if(needRecalculateImage || cachedPngBits === null) {
				//start measuring png capacity. Subtract 4 bits used to encode k, 48 for the end marker
				var shadowCanvas = document.createElement('canvas'),
					shadowCtx = shadowCanvas.getContext('2d', { willReadFrequently: true });
				shadowCanvas.style.display = 'none';

				shadowCanvas.width = preview.naturalWidth;
				shadowCanvas.height = preview.naturalHeight;
				shadowCtx.drawImage(preview, 0, 0, shadowCanvas.width, shadowCanvas.height);
				
				var imageData = shadowCtx.getImageData(0, 0, shadowCanvas.width, shadowCanvas.height),
					opaquePixels = 0;
				for(var i = 3; i < imageData.data.length; i += 4){				//look at alpha channel values
					if(imageData.data[i] == 255) opaquePixels++					//use pixels with full opacity only
				}
				pngBits = opaquePixels * 3 - 270;								//4 bits used to encode k, 48 for the end marker, 218 buffer for second message
				
				// 缓存结果
				cachedPngBits = pngBits;
				lastImageSrc = currentImageSrc;
				
				//now measure jpeg capacity
				if(document.getElementById('preview').src.slice(11,15) == 'jpeg'){					//true jpeg capacity calculation
					var lumaCoefficients = [],
						count = 0;
					jsSteg.getCoefficients(document.getElementById('preview').src, function(coefficients){
						var subSampling = 1;
						for(var index = 1; index <= 3; index++){						//first luma, then chroma channels, index 0 is always empty
							lumaCoefficients = coefficients[index];
							if(lumaCoefficients){
								if(index != 1) subSampling = Math.floor(coefficients[1].length / lumaCoefficients.length);
				 	 			for (var i = 0; i < lumaCoefficients.length; i++) {
									for (var j = 0; j < 64; j++) {
										if(lumaCoefficients[i][j] != 0) count += subSampling		//if subsampled, multiply the count since it won't be upon re-encoding
				   	 				}
								}
								if(index == 1) var firstCount = count
							}else{
								count += firstCount													//repeat count if the channel appears not to exist (bug in js-steg)
							}
						}
						jpgBits = Math.floor(count - 270);
						cachedJpgBits = jpgBits;
							
							// Convert bits to MB
							var pngMB = (pngBits / (8 * 1024 * 1024)).toFixed(2);
							var jpgMB = (jpgBits / (8 * 1024 * 1024)).toFixed(2);

							imageMsg.textContent = '可隐藏：PNG ' + pngMB + 'MB，JPG ' + jpgMB + 'MB。当前内容：' + textSizeMB + 'MB'
					})
				}else{															//no jpeg, so estimate capacity for a normal image
					jpgBits = Math.floor(pngBits / 20);
					cachedJpgBits = jpgBits;
					
					// Convert bits to MB
					var pngMB = (pngBits / (8 * 1024 * 1024)).toFixed(2);
					var jpgMB = (jpgBits / (8 * 1024 * 1024)).toFixed(2);

					imageMsg.textContent = '可隐藏：PNG ' + pngMB + 'MB，JPG 至少' + jpgMB + 'MB。当前内容：' + textSizeMB + 'MB'
				}
			} else {
				// 使用缓存的结果
				pngBits = cachedPngBits;
				jpgBits = cachedJpgBits;
				
				// Convert bits to MB
				var pngMB = (pngBits / (8 * 1024 * 1024)).toFixed(2);
				var jpgMB = (jpgBits / (8 * 1024 * 1024)).toFixed(2);

				imageMsg.textContent = '可隐藏：PNG ' + pngMB + 'MB，JPG 至少' + jpgMB + 'MB。当前内容：' + textSizeMB + 'MB'
			}
		} catch(e) {
			console.error('updateCapacity error:', e);
			imageMsg.textContent = '计算容量时出错，但图像仍然可用';
		}
	}, 300); // 300ms 防抖延迟
}

var base64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

//UTF8 to base64 and back, from Mozilla Foundation
function b64EncodeUnicode(str) {
    return btoa(encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, function(match, p1) {
        return String.fromCharCode('0x' + p1);
    }));
}

function b64DecodeUnicode(str) {
    return decodeURIComponent(atob(str).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
}

//retrieves base64 string from binary array. No error checking
function fromBin(input){
	var length = input.length - (input.length % 6),
		output = new Array(length / 6),
		index = 0;
	
	for(var i = 0; i < length; i = i+6) {
		index = 0;
		for(var j = 0; j < 6; j++){
			index = 2 * index + input[i+j]
		}
		output[i / 6] = base64.charAt(index)
    }
	return output.join('')
}

//makes the binary equivalent (array) of a base64 string. No error checking
function toBin(input){
	var output = new Array(input.length * 6),
		code = 0,
		digit = 0,
		divider = 32;
	
    for(var i = 0; i < input.length; i++) {
		code = base64.indexOf(input.charAt(i));
		divider = 32;
		for(var j = 0; j < 5; j++){
			digit = code >= divider ? 1 : 0;
			code -= digit * divider;
			divider = divider / 2;
			output[6 * i + j] = digit
		}
		output[6 * i + 5] = code;
    }
	return output
}

// 获取合并内容（图片列表 + 文本框）
function getCombinedContent() {
	var imageContent = imageListBox.innerHTML.trim();
	var textContent = mainBox.innerHTML.trim();
	var combined = '';
	
	if(imageContent) {
		combined += '<div class="stego-image-section">' + imageContent + '</div>';
	}
	if(textContent) {
		combined += '<div class="stego-text-section">' + textContent + '</div>';
	}
	
	return combined;
}

// 存储处理后的图像数据
var processedImageData = null;
var processedImageFilename = 'stego-image.png';

// 存储提取的内容
var extractedContent = null;

// 存储原始封面文件和原始 data URL
var originalCoverFile = null;
var originalCoverDataURL = null;

// 存储二进制文件数据，用于文件尾追加（新功能）
var binaryFilesForTail = []; // 存储 {name, type, data: ArrayBuffer}
var textForTail = ''; // 存储纯文本内容

// 启用嵌入屏幕下载按钮
function enableDownload() {
    downloadBtn.disabled = false;
    // 普通模式下恢复按钮文本为"下载"
    if (!processedImagesForDownload || processedImagesForDownload.length === 0) {
        downloadBtn.textContent = '下载';
    }
}

// 启用提取屏幕下载按钮
function enableDecodeDownload() {
    downloadBtnDecode.disabled = false;
}

// 禁用提取屏幕下载按钮
function disableDecodeDownload() {
    downloadBtnDecode.disabled = true;
    extractedContent = null;
}

// 禁用下载按钮
function disableDownload() {
    downloadBtn.disabled = true;
    processedImageData = null;
    // 清空处理后的图片数据
    processedImagesForDownload = [];
    // 恢复按钮文本为"下载"
    downloadBtn.textContent = '下载';
}

// 下载处理后的图像
function downloadProcessedImage() {
    // 检查是否有处理后的多载体图片
    if (processedImagesForDownload && processedImagesForDownload.length > 0) {
        // 载体库模式 - 逐个下载所有文件
        downloadAllImagesSequentially();
        return;
    }
    
    // 普通模式 - 下载单个文件
    if (!processedImageData) {
        imageMsg.textContent = '没有可下载的图像';
        return;
    }
    
    var link = document.createElement('a');
    link.href = processedImageData;
    link.download = processedImageFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// 逐个下载所有图片
function downloadAllImagesSequentially() {
    if (!processedImagesForDownload || processedImagesForDownload.length === 0) {
        return;
    }
    
    var index = 0;
    
    function downloadNext() {
        if (index >= processedImagesForDownload.length) {
            imageMsg.textContent = '所有文件下载完成！';
            return;
        }
        
        var img = processedImagesForDownload[index];
        var link = document.createElement('a');
        link.href = img.data;
        link.download = img.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        imageMsg.textContent = '正在下载 ' + (index + 1) + '/' + processedImagesForDownload.length + ': ' + img.name;
        
        index++;
        
        // 延迟500ms下载下一个，避免浏览器拦截
        setTimeout(downloadNext, 500);
    }
    
    downloadNext();
}

// 辅助函数：写入 4 字节无符号整数（小端序）
function writeUint32LE(uint8Array, offset, value) {
    uint8Array[offset] = value & 0xFF;
    uint8Array[offset + 1] = (value >> 8) & 0xFF;
    uint8Array[offset + 2] = (value >> 16) & 0xFF;
    uint8Array[offset + 3] = (value >> 24) & 0xFF;
}

// 辅助函数：读取 4 字节无符号整数（小端序）
function readUint32LE(uint8Array, offset) {
    return (uint8Array[offset]) |
           (uint8Array[offset + 1] << 8) |
           (uint8Array[offset + 2] << 16) |
           (uint8Array[offset + 3] << 24);
}

// 辅助函数：写入字符串
function writeString(uint8Array, offset, str) {
    var encoder = new TextEncoder();
    var bytes = encoder.encode(str);
    for (var i = 0; i < bytes.length; i++) {
        uint8Array[offset + i] = bytes[i];
    }
    return bytes.length;
}

// 辅助函数：读取字符串
function readString(uint8Array, offset, length) {
    var decoder = new TextDecoder();
    return decoder.decode(uint8Array.subarray(offset, offset + length));
}

// 简化的文件尾追加函数（使用可靠的旧格式）
function appendToFileTail(){    
    // 收集内容
    var combinedContent = getCombinedContent();
    
    // 处理二进制文件数据（文件尾追加模式下的图片和文件）
    var binaryContent = '';
    if(binaryFilesForTail && binaryFilesForTail.length > 0) {
        binaryFilesForTail.forEach(function(fileData) {
            // 将 ArrayBuffer 转换为 Base64
            var bytes = new Uint8Array(fileData.data);
            var binary = '';
            for(var i = 0; i < bytes.byteLength; i++) {
                binary += String.fromCharCode(bytes[i]);
            }
            var base64 = btoa(binary);
            var mimeType = fileData.type || 'application/octet-stream';
            var dataUrl = 'data:' + mimeType + ';base64,' + base64;
            
            // 根据文件类型生成不同的 HTML
            if(mimeType.startsWith('image/')) {
                binaryContent += '<div class="image-list-item"><img src="' + dataUrl + '" data-filename="' + fileData.name + '"><span class="image-filename">' + fileData.name + '</span></div>';
            } else {
                binaryContent += '<div class="file-list-item"><a download="' + fileData.name + '" href="' + dataUrl + '"><span class="file-icon">📄</span> ' + fileData.name + '</a></div>';
            }
        });
    }
    
    // 合并二进制内容和其他内容
    if(binaryContent) {
        combinedContent = '<div class="stego-image-section">' + binaryContent + '</div>' + combinedContent;
    }
    
    // 检查是否有内容需要隐藏
    if(!combinedContent || combinedContent.trim() === ''){        
        imageMsg.textContent = '没有要隐藏的内容';
        throw("box empty of content");
    }
    if(!originalCoverFile && preview.src.length < 100){                                                                             
        imageMsg.textContent = '请在点击此按钮前加载图像';
        throw("no image loaded");
    }
    imageMsg.innerHTML = '<span class="blink">处理中</span>';                //Get blinking message started
    
    // 设置编码进行中的标志位，防止updateCapacity被触发
    isEncodingInProgress = true;
    
    var pwdArray = imagePwd.value.split('|');
    var password = pwdArray[0];
    
    // 如果用户未输入密码，使用固定高强度密码
    if(!password || password.trim() === '') {
        password = DEFAULT_HIGH_STRENGTH_PASSWORD;
    }
    
    // 压缩内容
    var compressedData = LZString.compressToBase64(combinedContent).replace(/=+$/,'');
    
    // 准备要追加的数据
    var marker = "PASSLOK_STEGO_TAIL";
    var dataToAppend;
    if(password) {
        dataToAppend = marker + password + '|' + compressedData + marker;
    } else {
        dataToAppend = marker + compressedData + marker;
    }
    
    // 使用原始文件或从 preview.src 获取
    var processImage = function() {
        if (originalCoverFile) {
            var reader = new FileReader();
            reader.onload = function(e) {
                var arrayBuffer = e.target.result;
                var contentType = originalCoverFile.type || 'image/png';
                processImageData(arrayBuffer, contentType, dataToAppend);
            };
            reader.readAsArrayBuffer(originalCoverFile);
        } else {
            fetch(preview.src)
                .then(response => {
                    var contentType = response.headers.get('content-type');
                    return response.blob().then(blob => ({ blob, contentType }));
                })
                .then(({ blob, contentType }) => {
                    return blob.arrayBuffer().then(arrayBuffer => ({ arrayBuffer, contentType }));
                })
                .then(({ arrayBuffer, contentType }) => {
                    processImageData(arrayBuffer, contentType, dataToAppend);
                })
                .catch(error => {
                    console.error('Error appending data:', error);
                    imageMsg.textContent = '追加数据时出错: ' + error.message;
                });
        }
    };
    
    // 处理图像数据的核心函数
    var processImageData = function(arrayBuffer, contentType, dataToAppend) {
        var textEncoder = new TextEncoder();
        var dataBytes = textEncoder.encode(dataToAppend);
        
        // 创建新的 ArrayBuffer
        var newBuffer = new ArrayBuffer(arrayBuffer.byteLength + dataBytes.length);
        var newUint8Array = new Uint8Array(newBuffer);
        
        // 复制原始图像
        newUint8Array.set(new Uint8Array(arrayBuffer), 0);
        
        // 追加数据
        newUint8Array.set(dataBytes, arrayBuffer.byteLength);
        
        // 创建新的 blob
        var newBlob = new Blob([newUint8Array], {type: contentType});
        var newUrl = URL.createObjectURL(newBlob);
        
        // 更新预览
        preview.src = newUrl;
        
        // 存储下载数据
        processedImageData = newUrl;
        processedImageFilename = 'stego-image-tail.' + (contentType.includes('png') ? 'png' : 'jpg');
        
        // 启用下载
        enableDownload();
        
        // 显示成功消息
        imageMsg.textContent = '数据已追加到图像文件尾。点击下载按钮保存图像。';
        
        // 设置冷却时间
        encodingCompleteCooldown = Date.now() + 10000;
        
        // 清除编码标志位
        setTimeout(function() {
            isEncodingInProgress = false;
        }, 2000);
        
        // 清理
        imagePwd.value = '';
        binaryFilesForTail = [];
        textForTail = '';
    };
    
    processImage();
}

// ========== 多载体编码功能 ==========
// 处理多个载体的编码，使用文件尾追加，逐个下载
function encodeMultipleCarriers() {
  var text = getCombinedContent();
  
  if(!text){
    imageMsg.textContent = '没有要隐藏的内容';
    throw("box empty of content");
  }
  
  if(selectedCarriers.length === 0){
    imageMsg.textContent = '没有选择载体，请先导入隐藏文件';
    throw("no carriers selected");
  }
  
  imageMsg.innerHTML = '<span class="blink">处理中 (0/' + selectedCarriers.length + ')</span>';
  isEncodingInProgress = true;
  
  var pwdArray = imagePwd.value.split('|');
  
  // 如果用户未输入密码，使用固定高强度密码
  if(!pwdArray[0] || pwdArray[0].trim() === '') {
    pwdArray[0] = DEFAULT_HIGH_STRENGTH_PASSWORD;
  }
  
  var password = pwdArray[0];
  
  // 压缩完整内容
  var compressedData = LZString.compressToBase64(text).replace(/=+$/,'');
  
  // 准备标记
  var marker = "PASSLOK_STEGO_TAIL";
  
  // 计算每个载体应该存放的数据大小
  var numCarriers = selectedCarriers.length;
  
  // 将压缩数据分成numCarriers份
  var chunkSize = Math.ceil(compressedData.length / numCarriers);
  var dataChunks = [];
  
  for(var i = 0; i < numCarriers; i++) {
    var start = i * chunkSize;
    var end = Math.min(start + chunkSize, compressedData.length);
    var chunk = compressedData.substring(start, end);
    
    // 为每个分块添加索引信息，便于提取时重组
    var chunkWithIndex = i + '|' + numCarriers + '|' + chunk;
    
    var dataToAppend;
    if(password) {
      dataToAppend = marker + password + '|' + chunkWithIndex + marker;
    } else {
      dataToAppend = marker + chunkWithIndex + marker;
    }
    
    dataChunks.push(dataToAppend);
  }
  
  var processedImages = [];
  var completedCount = 0;
  
  // 完成所有编码后的处理
  function onAllEncodingComplete() {
    imagePwd.value = '';
    
    // 设置冷却时间
    encodingCompleteCooldown = Date.now() + 10000;
    setTimeout(function() {
      isEncodingInProgress = false;
    }, 2000);
    
    if(processedImages.length === 0) {
      imageMsg.textContent = '编码失败，没有生成任何图像';
      return;
    }
    
    // 存储处理后的图片数据
    processedImagesForDownload = processedImages;
    
    // 显示完成消息
    imageMsg.textContent = '处理完成！共生成 ' + processedImages.length + ' 个载密体文件，点击下方按钮下载全部';
    
    // 启用原来的下载按钮
    var downloadBtn = document.getElementById('downloadBtn');
    downloadBtn.disabled = false;
    downloadBtn.textContent = '下载';
  }
  
  // 逐个处理载体
  function processNextCarrier(index) {
    if(index >= selectedCarriers.length) {
      return;
    }
    
    var carrier = selectedCarriers[index];
    var dataToAppend = dataChunks[index];
    
    imageMsg.innerHTML = '<span class="blink">处理中 (' + (index + 1) + '/' + selectedCarriers.length + ') - ' + carrier.name + '</span>';
    
    // 将dataURL转换为Blob进行处理
    var base64Data = carrier.dataUrl.split(',')[1];
    var byteString = atob(base64Data);
    var ab = new ArrayBuffer(byteString.length);
    var ia = new Uint8Array(ab);
    for(var i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i);
    }
    
    var contentType = carrier.type || 'image/png';
    
    // 追加数据到文件尾
    var textEncoder = new TextEncoder();
    var dataBytes = textEncoder.encode(dataToAppend);
    
    // 创建新的 ArrayBuffer
    var newBuffer = new ArrayBuffer(ab.byteLength + dataBytes.length);
    var newUint8Array = new Uint8Array(newBuffer);
    
    // 复制原始图像
    newUint8Array.set(new Uint8Array(ab), 0);
    
    // 追加数据
    newUint8Array.set(dataBytes, ab.byteLength);
    
    // 创建新的 blob
    var newBlob = new Blob([newUint8Array], {type: contentType});
    var newUrl = URL.createObjectURL(newBlob);
    
    // 保存处理后的图片
    var extension = contentType.includes('png') ? 'png' : 'jpg';
    var filename = 'stego_' + (index + 1) + '_' + carrier.name.replace(/\.[^/.]+$/, '') + '.' + extension;
    
    processedImages.push({
      name: filename,
      data: newUrl
    });
    
    console.log('载体处理成功:', carrier.name);
    
    completedCount++;
    if(completedCount >= selectedCarriers.length) {
      onAllEncodingComplete();
    } else {
      // 继续处理下一个载体
      processNextCarrier(index + 1);
    }
  }
  
  // 开始处理第一个载体
  processNextCarrier(0);
}

//function to encode mainBox into the image
function encode(){
	var text = getCombinedContent();
	var isPNG = this.id == 'encodePNGBtn';

	if(!text){
		imageMsg.textContent = '没有要隐藏的内容';
		throw("box empty of content")
	}
	if(!originalCoverDataURL && preview.src.length < 100){																			//no image loaded
		imageMsg.textContent = '请在点击此按钮前加载图像';
		throw("no image loaded")
	}
	imageMsg.innerHTML = '<span class="blink">处理中</span>';				//Get blinking message started
	
	// 设置编码进行中的标志位，防止updateCapacity被触发
	isEncodingInProgress = true;
	
	// 始终使用压缩
	var array2embed = toBin(LZString.compressToBase64(text).replace(/=+$/,''))
	
	var pwdArray = imagePwd.value.split('|'); 														//in case there is a hidden message and password
	
	// 如果用户未输入密码，使用固定高强度密码
	if(!pwdArray[0] || pwdArray[0].trim() === '') {
		pwdArray[0] = DEFAULT_HIGH_STRENGTH_PASSWORD;
	}
	
	// 智能密码始终禁用
	var iter = 0;
	
	if(pwdArray[1]) var iter2 = 0;		//for hidden message
	if(pwdArray[2]){
		var array2embed2 = toBin(LZString.compressToBase64(pwdArray[2]).replace(/=+$/,''))
	}
	
	function onEncodingComplete(msg) {
		imagePwd.value = '';
		
		// 设置冷却时间：编码完成后的 10 秒内完全禁用 updateCapacity（确保绝对安全）
		encodingCompleteCooldown = Date.now() + 10000;
		
		// 延迟清除编码进行中的标志
		setTimeout(function() {
			isEncodingInProgress = false;
		}, 2000);
		
		if(msg) {
			imageMsg.textContent = msg;
			return;
		}
		
		// Store the image data for download
		processedImageData = preview.src;
		processedImageFilename = 'stego-image.' + (isPNG ? 'png' : 'jpg');
		
		// Enable download button
		enableDownload();
		
		// Update message
		imageMsg.textContent = '数据已隐藏在图像中。点击下载按钮保存图像。';
	}
	
	// 先恢复原始图像，再进行编码
	var encodeWithOriginal = function() {
		if(isPNG){
			setTimeout(function(){
				encodePNG(preview,array2embed,pwdArray[0],onEncodingComplete,
				false,iter,															//iter: add extra computations for weak Passwords; false: add extra noise even if compressed
				array2embed2,pwdArray[1],iter2										//for hidden message, if any
				);
				imagePwd.value = ''
			},10)
		}else{
			setTimeout(function(){
				encodeJPG(preview,array2embed,pwdArray[0],onEncodingComplete,
				false,iter,
				array2embed2,pwdArray[1],iter2
				);
				imagePwd.value = ''
			},10)
		}
	};
	
	if(originalCoverDataURL) {
		// 使用原始 data URL
		preview.src = originalCoverDataURL;
		// 等待图像加载完成后再编码
		preview.onload = function() {
			// 编码前临时禁用 onload，防止编码过程中再次触发
			preview.onload = null;
			encodeWithOriginal();
		};
	} else {
		// 没有原始 data URL，直接编码，先禁用 onload
		preview.onload = null;
		encodeWithOriginal();
	}
}

// 存储提取到的文件信息
var extractedFiles = [];

// 给链接添加不可编辑属性
function makeLinksNonEditable(container) {
	var links = container.querySelectorAll('a');
	links.forEach(function(link) {
		link.setAttribute('contenteditable', 'false');
		link.setAttribute('draggable', 'false');
		// 确保链接作为一个整体
		link.style.display = 'inline-block';
		link.style.userSelect = 'all';
		link.style.webkitUserSelect = 'all';
	});
}

// 确保提取页面的链接可以正常跳转
function makeDecodeLinksClickable(container) {
	var links = container.querySelectorAll('a');
	links.forEach(function(link) {
		// 确保链接有 target="_blank" 属性
		if (!link.hasAttribute('target')) {
			link.setAttribute('target', '_blank');
		}
		// 确保链接可以点击（移除可能存在的阻止跳转事件）
		link.style.pointerEvents = 'auto';
	});
	
	// 处理链接标签，让它们可以点击跳转
	var linkTags = container.querySelectorAll('.link-tag');
	linkTags.forEach(function(tag) {
		// 提取 [内容] 中的内容
		var text = tag.textContent;
		var content = text.replace(/^\[|\]$/g, '');
		
		// 检查是否是URL
		var isUrl = /^(https?:\/\/|www\.)/i.test(content);
		
		if (isUrl) {
			// 如果是URL，添加点击跳转
			tag.style.cursor = 'pointer';
			tag.style.textDecoration = 'underline';
			tag.title = '点击打开链接';
			
			tag.addEventListener('click', function(e) {
				e.stopPropagation();
				var url = content;
				if (!url.startsWith('http')) {
					url = 'https://' + url;
				}
				window.open(url, '_blank');
			});
		}
	});
}

// 处理提取的内容，分离图片和文本
function processExtractedContent(content, isDecodeScreen) {
	var boxElement = isDecodeScreen ? mainBoxDecode : mainBox;
	
	// 重置提取文件列表
	extractedFiles = [];
	
	// 尝试解析内容
	var tempDiv = document.createElement('div');
	tempDiv.innerHTML = content;
	
	// 无论是否有分离的内容，在提取页面都直接将所有内容放入文本框
	if(isDecodeScreen) {
		// 提取页面：直接显示所有内容
		boxElement.innerHTML = content;
		// 更新保存的内容状态
		if (boxElement._lastContent !== undefined) {
			boxElement._lastContent = content;
		}
		collectExtractedFiles(tempDiv);
		// 给所有链接添加不可编辑属性
		makeLinksNonEditable(boxElement);
		// 确保链接可以跳转
		makeDecodeLinksClickable(boxElement);
		// 为所有图片容器设置不可编辑属性
		var imageContainers = boxElement.querySelectorAll('.cover-image-list-item, .image-list-item, .carrier-library-item');
		imageContainers.forEach(function(container) {
			container.contentEditable = 'false';
		});
		// 为所有图片设置不可编辑属性
		var images = boxElement.querySelectorAll('img');
		images.forEach(function(img) {
			img.contentEditable = 'false';
		});
		
		// 检查每个提取结果块，如果只有图片则隐藏复制按钮
		var resultBlocks = boxElement.querySelectorAll('.extracted-result-block');
		resultBlocks.forEach(function(block) {
			var contentDiv = block.querySelector('.extracted-result-content');
			var copyBtn = block.querySelector('.copy-text-btn');
			if (contentDiv && copyBtn) {
				// 克隆内容div以进行检查
				var cloneDiv = contentDiv.cloneNode(true);
				
				// 移除图片区域容器
				var imageSections = cloneDiv.querySelectorAll('.stego-image-section');
				imageSections.forEach(function(el) { el.remove(); });
				
				// 移除图片列表容器（包含图片和文件名）
				var imageListItems = cloneDiv.querySelectorAll('.image-list-item, .file-list-item');
				imageListItems.forEach(function(el) { el.remove(); });
				
				// 移除图片文件名元素
				var fileNames = cloneDiv.querySelectorAll('.image-filename, .extracted-filename, .decode-filename');
				fileNames.forEach(function(el) { el.remove(); });
				
				// 移除下载链接
				var downloadLinks = cloneDiv.querySelectorAll('a[download]');
				downloadLinks.forEach(function(el) { el.remove(); });
				
				// 移除图片元素
				var imgs = cloneDiv.querySelectorAll('img');
				imgs.forEach(function(el) { el.remove(); });
				
				// 获取纯文本
				var text = cloneDiv.textContent || cloneDiv.innerText;
				text = text.replace(/\s+/g, ' ').trim();
				
				// 如果没有可复制的文本，隐藏复制按钮
				if (text.length === 0) {
					copyBtn.style.display = 'none';
				}
			}
		});
	} else {
		// 嵌入页面：保持原有逻辑
		var imageListBoxTarget = imageListBox;
		var imageSection = tempDiv.querySelector('.stego-image-section');
		var textSection = tempDiv.querySelector('.stego-text-section');
		
		if(imageSection || textSection) {
			// 有分离的内容
			if(imageListBoxTarget && imageSection) {
				imageListBoxTarget.innerHTML = imageSection.innerHTML;
				// 收集提取到的文件信息
				collectExtractedFiles(imageSection);
			}
			if(textSection) {
				boxElement.innerHTML = textSection.innerHTML;
				// 给所有链接添加不可编辑属性
				makeLinksNonEditable(boxElement);
			} else if(imageSection && !imageListBoxTarget) {
				// 直接显示所有内容
				boxElement.innerHTML = content;
				collectExtractedFiles(tempDiv);
				// 给所有链接添加不可编辑属性
				makeLinksNonEditable(boxElement);
			}
		} else {
			// 没有分离的内容，直接显示
			boxElement.innerHTML = content;
			collectExtractedFiles(tempDiv);
			// 给所有链接添加不可编辑属性
			makeLinksNonEditable(boxElement);
		}
	}
	
	// 动态调整提取屏幕的容器样式
	if(isDecodeScreen) {
		updateDecodeContainerStyles();
	}
}

// 收集提取到的文件信息
function collectExtractedFiles(containerElement) {
	var fileLinks = containerElement.querySelectorAll('a[download][href^="data:"]');
	var images = containerElement.querySelectorAll('img[src^="data:"]');
	
	fileLinks.forEach(function(link) {
		extractedFiles.push({
			type: 'file',
			name: link.getAttribute('download') || 'downloaded_file',
			data: link.getAttribute('href'),
			element: link
		});
	});
	
	images.forEach(function(img, index) {
		var src = img.getAttribute('src');
		var ext = 'png';
		
		if (src.startsWith('data:image/jpeg') || src.startsWith('data:image/jpg')) {
			ext = 'jpg';
		} else if (src.startsWith('data:image/gif')) {
			ext = 'gif';
		} else if (src.startsWith('data:image/webp')) {
			ext = 'webp';
		} else if (src.startsWith('data:image/bmp')) {
			ext = 'bmp';
		}
		
		var originalName = img.getAttribute('alt') || img.getAttribute('title') || img.getAttribute('data-filename') || '';
		
		if (!originalName) {
			var parentElement = img.parentElement;
			if (parentElement) {
				var filenameSpan = parentElement.querySelector('.image-filename');
				if (filenameSpan && filenameSpan.textContent) {
					originalName = filenameSpan.textContent.trim();
				}
			}
		}
		
		if (!originalName) {
			var nextSibling = img.nextElementSibling;
			if (nextSibling && nextSibling.classList && nextSibling.classList.contains('image-filename')) {
				originalName = nextSibling.textContent.trim();
			}
		}
		
		var fileName;
		if (originalName) {
			fileName = originalName;
			if (!fileName.match(/\.(png|jpg|jpeg|gif|webp|bmp)$/i)) {
				fileName = fileName.replace(/\.[^.]+$/, '') + '.' + ext;
			}
		} else {
			fileName = 'extracted_image_' + (index + 1) + '.' + ext;
		}
		
		extractedFiles.push({
			type: 'image',
			name: fileName,
			data: src,
			element: img
		});
	});
}

//extract text from the image
function decode(){  
	// Determine which screen's elements to use
	var isDecodeScreen = decodeScr.style.display !== 'none';
	var msgElement = isDecodeScreen ? imageMsgDecode : imageMsg;
	var pwdElement = isDecodeScreen ? imagePwdDecode : imagePwd;
	var boxElement = isDecodeScreen ? mainBoxDecode : mainBox;
	var previewElement = preview;

	// 检查是否有多个待解码图片
	if (isDecodeScreen && imagesToDecode && imagesToDecode.length > 0) {
		// 有多个图片，使用批量解码
		decodeMultipleImages(imagesToDecode, msgElement, pwdElement, boxElement, isDecodeScreen);
		return;
	}

	// 提取页面没有导入图片时提示用户
	if (isDecodeScreen && (!imagesToDecode || imagesToDecode.length === 0)) {
		msgElement.textContent = '请先导入图像';
		return;
	}

	// 单个图片解码（原有逻辑）
	msgElement.innerHTML = '<span class="blink">处理中</span>';

	var pwdArray = pwdElement.value.split('|');

	// 如果用户未输入密码，使用固定高强度密码
	if(!pwdArray[0] || pwdArray[0].trim() === '') {
		pwdArray[0] = DEFAULT_HIGH_STRENGTH_PASSWORD;
	}

	// First check for file tail steganography - 始终使用压缩
	checkFileTailStego(previewElement, pwdArray[0], true, function(tailData, tailMsg){
		if(tailMsg && tailMsg.slice(0,6) == 'Reveal'){
			var content = decryptSanitizer(tailData);
			// 获取文件名并包装内容
			var fileName = document.getElementById('previewFilename').textContent || '未知文件';
			var wrappedContent = '<div class="extracted-result-block"><div class="extracted-image-title-row"><div class="extracted-image-title" contenteditable="false" spellcheck="false">' + fileName + ' - 提取结果 1</div><button class="copy-text-btn" contenteditable="false" onclick="copyExtractedText(this)" title="复制纯文本">复制文本</button></div><div class="extracted-result-content">' + content + '</div></div>';
			processExtractedContent(wrappedContent, isDecodeScreen);
			if(isDecodeScreen) {
				extractedContent = wrappedContent;
				enableDecodeDownload();
			}
			msgElement.textContent = '从文件尾提取成功';
			boxElement.focus();
			pwdElement.value = '';
			return;
		}
		
		// If no file tail data found, try regular steganography - 智能密码始终禁用
		var iter = 0;

		if(pwdArray[1]) var iter2 = 0;

		setTimeout(function(){
			decodeImage(previewElement,pwdArray[0],function(textBin,msg){
				var content;
				// 始终使用压缩
				content = decryptSanitizer(LZString.decompressFromBase64(fromBin(textBin)))
				// 获取文件名并包装内容
				var fileName = document.getElementById('previewFilename').textContent || '未知文件';
				var wrappedContent = '<div class="extracted-result-block"><div class="extracted-image-title-row"><div class="extracted-image-title" contenteditable="false" spellcheck="false">' + fileName + ' - 提取结果 1</div><button class="copy-text-btn" contenteditable="false" onclick="copyExtractedText(this)" title="复制纯文本">复制文本</button></div><div class="extracted-result-content">' + content + '</div></div>';
			processExtractedContent(wrappedContent, isDecodeScreen);
				if(isDecodeScreen) {
					extractedContent = wrappedContent;
					enableDecodeDownload();
				}
				if(msg && msg.slice(0,6) == '提取'){
					msg = '提取成功';
					boxElement.focus()
				}else{
					pwdElement.focus()
				}
				pwdElement.value = '';
				msgElement.textContent = msg
				},
				false,iter,
				
				pwdArray[1],function(textBin,msg){
				// 始终使用压缩
				msgElement.innerHTML = decryptSanitizer(LZString.decompressFromBase64(fromBin(textBin)))
				},
				iter2);
		},10);
	});
}

// 批量解码多个图片
function decodeMultipleImages(images, msgElement, pwdElement, boxElement, isDecodeScreen) {
	var pwdArray = pwdElement.value.split('|');
	
	// 如果用户未输入密码，使用固定高强度密码
	if(!pwdArray[0] || pwdArray[0].trim() === '') {
		pwdArray[0] = DEFAULT_HIGH_STRENGTH_PASSWORD;
	}
	
	var password = pwdArray[0];
	var totalImages = images.length;
	var processedCount = 0;
	var extractedDataList = []; // 存储所有提取到的数据

	// 重置分块数据
	extractedChunks = [];
	expectedChunkCount = 0;

	msgElement.innerHTML = '<span class="blink">正在处理第 1/' + totalImages + ' 个图片...</span>';

	// 处理单个图片
	function processSingleImage(imageData, index) {
		// 创建临时图片元素
		var tempImg = new Image();
		tempImg.src = imageData.dataUrl;

		tempImg.onload = function() {
			// 先检查文件尾隐写
			checkFileTailStego(tempImg, password, true, function(tailData, tailMsg) {
				if (tailMsg && tailMsg.slice(0,6) == 'Reveal') {
					// 找到了文件尾数据
					var content = decryptSanitizer(tailData);
					extractedDataList.push({
						imageName: imageData.name,
						content: content
					});
					processedCount++;
					continueProcessing();
				} else {
					// 没有找到文件尾数据，尝试DCT/LSB解码
					var iter = 0;
					decodeImage(tempImg, password, function(textBin, msg) {
						// 检查是否成功提取到数据
						if(textBin && textBin.length > 0 && msg && msg.indexOf('提取成功') !== -1) {
							var content = decryptSanitizer(LZString.decompressFromBase64(fromBin(textBin)));
							// 再次检查内容是否有效
							if(content && content.trim() !== '' && content !== 'null' && content !== 'undefined') {
								extractedDataList.push({
									imageName: imageData.name,
									content: content
								});
							}
						}
						processedCount++;
						continueProcessing();
					}, false, iter, null, function(textBin, msg) {
						// DCT解码失败，记录无数据
						processedCount++;
						continueProcessing();
					});
				}
			});
		};
	}

	// 继续处理下一个图片或完成
	function continueProcessing() {
		if (processedCount < totalImages) {
			msgElement.innerHTML = '<span class="blink">正在处理第 ' + (processedCount + 1) + '/' + totalImages + ' 个图片...</span>';
			processSingleImage(images[processedCount], processedCount);
		} else {
			// 所有图片处理完毕
			if (extractedDataList.length > 0) {
				// 每个提取结果单独一块区域，标题右侧添加复制按钮
				var allContent = extractedDataList.map(function(item, idx) {
					return '<div class="extracted-result-block"><div class="extracted-image-title-row"><div class="extracted-image-title" contenteditable="false" spellcheck="false">' + item.imageName + ' - 提取结果 ' + (idx + 1) + '</div><button class="copy-text-btn" contenteditable="false" onclick="copyExtractedText(this)" title="复制纯文本">复制文本</button></div><div class="extracted-result-content">' + item.content + '</div></div>';
				}).join('\n');
				
				processExtractedContent(allContent, isDecodeScreen);
				if(isDecodeScreen) {
					extractedContent = allContent;
					enableDecodeDownload();
				}
				msgElement.textContent = '提取成功！共处理 ' + totalImages + ' 个图片，提取到 ' + extractedDataList.length + ' 个数据';
				boxElement.focus();
				pwdElement.value = '';
			} else {
				msgElement.textContent = '未能从任何图片中提取到数据';
				pwdElement.value = '';
			}
		}
	}

	// 开始处理第一个图片
	processSingleImage(images[0], 0);
}

// Check for file tail steganography
function checkFileTailStego(imageElement, password, compressed, callback){
	// Fetch the image as blob
	fetch(imageElement.src)
		.then(response => response.blob())
		.then(blob => blob.arrayBuffer())
		.then(arrayBuffer => {
			var decoder = new TextDecoder();
			var imageData = decoder.decode(arrayBuffer);
			
			// Look for our marker
			var marker = "PASSLOK_STEGO_TAIL";
			var startIndex = imageData.indexOf(marker);
			
			if(startIndex !== -1){
				// Found the marker, extract the data
				var endIndex = imageData.indexOf(marker, startIndex + marker.length);
				if(endIndex !== -1){
					var encodedData = imageData.substring(startIndex + marker.length, endIndex);
					console.log('Encoded data found:', encodedData.substring(0, 50) + '...');
					
					// Check if password is required
					var passwordIndex = encodedData.indexOf('|');
					var actualData = encodedData;
					
					if(passwordIndex !== -1){
						// 检查这是否是密码（密码后的字符不应是数字，而分块数据的第一个字符是数字）
						var possiblePassword = encodedData.substring(0, passwordIndex);
						var afterFirstPipe = encodedData.substring(passwordIndex + 1);
						var firstCharAfterPipe = afterFirstPipe.charAt(0);
						
						// 如果密码后的第一个字符是数字，说明这可能是分块数据而不是密码
						var isChunkData = !isNaN(parseInt(firstCharAfterPipe)) && firstCharAfterPipe !== '';
						
						if(!isChunkData || password !== ''){
							// 只有在明确有密码输入，或者确定不是分块数据时才验证密码
							var storedPassword = possiblePassword;
							actualData = afterFirstPipe;
							
							// Verify password (only if password is provided)
							if(password !== '' && storedPassword !== password){
								// Wrong password
								callback('', '密码错误');
								return;
							}
						}
					}
					
					console.log('Actual data:', actualData.substring(0, 50) + '...');
					
					// 检查是否是分块数据（格式：index|total|data）
					var chunkSeparatorIndex = actualData.indexOf('|');
					var secondSeparatorIndex = actualData.indexOf('|', chunkSeparatorIndex + 1);
					
					if(chunkSeparatorIndex !== -1 && secondSeparatorIndex !== -1){
						// 这是分块数据
						var chunkIndex = parseInt(actualData.substring(0, chunkSeparatorIndex));
						var chunkTotal = parseInt(actualData.substring(chunkSeparatorIndex + 1, secondSeparatorIndex));
						var chunkData = actualData.substring(secondSeparatorIndex + 1);
						
						console.log('Chunk data found:', 'index=' + chunkIndex + ', total=' + chunkTotal);
						
						// 存储分块数据
						extractedChunks[chunkIndex] = chunkData;
						expectedChunkCount = chunkTotal;
					
						// 检查是否所有分块都已收集
						var allChunksCollected = true;
						for(var i = 0; i < chunkTotal; i++){
							if(!extractedChunks[i]){
								allChunksCollected = false;
								break;
							}
						}
					
						if(allChunksCollected){
							// 所有分块都收集完了，重组所有分块
							var fullCompressedData = extractedChunks.join('');
							console.log('Recombining chunks, total length:', fullCompressedData.length);
							var decodedData;
							try{
								if(compressed){
									decodedData = LZString.decompressFromBase64(fullCompressedData);
								}else{
									decodedData = b64DecodeUnicode(fullCompressedData);
								}
								if(decodedData){
									console.log('Successfully decoded data');
									// 重置分块数据
									extractedChunks = [];
									expectedChunkCount = 0;
									callback(decodedData, 'Reveal successful');
									return;
								}
							}catch(e){
								console.error('Error decoding file tail data:', e);
							}
						}else{
							// 还需要更多分块
							var collectedCount = extractedChunks.filter(function(c){ return c !== undefined; }).length;
							callback('', '已收集 ' + collectedCount + '/' + chunkTotal + ' 个分块，请继续加载其他载密体图片');
							return;
						}
					}else{
						// 不是分块数据，直接解码完整数据
						console.log('Not chunk data, decoding directly');
						var decodedData;
						try{
							if(compressed){
								decodedData = LZString.decompressFromBase64(actualData);
							}else{
								decodedData = b64DecodeUnicode(actualData);
							}
							if(decodedData){
								callback(decodedData, 'Reveal successful');
								return;
							}
						}catch(e){
							console.error('Error decoding file tail data:', e);
						}
					}
				}
			}
			
			// No file tail data found
			callback('', '没有找到文件尾隐写数据');
		})
		.catch(error => {
			console.error('Error checking file tail steganography:', error);
			callback('', '检查文件尾隐写时出错');
		});
}

//gets the histogram of an array, in this format: 0, 1, -1, 2, -2, ..., n, -n. Inputs are the array and n, output is the histogram. For testing purposes.
function getHistogram(array, n){
	var output = new Array(2*n + 2),
		length = array.length,
		counter1 = 0,
		counter2 = 0;
	
	for(var i = 0; i <= n; i++){
		counter1 = counter2 = 0;
		for(var j = 0; j < length; j++){
			if(array[j] == i) counter1++;
			if(array[j] == -i) counter2++
		}
		output[2*i] = counter1;
		output[2*i+1] = counter2
	}
	return output.slice(1)
}

//this is for showing and hiding text in the Password box
function showPwd(){
	if(showPwdMode.checked){
		imagePwd.type = "text"
	}else{
		imagePwd.type = "password"
	}
}



//for rich text editing
function formatDoc(sCmd, sValue){
	  document.execCommand(sCmd, false, sValue); mainBox.focus()
}

//this one escapes dangerous characters, preserving non-breaking spaces
function escapeHTML(str){
	escapeHTML.replacements = { "&": "&amp;", '"': "&quot;", "'": "&#039;", "<": "&lt;", ">": "&gt;" };
	str = str.replace(/&nbsp;/gi,'non-breaking-space')
	str = str.replace(/[&"'<>]/g, function (m){
		return escapeHTML.replacements[m];
	});
	return str.replace(/non-breaking-space/g,'&nbsp;')
}

//remove XSS vectors using DOMPurify
function decryptSanitizer(string){
	return DOMPurify.sanitize(string, {ADD_DATA_URI_TAGS: ['a', 'img']})
}

//The rest is modified from WiseHash. https://github.com/fruiz500/whisehash
//function to test key strength and come up with appropriate key stretching. Based on WiseHash
function keyStrength(pwd,display) {
	var entropy = entropycalc(pwd);
	
  if(display){
	if(entropy == 0){
		var msg = '这是一个已知的坏密钥!';
		var colorName = 'magenta'
	}else if(entropy < 20){
		var msg = '非常差!';
		var colorName = 'magenta'
	}else if(entropy < 40){
		var msg = '弱!';
		var colorName = 'red'
	}else if(entropy < 60){
		var msg = '中等';
		var colorName = 'orange'
	}else if(entropy < 90){
		var msg = '良好!';
		var colorName = 'green'
	}else if(entropy < 120){
		var msg = '优秀!';
		var colorName = 'blue'
	}else{
		var msg = '过度安全!';
		var colorName = 'cyan'
	}
  }

	var iter = Math.max(1,Math.min(20,Math.ceil(24 - entropy/5)));			//set the scrypt iteration exponent based on entropy: 1 for entropy >= 120, 20(max) for entropy <= 20
		
	msg = '密码熵: ' + Math.round(entropy*100)/100 + ' 位. ' + msg;
	
	if(display){
		document.getElementById('imageMsg').innerHTML = "<span id='pwdMsg'>" + msg + "</span>";
		document.getElementById('pwdMsg').style.color = colorName;
	}
	return iter
};

//takes a string and calculates its entropy in bits, taking into account the kinds of characters used and parts that may be in the general wordlist (reduced credit) or the blacklist (no credit)
function entropycalc(pwd){

//find the raw Keyspace
	var numberRegex = new RegExp("^(?=.*[0-9]).*$", "g");
	var smallRegex = new RegExp("^(?=.*[a-z]).*$", "g");
	var capRegex = new RegExp("^(?=.*[A-Z]).*$", "g");
	var base64Regex = new RegExp("^(?=.*[/+]).*$", "g");
	var otherRegex = new RegExp("^(?=.*[^a-zA-Z0-9/+]).*$", "g");

	pwd = pwd.replace(/\s/g,'');										//no credit for spaces

	var Ncount = 0;
	if(numberRegex.test(pwd)){
		Ncount = Ncount + 10;
	}
	if(smallRegex.test(pwd)){
		Ncount = Ncount + 26;
	}
	if(capRegex.test(pwd)){
		Ncount = Ncount + 26;
	}
	if(base64Regex.test(pwd)){
		Ncount = Ncount + 2;
	}
	if(otherRegex.test(pwd)){
		Ncount = Ncount + 31;											//assume only printable characters
	}

//start by finding words that might be on the blacklist (no credit)
	var pwd = reduceVariants(pwd);
	var wordsFound = pwd.match(blackListExp);							//array containing words found on the blacklist
	if(wordsFound){
		for(var i = 0; i < wordsFound.length;i++){
			pwd = pwd.replace(wordsFound[i],'');						//remove them from the string
		}
	}

//now look for regular words on the wordlist
	wordsFound = pwd.match(wordListExp);									//array containing words found on the regular wordlist
	if(wordsFound){
		wordsFound = wordsFound.filter(function(elem, pos, self) {return self.indexOf(elem) == pos;});	//remove duplicates from the list
		var foundLength = wordsFound.length;							//to give credit for words found we need to count how many
		for(var i = 0; i < wordsFound.length;i++){
			pwd = pwd.replace(new RegExp(wordsFound[i], "g"),'');									//remove all instances
		}
	}else{
		var foundLength = 0;
	}

	pwd = pwd.replace(/(.+?)\1+/g,'$1');								//no credit for repeated consecutive character groups

	if(pwd != ''){
		return (pwd.length*Math.log(Ncount) + foundLength*Math.log(wordLength + blackLength))/Math.LN2
	}else{
		return (foundLength*Math.log(wordLength + blackLength))/Math.LN2
	}
}

//take into account common substitutions, ignore spaces and case
function reduceVariants(string){
	return string.toLowerCase().replace(/[óòöôõo]/g,'0').replace(/[!íìïîi]/g,'1').replace(/[z]/g,'2').replace(/[éèëêe]/g,'3').replace(/[@áàäâãa]/g,'4').replace(/[$s]/g,'5').replace(/[t]/g,'7').replace(/[b]/g,'8').replace(/[g]/g,'9').replace(/[úùüû]/g,'u');
}

//this is for showing and hiding text in password input box
// function showPwd(){
// 	if(imagePwd.type == "password"){
// 		imagePwd.type = "text";
// 		showKey.src = hideImg	
// 	}else{
// 		imagePwd.type = "password";
// 		showKey.src = eyeImg
// 	}
// 	keyStrength(imagePwd.value.trim(),true)
// }

//for showing/hiding password fields
const eyeImg = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAMAAADXqc3KAAAASFBMVEUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACrhKybAAAAF3RSTlMA5Qyz9kEFh3rd1sjDoGsfHRKwQIp+Qzv02bEAAACJSURBVCjPvVBJEoQgDMwCAfeFmfH/P51KkFKL0qN9SXdDVngRy8joHPK4XGyJbtvhohz+3G0ndHPxp0b1mojSqqyZsk+tqphFVN6S8cH+g3wQgwCrGtT3VjhB0BB26QGgN0aAGhDIZP/wUHLrUrk5g4RT83rcbxn3WJA90Y/zgs8nqY94d/b38AeFUhCT+3yIqgAAAABJRU5ErkJggg==",
	hideImg = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAMAAADXqc3KAAAAb1BMVEUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABt6r1GAAAAJHRSTlMAFNTiDPTNBvnaulFBAe/osrGBZCXSwIdnLhzIqKd7XFRLSjAYduwyAAAAuklEQVQoz62QRxbDIAwFhWkhwb07PeH+Z4wQPMjCS89KegP6AjiWSbF9oVzBQNyNlKZZ/s+wwpvLyXlkp7P5umiIcYDIwB0ZLWzrTb3GSQYbMsjDl3wj0fj6TDmpK7F60nnLeDCW2h6rgioBVZgmwlwUJoo6bkC7KRQ9iQ/MzuWtXyjKKcTpmVc8mht4Nu5NV+Y/UAKItaY7byHsOeSkp48uQSahO+kiISfD+ha/nbcLwxwFuzB1hUP5AR4JF1hy2DV7AAAAAElFTkSuQmCC";

// 打开下载弹窗
function openDownloadModal() {
	if (!extractedContent && extractedFiles.length === 0) {
		imageMsgDecode.textContent = '没有可下载的内容';
		return;
	}
	
	// 更新文件列表
	var fileListSection = document.getElementById('fileListSection');
	var extractedFileList = document.getElementById('extractedFileList');
	var downloadAllFilesBtn = document.getElementById('downloadAllFilesBtn');
	
	if (extractedFiles.length > 0) {
		// 有提取到的文件
		fileListSection.style.display = 'block';
		downloadAllFilesBtn.style.display = 'inline-block';
		
		extractedFileList.innerHTML = '';
		extractedFiles.forEach(function(file, index) {
			var fileItem = document.createElement('div');
			fileItem.style.cssText = 'padding: 8px; margin: 5px 0; border: 1px solid rgba(76, 175, 80, 0.25); border-radius: 5px; background: #1a1f26; display: flex; justify-content: space-between; align-items: center; cursor: pointer; transition: background 0.2s ease;';
			fileItem.title = '点击下载';
			
			var fileNameSpan = document.createElement('span');
			fileNameSpan.textContent = file.name;
			fileNameSpan.style.cssText = 'flex-grow: 1; color: #e4e6eb;';
			
			fileItem.appendChild(fileNameSpan);
			
			fileItem.onclick = function() {
				downloadSingleFile(file);
			};
			
			fileItem.onmouseenter = function() {
				fileItem.style.background = '#25303d';
			};
			
			fileItem.onmouseleave = function() {
				fileItem.style.background = '#1a1f26';
			};
			
			extractedFileList.appendChild(fileItem);
		});
	} else {
		// 没有提取到的文件
		fileListSection.style.display = 'none';
		downloadAllFilesBtn.style.display = 'none';
	}
	
	downloadModal.style.display = 'flex';
}

// 关闭下载弹窗
function closeDownloadModal() {
	downloadModal.style.display = 'none';
}

// 下载单个文件
function downloadSingleFile(fileInfo) {
	var link = document.createElement('a');
	link.href = fileInfo.data;
	link.download = fileInfo.name;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
}

// 下载所有文件
function downloadAllFiles() {
	if (extractedFiles.length === 0) {
		return;
	}
	
	extractedFiles.forEach(function(file) {
		downloadSingleFile(file);
	});
	
	closeDownloadModal();
}

// 打包下载 - 将所有内容打包为ZIP文件
function packageDownload() {
	if (!extractedContent && extractedFiles.length === 0) {
		closeDownloadModal();
		return;
	}
	
	// 创建新的 ZIP 实例
	var zip = new JSZip();
	
	// 处理文本内容
	if (extractedContent) {
		var tempDiv = document.createElement('div');
		tempDiv.innerHTML = extractedContent;
		
		// 先提取文件，然后处理文本
		var fileItems = tempDiv.querySelectorAll('.file-list-item, .image-list-item, .stego-image-section');
		fileItems.forEach(function(item) {
			item.remove();
		});
		
		// 获取纯文本内容
		var textContent = tempDiv.textContent || tempDiv.innerText || '';
		textContent = textContent.replace(/\n\s*\n\s*\n/g, '\n\n').trim();
		
		// 如果有文本内容，添加到 ZIP
		if (textContent.length > 0) {
			zip.file('extracted_text.txt', textContent);
		}
	}
	
	// 处理提取的文件
	extractedFiles.forEach(function(file) {
		// 将 data URL 转换为 Blob
		var dataUrl = file.data;
		var base64Index = dataUrl.indexOf('base64,');
		
		if (base64Index !== -1) {
			var base64Data = dataUrl.substring(base64Index + 7);
			var byteCharacters = atob(base64Data);
			var byteNumbers = new Array(byteCharacters.length);
			
			for (var i = 0; i < byteCharacters.length; i++) {
				byteNumbers[i] = byteCharacters.charCodeAt(i);
			}
			
			var byteArray = new Uint8Array(byteNumbers);
			zip.file(file.name, byteArray);
		}
	});
	
	// 生成 ZIP 文件并下载
	zip.generateAsync({type: 'blob'})
		.then(function(content) {
			var url = URL.createObjectURL(content);
			var link = document.createElement('a');
			link.href = url;
			link.download = 'extracted_content.zip';
			document.body.appendChild(link);
			link.click();
			document.body.removeChild(link);
			URL.revokeObjectURL(url);
			
			closeDownloadModal();
		})
		.catch(function(error) {
			console.error('Error creating ZIP:', error);
			imageMsgDecode.textContent = '创建ZIP文件失败';
		});
}

// 载体库模式折叠栏交互逻辑
document.addEventListener('DOMContentLoaded', function() {
  var carrierLibraryPanel = document.getElementById('carrierLibraryPanel');
  var carrierLibraryToggle = document.getElementById('carrierLibraryToggle');
  var carrierLibraryModeCheckbox = document.getElementById('carrierLibraryMode');
  
  const CARRIER_LIBRARY_MODE_KEY = 'carrierLibraryModeEnabled';
  
  // 从localStorage加载载体库模式状态
  function loadCarrierLibraryModeState() {
    try {
      const stored = localStorage.getItem(CARRIER_LIBRARY_MODE_KEY);
      if (stored !== null) {
        return stored === 'true';
      }
    } catch (e) {
      console.error('加载载体库模式状态失败:', e);
    }
    return false;
  }
  
  // 保存载体库模式状态到localStorage
  function saveCarrierLibraryModeState(enabled) {
    try {
      localStorage.setItem(CARRIER_LIBRARY_MODE_KEY, enabled.toString());
    } catch (e) {
      console.error('保存载体库模式状态失败:', e);
    }
  }
  
  // 存储载体库模式状态
  var carrierLibraryModeEnabled = loadCarrierLibraryModeState();
  
  // 初始化复选框状态
  if (carrierLibraryModeCheckbox) {
    carrierLibraryModeCheckbox.checked = carrierLibraryModeEnabled;
  }
  
  // 切换折叠栏
  carrierLibraryToggle.addEventListener('click', function() {
    if (carrierLibraryPanel.classList.contains('panel-collapsed')) {
      carrierLibraryPanel.classList.remove('panel-collapsed');
      carrierLibraryPanel.classList.add('panel-expanded');
    } else {
      carrierLibraryPanel.classList.remove('panel-expanded');
      carrierLibraryPanel.classList.add('panel-collapsed');
    }
  });
  
  // 切换载体库模式
  carrierLibraryModeCheckbox.addEventListener('change', function() {
    carrierLibraryModeEnabled = this.checked;
    saveCarrierLibraryModeState(carrierLibraryModeEnabled);
    
    if (carrierLibraryModeEnabled) {
      console.log('载体库模式已启用');
      // 切换按钮为载体库模式
      if (window.toggleCoverImageButton) {
        window.toggleCoverImageButton(true);
      }
    } else {
      console.log('载体库模式已禁用');
      // 切换按钮为普通模式
      if (window.toggleCoverImageButton) {
        window.toggleCoverImageButton(false);
      }
    }
  });
  
  // 获取载体库模式状态的函数
  function isCarrierLibraryModeEnabled() {
    return carrierLibraryModeEnabled;
  }
  
  // 将函数暴露到全局作用域，方便其他地方调用
  window.isCarrierLibraryModeEnabled = isCarrierLibraryModeEnabled;
  
  // 载体库功能
  var carrierLibraryData = [];
  const DB_NAME = 'CarrierLibraryDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'carriers';
  var db = null;
  
  // 初始化IndexedDB
  function initIndexedDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      
      request.onerror = () => {
        console.error('打开数据库失败:', request.error);
        reject(request.error);
      };
      
      request.onsuccess = () => {
        db = request.result;
        resolve(db);
      };
      
      request.onupgradeneeded = (event) => {
        const database = event.target.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          const store = database.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('name', 'name', { unique: false });
        }
      };
    });
  }
  
  // 显示加载动画
  function showCarrierLibraryLoading() {
    const loadingEl = document.getElementById('carrierLibraryLoading');
    const listEl = document.getElementById('carrierLibraryList');
    const progressEl = document.getElementById('carrierLibraryProgress');
    if (loadingEl) {
      loadingEl.style.display = 'flex';
    }
    if (listEl) {
      listEl.style.opacity = '0.3';
      listEl.style.pointerEvents = 'none';
    }
    if (progressEl) {
      progressEl.textContent = '0 / 0';
    }
  }
  
  // 更新加载进度
  function updateCarrierLibraryProgress(current, total) {
    const progressEl = document.getElementById('carrierLibraryProgress');
    if (progressEl) {
      progressEl.textContent = current + ' / ' + total;
    }
  }
  
  // 隐藏加载动画
  function hideCarrierLibraryLoading() {
    const loadingEl = document.getElementById('carrierLibraryLoading');
    const listEl = document.getElementById('carrierLibraryList');
    if (loadingEl) {
      loadingEl.style.display = 'none';
    }
    if (listEl) {
      listEl.style.opacity = '1';
      listEl.style.pointerEvents = 'auto';
    }
  }
  
  // 从IndexedDB加载载体库数据
  function loadCarrierLibrary() {
    if (!db) {
      initIndexedDB().then(() => {
        loadCarrierLibraryFromDB();
      }).catch((e) => {
        console.error('初始化数据库失败:', e);
        renderCarrierLibrary();
      });
    } else {
      loadCarrierLibraryFromDB();
    }
  }
  
  // 从数据库加载数据
  function loadCarrierLibraryFromDB() {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();
    
    request.onsuccess = () => {
      carrierLibraryData = request.result || [];
      renderCarrierLibrary();
    };
    
    request.onerror = () => {
      console.error('加载载体库失败:', request.error);
      carrierLibraryData = [];
      renderCarrierLibrary();
    };
  }
  
  // 保存载体库数据到IndexedDB
  function saveCarrierLibrary() {
    if (!db) return;
    
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    // 清空现有数据
    const clearRequest = store.clear();
    
    clearRequest.onsuccess = () => {
      // 添加所有数据
      carrierLibraryData.forEach(item => {
        store.put(item);
      });
    };
    
    clearRequest.onerror = () => {
      console.error('清空载体库失败:', clearRequest.error);
    };
  }
  
  // 渲染载体库列表
  function renderCarrierLibrary() {
    const listEl = document.getElementById('carrierLibraryList');
    if (!listEl) return;
    
    listEl.innerHTML = '';
    
    // 按大小从大到小排序
    const sortedData = [...carrierLibraryData].sort((a, b) => b.size - a.size);
    
    sortedData.forEach((item, displayIndex) => {
      // 找到原始索引
      const originalIndex = carrierLibraryData.findIndex(data => data.id === item.id);
      
      const itemEl = document.createElement('div');
      itemEl.className = 'carrier-library-item';
      itemEl.innerHTML = `
        <div class="image-placeholder">🖼️</div>
        <div class="carrier-library-item-info">
          <div class="carrier-library-item-name">${item.name}</div>
          <div class="carrier-library-item-size">${formatFileSize(item.size)}</div>
        </div>
        <button class="cssbutton carrier-library-item-remove" data-index="${originalIndex}">删除</button>
      `;
      
      // 单击查看大图
      itemEl.addEventListener('click', function(e) {
        if (e.target.closest('.carrier-library-item-remove')) return;
        e.stopPropagation();
        showFullscreenPreview(item);
      });
      
      // 提示信息：单击查看大图，双击选择作为封面
      itemEl.title = '单击查看大图，双击选择作为封面';
      
      // 双击选择图片作为封面
      itemEl.addEventListener('dblclick', function(e) {
        if (e.target.closest('.carrier-library-item-remove')) return;
        e.stopPropagation();
        selectCarrierAsCover(item);
      });
      
      listEl.appendChild(itemEl);
    });
    
    // 绑定删除按钮事件
    listEl.querySelectorAll('.carrier-library-item-remove').forEach(btn => {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        const index = parseInt(this.getAttribute('data-index'));
        removeCarrierFromLibrary(index);
      });
    });
  }
  
  // 选择载体库中的图片作为封面
  function selectCarrierAsCover(item) {
    // 创建一个临时的file对象
    const byteString = atob(item.dataUrl.split(',')[1]);
    const mimeString = item.dataUrl.split(',')[0].split(':')[1].split(';')[0];
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i);
    }
    const blob = new Blob([ab], { type: mimeString });
    const file = new File([blob], item.name, { type: mimeString });
    
    // 模拟importImage函数的行为
    originalCoverFile = file;
    originalCoverDataURL = item.dataUrl;
    document.getElementById('previewContainer').style.display = 'block';
    document.getElementById('preview').src = item.dataUrl;
    document.getElementById('previewFilename').textContent = item.name;
    
    const previewElement = document.getElementById('preview');
    if (previewElement) {
      previewElement.onload = function() {
        updateCapacity();
        updateImageDetails(previewElement, file, 'imageDetails');
      };
    }
    
    // 关闭载体库弹窗
    closeCarrierLibraryModal();
  }
  
  // 添加图片到载体库
  function addCarrierToLibrary(file, dataUrl) {
    const item = {
      id: Date.now() + Math.random(),
      name: file.name,
      size: file.size,
      type: file.type,
      dataUrl: dataUrl
    };
    
    if (!db) {
      // 如果数据库还没初始化，先添加到内存
      carrierLibraryData.push(item);
      renderCarrierLibrary();
      return;
    }
    
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.add(item);
    
    request.onsuccess = () => {
      carrierLibraryData.push(item);
      renderCarrierLibrary();
    };
    
    request.onerror = () => {
      console.error('添加载体失败:', request.error);
    };
  }
  
  // 从载体库删除图片
  function removeCarrierFromLibrary(index) {
    const item = carrierLibraryData[index];
    if (!item) return;
    
    if (!db) {
      carrierLibraryData.splice(index, 1);
      renderCarrierLibrary();
      return;
    }
    
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(item.id);
    
    request.onsuccess = () => {
      carrierLibraryData.splice(index, 1);
      renderCarrierLibrary();
    };
    
    request.onerror = () => {
      console.error('删除载体失败:', request.error);
    };
  }
  
  // 清空载体库
  function clearCarrierLibrary() {
    if (carrierLibraryData.length === 0) return;
    if (!confirm('确定要清空载体库吗？')) return;
    
    if (!db) {
      carrierLibraryData = [];
      renderCarrierLibrary();
      return;
    }
    
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.clear();
    
    request.onsuccess = () => {
      carrierLibraryData = [];
      renderCarrierLibrary();
    };
    
    request.onerror = () => {
      console.error('清空载体库失败:', request.error);
    };
  }
  
  // 处理导入的文件 - 优化版，更快导入
  function handleCarrierLibraryFiles(files) {
    if (!files || files.length === 0) return;
    
    showCarrierLibraryLoading();
    
    const fileArray = Array.from(files);
    let totalItems = 0;
    let processedItems = 0;
    let zipProcessed = 0;
    let zipTotal = 0;
    
    // 第一遍：计算总项目数
    const promises = [];
    fileArray.forEach(file => {
      if (file.type.startsWith('image/')) {
        totalItems++;
      } else if (file.name.toLowerCase().endsWith('.zip')) {
        zipTotal++;
        // 异步计算ZIP中的图片数量
        const promise = new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = function(e) {
            try {
              JSZip.loadAsync(e.target.result).then(function(zip) {
                let zipImageCount = 0;
                zip.forEach(function(relativePath, zipEntry) {
                  if (!zipEntry.dir && /\.(jpg|jpeg|png|gif|bmp|webp)$/i.test(relativePath)) {
                    zipImageCount++;
                  }
                });
                totalItems += zipImageCount;
                resolve();
              }).catch(function() {
                resolve();
              });
            } catch (err) {
              resolve();
            }
          };
          reader.onerror = function() {
            resolve();
          };
          reader.readAsArrayBuffer(file);
        });
        promises.push(promise);
      }
    });
    
    // 等待总数量计算完成后开始处理
    Promise.all(promises).then(() => {
      updateCarrierLibraryProgress(0, totalItems);
      
      const batchSize = 10;
      let fileIndex = 0;
      
      function processNextFile() {
        if (fileIndex >= fileArray.length) {
          return;
        }
        
        const file = fileArray[fileIndex];
        
        if (file.type.startsWith('image/')) {
          // 处理图片文件
          const reader = new FileReader();
          reader.onload = function(e) {
            addCarrierToLibrary(file, e.target.result);
            processedItems++;
            updateCarrierLibraryProgress(processedItems, totalItems);
            checkComplete();
          };
          reader.onerror = function() {
            processedItems++;
            updateCarrierLibraryProgress(processedItems, totalItems);
            checkComplete();
          };
          reader.readAsDataURL(file);
          fileIndex++;
          processNextFile();
        } else if (file.name.toLowerCase().endsWith('.zip')) {
          // 处理ZIP压缩包
          handleZipFile(file, function(addedCount) {
            processedItems += addedCount || 0;
            updateCarrierLibraryProgress(processedItems, totalItems);
            zipProcessed++;
            fileIndex++;
            checkComplete();
            processNextFile();
          });
        } else {
          console.log('不支持的文件类型:', file.name);
          processedItems++;
          updateCarrierLibraryProgress(processedItems, totalItems);
          fileIndex++;
          checkComplete();
          processNextFile();
        }
      }
      
      function checkComplete() {
        if (processedItems >= totalItems) {
          setTimeout(hideCarrierLibraryLoading, 300);
        }
      }
      
      // 开始处理
      processNextFile();
    });
  }
  
  // 处理ZIP文件
  function handleZipFile(file, callback) {
    const reader = new FileReader();
    reader.onload = function(e) {
      try {
        JSZip.loadAsync(e.target.result).then(function(zip) {
          // 遍历ZIP中的文件
          const imagePromises = [];
          zip.forEach(function(relativePath, zipEntry) {
            if (!zipEntry.dir && /\.(jpg|jpeg|png|gif|bmp|webp)$/i.test(relativePath)) {
              imagePromises.push(
                zipEntry.async('base64').then(function(data) {
                  const mimeType = getMimeType(relativePath);
                  return {
                    name: relativePath.split('/').pop(),
                    dataUrl: 'data:' + mimeType + ';base64,' + data
                  };
                })
              );
            }
          });
          
          Promise.all(imagePromises).then(function(images) {
            let addedCount = 0;
            images.forEach(function(img) {
              try {
                const byteString = atob(img.dataUrl.split(',')[1]);
                const ab = new ArrayBuffer(byteString.length);
                const ia = new Uint8Array(ab);
                for (let i = 0; i < byteString.length; i++) {
                  ia[i] = byteString.charCodeAt(i);
                }
                const blob = new Blob([ab], { type: getMimeType(img.name) });
                const fileObj = new File([blob], img.name, { type: getMimeType(img.name) });
                addCarrierToLibrary(fileObj, img.dataUrl);
                addedCount++;
              } catch (err) {
                console.error('处理ZIP中的图片失败:', img.name, err);
              }
            });
            if (callback) callback(addedCount);
          }).catch(function(err) {
            console.error('解析ZIP文件失败:', err);
            alert('解析ZIP文件失败');
            if (callback) callback(0);
          });
        }).catch(function(err) {
          console.error('解析ZIP文件失败:', err);
          alert('解析ZIP文件失败');
          if (callback) callback(0);
        });
      } catch (err) {
        console.error('处理ZIP文件失败:', err);
        alert('处理ZIP文件失败');
        if (callback) callback(0);
      }
    };
    reader.onerror = function() {
      if (callback) callback(0);
    };
    reader.readAsArrayBuffer(file);
  }
  
  // 获取文件MIME类型
  function getMimeType(filename) {
    const ext = filename.toLowerCase().split('.').pop();
    const mimeTypes = {
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'bmp': 'image/bmp',
      'webp': 'image/webp'
    };
    return mimeTypes[ext] || 'image/png';
  }
  
  // 打开载体库弹窗
  function openCarrierLibraryModal() {
    const modal = document.getElementById('carrierLibraryModal');
    if (modal) {
      modal.style.display = 'flex';
    }
  }
  
  // 关闭载体库弹窗
  function closeCarrierLibraryModal() {
    const modal = document.getElementById('carrierLibraryModal');
    if (modal) {
      modal.style.display = 'none';
    }
  }
  
  // 显示全屏预览
  function showFullscreenPreview(item) {
    const modal = document.getElementById('fullscreenPreviewModal');
    const img = document.getElementById('fullscreenPreviewImage');
    const nameEl = document.getElementById('fullscreenPreviewName');
    const sizeEl = document.getElementById('fullscreenPreviewSize');
    const closeBtn = document.getElementById('fullscreenPreviewClose');
    
    if (!modal || !img || !nameEl || !sizeEl || !closeBtn) return;
    
    // 设置图片和信息
    img.src = item.dataUrl;
    nameEl.textContent = item.name;
    sizeEl.textContent = formatFileSize(item.size);
    
    // 显示弹窗
    modal.style.display = 'flex';
    
    // 绑定关闭事件
    closeBtn.onclick = closeFullscreenPreview;
    
    // 点击背景关闭
    modal.onclick = function(e) {
      if (e.target === modal) {
        closeFullscreenPreview();
      }
    };
    
    // 按ESC关闭
    document.addEventListener('keydown', handleEscKey);
  }
  
  // 关闭全屏预览
  function closeFullscreenPreview() {
    const modal = document.getElementById('fullscreenPreviewModal');
    if (modal) {
      modal.style.display = 'none';
    }
    document.removeEventListener('keydown', handleEscKey);
  }
  
  // ESC键处理
  function handleEscKey(e) {
    if (e.key === 'Escape') {
      closeFullscreenPreview();
    }
  }
  
  // 链接标签功能
  function openLinkTagModal() {
    const modal = document.getElementById('linkTagModal');
    const input = document.getElementById('linkTagInput');
    if (modal) {
      modal.style.display = 'flex';
    }
    if (input) {
      input.value = '';
      input.focus();
    }
  }
  
  function closeLinkTagModal() {
    const modal = document.getElementById('linkTagModal');
    if (modal) {
      modal.style.display = 'none';
    }
  }
  
  function insertLinkTag() {
    const input = document.getElementById('linkTagInput');
    const mainBox = document.getElementById('mainBox');
    
    if (!input || !mainBox) return;
    
    const content = input.value.trim();
    if (!content) {
      input.classList.add('input-error');
      input.focus();
      setTimeout(function() {
        input.classList.remove('input-error');
      }, 2000);
      return;
    }
    
    // 创建链接标签元素
    const tagSpan = document.createElement('span');
    tagSpan.className = 'link-tag';
    tagSpan.textContent = '[' + content + ']';
    tagSpan.contentEditable = 'false';
    tagSpan.setAttribute('data-link-tag', 'true');
    
    // 插入到光标位置或末尾
    const selection = window.getSelection();
    if (selection.rangeCount > 0 && mainBox.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      range.insertNode(tagSpan);
      
      // 移动光标到标签后面
      range.setStartAfter(tagSpan);
      range.setEndAfter(tagSpan);
      selection.removeAllRanges();
      selection.addRange(range);
    } else {
      mainBox.appendChild(tagSpan);
    }
    
    closeLinkTagModal();
  }
  
  // 绑定链接标签按钮事件
  const insertLinkTagBtn = document.getElementById('insertLinkTagBtn');
  const linkTagCancelBtn = document.getElementById('linkTagCancelBtn');
  const linkTagConfirmBtn = document.getElementById('linkTagConfirmBtn');
  const linkTagModalClose = document.getElementById('linkTagModalClose');
  const linkTagInput = document.getElementById('linkTagInput');
  const linkTagModal = document.getElementById('linkTagModal');
  
  if (insertLinkTagBtn) {
    insertLinkTagBtn.addEventListener('click', openLinkTagModal);
  }
  
  if (linkTagCancelBtn) {
    linkTagCancelBtn.addEventListener('click', closeLinkTagModal);
  }
  
  if (linkTagConfirmBtn) {
    linkTagConfirmBtn.addEventListener('click', insertLinkTag);
  }
  
  if (linkTagModalClose) {
    linkTagModalClose.addEventListener('click', closeLinkTagModal);
  }
  
  if (linkTagModal) {
    linkTagModal.addEventListener('click', function(e) {
      if (e.target === linkTagModal) {
        closeLinkTagModal();
      }
    });
  }
  
  if (linkTagInput) {
    linkTagInput.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        insertLinkTag();
      } else if (e.key === 'Escape') {
        closeLinkTagModal();
      }
    });
  }
  
  // 防止链接标签被部分删除 - 监听键盘事件
  const mainBox = document.getElementById('mainBox');
  if (mainBox) {
    mainBox.addEventListener('keydown', function(e) {
      const selection = window.getSelection();
      if (selection.rangeCount === 0) return;
      
      const range = selection.getRangeAt(0);
      let currentNode = range.startContainer;
      
      // 检查是否在链接标签内或附近
      let inLinkTag = false;
      let checkNode = currentNode;
      
      while (checkNode && checkNode !== mainBox) {
        if (checkNode.nodeType === 1 && checkNode.classList && checkNode.classList.contains('link-tag')) {
          inLinkTag = true;
          break;
        }
        checkNode = checkNode.parentNode;
      }
      
      // 如果在链接标签内，阻止部分删除
      if (inLinkTag) {
        if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault();
          // 整个标签选中时才删除
          if (checkNode && checkNode.classList && checkNode.classList.contains('link-tag')) {
            checkNode.remove();
          }
        }
      }
    });
    
    // 阻止链接标签被编辑
    mainBox.addEventListener('input', function(e) {
      const linkTags = mainBox.querySelectorAll('.link-tag');
      linkTags.forEach(function(tag) {
        tag.contentEditable = 'false';
      });
    });
  }
  
  // 数字步进器功能
  const HIDDEN_FILE_SIZE_KEY = 'hiddenFileSize';
  const HIDDEN_FILE_RATIO_KEY = 'hiddenFileRatio';
  
  let currentStepperType = null; // 'size' 或 'ratio'
  let originalValue = 0;
  
  // 加载保存的数值
  function loadStepperValues() {
    try {
      const savedSize = localStorage.getItem(HIDDEN_FILE_SIZE_KEY);
      const savedRatio = localStorage.getItem(HIDDEN_FILE_RATIO_KEY);
      
      if (savedSize !== null) {
        updateHiddenFileSize(parseFloat(savedSize));
      } else {
        updateHiddenFileSize(4.00);
      }
      
      if (savedRatio !== null) {
        updateHiddenFileRatio(parseInt(savedRatio));
      } else {
        updateHiddenFileRatio(10);
      }
    } catch (e) {
      console.error('加载数值失败:', e);
      updateHiddenFileSize(4.00);
      updateHiddenFileRatio(10);
    }
  }
  
  // 保存数值到localStorage
  function saveStepperValue(type, value) {
    try {
      if (type === 'size') {
        localStorage.setItem(HIDDEN_FILE_SIZE_KEY, value.toString());
      } else if (type === 'ratio') {
        localStorage.setItem(HIDDEN_FILE_RATIO_KEY, value.toString());
      }
    } catch (e) {
      console.error('保存数值失败:', e);
    }
  }
  
  // 更新隐藏文件大小显示
  function updateHiddenFileSize(value) {
    const sizeValue = document.getElementById('hiddenFileSizeValue');
    if (sizeValue) {
      sizeValue.textContent = value.toFixed(2);
    }
  }
  
  // 更新隐藏文件比例显示
  function updateHiddenFileRatio(value) {
    const ratioValue = document.getElementById('hiddenFileRatioValue');
    if (ratioValue) {
      ratioValue.textContent = value;
    }
  }
  
  // 打开数字步进器弹窗
  function openNumericStepperModal(type) {
    currentStepperType = type;
    const modal = document.getElementById('numericStepperModal');
    const title = document.getElementById('numericStepperModalTitle');
    const input = document.getElementById('numericStepperInput');
    const minLabel = document.getElementById('stepperMinLabel');
    const maxLabel = document.getElementById('stepperMaxLabel');
    const unitLabel = document.getElementById('stepperUnitLabel');
    
    if (type === 'size') {
      title.textContent = '设置载密体文件大小';
      input.min = '1';
      input.max = '10';
      input.step = '1';
      minLabel.textContent = '1';
      maxLabel.textContent = '10';
      unitLabel.textContent = 'MB';
      const currentValue = parseFloat(document.getElementById('hiddenFileSizeValue').textContent);
      input.value = Math.round(currentValue);
      originalValue = currentValue;
    } else if (type === 'ratio') {
      title.textContent = '设置隐藏文件比例';
      input.min = '1';
      input.max = '50';
      input.step = '1';
      minLabel.textContent = '1';
      maxLabel.textContent = '50';
      unitLabel.textContent = '%';
      const currentValue = parseInt(document.getElementById('hiddenFileRatioValue').textContent);
      input.value = currentValue;
      originalValue = currentValue;
    }
    
    modal.style.display = 'flex';
  }
  
  // 关闭数字步进器弹窗
  function closeNumericStepperModal() {
    const modal = document.getElementById('numericStepperModal');
    modal.style.display = 'none';
    currentStepperType = null;
  }
  
  // 增加数值
  function increaseStepperValue() {
    const input = document.getElementById('numericStepperInput');
    const min = parseFloat(input.min);
    const max = parseFloat(input.max);
    const step = parseFloat(input.step);
    let value = parseFloat(input.value);
    
    value = Math.min(value + step, max);
    input.value = Math.round(value);
  }
  
  // 减少数值
  function decreaseStepperValue() {
    const input = document.getElementById('numericStepperInput');
    const min = parseFloat(input.min);
    const max = parseFloat(input.max);
    const step = parseFloat(input.step);
    let value = parseFloat(input.value);
    
    value = Math.max(value - step, min);
    input.value = Math.round(value);
  }
  
  // 确认修改
  function confirmStepperValue() {
    const input = document.getElementById('numericStepperInput');
    let value = parseFloat(input.value);
    
    // 验证范围
    const min = parseFloat(input.min);
    const max = parseFloat(input.max);
    value = Math.max(min, Math.min(max, value));
    value = Math.round(value);
    
    if (currentStepperType === 'size') {
      updateHiddenFileSize(value);
      saveStepperValue('size', value);
    } else if (currentStepperType === 'ratio') {
      updateHiddenFileRatio(value);
      saveStepperValue('ratio', value);
    }
    
    closeNumericStepperModal();
  }
  
  // 绑定数字步进器事件
  const hiddenFileSizeValue = document.getElementById('hiddenFileSizeValue');
  const hiddenFileRatioValue = document.getElementById('hiddenFileRatioValue');
  const numericStepperModal = document.getElementById('numericStepperModal');
  const numericStepperClose = document.getElementById('numericStepperModalClose');
  const stepperIncreaseBtn = document.getElementById('stepperIncreaseBtn');
  const stepperDecreaseBtn = document.getElementById('stepperDecreaseBtn');
  const numericStepperCancelBtn = document.getElementById('numericStepperCancelBtn');
  const numericStepperConfirmBtn = document.getElementById('numericStepperConfirmBtn');
  const numericStepperInput = document.getElementById('numericStepperInput');
  
  if (hiddenFileSizeValue) {
    hiddenFileSizeValue.addEventListener('click', function() {
      openNumericStepperModal('size');
    });
  }
  
  if (hiddenFileRatioValue) {
    hiddenFileRatioValue.addEventListener('click', function() {
      openNumericStepperModal('ratio');
    });
  }
  
  if (numericStepperClose) {
    numericStepperClose.addEventListener('click', closeNumericStepperModal);
  }
  
  if (numericStepperModal) {
    numericStepperModal.addEventListener('click', function(e) {
      if (e.target === numericStepperModal) {
        closeNumericStepperModal();
      }
    });
  }
  
  if (stepperIncreaseBtn) {
    stepperIncreaseBtn.addEventListener('click', increaseStepperValue);
  }
  
  if (stepperDecreaseBtn) {
    stepperDecreaseBtn.addEventListener('click', decreaseStepperValue);
  }
  
  if (numericStepperCancelBtn) {
    numericStepperCancelBtn.addEventListener('click', closeNumericStepperModal);
  }
  
  if (numericStepperConfirmBtn) {
    numericStepperConfirmBtn.addEventListener('click', confirmStepperValue);
  }
  
  if (numericStepperInput) {
    numericStepperInput.addEventListener('input', function() {
      const min = parseFloat(this.min);
      const max = parseFloat(this.max);
      let value = parseFloat(this.value);
      
      if (!isNaN(value)) {
        value = Math.max(min, Math.min(max, value));
        this.value = Math.round(value);
      }
    });
    
    numericStepperInput.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        confirmStepperValue();
      } else if (e.key === 'Escape') {
        closeNumericStepperModal();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        increaseStepperValue();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        decreaseStepperValue();
      }
    });
  }
  
  // 初始化加载数值
  loadStepperValues();
  
  // ========== 载体库自动选择功能 ==========
  
  // 计算隐藏文件总大小
  function calculateHiddenFileSize() {
    let totalSize = 0;
    
    // 计算文本框内容大小
    const textContent = mainBox.textContent.trim();
    if (textContent) {
      totalSize += new Blob([textContent]).size;
    }
    
    // 计算图片列表大小
    const imageItems = imageListBox.querySelectorAll('.image-list-item, .file-list-item');
    imageItems.forEach(item => {
      const img = item.querySelector('img');
      const link = item.querySelector('a');
      if (img && img.src) {
        // 估算图片大小（简单估算）
        totalSize += img.src.length * 0.75;
      } else if (link && link.href) {
        // 估算文件大小
        totalSize += link.href.length * 0.75;
      }
    });
    
    // 计算binaryFilesForTail中的文件大小
    binaryFilesForTail.forEach(file => {
      if (file.data) {
        totalSize += file.data.byteLength;
      }
    });
    
    hiddenFileTotalSize = totalSize;
    return totalSize;
  }
  
  // 自适应分配算法 - 安全优先策略
  function autoSelectCarriers() {
    if (carrierLibraryData.length === 0) {
      imageMsg.textContent = '载体库为空，请先导入载体图片';
      return false;
    }
    
    // 获取用户设置的参数
    const targetCarrierSizeMB = parseFloat(document.getElementById('hiddenFileSizeValue').textContent);
    const ratioPercent = parseInt(document.getElementById('hiddenFileRatioValue').textContent);
    
    // 计算隐藏文件大小
    const hiddenSizeBytes = calculateHiddenFileSize();
    if (hiddenSizeBytes === 0) {
      imageMsg.textContent = '请先导入隐藏文件或输入文本';
      return false;
    }
    
    const hiddenSizeMB = hiddenSizeBytes / (1024 * 1024);
    
    // 计算所需载体总大小
    const requiredCarrierTotalSizeMB = hiddenSizeMB / (ratioPercent / 100);
    
    // 目标载体大小范围（向下取整区间）
    const targetCarrierSizeBytes = targetCarrierSizeMB * 1024 * 1024;
    const lowerBoundBytes = (targetCarrierSizeMB - 1) * 1024 * 1024; // 向下1MB
    
    let selectedList = [];
    let currentTotalSize = 0;
    
    // 步骤1：在目标区间内选择载体（从大到小）
    const sortedCarriers = [...carrierLibraryData].sort((a, b) => b.size - a.size);
    
    // 筛选在目标区间内的载体
    const inRangeCarriers = sortedCarriers.filter(carrier => 
      carrier.size >= Math.max(0, lowerBoundBytes) && carrier.size <= targetCarrierSizeBytes
    );
    
    for (const carrier of inRangeCarriers) {
      if (currentTotalSize + carrier.size / (1024 * 1024) <= requiredCarrierTotalSizeMB + 2) {
        selectedList.push(carrier);
        currentTotalSize += carrier.size / (1024 * 1024);
      }
    }
    
    // 步骤2：如果还不够，安全优先策略 - 向下使用更小的载体
    if (currentTotalSize < requiredCarrierTotalSizeMB) {
      // 获取更小的载体（小于lowerBoundBytes）
      const smallerCarriers = sortedCarriers.filter(carrier => carrier.size < lowerBoundBytes);
      
      for (const carrier of smallerCarriers) {
        if (currentTotalSize + carrier.size / (1024 * 1024) <= requiredCarrierTotalSizeMB + 5) {
          selectedList.push(carrier);
          currentTotalSize += carrier.size / (1024 * 1024);
        }
        if (currentTotalSize >= requiredCarrierTotalSizeMB) break;
      }
    }
    
    // 步骤3：如果还是不够，尝试调整比例（不超过50%）
    let adjustedRatio = ratioPercent;
    if (currentTotalSize < requiredCarrierTotalSizeMB && selectedList.length > 0) {
      while (adjustedRatio < 50) {
        adjustedRatio += 1;
        const newRequiredSize = hiddenSizeMB / (adjustedRatio / 100);
        if (currentTotalSize >= newRequiredSize) {
          break;
        }
      }
    }
    
    // 检查是否满足要求
    if (selectedList.length === 0) {
      imageMsg.textContent = '没有找到合适的载体图片';
      return false;
    }
    
    if (currentTotalSize < hiddenSizeMB / (adjustedRatio / 100)) {
      imageMsg.textContent = `载体库容量不足。需要约 ${(hiddenSizeMB / (adjustedRatio / 100)).toFixed(2)}MB，当前可用 ${currentTotalSize.toFixed(2)}MB`;
      return false;
    }
    
    // 保存选择结果
    selectedCarriers = selectedList;
    
    // 显示选择结果信息
    const carrierCount = selectedList.length;
    const totalCarrierSizeMB = currentTotalSize;
    const stegoTotalSizeMB = hiddenSizeMB + totalCarrierSizeMB;
    
    imageMsg.textContent = `已自动选择 ${carrierCount} 个载体，总大小 ${totalCarrierSizeMB.toFixed(2)}MB，可隐藏 ${hiddenSizeMB.toFixed(2)}MB 文件，占比 ${adjustedRatio}%`;
    
    // 启用开始按钮
    document.getElementById('startEncodeBtn').disabled = false;
    
    return true;
  }
  
  // 监听内容变化，自动触发载体选择
  function setupAutoSelectListeners() {
    // 监听文本框变化
    mainBox.addEventListener('input', debounceAutoSelect);
    
    // 监听文件导入
    const originalLoadFileAsURL = loadFileAsURL;
    loadFileAsURL = function() {
      originalLoadFileAsURL.apply(this, arguments);
      setTimeout(() => {
        if (isCarrierLibraryModeEnabled()) {
          autoSelectCarriers();
        }
      }, 500);
    };
    
    const originalLoadImage = loadImage;
    loadImage = function() {
      originalLoadImage.apply(this, arguments);
      setTimeout(() => {
        if (isCarrierLibraryModeEnabled()) {
          autoSelectCarriers();
        }
      }, 500);
    };
  }
  
  // 防抖函数
  let autoSelectTimeout = null;
  function debounceAutoSelect() {
    if (autoSelectTimeout) {
      clearTimeout(autoSelectTimeout);
    }
    autoSelectTimeout = setTimeout(() => {
      if (isCarrierLibraryModeEnabled()) {
        autoSelectCarriers();
      }
    }, 800);
  }
  
  // 修改载体库弹窗，移除手动选择功能
  function modifyCarrierLibraryUI() {
    // 移除双击选择功能
    const originalRender = renderCarrierLibrary;
    renderCarrierLibrary = function() {
      const listEl = document.getElementById('carrierLibraryList');
      if (!listEl) return;
      
      listEl.innerHTML = '';
      
      const sortedData = [...carrierLibraryData].sort((a, b) => b.size - a.size);
      
      sortedData.forEach((item, displayIndex) => {
        const originalIndex = carrierLibraryData.findIndex(data => data.id === item.id);
        
        const itemEl = document.createElement('div');
        itemEl.className = 'carrier-library-item';
        itemEl.innerHTML = `
          <div class="image-placeholder">🖼️</div>
          <div class="carrier-library-item-info">
            <div class="carrier-library-item-name">${item.name}</div>
            <div class="carrier-library-item-size">${formatFileSize(item.size)}</div>
          </div>
          <button class="cssbutton carrier-library-item-remove" data-index="${originalIndex}">删除</button>
        `;
        
        // 仅保留单击查看大图功能
        itemEl.addEventListener('click', function(e) {
          if (e.target.closest('.carrier-library-item-remove')) return;
          e.stopPropagation();
          showFullscreenPreview(item);
        });
        
        // 更新提示信息
        itemEl.title = '单击查看大图';
        
        listEl.appendChild(itemEl);
      });
      
      listEl.querySelectorAll('.carrier-library-item-remove').forEach(btn => {
        btn.addEventListener('click', function(e) {
          e.stopPropagation();
          const index = parseInt(this.getAttribute('data-index'));
          removeCarrierFromLibrary(index);
        });
      });
    };
  }
  
  // 初始化自动选择功能
  function initCarrierAutoSelect() {
    setupAutoSelectListeners();
    modifyCarrierLibraryUI();
    
    // 监听载体库模式切换
    const carrierModeCheckbox = document.getElementById('carrierLibraryMode');
    if (carrierModeCheckbox) {
      carrierModeCheckbox.addEventListener('change', function() {
        if (this.checked) {
          // 启用载体库模式时，切换按钮为载体库模式
          if (window.toggleCoverImageButton) {
            window.toggleCoverImageButton(true);
          }
          // 尝试自动选择
          setTimeout(() => autoSelectCarriers(), 300);
        } else {
          // 禁用时恢复
          if (window.toggleCoverImageButton) {
            window.toggleCoverImageButton(false);
          }
        }
      });
    }
  }
  
  // 将函数暴露到全局
  window.encodeMultipleCarriers = encodeMultipleCarriers;
  window.loadCarrierLibrary = loadCarrierLibrary;
  window.openCarrierLibraryModal = openCarrierLibraryModal;
  window.closeCarrierLibraryModal = closeCarrierLibraryModal;
  window.clearCarrierLibrary = clearCarrierLibrary;
  window.handleCarrierLibraryFiles = handleCarrierLibraryFiles;
  window.showCarrierLibraryLoading = showCarrierLibraryLoading;
  window.hideCarrierLibraryLoading = hideCarrierLibraryLoading;
  window.showFullscreenPreview = showFullscreenPreview;
  window.closeFullscreenPreview = closeFullscreenPreview;
  window.openLinkTagModal = openLinkTagModal;
  window.closeLinkTagModal = closeLinkTagModal;
  window.insertLinkTag = insertLinkTag;
  window.openNumericStepperModal = openNumericStepperModal;
  window.closeNumericStepperModal = closeNumericStepperModal;
  
  // 复制提取结果纯文本
  function copyExtractedText(btn) {
    var resultBlock = btn.closest('.extracted-result-block');
    if (!resultBlock) return;
    
    var contentDiv = resultBlock.querySelector('.extracted-result-content');
    if (!contentDiv) return;
    
    // 克隆内容div以进行处理
    var cloneDiv = contentDiv.cloneNode(true);
    
    // 移除图片区域容器
    var imageSections = cloneDiv.querySelectorAll('.stego-image-section');
    imageSections.forEach(function(el) { el.remove(); });
    
    // 移除图片列表容器（包含图片和文件名）
    var imageListItems = cloneDiv.querySelectorAll('.image-list-item, .file-list-item');
    imageListItems.forEach(function(el) { el.remove(); });
    
    // 移除图片文件名元素
    var fileNames = cloneDiv.querySelectorAll('.image-filename, .extracted-filename, .decode-filename');
    fileNames.forEach(function(el) { el.remove(); });
    
    // 移除下载链接
    var downloadLinks = cloneDiv.querySelectorAll('a[download]');
    downloadLinks.forEach(function(el) { el.remove(); });
    
    // 移除图片元素（只保留alt文本如果有）
    var images = cloneDiv.querySelectorAll('img');
    images.forEach(function(el) { el.remove(); });
    
    // 获取纯文本
    var text = cloneDiv.textContent || cloneDiv.innerText;
    
    // 清理文本：移除多余的空白和换行
    text = text.replace(/\s+/g, ' ').trim();
    
    // 如果文本为空或只有空白，提示用户
    if (!text || text.length === 0) {
      btn.textContent = '无文本可复制';
      setTimeout(function() {
        btn.textContent = '复制文本';
      }, 1500);
      return;
    }
    
    // 复制到剪贴板
    navigator.clipboard.writeText(text).then(function() {
      // 显示复制成功反馈
      var originalText = btn.textContent;
      btn.textContent = '已复制';
      btn.classList.add('copied');
      setTimeout(function() {
        btn.textContent = originalText;
        btn.classList.remove('copied');
      }, 1500);
    }).catch(function(err) {
      console.error('复制失败:', err);
      btn.textContent = '复制失败';
      setTimeout(function() {
        btn.textContent = '复制文本';
      }, 1500);
    });
  }
  window.copyExtractedText = copyExtractedText;
  
  // 初始化加载载体库
  loadCarrierLibrary();
  
  // 初始化载体库自动选择功能
  initCarrierAutoSelect();
  
  // ========== 固定封面图功能 ==========
  
  // IndexedDB配置
  const FIXED_COVER_DB_NAME = 'FixedCoverImageDB';
  const FIXED_COVER_DB_VERSION = 1;
  const FIXED_COVER_STORE_NAME = 'fixedCover';
  let fixedCoverDB = null;
  
  // 初始化IndexedDB
  function initFixedCoverDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(FIXED_COVER_DB_NAME, FIXED_COVER_DB_VERSION);
      
      request.onerror = () => {
        console.error('打开固定封面图数据库失败:', request.error);
        reject(request.error);
      };
      
      request.onsuccess = () => {
        fixedCoverDB = request.result;
        resolve(fixedCoverDB);
      };
      
      request.onupgradeneeded = (event) => {
        const database = event.target.result;
        if (!database.objectStoreNames.contains(FIXED_COVER_STORE_NAME)) {
          database.createObjectStore(FIXED_COVER_STORE_NAME, { keyPath: 'id' });
        }
      };
    });
  }
  
  // 加载固定封面图
  function loadFixedCoverImage() {
    if (!fixedCoverDB) {
      initFixedCoverDB().then(() => {
        loadFixedCoverFromDB();
      }).catch((e) => {
        console.error('初始化固定封面图数据库失败:', e);
      });
    } else {
      loadFixedCoverFromDB();
    }
  }
  
  // 从数据库加载固定封面图
  function loadFixedCoverFromDB() {
    try {
      // 检查载体库模式是否启用
      const isCarrierMode = window.isCarrierLibraryModeEnabled && window.isCarrierLibraryModeEnabled();
      if (isCarrierMode) {
        console.log('载体库模式已启用，跳过加载固定封面图');
        return;
      }
      
      const transaction = fixedCoverDB.transaction([FIXED_COVER_STORE_NAME], 'readonly');
      const store = transaction.objectStore(FIXED_COVER_STORE_NAME);
      const request = store.get('fixedCover');
      
      request.onsuccess = () => {
        const coverData = request.result;
        if (coverData && coverData.dataUrl) {
          // 恢复封面图
          originalCoverFile = new File([base64ToBlob(coverData.dataUrl, coverData.type)], coverData.name, { type: coverData.type });
          originalCoverDataURL = coverData.dataUrl;
          document.getElementById('previewContainer').style.display = 'block';
          document.getElementById('preview').src = coverData.dataUrl;
          document.getElementById('previewFilename').textContent = coverData.name;
          
          // 显示图像详细信息
          const previewElement = document.getElementById('preview');
          if (previewElement) {
            previewElement.onload = function() {
              // 检查是否为文件尾追加模式
              const encodeMode = document.getElementById('encodeModeSelect');
              const isTailMode = encodeMode && encodeMode.value === 'tail';
              
              // 只在非文件尾追加模式下计算容量
              if (!isTailMode) {
                updateCapacity();
              }
              updateImageDetails(previewElement, originalCoverFile, 'imageDetails');
            };
          }
          
          // 更新按钮状态
          updateFixCoverButton(true);
        }
      };
      
      request.onerror = () => {
        console.error('加载固定封面图失败:', request.error);
      };
    } catch (e) {
      console.error('加载固定封面图失败:', e);
    }
  }
  
  // 保存固定封面图到数据库
  function saveFixedCoverImage(file, dataUrl) {
    try {
      if (!fixedCoverDB) {
        console.error('数据库未初始化');
        return;
      }
      
      const transaction = fixedCoverDB.transaction([FIXED_COVER_STORE_NAME], 'readwrite');
      const store = transaction.objectStore(FIXED_COVER_STORE_NAME);
      
      const coverData = {
        id: 'fixedCover',
        name: file.name,
        type: file.type,
        dataUrl: dataUrl
      };
      
      const request = store.put(coverData);
      
      request.onsuccess = () => {
        console.log('固定封面图保存成功');
      };
      
      request.onerror = () => {
        console.error('保存固定封面图失败:', request.error);
      };
    } catch (e) {
      console.error('保存固定封面图失败:', e);
    }
  }
  
  // 清除固定封面图
  function clearFixedCoverImage() {
    try {
      if (!fixedCoverDB) {
        console.error('数据库未初始化');
        return;
      }
      
      const transaction = fixedCoverDB.transaction([FIXED_COVER_STORE_NAME], 'readwrite');
      const store = transaction.objectStore(FIXED_COVER_STORE_NAME);
      const request = store.delete('fixedCover');
      
      request.onsuccess = () => {
        console.log('固定封面图清除成功');
        originalCoverFile = null;
        originalCoverDataURL = null;
        document.getElementById('previewContainer').style.display = 'none';
        document.getElementById('preview').src = '';
        document.getElementById('previewFilename').textContent = '';
        updateFixCoverButton(false);
      };
      
      request.onerror = () => {
        console.error('清除固定封面图失败:', request.error);
      };
    } catch (e) {
      console.error('清除固定封面图失败:', e);
    }
  }
  
  // 更新固定封面图按钮状态
  function updateFixCoverButton(isFixed) {
    const fixButton = document.getElementById('fixCoverImageBtn');
    const coverImageBtn = document.getElementById('coverImageBtn');
    const coverImageLabel = document.getElementById('coverImageLabel');
    
    console.log('更新按钮状态:', isFixed, 'fixButton:', fixButton, 'coverImageBtn:', coverImageBtn, 'coverImageLabel:', coverImageLabel);
    
    if (fixButton) {
      if (isFixed) {
        fixButton.classList.add('fixed-cover-mode');
        fixButton.title = '长按取消固定';
        console.log('添加固定封面图彩虹渐变类');
      } else {
        fixButton.classList.remove('fixed-cover-mode');
        fixButton.title = '固定封面图';
        console.log('移除固定封面图彩虹渐变类');
      }
    } else {
      console.error('找不到固定封面图按钮');
    }
    
    // 检查载体库模式是否启用
    const isCarrierMode = window.isCarrierLibraryModeEnabled && window.isCarrierLibraryModeEnabled();
    console.log('载体库模式状态:', isCarrierMode);
    
    // 只有在非载体库模式下才禁用加载封面图按钮
    if (!isCarrierMode) {
      if (coverImageBtn) {
        if (isFixed) {
          coverImageBtn.disabled = true;
          coverImageBtn.style.opacity = '0.45';
          coverImageBtn.style.cursor = 'not-allowed';
          coverImageBtn.style.pointerEvents = 'none';
          console.log('禁用加载封面图按钮');
        } else {
          coverImageBtn.disabled = false;
          coverImageBtn.style.opacity = '1';
          coverImageBtn.style.cursor = 'pointer';
          coverImageBtn.style.pointerEvents = 'auto';
          console.log('启用加载封面图按钮');
        }
      } else {
        console.error('找不到加载封面图按钮');
      }
      
      // 禁用整个label元素，防止点击触发文件选择
      if (coverImageLabel) {
        if (isFixed) {
          coverImageLabel.style.pointerEvents = 'none';
          coverImageLabel.style.opacity = '0.45';
          coverImageLabel.style.cursor = 'not-allowed';
          console.log('禁用加载封面图label');
        } else {
          coverImageLabel.style.pointerEvents = 'auto';
          coverImageLabel.style.opacity = '1';
          coverImageLabel.style.cursor = 'pointer';
          console.log('启用加载封面图label');
        }
      } else {
        console.error('找不到加载封面图label');
      }
    } else {
      console.log('载体库模式已启用，保持加载封面图按钮可用');
    }
  }
  
  // Base64转Blob
  function base64ToBlob(base64, mimeType) {
    const byteCharacters = atob(base64.split(',')[1]);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
  }
  
  // 绑定固定封面图按钮事件
  const fixCoverImageBtn = document.getElementById('fixCoverImageBtn');
  if (fixCoverImageBtn) {
    // 点击事件：选择图片
    fixCoverImageBtn.addEventListener('click', function() {
      // 检查是否已经固定
      if (this.classList.contains('fixed-cover-mode')) {
        // 已经固定，长按取消
        return;
      }
      
      // 创建隐藏的文件输入
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/*';
      fileInput.style.display = 'none';
      
      // 监听文件选择
      fileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = function(event) {
            const dataUrl = event.target.result;
            // 保存并加载封面图
            saveFixedCoverImage(file, dataUrl);
            originalCoverFile = file;
            originalCoverDataURL = dataUrl;
            document.getElementById('previewContainer').style.display = 'block';
            document.getElementById('preview').src = dataUrl;
            document.getElementById('previewFilename').textContent = file.name;
            
            // 显示图像详细信息
            const previewElement = document.getElementById('preview');
            if (previewElement) {
              previewElement.onload = function() {
                // 检查是否为文件尾追加模式
                const encodeMode = document.getElementById('encodeModeSelect');
                const isTailMode = encodeMode && encodeMode.value === 'tail';
                
                // 只在非文件尾追加模式下计算容量
                if (!isTailMode) {
                  updateCapacity();
                }
                updateImageDetails(previewElement, file, 'imageDetails');
              };
            }
            
            // 立即更新按钮状态
            updateFixCoverButton(true);
          };
          reader.readAsDataURL(file);
        }
        // 移除临时输入
        document.body.removeChild(fileInput);
      });
      
      // 添加到页面并触发点击
      document.body.appendChild(fileInput);
      fileInput.click();
    });
    
    // 长按事件：取消固定
    let longPressTimer;
    fixCoverImageBtn.addEventListener('mousedown', function() {
      if (this.classList.contains('fixed-cover-mode')) {
        longPressTimer = setTimeout(() => {
          clearFixedCoverImage();
        }, 500);
      }
    });
    
    fixCoverImageBtn.addEventListener('mouseup', function() {
      clearTimeout(longPressTimer);
    });
    
    fixCoverImageBtn.addEventListener('mouseleave', function() {
      clearTimeout(longPressTimer);
    });
    
    // 移动端触摸事件
    fixCoverImageBtn.addEventListener('touchstart', function(e) {
      if (this.classList.contains('fixed-cover-mode')) {
        longPressTimer = setTimeout(() => {
          clearFixedCoverImage();
        }, 500);
      }
    });
    
    fixCoverImageBtn.addEventListener('touchend', function() {
      clearTimeout(longPressTimer);
    });
  }
  
  // 初始化IndexedDB并加载固定封面图
  initFixedCoverDB().then(() => {
    loadFixedCoverImage();
  }).catch((e) => {
    console.error('初始化固定封面图数据库失败:', e);
  });
  
  // 确保页面加载完成后检查固定封面图状态
  window.addEventListener('load', function() {
    if (fixedCoverDB) {
      loadFixedCoverImage();
    }
  });
  
  // 暴露全局函数：检查是否有固定封面图数据
  window.isFixedCoverImageActive = function() {
    return fixedCoverDB !== null && originalCoverFile !== null && originalCoverDataURL !== null;
  };
  
  // 暴露全局函数：重新加载固定封面图（强制加载，不检查载体库模式）
  window.reloadFixedCoverImage = function() {
    if (!fixedCoverDB) {
      initFixedCoverDB().then(() => {
        forceLoadFixedCoverFromDB();
      }).catch((e) => {
        console.error('初始化固定封面图数据库失败:', e);
      });
    } else {
      forceLoadFixedCoverFromDB();
    }
  };
  
  // 强制从数据库加载固定封面图（不检查载体库模式）
  function forceLoadFixedCoverFromDB() {
    try {
      const transaction = fixedCoverDB.transaction([FIXED_COVER_STORE_NAME], 'readonly');
      const store = transaction.objectStore(FIXED_COVER_STORE_NAME);
      const request = store.get('fixedCover');
      
      request.onsuccess = () => {
        const coverData = request.result;
        if (coverData && coverData.dataUrl) {
          // 恢复封面图
          originalCoverFile = new File([base64ToBlob(coverData.dataUrl, coverData.type)], coverData.name, { type: coverData.type });
          originalCoverDataURL = coverData.dataUrl;
          document.getElementById('previewContainer').style.display = 'block';
          document.getElementById('preview').src = coverData.dataUrl;
          document.getElementById('previewFilename').textContent = coverData.name;
          
          // 显示图像详细信息
          const previewElement = document.getElementById('preview');
          if (previewElement) {
            previewElement.onload = function() {
              // 检查是否为文件尾追加模式
              const encodeMode = document.getElementById('encodeModeSelect');
              const isTailMode = encodeMode && encodeMode.value === 'tail';
              
              // 只在非文件尾追加模式下计算容量
              if (!isTailMode) {
                updateCapacity();
              }
              updateImageDetails(previewElement, originalCoverFile, 'imageDetails');
            };
          }
          
          // 更新按钮状态
          updateFixCoverButton(true);
          console.log('强制加载固定封面图成功');
        }
      };
      
      request.onerror = () => {
        console.error('强制加载固定封面图失败:', request.error);
      };
    } catch (e) {
      console.error('强制加载固定封面图失败:', e);
    }
  }
});
