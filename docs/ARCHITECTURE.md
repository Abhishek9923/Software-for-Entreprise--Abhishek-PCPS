# System Architecture & Critical Design Evaluation (CIS046-3)

This document details the distributed architecture of the **Banana Math Game** and critically evaluates the design choices across the four assessment themes.

---

## 1. Distributed System Architecture

```mermaid
flowchart LR
    Browser["React 18 SPA (Vite)\nDOM + Keyboard + Web Audio + EventSource"]
    Express["Node.js / Express REST API\nControllers, Auth Middleware, EventBus"]
    BananaAPI["Marc Conrad Banana API\n(External PHP Web Service)\nmarcconrad.com/uob/banana/api.php"]
    DB[("PostgreSQL / pg-mem\nusers, scores, active_games, user_badges")]

    Browser -- "HTTPS/HTTP JSON + HttpOnly Cookie\n(/api/*)" --> Express
    Express -- "Server-Sent Events (SSE)\n(/api/events/stream)" --> Browser
    Express -- "HTTPS GET JSON\n(Timeout + Retry + DTO Validation)" --> BananaAPI
    Express -- "TCP SQL via pg Pool\n(or in-memory pg-mem fallback)" --> DB
```

---

## 2. Theme 1: Version Control & Component Organization

### Code Organization Strategy
- **Backend (`backend/src/`)**: Layered MVC + Service + Event architecture:
  - `config/db.js`: Database connection pooling and dual-engine fallback (`pg` vs `pg-mem`).
  - `utils/cookieUtils.js`: Pure RFC-6265 cookie parsing and `HttpOnly` cookie flag configuration.
  - `middleware/auth.js`: Credential extraction (Cookie or Bearer) and JWT verification.
  - `services/bananaApiService.js`: External web service adapter isolated from game controllers.
  - `events/gameEventBus.js`: Central `EventEmitter` domain bus, badge engine, and SSE broadcaster.
  - `controllers/` & `routes/`: Request/response orchestration cleanly separated from business/domain helpers.
- **Frontend (`frontend/src/`)**: Feature-oriented React structure:
  - `api/client.js`: Centralized `fetch` transport with `credentials: 'include'`.
  - `context/AuthContext.jsx`: Shared virtual identity state provider.
  - `pages/`: Screen-level components (`GamePage`, `LeaderboardPage`, `ProfilePage`, `LoginPage`, `RegisterPage`).
  - `utils/soundEffects.js`: Zero-asset Web Audio API synthesizer.

### Alternatives Considered
- **Monolithic `server.js` vs Layered Modules**: A single-file Express server is faster to prototype but creates merge conflicts and couples database queries to HTTP routing. Separating `services/`, `events/`, and `controllers/` enables independent unit testing (`backend/tests/unit.test.js`).
- **Git Branching & CI**: Feature branches (`feat/*`, `test/*`) merged via `--no-ff` preserve logical development milestones, semantic version tags (`v1.0.0`, `v1.1.0`, `v1.2.0`) mark stable releases, and `.github/workflows/ci.yml` enforces automated tests and Vite production builds before merging into `main`.

---

## 3. Theme 2: Event-Driven Programming

### Mechanisms Implemented
1. **Backend Domain Event Bus (`backend/src/events/gameEventBus.js`)**:
   - Extends Node.js `EventEmitter` (Observer / Publish-Subscribe pattern).
   - Controllers publish immutable domain events (`user:registered`, `puzzle:fetched`, `game:hint_revealed`, `game:puzzle_won`, `achievement:badge_unlocked`) without knowing which downstream handlers consume them.
   - Three decoupled subscribers react asynchronously:
     - **Ring-buffer Audit Logger** (`GET /api/events/recent`)
     - **Achievement Engine** (evaluates and awards `user_badges` rows idempotently)
     - **SSE Broadcaster** (`GET /api/events/stream`)
2. **Real-Time Server-Sent Events (`EventSource`)**:
   - `GamePage.jsx` opens an `EventSource` connection to `/api/events/stream` and cleans up listeners in the `useEffect` return hook.
3. **Client-Side UI, Keyboard & Audio Events**:
   - React synthetic DOM events (`onClick`, `onSubmit`, `onChange`), global `window.addEventListener('keydown', ...)` shortcuts (`0–9`, `H`, `S`, `Z`, `Escape`), and Web Audio oscillator scheduling.

### Justification & Alternatives
- **EventEmitter vs Tight Coupling**: Putting badge evaluation and SSE formatting directly inside `gameController.submitAnswer` would violate the Single Responsibility Principle. Using `EventEmitter` keeps gameplay latency low and allows adding new subscribers (e.g. email alerts) without modifying `gameController.js`.
- **SSE vs WebSockets vs Polling**: Because live telemetry is unidirectional (server -> browser), SSE over standard HTTP (`text/event-stream`) avoids WebSocket upgrade complexity and works natively through proxies with automatic reconnection, whereas short-polling wastes bandwidth.

---

## 4. Theme 3: Interoperability

### Cross-Architecture Integration
- **External PHP Service <-> Node.js**: Marc Conrad's Banana API (`https://marcconrad.com/uob/banana/api.php?out=json`) runs on a remote PHP server and returns JSON (`{ question, solution }`) plus `.png` image URLs. `bananaApiService.js` adapts this external contract via HTTPS GET, validates types (`normalizeBananaPayload`), measures latency, retries once on transient error, and falls back deterministically if offline.
- **Node.js <-> React SPA**: RESTful JSON API documented with an **OpenAPI 3.0.3** specification (`GET /api/docs/openapi.json`).
- **Node.js <-> PostgreSQL / `pg-mem`**: Standard parameterized SQL queries (`$1, $2`) ensure portability across PostgreSQL servers and the in-memory emulator.
- **Data Portability**: `GET /api/scores/export?format=csv|json` exports player history in RFC-4180 CSV (compatible with Excel/Python/R) or structured JSON.

### Justification & Alternatives
- **Backend Proxy/Adapter vs Direct Browser Call**: Calling `marcconrad.com` directly from React would expose `solution` in browser DevTools (enabling cheating) and risk CORS failures. Routing through `bananaApiService.js` hides `solution` in `active_games`, enforces fair play, and centralizes resilience.
- **JSON/REST + OpenAPI vs GraphQL/gRPC**: REST/JSON is universally supported across PHP, Node.js, and browsers with minimal overhead; OpenAPI 3.0 adds formal contract discoverability.

---

## 5. Theme 4: Virtual Identity & Security

### Mechanisms Implemented
1. **Password Security (`authController.js`)**:
   - Plaintext passwords are never stored. Passwords are salted and hashed with `bcryptjs` (10 rounds) before persistence.
2. **Dual-Channel JWT & HttpOnly Cookie Transport (`cookieUtils.js`, `middleware/auth.js`)**:
   - Upon login/registration, the server signs an HS256 JWT (`sub`/`id`, `username`, `email`, `role`, 7-day `exp`) and sets it in an `HttpOnly`, `SameSite=Lax` cookie (`banana_session`), while also supporting `Authorization: Bearer <token>` for API/CLI interoperability.
   - `POST /api/auth/logout` clears the cookie (`res.clearCookie`).
   - `ProfilePage.jsx` + `GET /api/auth/session` let users inspect their active transport channel, cookie flags, and rotate passwords.

### Justification & Alternatives
- **HttpOnly Cookies vs `localStorage` Only**: Tokens stored only in `localStorage` can be exfiltrated by any XSS payload. `HttpOnly` cookies prevent `document.cookie` JavaScript access, while `SameSite=Lax` mitigates CSRF on cross-origin state-changing requests.
- **Stateless JWT vs Server-Side Redis Sessions**: JWT avoids external Redis session-store dependencies in a lightweight distributed setup, at the trade-off of waiting until token expiry for revocation (mitigated by cookie clearing on logout and short-lived rotation on password change).
- **Alternative (Enterprise Federation)**: For larger deployments, delegating identity to **OAuth 2.0 / OpenID Connect (OIDC)** (e.g., Auth0, University SSO) eliminates local password management entirely.
