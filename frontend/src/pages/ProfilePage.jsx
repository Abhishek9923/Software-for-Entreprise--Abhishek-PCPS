/**
 * Virtual Identity, Achievements & Interoperability Profile Page
 *
 * Supports demonstrating Themes 2, 3, and 4 live in the video presentation:
 * - Virtual Identity: Avatar/Title/Bio customization, Password Rotation, HttpOnly Cookie & JWT Session Inspector
 * - Event-Driven Achievements: Badges awarded asynchronously by the backend GameEventBus
 * - Interoperability: RFC-4180 CSV & JSON Score History Export + System Health telemetry
 *
 * External Libraries Referenced:
 * - React, Lucide React Icons (https://lucide.dev/)
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import {
    ShieldCheck,
    KeyRound,
    Award,
    Download,
    Save,
    Server,
    CheckCircle2,
    AlertCircle,
    Loader2,
    UserCog,
    Cookie
} from 'lucide-react';
import { playClickSound, playCorrectSound } from '../utils/soundEffects';

const AVATAR_OPTIONS = ['🍌', '🐒', '👑', '🧠', '🔬', '🏆', '🚀', '🦊', '🐼', '⚡'];

export default function ProfilePage({ setActiveTab }) {
    const { user, isAuthenticated, updateUserStats, refreshUser } = useAuth();

    const [stats, setStats] = useState(null);
    const [badges, setBadges] = useState([]);
    const [history, setHistory] = useState([]);
    const [sessionInfo, setSessionInfo] = useState(null);
    const [healthInfo, setHealthInfo] = useState(null);
    const [loading, setLoading] = useState(true);

    // Profile form
    const [avatarEmoji, setAvatarEmoji] = useState('🍌');
    const [displayTitle, setDisplayTitle] = useState('');
    const [bio, setBio] = useState('');
    const [savingProfile, setSavingProfile] = useState(false);
    const [profileFeedback, setProfileFeedback] = useState(null);

    // Password change form
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [savingPassword, setSavingPassword] = useState(false);
    const [passwordFeedback, setPasswordFeedback] = useState(null);

    useEffect(() => {
        if (!isAuthenticated) {
            setLoading(false);
            return;
        }

        async function loadIdentityData() {
            setLoading(true);
            try {
                const [statsRes, sessionRes, healthRes] = await Promise.all([
                    api.getUserStats(),
                    api.getSession(),
                    api.getHealth()
                ]);

                if (statsRes.success) {
                    setStats(statsRes.stats);
                    setBadges(statsRes.badges || []);
                    setHistory(statsRes.history || []);
                    setAvatarEmoji(statsRes.stats.avatarEmoji || '🍌');
                    setDisplayTitle(statsRes.stats.displayTitle || 'Banana Apprentice');
                    setBio(statsRes.stats.bio || '');
                }
                if (sessionRes.success) {
                    setSessionInfo(sessionRes.session);
                }
                if (healthRes.status === 'ok') {
                    setHealthInfo(healthRes);
                }
            } catch (err) {
                console.error('Failed to load identity data:', err);
            } finally {
                setLoading(false);
            }
        }

        loadIdentityData();
    }, [isAuthenticated]);

    if (!isAuthenticated) {
        return (
            <div className="auth-wrapper">
                <div className="auth-card" style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '3rem', marginBottom: '12px' }}>🪪</div>
                    <h2 className="auth-title">Virtual Identity Required</h2>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>
                        Sign in to inspect your HttpOnly Cookie + JWT session, badges, and score exports.
                    </p>
                    <button className="btn-primary" onClick={() => setActiveTab('login')}>
                        Sign In
                    </button>
                </div>
            </div>
        );
    }

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setSavingProfile(true);
        setProfileFeedback(null);
        playClickSound();

        try {
            const res = await api.updateProfile({
                avatar_emoji: avatarEmoji,
                display_title: displayTitle,
                bio
            });
            if (res.success) {
                playCorrectSound();
                updateUserStats({
                    avatar_emoji: res.user.avatar_emoji,
                    display_title: res.user.display_title,
                    bio: res.user.bio
                });
                setProfileFeedback({ type: 'success', text: res.message });
                refreshUser();
            }
        } catch (err) {
            setProfileFeedback({ type: 'error', text: err.message });
        } finally {
            setSavingProfile(false);
        }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        setSavingPassword(true);
        setPasswordFeedback(null);
        playClickSound();

        try {
            const res = await api.changePassword({ currentPassword, newPassword });
            if (res.success) {
                playCorrectSound();
                if (res.token) {
                    localStorage.setItem('banana_token', res.token);
                }
                setCurrentPassword('');
                setNewPassword('');
                setPasswordFeedback({ type: 'success', text: res.message });
                const refreshedSession = await api.getSession();
                if (refreshedSession.success) setSessionInfo(refreshedSession.session);
            }
        } catch (err) {
            setPasswordFeedback({ type: 'error', text: err.message });
        } finally {
            setSavingPassword(false);
        }
    };

    const handleDownloadExport = async (format) => {
        playClickSound();
        try {
            const headers = {};
            const token = localStorage.getItem('banana_token');
            if (token) headers.Authorization = `Bearer ${token}`;

            const res = await fetch(api.getExportUrl(format), {
                credentials: 'include',
                headers
            });
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `banana-scores-${user.username}.${format}`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
        } catch (err) {
            console.error('Export failed:', err);
        }
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '60px', gap: '12px' }}>
                <Loader2 className="animate-spin" size={28} color="var(--banana-yellow)" />
                <span>Loading Virtual Identity & Telemetry...</span>
            </div>
        );
    }

    return (
        <div className="leaderboard-container" style={{ maxWidth: '1000px', margin: '0 auto' }}>
            <div className="leaderboard-header">
                <h1 className="leaderboard-title">{avatarEmoji} {user.username}'s Virtual Identity</h1>
                <p style={{ color: 'var(--text-secondary)' }}>
                    Manage your digital persona, inspect HttpOnly Cookie &amp; JWT security, and export interoperable score data.
                </p>
            </div>

            {/* Summary KPIs */}
            {stats && (
                <div className="hud-bar">
                    <div className="hud-stat-box">
                        <div className="hud-stat-info">
                            <span className="hud-stat-label">Global Rank</span>
                            <span className="hud-stat-value">#{stats.rank}</span>
                        </div>
                    </div>
                    <div className="hud-stat-box">
                        <div className="hud-stat-info">
                            <span className="hud-stat-label">Total Score</span>
                            <span className="hud-stat-value" style={{ color: 'var(--banana-yellow)' }}>{stats.totalScore}</span>
                        </div>
                    </div>
                    <div className="hud-stat-box">
                        <div className="hud-stat-info">
                            <span className="hud-stat-label">Win Accuracy</span>
                            <span className="hud-stat-value" style={{ color: 'var(--accent-emerald)' }}>{stats.winRate}</span>
                        </div>
                    </div>
                    <div className="hud-stat-box">
                        <div className="hud-stat-info">
                            <span className="hud-stat-label">Badges Earned</span>
                            <span className="hud-stat-value">{badges.length}</span>
                        </div>
                    </div>
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
                {/* Identity Customization */}
                <div className="game-card">
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', fontSize: '1.2rem' }}>
                        <UserCog size={20} color="var(--banana-yellow)" /> Customize Identity
                    </h2>

                    {profileFeedback && (
                        <div className={`feedback-banner ${profileFeedback.type}`} style={{ marginBottom: '14px', padding: '10px 14px' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {profileFeedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                                {profileFeedback.text}
                            </span>
                        </div>
                    )}

                    <form onSubmit={handleSaveProfile}>
                        <div className="form-group">
                            <label className="form-label">Avatar Symbol</label>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                {AVATAR_OPTIONS.map((emoji) => (
                                    <button
                                        key={emoji}
                                        type="button"
                                        onClick={() => { playClickSound(); setAvatarEmoji(emoji); }}
                                        style={{
                                            fontSize: '1.35rem',
                                            padding: '6px 10px',
                                            borderRadius: '8px',
                                            border: avatarEmoji === emoji ? '2px solid var(--banana-yellow)' : '1px solid var(--border-color)',
                                            background: avatarEmoji === emoji ? 'rgba(245, 158, 11, 0.2)' : 'rgba(255,255,255,0.04)',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        {emoji}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Display Title</label>
                            <input
                                type="text"
                                className="form-input"
                                value={displayTitle}
                                onChange={(e) => setDisplayTitle(e.target.value)}
                                maxLength={60}
                            />
                        </div>

                        <div className="form-group">
                            <label className="form-label">Player Bio</label>
                            <input
                                type="text"
                                className="form-input"
                                value={bio}
                                onChange={(e) => setBio(e.target.value)}
                                placeholder="Short player tagline..."
                                maxLength={180}
                            />
                        </div>

                        <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={savingProfile}>
                            {savingProfile ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                            Save Identity Profile
                        </button>
                    </form>
                </div>

                {/* Security & Session Inspector */}
                <div className="game-card">
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', fontSize: '1.2rem' }}>
                        <ShieldCheck size={20} color="var(--accent-emerald)" /> Session &amp; Cookie Security
                    </h2>

                    {sessionInfo && (
                        <div style={{
                            background: 'rgba(0,0,0,0.28)',
                            border: '1px solid var(--border-color)',
                            borderRadius: 'var(--radius-md)',
                            padding: '14px',
                            fontSize: '0.86rem',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                            marginBottom: '18px'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: 'var(--text-muted)' }}>Auth Transport:</span>
                                <strong style={{ color: 'var(--banana-yellow)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <Cookie size={14} /> {sessionInfo.authChannel}
                                </strong>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: 'var(--text-muted)' }}>Cookie Flags:</span>
                                <span><code>HttpOnly</code> &bull; <code>SameSite={sessionInfo.cookieSecurity?.sameSite}</code></span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: 'var(--text-muted)' }}>Password Storage:</span>
                                <span>{sessionInfo.passwordHashing}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: 'var(--text-muted)' }}>JWT Expires:</span>
                                <span>{sessionInfo.expiresAt ? new Date(sessionInfo.expiresAt).toLocaleDateString() : '7d'}</span>
                            </div>
                        </div>
                    )}

                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '1rem', marginBottom: '10px' }}>
                        <KeyRound size={16} color="var(--banana-yellow)" /> Rotate Password
                    </h3>

                    {passwordFeedback && (
                        <div className={`feedback-banner ${passwordFeedback.type}`} style={{ marginBottom: '12px', padding: '8px 12px' }}>
                            <span>{passwordFeedback.text}</span>
                        </div>
                    )}

                    <form onSubmit={handleChangePassword}>
                        <div className="form-group">
                            <input
                                type="password"
                                className="form-input"
                                placeholder="Current password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                required
                            />
                        </div>
                        <div className="form-group">
                            <input
                                type="password"
                                className="form-input"
                                placeholder="New password (min 6 chars)"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                required
                            />
                        </div>
                        <button type="submit" className="btn-secondary" style={{ width: '100%' }} disabled={savingPassword}>
                            {savingPassword ? 'Updating...' : 'Update Password & Rotate Token'}
                        </button>
                    </form>
                </div>
            </div>

            {/* Event-Driven Badges */}
            <div className="game-card">
                <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', fontSize: '1.2rem' }}>
                    <Award size={20} color="var(--banana-yellow)" /> Event-Driven Achievements ({badges.length})
                </h2>
                {badges.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)' }}>Win puzzles or build a 3+ streak to trigger automatic badge events!</p>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '12px' }}>
                        {badges.map((b) => (
                            <div key={b.badge_code} style={{
                                padding: '12px',
                                borderRadius: 'var(--radius-md)',
                                background: 'rgba(245, 158, 11, 0.08)',
                                border: '1px solid rgba(245, 158, 11, 0.3)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px'
                            }}>
                                <span style={{ fontSize: '1.75rem' }}>{b.badge_icon}</span>
                                <div>
                                    <div style={{ fontWeight: 700 }}>{b.badge_name}</div>
                                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{b.badge_description}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Interoperability & Data Export */}
            <div className="game-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
                    <div>
                        <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.2rem' }}>
                            <Server size={20} color="var(--accent-indigo)" /> Interoperability &amp; Score Export
                        </h2>
                        {healthInfo && (
                            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                                Database: <strong>{healthInfo.databaseEngine}</strong> &bull; Upstream: <strong>{healthInfo.interoperability?.upstreamStack}</strong> ({healthInfo.interoperability?.protocol})
                            </p>
                        )}
                    </div>

                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <button className="btn-secondary" onClick={() => handleDownloadExport('csv')}>
                            <Download size={16} /> Export CSV
                        </button>
                        <button className="btn-secondary" onClick={() => handleDownloadExport('json')}>
                            <Download size={16} /> Export JSON
                        </button>
                    </div>
                </div>

                {history.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)' }}>No completed rounds recorded yet in this session.</p>
                ) : (
                    <div className="table-wrapper">
                        <table className="leaderboard-table">
                            <thead>
                                <tr>
                                    <th>Outcome</th>
                                    <th>Points</th>
                                    <th>Streak</th>
                                    <th>Hints</th>
                                    <th>Timestamp</th>
                                </tr>
                            </thead>
                            <tbody>
                                {history.map((item) => (
                                    <tr key={item.id}>
                                        <td>{item.is_correct ? '✅ Won' : '❌ Missed'}</td>
                                        <td style={{ color: 'var(--banana-yellow)', fontWeight: 700 }}>+{item.points_awarded}</td>
                                        <td>{item.streak}</td>
                                        <td>{item.hints_used}</td>
                                        <td style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                            {new Date(item.created_at).toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
