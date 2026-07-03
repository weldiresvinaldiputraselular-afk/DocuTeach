const express = require('express');
const router = express.Router();
const dokumenController = require('../controllers/dokumenController');
const { authenticate } = require('../middlewares/auth');
const { checkRole } = require('../middlewares/role');
const upload = require('../middlewares/upload'); // Ganti dari ../config/multer
const { validate, dokumenValidation } = require('../middlewares/validation');

// Route upload dengan middleware uploadSingle dari upload.js
router.post(
    '/upload', 
    authenticate, 
    upload.uploadSingle('file'), // Ganti dari upload.single('file')
    dokumenController.uploadDokumen
);

router.get('/', authenticate, dokumenController.getDokumen);
router.get('/:id', authenticate, dokumenController.getDokumenById);
router.get('/:id/download', authenticate, dokumenController.downloadDokumen);
router.put('/:id', authenticate, validate(dokumenValidation.update), dokumenController.updateDokumen);
router.delete('/:id', authenticate, dokumenController.deleteDokumen);

module.exports = router;