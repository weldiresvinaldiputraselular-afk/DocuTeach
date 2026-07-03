const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const createUploadDir = (dirPath) => {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
};

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const year = new Date().getFullYear();
        const semester = req.body.semester || 'ganjil';
        const kategori = req.body.kategori || 'lainnya';
        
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
        
        const uploadPath = path.join(
            __dirname,
            '../../uploads',
            String(year),
            semester,
            kategoriName
        );
        
        createUploadDir(uploadPath);
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const uniqueName = `${uuidv4()}-${file.originalname.replace(/\s/g, '_')}`;
        cb(null, uniqueName);
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = [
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
    
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.zip', '.rar'];
    
    if (allowedTypes.includes(file.mimetype) || allowedExts.includes(ext)) {
        cb(null, true);
    } else {
        cb(new Error(`File type ${file.mimetype} is not allowed`), false);
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB
        files: 1,
        fieldSize: 50 * 1024 * 1024 // 50MB untuk field
    }
});

module.exports = upload;