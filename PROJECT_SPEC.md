# PulseWatch: Uptime Monitoring with Automatic Incident Tracking

## Goal
Production-quality MERN app. Users register, add HTTP services to monitor, a scheduler
checks them, incidents open/resolve automatically, a dashboard shows uptime/MTTR, and a
public status page shows service health. Must run with one command via Docker Compose.

## Stack
MongoDB (Mongoose), Express, React (Vite), Node 20. Auth: JWT + bcrypt.
Validation: Zod. Security: helmet, cors, express-rate-limit. Logging: pino.
Scheduler: node-cron. HTTP checks: axios (or undici). Tests: Jest + Supertest +
mongodb-memory-server. Frontend: React Router, axios, Recharts, plain CSS or Tailwind.
Lint/format: ESLint + Prettier.

## Rules for the AI (follow strictly)
- Work phase by phase. Finish and test each phase before the next. Don't build features
  not listed here.
- Layered architecture: routes -> controllers -> services -> models. No business logic in
  controllers. No DB calls in routes.
- All config via environment variables (config/env.js validates them). Never hardcode secrets.
- Central error handler with an ApiError class. Consistent response shape:
  success: { data }, error: { error: { code, message, details? } }
- Every endpoint validates input with Zod. Every protected route checks that the resource
  belongs to req.user.
- Small, readable functions. Comments only where logic is non-obvious.
- Add or update tests for every service and endpoint you create.
- After each phase, list what you built, what to test manually, and any limitations.

## Folder structure
pulsewatch/
  .github/workflows/ci.yml
  docker-compose.yml
  README.md, PROJECT_SPEC.md, .gitignore
  server/
    Dockerfile, .env.example, package.json
    src/
      app.js, server.js
      config/ (env.js, db.js)
      models/ (User, Service, CheckResult, Incident)
      controllers/ routes/ validators/
      middleware/ (auth, validate, errorHandler, rateLimit)
      services/ (auth, service, checker, incident, metrics, status)
      jobs/scheduler.js
      utils/ (logger, ApiError, urlGuard)
    tests/
  client/
    Dockerfile, nginx.conf
    src/ (api/, components/, pages/, context/, hooks/, App.jsx)

## Data models
User: email (unique, lowercase), passwordHash, name, createdAt
Service: owner(ref User), name, url, method(GET|HEAD), intervalSec(30..3600, default 60),
  timeoutMs(default 5000), expectedStatus(default 200), slug(unique, for status page),
  isPublic(bool), isPaused(bool), status(up|down|unknown), consecutiveFailures,
  consecutiveSuccesses, lastCheckedAt, lastResponseMs
  index: {owner:1}
CheckResult: service(ref), checkedAt, success, statusCode, responseMs, error
  index: {service:1, checkedAt:-1}; TTL index on checkedAt (30 days)
Incident: service(ref), owner(ref), status(open|resolved), startedAt, resolvedAt,
  durationMs, reason, notes:[{text, author, createdAt}]
  index: {service:1, status:1}
  Enforce at most one open incident per service (partial unique index on
  {service:1} where status = "open").

## API (all under /api, JWT required unless marked public)
POST /auth/register, POST /auth/login, GET /auth/me
GET/POST /services
GET/PUT/DELETE /services/:id
PATCH /services/:id/pause   (toggle)
GET /services/:id/checks?range=1h|24h|7d
GET /services/:id/stats?range=24h   -> uptimePct, avgResponseMs, totalChecks
GET /incidents?status=open|resolved&service=:id
GET /incidents/:id
POST /incidents/:id/notes
GET /metrics/summary -> totalServices, upCount, downCount, openIncidents, uptimePct24h, mttrMs
GET /status/:slug   (PUBLIC, only if isPublic) -> service name, status, 90-day-style
  uptime %, recent incidents (no sensitive fields)
GET /health  (not under /api auth) -> { status, uptime, db: connected|disconnected }

## Core logic
Scheduler: every 10s, find services that are not paused and due
(now - lastCheckedAt >= intervalSec). Run checks with a concurrency limit (e.g. 10).
Guard against overlapping runs (skip if previous tick still running).

Checker: perform request with timeout; success = response status equals expectedStatus.
Return { success, statusCode, responseMs, error }. Never throw out of the checker.

Incident service (processCheckResult):
- Save CheckResult, update lastCheckedAt/lastResponseMs.
- On failure: consecutiveFailures++, consecutiveSuccesses=0. If failures >= FAILURE_THRESHOLD
  (default 3, env-configurable) and no open incident, create incident, set status=down.
- On success: consecutiveSuccesses++, consecutiveFailures=0. If successes >= RECOVERY_THRESHOLD
  (default 2) and an open incident exists, resolve it, set durationMs, status=up.
- If no incident was ever opened, a success sets status=up.
- Pausing a service with an open incident leaves the incident open; deleting a service
  resolves/removes its incidents and checks.
- Handle duplicate-incident race via the partial unique index (catch duplicate key error).
Metrics: uptimePct = successful checks / total checks in range. MTTR = average durationMs
of resolved incidents.

## Security (production-level requirements)
- SSRF protection (utils/urlGuard): only http/https; resolve the hostname and reject
  private, loopback and link-local IPs (127.0.0.0/8, 10/8, 172.16/12, 192.168/16,
  169.254/16, ::1, fc00::/7). Allow override via ALLOW_PRIVATE_TARGETS=true for local
  dev/tests only. Disable redirects or re-validate each hop.
- Limit services per user (e.g. 20) and minimum interval (30s).
- Rate limit auth routes strictly and the API generally. helmet, CORS allowlist from env.
- Password min length 8, bcrypt cost 10+. JWT expiry 1d. Never return passwordHash.
- Graceful shutdown (stop scheduler, close server and DB on SIGTERM).

## Frontend pages
Login, Register, Dashboard (summary cards + service list with status badge),
Add/Edit Service form, Service Detail (stats, response-time chart, recent checks,
incidents), Incidents list + detail with notes, public Status Page (/status/:slug).
Needs: loading states, error messages, empty states, protected routes, responsive layout.

## DevOps deliverables
- server/Dockerfile and client/Dockerfile (multi-stage, non-root user, healthcheck)
- docker-compose.yml: mongo (with volume), server, client(nginx). `docker compose up --build`
  must work with only a .env copied from .env.example.
- GitHub Actions: on push/PR, install, lint, run server tests, build client.
- .env.example for server and compose.

## Testing (minimum)
Unit: incident.service (opens after 3 failures, no duplicate incident, resolves after 2
successes, flapping does not open), metrics calc, urlGuard.
Integration (Supertest): register/login, service CRUD with ownership checks (user B cannot
access user A's service), validation errors return 400, incidents list, public status
route hides private services, /health.

## Definition of done
All endpoints work; tests pass; docker compose up works from a clean clone; CI is green;
README complete; no secrets committed; known limitations documented.

## Out of scope (list under Known Limitations/Future Work)
Team accounts, email/SMS alerts, multi-region checks, custom domains, TCP/ping checks.