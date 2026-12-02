/**
 * PostgreSQL Relational Schema for Banana Math Game (CIS046-3 Software For Enterprise)
 *
 * Original architecture & extensions by Abhishek Khanal.
 * Compatible with PostgreSQL 14+ and pg-mem in-memory PostgreSQL emulator.
 */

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
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS scores (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    points_awarded INT NOT NULL,
    streak INT DEFAULT 0,
    hints_used INT DEFAULT 0,
    question_url TEXT,
    is_correct BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS active_games (
    session_id VARCHAR(100) PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    solution INT NOT NULL,
    question_url TEXT NOT NULL,
    source VARCHAR(40) DEFAULT 'marc-conrad-api',
    attempts INT DEFAULT 0,
    hints_revealed INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_badges (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    badge_code VARCHAR(50) NOT NULL,
    badge_name VARCHAR(80) NOT NULL,
    badge_icon VARCHAR(16) NOT NULL,
    badge_description VARCHAR(200) NOT NULL,
    awarded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, badge_code)
);
