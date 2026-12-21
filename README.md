# ShipCheck

Dockerfile ship-readiness checker built with the MERN stack (MongoDB, Express, React + Vite, Node.js).

Paste a Dockerfile to get an instant 0–100 readiness score, severity-grouped security and best-practice findings with one-click copyable fixes, scan history charts, and a stateless CI gate API.

## Features

- **10 linting rules (R1–R10):** Checks for root users, hardcoded secrets, `curl | sh` pipes, unpinned/`:latest` base images, missing `HEALTHCHECK`, exposed SSH port `22`, `ADD` vs `COPY`, `apt-get` cleanup, layer caching order, and oversized base images.
- **Readiness scoring:** Starts at 100 and deducts points per finding — High (−20), Medium (−10), Low (−4).
  - `85–100`: **Ready**
  - `60–84`: **Needs work**
  - `0–59`: **Fix before shipping**
- **Authentication & per-user scoping:** JWT auth (7-day expiry) with `bcryptjs` password hashing. All projects and scans are scoped to the signed-in user.
- **CI Gate endpoint:** Stateless `POST /api/ci/check` endpoint secured with `x-api-key` (constant-time comparison via `crypto.timingSafeEqual`).
- **Modern SaaS UI:** Landing page, sidebar app shell, dark/light theme toggle, circular score ring, clickable severity chips, line-numbered Dockerfile editor, Recharts history graph, and responsive layout down to `375px`.

## Project Structure

```text
shipcheck/
├── client/          # React + Vite frontend
└── server/          # Express + Mongoose backend + Jest tests
```

## Application Architecture

ShipCheck follows a standard MERN architecture:
- **Client (`client/`):** React + Vite SPA using Context API (`AuthContext`, `ThemeContext`, `ToastContext`), `react-router-dom` for protected/public routes, and `recharts` for score trend charts. Communicates with the backend via a centralized `src/api.js` client that attaches the Bearer JWT automatically.
- **Server (`server/`):** Express REST API with `helmet`, `cors`, `express-rate-limit`, Zod request validation, and JWT middleware (`requireAuth`). Dockerfile linting lives in pure modules under `src/rules/` (`parser.js`, `rules.js`, `scoring.js`).
- **Database (MongoDB Atlas):** Mongoose models for `User`, `Project` (scoped by `owner` with a compound unique index `{ owner: 1, name: 1 }`), and `Scan`.

## Environment Variables

Copy `server/.env.example` to `server/.env` and fill in your values:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/shipcheck
CLIENT_ORIGIN=http://localhost:5173
CI_API_KEY=replace-with-a-long-random-string
JWT_SECRET=replace-with-a-long-random-secret
```

## Running Locally

### 1. Start the backend
```bash
cd server
npm install
npm run dev
```
Runs at `http://localhost:5000`.

### 2. Start the frontend
```bash
cd client
npm install
npm run dev
```
Runs at `http://localhost:5173`.

## Testing

```bash
cd server
npm test
```

Runs 4 Jest test suites (`api.test.js`, `auth.test.js`, `parser.test.js`, `rules.test.js`) with **37/37 tests passing**.

## API Endpoints

### Auth
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create an account (`email`, `password` min 8 chars) and return a JWT |
| `POST` | `/api/auth/login` | Sign in (rate-limited: 10 req / 15 min) and return a JWT |
| `GET` | `/api/auth/me` | Return the authenticated user (requires `Authorization: Bearer <token>`) |

### Projects & Scans (Protected — Bearer JWT required)
All project and scan endpoints require `Authorization: Bearer <token>` and are scoped to the signed-in user (`owner`).

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/projects` | Create a new project (`name` 2–60 chars, optional `description` max 300) |
| `GET` | `/api/projects` | List user's projects with latest scan score and status |
| `GET` | `/api/projects/:id` | Get a single project |
| `POST` | `/api/projects/:id/scans` | Scan a Dockerfile (rate-limited: 30 req / min) and save the report |
| `GET` | `/api/projects/:id/scans` | List scan history for a project (newest first) |
| `GET` | `/api/scans/:id` | Get a single scan report |

### CI Gate (API Key)
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/ci/check` | Stateless Dockerfile check (no DB). Requires `x-api-key: <CI_API_KEY>`. Body: `{ dockerfile, threshold = 85 }`. Rate-limited: 30 req / min. |

### Health
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Returns `{ "status": "ok" }` |

## Frontend Routes

- `/` — Landing page
- `/login` — Sign in
- `/signup` — Create an account
- `/app` — Projects dashboard (protected)
- `/app/docs` — Rules & CI API docs (protected)
- `/projects/:id` — Dockerfile scanner & score history chart (protected)
- `/scans/:id` — Detailed scan report (protected)

## Screenshots / Demo

- Landing Page (`/`): Hero with mock score ring, How it works, Features, and CI Gate snippet
- Auth (`/login`, `/signup`): JWT authentication with inline validation
- Dashboard (`/app`): Project management, line-numbered Dockerfile editor, Recharts score history
- Scan Report (`/scans/:id`): Score ring, clickable severity chips, and one-click copyable fixes

*(Attach or paste screenshots here)*

## Known Limitations

- The rule engine uses deterministic line-based parsing (rules R1–R10) rather than full BuildKit AST parsing, so very complex multi-line shell syntax may need manual review.
- `POST /api/ci/check` is stateless and uses a single shared `CI_API_KEY` rather than per-user API keys.
- Deployed/local development uses a single MongoDB Atlas cluster; `express-rate-limit` uses the default in-memory store rather than Redis.
- Token is stored in memory and mirrored to `localStorage` for refresh persistence (rather than `httpOnly` cookies).

## Code0 VS Code Extension Usage

1. **Explaining server startup and database connection**
   - *Task:* Asked Code0 to explain how the server starts and connects to MongoDB, file by file.
   - *How it helped:* Read the codebase, outlined the startup sequence, and flagged the DNS override.
   - *Independently verified:* Opened `server.js`, `app.js`, and `db.js` to confirm the startup order, export-only `app.js` pattern, and DNS override.
   - *Outcome:* Confirmed the explanation was accurate; the DNS override note was useful to keep in mind for debugging.

2. **Writing Jest unit tests for `parser.js`**
   - *Task:* Asked Code0 to write Jest tests covering comments, line continuations, multi-stage builds, CRLF endings, and empty input.
   - *How it helped:* Read `parser.js`, drafted 9 unit tests, ran them, and iterated through 3 of its own mistakes (JSON newline escaping, wrong continuation expectation, and `RUN` before `FROM`).
   - *Independently verified:* Ran `npm test` myself (9/9 passing), reviewed the AI-written continuation test, rewrote its input to be unambiguous, and confirmed it fails when the backslash is removed.
   - *Outcome:* Reliable passing test suite after 3 fix iterations.

3. **Auditing `rules.js` for false positives and false negatives**
   - *Task:* Asked Code0 to review all 10 linting rules for edge cases and provide example Dockerfiles.
   - *How it helped:* Audited rules R1–R10 and surfaced candidate edge cases with sample inputs.
   - *Independently verified:* Tested each claim directly against the code. Confirmed the R2, R3, and R1 (`UID 0`) issues were real, while the reported R1 "false positive" and R8 "false negative" were incorrect.
   - *Outcome:* Fixed R2 and R3 with accompanying tests and documented the remaining edge cases under Known Limitations.