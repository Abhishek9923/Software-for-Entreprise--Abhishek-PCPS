/**
 * Virtual Identity & Authentication Controller
 *
 * Virtual Identity Theme (CIS046-3):
 * Manages user registration, credential verification, salted bcrypt password hashing,
 * JWT issuance, HttpOnly session cookie lifecycle, profile customization, and session inspection.
 *
 * External Libraries Referenced:
 * - bcryptjs (https://github.com/dcodeIO/bcrypt.js)
 * - jsonwebtoken (https://github.com/auth0/node-jsonwebtoken)
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { JWT_SECRET } = require('../middleware/auth');
const { SESSION_COOKIE_NAME, getSessionCookieOptions } = require('../utils/cookieUtils');
const { EVENTS, gameEventBus } = require('../events/gameEventBus');

const ALLOWED_AVATARS = ['🍌', '🐒', '👑', '🧠', '🔬', '🏆', '🚀', '🦊', '🐼', '⚡'];

const generateToken = (user) => {
    return jwt.sign(
        { id: user.id, username: user.username, email: user.email, role: 'player' },
        JWT_SECRET,
        { expiresIn: '7d' }
    );
};

function sanitizeUser(user, rank = undefined) {
    const payload = {
        id: user.id,
        username: user.username,
        email: user.email,
        avatar_emoji: user.avatar_emoji || '🍌',
        display_title: user.display_title || 'Banana Apprentice',
        bio: user.bio || '',
        total_score: user.total_score || 0,
        games_played: user.games_played || 0,
        games_won: user.games_won || 0,
        current_streak: user.current_streak || 0,
        best_streak: user.best_streak || 0,
        created_at: user.created_at
    };
    if (rank !== undefined) {
        payload.rank = rank;
    }
    return payload;
}

exports.register = async (req, res) => {
    try {
        const { username, email, password } = req.body;

        if (!username || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Username, email, and password are required.'
            });
        }

        const cleanUsername = username.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (cleanUsername.length < 3 || cleanUsername.length > 30) {
            return res.status(400).json({
                success: false,
                message: 'Username must be between 3 and 30 characters.'
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a valid email address.'
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 6 characters long.'
            });
        }

        const existing = await query(
            'SELECT id, username, email FROM users WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($2)',
            [cleanUsername, cleanEmail]
        );

        if (existing.rows && existing.rows.length > 0) {
            const match = existing.rows[0];
            if (match.username.toLowerCase() === cleanUsername.toLowerCase()) {
                return res.status(409).json({
                    success: false,
                    message: 'Username is already taken.'
                });
            }
            return res.status(409).json({
                success: false,
                message: 'Email is already registered.'
            });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        const result = await query(
            `INSERT INTO users (username, email, password_hash)
             VALUES ($1, $2, $3)
             RETURNING id, username, email, avatar_emoji, display_title, bio, total_score, games_played, games_won, current_streak, best_streak, created_at`,
            [cleanUsername, cleanEmail, passwordHash]
        );

        const newUser = result.rows[0];
        const token = generateToken(newUser);

        res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
        gameEventBus.publish(EVENTS.USER_REGISTERED, {
            userId: newUser.id,
            username: newUser.username
        });

        return res.status(201).json({
            success: true,
            message: 'Registration successful! Welcome to Banana Game.',
            token,
            user: sanitizeUser(newUser)
        });
    } catch (err) {
        console.error('Error in register:', err);
        return res.status(500).json({
            success: false,
            message: 'Server error during registration. Please try again.'
        });
    }
};

exports.login = async (req, res) => {
    try {
        const { identifier, password } = req.body;

        if (!identifier || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide username/email and password.'
            });
        }

        const cleanIdentifier = identifier.trim().toLowerCase();

        const result = await query(
            'SELECT * FROM users WHERE LOWER(username) = $1 OR LOWER(email) = $1',
            [cleanIdentifier]
        );

        if (!result.rows || result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials. User not found.'
            });
        }

        const user = result.rows[0];
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials. Incorrect password.'
            });
        }

        const token = generateToken(user);

        res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
        gameEventBus.publish(EVENTS.USER_LOGGED_IN, {
            userId: user.id,
            username: user.username
        });

        return res.json({
            success: true,
            message: 'Login successful!',
            token,
            user: sanitizeUser(user)
        });
    } catch (err) {
        console.error('Error in login:', err);
        return res.status(500).json({
            success: false,
            message: 'Server error during login. Please try again.'
        });
    }
};

exports.logout = async (req, res) => {
    const userId = req.user ? req.user.id : null;
    const username = req.user ? req.user.username : 'anonymous';

    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    if (userId) {
        gameEventBus.publish(EVENTS.USER_LOGGED_OUT, { userId, username });
    }

    return res.json({
        success: true,
        message: 'Logged out cleanly and cleared HttpOnly session cookie.'
    });
};

exports.getMe = async (req, res) => {
    try {
        const userId = req.user.id;
        const result = await query(
            `SELECT id, username, email, avatar_emoji, display_title, bio, total_score, games_played, games_won, current_streak, best_streak, created_at
             FROM users WHERE id = $1`,
            [userId]
        );

        if (!result.rows || result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found.'
            });
        }

        const user = result.rows[0];

        const rankResult = await query(
            'SELECT COUNT(*) + 1 AS rank FROM users WHERE total_score > $1',
            [user.total_score]
        );
        const rank = parseInt(rankResult.rows[0].rank, 10);

        const badgesRes = await query(
            `SELECT badge_code, badge_name, badge_icon, badge_description, awarded_at
             FROM user_badges WHERE user_id = $1 ORDER BY awarded_at DESC`,
            [userId]
        );

        return res.json({
            success: true,
            user: {
                ...sanitizeUser(user, rank),
                badges: badgesRes.rows || []
            }
        });
    } catch (err) {
        console.error('Error in getMe:', err);
        return res.status(500).json({
            success: false,
            message: 'Server error fetching user profile.'
        });
    }
};

exports.getSessionInfo = async (req, res) => {
    const decoded = req.user;
    return res.json({
        success: true,
        session: {
            subjectId: decoded.id,
            username: decoded.username,
            email: decoded.email,
            role: decoded.role || 'player',
            authChannel: req.authChannel || 'unknown',
            cookieName: SESSION_COOKIE_NAME,
            cookieSecurity: {
                httpOnly: true,
                sameSite: 'lax',
                secureInProduction: true
            },
            passwordHashing: 'bcrypt (10 salt rounds)',
            issuedAt: decoded.iat ? new Date(decoded.iat * 1000).toISOString() : null,
            expiresAt: decoded.exp ? new Date(decoded.exp * 1000).toISOString() : null
        }
    });
};

exports.updateProfile = async (req, res) => {
    try {
        const userId = req.user.id;
        const { avatar_emoji, display_title, bio } = req.body;

        const cleanAvatar = ALLOWED_AVATARS.includes(avatar_emoji) ? avatar_emoji : undefined;
        const cleanTitle = typeof display_title === 'string' ? display_title.trim().slice(0, 60) : undefined;
        const cleanBio = typeof bio === 'string' ? bio.trim().slice(0, 180) : undefined;

        const existingRes = await query('SELECT * FROM users WHERE id = $1', [userId]);
        if (!existingRes.rows || existingRes.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }
        const existing = existingRes.rows[0];

        const updatedRes = await query(
            `UPDATE users
             SET avatar_emoji = $1, display_title = $2, bio = $3
             WHERE id = $4
             RETURNING id, username, email, avatar_emoji, display_title, bio, total_score, games_played, games_won, current_streak, best_streak, created_at`,
            [
                cleanAvatar || existing.avatar_emoji || '🍌',
                cleanTitle !== undefined && cleanTitle.length > 0 ? cleanTitle : existing.display_title,
                cleanBio !== undefined ? cleanBio : existing.bio,
                userId
            ]
        );

        const updated = updatedRes.rows[0];
        gameEventBus.publish(EVENTS.PROFILE_UPDATED, {
            userId: updated.id,
            username: updated.username,
            avatar: updated.avatar_emoji
        });

        return res.json({
            success: true,
            message: 'Virtual identity profile updated!',
            user: sanitizeUser(updated)
        });
    } catch (err) {
        console.error('Error in updateProfile:', err);
        return res.status(500).json({
            success: false,
            message: 'Failed to update profile.'
        });
    }
};

exports.changePassword = async (req, res) => {
    try {
        const userId = req.user.id;
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Both currentPassword and newPassword are required.'
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'New password must be at least 6 characters long.'
            });
        }

        const userRes = await query('SELECT * FROM users WHERE id = $1', [userId]);
        if (!userRes.rows || userRes.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        const user = userRes.rows[0];
        const valid = await bcrypt.compare(currentPassword, user.password_hash);
        if (!valid) {
            return res.status(401).json({
                success: false,
                message: 'Current password is incorrect.'
            });
        }

        const salt = await bcrypt.genSalt(10);
        const newHash = await bcrypt.hash(newPassword, salt);
        await query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, userId]);

        const freshToken = generateToken(user);
        res.cookie(SESSION_COOKIE_NAME, freshToken, getSessionCookieOptions());

        return res.json({
            success: true,
            message: 'Password updated and session cookie rotated.',
            token: freshToken
        });
    } catch (err) {
        console.error('Error in changePassword:', err);
        return res.status(500).json({
            success: false,
            message: 'Failed to update password.'
        });
    }
};

exports.ALLOWED_AVATARS = ALLOWED_AVATARS;
