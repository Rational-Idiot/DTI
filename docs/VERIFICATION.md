# Verification record

## Agent workflow checks — 5 December 2026

Environment: Linux, Node.js 26.13.1, Codex CLI 0.174.0 with an existing ChatGPT
login. `npm run check`, syntax checks for both workflow scripts, the workflow
dry run and 17 workflow tests passed. The workflow tests use controlled agent
responses in temporary Git repositories, including real commits, independent
review/refinement gates, dirty-tree rejection, review mutation detection,
bounded failure, process cancellation, private artifacts and no-commit mode.
The complete Node suite also passes; existing browser, Android and classifier
behaviour was not changed or re-verified by this tooling setup.

The CLI accepted strict configuration with `agents.enabled=false` and
full-access/never-approve settings; authentication status was checked. These
checks establish local configuration compatibility, not model quality or a
guarantee of uninterrupted external service access. Timed-run progress and
actual agent outcomes are recorded separately in ignored `.agent-runs/`.

Date: 26 November 2026. Run commands again after substantive changes.

## Verified in this workspace

- Node syntax checks for server, analysis module, browser application and browser verification script.
- Fourteen automated analysis/API/migration tests, including the complete paired-family sequence, persistent parent review/undo, durable accounts, expiry, revocation and single-use recovery races.
- Prior verification (16 November): model retraining from 96 synthetic examples with standard-library Python; unchanged in this interface update.
- Evaluation on 24 held-out synthetic examples: rules 16 correct; learned model 20; hybrid 21. Full class metrics and errors saved in `ml/evaluation.json`.
- Headless installed Firefox with WebDriver BiDi: five consistent primary destinations and six screens at 320, 390, 768, 1024 and 1440 CSS pixels. Checked horizontal overflow, one H1 per screen, enabled control targets of at least 44px, combined review/category filters, uncertain findings, review/undo, Guides ownership of the example checker, learned Hinglish classification, both approvals after setting changes, pause/resume and the guide quiz.
- At a 320px viewport with 200% root text size: all six screens fit without horizontal overflow or undersized enabled targets; bottom navigation leaves space for final content. Real keyboard Tab, Shift+Tab and Escape checks cover modal focus containment, background isolation and focus restoration when a reviewed row leaves the list.
- Visual inspection of the richer desktop/mobile Home and Guides, plus the connected setup steps, Activity and Agreement. Home uses a deep teal featured summary with a loaded review count, Guides use mint/lavender/sand topic tiles and original inline illustrations, and setup has connected steps on a mint surface. The quieter family information stays subordinate to the review task.
- Both locally served Poppins font weights (600 and 700) load successfully in Firefox. The font files and SIL Open Font License are bundled with the shared UI; the Node static allowlist and compiled native WebView allowlist include only the named font assets and licence. No font CDN is used.
- Browser tokens match `DESIGN.md`. Text/background contrast was calculated for the new featured and pale surfaces. Android web assets, including fonts and their licence, were synced and compared byte for byte with every file in `web/`.
- Two isolated live browser profiles: teen creation, parent pairing, separate approvals, teen inference, parent summary without the original text, review persistence after reload in both sessions, correct paused status and family deletion. Live sessions have no role preview switch; parent sessions cannot submit example checks.
- Simulated failed review save: the review state stayed unchanged, an inline error appeared and retry saved successfully. Simulated unavailable/401 state refreshes: stale data and a paused state remained visible, expired sessions displayed reconnect guidance without silently entering demo, and successful refresh restored the live view.
- Account browser suite uses its own temporary backend/database and isolated Firefox profiles. Checked welcome and registration at 1440, 768, 390 and 320px; forms and all five empty-account destinations also pass enlarged-text layout/44px-target checks. Checked failed sign-in, one-time recovery display, explicit saved-code continuation, absence of example summaries in new accounts, HttpOnly credentials, account pairing, cross-browser parent role, revocation, recovery, generic summary review after reload and sign-out.
- Android debug APK builds successfully using AGP 8.9.2, Gradle 8.14.8, JDK 21, API 35 and build-tools 35.0.0. The build includes the native font allowlist and copied web assets. The user reports the phone is not connected; no installation or capture result is claimed.

Commands: `npm run check`, `npm test`, syntax checks for both browser scripts, `node scripts/browser-test.mjs`, `node scripts/browser-accounts-test.mjs`, `npm run android:build`, plus token, contrast and shared-asset comparisons. Firefox, socket-based tests and Gradle cache access needed execution outside the filesystem sandbox. Fourteen Node tests, both browser suites and debug APK compilation passed. No npm dependency was added.

## API test coverage

Unauthenticated access rejected; pairing single use; missing/partial consent rejected; parent cannot submit checks; idempotent uploads create one event; private marker absent from parent response and SQLite/WAL; policy change resets approvals; stale consent rejected; pause stops inference; invalid sessions rejected; event deletion; whole-family revocation; parent-only review changes; cross-family review rejection; input validation; review persistence and undo; missing/deleted summary handling.

Analysis tests cover Hindi/Hinglish signals, low-confidence secrecy, learned paraphrases beyond regexes, unknown-vocabulary abstention, explicit image unavailability without credentials, constrained model output and provider errors without upstream secret leakage.

Identity tests cover account persistence across server restart; hashed passwords/recovery/session credentials absent in plaintext from SQLite/WAL; duplicate/case-normalized usernames; invalid inputs and origins; missing CSRF; session expiry; sign-out; isolated session lists/revocation; recovery rotation, old password rejection and simultaneous single-use consumption; parent-only account pairing, cross-browser family scope, separate approvals and family deletion/reconnection. Migration checks preserve old families/events, run twice without duplication and reject a newer schema.

## Not yet verified

- Android installation and physical-device monitoring, release signing/distribution and native window/WebView appearance. Debug compilation and development signing pass; bundled web assets match. Installation, permissions and capture await the connected phone.
- Actual mobile keyboard behaviour, native text scaling, Android Back behaviour on a device and a formal accessibility audit. Automated browser checks include 200% text and narrow viewport reflow; they do not establish a full 400% browser-zoom or assistive-technology audit.
- Native offline queue encryption/retry on a real phone, screenshot capture, OEM battery behaviour, notification behaviour and restricted-settings onboarding.
- Actual cloud text/image inference. No API credential was supplied; cloud responses were mocked in tests.
- Production security, guardian verification, regulatory compliance, empirical child-safety effectiveness, multilingual fairness and user research.

The presence of native source code or a successful browser test does not imply these Android checks have passed. Use `docs/DEMO.md` as the device acceptance checklist and update this document with observed results.
