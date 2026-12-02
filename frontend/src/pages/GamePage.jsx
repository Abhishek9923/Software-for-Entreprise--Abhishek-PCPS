/**
 * Interactive Banana Math Gameplay Page
 *
 * Event-Driven Programming & Interoperability (CIS046-3):
 * - Consumes normalized puzzle data originating from Marc Conrad's PHP Banana API
 * - Handles DOM UI events (click, submit, change), global Keyboard events (`keydown` with cleanup),
 *   Web Audio synthesizer events, and real-time Server-Sent Events (`EventSource` from `/api/events/stream`)
 *
 * External Libraries Referenced:
 * - canvas-confetti (https://www.npmjs.com/package/canvas-confetti)
 * - lucide-react (https://lucide.dev/)
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import confetti from 'canvas-confetti';
import {
    Sparkles,
    Flame,
    Heart,
    Lightbulb,
    Send,
    RotateCcw,
    Maximize2,
    CheckCircle2,
    XCircle,
    HelpCircle,
    ArrowRight,
    Loader2,
    Activity,
    Globe
} from 'lucide-react';
import {
    playCorrectSound,
    playWrongSound,
    playClickSound,
    playHintSound,
    playStreakSound
} from '../utils/soundEffects';

export default function GamePage({ setActiveTab }) {
    const { user, isAuthenticated, updateUserStats } = useAuth();

    // Game state
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [sessionId, setSessionId] = useState('');
    const [questionUrl, setQuestionUrl] = useState('');
    const [puzzleSource, setPuzzleSource] = useState('marc-conrad-api');
    const [puzzleLatencyMs, setPuzzleLatencyMs] = useState(null);
    const [answerInput, setAnswerInput] = useState('');
    const [attemptsLeft, setAttemptsLeft] = useState(3);
    const [currentStreak, setCurrentStreak] = useState(0);

    // Hints
    const [hints, setHints] = useState([]);
    const [loadingHint, setLoadingHint] = useState(false);

    // Feedback & Zoom
    const [feedback, setFeedback] = useState(null);
    const [roundFinished, setRoundFinished] = useState(false);
    const [isZoomed, setIsZoomed] = useState(false);

    // Live SSE Domain Event Feed
    const [liveEvents, setLiveEvents] = useState([]);
    const [sseConnected, setSseConnected] = useState(false);

    const inputRef = useRef(null);

    const fetchNewPuzzle = useCallback(async () => {
        setLoading(true);
        setFeedback(null);
        setRoundFinished(false);
        setAnswerInput('');
        setHints([]);
        setAttemptsLeft(3);

        try {
            const data = await api.getQuestion();
            if (data.success) {
                setSessionId(data.sessionId);
                setQuestionUrl(data.questionUrl);
                setPuzzleSource(data.source || 'marc-conrad-api');
                setPuzzleLatencyMs(data.latencyMs ?? null);
                setAttemptsLeft(data.attemptsAllowed || 3);
                if (data.currentStreak !== undefined) {
                    setCurrentStreak(data.currentStreak);
                }
            }
        } catch (err) {
            console.error('Error fetching question:', err);
            setFeedback({
                type: 'error',
                message: err.message || 'Failed to load puzzle from API. Please retry.'
            });
        } finally {
            setLoading(false);
            if (inputRef.current) {
                inputRef.current.focus();
            }
        }
    }, []);

    useEffect(() => {
        if (isAuthenticated) {
            fetchNewPuzzle();
        }
    }, [isAuthenticated, fetchNewPuzzle]);

    // Subscribe to backend Server-Sent Events (SSE) stream
    useEffect(() => {
        if (!isAuthenticated) return;

        let active = true;
        api.getRecentEvents(6)
            .then((res) => {
                if (active && res.success && res.events) {
                    setLiveEvents(res.events);
                }
            })
            .catch(() => {});

        const eventSource = new EventSource(`${api.BASE_URL}/events/stream`, { withCredentials: true });

        eventSource.addEventListener('connected', () => {
            if (active) setSseConnected(true);
        });

        const handleDomainEvent = (e) => {
            try {
                const parsed = JSON.parse(e.data);
                if (active) {
                    setLiveEvents((prev) => [parsed, ...prev].slice(0, 6));
                }
            } catch {
                // ignore malformed SSE frame
            }
        };

        const trackedTypes = [
            'puzzle:fetched',
            'interop:api_fallback',
            'game:hint_revealed',
            'game:answer_submitted',
            'game:puzzle_won',
            'game:puzzle_lost',
            'game:puzzle_skipped',
            'achievement:badge_unlocked'
        ];
        trackedTypes.forEach((t) => eventSource.addEventListener(t, handleDomainEvent));

        eventSource.onerror = () => {
            if (active) setSseConnected(false);
        };

        return () => {
            active = false;
            trackedTypes.forEach((t) => eventSource.removeEventListener(t, handleDomainEvent));
            eventSource.close();
        };
    }, [isAuthenticated]);

    const handleSubmitAnswer = useCallback(async (e) => {
        if (e) e.preventDefault();
        if (answerInput === '' || submitting || roundFinished || !sessionId) return;

        setSubmitting(true);
        playClickSound();

        try {
            const res = await api.submitAnswer(sessionId, answerInput);

            if (res.isCorrect) {
                playCorrectSound();
                confetti({
                    particleCount: 80,
                    spread: 70,
                    origin: { y: 0.6 }
                });

                if (res.currentStreak && res.currentStreak >= 3) {
                    setTimeout(() => playStreakSound(), 300);
                }

                setRoundFinished(true);
                setFeedback({
                    type: 'success',
                    message: res.message || 'Correct answer! Great job!',
                    points: res.pointsAwarded
                });

                setCurrentStreak(res.currentStreak);
                updateUserStats({
                    total_score: res.totalScore,
                    current_streak: res.currentStreak,
                    best_streak: res.bestStreak
                });
            } else {
                playWrongSound();
                if (res.gameOver) {
                    setRoundFinished(true);
                    setFeedback({
                        type: 'error',
                        message: res.message || `Out of attempts! The answer was ${res.solution}.`,
                        solution: res.solution
                    });
                    setCurrentStreak(0);
                    updateUserStats({ current_streak: 0 });
                } else {
                    setAttemptsLeft(res.attemptsRemaining);
                    setFeedback({
                        type: 'error',
                        message: res.message || `Incorrect! ${res.attemptsRemaining} attempt(s) remaining.`
                    });
                }
            }
        } catch (err) {
            console.error('Submit error:', err);
            setFeedback({
                type: 'error',
                message: err.message || 'Submission error.'
            });
        } finally {
            setSubmitting(false);
        }
    }, [answerInput, submitting, roundFinished, sessionId, updateUserStats]);

    const handleRequestHint = useCallback(async () => {
        if (loadingHint || roundFinished || !sessionId) return;
        setLoadingHint(true);
        playClickSound();

        try {
            const data = await api.getHint(sessionId);
            if (data.success && data.hint) {
                playHintSound();
                setHints((prev) => [...prev, { text: data.hint, type: data.hintType, level: data.hintLevel }]);
            }
        } catch (err) {
            console.error('Hint error:', err);
        } finally {
            setLoadingHint(false);
        }
    }, [loadingHint, roundFinished, sessionId]);

    const handleSkip = useCallback(async () => {
        if (roundFinished) {
            fetchNewPuzzle();
            return;
        }
        playClickSound();
        try {
            await api.skipQuestion(sessionId);
            setCurrentStreak(0);
            updateUserStats({ current_streak: 0 });
            fetchNewPuzzle();
        } catch {
            fetchNewPuzzle();
        }
    }, [roundFinished, sessionId, updateUserStats, fetchNewPuzzle]);

    const handleKeypadPress = (digit) => {
        playClickSound();
        setAnswerInput(String(digit));
        if (inputRef.current) inputRef.current.focus();
    };

    // Global Keyboard Event Listener (Event-Driven UI Control with cleanup)
    useEffect(() => {
        if (!isAuthenticated) return;

        const handleKeyDown = (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
                if (e.key === 'Escape' && isZoomed) {
                    setIsZoomed(false);
                }
                return;
            }

            if (e.key === 'Escape' && isZoomed) {
                setIsZoomed(false);
            } else if (/^[0-9]$/.test(e.key) && !roundFinished) {
                playClickSound();
                setAnswerInput(e.key);
            } else if (e.key.toLowerCase() === 'h' && !roundFinished) {
                handleRequestHint();
            } else if (e.key.toLowerCase() === 's') {
                handleSkip();
            } else if (e.key.toLowerCase() === 'z') {
                setIsZoomed((prev) => !prev);
            } else if (e.key === 'Enter' && roundFinished) {
                fetchNewPuzzle();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isAuthenticated, isZoomed, roundFinished, handleRequestHint, handleSkip, fetchNewPuzzle]);

    if (!isAuthenticated) {
        return (
            <div className="auth-wrapper">
                <div className="auth-card" style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '3.5rem', marginBottom: '12px' }}>🍌</div>
                    <h2 className="auth-title">Welcome to Banana Math!</h2>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
                        Solve visual fruit equations, score points, maintain your streak, and climb the scoreboard!
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <button
                            className="btn-primary"
                            onClick={() => { playClickSound(); setActiveTab('login'); }}
                        >
                            Log In to Play
                        </button>
                        <button
                            className="btn-secondary"
                            onClick={() => { playClickSound(); setActiveTab('register'); }}
                        >
                            Create Free Account
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="game-layout">
            {/* Top HUD: Score, Streak, Lives */}
            <div className="hud-bar">
                <div className="hud-stat-box">
                    <div className="hud-stat-icon" style={{ background: 'rgba(245, 158, 11, 0.15)', color: 'var(--banana-yellow)' }}>
                        <Sparkles size={20} />
                    </div>
                    <div className="hud-stat-info">
                        <span className="hud-stat-label">Total Score</span>
                        <span className="hud-stat-value">{user?.total_score || 0}</span>
                    </div>
                </div>

                <div className="hud-stat-box">
                    <div className="hud-stat-icon" style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171' }}>
                        <Flame size={20} />
                    </div>
                    <div className="hud-stat-info">
                        <span className="hud-stat-label">Streak</span>
                        <span className="hud-stat-value">
                            {currentStreak} {currentStreak >= 3 ? '🔥' : ''}
                        </span>
                    </div>
                </div>

                <div className="hud-stat-box">
                    <div className="hud-stat-icon" style={{ background: 'rgba(244, 63, 94, 0.15)', color: '#fb7185' }}>
                        <Heart size={20} />
                    </div>
                    <div className="hud-stat-info">
                        <span className="hud-stat-label">Attempts</span>
                        <div style={{ display: 'flex', gap: '4px', marginTop: '2px' }}>
                            {[1, 2, 3].map((num) => (
                                <Heart
                                    key={num}
                                    size={16}
                                    fill={num <= attemptsLeft ? '#fb7185' : 'transparent'}
                                    color={num <= attemptsLeft ? '#fb7185' : 'var(--text-muted)'}
                                />
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Puzzle Card */}
            <div className="game-card">
                <div className="puzzle-frame">
                    <div className="puzzle-overlay-tag">
                        <Globe size={13} />
                        <span>
                            {puzzleSource === 'marc-conrad-api' ? 'Marc Conrad PHP API' : 'Local Fallback'}
                            {puzzleLatencyMs !== null ? ` • ${puzzleLatencyMs}ms` : ''}
                        </span>
                    </div>

                    {loading ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', padding: '40px' }}>
                            <Loader2 className="animate-spin" size={36} color="var(--banana-yellow)" />
                            <span style={{ color: '#000', fontWeight: 600 }}>Fetching puzzle from Banana API...</span>
                        </div>
                    ) : questionUrl ? (
                        <img
                            src={questionUrl}
                            alt="Banana Math Puzzle Question"
                            className="puzzle-img"
                            style={{ cursor: 'zoom-in' }}
                            onClick={() => setIsZoomed(true)}
                        />
                    ) : (
                        <div style={{ color: '#000', textAlign: 'center', padding: '30px' }}>
                            <HelpCircle size={32} />
                            <p>Unable to load image.</p>
                        </div>
                    )}
                </div>

                <div className="puzzle-actions">
                    <button
                        className="btn-secondary"
                        style={{ padding: '8px 14px', fontSize: '0.85rem' }}
                        onClick={() => setIsZoomed(true)}
                    >
                        <Maximize2 size={15} /> Zoom (Z)
                    </button>

                    <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                            className="btn-secondary"
                            style={{ padding: '8px 14px', fontSize: '0.85rem', borderColor: 'rgba(245, 158, 11, 0.4)' }}
                            onClick={handleRequestHint}
                            disabled={loadingHint || roundFinished}
                        >
                            <Lightbulb size={15} color="var(--banana-yellow)" />
                            {loadingHint ? 'Getting Hint...' : `Hint (H) (${hints.length}/3)`}
                        </button>

                        <button
                            className="btn-secondary"
                            style={{ padding: '8px 14px', fontSize: '0.85rem' }}
                            onClick={handleSkip}
                            title="Skip this question (Shortcut: S)"
                        >
                            <RotateCcw size={15} /> Skip (S)
                        </button>
                    </div>
                </div>

                {hints.length > 0 && (
                    <div className="hint-container" style={{ marginTop: '16px' }}>
                        <div className="hint-header">
                            <span className="hint-chip">
                                <Lightbulb size={16} /> Revealed Hints ({hints.length})
                            </span>
                        </div>
                        {hints.map((h, i) => (
                            <div key={i} className="hint-item">
                                <strong style={{ color: 'var(--banana-yellow)' }}>{h.type}: </strong>
                                {h.text}
                            </div>
                        ))}
                    </div>
                )}

                {feedback && (
                    <div style={{ marginTop: '16px' }} className={`feedback-banner ${feedback.type}`}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            {feedback.type === 'success' ? (
                                <CheckCircle2 size={24} />
                            ) : (
                                <XCircle size={24} />
                            )}
                            <div>
                                <strong style={{ display: 'block', fontSize: '1.05rem' }}>
                                    {feedback.type === 'success' ? 'Brilliant!' : 'Try Again!'}
                                </strong>
                                <span style={{ fontSize: '0.9rem' }}>{feedback.message}</span>
                            </div>
                        </div>

                        {roundFinished && (
                            <button
                                className="btn-primary"
                                style={{ padding: '8px 16px', fontSize: '0.9rem' }}
                                onClick={() => {
                                    playClickSound();
                                    fetchNewPuzzle();
                                }}
                            >
                                Next Puzzle <ArrowRight size={16} />
                            </button>
                        )}
                    </div>
                )}

                {!roundFinished && (
                    <form onSubmit={handleSubmitAnswer} className="answer-panel" style={{ marginTop: '20px' }}>
                        <label className="form-label" style={{ textAlign: 'center', fontSize: '1rem', color: 'var(--banana-yellow)' }}>
                            Enter the final solution for <strong>?</strong> (0–9 keypad or keyboard)
                        </label>

                        <div className="keypad-grid">
                            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
                                <button
                                    type="button"
                                    key={digit}
                                    className="keypad-btn"
                                    style={{
                                        background: answerInput === String(digit) ? 'var(--banana-yellow)' : undefined,
                                        color: answerInput === String(digit) ? '#000' : undefined
                                    }}
                                    onClick={() => handleKeypadPress(digit)}
                                >
                                    {digit}
                                </button>
                            ))}
                        </div>

                        <div className="answer-input-row">
                            <input
                                ref={inputRef}
                                type="number"
                                min="0"
                                max="99"
                                value={answerInput}
                                onChange={(e) => setAnswerInput(e.target.value)}
                                placeholder="?"
                                className="answer-input"
                                disabled={submitting || roundFinished}
                            />

                            <button
                                type="submit"
                                className="btn-primary"
                                style={{ minWidth: '180px' }}
                                disabled={answerInput === '' || submitting || roundFinished}
                            >
                                {submitting ? (
                                    <>
                                        <Loader2 className="animate-spin" size={18} />
                                        Checking...
                                    </>
                                ) : (
                                    <>
                                        <Send size={18} />
                                        Submit Answer
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </div>

            {/* Live SSE Domain Event Feed */}
            <div className="game-card" style={{ padding: '16px 20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '0.92rem' }}>
                        <Activity size={16} color="var(--banana-yellow)" />
                        Live Backend Event Bus (SSE Stream)
                    </span>
                    <span style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: sseConnected ? 'var(--accent-emerald)' : 'var(--text-muted)'
                    }}>
                        {sseConnected ? '● Connected' : '○ Reconnecting...'}
                    </span>
                </div>
                {liveEvents.length === 0 ? (
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Waiting for domain events...</p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {liveEvents.map((evt) => (
                            <div key={evt.id} style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: '0.8rem',
                                padding: '6px 10px',
                                background: 'rgba(255,255,255,0.03)',
                                borderRadius: '6px',
                                border: '1px solid var(--border-color)'
                            }}>
                                <span>
                                    <code style={{ color: 'var(--banana-yellow)', fontWeight: 700 }}>{evt.type}</code>
                                    {' '}
                                    <span style={{ color: 'var(--text-secondary)' }}>
                                        {evt.payload?.username ? `(${evt.payload.username})` : ''}
                                        {evt.payload?.badgeName ? ` — Unlocked ${evt.payload.badgeIcon} ${evt.payload.badgeName}` : ''}
                                        {evt.payload?.pointsAwarded ? ` — +${evt.payload.pointsAwarded} pts` : ''}
                                    </span>
                                </span>
                                <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                                    {new Date(evt.timestamp).toLocaleTimeString()}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {isZoomed && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(0, 0, 0, 0.85)',
                        backdropFilter: 'blur(8px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 100,
                        padding: '20px'
                    }}
                    onClick={() => setIsZoomed(false)}
                >
                    <div style={{ position: 'relative', maxWidth: '900px', width: '100%', textAlign: 'center' }}>
                        <img
                            src={questionUrl}
                            alt="Zoomed Banana Puzzle"
                            style={{
                                maxWidth: '100%',
                                maxHeight: '85vh',
                                borderRadius: '12px',
                                boxShadow: '0 20px 50px rgba(0,0,0,0.8)'
                            }}
                        />
                        <p style={{ marginTop: '12px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                            Click anywhere or press Escape to close zoom
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
