import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Trophy, Medal, Flame, Target, Search, RefreshCw, UserCheck, Sparkles, Loader2 } from 'lucide-react';
import { playClickSound } from '../utils/soundEffects';

export default function LeaderboardPage() {
    const { user } = useAuth();
    const [leaderboard, setLeaderboard] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [error, setError] = useState('');

    const fetchLeaderboard = async () => {
        setLoading(true);
        setError('');
        try {
            const data = await api.getLeaderboard();
            if (data.success && data.leaderboard) {
                setLeaderboard(data.leaderboard);
            }
        } catch (err) {
            console.error('Leaderboard error:', err);
            setError('Could not load leaderboard data.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLeaderboard();
    }, []);

    const filtered = leaderboard.filter((item) =>
        item.username.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const topThree = leaderboard.slice(0, 3);

    return (
        <div className="leaderboard-container">
            {/* Header */}
            <div className="leaderboard-header">
                <h1 className="leaderboard-title">🍌 Hall of Fame</h1>
                <p style={{ color: 'var(--text-secondary)' }}>
                    Top Banana Math masters ranked by total points, win accuracy, and winning streaks.
                </p>
            </div>

            {/* Podium for Top 3 */}
            {!loading && topThree.length >= 3 && searchTerm === '' && (
                <div className="podium-container">
                    {/* Rank 2 */}
                    <div className="podium-card second">
                        <div className="podium-rank-badge">🥈</div>
                        <span className="podium-username">{topThree[1].username}</span>
                        <span className="podium-score">{topThree[1].totalScore} pts</span>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {topThree[1].winRate} accuracy • 🔥 {topThree[1].bestStreak}
                        </div>
                    </div>

                    {/* Rank 1 */}
                    <div className="podium-card first">
                        <div className="podium-rank-badge">🥇</div>
                        <span className="podium-username" style={{ color: 'var(--banana-yellow)', fontSize: '1.2rem' }}>
                            {topThree[0].username}
                        </span>
                        <span className="podium-score" style={{ fontSize: '1.75rem' }}>
                            {topThree[0].totalScore} pts
                        </span>
                        <div style={{ fontSize: '0.85rem', color: 'var(--banana-yellow)', fontWeight: 600 }}>
                            {topThree[0].winRate} accuracy • 🔥 {topThree[0].bestStreak} streak
                        </div>
                    </div>

                    {/* Rank 3 */}
                    <div className="podium-card third">
                        <div className="podium-rank-badge">🥉</div>
                        <span className="podium-username">{topThree[2].username}</span>
                        <span className="podium-score">{topThree[2].totalScore} pts</span>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {topThree[2].winRate} accuracy • 🔥 {topThree[2].bestStreak}
                        </div>
                    </div>
                </div>
            )}

            {/* Table Controls (Search & Refresh) */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: 1, minWidth: '240px', maxWidth: '360px' }}>
                    <Search
                        size={18}
                        style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                    />
                    <input
                        type="text"
                        placeholder="Search players..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="form-input"
                        style={{ paddingLeft: '40px', width: '100%' }}
                    />
                </div>

                <button
                    className="btn-secondary"
                    onClick={() => {
                        playClickSound();
                        fetchLeaderboard();
                    }}
                    disabled={loading}
                >
                    <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                    Refresh Rankings
                </button>
            </div>

            {/* Rankings Table */}
            <div className="table-wrapper">
                {loading ? (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '60px' }}>
                        <Loader2 className="animate-spin" size={28} color="var(--banana-yellow)" />
                        <span>Loading scoreboard...</span>
                    </div>
                ) : filtered.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
                        No players matched your search.
                    </div>
                ) : (
                    <table className="leaderboard-table">
                        <thead>
                            <tr>
                                <th style={{ width: '80px' }}>Rank</th>
                                <th>Player</th>
                                <th>Total Score</th>
                                <th>Games Won</th>
                                <th>Win Rate</th>
                                <th>Best Streak</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((player) => {
                                const isSelf = user && (user.id === player.id || user.username === player.username);
                                return (
                                    <tr key={player.id} className={isSelf ? 'current-user-row' : ''}>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800 }}>
                                                {player.rank === 1 && '🥇'}
                                                {player.rank === 2 && '🥈'}
                                                {player.rank === 3 && '🥉'}
                                                {player.rank > 3 && `#${player.rank}`}
                                            </div>
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                <div className="user-avatar-badge" style={{ width: '32px', height: '32px', fontSize: '0.9rem' }}>
                                                    {player.avatarEmoji || player.username.charAt(0).toUpperCase()}
                                                </div>
                                                <div>
                                                    <span style={{ fontWeight: 700 }}>{player.username}</span>
                                                    {player.displayTitle && (
                                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                                            {player.displayTitle}
                                                        </div>
                                                    )}
                                                    {isSelf && (
                                                        <span
                                                            style={{
                                                                marginLeft: '8px',
                                                                fontSize: '0.7rem',
                                                                background: 'rgba(245, 158, 11, 0.25)',
                                                                color: 'var(--banana-yellow)',
                                                                padding: '2px 6px',
                                                                borderRadius: '4px',
                                                                fontWeight: 700
                                                            }}
                                                        >
                                                            YOU
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <span style={{ fontWeight: 800, color: 'var(--banana-yellow)', fontFamily: 'var(--font-display)', fontSize: '1.1rem' }}>
                                                {player.totalScore}
                                            </span>
                                        </td>
                                        <td>
                                            {player.gamesWon} / {player.gamesPlayed}
                                        </td>
                                        <td>
                                            <span style={{ color: 'var(--accent-emerald)', fontWeight: 600 }}>
                                                {player.winRate}
                                            </span>
                                        </td>
                                        <td>
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: '#f59e0b' }}>
                                                <Flame size={15} /> {player.bestStreak}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}
