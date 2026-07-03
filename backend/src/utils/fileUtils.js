const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/**
 * Format file size to human readable format
 * @param {number} bytes - File size in bytes
 * @returns {string} - Formatted file size (e.g., "2.5 MB")
 */
const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

/**
 * Get file extension from filename
 * @param {string} filename - File name
 * @returns {string} - File extension (e.g., '.pdf')
 */
const getFileExtension = (filename) => {
    return path.extname(filename).toLowerCase();
};

/**
 * Get file name without extension
 * @param {string} filename - File name
 * @returns {string} - File name without extension
 */
const getFileNameWithoutExtension = (filename) => {
    return path.basename(filename, path.extname(filename));
};

/**
 * Generate unique filename with timestamp
 * @param {string} originalname - Original file name
 * @returns {string} - Unique filename
 */
const generateUniqueFilename = (originalname) => {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    const ext = getFileExtension(originalname);
    const name = getFileNameWithoutExtension(originalname);
    return `${name}-${timestamp}-${random}${ext}`;
};

/**
 * Get MIME type from file extension
 * @param {string} filename - File name
 * @returns {string} - MIME type
 */
const getMimeType = (filename) => {
    const ext = getFileExtension(filename);
    const mimeTypes = {
        '.pdf': 'application/pdf',
        '.doc': 'application/msword',
        '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        '.ppt': 'application/vnd.ms-powerpoint',
        '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        '.xls': 'application/vnd.ms-excel',
        '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        '.txt': 'text/plain',
        '.csv': 'text/csv',
        '.zip': 'application/zip',
        '.rar': 'application/x-rar-compressed',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif'
    };
    return mimeTypes[ext] || 'application/octet-stream';
};

/**
 * Check if file is image
 * @param {string} filename - File name
 * @returns {boolean} - True if image
 */
const isImage = (filename) => {
    const ext = getFileExtension(filename);
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'];
    return imageExtensions.includes(ext);
};

/**
 * Check if file is document (PDF, Word, Excel, PowerPoint)
 * @param {string} filename - File name
 * @returns {boolean} - True if document
 */
const isDocument = (filename) => {
    const ext = getFileExtension(filename);
    const documentExtensions = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.txt', '.csv'];
    return documentExtensions.includes(ext);
};

/**
 * Check if file is archive (ZIP, RAR)
 * @param {string} filename - File name
 * @returns {boolean} - True if archive
 */
const isArchive = (filename) => {
    const ext = getFileExtension(filename);
    const archiveExtensions = ['.zip', '.rar', '.7z', '.tar', '.gz'];
    return archiveExtensions.includes(ext);
};

/**
 * Calculate file hash (SHA-256)
 * @param {string} filePath - Path to file
 * @returns {Promise<string>} - File hash
 */
const calculateFileHash = (filePath) => {
    return new Promise((resolve, reject) => {
        const hash = crypto.createHash('sha256');
        const stream = fs.createReadStream(filePath);
        
        stream.on('data', (data) => {
            hash.update(data);
        });
        
        stream.on('end', () => {
            resolve(hash.digest('hex'));
        });
        
        stream.on('error', (error) => {
            reject(error);
        });
    });
};

/**
 * Delete file from filesystem
 * @param {string} filePath - Path to file
 * @returns {Promise<boolean>} - True if deleted
 */
const deleteFile = (filePath) => {
    return new Promise((resolve) => {
        if (!filePath || !fs.existsSync(filePath)) {
            resolve(false);
            return;
        }
        
        fs.unlink(filePath, (err) => {
            if (err) {
                console.error('Error deleting file:', err);
                resolve(false);
            } else {
                resolve(true);
            }
        });
    });
};

/**
 * Delete multiple files
 * @param {string[]} filePaths - Array of file paths
 * @returns {Promise<number>} - Number of files deleted
 */
const deleteFiles = async (filePaths) => {
    let deletedCount = 0;
    for (const filePath of filePaths) {
        const deleted = await deleteFile(filePath);
        if (deleted) deletedCount++;
    }
    return deletedCount;
};

/**
 * Ensure directory exists
 * @param {string} dirPath - Directory path
 * @returns {Promise<boolean>} - True if exists or created
 */
const ensureDirectory = (dirPath) => {
    return new Promise((resolve) => {
        if (fs.existsSync(dirPath)) {
            resolve(true);
            return;
        }
        
        fs.mkdir(dirPath, { recursive: true }, (err) => {
            if (err) {
                console.error('Error creating directory:', err);
                resolve(false);
            } else {
                resolve(true);
            }
        });
    });
};

/**
 * Get file size in bytes
 * @param {string} filePath - Path to file
 * @returns {Promise<number>} - File size in bytes
 */
const getFileSize = (filePath) => {
    return new Promise((resolve) => {
        fs.stat(filePath, (err, stats) => {
            if (err) {
                resolve(0);
            } else {
                resolve(stats.size);
            }
        });
    });
};

/**
 * Check if file exists
 * @param {string} filePath - Path to file
 * @returns {boolean} - True if exists
 */
const fileExists = (filePath) => {
    return fs.existsSync(filePath);
};

/**
 * Get file stats
 * @param {string} filePath - Path to file
 * @returns {Promise<fs.Stats|null>} - File stats or null
 */
const getFileStats = (filePath) => {
    return new Promise((resolve) => {
        fs.stat(filePath, (err, stats) => {
            if (err) {
                resolve(null);
            } else {
                resolve(stats);
            }
        });
    });
};

/**
 * Move file from source to destination
 * @param {string} sourcePath - Source file path
 * @param {string} destPath - Destination file path
 * @returns {Promise<boolean>} - True if moved
 */
const moveFile = (sourcePath, destPath) => {
    return new Promise((resolve) => {
        fs.rename(sourcePath, destPath, (err) => {
            if (err) {
                console.error('Error moving file:', err);
                resolve(false);
            } else {
                resolve(true);
            }
        });
    });
};

/**
 * Copy file from source to destination
 * @param {string} sourcePath - Source file path
 * @param {string} destPath - Destination file path
 * @returns {Promise<boolean>} - True if copied
 */
const copyFile = (sourcePath, destPath) => {
    return new Promise((resolve) => {
        fs.copyFile(sourcePath, destPath, (err) => {
            if (err) {
                console.error('Error copying file:', err);
                resolve(false);
            } else {
                resolve(true);
            }
        });
    });
};

/**
 * Read file as buffer
 * @param {string} filePath - Path to file
 * @returns {Promise<Buffer|null>} - File buffer or null
 */
const readFileBuffer = (filePath) => {
    return new Promise((resolve) => {
        fs.readFile(filePath, (err, data) => {
            if (err) {
                console.error('Error reading file:', err);
                resolve(null);
            } else {
                resolve(data);
            }
        });
    });
};

/**
 * Write buffer to file
 * @param {string} filePath - Path to file
 * @param {Buffer} buffer - File buffer
 * @returns {Promise<boolean>} - True if written
 */
const writeFileBuffer = (filePath, buffer) => {
    return new Promise((resolve) => {
        fs.writeFile(filePath, buffer, (err) => {
            if (err) {
                console.error('Error writing file:', err);
                resolve(false);
            } else {
                resolve(true);
            }
        });
    });
};

/**
 * Get file type category
 * @param {string} filename - File name
 * @returns {string} - File category (document, image, archive, other)
 */
const getFileCategory = (filename) => {
    if (isDocument(filename)) return 'document';
    if (isImage(filename)) return 'image';
    if (isArchive(filename)) return 'archive';
    return 'other';
};

/**
 * Validate file extension against allowed list
 * @param {string} filename - File name
 * @param {string[]} allowedExtensions - List of allowed extensions
 * @returns {boolean} - True if valid
 */
const isValidExtension = (filename, allowedExtensions) => {
    const ext = getFileExtension(filename);
    return allowedExtensions.includes(ext);
};

/**
 * Sanitize filename (remove special characters)
 * @param {string} filename - Original filename
 * @returns {string} - Sanitized filename
 */
const sanitizeFilename = (filename) => {
    return filename
        .replace(/[^a-zA-Z0-9.\-_\s]/g, '') // Remove special characters
        .replace(/\s+/g, '_') // Replace spaces with underscore
        .replace(/_{2,}/g, '_'); // Replace multiple underscores with single
};

module.exports = {
    formatFileSize,
    getFileExtension,
    getFileNameWithoutExtension,
    generateUniqueFilename,
    getMimeType,
    isImage,
    isDocument,
    isArchive,
    calculateFileHash,
    deleteFile,
    deleteFiles,
    ensureDirectory,
    getFileSize,
    fileExists,
    getFileStats,
    moveFile,
    copyFile,
    readFileBuffer,
    writeFileBuffer,
    getFileCategory,
    isValidExtension,
    sanitizeFilename
};