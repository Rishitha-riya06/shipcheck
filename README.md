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