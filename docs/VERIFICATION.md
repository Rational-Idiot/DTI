# Verification record

## Website and phone connection restored — 8 December 2026

Restarted the backend on port 8788 using the existing `artifacts/stage/data`
database and a new Cloudflare Quick Tunnel. The HTTPS `/api/health` returned
`ok: true` with local inference, and `/` served the Kavach HTML. Opened the
HTTPS website through the desktop's URL handler. The previous temporary
hostname was unavailable; the current address is recorded in the ignored
`artifacts/stage/connection.txt`.

Rebuilt with the new `KAVACH_SERVICE_ORIGIN`; Gradle debug compilation and
byte-for-byte web asset parity passed. APK SHA-256:
`68a05d8cdb9d86a0415d2cc5f9f25fc88c20e9e16c282606a240956377753968`.
Installation with `adb install -r` returned `Success`, preserving app data;
activity launch returned `Status: ok`. Inspected a fresh phone screenshot:
the existing family Home loaded with its agreement status and summary count,
without a connection error. No USB port forwarding was configured for this
HTTPS connection. Physical operation after unplugging USB was not exercised.

The backend and tunnel must stay running on this computer. Restarting the
temporary tunnel changes its address and requires another configured APK.
No application source, permissions or agreement approvals were changed.
Capture, offline retry and cloud inference were not verified in this check.

## Latest workspace APK installation — 8 December 2026

Rebuilt the current workspace with `npm run android:build`, preserving the
existing configured HTTPS service origin. Gradle 8.14.8/JDK 21/API 35 debug
compilation passed, and all bundled web assets matched `web/` byte for byte.
APK SHA-256: `c18b571a7410045ed91a15631e924941e68b93af01b8ab1e55302df3af966c32`.
`adb install -r` on the connected Redmi (model 24094RAD4I) returned `Success`,
preserving existing app data. Activity launch returned `Status: ok`,
`LaunchState: WARM`.

The configured temporary HTTPS hostname did not resolve from the computer,
and no local backend answered on port 8787. Connected features were not
verified. This check establishes compilation, asset parity, installation and
activity launch only; permission, capture, offline retry and cloud acceptance
remain pending. No application source was edited for this installation.

## Onboarding APK installed — 8 December 2026

After the phone was reconnected, ADB identified the Redmi Note 14 5G
(model 24094RAD4I). `adb install -r` returned `Success` for the latest
onboarding debug APK, preserving existing app data. SHA-256:
`f7024c2a2a6670417e7ea9ee0a952a63d24764f9f1792900f4846be8363f87ff`.
Starting `in.kavach.pilot.debug/in.kavach.pilot.MainActivity` returned
`Status: ok`, `LaunchState: COLD`. This closes installation and launch for
this APK; the physical onboarding, native account and permission-flow checks
listed below remain pending.

## Guided onboarding — 8 December 2026

Environment: Linux, Node.js 26.13.1, Firefox headless via WebDriver BiDi,
Gradle 8.14.8/JDK 21/API 35. Existing unrelated workspace edits were retained.

Implemented introduction, Parent/Teen selection, separate setup tasks,
independent approval, explained teen-only permissions and explicit completion
before the application shell. Completed setup cards are hidden. Interrupted
setup revalidates server state; browser-session pairing codes survive reloads.
No private source content or passwords are stored as onboarding drafts.

Observed checks:

- `npm run check`, syntax checks for the three browser scripts and
  `git diff --check`: passed.
- `npm test`: 50 tests passed outside the sandbox; the first sandboxed attempt
  could not run the socket-based suites. Existing server role, privacy,
  consent and retry checks remain intact.
- `node scripts/browser-onboarding-test.mjs`: passed in isolated profiles with
  a temporary backend/database. Covers introduction, role choice, absence of
  dashboard/navigation before completion, teen-only connection controls,
  reload with pairing code, parent registration/recovery-code acknowledgement,
  invalid pairing/retry, separate approvals, explicit completion and returning
  users. Onboarding screens fit at narrow widths and 200% root text size;
  an initially overflowing pairing code was fixed to wrap and remain selectable.
- Android bridge simulation in that suite: notifications are not requested
  automatically; explicit permission action, denial/limited-use continuation,
  return from settings and progression to screen access/completion passed.
  This is browser simulation, not physical Android permission evidence.
- `node scripts/browser-test.mjs`: layout/interaction and live role-isolation,
  review/undo, stale/paused/expired state and deletion checks passed. Assertions
  now explicitly complete setup and expect completed checklists to disappear.
- `node scripts/browser-accounts-test.mjs`: passed, including registration,
  cross-browser sign-in, recovery, revocation, persistent review and sign-out.
  The suite reached the unchanged request limit, waited for its window to
  expire and successfully retried sign-out.
- `KAVACH_SERVICE_ORIGIN=<stage HTTPS origin> npm run android:build`: passed.
  Android assets were synced by the build. The existing Java bridge now
  compiles account-route support, encrypted parent cookie/CSRF storage and
  explicit notification requests. No Kotlin/Compose migration was added.
- Regenerated onboarding screenshots and visually inspected introduction and
  role selection at 320px. Reduced excess mobile header height so the main
  action appears earlier in the initial view.

The final `adb devices -l` returned no attached device. This onboarding APK was
not installed on the phone in this turn. Native parent sign-in, cookie/session
lifecycle, notification/accessibility settings, Back navigation, real keyboard
and process termination/resume need physical-device verification. Android
capture/offline retry and real cloud inference remain unverified. Pairing-code
renewal after process termination is not implemented; an unused session needs
an explicit disconnect/restart. Compilation and simulated bridges do not close
these device gaps.

## Android installation and launch — 8 December 2026

Built the existing Java/WebView prototype with `npm run android:build` using
Gradle 8.14.8. The build succeeded; all bundled Android web assets were compared
byte for byte with `web/` and matched. APK SHA-256:
`a4b63ff0d18ac9a8d8709b3af0d6f3cb571379e453c82735a103181edf085aa4`.

The Xiaomi Redmi Note 14 5G initially at USB Bus 001 Device 008 exposed only
MTP. After the user enabled and authorised USB debugging, `adb install -r`
returned `Success` on that phone (model 24094RAD4I, Android 16).
`adb shell am start -W -n in.kavach.pilot.debug/in.kavach.pilot.MainActivity`
returned `Status: ok`; the app process was running afterward. No app data was
cleared. The local backend was started with `npm start`, its health endpoint
returned `ok: true`, and `adb reverse tcp:8787 tcp:8787` succeeded.

This verifies debug compilation, installation and activity launch only.
Rendered UI, app-to-server requests, pairing, consent, notifications,
accessibility capture, offline retries and cloud inference were not tested.
No Kotlin/Compose implementation or permission/consent changes were made.

## Cancelled native retry refinement — 5 December 2026

Environment: Linux, Node.js 26.13.1, Firefox 161.0.1 headless. The supplied
review finding was confirmed: the earlier interruption tests reused the same
request ID for a supposedly fresh check, allowing a cancelled native queue
entry to produce a summary after participation was restored.

Unfinished retry hashes now persist with their original agreement revision and
permission counter in migration 4. Interrupted keys stay rejected before
inference, including after restored approvals, summary deletion or server
restart. Successful checks remove their unfinished binding and retain existing
event idempotency. Other bindings retain only family-scoped hashes and counters
until family deletion, which cascades their removal; event expiry does not
remove them. No source content, raw retry ID or capture timestamp is stored in
the new table. Architecture and privacy documents record this retention boundary.

Observed commands and outcomes:

- `node --test --test-name-pattern='invalidates pending' tests/api.test.mjs`:
  before the refinement, all eight cases failed because an identical native
  retry returned HTTP 200 instead of 403. Cases cover either role pausing or
  withdrawing during upload or inference, then restoring participation at the
  same revision. After the fix, repeated cancelled retries produce no parent
  event and no additional provider call. Fresh checks use a different ID and
  still share uncertain findings with generic summaries.
- `node --test tests/api.test.mjs tests/accounts.test.mjs`: passed all 26 tests
  after adding restart/deletion/family-isolation coverage. The final full run
  below also includes the strengthened policy-change retry assertions.
- `npm run check && npm test`: passed syntax checks and all 50 Node tests.
  Tests use temporary databases and a local mock provider only. They cover
  durable cancellation, successful retries after pause/resume, migration
  preservation/repeatability, family deletion cleanup and absence of synthetic
  source/provider/raw-retry markers from SQLite/WAL and parent summaries.
- `node /home/aryan/code/official/DTI/scripts/browser-test.mjs` and
  `node /home/aryan/code/official/DTI/scripts/browser-accounts-test.mjs`: both
  passed from `/tmp/kavach-retry-refinement-vggodxgx`, using copied server/web
  files and temporary synthetic data. Main server command:
  `HOST=127.0.0.1 PORT=8787 DATA_DIR=/tmp/kavach-retry-refinement-vggodxgx/data GEMINI_API_KEY= PUBLIC_ORIGIN= NODE_ENV=test COOKIE_SECURE=false node server/index.mjs`.
  Firefox command:
  `firefox --headless --no-remote --profile /tmp/kavach-retry-refinement-vggodxgx/firefox --remote-debugging-port 9222 about:blank`.
  The first Firefox launch failed because its profile directory did not exist;
  after `mkdir -p /tmp/kavach-retry-refinement-vggodxgx/firefox`, launch and both
  suites passed. Existing role isolation, approvals, pause, summary privacy,
  review/undo, account recovery/revocation, keyboard dialogs, 320px layout and
  200% text checks passed. Newly generated desktop Agreement and mobile Activity
  screenshots were visually inspected; tracked screenshots were not replaced.
- `git diff --check`, `node --check tests/api.test.mjs` and
  `node --check tests/accounts.test.mjs`: passed. `cmp server/index.mjs /tmp/kavach-retry-refinement-vggodxgx/server/index.mjs`
  and `cmp server/migrations.mjs /tmp/kavach-retry-refinement-vggodxgx/server/migrations.mjs`
  confirmed the browser server copies matched the changed sources.

No UI flow, Android source/assets, dependencies or automation gates changed in
this refinement, so Android sync/build were not required. The native retry
sequence was reproduced through HTTP with native-shaped synthetic payloads;
physical-device queue/capture behaviour and real provider inference remain
unverified. Android still retains error responses until queue clearing/expiry,
so a rejected entry can delay later entries. This fix prevents its summary and
provider replay; it does not change queue scheduling or offline revocation.
No supplied finding was disputed. Independent re-review belongs to the
coordinator; no project Git staging/commit, deployment, push or outreach occurred.

## Agreement interruption and summary privacy refinement — 5 December 2026

Environment: Linux, Node.js 26.13.1, Firefox 161.0.1 headless. All samples,
accounts and databases were synthetic and temporary. No real provider was
contacted; inference race tests redirected subprocess fetches to a held local
HTTP response using a test-only preload.

Concrete defects reproduced and fixed:

- A pause followed by resume, or withdrawal followed by reapproval, could let
  an already pending upload/inference save a result. A persisted internal
  permission counter now invalidates that request even when participation is
  restored before it finishes. Both roles are covered at both await boundaries.
- Analysis ignored the capture revision already supplied by Android queue
  entries. Supplied mismatched revisions now return HTTP 409 before validation,
  retry lookup or inference. Browser checks that omit this optional field keep
  using the agreement current at request start.
- Client-supplied retry IDs could carry personal strings into SQLite, summary
  responses and exports. New retry keys are family-scoped hashes; summary
  responses filter retry IDs from legacy payloads too. Legacy retries preserve
  event identity and review status. Older stored IDs are not retrospectively
  erased from SQLite pages or backups; event retention/deletion still applies.

Observed commands and outcomes:

- `node --test tests/api.test.mjs`: before the server fix, 6 passed and 11 new
  regression cases failed, reproducing all three defects. After the fix,
  `node --test tests/api.test.mjs tests/accounts.test.mjs` passed all 24 tests.
  One further inference/policy-change test was then added to verify dual
  approval reset, stale approval rejection and discarding the prior result.
- `npm run check && npm test`: final run passed all syntax checks and all 49
  Node tests. Coverage includes restored-participation races, stale queue
  revisions, uncertain cloud findings with hostile provider output, absence of
  source/provider/retry markers from new SQLite/WAL records, legacy summary
  filtering and retry/review compatibility. Migration checks preserve existing
  revision, approvals, pause state, families and events; migration version 3
  adds only the internal permission counter and remains repeatable. Older
  binaries reject this newer schema under the existing migration rule.
- `node /home/aryan/code/official/DTI/scripts/browser-test.mjs` and
  `node /home/aryan/code/official/DTI/scripts/browser-accounts-test.mjs`: both
  passed from `/tmp/kavach-agreement-review-7u6r7gzs`, with copied server/web
  files. The main server command was
  `HOST=127.0.0.1 PORT=8787 DATA_DIR=/tmp/kavach-agreement-review-7u6r7gzs/data GEMINI_API_KEY= PUBLIC_ORIGIN= NODE_ENV=test COOKIE_SECURE=false node server/index.mjs`.
  Firefox used
  `firefox --headless --no-remote --profile /tmp/kavach-agreement-review-7u6r7gzs/firefox --remote-debugging-port 9222 about:blank`.
  The account suite used its own temporary server/database. Existing paired
  roles, summary review/undo, account recovery/revocation, error states,
  keyboard dialogs and layouts down to 320px/200% text all passed.
- `node focused-browser.mjs` in that temporary directory: passed a live
  two-profile walkthrough of policy revision and dual approval reset, stale
  approval, either-role withdrawal, resume with an approval missing, fresh
  reapproval, generic summary review and a captured export Blob excluding both
  synthetic source text and the client retry ID. No export file was downloaded.
- `node narrow-browser.mjs` in the same directory: passed live withdrawn-state
  layout checks at 320px and 200% text and captured the approval controls.
  Supplemental capture setup initially failed on a temporary helper path,
  then HTTP 429 from the shared test rate bucket and an unclosed BiDi session.
  After correcting the helper path, restarting the isolated Firefox and using
  a fresh server/database, it passed with unchanged application limits. That
  server used the main command above with
  `DATA_DIR=/tmp/kavach-agreement-review-7u6r7gzs/narrow-data`.
- `git diff --check`, `node --check tests/api.test.mjs`,
  `node --check tests/accounts.test.mjs`, `node --check scripts/browser-test.mjs`
  and `node --check scripts/browser-accounts-test.mjs`: passed. `cmp` confirmed
  the browser-test server and migration copies matched the changed sources.

Visually inspected newly generated desktop pending-agreement Home and generic
summary dialog, plus the live mobile Agreement and its withdrawn approval
controls at 320px. Screenshots and supplemental scripts remain in the temporary
directory; tracked design screenshots were not replaced.

No web/native assets or dependencies changed, so Android sync/build were not
required. Android capture, offline queue/device behaviour and real cloud
inference remain unverified. The internal counter prevents interrupted server
requests from completing; it does not provide immediate offline revocation or
new device telemetry. No deployment, push or project Git mutation was performed.

## Server authorisation refinement — 5 December 2026

Environment: Linux, Node.js 26.13.1 and Firefox 161.0.1 in headless mode.
All requests used synthetic samples and temporary SQLite databases.

Five new regression tests failed against the original server: an expired
account could finish pairing, a stale agreement upload could still save,
family deletion/reconnection during an upload produced HTTP 500, and invalid
pause values resumed checks. The server now revalidates authorisation and
family identity after receiving authenticated bodies, checks the latest
agreement revision, and accepts only boolean pause values. Analysis rechecks
permission before validation, retry lookup or inference as well as after
inference. A changed account/family relationship returns HTTP 409 rather than
applying an earlier request to the newly connected family.

Observed checks:

- `node --test tests/api.test.mjs tests/accounts.test.mjs`: initially 7 passed
  and 5 failed, reproducing the defects; after the server fix, all 12 passed.
  Additional analysis/revoked-review coverage was then included in the full run.
- `npm run check` and `npm test`: passed; all 37 Node tests passed. Six added
  tests cover the defects; upload cases hold bodies open using
  `Expect: 100-continue`. They cover session
  expiry during pairing, revocation during pause/review, changed agreement
  revisions, deleted/reconnected families and paused analysis retries. Invalid
  pause inputs leave the paused state unchanged. Existing cross-family review,
  account session isolation, privacy filtering and single-use recovery tests
  also passed. Workflow tests use controlled subprocesses in temporary repos.
- `node /home/aryan/code/official/DTI/scripts/browser-test.mjs` and
  `node /home/aryan/code/official/DTI/scripts/browser-accounts-test.mjs`: passed,
  run from `/tmp/kavach-server-review-browser-q03g1wdi` with copies of the
  changed server and existing web assets. The first server was started there
  with `HOST=127.0.0.1 PORT=8787 DATA_DIR=/tmp/kavach-server-review-browser-q03g1wdi/data GEMINI_API_KEY= PUBLIC_ORIGIN= NODE_ENV=test COOKIE_SECURE=false node server/index.mjs`.
  Firefox used `firefox --headless --no-remote --profile /tmp/kavach-server-review-browser-q03g1wdi/firefox --remote-debugging-port 9222 about:blank`.
  The account suite starts its own temporary server. Together the suites covered live
  pairing, role isolation, separate approvals, generic summaries, persistent
  review/undo, paused/stale/expired states and account revocation/recovery.
  Layout, keyboard dialogs and enlarged-text checks passed down to 320px.
  Desktop Agreement (1440px), mobile Home (390px), and welcome/empty-family
  screenshots (320px) were visually inspected. Generated screenshots stayed
  in the temporary directory; tracked design images were not replaced.
- `git diff --check`, `node --check tests/slow-request.mjs`,
  `node --check tests/api.test.mjs` and `node --check tests/accounts.test.mjs`:
  passed.

No browser UI, Android assets, native code, dependencies or schema changed.
Android build/device checks and real cloud inference were not run for this
server-only change; their previously recorded gaps remain. These local checks
do not establish production security or distributed-process behaviour.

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

- Physical-device monitoring, release signing/distribution and native window/WebView appearance. Debug compilation, installation and activity launch passed on 8 December 2026; bundled web assets match. Permission and capture acceptance checks remain pending.
- Actual mobile keyboard behaviour, native text scaling, Android Back behaviour on a device and a formal accessibility audit. Automated browser checks include 200% text and narrow viewport reflow; they do not establish a full 400% browser-zoom or assistive-technology audit.
- Native offline queue encryption/retry on a real phone, screenshot capture, OEM battery behaviour, notification behaviour and restricted-settings onboarding.
- Actual cloud text/image inference. No API credential was supplied; cloud responses were mocked in tests.
- Production security, guardian verification, regulatory compliance, empirical child-safety effectiveness, multilingual fairness and user research.

The presence of native source code or a successful browser test does not imply these Android checks have passed. Use `docs/DEMO.md` as the device acceptance checklist and update this document with observed results.

## Exact summary times — 8 December 2026

The existing summary creation timestamp is now shown as a full date/time with
seconds and viewer timezone in activity rows and summary detail. Invalid or
missing values display Time unavailable. No API or capture payload changed.
`npm run check`, `git diff --check` and `node scripts/browser-test.mjs` passed.
The browser suite checked an exact semantic timestamp in the summary dialog,
review/undo and live isolation, plus layout at 320px and 200% text size.
Screenshots were regenerated. Android assets synced and the debug APK built
successfully. `adb install -r` on the connected Redmi returned Success with
existing data preserved. Actual message-send and offline capture timestamps
are not available; the displayed timestamp records summary creation.

## Android black status area and safe insets — 8 December 2026

Changed MainActivity's existing Java container to reserve system-bar,
display-cutout and keyboard insets. A black native view fills the top inset;
status icons use a light appearance and bottom navigation icons a dark
appearance. The inset listener assigns absolute content margins to avoid
cumulative padding on repeated dispatch. No web layout, credentials or consent
rules changed.

`npm run android:build` (with the existing stage HTTPS origin) passed on
Gradle 8.14.8/JDK 21/API 35; `git diff --check` passed. `adb install -r` on the
Redmi Note 14 5G returned Success and activity launch returned Status: ok.
Before/after device screenshots were inspected in portrait: the earlier
status icons overlapped the header; after installation the top area is solid
black with light icons and the summary dialog/content is below it. Existing
app data was preserved. Screenshots stay under `/tmp/kavach-insets-*.png`.

Keyboard-open behavior, landscape/cutout rotation, gesture navigation and
other Android versions were not physically exercised in this change. Browser
tests were not rerun because no browser assets or interactions changed.

Implementation references: Android's official
[edge-to-edge guide](https://developer.android.com/develop/ui/views/layout/edge-to-edge)
and [manual inset setup](https://developer.android.com/develop/ui/views/layout/edge-to-edge-manually).
The project keeps platform APIs and adds no AndroidX dependency.

## Header labels removed — 8 December 2026

Removed the connected Family space badge and Parent/Teen space label from the
shared top bar. Explicit example-family identification and its preview controls
remain in the example flow. Updated `web/app.js`, removed the unused role-label
CSS, synced Android assets and updated DESIGN.md. `npm run check`,
`git diff --check`, `node scripts/browser-test.mjs` and the Android debug build
passed. The browser suite regenerated screenshots and verified desktop/mobile
layouts through 320px, enlarged text and existing live role/review flows.
`adb install -r` on the connected Redmi returned Success with data preserved.

## Opt-in scrolling detection — 8 December 2026

Implemented scroll-motion observation in the existing Android service and a
separate `scrollAnalysis` agreement setting. The pure Java timing rule uses
10 minutes, 60 events, one-second debounce, a 60-second idle reset and 30-minute
cooldown. Session resets occur on app switches, excluded/password screens,
observed screen-off/capture loss, interruption and agreement updates.

Checks: `npm run check`, `git diff --check`, `npm test` (52 passed), the guided
onboarding browser suite and the general browser interaction suite passed.
New API coverage verifies opt-in/reapproval, teen-only submission, invalid
metrics, content rejection, low-confidence generic summaries, idempotency,
parent-content exclusion and pause rejection. The first attempt correctly
rejected reuse of an interrupted pre-permission request ID; the test was
corrected to use a fresh key after the new revision. Pure-Java tests compile
and run the production timing class with simulated monotonic time, covering
duration, debounce, cooldown and idle/reset behavior. The suite requires a JDK.
The classifier/model was not retrained; cloud content output cannot select
the scrolling category. No live provider call was made.

Android debug build passed using Gradle 8.14.8/JDK 21/API 35; shared assets
were synced. Both local demo backends were restarted with their existing
SQLite directories, preserving accounts and family sessions. Agreement
screenshots were regenerated; desktop Agreement was visually inspected.
Scrolling data is never uploaded to a provider; raw metrics are not persisted
in parent summaries. This is a heuristic for possible prolonged scrolling,
not a validated detection of distress or compulsive behaviour.

A ten-minute physical-device scrolling run, app-specific event support,
screen lock/app-switch behaviour on device, service-restart cooldown and
actual reminder delivery remain unverified. Apps with no usable motion deltas
will not trigger. Automated scrolling may also trigger the heuristic. Existing
native offline revocation and queue limitations remain.

Installation follow-up: `adb install -r` of the scrolling-update APK on the
connected Redmi returned Success; existing app data was preserved. This does
not enable the new setting or approve it on either person's behalf.
