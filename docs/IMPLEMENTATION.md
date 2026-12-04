# Implementation record

26 November 2026 · [Roadmap](ROADMAP.md) · [Decisions](DECISIONS.md).

The directory is an independent Git repository on `main`. Build outputs, local databases, environment credentials, Gradle caches and the older generated source archive are ignored. No remote or hosting destination has been created.

## M0: working local scope

Keep the parent browser and teen Android client, shared design, synthetic testing, one parent/one teen and existing generic-summary boundary. The first account slice uses local usernames/passwords and saved recovery codes. These implementation defaults are recorded under D-03/D-04/D-06; production identity and device/lifecycle choices remain open.

## M1: client baseline

`npm run android:build` builds `android/app/build/outputs/apk/debug/app-debug.apk` with AGP 8.9.2, Gradle 8.14.8, JDK 21, API 35 and build-tools 35.0.0. The build script now enforces the documented minimum, Gradle 8.11.1 within major version 8. Shared fonts and UI assets are included and compared against `web/`.

Compilation is complete. The user reports the phone is not connected. Installation, local permissions, accessibility capture, notification behavior, offline queue and device appearance are pending the physical-device checklist in [Demo](DEMO.md). Browser verification is separate from these observations.

## M2: parent accounts and connection

Implemented requirements: P-01/P-02 and the browser portions of P-12; initial account-backed connection for P-03/P-06. All five destinations retain the shared design. Welcome, registration, sign-in, recovery and empty-family screens use the same fonts, colors and illustrations. Choosing example data is explicit. A new account starts without sample summaries. A lost or revoked sign-in leads to sign-in/reconnect guidance.

Parents can register, save a recovery code, sign in from a second browser, list/revoke sign-ins and sign out. Recovery sets a new password, rotates the single-use recovery code and revokes every earlier account session. Account credentials stay out of browser local storage. Native teen sessions retain the existing bearer flow; native parent account sign-in is not implemented.

A teen creates an existing 8-digit, single-use, 10-minute pairing code. A signed-in parent exchanges it once to associate that account with the family. Subsequent browser sign-ins recover the same parent relationship. The account cannot choose a teen role, create a teen session, submit analysis or approve as the teen. Both existing agreement approvals remain separate. Generic summaries and parent review/undo work across sign-ins. Family deletion revokes the teen session and removes shared events; the parent account remains available to connect again.

### Identity storage and HTTP contract

- Versioned migrations add `accounts`, `sessions` and a unique nullable `families.parent_account_id`, preserving existing families/events and legacy credentials. A newer database version is rejected by older code.
- Usernames are case-insensitive ASCII, 3–64 characters. Passwords accept 15–128 characters without trimming. Passwords use salted scrypt (`N=131072`, `r=8`, `p=1`, 64-byte key); hashing concurrency is bounded. [Node.js 22 crypto reference](https://nodejs.org/docs/latest-v22.x/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback).
- Only hashes of session credentials and recovery codes reach SQLite. Sessions expire after 7 days, with at most 10 active sign-ins per account. Explicit revocation takes effect on the next request; expiry cleanup runs at startup and every minute.
- Browser sessions use HttpOnly, SameSite=Strict cookies. Secure cookies are enabled for HTTPS `PUBLIC_ORIGIN`, `COOKIE_SECURE=true` or production mode. A hosted reverse proxy must supply a canonical HTTPS `PUBLIC_ORIGIN`; this is configuration, not a deployed environment.
- Account creation/sign-in/recovery require same-origin JSON requests. Account mutations, including cookie-authenticated legacy family routes, require the same origin and `X-CSRF-Token` returned by sign-in or `/api/v1/me`. Rate limits are per-process development controls, not a distributed abuse service.
- Registration/recovery return the recovery code once. `/api/v1/me` and session listings never return passwords, stored hashes or recovery codes. There is no email/SMS recovery or support override.

| Method | Implemented route | Result |
| --- | --- | --- |
| POST | `/api/v1/accounts` | `{username,password}` creates a parent account/session; returns account, family ID, CSRF token, expiry and one-time recovery code |
| DELETE | `/api/v1/accounts/current` | `{password}` verifies current password and deletes the parent account, sessions and any linked family data |
| POST | `/api/v1/sessions` | `{username,password}` creates another parent browser session |
| POST | `/api/v1/recovery` | `{username,password,recoveryCode}` resets password, revokes old sessions and returns a replacement code/session |
| GET | `/api/v1/me` | Current account, optional `familyId`, `memberships`, CSRF token and expiry |
| GET | `/api/v1/sessions` | Own session IDs, start/expiry times and current-session flag |
| DELETE | `/api/v1/sessions/:id` | Revokes an owned session; `current` signs out the current browser |
| POST | `/api/pair` | Existing code exchange binds a signed-in parent account or issues a legacy parent token |

## M2–M6, P-14 & P-16: local platform API, operator diagnostics and browser implementation (4 December 2026)

Migration v3, v4 and v5 add `invitations`, `devices`, `device_statuses`, `agreement_revisions`, `approvals`, `check_attempts`, `lifecycle_requests`, `audit_events`, `notification_subscriptions` (with `push_token`), `notification_outbox`, `memberships`, `teen_states` and `guardian_verifications`, plus `state_version` / `data_generation` on `families` and `review_version` on `events`. Existing prototype families and summaries are preserved.

Implemented `/api/v1` platform routes in `server/platform.mjs`, `server/operator.mjs`, `server/push.mjs`, `server/guardian.mjs`, `android-compose/` and the browser UI (`web/app.js`, synced to `android/app/src/main/assets/`):

- **M2 invitations & pairing:** `POST /api/v1/families` (parent-first family creation), `GET`/`POST /api/v1/families/:id/invitations` (issue/renew single-use 8-digit join, `device_replacement`, `add_teen` or second-`parent` invitations), `DELETE /api/v1/families/:id/invitations/:inviteId` (cancel), `POST /api/v1/invitations/exchange` (atomic single-use code exchange), and `DELETE /api/v1/families/:id/memberships/:memberId` (P-16 member removal).
- **M3 devices, factual status & versioned agreement:** `GET /api/v1/families/:id/state`, `DELETE /api/v1/families/:id/devices/:deviceId` (revokes device token immediately and resets `child_ok`), `PUT /api/v1/devices/:id/status` (monotonic `statusVersion`, separate `observedAt` and `receivedAt`, 5-minute staleness flag), `POST /api/v1/devices/:id/capture-lease` (15-minute lease gated on active agreement), `GET /api/v1/teens/:id/agreement`, `POST /api/v1/teens/:id/agreement/revisions`, `PUT /api/v1/teens/:id/agreement/approval`, `PUT /api/v1/teens/:id/participation` (expected revision/state-version conflict checks returning `409`; independent per teen in `teen_states`).
- **M4 summary pipeline, pagination & review conflicts:** `POST /api/v1/teens/:id/checks` (and `/api/analysis`) using metadata-only `check_attempts` idempotency claims, post-inference revision/`data_generation`/device-revocation rechecks, `GET /api/v1/teens/:id/summaries` (combined status/category filters, cursor pagination, scoped totals), `GET /api/v1/teens/:id/summaries/:summaryId`, `PUT /api/v1/teens/:id/summaries/:summaryId/review` (`expectedVersion` check returning `409` with `current` state on concurrent edits).
- **M5 lifecycle, operator diagnostics, hosting & backup/restore (P-11, P-14):** `POST /api/v1/teens/:id/exports`, `GET /api/v1/lifecycle-requests/:id`, `GET /api/v1/lifecycle-requests/:id/download` (rechecks current authorization and 15-minute expiry), `POST /api/v1/teens/:id/summary-deletions` (increments `data_generation`), `POST /api/v1/families/:id/deletions`, `GET /api/v1/families/:id/audit` (redacted fixed lifecycle/consent action codes). `server/operator.mjs` adds separate bearer-authenticated operator endpoints (`KAVACH_OPERATOR_TOKEN`): `GET /api/v1/operator/health`, `GET /api/v1/operator/families/:id` (redacted support metadata only, writes `OPERATOR_METADATA_LOOKUP` audit entry) and `GET /api/v1/operator/audit`. `scripts/backup-db.mjs` provides `VACUUM INTO` backup, `PRAGMA integrity_check` verification and staged restore. `Dockerfile`, `compose.yaml` and `deploy/Caddyfile.example` provide container and reverse-proxy deployment configuration.
- **M6 generic push adapters, live SSE & evaluations (P-15, P-17, P-18):** `PUT /api/v1/me/notifications`, `PUT /api/v1/devices/:id/notification-subscription`, `GET /api/v1/me/notifications`, `POST /api/v1/me/notifications/:id/read` with `server/push.mjs` adapters (`in_app`, HMAC-signed `webhook`, `fcm_v1`) and bounded retries; `GET /api/v1/families/:id/stream` (authenticated Server-Sent Events stream with 15s polling fallback, emitting generic update signals without disturbing form focus); `GET /api/v1/teens/:id/insights` (7-day category counts card on Activity without a safety score); and official Indian public helpline resources (`1098`, `1930`, `14416`, `112`) in Guides. `ml/evaluate.mjs` adds per-language (`english`, `hinglish`, `devanagari`) breakdown and `ml/evaluate-cloud.mjs` provides a dry-run/live cloud text+image evaluation harness.
- **Native Android Kotlin/Compose (`android-compose/`, D-13):** Native Jetpack Compose client implementing `KavachTheme.kt`, `KavachScreens.kt`, `MainActivity.kt`, `KavachSecureStore.kt`, `KavachApiClient.kt` and `KavachSafetyService.kt`. Uncompiled here pending Android SDK/Gradle 8.
- **Safeguarding & guardian enablers:** `server/guardian.mjs` (`POST /api/v1/accounts/current/verify-guardian`) keeps accounts explicitly `unverified_academic` unless `GUARDIAN_VERIFY_URL` is configured, accompanied by [Usability protocol](USABILITY_PROTOCOL.md).

Existing `/api/*` routes remain active so the Java/WebView Android prototype (`PilotStore.java`) stays compatible without changes.

## Remaining gates (external / hardware / legal)

- Compiling `android-compose/` with Android SDK API 35 + Gradle 8 and running physical-device acceptance ([Demo](DEMO.md)).
- Supplying live `GEMINI_API_KEY`, `FCM_PROJECT_ID`/`FCM_ACCESS_TOKEN`, `GUARDIAN_VERIFY_URL`, and hosted infrastructure/domain (`D-06`, `D-08`).
- Executing real human usability studies, institutional ethics review and DPDP legal/safeguarding compliance assessment ([Privacy](PRIVACY.md)).

See [Verification](VERIFICATION.md) for executed checks and remaining gaps.
