/**
 * Unit Tests for Pure Domain Helpers, Interoperability Normalizers, Cookies & Event Bus
 *
 * Uses Node.js built-in test runner (`node:test`) and `node:assert/strict` (zero external test deps).
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const { parseCookies, SESSION_COOKIE_NAME, getSessionCookieOptions } = require('../src/utils/cookieUtils');
const { normalizeBananaPayload } = require('../src/services/bananaApiService');
const { calculatePoints, buildHintForLevel } = require('../src/controllers/gameController');
const { formatScoresToCsv } = require('../src/controllers/scoreController');
const { gameEventBus, EVENTS } = require('../src/events/gameEventBus');

test('parseCookies parses multiple cookies and URL-encoded values', () => {
    const parsed = parseCookies('theme=dark; banana_session=abc.123.xyz%3D; empty=');
    assert.equal(parsed.theme, 'dark');
    assert.equal(parsed[SESSION_COOKIE_NAME], 'abc.123.xyz=');
    assert.equal(parsed.empty, '');
    assert.deepEqual(parseCookies(undefined), {});
});

test('getSessionCookieOptions enforces HttpOnly and SameSite=Lax', () => {
    const opts = getSessionCookieOptions();
    assert.equal(opts.httpOnly, true);
    assert.equal(opts.sameSite, 'lax');
    assert.equal(opts.path, '/');
});

test('normalizeBananaPayload validates external PHP API JSON responses', () => {
    const valid = normalizeBananaPayload({
        question: 'https://www.sanfoh.com/uob/banana/data/sample.png',
        solution: '7'
    });
    assert.deepEqual(valid, {
        question: 'https://www.sanfoh.com/uob/banana/data/sample.png',
        solution: 7
    });

    assert.equal(normalizeBananaPayload(null), null);
    assert.equal(normalizeBananaPayload({ question: 'not-a-url', solution: 4 }), null);
    assert.equal(normalizeBananaPayload({ question: 'https://example.com/q.png', solution: 'abc' }), null);
    assert.equal(normalizeBananaPayload({ question: 'https://example.com/q.png', solution: 150 }), null);
});

test('calculatePoints applies streak bonus capped at 10 and hint penalty floored at 4', () => {
    assert.equal(calculatePoints(0, 0), 10);
    assert.equal(calculatePoints(3, 0), 16);
    assert.equal(calculatePoints(10, 0), 20); // streak bonus capped at +10
    assert.equal(calculatePoints(0, 2), 6);
    assert.equal(calculatePoints(0, 5), 4);  // minimum 4 points guaranteed
});

test('buildHintForLevel generates Parity, Range, and Algebra hints progressively', () => {
    const h1Even = buildHintForLevel(6, 0);
    assert.equal(h1Even.hintLevel, 1);
    assert.match(h1Even.hintMessage, /EVEN/);

    const h1Odd = buildHintForLevel(7, 0);
    assert.match(h1Odd.hintMessage, /ODD/);

    const h2Low = buildHintForLevel(3, 1);
    assert.equal(h2Low.hintLevel, 2);
    assert.match(h2Low.hintMessage, /LOWER/);

    const h2High = buildHintForLevel(8, 1);
    assert.match(h2High.hintMessage, /UPPER/);

    const h3 = buildHintForLevel(8, 2);
    assert.equal(h3.hintLevel, 3);
    assert.equal(h3.hintType, 'Algebra Insight');
});

test('formatScoresToCsv produces RFC-4180 CSV with header and escaped values', () => {
    const csv = formatScoresToCsv(
        [
            {
                id: 1,
                points_awarded: 14,
                streak: 2,
                hints_used: 0,
                is_correct: true,
                question_url: 'https://example.com/a.png',
                created_at: new Date('2026-11-01T10:00:00.000Z')
            }
        ],
        'TestUser'
    );
    const lines = csv.split('\n');
    assert.equal(lines.length, 2);
    assert.match(lines[0], /^id,username,points_awarded/);
    assert.match(lines[1], /^1,TestUser,14,2,0,true,https:\/\/example\.com\/a\.png,2026-11-01T10:00:00\.000Z$/);
});

test('gameEventBus publishes events to subscribers and records ring buffer', () => {
    gameEventBus.clearForTests();
    let received = null;
    const listener = (evt) => { received = evt; };
    gameEventBus.once(EVENTS.PUZZLE_FETCHED, listener);

    const emitted = gameEventBus.publish(EVENTS.PUZZLE_FETCHED, { userId: 99, source: 'test' });
    assert.ok(received);
    assert.equal(received.id, emitted.id);
    assert.equal(received.payload.userId, 99);
    assert.equal(gameEventBus.getRecentEvents(5)[0].type, EVENTS.PUZZLE_FETCHED);
});
