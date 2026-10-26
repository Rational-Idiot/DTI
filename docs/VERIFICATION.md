# Verification record

Date: 26 November 2026. Run commands again after substantive changes.

## Verified in this workspace

- Node syntax checks for server, analysis module, browser application and browser verification script.
- Nine automated analysis/API tests, including the complete paired-family sequence and persistent parent review/undo with family and role isolation.
- Prior verification (16 November): model retraining from 96 synthetic examples with standard-library Python; unchanged in this interface update.
- Evaluation on 24 held-out synthetic examples: rules 16 correct; learned model 20; hybrid 21. Full class metrics and errors saved in `ml/evaluation.json`.
- Headless installed Firefox with WebDriver BiDi: five consistent primary destinations and six screens at 320, 390, 768, 1024 and 1440 CSS pixels. Checked horizontal overflow, one H1 per screen, enabled control targets of at least 44px, combined review/category filters, uncertain findings, review/undo, Guides ownership of the example checker, learned Hinglish classification, both approvals after setting changes, pause/resume and the guide quiz.
- At a 320px viewport with 200% root text size: all six screens fit without horizontal overflow or undersized enabled targets; bottom navigation leaves space for final content. Real keyboard Tab, Shift+Tab and Escape checks cover modal focus containment, background isolation and focus restoration when a reviewed row leaves the list.
- Visual inspection of the richer desktop/mobile Home and Guides, plus the connected setup steps, Activity and Agreement. Home uses a deep teal featured summary with a loaded review count, Guides use mint/lavender/sand topic tiles and original inline illustrations, and setup has connected steps on a mint surface. The quieter family information stays subordinate to the review task.
- Both locally served Poppins font weights (600 and 700) load successfully in Firefox. The font files and SIL Open Font License are bundled with the shared UI; the Node static allowlist and native WebView allowlist include only the named font assets and licence. No font CDN is used. The native allowlist source change remains uncompiled in this browser-first phase.
- Browser tokens match `DESIGN.md`. Text/background contrast was calculated for the new featured and pale surfaces. Android web assets, including fonts and their licence, were synced and compared byte for byte with every file in `web/`.
- Two isolated live browser profiles: teen creation, parent pairing, separate approvals, teen inference, parent summary without the original text, review persistence after reload in both sessions, correct paused status and family deletion. Live sessions have no role preview switch; parent sessions cannot submit example checks.
- Simulated failed review save: the review state stayed unchanged, an inline error appeared and retry saved successfully. Simulated unavailable/401 state refreshes: stale data and a paused state remained visible, expired sessions displayed reconnect guidance without silently entering demo, and successful refresh restored the live view.

Commands: `npm run check`, `npm test`, `node --check scripts/browser-test.mjs`, `node scripts/browser-test.mjs`, `npm run android:sync`, plus token, contrast and shared-asset comparisons. Firefox and socket-based tests needed execution outside the filesystem sandbox. Nine analysis/API tests and the browser interaction suite passed. No new runtime dependency was added; font files are static bundled assets.

## API test coverage

Unauthenticated access rejected; pairing single use; missing/partial consent rejected; parent cannot submit checks; idempotent uploads create one event; private marker absent from parent response and SQLite/WAL; policy change resets approvals; stale consent rejected; pause stops inference; invalid sessions rejected; event deletion; whole-family revocation; parent-only review changes; cross-family review rejection; input validation; review persistence and undo; missing/deleted summary handling.

Analysis tests cover Hindi/Hinglish signals, low-confidence secrecy, learned paraphrases beyond regexes, unknown-vocabulary abstention, explicit image unavailability without credentials, constrained model output and provider errors without upstream secret leakage.

## Not yet verified

- Android compilation, APK signing/install and physical-device monitoring. The user installed Gradle 8 after the 18 November build attempt stopped for a missing Gradle executable. No Android build was attempted in this browser-first refresh. Native window/WebView colours still need to match the shared tokens during the Android phase; bundled web assets already match.
- Actual mobile keyboard behaviour, native text scaling, Android Back behaviour on a device and a formal accessibility audit. Automated browser checks include 200% text and narrow viewport reflow; they do not establish a full 400% browser-zoom or assistive-technology audit.
- Native offline queue encryption/retry on a real phone, screenshot capture, OEM battery behaviour, notification behaviour and restricted-settings onboarding.
- Actual cloud text/image inference. No API credential was supplied; cloud responses were mocked in tests.
- Production security, guardian verification, regulatory compliance, empirical child-safety effectiveness, multilingual fairness and user research.

The presence of native source code or a successful browser test does not imply these Android checks have passed. Use `docs/DEMO.md` as the device acceptance checklist and update this document with observed results.
