const express = require('express');
const router = express.Router();
const { authenticate } = require('../middlewares/auth');
const { checkRole } = require('../middlewares/role');

router.get('/dokumen', authenticate, checkRole('admin'), (req, res) => {
    res.json({
        success: true,
        message: 'Laporan dokumen endpoint'
    });
});

router.get('/dosen', authenticate, checkRole('admin'), (req, res) => {
    res.json({
        success: true,
        message: 'Laporan dosen endpoint'
    });
});

router.get('/similarity', authenticate, checkRole('admin'), (req, res) => {
    res.json({
        success: true,
        message: 'Laporan similarity endpoint'
    });
});

module.exports = router;