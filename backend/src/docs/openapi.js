/**
 * OpenAPI 3.0 Specification Document
 *
 * Interoperability Theme (CIS046-3):
 * Machine-readable REST API contract enabling automated documentation,
 * client SDK generation, and cross-language interoperability.
 */

const openApiSpec = {
    openapi: '3.0.3',
    info: {
        title: 'Banana Math Game Enterprise API',
        version: '1.2.0',
        description: 'Distributed Node.js/Express backend integrating Marc Conrad PHP Banana API, PostgreSQL/pg-mem, HttpOnly Cookie + JWT Virtual Identity, and SSE Domain Events.'
    },
    servers: [
        { url: 'http://localhost:5001/api', description: 'Local Development Server' }
    ],
    components: {
        securitySchemes: {
            bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
            cookieAuth: { type: 'apiKey', in: 'cookie', name: 'banana_session' }
        }
    },
    paths: {
        '/health': {
            get: { summary: 'System & Interoperability Health Check', responses: { 200: { description: 'OK' } } }
        },
        '/auth/register': {
            post: { summary: 'Register new virtual identity (hashes password with bcrypt, sets HttpOnly cookie)', responses: { 201: { description: 'Created' } } }
        },
        '/auth/login': {
            post: { summary: 'Authenticate credentials and establish HttpOnly JWT session cookie', responses: { 200: { description: 'Authenticated' } } }
        },
        '/auth/logout': {
            post: { summary: 'Clear HttpOnly session cookie', responses: { 200: { description: 'Logged out' } } }
        },
        '/auth/session': {
            get: { summary: 'Inspect active virtual identity session claims & security transport', security: [{ cookieAuth: [] }, { bearerAuth: [] }], responses: { 200: { description: 'Session metadata' } } }
        },
        '/auth/profile': {
            put: { summary: 'Update virtual identity avatar, title, and bio', security: [{ cookieAuth: [] }, { bearerAuth: [] }], responses: { 200: { description: 'Updated' } } }
        },
        '/game/question': {
            get: { summary: 'Fetch normalized puzzle from external Marc Conrad PHP Banana API', security: [{ cookieAuth: [] }, { bearerAuth: [] }], responses: { 200: { description: 'Puzzle session' } } }
        },
        '/game/hint': {
            post: { summary: 'Request progressive hint tier (1: Parity, 2: Range, 3: Algebra)', security: [{ cookieAuth: [] }, { bearerAuth: [] }], responses: { 200: { description: 'Hint text' } } }
        },
        '/game/submit': {
            post: { summary: 'Evaluate answer, update PostgreSQL stats, and emit domain events', security: [{ cookieAuth: [] }, { bearerAuth: [] }], responses: { 200: { description: 'Evaluation result' } } }
        },
        '/scores/leaderboard': {
            get: { summary: 'Public ranked leaderboard', responses: { 200: { description: 'Rankings list' } } }
        },
        '/scores/export': {
            get: { summary: 'Export player score history as JSON or RFC-4180 CSV', security: [{ cookieAuth: [] }, { bearerAuth: [] }], responses: { 200: { description: 'Export file' } } }
        },
        '/events/recent': {
            get: { summary: 'Fetch recent domain events from EventEmitter ring buffer', responses: { 200: { description: 'Event list' } } }
        },
        '/events/stream': {
            get: { summary: 'Subscribe to live Server-Sent Events (SSE) stream', responses: { 200: { description: 'text/event-stream' } } }
        }
    }
};

module.exports = openApiSpec;
