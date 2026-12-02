/**
 * Root React Application Shell
 *
 * Manages tab navigation between Play Game, Score Board, Virtual Identity, Login, and Register.
 */

import React, { useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import GamePage from './pages/GamePage';
import LeaderboardPage from './pages/LeaderboardPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';

function AppContent() {
    const [activeTab, setActiveTab] = useState('game');

    return (
        <div className="app-container">
            <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

            <main className="main-content">
                {activeTab === 'game' && <GamePage setActiveTab={setActiveTab} />}
                {activeTab === 'leaderboard' && <LeaderboardPage />}
                {activeTab === 'profile' && <ProfilePage setActiveTab={setActiveTab} />}
                {activeTab === 'login' && <LoginPage setActiveTab={setActiveTab} />}
                {activeTab === 'register' && <RegisterPage setActiveTab={setActiveTab} />}
            </main>

            <footer style={{
                textAlign: 'center',
                padding: '24px 20px',
                borderTop: '1px solid var(--border-color)',
                fontSize: '0.85rem',
                color: 'var(--text-muted)'
            }}>
                <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                    <span>🍌 <strong>Banana Math Game</strong> &bull; CIS046-3 Software For Enterprise (Abhishek Khanal)</span>
                    <span>React + Vite &bull; Express + EventEmitter + SSE &bull; PostgreSQL &bull; Marc Conrad PHP API</span>
                </div>
            </footer>
        </div>
    );
}

export default function App() {
    return (
        <AuthProvider>
            <AppContent />
        </AuthProvider>
    );
}
