# Kavach

**A little more peace of mind.** An India-first academic online safety companion for teenagers and parents, built for Design Thinking and Innovation.

![Kavach family dashboard](docs/screenshots/desktop-overview.png)

## App and platform planning

The next product stage is being specified in the [app and platform blueprint](docs/PLATFORM.md). It covers [product requirements](docs/PRODUCT.md), [user journeys](docs/USER_FLOWS.md), [target architecture](docs/PLATFORM_ARCHITECTURE.md), [data/API contracts](docs/DATA_API.md), a [delivery roadmap](docs/ROADMAP.md) and [open decisions](docs/DECISIONS.md).

These are draft plans for refinement against the next product instructions. The code and commands below still describe the working prototype; account-backed platform features are not implied to be implemented.

## Run the working demo

Requires **Node.js 22.13+**. There are no npm runtime dependencies and no API key is required.

```bash
npm start
```

Open **http://127.0.0.1:8787**. The clearly labelled example family uses synthetic data. The browser does not inspect other apps. Home, Activity, Agreement, Guides and Settings have the same names and order on desktop and mobile. Open Guides → Try a safety check to try a made-up example. The “Preview as” controls demonstrate parent and teen perspectives; live sessions keep their authenticated role.

The browser implements the [shared design specification](DESIGN.md): a deep teal Home summary, locally bundled Poppins headings, illustrated Guides, mint setup steps and readable review lists. Android receives the same HTML, CSS and JavaScript through `npm run android:sync`; native appearance and device checks follow browser review.

For the local demo, content is classified in the browser with a trained Naive Bayes model and rules. The connected backend runs the same classifier when no cloud key is configured. A rules-only baseline is retained for comparison. Nothing is advertised as a validated child-safety model.

## What is implemented

- Minimal parent dashboard with readable text, clear setup status, a three-step checklist, and plain-language safety summaries.
- Parent-only review and undo actions, saved on the server and shared across paired sessions. Filter activity by items to review, reviewed summaries, or concern category.
- Responsive parent guides and example safety checks, with keyboard-friendly dialogs and mobile navigation.
- Parent and teen roles tied to separate bearer sessions. One-time 8-digit pairing codes expire after ten minutes.
- Versioned shared agreement. Both people must approve; changes reset both approvals. Either can pause or withdraw. Age groups 13–15 and 16–17 have different conversation guidance, while both retain the same minimal data sharing boundary.
- Every supported concern is shared, including low-confidence findings. Parents receive generic classifications, approximate confidence and fixed advice, never captured conversations or images.
- A reproducibly trained, CPU-only text classifier: 96 synthetic training examples, six classes, 943 unigram/bigram features. Separate 24-example synthetic holdout and comparison against rules.
- Optional Gemini text/image inference through the server. API credentials never ship in the client. No Sarvam integration or credits consumption is implied.
- Android Java source: trusted bundled WebView interface, supported active-window accessibility text capture, permission-gated screen images, a visible notification, teen notifications and Keystore-encrypted offline queue. Queue retries use idempotency keys.
- SQLite shared summaries, seven-day retention, session revocation, deletion and summary export.
- API/analysis tests and automated Firefox desktop/mobile interaction checks.

**Android build status:** source is provided; compilation and device verification require the Android SDK packages listed below. Do not present browser verification as proof of Android monitoring. Cloud live inference also needs your own credentials and verification.

## Android build on Arch

Use maintained packages; no curl-to-shell installers are needed. AUR packages are community maintained, not official Arch repository packages. Review their PKGBUILDs in `yay` as usual.

```bash
sudo pacman -S --needed jdk21-openjdk android-tools
yay -S --needed gradle8 android-sdk-cmdline-tools-latest android-sdk-build-tools-35 android-platform-35
npm run android:sync
bash scripts/build-android.sh
```

The script selects `/usr/lib/jvm/java-21-openjdk`, detects `/opt/android-sdk`, verifies API 35 and build-tools 35, and invokes the package-managed Gradle 8 executable. Gradle resolves the pinned Android Gradle plugin from Google's repository; this is a project dependency, not a global installer. The system `gradle` package may be version 9 and is deliberately rejected for this project.

APK after a successful build: `android/app/build/outputs/apk/debug/app-debug.apk`.

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Minimum device: **Android 11 / API 30**. Target/compile SDK: 35. Debug allows local HTTP; release requires HTTPS and is unsigned. Sideloaded accessibility services can require Android's **Allow restricted settings** step in app info. Do not work around OS security controls.

On an emulator, set the server address to `http://10.0.2.2:8787`. On a physical device, use your development machine's LAN IP and start the server with:

```bash
HOST=0.0.0.0 npm start
```

For parent browser access over LAN, add the exact browser origin to `ALLOWED_ORIGINS`. This exposes a development server to your LAN; use a trusted demonstration network and synthetic content. Session tokens on a browser use local storage; native tokens use Keystore-backed encryption. Production needs HTTPS and stronger authentication.

### First paired demonstration

1. On the teen device, open Settings, save the server address, choose an age group and create a teen session.
2. On another device/browser profile, open Settings and pair as parent using the code. Do not reuse the teen's token.
3. Review Family agreement. Enable cloud text processing only if a cloud key is configured. Images additionally need the image setting. Each change creates a revision requiring both approvals.
4. Approve from the teen session and the parent's session separately.
5. On Android, allow notifications and enable **Kavach visible safety monitoring** in accessibility settings after reading the disclosure. If notifications are disabled, capture stops.
6. Open an ordinary app showing a synthetic sample. Supported text changes are sampled at most once per 12 seconds. Images, when agreed, are limited to once per minute. The service avoids password fields and selected sensitive packages.
7. Return to Kavach to inspect status. Parent dashboards poll every 15 seconds while open. There is no remote push delivery in this prototype.
8. To demonstrate offline queueing, disconnect the device after a successful consent sync, show synthetic content, reconnect and wait for retry. Offline approval expires after 24 hours. Queue entries expire after 24 hours and at most 25 are retained within an 8 MB content budget.

## Optional cloud image and text analysis

```bash
cp .env.example .env
# Edit .env: GEMINI_API_KEY=... and a model available to your account
node --env-file=.env server/index.mjs
```

Both people must approve cloud processing. Enable images in the shared agreement before submitting a synthetic PNG/JPEG/WebP under 1.5 MB. In the browser Try a safety check, submit from the teen session. Image understanding happens in the multimodal provider; there is **no local OCR or locally trained image model** in this version. Without a key, image requests return an explicit unavailable error.

Kavach does not persist raw source content on the backend, but the configured provider receives it. Provider retention, training and data transfer terms must be reviewed separately. This app does not promise zero retention by the provider.

## Verify and reproduce

```bash
npm run check
npm test
python3 ml/train.py
npm run evaluate
npm run android:sync
```

`npm test` requires localhost sockets for the isolated API test. It uses a temporary database and no cloud API. Evaluation results are in [ml/evaluation.json](ml/evaluation.json). Hybrid: **21/24** synthetic holdout classifications correct; rules: **16/24**; Naive Bayes alone: **20/24**. Small authored samples with related vocabulary are not real-world validation. Known mistakes are retained in the output.

UI checks use installed Firefox, Node's WebSocket API and the standard BiDi protocol, with no npm browser dependency:

```bash
mkdir -p /tmp/kavach-firefox
firefox --headless --no-remote --profile /tmp/kavach-firefox --remote-debugging-port 9222 about:blank
# In another terminal, with npm start running:
node scripts/browser-test.mjs
```

## Submission and documentation

- [App and platform blueprint](docs/PLATFORM.md)
- [Contributor and agent instructions](AGENTS.md)
- [Shared parent interface design](DESIGN.md)
- [Course report](docs/REPORT.md)
- [Architecture and API](docs/ARCHITECTURE.md)
- [Privacy, threat model and India regulatory mapping](docs/PRIVACY.md)
- [Dataset and model card](ml/MODEL_CARD.md)
- [Demo script and acceptance checklist](docs/DEMO.md)
- [Team plan and design research kit](docs/RESEARCH.md)
- [Verification status](docs/VERIFICATION.md)
- Generated report and PowerPoint: `deliverables/` (regenerate with `scripts/create-deliverables.py` using python-pptx and Pandoc).

## Scope boundaries

This is an academic prototype for synthetic demonstrations, not a deployable child-monitoring product. There is no verified guardian identity, production consent workflow, remote push, app blocking, full-device coverage, counselling service or emergency escalation. Android may hide content or stop services; images, custom UIs and secure screens are not universally accessible. Parent access can itself be unsafe in some households; the requested all-concerns-sharing policy is explicit but remains a substantial unresolved research risk.

India's DPDP framework restricts children's behavioural monitoring, with purpose-specific exceptions and phased commencement. Parent consent does not by itself authorise this product. This repository is not a claim of legal compliance. See the primary sources and open questions in the privacy document.
