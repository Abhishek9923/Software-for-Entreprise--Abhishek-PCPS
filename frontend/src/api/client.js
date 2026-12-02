/**
 * Frontend REST API Client (Interoperability Layer)
 *
 * Interoperability & Virtual Identity (CIS046-3):
 * Communicates with the Node.js/Express REST API over HTTP/JSON using `fetch`.
 * Sends `credentials: 'include'` so the browser automatically attaches the
 * `HttpOnly` `banana_session` cookie on same-origin (`/api`) and CORS requests.
 *
 * External APIs Referenced:
 * - Browser Fetch API (https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API)
 */

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

function getHeaders() {
    const token = localStorage.getItem('banana_token');
    const headers = {
        'Content-Type': 'application/json'
    };
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }
    return headers;
}

async function request(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    const config = {
        credentials: 'include',
        ...options,
        headers: {
            ...getHeaders(),
            ...(options.headers || {})
        }
    };

    try {
        let res;
        try {
            res = await fetch(url, config);
        } catch (fetchErr) {
            if (!url.startsWith('http')) {
                res = await fetch(`http://localhost:5001/api${endpoint}`, config);
            } else {
                throw fetchErr;
            }
        }

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            const error = new Error(data.message || `Request failed with status ${res.status}`);
            error.status = res.status;
            error.data = data;
            throw error;
        }

        return data;
    } catch (err) {
        if (err.name === 'TypeError' && err.message.includes('fetch')) {
            throw new Error('Cannot reach the backend server (http://localhost:5001). Please make sure the backend is running!');
        }
        throw err;
    }
}

export const api = {
    BASE_URL,

    // Virtual Identity & Auth
    register: (userData) => request('/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData)
    }),

    login: (credentials) => request('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials)
    }),

    logout: () => request('/auth/logout', {
        method: 'POST'
    }),

    getMe: () => request('/auth/me'),

    getSession: () => request('/auth/session'),

    updateProfile: (profileData) => request('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(profileData)
    }),

    changePassword: (passwordData) => request('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(passwordData)
    }),

    // Game & External Banana API Interoperability
    getQuestion: () => request('/game/question'),

    getHint: (sessionId) => request('/game/hint', {
        method: 'POST',
        body: JSON.stringify({ sessionId })
    }),

    submitAnswer: (sessionId, answer) => request('/game/submit', {
        method: 'POST',
        body: JSON.stringify({ sessionId, answer })
    }),

    skipQuestion: (sessionId) => request('/game/skip', {
        method: 'POST',
        body: JSON.stringify({ sessionId })
    }),

    getInteropStatus: () => request('/game/interop-status'),

    // Scores, Leaderboard & Interoperable Exports
    getLeaderboard: () => request('/scores/leaderboard'),

    getUserStats: () => request('/scores/stats'),

    getExportUrl: (format = 'csv') => `${BASE_URL}/scores/export?format=${encodeURIComponent(format)}`,

    // Event-Driven Telemetry
    getRecentEvents: (limit = 12) => request(`/events/recent?limit=${limit}`),

    getHealth: () => request('/health')
};
