/**
 * Domain Event Bus & Decoupled Event Subscribers (Event-Driven Architecture)
 *
 * Event-Driven Programming Theme (CIS046-3):
 * Uses Node.js's built-in `EventEmitter` (Observer / Publish-Subscribe pattern)
 * to decouple core HTTP controllers from cross-cutting side effects:
 *   1. Bounded in-memory Audit Log buffer (for observability & diagnostics)
 *   2. Asynchronous Achievement / Badge evaluation engine
 *   3. Real-time Server-Sent Events (SSE) broadcaster to connected browsers
 *
 * Reference: Node.js Events documentation (https://nodejs.org/api/events.html)
 */

const EventEmitter = require('events');
const crypto = require('crypto');
const { query } = require('../config/db');

const EVENTS = Object.freeze({
    USER_REGISTERED: 'user:registered',
    USER_LOGGED_IN: 'user:logged_in',
    USER_LOGGED_OUT: 'user:logged_out',
    PROFILE_UPDATED: 'user:profile_updated',
    PUZZLE_FETCHED: 'puzzle:fetched',
    API_FALLBACK_USED: 'interop:api_fallback',
    HINT_REVEALED: 'game:hint_revealed',
    ANSWER_SUBMITTED: 'game:answer_submitted',
    PUZZLE_WON: 'game:puzzle_won',
    PUZZLE_LOST: 'game:puzzle_lost',
    PUZZLE_SKIPPED: 'game:puzzle_skipped',
    BADGE_UNLOCKED: 'achievement:badge_unlocked'
});

const BADGE_CATALOG = Object.freeze({
    NEW_EXPLORER: {
        code: 'NEW_EXPLORER',
        name: 'Jungle Explorer',
        icon: '🧭',
        description: 'Joined Banana Math and established a virtual identity'
    },
    FIRST_WIN: {
        code: 'FIRST_WIN',
        name: 'First Peel',
        icon: '🥇',
        description: 'Solved your first Banana Math puzzle'
    },
    NO_HINT_SOLVE: {
        code: 'NO_HINT_SOLVE',
        name: 'Sharp Mind',
        icon: '🧠',
        description: 'Solved a puzzle without using any hints'
    },
    HOT_STREAK: {
        code: 'HOT_STREAK',
        name: 'Hot Streak',
        icon: '🔥',
        description: 'Achieved a winning streak of 3 or more puzzles'
    },
    BANANA_MASTER: {
        code: 'BANANA_MASTER',
        name: 'Banana Master',
        icon: '👑',
        description: 'Reached 100+ total points'
    }
});

const MAX_EVENT_HISTORY = 50;

class GameEventBus extends EventEmitter {
    constructor() {
        super();
        this.recentEvents = [];
        this.sseClients = new Set();
        this._registerCoreSubscribers();
    }

    /**
     * Publishes a structured domain event to all listeners and SSE subscribers.
     * @param {string} type
     * @param {object} payload
     * @returns {object} structured event record
     */
    publish(type, payload = {}) {
        const eventRecord = {
            id: crypto.randomUUID(),
            type,
            timestamp: new Date().toISOString(),
            payload
        };

        this.recentEvents.unshift(eventRecord);
        if (this.recentEvents.length > MAX_EVENT_HISTORY) {
            this.recentEvents.length = MAX_EVENT_HISTORY;
        }

        // Emit on Node EventEmitter for internal listeners
        this.emit(type, eventRecord);
        this.emit('*', eventRecord);

        return eventRecord;
    }

    /**
     * Returns recent domain events (newest first).
     * @param {number} limit
     */
    getRecentEvents(limit = 20) {
        return this.recentEvents.slice(0, limit);
    }

    /**
     * Registers an SSE response stream to receive live domain events.
     * @param {import('express').Response} res
     * @param {number|null} userId
     */
    addSseClient(res, userId = null) {
        const client = { res, userId };
        this.sseClients.add(client);
        return () => {
            this.sseClients.delete(client);
        };
    }

    /**
     * Awards a badge idempotently in PostgreSQL/pg-mem and emits BADGE_UNLOCKED if new.
     */
    async awardBadge(userId, badgeDef) {
        if (!userId || !badgeDef) return null;
        try {
            const existing = await query(
                'SELECT id FROM user_badges WHERE user_id = $1 AND badge_code = $2',
                [userId, badgeDef.code]
            );
            if (existing.rows && existing.rows.length > 0) {
                return null;
            }

            await query(
                `INSERT INTO user_badges (user_id, badge_code, badge_name, badge_icon, badge_description)
                 VALUES ($1, $2, $3, $4, $5)`,
                [userId, badgeDef.code, badgeDef.name, badgeDef.icon, badgeDef.description]
            );

            this.publish(EVENTS.BADGE_UNLOCKED, {
                userId,
                badgeCode: badgeDef.code,
                badgeName: badgeDef.name,
                badgeIcon: badgeDef.icon
            });

            return badgeDef;
        } catch (err) {
            // Avoid crashing background listener if DB was reset mid-test
            if (process.env.NODE_ENV !== 'test') {
                console.warn('[EventBus] Failed to award badge:', err.message);
            }
            return null;
        }
    }

    _registerCoreSubscribers() {
        // Subscriber 1: Broadcast every domain event to connected SSE clients
        this.on('*', (eventRecord) => {
            if (this.sseClients.size === 0) return;
            const serialized = `event: ${eventRecord.type}\ndata: ${JSON.stringify(eventRecord)}\n\n`;
            for (const client of this.sseClients) {
                try {
                    client.res.write(serialized);
                } catch {
                    this.sseClients.delete(client);
                }
            }
        });

        // Subscriber 2: Award Jungle Explorer badge on registration
        this.on(EVENTS.USER_REGISTERED, async ({ payload }) => {
            await this.awardBadge(payload.userId, BADGE_CATALOG.NEW_EXPLORER);
        });

        // Subscriber 3: Evaluate gameplay badges asynchronously when a puzzle is won
        this.on(EVENTS.PUZZLE_WON, async ({ payload }) => {
            const { userId, hintsUsed, currentStreak, totalScore } = payload;
            await this.awardBadge(userId, BADGE_CATALOG.FIRST_WIN);
            if (hintsUsed === 0) {
                await this.awardBadge(userId, BADGE_CATALOG.NO_HINT_SOLVE);
            }
            if (currentStreak >= 3) {
                await this.awardBadge(userId, BADGE_CATALOG.HOT_STREAK);
            }
            if (totalScore >= 100) {
                await this.awardBadge(userId, BADGE_CATALOG.BANANA_MASTER);
            }
        });
    }

    clearForTests() {
        this.recentEvents = [];
        for (const client of this.sseClients) {
            try {
                client.res.end();
            } catch {
                // ignore
            }
        }
        this.sseClients.clear();
    }
}

const gameEventBus = new GameEventBus();

module.exports = {
    EVENTS,
    BADGE_CATALOG,
    gameEventBus
};
