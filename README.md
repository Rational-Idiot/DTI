# Kavach

## Dependencies

- Node.js 22.13+ and npm; no npm packages to install.
- Android builds: JDK 17–23 (JDK 21 recommended), Gradle 8.11.1+ within version 8, Android SDK API 35, build-tools 35.0.0 and platform-tools (`adb`).
- Android device/emulator: Android 11 / API 30 or newer.
- UI checks: Firefox. Model training: Python 3.

## Desktop client (browser)

```bash
git clone https://github.com/Rational-Idiot/DTI
cd DTI
npm start
```

Open http://127.0.0.1:8787. Select **Get started**, then **Parent**. Create an account or sign in, save a new recovery code when shown, and enter the code from the teen’s app. Each person approves the agreement separately before opening their family space. Use **Settings → Your account** to manage sign-ins. Select **Explore an example family** for sample data.

## Mobile app (Android)

Install the Android SDK command-line tools, set `ANDROID_HOME`, and accept SDK licences:

```bash
export ANDROID_HOME=/path/to/android-sdk
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"
sdkmanager "platform-tools" "platforms;android-35" "build-tools;35.0.0"
sdkmanager --licenses
npm run android:build
```

Select a specific Gradle executable if needed:

```bash
KAVACH_GRADLE=/path/to/gradle8 npm run android:build
```

With the backend running and a USB-debugging device/emulator connected:

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb reverse tcp:8787 tcp:8787
adb shell am start -n in.kavach.pilot.debug/in.kavach.pilot.MainActivity
```

On first launch, select **Get started**, then **Teen**. Follow the explanation,
choose the age group and create a connection code. Enter that code in the
parent's signed-in session. Approve the agreement separately, then follow the
explained notification and screen-access steps on the teen's phone. Continuing
without a permission leaves phone checks unavailable. Parent account sign-in
is also supported by the existing Android bridge; device acceptance is pending.

Unconfigured emulator builds use `http://10.0.2.2:8787`. For a physical phone,
build with `KAVACH_SERVICE_ORIGIN=https://your-service.example` using the HTTPS
service address. Configured builds require no address entry. See [the onstage setup](docs/DEMO.md#https-onstage-setup-8-december-2026).

For Wi-Fi access, start the backend with `HOST=0.0.0.0 npm start` and save `http://<computer-LAN-IP>:8787` in the app. Keep both devices on the same network. HTTP is supported by debug builds.

After editing shared UI files:

```bash
npm run android:sync
npm run android:build
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

## Optional configuration

```bash
cp .env.example .env
# Set GEMINI_API_KEY in .env for cloud checks; leave empty for local text checks.
node --env-file=.env server/index.mjs
```

Enable cloud/image processing in **Agreement**, then approve the revised agreement on both devices. Account data is stored in `data/kavach.sqlite`; preserve this directory between runs.

## Automated review and refinement

The project includes a full-access multi-agent code, review, refine and local
commit workflow. See [the workflow guide](docs/AGENT_WORKFLOW.md) for permissions,
stage gates, two-hour background sessions, status and stopping instructions.

```bash
npm run agents -- --dry-run "Describe the change"
npm run agents -- "Describe the change"
npm run agents:loop -- --background --duration-minutes 120
```

## Checks

The native scrolling-rule test in `npm test` also requires `javac` and `java` on PATH.

```bash
npm run check
npm test
npm run evaluate
```

With the backend running, start Firefox in another terminal:

```bash
mkdir -p /tmp/kavach-firefox
firefox --headless --no-remote --profile /tmp/kavach-firefox --remote-debugging-port 9222 about:blank
```

```bash
node scripts/browser-test.mjs
node scripts/browser-accounts-test.mjs
node scripts/browser-onboarding-test.mjs
```
