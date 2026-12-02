/**
 * Score, Leaderboard & Interoperable Export Routes
 */
const express = require('express');
const router = express.Router();
const scoreController = require('../controllers/scoreController');
const { authMiddleware, optionalAuthMiddleware } = require('../middleware/auth');

router.get('/leaderboard', optionalAuthMiddleware, scoreController.getLeaderboard);
router.get('/stats', authMiddleware, scoreController.getUserStats);
router.get('/export', authMiddleware, scoreController.exportUserScores);

module.exports = router;
