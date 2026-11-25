# Working on Kavach

Kavach is an academic online safety prototype for Indian families with teenagers aged 13–17. Parents review generic safety summaries; teens control participation through a shared agreement. The interface must make everyday tasks understandable to a parent with limited technical experience.

## Read before making changes

- Read [README.md](README.md) for setup and the supported demonstration.
- For new app/platform work, read [docs/PLATFORM.md](docs/PLATFORM.md) and the relevant linked product, journey and contract specifications. They are drafts; use the user's next instructions to resolve scope and record material choices in [docs/DECISIONS.md](docs/DECISIONS.md). Do not present proposed routes, infrastructure or features as implemented.
- Use [DESIGN.md](DESIGN.md) for interface work. The browser implements this design, and Android uses copies of the same web assets. Native Android appearance and device behaviour still require verification. Explicit user direction takes precedence.
- Consult [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing APIs, roles, consent, storage or the native bridge.
- Use [docs/VERIFICATION.md](docs/VERIFICATION.md) to distinguish recorded checks from unverified behaviour, and [docs/DEMO.md](docs/DEMO.md) for device acceptance steps.
- Read [docs/PRIVACY.md](docs/PRIVACY.md) when changing capture, sharing, retention or provider processing.

## Source map

| Location | Responsibility |
| --- | --- |
| `web/index.html` | Document structure, metadata and entry point |
| `web/app.js` | Navigation, screen rendering, demo state, paired sessions and interactions |
| `web/style.css` | Responsive layout, visual tokens and component styles |
| `web/safety.js` | Fixed concern categories, summaries, advice and rules |
| `web/classifier.js`, `web/model.js` | Browser classifier and generated model |
| `server/index.mjs` | HTTP API, authorisation, consent, SQLite persistence and retention |
| `server/accounts.mjs`, `server/migrations.mjs` | Parent accounts, recovery, cookie/CSRF checks, expiring sessions and versioned database migrations |
| `server/analyzer.mjs` | Local/cloud classification and constrained provider responses |
| `android/app/src/main/java/in/kavach/pilot/` | WebView bridge, capture, notifications and encrypted queue |
| `android/app/src/main/assets/` | Copied web assets; edit `web/`, then run the sync script |
| `ml/` | Synthetic dataset, training, evaluation and model limitations |
| `tests/` | Node analysis and API tests |
| `scripts/browser-test.mjs` | Firefox desktop/mobile interaction checks |

## Implementation approach

- Keep the existing plain JavaScript modules, CSS, Node backend and Java WebView architecture. A visual refresh does not require a framework, component library, bundler or new runtime dependency.
- Make small, coherent changes. Preserve unrelated edits in the workspace. This directory may sit inside a larger Git worktree; keep commands and changes scoped to Kavach.
- Use semantic HTML, native form controls and the existing SVG icon style. Centralise visual values in CSS custom properties.
- Keep the browser and Android interfaces consistent. Changes to web assets must be followed by `npm run android:sync`; do not hand-edit the copies.
- Escape untrusted text before inserting it into template HTML. Preserve request validation and the WebView origin/path allowlists.
- Treat `data-page`, `data-action`, `data-event`, `data-review` and other `data-*` attributes as behaviour hooks. Change their handlers and browser checks together when necessary.
- Keep internal route IDs (`overview`, `activity`, `agreement`, `learn`, `lab`, `settings`) unless the task needs a routing change. Display labels and navigation grouping can change independently.
- Treat screenshots, reports and presentation files as derived artifacts. Regenerate them when the requested work affects them; do not present old screenshots as proof of a new design.

## Interface requirements

- Follow the navigation, typography, colour roles, spacing and component states in [DESIGN.md](DESIGN.md).
- Make the next useful action visible. Use plain labels such as “Review summaries”, “Mark as reviewed” and “Review agreement”.
- Show the same primary destination names and order on desktop and mobile. Keep secondary tools reachable without crowding the primary navigation.
- Preserve the skip link, visible keyboard focus, accessible names, dialog focus containment/restoration and reduced-motion support.
- Design for a 320 CSS pixel viewport through desktop widths. Essential controls must remain usable with text enlarged and the on-screen keyboard open.
- Represent loading, empty, saved, error and stale-data states explicitly. A missing value must not become a reassuring zero or a success badge.
- Keep engineering details in contextual explanations or development setup. A parent should not need to understand model names, tokens, endpoints or Android package names to review a summary.

## Product and privacy boundaries

- Preserve distinct teen and parent sessions. The perspective switch is for the synthetic demo; it cannot change an authenticated role. Live checks are teen-only; review/undo is parent-only and scoped to the family.
- A policy change resets both approvals. Either person can pause or withdraw. Preserve revision checks, server-side enforcement and the native queue/consent lease rules.
- Parents receive fixed generic summaries and advice, never captured text, images, usernames, app names, browsing history or provider-written explanations. Do not expose source content in errors, logs, accessibility labels or exports.
- All supported concerns, including uncertain findings, remain shared. Never silently suppress a low-confidence result during a presentation change.
- “Reviewed” means a parent read a summary. It does not establish that a concern is resolved. Model signal strength is not a calibrated probability of harm.
- Distinguish pairing, agreement approval, paused checks, server connectivity and locally observed Android service status. Parent browsers cannot verify the teen phone's monitoring permissions.
- Label synthetic demo data clearly. Browser mode does not monitor other apps. Do not claim complete device coverage, emergency delivery, verified guardianship or production compliance.
- Keep cloud credentials on the server. Preserve separate cloud text/image permissions and the explanation that enabled providers receive submitted content.
- Use synthetic content for development, screenshots and demonstrations. Keep API keys, session tokens, local databases and Android `local.properties` out of committed artifacts.

## Build and verification

The backend requires Node.js 22.13+. There are no npm runtime dependencies. Start the demo with `npm start` at `http://127.0.0.1:8787`.

| Change | Relevant verification |
| --- | --- |
| Documentation only | Read the final text; verify local links, commands and claims against the project. No application test run is required. |
| Browser JavaScript or server code | Run `npm run check`; run `npm test` when behaviour, analysis or API contracts change. |
| Interface layout or interactions | Inspect desktop and mobile, including 320px; check keyboard use, dialogs and changed states. Run the Firefox interaction checks when flows change. |
| Web assets used by Android | Run `npm run android:sync` and verify copied files match their sources. |
| Android Java, resources or build configuration | Run `bash scripts/build-android.sh`; report compilation separately from installation and device checks. |
| Dataset, classifier or model changes | Follow the training/evaluation workflow in README and update measured results and the model card when they change. |

Android uses Android Gradle Plugin 8.9.2, Gradle 8.11.1 or newer within major version 8, API 35 and build-tools 35.0.0. Java source/target is 17; the build script selects `/usr/lib/jvm/java-21-openjdk` when available. Keep these versions coordinated. Do not upgrade to Gradle 9 merely because it is the system default. `KAVACH_GRADLE` selects a specific executable.

The script checks the minimum and major version. A successful APK build is recorded in `docs/IMPLEMENTATION.md`; physical-device acceptance remains separate.

For the existing browser checks, run the server and an isolated Firefox process in separate terminals:

```bash
npm start
```

```bash
mkdir -p /tmp/kavach-firefox
firefox --headless --no-remote --profile /tmp/kavach-firefox --remote-debugging-port 9222 about:blank
```

Then run:

```bash
node scripts/browser-test.mjs
node scripts/browser-accounts-test.mjs
```

The browser script writes screenshots into `docs/screenshots/`. Update assertions deliberately when navigation or approved copy changes. Keep checks for role isolation, review persistence/undo, private-content exclusion, dual approval, paused status, dialogs and narrow screens.

Run checks proportionate to the change. Add tests for new behaviour or a meaningful regression; avoid tests that just repeat CSS values or implementation details. Record substantive observed results in `docs/VERIFICATION.md` with the date, environment and remaining gaps. Never treat browser success as proof of Android capture, offline retry or cloud inference.

## Finishing work

Report the files changed, the resulting behaviour or specification, and the checks actually performed. State material gaps precisely. For a design-only request, deliver the specification and distinguish proposed behaviour from implemented behaviour.
