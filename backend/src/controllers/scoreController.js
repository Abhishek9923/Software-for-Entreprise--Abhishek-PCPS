/**
 * Score & Leaderboard Controller (with JSON & CSV Interoperable Data Export)
 *
 * Interoperability Theme (CIS046-3):
 * Provides RESTful JSON rankings and standards-compliant RFC-4180 CSV export
 * for cross-system consumption (e.g., spreadsheets, BI tools, external grading scripts).
 */

const { query } = require('../config/db');

/**
 * Formats an array of score history rows into an RFC-4180 compliant CSV string.
 * @param {Array<object>} rows
 * @param {string} username
 * @returns {string}
 */
function formatScoresToCsv(rows, username) {
    const headers = ['id', 'username', 'points_awarded', 'streak', 'hints_used', 'is_correct', 'question_url', 'created_at'];
    const escapeCell = (val) => {
        const str = val === null || val === undefined ? '' : String(val);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    };

    const lines = [headers.join(',')];
    for (const row of rows) {
        lines.push([
            row.id,
            username,
            row.points_awarded,
            row.streak,
            row.hints_used,
            row.is_correct,
            row.question_url,
            row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at
        ].map(escapeCell).join(','));
    }
    return lines.join('\n');
}

exports.formatScoresToCsv = formatScoresToCsv;

exports.getLeaderboard = async (req, res) => {
    try {
        const currentUserId = req.user ? req.user.id : null;

        const result = await query(
            `SELECT id, username, avatar_emoji, display_title, total_score, games_played, games_won, best_streak, created_at
             FROM users
             ORDER BY total_score DESC, games_won DESC, id ASC
             LIMIT 50`
        );

        const leaderboard = (result.rows || []).map((row, index) => {
            const played = parseInt(row.games_played, 10) || 0;
            const won = parseInt(row.games_won, 10) || 0;
            const winRate = played > 0 ? Math.round((won / played) * 100) : 0;

            return {
                rank: index + 1,
                id: row.id,
                username: row.username,
                avatarEmoji: row.avatar_emoji || '🍌',
                displayTitle: row.display_title || 'Banana Apprentice',
                totalScore: parseInt(row.total_score, 10) || 0,
                gamesPlayed: played,
                gamesWon: won,
                bestStreak: parseInt(row.best_streak, 10) || 0,
                winRate: `${winRate}%`,
                isCurrentUser: currentUserId === row.id
            };
        });

        return res.json({
            success: true,
            leaderboard,
            totalPlayers: leaderboard.length
        });
    } catch (err) {
        console.error('Error in getLeaderboard:', err);
        return res.status(500).json({
            success: false,
            message: 'Server error retrieving leaderboard.'
        });
    }
};

exports.getUserStats = async (req, res) => {
    try {
        const userId = req.user.id;

        const userRes = await query(
            `SELECT id, username, email, avatar_emoji, display_title, bio, total_score, games_played, games_won, current_streak, best_streak, created_at
             FROM users WHERE id = $1`,
            [userId]
        );

        if (!userRes.rows || userRes.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        const user = userRes.rows[0];

        const rankRes = await query(
            'SELECT COUNT(*) + 1 AS rank FROM users WHERE total_score > $1',
            [user.total_score]
        );
        const rank = parseInt(rankRes.rows[0].rank, 10);

        const historyRes = await query(
            `SELECT id, points_awarded, streak, hints_used, question_url, is_correct, created_at
             FROM scores
             WHERE user_id = $1
             ORDER BY created_at DESC
             LIMIT 15`,
            [userId]
        );

        const badgesRes = await query(
            `SELECT badge_code, badge_name, badge_icon, badge_description, awarded_at
             FROM user_badges
             WHERE user_id = $1
             ORDER BY awarded_at DESC`,
            [userId]
        );

        const played = parseInt(user.games_played, 10) || 0;
        const won = parseInt(user.games_won, 10) || 0;
        const winRate = played > 0 ? Math.round((won / played) * 100) : 0;

        return res.json({
            success: true,
            stats: {
                username: user.username,
                email: user.email,
                avatarEmoji: user.avatar_emoji || '🍌',
                displayTitle: user.display_title || 'Banana Apprentice',
                bio: user.bio || '',
                rank,
                totalScore: parseInt(user.total_score, 10) || 0,
                gamesPlayed: played,
                gamesWon: won,
                winRate: `${winRate}%`,
                currentStreak: parseInt(user.current_streak, 10) || 0,
                bestStreak: parseInt(user.best_streak, 10) || 0
            },
            badges: badgesRes.rows || [],
            history: historyRes.rows || []
        });
    } catch (err) {
        console.error('Error in getUserStats:', err);
        return res.status(500).json({
            success: false,
            message: 'Server error retrieving user stats.'
        });
    }
};

exports.exportUserScores = async (req, res) => {
    try {
        const userId = req.user.id;
        const format = (req.query.format || 'json').toString().toLowerCase();

        const historyRes = await query(
            `SELECT id, points_awarded, streak, hints_used, question_url, is_correct, created_at
             FROM scores
             WHERE user_id = $1
             ORDER BY created_at DESC`,
            [userId]
        );

        const rows = historyRes.rows || [];

        if (format === 'csv') {
            const csv = formatScoresToCsv(rows, req.user.username);
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="banana-scores-${req.user.username}.csv"`);
            return res.status(200).send(csv);
        }

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="banana-scores-${req.user.username}.json"`);
        return res.status(200).json({
            exportedAt: new Date().toISOString(),
            player: req.user.username,
            totalRecords: rows.length,
            records: rows
        });
    } catch (err) {
        console.error('Error in exportUserScores:', err);
        return res.status(500).json({
            success: false,
            message: 'Failed to export score history.'
        });
    }
};
