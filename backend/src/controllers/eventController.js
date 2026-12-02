/**
 * Domain Event Stream & Audit Log Controller (Server-Sent Events)
 *
 * Event-Driven Programming Theme (CIS046-3):
 * Exposes the backend `gameEventBus` to clients via:
 *   - GET /api/events/recent (JSON snapshot of recent domain events)
 *   - GET /api/events/stream (Real-time SSE `text/event-stream` push channel)
 *
 * Reference: MDN Web Docs - Server-sent events (https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events)
 */

const { gameEventBus } = require('../events/gameEventBus');

exports.getRecentEvents = (req, res) => {
    const limit = Math.min(parseInt(req.query.limit || '20', 10) || 20, 50);
    return res.json({
        success: true,
        events: gameEventBus.getRecentEvents(limit)
    });
};

exports.streamEvents = (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const userId = req.user ? req.user.id : null;
    const unsubscribe = gameEventBus.addSseClient(res, userId);

    // Send initial connection acknowledgement & recent snapshot
    res.write(`event: connected\ndata: ${JSON.stringify({
        connectedAt: new Date().toISOString(),
        recentCount: gameEventBus.getRecentEvents(10).length
    })}\n\n`);

    const heartbeat = setInterval(() => {
        res.write(': heartbeat\n\n');
    }, 25000);

    req.on('close', () => {
        clearInterval(heartbeat);
        unsubscribe();
        res.end();
    });
};
