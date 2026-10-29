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

Open http://127.0.0.1:8787. Create a parent account, save the recovery code, then select **Connect teen’s device**. Enter the code from the teen’s app and approve the agreement on both devices. Use **Settings → Your account** to manage sign-ins. Select **Explore an example family** for sample data.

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

In the app, open **Settings → Development connection details**, save `http://127.0.0.1:8787`, then select **Create teen session**. Enter its code on the parent’s desktop client. Approve the agreement on both devices. On the teen’s phone, enable notifications and use **Settings → Android setup → Open permission settings** to enable Kavach’s accessibility service. Use synthetic examples for checks.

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
```
