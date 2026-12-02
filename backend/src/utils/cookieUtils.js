/**
 * Cookie Parsing & Session Cookie Configuration Utility
 *
 * Virtual Identity Theme (CIS046-3):
 * Implements lightweight RFC-6265 Cookie header parsing without external dependencies
 * and defines secure HttpOnly / SameSite cookie flags for JWT session transport.
 *
 * Security Rationale:
 * - httpOnly: true  -> Prevents client-side JavaScript (`document.cookie`) from reading the JWT, mitigating XSS token theft.
 * - sameSite: 'lax' -> Protects against cross-site request forgery (CSRF) on state-changing POST requests while preserving navigation UX.
 * - secure          -> Enforced automatically when NODE_ENV === 'production' (HTTPS only).
 *
 * Reference: MDN Web Docs - Using HTTP cookies (https://developer.mozilla.org/en-US/docs/Web/HTTP/Cookies)
 */

const SESSION_COOKIE_NAME = 'banana_session';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Parses a raw HTTP `Cookie` header string into a key-value map.
 * @param {string|undefined} cookieHeader
 * @returns {Record<string, string>}
 */
function parseCookies(cookieHeader) {
    const cookies = {};
    if (!cookieHeader || typeof cookieHeader !== 'string') {
        return cookies;
    }

    const pairs = cookieHeader.split(';');
    for (const pair of pairs) {
        const eqIdx = pair.indexOf('=');
        if (eqIdx === -1) continue;

        const key = pair.slice(0, eqIdx).trim();
        const rawVal = pair.slice(eqIdx + 1).trim();
        if (!key) continue;

        try {
            cookies[key] = decodeURIComponent(rawVal);
        } catch {
            cookies[key] = rawVal;
        }
    }
    return cookies;
}

/**
 * Returns Express cookie options for setting the session JWT.
 * @returns {import('express').CookieOptions}
 */
function getSessionCookieOptions() {
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: SEVEN_DAYS_MS,
        path: '/'
    };
}

/**
 * Express middleware that populates `req.cookies` on every incoming request.
 */
function cookieParserMiddleware(req, res, next) {
    req.cookies = parseCookies(req.headers.cookie);
    next();
}

module.exports = {
    SESSION_COOKIE_NAME,
    parseCookies,
    getSessionCookieOptions,
    cookieParserMiddleware
};
