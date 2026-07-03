const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { authenticate } = require('../middlewares/auth');
const { checkRole } = require('../middlewares/role');

router.get('/admin', authenticate, checkRole('admin'), dashboardController.getAdminDashboard);
router.get('/dosen', authenticate, checkRole('dosen'), dashboardController.getDosenDashboard);

module.exports = router;