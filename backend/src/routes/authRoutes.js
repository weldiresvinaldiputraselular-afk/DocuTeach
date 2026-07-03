const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate } = require('../middlewares/auth');
const { validate, userValidation } = require('../middlewares/validation');

router.post('/login', validate(userValidation.login), authController.login);
router.post('/logout', authenticate, authController.logout);
router.post('/register', validate(userValidation.register), authController.register);
router.get('/profile', authenticate, authController.getProfile);
router.put('/profile', authenticate, authController.updateProfile);
router.get('/verify', authenticate, (req, res) => {
    res.json({ 
        success: true, 
        user: req.user 
    });
});

module.exports = router;