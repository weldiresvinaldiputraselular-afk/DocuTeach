const express = require('express');
const router = express.Router();
const { authenticate } = require('../middlewares/auth');
const { checkRole } = require('../middlewares/role');

router.post('/create', authenticate, checkRole('admin'), (req, res) => {
    res.json({
        success: true,
        message: 'Backup created successfully'
    });
});

router.get('/list', authenticate, checkRole('admin'), (req, res) => {
    res.json({
        success: true,
        data: []
    });
});

module.exports = router;