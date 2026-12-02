# Software References, External APIs & Attributions (CIS046-3)

In accordance with the CIS046-3 assignment brief guidelines on acknowledging external sources, third-party libraries, and generative AI assistance:

## 1. External Web Services
- **Marc Conrad Banana API** — Visual math equation puzzle generator and `.png` puzzle endpoint (`https://marcconrad.com/uob/banana/api.php?out=json`), documentation at `https://marcconrad.com/uob/banana/doc.php`, and reference examples (`https://github.com/marcconrad/comparativeintegratedsystems`).

## 2. Third-Party Open-Source Libraries
### Backend (`backend/package.json`)
- **Express.js** (`express`) — Web application framework and middleware pipeline (`https://expressjs.com/`).
- **Axios** (`axios`) — Promise-based HTTP client used in `bananaApiService.js` (`https://axios-http.com/`).
- **bcryptjs** (`bcryptjs`) — Salted password hashing (`https://github.com/dcodeIO/bcrypt.js`).
- **jsonwebtoken** (`jsonwebtoken`) — RFC-7519 JWT signing and verification (`https://github.com/auth0/node-jsonwebtoken`).
- **node-postgres** (`pg`) — PostgreSQL client and connection pool (`https://node-postgres.com/`).
- **pg-mem** (`pg-mem`) — In-memory PostgreSQL emulator for zero-setup execution and automated testing (`https://github.com/oguimbal/pg-mem`).
- **cors**, **dotenv**, **morgan** — Cross-Origin Resource Sharing, environment variable loading, and HTTP request logging.

### Frontend (`frontend/package.json`)
- **React 18** (`react`, `react-dom`) — Component-based UI library (`https://react.dev/`).
- **Vite** (`vite`) — Development server, proxy, and production bundler (`https://vite.dev/`).
- **Lucide React** (`lucide-react`) — SVG icon components (`https://lucide.dev/`).
- **Canvas Confetti** (`canvas-confetti`) — Particle celebration animation on winning rounds (`https://www.npmjs.com/package/canvas-confetti`).

## 3. Standards & Documentation Consulted
- **MDN Web Docs — Using HTTP Cookies** (`HttpOnly`, `SameSite=Lax`): `https://developer.mozilla.org/en-US/docs/Web/HTTP/Cookies`
- **MDN Web Docs — Server-Sent Events (`EventSource`)**: `https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events`
- **MDN Web Docs — Web Audio API (`AudioContext`, `OscillatorNode`)**: `https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API`
- **Node.js `events` (`EventEmitter`) & `node:test` Documentation**: `https://nodejs.org/api/events.html`
- **OpenAPI Specification v3.0.3**: `https://spec.openapis.org/oas/v3.0.3`
- **RFC 4180 — Common Format and MIME Type for Comma-Separated Values (CSV) Files**

## 4. Generative AI Assistance Disclosure
- Generative AI assistance was used during software development to scaffold boilerplate components, refine CSS styling, structure the `GameEventBus` / `bananaApiService` / `cookieUtils` modules, write `node:test` test cases, and generate documentation drafts. All code was reviewed, integrated, and verified via automated tests and builds by **Abhishek Khanal**.
- In accordance with the assignment brief (*"You are allowed to use generative AI for the code of this assignment, but not for the video"*), the presentation video is delivered authentically in the author's own voice.
