# 🍌 Banana Math Game — Enterprise Distributed Web Application

> **Module:** CIS046-3 Software For Enterprise (Assignment 1)  
> **Author:** Abhishek Khanal  
> **External API:** [Marc Conrad Banana API](https://marcconrad.com/uob/banana/doc.php)

A full-stack distributed puzzle game built with **React 18 (Vite)**, **Node.js / Express**, and **PostgreSQL** (`pg` + zero-config `pg-mem` fallback), explicitly architected around the four core enterprise themes: **Version Control**, **Event-Driven Programming**, **Interoperability**, and **Virtual Identity**.

---

## 🎯 Alignment with the Four Enterprise Themes

1. **Version Control & Component Organization:**
   - Modular MVC + Service + Event-Bus architecture (`routes/`, `controllers/`, `services/`, `events/`, `middleware/`, `utils/`).
   - Feature-branch Git workflow (`feat/*`, `test/*` merged into `main`), semantic version tags (`v1.0.0`, `v1.1.0`, `v1.2.0`), lockfile dependency pinning, `.gitignore` secret protection, and **GitHub Actions CI** (`.github/workflows/ci.yml`).
2. **Event-Driven Programming:**
   - **Backend `GameEventBus`** (`backend/src/events/gameEventBus.js`) extending Node.js `EventEmitter` to decouple gameplay from an audit ring buffer, an asynchronous **Achievement/Badge Engine**, and a **Server-Sent Events (SSE)** stream (`/api/events/stream`).
   - **Frontend Events:** React DOM handlers, global `keydown` shortcuts (`0–9`, `H`, `S`, `Z`, `Escape`) with cleanup, Web Audio API tone synthesizer, and live `EventSource` SSE feed.
3. **Interoperability:**
   - Dedicated adapter (`backend/src/services/bananaApiService.js`) integrating **Marc Conrad's external PHP Banana API** over **HTTPS / JSON** with timeout, retry, latency telemetry, schema normalization, and offline fallback.
   - **OpenAPI 3.0.3** contract (`/api/docs/openapi.json`) and **RFC-4180 CSV / JSON** score export (`/api/scores/export?format=csv`).
4. **Virtual Identity:**
   - Salted `bcryptjs` password hashing (10 rounds) and signed **JWT** credentials.
   - Dual-channel authentication supporting **`HttpOnly`, `SameSite=Lax` session cookies** (`banana_session`) and `Authorization: Bearer` headers, plus `/api/auth/logout`, `/api/auth/session` security inspector, password rotation, and customizable player identity profiles.

---

## 📂 Project Structure

```text
banana-game/
├── .github/workflows/ci.yml          # Automated backend tests & frontend Vite build CI
├── docs/
│   ├── ARCHITECTURE.md               # Distributed system diagrams & critical evaluation
│   ├── TESTING_EVIDENCE.md           # Unit & integration test documentation
│   ├── REFERENCES.md                 # External APIs, libraries & AI disclosure
│   └── VIDEO_PRESENTATION_GUIDE.md   # Rubric-aligned 10-minute presentation outline
├── backend/
│   ├── src/
│   │   ├── config/db.js              # PostgreSQL Pool + pg-mem zero-setup fallback
│   │   ├── controllers/              # authController, gameController, scoreController, eventController
│   │   ├── db/schema.sql             # Relational DDL (users, scores, active_games, user_badges)
│   │   ├── docs/openapi.js           # OpenAPI 3.0.3 JSON specification
│   │   ├── events/gameEventBus.js    # Node EventEmitter domain bus + SSE + badge engine
│   │   ├── middleware/auth.js        # HttpOnly cookie + Bearer JWT verification
│   │   ├── routes/                   # authRoutes, gameRoutes, scoreRoutes, eventRoutes
│   │   ├── services/bananaApiService.js # External PHP Banana API interoperability adapter
│   │   ├── utils/cookieUtils.js      # RFC-6265 cookie parser & secure cookie flags
│   │   └── server.js                 # Express app factory & entrypoint
│   └── tests/
│       ├── unit.test.js              # Pure unit tests (node:test)
│       └── integration.test.js       # Full HTTP lifecycle integration tests
├── frontend/
│   └── src/
│       ├── api/client.js             # Fetch client with credentials: 'include'
│       ├── components/Navbar.jsx     # Navigation & player HUD
│       ├── context/AuthContext.jsx   # Virtual identity provider
│       ├── pages/
│       │   ├── GamePage.jsx          # Puzzle gameplay, keyboard shortcuts & live SSE feed
│       │   ├── LeaderboardPage.jsx   # Top 3 podium & searchable rankings
│       │   ├── ProfilePage.jsx       # Virtual identity customization, cookie inspector & CSV export
│       │   ├── LoginPage.jsx         # Login & quick demo accounts (BananaKing / MathMonkey)
│       │   └── RegisterPage.jsx      # Account registration
│       └── utils/soundEffects.js     # Web Audio API synthesizer
└── package.json                      # Unified workspace scripts
```

---

## ⚡ Quick Start

### 1. Run Backend & Frontend Together
```bash
npm run dev
```
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5001`
- **Health Check:** `http://localhost:5001/api/health`
- **OpenAPI 3.0 Spec:** `http://localhost:5001/api/docs/openapi.json`

### 2. Run Automated Tests & Production Build
```bash
npm test
npm run build
```

### 3. Quick Demo Accounts
- `BananaKing` / `Password123!`
- `MathMonkey` / `Password123!`
