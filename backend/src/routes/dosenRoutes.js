const express = require('express');
const router = express.Router();
const dosenController = require('../controllers/dosenController');
const { authenticate } = require('../middlewares/auth');
const { checkRole } = require('../middlewares/role');
const { validate, dosenValidation } = require('../middlewares/validation');

router.get('/', authenticate, checkRole('admin'), dosenController.getDosen);
router.get('/:id', authenticate, checkRole('admin'), dosenController.getDosenById);
router.post('/', authenticate, checkRole('admin'), validate(dosenValidation.create), dosenController.createDosen);
router.put('/:id', authenticate, checkRole('admin'), validate(dosenValidation.update), dosenController.updateDosen);
router.delete('/:id', authenticate, checkRole('admin'), dosenController.deleteDosen);

module.exports = router;