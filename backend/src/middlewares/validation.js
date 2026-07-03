const { body, param, query, validationResult } = require('express-validator');

const validate = (validations) => {
    return async (req, res, next) => {
        await Promise.all(validations.map(validation => validation.run(req)));
        
        const errors = validationResult(req);
        if (errors.isEmpty()) {
            return next();
        }
        
        res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors.array().map(err => ({
                field: err.path,
                message: err.msg
            }))
        });
    };
};

// Validation rules
const userValidation = {
    register: [
        body('username').isLength({ min: 3, max: 50 }).withMessage('Username must be 3-50 characters'),
        body('email').isEmail().withMessage('Invalid email format'),
        body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
        body('role').optional().isIn(['admin', 'dosen']).withMessage('Invalid role')
    ],
    login: [
        body('username').notEmpty().withMessage('Username is required'),
        body('password').notEmpty().withMessage('Password is required')
    ],
    update: [
        body('username').optional().isLength({ min: 3, max: 50 }).withMessage('Username must be 3-50 characters'),
        body('email').optional().isEmail().withMessage('Invalid email format'),
        body('password').optional().isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
        body('is_active').optional().isBoolean().withMessage('is_active must be boolean')
    ]
};

const dokumenValidation = {
    upload: [
        body('judul').notEmpty().withMessage('Judul is required'),
        body('kategori_id').isInt({ min: 1 }).withMessage('Kategori is required'),
        body('semester_id').optional().isInt().withMessage('Invalid semester'),
        body('mata_kuliah_id').optional().isInt().withMessage('Invalid mata kuliah'),
        body('tahun_akademik').optional().isString().withMessage('Invalid tahun akademik')
    ],
    update: [
        param('id').isInt().withMessage('Invalid document ID'),
        body('judul').optional().isString().withMessage('Invalid judul'),
        body('deskripsi').optional().isString().withMessage('Invalid deskripsi'),
        body('kategori_id').optional().isInt().withMessage('Invalid kategori'),
        body('is_public').optional().isBoolean().withMessage('Invalid is_public')
    ]
};

const dosenValidation = {
    create: [
        body('nidn').isLength({ min: 10, max: 20 }).withMessage('NIDN must be 10-20 characters'),
        body('nama_lengkap').notEmpty().withMessage('Nama lengkap is required'),
        body('email').isEmail().withMessage('Invalid email format'),
        body('program_studi_id').optional().isInt().withMessage('Invalid program studi')
    ],
    update: [
        body('nidn').optional().isLength({ min: 10, max: 20 }).withMessage('NIDN must be 10-20 characters'),
        body('nama_lengkap').optional().notEmpty().withMessage('Nama lengkap cannot be empty'),
        body('email').optional().isEmail().withMessage('Invalid email format'),
        body('status').optional().isIn(['aktif', 'cuti', 'pensiun']).withMessage('Invalid status')
    ]
};

module.exports = {
    validate,
    userValidation,
    dokumenValidation,
    dosenValidation
};