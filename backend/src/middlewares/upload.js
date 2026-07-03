const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

// ========================================
// KONFIGURASI STORAGE
// ========================================

// Pastikan folder uploads ada
const ensureUploadDir = (dirPath) => {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
};

// Konfigurasi storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // Tentukan path berdasarkan tahun, semester, dan kategori
        const year = new Date().getFullYear();
        const semester = req.body.semester || 'ganjil';
        const kategori = req.body.kategori || 'lainnya';
        
        // Mapping kategori ID ke nama
        const kategoriMap = {
            '1': 'RPS',
            '2': 'Silabus',
            '3': 'Kontrak_Perkuliahan',
            '4': 'Modul_Praktikum',
            '5': 'Soal_UTS',
            '6': 'Soal_UAS',
            '7': 'SAP',
            '8': 'Dokumen_Pendukung'
        };
        
        const kategoriName = kategoriMap[kategori] || kategori;
        
        // Build path
        const uploadPath = path.join(
            __dirname,
            '../../uploads',
            String(year),
            semester,
            kategoriName
        );
        
        // Buat folder jika belum ada
        ensureUploadDir(uploadPath);
        
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        // Generate unique filename
        const uniqueName = `${uuidv4()}-${file.originalname.replace(/\s/g, '_')}`;
        cb(null, uniqueName);
    }
});

// ========================================
// FILE FILTER
// ========================================

const fileFilter = (req, file, cb) => {
    // MIME types yang diizinkan
    const allowedMimeTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/zip',
        'application/x-rar-compressed',
        'application/x-rar',
        'application/octet-stream'
    ];
    
    // Ekstensi yang diizinkan
    const allowedExtensions = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.zip', '.rar'];
    
    // Cek MIME type
    const isMimeTypeAllowed = allowedMimeTypes.includes(file.mimetype);
    
    // Cek ekstensi
    const ext = path.extname(file.originalname).toLowerCase();
    const isExtensionAllowed = allowedExtensions.includes(ext);
    
    if (isMimeTypeAllowed || isExtensionAllowed) {
        cb(null, true);
    } else {
        cb(new Error(`File type ${file.mimetype} is not allowed. Allowed: PDF, DOC, DOCX, PPT, PPTX, ZIP, RAR`), false);
    }
};

// ========================================
// MULTER INSTANCE
// ========================================

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB
        files: 1 // Maksimal 1 file per request
    }
});

// ========================================
// MIDDLEWARE UPLOAD DENGAN ERROR HANDLING
// ========================================

const uploadSingle = (fieldName = 'file') => {
    return (req, res, next) => {
        upload.single(fieldName)(req, res, (err) => {
            // Handle multer errors
            if (err instanceof multer.MulterError) {
                if (err.code === 'LIMIT_FILE_SIZE') {
                    return res.status(400).json({
                        success: false,
                        message: 'File size exceeds 50MB limit'
                    });
                }
                if (err.code === 'LIMIT_FILE_COUNT') {
                    return res.status(400).json({
                        success: false,
                        message: 'Only one file is allowed'
                    });
                }
                if (err.code === 'LIMIT_UNEXPECTED_FILE') {
                    return res.status(400).json({
                        success: false,
                        message: 'Unexpected file field'
                    });
                }
                return res.status(400).json({
                    success: false,
                    message: `Upload error: ${err.message}`
                });
            }
            
            // Handle other errors
            if (err) {
                return res.status(400).json({
                    success: false,
                    message: err.message || 'File upload failed'
                });
            }
            
            // Check if file exists
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: 'No file uploaded'
                });
            }
            
            next();
        });
    };
};

// ========================================
// VALIDASI FILE
// ========================================

const validateFile = (req, res, next) => {
    if (!req.file) {
        return res.status(400).json({
            success: false,
            message: 'No file uploaded'
        });
    }
    
    // Validasi ukuran file (50MB)
    if (req.file.size > 50 * 1024 * 1024) {
        // Hapus file yang sudah terupload
        if (fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        return res.status(400).json({
            success: false,
            message: 'File size exceeds 50MB limit'
        });
    }
    
    next();
};

// ========================================
// VALIDASI EXTENSI FILE
// ========================================

const validateFileExtension = (allowedExtensions) => {
    return (req, res, next) => {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No file uploaded'
            });
        }
        
        const ext = path.extname(req.file.originalname).toLowerCase();
        if (!allowedExtensions.includes(ext)) {
            // Hapus file yang sudah terupload
            if (fs.existsSync(req.file.path)) {
                fs.unlinkSync(req.file.path);
            }
            return res.status(400).json({
                success: false,
                message: `File extension ${ext} is not allowed. Allowed: ${allowedExtensions.join(', ')}`
            });
        }
        
        next();
    };
};

// ========================================
// HAPUS FILE (Helper)
// ========================================

const deleteFile = (filePath) => {
    try {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            return true;
        }
        return false;
    } catch (error) {
        console.error('Error deleting file:', error);
        return false;
    }
};

// ========================================
// GET FILE INFO
// ========================================

const getFileInfo = (file) => {
    if (!file) return null;
    
    return {
        filename: file.filename,
        originalname: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        path: file.path,
        extension: path.extname(file.originalname).toLowerCase()
    };
};

// ========================================
// EXPORT
// ========================================

module.exports = {
    upload,
    uploadSingle,
    validateFile,
    validateFileExtension,
    deleteFile,
    getFileInfo
};