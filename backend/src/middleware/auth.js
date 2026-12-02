/**
 * JWT & HTTP-Only Cookie Authentication Middleware
 *
 * Virtual Identity Theme (CIS046-3):
 * Establishes and verifies a user's virtual identity across stateless HTTP requests.
 * Supports two interoperable credential channels:
 *   1. Primary (Browser SPA): `banana_session` HttpOnly, SameSite=Lax cookie
 *   2. Secondary (API / CLI / Tests): `Authorization: Bearer <token>` header
 *
 * External Libraries Referenced:
 * - jsonwebtoken (https://github.com/auth0/node-jsonwebtoken)
 */

const jwt = require('jsonwebtoken');
const { SESSION_COOKIE_NAME } = require('../utils/cookieUtils');

const JWT_SECRET = process.env.JWT_SECRET || 'banana_super_secret_jwt_key_2026';

/**
 * Extracts a JWT string from either the Authorization Bearer header or the HttpOnly session cookie.
 * @param {import('express').Request} req
 * @returns {{ token: string|null, channel: 'bearer-header'|'httpOnly-cookie'|null }}
 */
function extractToken(req) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        return {
            token: authHeader.split(' ')[1],
            channel: 'bearer-header'
        };
    }

    if (req.cookies && req.cookies[SESSION_COOKIE_NAME]) {
        return {
            token: req.cookies[SESSION_COOKIE_NAME],
            channel: 'httpOnly-cookie'
        };
    }

    return { token: null, channel: null };
}

function authMiddleware(req, res, next) {
    const { token, channel } = extractToken(req);

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Access denied. No authentication token or session cookie provided.'
        });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded; // { id, username, email, iat, exp }
        req.authChannel = channel;
        next();
    } catch {
        return res.status(401).json({
            success: false,
            message: 'Invalid or expired session. Please log in again.'
        });
    }
}

function optionalAuthMiddleware(req, res, next) {
    const { token, channel } = extractToken(req);
    if (token) {
        try {
            req.user = jwt.verify(token, JWT_SECRET);
            req.authChannel = channel;
        } catch {
            // Ignore invalid token on optional routes
        }
    }
    next();
}

module.exports = {
    authMiddleware,
    optionalAuthMiddleware,
    extractToken,
    JWT_SECRET
};
