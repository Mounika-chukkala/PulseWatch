# PulseWatch

PulseWatch is a small uptime monitor. You register, add HTTP or HTTPS URLs, and a scheduler checks them on an interval. Repeated failures open an incident. Repeated successes resolve it. A dashboard shows uptime and mean time to recovery, and a public status page can be shared for a single service.

## Features

- Register and log in with a hashed password and a signed token.
- Add, edit, pause, and delete monitors. Each account can only see its own services.
- Scheduled checks with a concurrency limit. A tick is skipped if the previous one is still running.
- Incidents open after 3 failed checks by default and resolve after 2 successes. One blip does not open an incident.
- Dashboard summary: monitor counts, 24-hour uptime, and mean time to recovery.
- Per-monitor stats, a response-time chart, recent checks, and incident notes.
- Public status page at `/status/:slug` for monitors you mark as public. Private slugs return 404 and do not reveal the URL.
- Requests to private, loopback, and link-local addresses are rejected unless `ALLOW_PRIVATE_TARGETS=true`.

## Technologies

- MongoDB and Mongoose
- Express and Node.js 20
- React (Vite), React Router, Recharts
- JWT and bcrypt
- Zod validation
- Helmet, CORS, and express-rate-limit
- Pino logging
- node-cron and axios
- Jest, Supertest, and mongodb-memory-server
- ESLint and Prettier
- Docker Compose and GitHub Actions

## Architecture

```text
Browser (React)
    |
    |  /api and /health
    v
Nginx (client container)  --->  Express API
                                  routes -> controllers -> services -> models
                                  scheduler -> checker -> incident service
                                      |
                                      v
                                   MongoDB
```

Controllers stay thin. Business rules live in services. Routes do not talk to the database. Every JSON success body is `{ data }`. Every error body is `{ error: { code, message, details? } }`. The health check is the exception: `GET /health` returns `{ status, uptime, db }` so a process manager can read it directly.

The checker pins the TCP connection to an address it has already classified, and it does not follow redirects. That stops a hostname from resolving to a public IP during validation and a private IP at request time, and it stops a 302 from sending the probe onto a private host.

At most one incident can be open for a service. A partial unique index enforces that even if two checks cross the failure threshold at the same time.

## Setup

Docker is the supported way to run the whole app.

1. Install Docker.
2. Copy the example environment file:

```bash
copy .env.example .env
```

On macOS or Linux, use `cp .env.example .env`.

3. Change `JWT_SECRET` in `.env` to a long random string before you share the machine.

### Run with Docker

```bash
docker compose up --build
```

Open [http://localhost:8080](http://localhost:8080).

The API is also published on [http://localhost:3000](http://localhost:3000). `GET /health` should report `"db": "connected"`.

### Run the API and client locally

Use this when you want hot reload. You need MongoDB listening on `127.0.0.1:27017`.

```bash
copy server\.env.example server\.env
cd server
npm install
npm run dev
```

In another terminal:

```bash
cd client
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api` and `/health` to port 3000.

### Tests and lint

```bash
cd server
npm test
npm run lint
```

```bash
cd client
npm run lint
npm run build
```

GitHub Actions runs the same steps on every push and pull request.

## How to use it

1. Create an account.
2. Add a monitor. `https://example.com` should stay up. To see a failure, use a URL that does not return the expected status, such as `https://example.com/definitely-missing` with expected status 200.
3. Wait for the scheduler. It wakes about every 10 seconds, and the default interval is 60 seconds. An incident opens on the third consecutive failure.
4. Open the incident and add a note.
5. If the monitor is public, share `/status/<slug>`.

Pause stops new checks and leaves an open incident open. Delete removes the monitor, its checks, and its incidents.

## API

All routes below are under `/api` except health. Protected routes need `Authorization: Bearer <token>`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Create an account |
| POST | `/api/auth/login` | Public | Log in |
| GET | `/api/auth/me` | Required | Current user |
| GET, POST | `/api/services` | Required | List or create monitors |
| GET, PUT, DELETE | `/api/services/:id` | Required | Read, replace, or delete one monitor |
| PATCH | `/api/services/:id/pause` | Required | Toggle pause |
| GET | `/api/services/:id/checks?range=1h\|24h\|7d` | Required | Recent checks |
| GET | `/api/services/:id/stats?range=24h` | Required | Uptime, average response, total checks |
| GET | `/api/incidents` | Required | List incidents. Optional `status` and `service` |
| GET | `/api/incidents/:id` | Required | One incident |
| POST | `/api/incidents/:id/notes` | Required | Add a note |
| GET | `/api/metrics/summary` | Required | Dashboard totals |
| GET | `/api/status/:slug` | Public | Public status page |
| GET | `/health` | Public | Process and database health |

## AI development experience

The assignment asks for the Code0 VS Code extension (`frigga.code0`). Code0 is installed in VS Code and works with a coding agent. This repository records the Phase 0 plan and the four review notes.

### 1. Phase 0 foundation plan

- **Where:** `.code0/tasks/6b1b8c00d7eb80308e1166d1.md` (plan id `6b1b8c00d7eb80308e1166d1`).
- **What Code0 was asked for:** a Phase 0 plan only, covering files, dependencies, environment variables, the MongoDB approach, the health endpoint, the error shape, and tests. No feature code until that plan was approved.
- **What was checked:** `server/src/config/env.js` rejects a bad environment and requires `MONGODB_URI` and a non-default `JWT_SECRET` in production. `GET /health` returns 200 when MongoDB is connected and 503 when it is not. Unexpected errors do not leak internal messages. `server/tests/env.test.js`, `health.test.js`, and `errorHandler.test.js` cover those cases.
- **Outcome:** the foundation is in the repo and those tests pass.

### 2. Incident rules

- **Where:** `.code0/tasks/assignment-reviews.md`
- **Asked:** Explain `processCheckResult` in `server/src/services/incidentService.js`. When does an incident open, when does it resolve, and what stops two open incidents for one service?
- **Checked:** `server/src/services/incidentService.js`, `server/src/models/Incident.js`, and `server/tests/incident.service.test.js`.
- **Outcome:** a problem opens after 3 failures in a row and closes after 2 successes in a row. A success clears the failure count. An existing open incident is reused, and the partial unique index `one_open_incident_per_service` stops a second open incident.

### 3. Unsafe URLs

- **Where:** `.code0/tasks/assignment-reviews.md`
- **Asked:** Review `server/src/utils/urlGuard.js` against the blocked ranges in PROJECT_SPEC.md. Does the checker follow redirects?
- **Checked:** `server/src/utils/urlGuard.js`, `server/src/services/checkerService.js`, `server/tests/urlGuard.test.js`, and `server/tests/checker.test.js`.
- **Outcome:** private, loopback, and link-local ranges are rejected. The checker sets `maxRedirects: 0`, so a redirect is the result and is not followed.

### 4. Request path

- **Where:** `.code0/tasks/assignment-reviews.md`
- **Asked:** Trace what happens when someone submits the Add monitor form, from `ServiceFormPage.jsx` to MongoDB. Where is ownership checked?
- **Checked:** `client/src/pages/ServiceFormPage.jsx`, `server/src/app.js`, `server/src/routes/serviceRoutes.js`, and `getOwnedService` in `server/src/services/serviceService.js`.
- **Outcome:** the form posts to `/api/services` behind `requireAuth`. The website is saved with the logged-in user as `owner`. Later reads and edits use `getOwnedService`, which matches both the id and the owner.

### 5. A failing check

- **Where:** `.code0/tasks/assignment-reviews.md`
- **Asked:** If `npm test` failed in `incident.service.test.js`, how would you tell a flapping service from a real outage?
- **Ran:** `server/tests/incident.service.test.js` on 12 December 2026. 5 tests passed.
- **Outcome:** flapping is fail, success, fail, success, fail, success, which leaves zero incidents and status up. A real outage is three failures in a row, which opens one incident and sets status down.

## Screenshots

![Log in](docs/screenshots/Login.png)

![Add a website](docs/screenshots/websiteCreation.png)

![A website that is working, with the reply-time graph](docs/screenshots/success-test.png)

![A website that is not working, after three failed checks](docs/screenshots/Failure-api.png)

![Problems list](docs/screenshots/problems_page.png)

![Alert for a website that is not working](docs/screenshots/Alerts.png)

## Known limitations

- No team accounts, email or SMS alerts, multi-region checks, custom domains, or TCP/ping checks. A broken site shows an alert in the app, and a browser popup while the tab is open. Mail is not sent.
- Check documents expire after 30 days. The public page is labeled as a 90-day style uptime figure, but it can only count checks that are still stored.
- Redirects are not followed. A 302 is the result of the check, which keeps the probe from hopping onto a private address.
- HTTPS targets need a valid certificate.
- The scheduler is one process. Running several API replicas would check the same URL more than once.
- Each tick loads active monitors in memory. That is appropriate for the 20-monitor cap, not for a very large fleet.
- `ALLOW_PRIVATE_TARGETS=true` disables the private-address block. Leave it false outside local development.

## Project layout

```text
.github/workflows/ci.yml
docker-compose.yml
server/src
  config/ models/ controllers/ routes/ validators/
  middleware/ services/ jobs/ utils/
client/src
  api/ components/ context/ hooks/ pages/
```
