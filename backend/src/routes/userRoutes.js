const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticate } = require('../middlewares/auth');
const { checkRole } = require('../middlewares/role');
const { validate, userValidation } = require('../middlewares/validation');

router.get('/', authenticate, checkRole('admin'), userController.getUsers);
router.get('/:id', authenticate, checkRole('admin'), userController.getUserById);
router.post('/', authenticate, checkRole('admin'), validate(userValidation.register), userController.createUser);
router.put('/:id', authenticate, checkRole('admin'), validate(userValidation.update), userController.updateUser);
router.delete('/:id', authenticate, checkRole('admin'), userController.deleteUser);

module.exports = router;