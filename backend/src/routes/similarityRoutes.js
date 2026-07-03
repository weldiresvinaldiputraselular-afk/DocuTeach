const express = require('express');
const router = express.Router();
const similarityController = require('../controllers/similarityController');
const { authenticate } = require('../middlewares/auth');

router.get('/check/:dokumen_id', authenticate, similarityController.checkSimilarity);
router.get('/history/:dokumen_id', authenticate, similarityController.getSimilarityHistory);
router.get('/high-similarity', authenticate, similarityController.getHighSimilarityDocuments);
router.get('/stats', authenticate, similarityController.getSimilarityStats);

module.exports = router;