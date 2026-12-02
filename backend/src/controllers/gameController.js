/**
 * Game Controller: Puzzle Lifecycle, Progressive Hint Engine, Scoring & Event Emission
 *
 * Integrates:
 * - Interoperability: Delegates puzzle retrieval to `bananaApiService` (Marc Conrad PHP API)
 * - Event-Driven Programming: Publishes domain events to `gameEventBus`
 * - Pure testable helpers: `calculatePoints`, `buildHintForLevel`
 *
 * Original game logic by Abhishek Khanal.
 */

const crypto = require('crypto');
const { query } = require('../config/db');
const {
    fetchPuzzleFromBananaApi,
    getInteropTelemetry
} = require('../services/bananaApiService');
const { EVENTS, gameEventBus } = require('../events/gameEventBus');

/**
 * Pure scoring formula balancing base reward, streak bonus, and hint penalties.
 * @param {number} currentStreak
 * @param {number} hintsUsed
 * @returns {number}
 */
function calculatePoints(currentStreak, hintsUsed) {
    const basePoints = 10;
    const streakBonus = Math.min((currentStreak || 0) * 2, 10);
    const hintPenalty = (hintsUsed || 0) * 2;
    return Math.max(4, basePoints + streakBonus - hintPenalty);
}

/**
 * Generates progressive hint tiers based on puzzle solution and hints revealed so far.
 * @param {number} solution
 * @param {number} currentHints
 * @returns {{ hintType: string, hintMessage: string, hintLevel: number }}
 */
function buildHintForLevel(solution, currentHints) {
    if (currentHints === 0) {
        const isEven = solution % 2 === 0;
        return {
            hintType: 'Parity Clue',
            hintMessage: isEven
                ? '🔢 The solution is an EVEN number (0, 2, 4, 6, 8).'
                : '🔢 The solution is an ODD number (1, 3, 5, 7, 9).',
            hintLevel: 1
        };
    }

    if (currentHints === 1) {
        return {
            hintType: 'Range Clue',
            hintMessage: solution <= 4
                ? '🎯 The solution is in the LOWER bracket: 0, 1, 2, 3, or 4.'
                : '🎯 The solution is in the UPPER bracket: 5, 6, 7, 8, or 9.',
            hintLevel: 2
        };
    }

    return {
        hintType: 'Algebra Insight',
        hintMessage: '💡 Look closely at the symbols: Each fruit stands for a fixed digit. Solve row 1 first to isolate the base fruit, then substitute down row by row!',
        hintLevel: 3
    };
}

exports.calculatePoints = calculatePoints;
exports.buildHintForLevel = buildHintForLevel;

exports.getQuestion = async (req, res) => {
    try {
        const userId = req.user.id;
        const disableExternal = process.env.DISABLE_EXTERNAL_BANANA_API === 'true';
        const puzzleData = await fetchPuzzleFromBananaApi({ disableExternal });
        const sessionId = crypto.randomUUID();

        await query('DELETE FROM active_games WHERE user_id = $1', [userId]);

        await query(
            `INSERT INTO active_games (session_id, user_id, solution, question_url, source, attempts, hints_revealed)
             VALUES ($1, $2, $3, $4, $5, 0, 0)`,
            [sessionId, userId, puzzleData.solution, puzzleData.question, puzzleData.source]
        );

        const userRes = await query('SELECT current_streak, total_score FROM users WHERE id = $1', [userId]);
        const user = userRes.rows[0] || { current_streak: 0, total_score: 0 };

        gameEventBus.publish(EVENTS.PUZZLE_FETCHED, {
            userId,
            username: req.user.username,
            sessionId,
            source: puzzleData.source,
            latencyMs: puzzleData.latencyMs
        });

        return res.json({
            success: true,
            sessionId,
            questionUrl: puzzleData.question,
            source: puzzleData.source,
            latencyMs: puzzleData.latencyMs,
            attemptsAllowed: 3,
            currentStreak: user.current_streak,
            totalScore: user.total_score
        });
    } catch (err) {
        console.error('Error in getQuestion:', err);
        return res.status(500).json({
            success: false,
            message: 'Failed to generate game question. Please try again.'
        });
    }
};

exports.getHint = async (req, res) => {
    try {
        const userId = req.user.id;
        const { sessionId } = req.body;

        if (!sessionId) {
            return res.status(400).json({ success: false, message: 'sessionId is required.' });
        }

        const gameRes = await query(
            'SELECT * FROM active_games WHERE session_id = $1 AND user_id = $2',
            [sessionId, userId]
        );

        if (!gameRes.rows || gameRes.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Active game session not found.' });
        }

        const game = gameRes.rows[0];
        const currentHints = game.hints_revealed || 0;
        const { hintType, hintMessage, hintLevel } = buildHintForLevel(game.solution, currentHints);

        const nextHintCount = currentHints + 1;
        await query(
            'UPDATE active_games SET hints_revealed = $1 WHERE session_id = $2',
            [nextHintCount, sessionId]
        );

        gameEventBus.publish(EVENTS.HINT_REVEALED, {
            userId,
            username: req.user.username,
            sessionId,
            hintLevel,
            hintType
        });

        return res.json({
            success: true,
            hint: hintMessage,
            hintType,
            hintLevel,
            totalHintsUsed: nextHintCount
        });
    } catch (err) {
        console.error('Error in getHint:', err);
        return res.status(500).json({
            success: false,
            message: 'Server error retrieving hint.'
        });
    }
};

exports.submitAnswer = async (req, res) => {
    try {
        const userId = req.user.id;
        const { sessionId, answer } = req.body;

        if (!sessionId || answer === undefined || answer === null || answer === '') {
            return res.status(400).json({ success: false, message: 'sessionId and answer are required.' });
        }

        const submitted = parseInt(answer, 10);
        if (Number.isNaN(submitted)) {
            return res.status(400).json({ success: false, message: 'Answer must be a valid number.' });
        }

        const gameRes = await query(
            'SELECT * FROM active_games WHERE session_id = $1 AND user_id = $2',
            [sessionId, userId]
        );

        if (!gameRes.rows || gameRes.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Active game session expired or not found.' });
        }

        const game = gameRes.rows[0];
        const isCorrect = submitted === game.solution;

        const userRes = await query('SELECT * FROM users WHERE id = $1', [userId]);
        const user = userRes.rows[0];

        gameEventBus.publish(EVENTS.ANSWER_SUBMITTED, {
            userId,
            username: req.user.username,
            sessionId,
            isCorrect
        });

        if (isCorrect) {
            const hintsUsed = game.hints_revealed || 0;
            const pointsAwarded = calculatePoints(user.current_streak || 0, hintsUsed);

            const newStreak = (user.current_streak || 0) + 1;
            const newBestStreak = Math.max(user.best_streak || 0, newStreak);
            const newTotalScore = (user.total_score || 0) + pointsAwarded;
            const newGamesPlayed = (user.games_played || 0) + 1;
            const newGamesWon = (user.games_won || 0) + 1;

            await query(
                `UPDATE users
                 SET total_score = $1, games_played = $2, games_won = $3, current_streak = $4, best_streak = $5
                 WHERE id = $6`,
                [newTotalScore, newGamesPlayed, newGamesWon, newStreak, newBestStreak, userId]
            );

            await query(
                `INSERT INTO scores (user_id, points_awarded, streak, hints_used, question_url, is_correct)
                 VALUES ($1, $2, $3, $4, $5, TRUE)`,
                [userId, pointsAwarded, newStreak, hintsUsed, game.question_url]
            );

            await query('DELETE FROM active_games WHERE session_id = $1', [sessionId]);

            gameEventBus.publish(EVENTS.PUZZLE_WON, {
                userId,
                username: req.user.username,
                pointsAwarded,
                totalScore: newTotalScore,
                currentStreak: newStreak,
                hintsUsed
            });

            return res.json({
                success: true,
                isCorrect: true,
                solution: game.solution,
                pointsAwarded,
                totalScore: newTotalScore,
                currentStreak: newStreak,
                bestStreak: newBestStreak,
                message: `🎉 Correct! You scored +${pointsAwarded} points!`
            });
        }

        const nextAttempts = (game.attempts || 0) + 1;
        const maxAttempts = 3;

        if (nextAttempts >= maxAttempts) {
            const newGamesPlayed = (user.games_played || 0) + 1;
            await query(
                'UPDATE users SET games_played = $1, current_streak = 0 WHERE id = $2',
                [newGamesPlayed, userId]
            );

            await query(
                `INSERT INTO scores (user_id, points_awarded, streak, hints_used, question_url, is_correct)
                 VALUES ($1, 0, 0, $2, $3, FALSE)`,
                [userId, game.hints_revealed || 0, game.question_url]
            );

            await query('DELETE FROM active_games WHERE session_id = $1', [sessionId]);

            gameEventBus.publish(EVENTS.PUZZLE_LOST, {
                userId,
                username: req.user.username,
                solution: game.solution
            });

            return res.json({
                success: true,
                isCorrect: false,
                gameOver: true,
                solution: game.solution,
                currentStreak: 0,
                message: `❌ Out of attempts! The correct solution was ${game.solution}.`
            });
        }

        await query(
            'UPDATE active_games SET attempts = $1 WHERE session_id = $2',
            [nextAttempts, sessionId]
        );

        const remaining = maxAttempts - nextAttempts;
        return res.json({
            success: true,
            isCorrect: false,
            gameOver: false,
            attemptsRemaining: remaining,
            message: `❌ Incorrect! You have ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} left.`
        });
    } catch (err) {
        console.error('Error in submitAnswer:', err);
        return res.status(500).json({
            success: false,
            message: 'Server error processing answer.'
        });
    }
};

exports.skipQuestion = async (req, res) => {
    try {
        const userId = req.user.id;
        const { sessionId } = req.body;

        if (sessionId) {
            await query('DELETE FROM active_games WHERE session_id = $1 AND user_id = $2', [sessionId, userId]);
        }

        await query('UPDATE users SET current_streak = 0 WHERE id = $1', [userId]);

        gameEventBus.publish(EVENTS.PUZZLE_SKIPPED, {
            userId,
            username: req.user.username,
            sessionId: sessionId || null
        });

        return res.json({
            success: true,
            message: 'Puzzle skipped. Streak reset to 0.'
        });
    } catch (err) {
        console.error('Error in skipQuestion:', err);
        return res.status(500).json({
            success: false,
            message: 'Failed to skip question.'
        });
    }
};

exports.getInteropStatus = (req, res) => {
    return res.json({
        success: true,
        interoperability: getInteropTelemetry()
    });
};
