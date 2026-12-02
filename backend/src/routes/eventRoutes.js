/**
 * Event-Driven Telemetry & Server-Sent Events (SSE) Routes
 */
const express = require('express');
const router = express.Router();
const eventController = require('../controllers/eventController');
const { optionalAuthMiddleware } = require('../middleware/auth');

router.get('/recent', optionalAuthMiddleware, eventController.getRecentEvents);
router.get('/stream', optionalAuthMiddleware, eventController.streamEvents);

module.exports = router;
