/**
 * End-to-End Integration Tests for Express API, Cookie Auth, Interoperability & Events
 *
 * Executes full Express middleware + routing + controller + pg-mem pipeline in-process
 * via Node's `http.IncomingMessage` and `http.ServerResponse` (zero socket binding required).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { Readable } = require('node:stream');

process.env.NODE_ENV = 'test';
process.env.DISABLE_EXTERNAL_BANANA_API = 'true';

const { createApp } = require('../src/server');
const { resetDbForTests, query } = require('../src/config/db');
const { gameEventBus } = require('../src/events/gameEventBus');

let app;

/**
 * Invokes an Express app in-memory without binding a TCP port.
 */
function invokeApp(expressApp, { method = 'GET', path = '/', headers = {}, body = null } = {}) {
    return new Promise((resolve, reject) => {
        const rawBody = body !== null && typeof body !== 'string' ? JSON.stringify(body) : (body || '');
        const socket = new Readable({ read() {} });
        socket.remoteAddress = '127.0.0.1';
        socket.writable = true;

        const req = new http.IncomingMessage(socket);
        req.method = method;
        req.url = path;
        req.headers = {
            host: 'localhost:5001',
            ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]))
        };
        if (rawBody) {
            req.headers['content-type'] = req.headers['content-type'] || 'application/json';
            req.headers['content-length'] = Buffer.byteLength(rawBody);
            req.push(rawBody);
        }
        req.push(null);

        const res = new http.ServerResponse(req);
        const chunks = [];
        res.write = function (chunk) {
            if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            return true;
        };
        res.end = function (chunk) {
            if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            res.finished = true;
            const text = Buffer.concat(chunks).toString('utf8');
            const outHeaders = res.getHeaders();
            let json = null;
            try {
                json = JSON.parse(text);
            } catch {
                // non-JSON response (e.g. CSV)
            }
            resolve({
                status: res.statusCode,
                headers: outHeaders,
                text,
                json
            });
            return res;
        };

        expressApp.handle(req, res, (err) => {
            if (err) reject(err);
        });
    });
}

test.before(async () => {
    await resetDbForTests();
    gameEventBus.clearForTests();
    app = createApp();
});

test.after(() => {
    gameEventBus.clearForTests();
});

test('GET /api/health and /api/docs/openapi.json expose system and OpenAPI metadata', async () => {
    const healthRes = await invokeApp(app, { path: '/api/health' });
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.json.status, 'ok');
    assert.equal(healthRes.json.inMemoryDb, true);

    const specRes = await invokeApp(app, { path: '/api/docs/openapi.json' });
    assert.equal(specRes.status, 200);
    assert.equal(specRes.json.openapi, '3.0.3');
    assert.ok(specRes.json.paths['/game/question']);
});

test('Full Virtual Identity, Gameplay, Events, and CSV Export lifecycle', async () => {
    // 1. Register user and verify HttpOnly cookie issuance
    const regRes = await invokeApp(app, {
        method: 'POST',
        path: '/api/auth/register',
        body: {
            username: 'EnterpriseTester',
            email: 'tester@enterprise.edu',
            password: 'SecurePassword1!'
        }
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.json.success, true);
    assert.equal(regRes.json.user.username, 'EnterpriseTester');
    assert.equal(regRes.json.user.password_hash, undefined);

    const setCookieRaw = regRes.headers['set-cookie'];
    const setCookieStr = Array.isArray(setCookieRaw) ? setCookieRaw.join('; ') : String(setCookieRaw || '');
    assert.match(setCookieStr, /banana_session=/);
    assert.match(setCookieStr, /HttpOnly/i);
    assert.match(setCookieStr, /SameSite=Lax/i);

    const cookiePair = (Array.isArray(setCookieRaw) ? setCookieRaw[0] : setCookieStr).split(';')[0];

    // 2. Authenticate via HttpOnly Cookie ONLY (no Bearer header)
    const meRes = await invokeApp(app, {
        path: '/api/auth/me',
        headers: { cookie: cookiePair }
    });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.json.user.username, 'EnterpriseTester');

    // 3. Inspect session metadata via Cookie
    const sessionRes = await invokeApp(app, {
        path: '/api/auth/session',
        headers: { cookie: cookiePair }
    });
    assert.equal(sessionRes.status, 200);
    assert.equal(sessionRes.json.session.authChannel, 'httpOnly-cookie');

    // 4. Update Virtual Identity Profile
    const profileRes = await invokeApp(app, {
        method: 'PUT',
        path: '/api/auth/profile',
        headers: { cookie: cookiePair },
        body: {
            avatar_emoji: '🚀',
            display_title: 'Enterprise Architect',
            bio: 'Testing distributed systems'
        }
    });
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.json.user.avatar_emoji, '🚀');
    assert.equal(profileRes.json.user.display_title, 'Enterprise Architect');

    // 5. Fetch Puzzle, Request Hint, Submit Wrong then Right Answer
    const qRes = await invokeApp(app, {
        path: '/api/game/question',
        headers: { cookie: cookiePair }
    });
    assert.equal(qRes.status, 200);
    assert.ok(qRes.json.sessionId);
    assert.equal(qRes.json.source, 'local-fallback');

    const hintRes = await invokeApp(app, {
        method: 'POST',
        path: '/api/game/hint',
        headers: { cookie: cookiePair },
        body: { sessionId: qRes.json.sessionId }
    });
    assert.equal(hintRes.status, 200);
    assert.equal(hintRes.json.hintLevel, 1);

    const activeRow = await query('SELECT solution FROM active_games WHERE session_id = $1', [qRes.json.sessionId]);
    const actualSolution = activeRow.rows[0].solution;
    const wrongGuess = (actualSolution + 1) % 10;

    const wrongRes = await invokeApp(app, {
        method: 'POST',
        path: '/api/game/submit',
        headers: { cookie: cookiePair },
        body: { sessionId: qRes.json.sessionId, answer: wrongGuess }
    });
    assert.equal(wrongRes.status, 200);
    assert.equal(wrongRes.json.isCorrect, false);
    assert.equal(wrongRes.json.attemptsRemaining, 2);

    const rightRes = await invokeApp(app, {
        method: 'POST',
        path: '/api/game/submit',
        headers: { cookie: cookiePair },
        body: { sessionId: qRes.json.sessionId, answer: actualSolution }
    });
    assert.equal(rightRes.status, 200);
    assert.equal(rightRes.json.isCorrect, true);
    assert.equal(rightRes.json.pointsAwarded, 8);

    // 6. Export Scores as RFC-4180 CSV
    const csvRes = await invokeApp(app, {
        path: '/api/scores/export?format=csv',
        headers: { cookie: cookiePair }
    });
    assert.equal(csvRes.status, 200);
    assert.match(String(csvRes.headers['content-type']), /text\/csv/);
    assert.match(csvRes.text, /EnterpriseTester,8,1,1,true/);

    // 7. Verify Domain Events were published by GameEventBus
    await new Promise((r) => setTimeout(r, 30));
    const eventsRes = await invokeApp(app, { path: '/api/events/recent?limit=20' });
    assert.equal(eventsRes.status, 200);
    const types = eventsRes.json.events.map((e) => e.type);
    assert.ok(types.includes('user:registered'));
    assert.ok(types.includes('puzzle:fetched'));
    assert.ok(types.includes('game:hint_revealed'));
    assert.ok(types.includes('game:puzzle_won'));
    assert.ok(types.includes('achievement:badge_unlocked'));

    // 8. Logout clears HttpOnly cookie
    const logoutRes = await invokeApp(app, {
        method: 'POST',
        path: '/api/auth/logout',
        headers: { cookie: cookiePair }
    });
    assert.equal(logoutRes.status, 200);
    const clearedRaw = logoutRes.headers['set-cookie'];
    const clearedStr = Array.isArray(clearedRaw) ? clearedRaw.join('; ') : String(clearedRaw || '');
    assert.match(clearedStr, /banana_session=;/);
});
