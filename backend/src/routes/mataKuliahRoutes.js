const express = require('express');
const router = express.Router();
const mataKuliahController = require('../controllers/mataKuliahController');
const { authenticate } = require('../middlewares/auth');
const { checkRole } = require('../middlewares/role');

router.get('/', authenticate, mataKuliahController.getMataKuliah);
router.get('/:id', authenticate, mataKuliahController.getMataKuliahById);
router.post('/', authenticate, checkRole('admin'), mataKuliahController.createMataKuliah);
router.put('/:id', authenticate, checkRole('admin'), mataKuliahController.updateMataKuliah);
router.delete('/:id', authenticate, checkRole('admin'), mataKuliahController.deleteMataKuliah);

module.exports = router;