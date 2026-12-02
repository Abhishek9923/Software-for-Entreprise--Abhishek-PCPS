# Video Presentation Checklist & Rubric Mapping (Max 10 Minutes)

> **Important Reminder from the Assignment Brief:**
> - Speak authentically in **your own voice** (do not read an AI-generated script verbatim or use AI voice).
> - Start with a **short demonstration of the working system**, then spend the bulk of the video critically discussing the **four themes within the context of your code**.
> - Keep the total video under **10 minutes** (aim for **8:30–9:30**).
> - Present your work to your tutor in or before **Week 8** to avoid the 58-mark cap!

---

## Suggested Time Allocation (9 Minutes Total)

### 1. Working System Demo (0:00 – 1:45)
- Open the running app (`http://localhost:5173`), log in or register (show `Set-Cookie: banana_session; HttpOnly` in Browser DevTools Network/Application tab).
- Play a puzzle on **Play Game**:
  - Point out the **Marc Conrad PHP API** badge + latency (`ms`).
  - Use **Zoom (Z)**, **Hint (H)**, and keyboard/keypad **0–9** + **Enter** to solve.
  - Point out the confetti, Web Audio sound, and **Live Backend Event Bus (SSE Stream)** updating in real time!
- Switch to **Identity** tab (`ProfilePage.jsx`) to show earned badges, `HttpOnly` cookie session inspector, and **Export CSV**.
- Briefly show **Score Board** (`LeaderboardPage.jsx`).

### 2. Theme 1: Version Control & Code Organization (1:45 – 3:45) — *70%+ Rubric Target*
Show your VS Code folder tree, `git log --graph --oneline`, and `.github/workflows/ci.yml`:
- **Component Structure**: Explain why backend is split into `routes/` -> `controllers/` -> `services/` -> `events/` -> `config/db.js`, and frontend into `api/`, `context/`, `pages/`, `components/`, `utils/`.
- **Critical Evaluation & Alternatives**: Contrast modular separation against putting everything in `server.js` (harder to test, merge conflicts).
- **Branching, Tagging & CI**: Show feature branches merged with `--no-ff`, semantic tags (`v1.0.0`, `v1.1.0`, `v1.2.0`), `.gitignore` (keeping `.env` secrets out of Git), `package-lock.json` dependency pinning, and GitHub Actions CI running `npm test` + `vite build`.

### 3. Theme 2: Event-Driven Programming (3:45 – 5:45) — *70%+ Rubric Target*
Open `backend/src/events/gameEventBus.js`, `backend/src/controllers/eventController.js`, and `frontend/src/pages/GamePage.jsx`:
- **Event Generation & Handling**:
  - Frontend: DOM click/submit events, global `window.addEventListener('keydown', ...)` with `removeEventListener` cleanup, Web Audio tone events, and `EventSource` SSE client.
  - Backend: `GameEventBus` extending Node `EventEmitter` publishing domain events (`puzzle:fetched`, `game:puzzle_won`, `achievement:badge_unlocked`) to 3 decoupled subscribers (audit buffer, badge engine, SSE broadcaster).
- **Justification & Alternatives**: Justify using `EventEmitter` (loose coupling between gameplay and badges/SSE) and SSE (`text/event-stream` vs WebSockets or polling for unidirectional live updates).

### 4. Theme 3: Interoperability (5:45 – 7:45) — *70%+ Rubric Target*
Open `backend/src/services/bananaApiService.js`, `backend/src/docs/openapi.js`, and `backend/src/controllers/scoreController.js`:
- **Cross-Architecture Integration**: Show how Node.js/Express communicates over **HTTPS/JSON** with **Marc Conrad's PHP Banana API**, over **HTTP/JSON** with the **React SPA**, and over **SQL** with **PostgreSQL / `pg-mem`**.
- **Critical Justification**: Explain why `bananaApiService.js` wraps the third-party PHP API on the server (hides `solution` from browser DevTools, validates payload schema, handles timeouts/retries, provides `local-fallback` resilience) instead of calling it directly from React. Mention `GET /api/docs/openapi.json` and RFC-4180 CSV export (`GET /api/scores/export?format=csv`).

### 5. Theme 4: Virtual Identity & Security (7:45 – 9:15) — *70%+ Rubric Target*
Open `backend/src/controllers/authController.js`, `backend/src/utils/cookieUtils.js`, and `backend/src/middleware/auth.js`:
- **Passwords & Cookies**: Show `bcrypt.genSalt(10)` + `bcrypt.hash` (never storing plaintext) and `res.cookie('banana_session', token, { httpOnly: true, sameSite: 'lax', ... })` + `clearCookie` on logout.
- **Critical Security Discussion & Alternatives**:
  - Explain how `HttpOnly` blocks XSS from reading `document.cookie`, and `SameSite=Lax` mitigates CSRF (contrasted with `localStorage`-only storage).
  - Contrast stateless **JWT** vs stateful server/Redis sessions, and mention **OAuth 2.0 / OpenID Connect** as an enterprise SSO alternative.
