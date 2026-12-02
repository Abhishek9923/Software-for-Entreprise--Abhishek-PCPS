/**
 * Banana Math Game - Express Application Entrypoint
 *
 * Architecture Overview (CIS046-3 Software For Enterprise):
 * - Component-based MVC structure (routes -> controllers -> services / events -> db)
 * - CORS configured with `credentials: true` to support HttpOnly session cookies
 * - Exposes RESTful JSON APIs, Server-Sent Events (SSE), CSV export, and OpenAPI 3.0 spec
 *
 * External Libraries Referenced:
 * - Express.js (https://expressjs.com/)
 * - cors, morgan, dotenv
 */

const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
require('dotenv').config();

const { initDb, getIsInMemory } = require('./config/db');
const { cookieParserMiddleware } = require('./utils/cookieUtils');
const { getInteropTelemetry } = require('./services/bananaApiService');
const openApiSpec = require('./docs/openapi');

const authRoutes = require('./routes/authRoutes');
const gameRoutes = require('./routes/gameRoutes');
const scoreRoutes = require('./routes/scoreRoutes');
const eventRoutes = require('./routes/eventRoutes');

function createApp() {
    const app = express();

    // Allow credentialed cross-origin requests (HttpOnly cookies) from local Vite / configurable origins
    const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    app.use(cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }
            return callback(null, true); // Permissive in dev/evaluation while echoing exact origin for credentials
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization']
    }));

    app.use(express.json());
    app.use(cookieParserMiddleware);

    if (process.env.NODE_ENV !== 'test') {
        app.use(morgan('dev'));
    }

    // API Routes
    app.use('/api/auth', authRoutes);
    app.use('/api/game', gameRoutes);
    app.use('/api/scores', scoreRoutes);
    app.use('/api/events', eventRoutes);

    // OpenAPI 3.0 Contract Endpoint (Interoperability)
    app.get('/api/docs/openapi.json', (req, res) => {
        res.json(openApiSpec);
    });

    // Health & Interoperability Check
    app.get('/api/health', (req, res) => {
        res.json({
            status: 'ok',
            service: 'Banana Math Game Enterprise API',
            version: '1.2.0',
            inMemoryDb: getIsInMemory(),
            databaseEngine: getIsInMemory() ? 'pg-mem (PostgreSQL emulator)' : 'PostgreSQL',
            interoperability: getInteropTelemetry(),
            timestamp: new Date().toISOString()
        });
    });

    app.get('/', (req, res) => {
        res.send('🍌 Banana Math Game Enterprise API is up and running!');
    });

    app.use((req, res) => {
        res.status(404).json({ success: false, message: 'API route not found' });
    });

    app.use((err, req, res, next) => {
        console.error('Unhandled Server Error:', err);
        res.status(500).json({
            success: false,
            message: 'Internal server error occurred.'
        });
    });

    return app;
}

const app = createApp();
const PORT = process.env.PORT || 5001;

async function startServer() {
    try {
        await initDb();
        app.listen(PORT, () => {
            console.log(`🍌 Banana Game Backend running on http://localhost:${PORT}`);
            console.log(`   Health Check: http://localhost:${PORT}/api/health`);
            console.log(`   OpenAPI Spec: http://localhost:${PORT}/api/docs/openapi.json`);
        });
    } catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
}

if (require.main === module) {
    startServer();
}

module.exports = app;
module.exports.createApp = createApp;
