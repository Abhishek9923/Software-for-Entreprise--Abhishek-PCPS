/**
 * React Virtual Identity & Authentication Context Provider
 *
 * Virtual Identity Theme (CIS046-3):
 * Restores authenticated state via HttpOnly session cookies (verified by GET /api/auth/me)
 * and keeps React component trees synchronized on login, registration, profile updates, and logout.
 *
 * External Libraries Referenced:
 * - React Context API (https://react.dev/reference/react/createContext)
 */

import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(() => localStorage.getItem('banana_token'));
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function loadUser() {
            try {
                const res = await api.getMe();
                if (res.success && res.user) {
                    setUser(res.user);
                } else {
                    localStorage.removeItem('banana_token');
                    setToken(null);
                    setUser(null);
                }
            } catch {
                localStorage.removeItem('banana_token');
                setToken(null);
                setUser(null);
            } finally {
                setLoading(false);
            }
        }

        loadUser();
    }, []);

    const login = async (identifier, password) => {
        const res = await api.login({ identifier, password });
        if (res.success && res.user) {
            if (res.token) {
                localStorage.setItem('banana_token', res.token);
                setToken(res.token);
            }
            setUser(res.user);
            return res.user;
        }
        throw new Error(res.message || 'Login failed');
    };

    const register = async (username, email, password) => {
        const res = await api.register({ username, email, password });
        if (res.success && res.user) {
            if (res.token) {
                localStorage.setItem('banana_token', res.token);
                setToken(res.token);
            }
            setUser(res.user);
            return res.user;
        }
        throw new Error(res.message || 'Registration failed');
    };

    const logout = async () => {
        try {
            await api.logout();
        } catch {
            // Proceed with local cleanup even if backend is temporarily unreachable
        }
        localStorage.removeItem('banana_token');
        setToken(null);
        setUser(null);
    };

    const refreshUser = async () => {
        try {
            const res = await api.getMe();
            if (res.success && res.user) {
                setUser(res.user);
            }
        } catch (e) {
            console.warn('Failed to refresh user stats:', e);
        }
    };

    const updateUserStats = (partialUpdates) => {
        setUser((prev) => (prev ? { ...prev, ...partialUpdates } : null));
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                loading,
                isAuthenticated: Boolean(user),
                login,
                register,
                logout,
                refreshUser,
                updateUserStats
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
