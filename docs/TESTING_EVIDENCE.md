# Testing & Verification Evidence (CIS046-3)

## 1. Automated Test Suite (`node:test`)

Run locally with:
```bash
npm test
# or
cd backend && npm test
```

### Unit Tests (`backend/tests/unit.test.js`)
| Test Case | Module Verified | Purpose |
|---|---|---|
| `parseCookies` | `cookieUtils.js` | Verifies RFC-6265 cookie parsing & URL decoding |
| `getSessionCookieOptions` | `cookieUtils.js` | Enforces `httpOnly: true` and `sameSite: 'lax'` |
| `normalizeBananaPayload` | `bananaApiService.js` | Validates external PHP API JSON schema & rejects invalid payloads |
| `calculatePoints` | `gameController.js` | Verifies base points, capped streak bonus (+10), and hint penalties |
| `buildHintForLevel` | `gameController.js` | Verifies Parity (L1), Range (L2), and Algebra (L3) hints |
| `formatScoresToCsv` | `scoreController.js` | Verifies RFC-4180 CSV header and cell serialization |
| `gameEventBus` | `gameEventBus.js` | Verifies EventEmitter pub/sub delivery and ring-buffer history |

### Integration Tests (`backend/tests/integration.test.js`)
Executes the full Express middleware + routing + controller + `pg-mem` PostgreSQL pipeline:
1. `GET /api/health` and `GET /api/docs/openapi.json` return valid system & OpenAPI 3.0 metadata.
2. `POST /api/auth/register` hashes password with bcrypt, sets `HttpOnly; SameSite=Lax` cookie `banana_session`, and omits `password_hash`.
3. `GET /api/auth/me` and `GET /api/auth/session` authenticate purely via the `HttpOnly` cookie and report `authChannel: "httpOnly-cookie"`.
4. `PUT /api/auth/profile` updates virtual identity avatar, display title, and bio.
5. `GET /api/game/question`, `POST /api/game/hint`, and `POST /api/game/submit` test attempt decrementing, correct scoring, and automatic `FIRST_WIN` badge unlocking via `gameEventBus`.
6. `GET /api/scores/export?format=csv` returns downloadable CSV output.
7. `GET /api/events/recent` confirms all domain events (`user:registered`, `puzzle:fetched`, `game:hint_revealed`, `game:puzzle_won`, `achievement:badge_unlocked`) were emitted.
8. `POST /api/auth/logout` clears the `banana_session` cookie.

## 2. Production Frontend Build Verification

```bash
cd frontend && npm run build
```
Verifies Vite module bundling (`dist/`) with zero syntax or import errors.

## 3. Continuous Integration (`.github/workflows/ci.yml`)
Automated GitHub Actions workflow runs both `npm test` (backend) and `npm run build` (frontend) on every push and pull request targeting `main`.
