import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LogIn, Eye, EyeOff, Loader2, KeyRound } from 'lucide-react';
import { playClickSound, playCorrectSound } from '../utils/soundEffects';

export default function LoginPage({ setActiveTab }) {
    const { login } = useAuth();
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!identifier || !password) {
            setError('Please provide your username/email and password.');
            return;
        }

        setError('');
        setLoading(true);
        playClickSound();

        try {
            await login(identifier, password);
            playCorrectSound();
            setActiveTab('game');
        } catch (err) {
            setError(err.message || 'Login failed. Please verify credentials.');
        } finally {
            setLoading(false);
        }
    };

    const handleQuickFill = (user, pass) => {
        playClickSound();
        setIdentifier(user);
        setPassword(pass);
        setError('');
    };

    return (
        <div className="auth-wrapper">
            <div className="auth-card">
                <div className="auth-header">
                    <div style={{ fontSize: '2.5rem', marginBottom: '8px' }}>🍌</div>
                    <h2 className="auth-title">Welcome Back</h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        Sign in to play puzzles, track streaks, and top the leaderboard!
                    </p>
                </div>

                {error && (
                    <div className="feedback-banner error" style={{ marginBottom: '16px', padding: '10px 14px' }}>
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">Username or Email</label>
                        <input
                            type="text"
                            className="form-input"
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                            placeholder="e.g. BananaKing or player@banana.io"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Password</label>
                        <div style={{ position: 'relative' }}>
                            <input
                                type={showPassword ? 'text' : 'password'}
                                className="form-input"
                                style={{ width: '100%', paddingRight: '40px' }}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter password"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                style={{
                                    position: 'absolute',
                                    right: '12px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    color: 'var(--text-muted)',
                                    cursor: 'pointer'
                                }}
                            >
                                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="btn-primary"
                        style={{ width: '100%', marginTop: '12px' }}
                        disabled={loading}
                    >
                        {loading ? (
                            <>
                                <Loader2 className="animate-spin" size={18} />
                                Signing In...
                            </>
                        ) : (
                            <>
                                <LogIn size={18} />
                                Sign In
                            </>
                        )}
                    </button>
                </form>

                {/* Quick Test Demo Account Shortcut */}
                <div style={{ marginTop: '20px', padding: '12px', background: 'rgba(255,255,255,0.03)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'var(--banana-yellow)', fontWeight: 700, marginBottom: '6px' }}>
                        <KeyRound size={14} /> Quick Demo Login for Testing:
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                            onClick={() => handleQuickFill('BananaKing', 'Password123!')}
                        >
                            BananaKing
                        </button>
                        <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                            onClick={() => handleQuickFill('MathMonkey', 'Password123!')}
                        >
                            MathMonkey
                        </button>
                    </div>
                </div>

                <div style={{ textAlign: 'center', marginTop: '24px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                    Don't have an account?{' '}
                    <button
                        type="button"
                        onClick={() => { playClickSound(); setActiveTab('register'); }}
                        style={{ background: 'none', border: 'none', color: 'var(--banana-yellow)', fontWeight: 700, cursor: 'pointer' }}
                    >
                        Create one now
                    </button>
                </div>
            </div>
        </div>
    );
}
