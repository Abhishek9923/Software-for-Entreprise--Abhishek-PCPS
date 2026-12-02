/**
 * Database Configuration & Dual-Engine Adapter (PostgreSQL + pg-mem fallback)
 *
 * Interoperability Note:
 * Connects to a standard PostgreSQL server over TCP via the `pg` Pool driver when
 * DATABASE_URL / PGHOST is provided, or transparently falls back to `pg-mem`
 * (an in-memory PostgreSQL SQL engine) so the distributed system runs zero-config.
 *
 * External Libraries Referenced:
 * - pg (https://node-postgres.com/)
 * - pg-mem (https://github.com/oguimbal/pg-mem)
 * - bcryptjs (https://github.com/dcodeIO/bcrypt.js)
 */

const { Pool } = require('pg');
const { newDb } = require('pg-mem');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

let dbClient = null;
let isInMemory = false;

const SEED_USERS = [
    {
        username: 'BananaKing',
        email: 'king@banana.io',
        avatar_emoji: '👑',
        display_title: 'Grand Banana Sovereign',
        bio: 'Undisputed champion of fruit algebra.',
        score: 180,
        played: 20,
        won: 18,
        best_streak: 7
    },
    {
        username: 'MathMonkey',
        email: 'monkey@banana.io',
        avatar_emoji: '🐒',
        display_title: 'Equation Acrobat',
        bio: 'Swinging through simultaneous equations.',
        score: 140,
        played: 16,
        won: 14,
        best_streak: 5
    },
    {
        username: 'PuzzlePro',
        email: 'pro@banana.io',
        avatar_emoji: '🧠',
        display_title: 'Logic Tactician',
        bio: 'Zero hints needed.',
        score: 95,
        played: 12,
        won: 9,
        best_streak: 4
    },
    {
        username: 'ApeEinstein',
        email: 'ape@banana.io',
        avatar_emoji: '🔬',
        display_title: 'Fruit Physicist',
        bio: 'E = mc^banana.',
        score: 60,
        played: 8,
        won: 6,
        best_streak: 3
    },
    {
        username: 'ChimpChampion',
        email: 'chimp@banana.io',
        avatar_emoji: '🏆',
        display_title: 'Rising Challenger',
        bio: 'Climbing the leaderboard daily.',
        score: 30,
        played: 5,
        won: 3,
        best_streak: 2
    }
];

async function initDb(options = {}) {
    const forceMemory = Boolean(options.forceMemory);
    const databaseUrl = process.env.DATABASE_URL;
    const isExplicitPg = !forceMemory && Boolean(databaseUrl || process.env.PGHOST || process.env.PGDATABASE);

    if (isExplicitPg) {
        try {
            console.log('🔄 Attempting to connect to external PostgreSQL database...');
            const pool = new Pool({
                connectionString: databaseUrl || undefined,
                host: process.env.PGHOST || 'localhost',
                port: parseInt(process.env.PGPORT || '5432', 10),
                user: process.env.PGUSER || 'postgres',
                password: process.env.PGPASSWORD || 'postgres',
                database: process.env.PGDATABASE || 'bananagame',
                connectionTimeoutMillis: 3000
            });

            await pool.query('SELECT 1');
            console.log('✅ Connected successfully to PostgreSQL server!');

            const schemaPath = path.join(__dirname, '../db/schema.sql');
            const schemaSql = fs.readFileSync(schemaPath, 'utf8');
            await pool.query(schemaSql);
            console.log('✅ Database schema verified / initialized in PostgreSQL.');

            dbClient = {
                query: (text, params) => pool.query(text, params),
                close: () => pool.end(),
                isInMemory: false
            };
            isInMemory = false;
            return dbClient;
        } catch (err) {
            console.warn(`⚠️ Could not connect to real PostgreSQL: ${err.message}`);
            console.log('⚡ Switching to in-memory PostgreSQL emulator (pg-mem) for seamless local execution.');
        }
    } else if (!forceMemory) {
        console.log('ℹ️ No DATABASE_URL specified. Running with in-memory PostgreSQL engine (pg-mem).');
    }

    try {
        const mem = newDb();

        mem.public.none(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                username VARCHAR(50) UNIQUE NOT NULL,
                email VARCHAR(100) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                avatar_emoji VARCHAR(16) DEFAULT '🍌',
                display_title VARCHAR(80) DEFAULT 'Banana Apprentice',
                bio VARCHAR(200) DEFAULT '',
                total_score INT DEFAULT 0,
                games_played INT DEFAULT 0,
                games_won INT DEFAULT 0,
                current_streak INT DEFAULT 0,
                best_streak INT DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS scores (
                id SERIAL PRIMARY KEY,
                user_id INT REFERENCES users(id) ON DELETE CASCADE,
                points_awarded INT NOT NULL,
                streak INT DEFAULT 0,
                hints_used INT DEFAULT 0,
                question_url TEXT,
                is_correct BOOLEAN DEFAULT TRUE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS active_games (
                session_id VARCHAR(100) PRIMARY KEY,
                user_id INT REFERENCES users(id) ON DELETE CASCADE,
                solution INT NOT NULL,
                question_url TEXT NOT NULL,
                source VARCHAR(40) DEFAULT 'marc-conrad-api',
                attempts INT DEFAULT 0,
                hints_revealed INT DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS user_badges (
                id SERIAL PRIMARY KEY,
                user_id INT REFERENCES users(id) ON DELETE CASCADE,
                badge_code VARCHAR(50) NOT NULL,
                badge_name VARCHAR(80) NOT NULL,
                badge_icon VARCHAR(16) NOT NULL,
                badge_description VARCHAR(200) NOT NULL,
                awarded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (user_id, badge_code)
            );
        `);

        const pgAdapter = mem.adapters.createPg();
        const memPool = new pgAdapter.Pool();

        const samplePasswordHash = bcrypt.hashSync('Password123!', 8);
        for (const u of SEED_USERS) {
            await memPool.query(
                `INSERT INTO users (username, email, password_hash, avatar_emoji, display_title, bio, total_score, games_played, games_won, best_streak)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                [
                    u.username,
                    u.email,
                    samplePasswordHash,
                    u.avatar_emoji,
                    u.display_title,
                    u.bio,
                    u.score,
                    u.played,
                    u.won,
                    u.best_streak
                ]
            );
        }

        // Seed initial badge for top demo user
        await memPool.query(
            `INSERT INTO user_badges (user_id, badge_code, badge_name, badge_icon, badge_description)
             VALUES ($1, $2, $3, $4, $5)`,
            [1, 'BANANA_MASTER', 'Banana Master', '👑', 'Reached 100+ total points']
        );

        dbClient = {
            query: async (text, params) => memPool.query(text, params),
            close: async () => memPool.end(),
            isInMemory: true
        };

        isInMemory = true;
        if (!forceMemory) {
            console.log('✅ pg-mem initialized with schema & sample leaderboard users.');
        }
        return dbClient;
    } catch (memErr) {
        console.error('❌ Failed to initialize pg-mem:', memErr);
        throw memErr;
    }
}

const query = async (text, params) => {
    if (!dbClient) {
        await initDb();
    }
    return dbClient.query(text, params);
};

async function resetDbForTests() {
    if (dbClient && typeof dbClient.close === 'function') {
        await dbClient.close().catch(() => {});
    }
    dbClient = null;
    return initDb({ forceMemory: true });
}

module.exports = {
    initDb,
    query,
    resetDbForTests,
    getIsInMemory: () => isInMemory
};
