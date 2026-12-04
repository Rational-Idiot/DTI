# Verification record

Date: 4 December 2026 (updating the 26 November 2026 baseline). Run commands again after substantive changes.

## Verified in this workspace (4 December 2026)

- Node syntax checks (`npm run check`) for `server/index.mjs`, `server/accounts.mjs`, `server/platform.mjs`, `server/operator.mjs`, `server/push.mjs`, `server/guardian.mjs`, `server/migrations.mjs`, `server/analyzer.mjs`, `web/app.js`, `ml/evaluate.mjs`, `ml/evaluate-cloud.mjs`, plus `scripts/backup-db.mjs`, `scripts/browser-test.mjs` and `scripts/browser-accounts-test.mjs`.
- Twenty-two automated Node tests (`npm test`, Node v24.20.0): 14 prior analysis/API/account/migration tests (updated for schema v5), 3 M2–M6/SSE/insights suites in `tests/platform.test.mjs`, 2 `P-14`/`P-16` suites in `tests/operator_multi.test.mjs`, and 3 `P-15`/`P-17`/guardian adapter suites in `tests/services_guardian.test.mjs`.
- `npm run evaluate` (updated with per-language `english`, `hinglish`, `devanagari` metrics) and `node ml/evaluate-cloud.mjs --dry-run` (multimodal text+image dry-run contract harness).
- Docker image build (`Dockerfile`) and container `/api/health` smoke check (`{"ok":true,"engine":"local_ml","model":null,"version":"0.1.0"}`).
- `npm run android:sync`: synced updated `web/` assets into `android/app/src/main/assets/`.
- Headless Google Chrome 152 (CDP) end-to-end verification across 1440px, 768px, 390px, 320px, and 320px at 200% root text size: zero horizontal overflow, 1 `<h1>` per screen, minimum 44px enabled controls, zero uncaught JS exceptions, and live isolated parent/teen flows covering parent-first family creation, invitation code exchange, device status self-report, generic notification opt-in/delivery/read, real-time SSE update delivery without page reload, check submission, 7-day insights card, official helpline directory in Guides, review persistence, family audit log, and password-confirmed parent account deletion.
- Prior verification (26 November 2026): Firefox BiDi suites (`scripts/browser-test.mjs`, `scripts/browser-accounts-test.mjs`) and Java/WebView debug APK compilation (`npm run android:build` with AGP 8.9.2, Gradle 8.14.8, JDK 21, API 35). On 4 December 2026, `/usr/bin/firefox` is an uninstalled snap shim and JDK/Gradle 8/`ANDROID_HOME` are not installed on this machine, so the Firefox BiDi scripts, Java APK rebuild, and `android-compose/` Kotlin compilation were not executed here.

## API and platform test coverage

- Prototype & account suites: unauthenticated rejection, single-use pairing, consent enforcement, role isolation, idempotency, raw marker exclusion from SQLite/WAL, persistent review/undo, multilingual/learned/cloud analysis guards, durable accounts, session revocation, recovery rotation/races, and v1→v5 forward migrations.
- M2–M6, P-14, P-16 & service-adapter suites (`tests/platform.test.mjs`, `tests/operator_multi.test.mjs`, `tests/services_guardian.test.mjs`): parent-first family creation, invitation issuance/cancellation/renewal and atomic single-use exchange races, multi-parent & multi-teen memberships with independent `teen_states` and member removal, monotonic device status self-reports (`409` on stale `statusVersion`), capture-lease gating, device revocation (`401` immediately) and replacement resetting teen approval, versioned agreement/participation `409` conflicts, cursor-paginated summaries with combined filters, concurrent review `409` conflicts, `data_generation` invalidation on summary deletion, authorized expiring exports, redacted family audit log, password-confirmed parent account deletion, opt-in generic notification outbox + signed webhook/FCM adapters with retry handling, separate `KAVACH_OPERATOR_TOKEN` diagnostics/redacted lookup + audit trail, SQLite backup/restore verification, and guardian verification adapter (`unverified_academic` default vs configured provider).

## Not yet verified

- Compiling `android-compose/` Kotlin/Jetpack Compose APK (requires JDK 17–21, Gradle 8.11.1+, and Android SDK API 35) and physical-device acceptance (`docs/DEMO.md`).
- Re-running `scripts/browser-test.mjs` and `scripts/browser-accounts-test.mjs` in Firefox BiDi (requires installing the Firefox snap on this system) and refreshing `docs/screenshots/`.
- Live `GEMINI_API_KEY` inference (networked/live call returned `503` in this environment; dry-run harness and mocked tests pass), live external FCM/webhook push endpoints, live `GUARDIAN_VERIFY_URL` KYC/DigiLocker adapter, and hosted domain/TLS deployment.
- Real-data legal/DPDP regulatory compliance, institutional ethics review, and adult/human usability walkthroughs (`docs/USABILITY_PROTOCOL.md`).

The presence of native source code or a successful browser test does not imply these Android checks have passed. Use `docs/DEMO.md` as the device acceptance checklist and update this document with observed results.
