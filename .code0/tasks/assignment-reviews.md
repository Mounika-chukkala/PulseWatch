# PulseWatch assignment reviews

Checked against the source on 12 December 2026. The Phase 0 plan stays in `.code0/tasks/6b1b8c00d7eb80308e1166d1.md`. These four notes are the reviews the practical asks for.

## Incident rules

Asked: Explain `processCheckResult` in `server/src/services/incidentService.js`. When does an incident open, when does it resolve, and what stops two open incidents for one service?

Checked: `server/src/services/incidentService.js`, `server/src/models/Incident.js`, and `server/tests/incident.service.test.js`.

A problem opens when `consecutiveFailures` reaches `FAILURE_THRESHOLD` (3 by default). A failure also clears `consecutiveSuccesses`. It closes when an incident is already open and `consecutiveSuccesses` reaches `RECOVERY_THRESHOLD` (2 by default). A success clears the failure count, so a site that fails and then works never builds a streak of 3.

Two open incidents are stopped in two places. `openIncident` returns the incident that is already open instead of creating another. The partial unique index `one_open_incident_per_service` rejects a second open row if two checks finish together, and the duplicate-key error is caught.

## Unsafe URLs

Asked: Review `server/src/utils/urlGuard.js` against the blocked ranges in PROJECT_SPEC.md. Does the checker follow redirects?

Checked: `server/src/utils/urlGuard.js`, `server/src/services/checkerService.js`, `server/tests/urlGuard.test.js`, and the redirect case in `server/tests/checker.test.js`.

`urlGuard` rejects 0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8, 169.254.0.0/16, 172.16.0.0/12, and 192.168.0.0/16, plus IPv6 loopback and the unspecified address. The checker sets `maxRedirects: 0`, so a 302 is the result of the visit and is not followed. That keeps a redirect from hopping onto a private address.

## Request path

Asked: Trace what happens when someone submits the Add monitor form, from `ServiceFormPage.jsx` to MongoDB. Where is ownership checked?

Checked: `client/src/pages/ServiceFormPage.jsx`, `server/src/app.js`, `server/src/routes/serviceRoutes.js`, and `getOwnedService` in `server/src/services/serviceService.js`.

The form sends `POST /api/services`. `app.js` mounts that router behind `requireAuth`, so the request needs a login. Zod validates the body, then `createService` stores the website with `owner` set to the logged-in user id. Later reads and edits call `getOwnedService`, which loads the website only when the id and the owner both match. Anyone else gets 404.

## A failing check

Asked: If `npm test` failed in `incident.service.test.js`, how would you tell a flapping service from a real outage?

Ran `npm test` for `server/tests/incident.service.test.js` on 12 December 2026. The file passed: 5 tests.

The flapping test sends fail, success, fail, success, fail, success. It expects zero incidents and status `up`, because each success resets the failure count. A real outage is three failures in a row. That test expects one open incident and status `down`. A fourth failure does not open a second incident.
