const express = require('express');
const router = express.Router();
const kategoriController = require('../controllers/kategoriController');
const { authenticate } = require('../middlewares/auth');
const { checkRole } = require('../middlewares/role');

router.get('/', authenticate, kategoriController.getKategori);
router.get('/:id', authenticate, kategoriController.getKategoriById);
router.post('/', authenticate, checkRole('admin'), kategoriController.createKategori);
router.put('/:id', authenticate, checkRole('admin'), kategoriController.updateKategori);
router.delete('/:id', authenticate, checkRole('admin'), kategoriController.deleteKategori);

module.exports = router;