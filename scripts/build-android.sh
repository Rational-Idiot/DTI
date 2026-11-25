#!/usr/bin/env bash
set -euo pipefail
project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_dir"
if [[ -d /usr/lib/jvm/java-21-openjdk ]]; then
  export JAVA_HOME=/usr/lib/jvm/java-21-openjdk
  export PATH="$JAVA_HOME/bin:$PATH"
fi
if [[ -z "${ANDROID_HOME:-}" && -d /opt/android-sdk ]]; then export ANDROID_HOME=/opt/android-sdk; fi
if [[ -z "${ANDROID_HOME:-}" || ! -f "$ANDROID_HOME/platforms/android-35/android.jar" ]]; then
  echo 'Android API 35 is missing. Install android-platform-35 via yay and set ANDROID_HOME to its SDK directory.' >&2
  exit 1
fi
if [[ ! -d "$ANDROID_HOME/build-tools/35.0.0" ]]; then
  echo 'Build-tools 35.0.0 is missing. Install android-sdk-build-tools-35 via yay.' >&2
  exit 1
fi
gradle_cmd="${KAVACH_GRADLE:-}"
if [[ -z "$gradle_cmd" ]]; then
  if command -v gradle8 >/dev/null; then gradle_cmd=gradle8
  elif [[ -x /usr/share/java/gradle8/bin/gradle ]]; then gradle_cmd=/usr/share/java/gradle8/bin/gradle
  elif [[ -x /opt/gradle8/bin/gradle ]]; then gradle_cmd=/opt/gradle8/bin/gradle
  elif command -v gradle >/dev/null; then gradle_cmd=gradle
  else echo 'Install gradle8 via yay, or set KAVACH_GRADLE to a package-managed Gradle 8 executable.' >&2; exit 1
  fi
fi
gradle_version="$("$gradle_cmd" --version)"
if ! [[ "$gradle_version" =~ Gradle\ 8\.([0-9]+)(\.([0-9]+))? ]] || (( 10#${BASH_REMATCH[1]:-0} < 11 )) || { (( 10#${BASH_REMATCH[1]:-0} == 11 )) && (( 10#${BASH_REMATCH[3]:-0} < 1 )); }; then
  echo 'This project requires Gradle 8.11.1 or newer within major version 8. System Gradle 9 is not supported.' >&2
  exit 1
fi
node scripts/sync-android.mjs
"$gradle_cmd" -p android --no-daemon assembleDebug
echo 'APK: android/app/build/outputs/apk/debug/app-debug.apk'
