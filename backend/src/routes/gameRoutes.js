/**
 * Game & Interoperability Routes
 */
const express = require('express');
const router = express.Router();
const gameController = require('../controllers/gameController');
const { authMiddleware } = require('../middleware/auth');

router.get('/interop-status', gameController.getInteropStatus);

// Gameplay endpoints require verified virtual identity
router.use(authMiddleware);

router.get('/question', gameController.getQuestion);
router.post('/hint', gameController.getHint);
router.post('/submit', gameController.submitAnswer);
router.post('/skip', gameController.skipQuestion);

module.exports = router;
