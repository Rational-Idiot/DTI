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
| POST | `/api/v1/sessions` | `{username,password}` creates another parent browser session |
| POST | `/api/v1/recovery` | `{username,password,recoveryCode}` resets password, revokes old sessions and returns a replacement code/session |
| GET | `/api/v1/me` | Current account, optional `familyId`, CSRF token and expiry |
| GET | `/api/v1/sessions` | Own session IDs, start/expiry times and current-session flag |
| DELETE | `/api/v1/sessions/:id` | Revokes an owned session; `current` signs out the current browser |
| POST | `/api/pair` | Existing code exchange now also binds a signed-in parent account; cookie flow returns no bearer credential |

Other `/api/v1` family/device/agreement/summary routes in [Data/API](DATA_API.md) remain proposals. Existing `/api` family routes continue to serve both legacy bearer sessions and account-authenticated parents. This is a migration boundary, not completion of the target API.

## Remaining phases

M2 still needs invitation renewal/cancellation, explicit relationship confirmation and full device/replacement acceptance. M3 adds platform device binding and participation freshness. M4 adds the remaining summary pipeline invariants and pagination. M5 adds hosted operations, account lifecycle, backup/restore and diagnostics. M6 remains optional push and a separately approved pilot. None of those phases is marked complete by this account slice.

See [Verification](VERIFICATION.md) for executed checks and remaining gaps.
