/**
 * Top Navigation Bar & Live Player HUD
 *
 * External Libraries Referenced:
 * - Lucide React Icons (https://lucide.dev/)
 */

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Trophy, Gamepad2, Volume2, VolumeX, LogOut, User, Flame, Sparkles, ShieldCheck } from 'lucide-react';
import { isSoundEnabled, toggleSound, playClickSound } from '../utils/soundEffects';

export default function Navbar({ activeTab, setActiveTab }) {
    const { user, isAuthenticated, logout } = useAuth();
    const [soundOn, setSoundOn] = useState(isSoundEnabled());

    const handleSoundToggle = () => {
        const nextState = toggleSound();
        setSoundOn(nextState);
        if (nextState) playClickSound();
    };

    const handleNav = (tab) => {
        playClickSound();
        setActiveTab(tab);
    };

    return (
        <header className="navbar">
            <div className="nav-inner">
                <div className="brand-logo" onClick={() => handleNav('game')}>
                    <span className="brand-icon">🍌</span>
                    <div>
                        <span style={{ letterSpacing: '-0.02em' }}>BananaMath</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span className="brand-badge">CIS046-3 Enterprise</span>
                        </div>
                    </div>
                </div>

                <nav className="nav-links">
                    <button
                        className={`nav-btn ${activeTab === 'game' ? 'active' : ''}`}
                        onClick={() => handleNav('game')}
                    >
                        <Gamepad2 size={18} />
                        <span>Play Game</span>
                    </button>

                    <button
                        className={`nav-btn ${activeTab === 'leaderboard' ? 'active' : ''}`}
                        onClick={() => handleNav('leaderboard')}
                    >
                        <Trophy size={18} />
                        <span>Score Board</span>
                    </button>

                    {isAuthenticated && (
                        <button
                            className={`nav-btn ${activeTab === 'profile' ? 'active' : ''}`}
                            onClick={() => handleNav('profile')}
                        >
                            <ShieldCheck size={18} />
                            <span>Identity</span>
                        </button>
                    )}
                </nav>

                <div className="nav-user-panel">
                    <button
                        className="btn-icon"
                        onClick={handleSoundToggle}
                        title={soundOn ? 'Mute Sounds' : 'Unmute Sounds'}
                    >
                        {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
                    </button>

                    {isAuthenticated ? (
                        <>
                            <div
                                className="user-pill"
                                onClick={() => handleNav('profile')}
                                style={{ cursor: 'pointer' }}
                                title="Open Virtual Identity & Security Inspector"
                            >
                                <div className="user-avatar-badge">
                                    {user.avatar_emoji || user.username.charAt(0).toUpperCase()}
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
                                    <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>{user.username}</span>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem' }}>
                                        <span className="user-score-chip">
                                            <Sparkles size={12} />
                                            {user.total_score || 0} pts
                                        </span>
                                        {user.current_streak > 0 && (
                                            <span style={{ color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '2px', fontWeight: 700 }}>
                                                <Flame size={12} /> {user.current_streak}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <button
                                className="btn-icon"
                                onClick={async () => {
                                    playClickSound();
                                    await logout();
                                    setActiveTab('login');
                                }}
                                title="Sign Out"
                            >
                                <LogOut size={18} />
                            </button>
                        </>
                    ) : (
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                                className={`nav-btn ${activeTab === 'login' ? 'active' : ''}`}
                                onClick={() => handleNav('login')}
                            >
                                <User size={16} />
                                <span>Login</span>
                            </button>
                            <button
                                className="btn-primary"
                                style={{ padding: '8px 16px', fontSize: '0.9rem' }}
                                onClick={() => handleNav('register')}
                            >
                                Register
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}
