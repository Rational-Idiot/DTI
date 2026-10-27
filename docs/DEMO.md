# Demonstration guide

## Five-minute browser demonstration

Start at `http://127.0.0.1:8787` and choose **Explore an example family**. Parent account setup/recovery is a separate flow; its implementation and checks are recorded in [Implementation](IMPLEMENTATION.md).

1. **0:00–0:35 — Problem.** Explain that children need support against manipulation and harassment, but support should not require parents to read every message. State this is a synthetic academic demonstration.
2. **0:35–1:10 — Overview.** Show the parent view. Open an alert. Explain that the summary uses fixed guidance and contains no source message or image. Mark it as reviewed, show the updated count, and use the Reviewed filter to find it again. Undo is available in the summary.
3. **1:10–2:00 — ML.** Open Try a safety check, choose the Hinglish boundaries example and run it. Switch to teen view to show the recommended action. Explain that local inference uses trained Naive Bayes plus rules, not a GPU model or validated abuse detector.
4. **2:00–2:40 — Uncertainty.** Run the “Needs context” example. Show that low-confidence reports are shared as uncertain. Discuss why a secret birthday and coercive secrecy can look similar in isolated text.
5. **2:40–3:30 — Shared control.** Open Family agreement. Toggle cloud processing. Both approvals reset. Approve as parent, switch to teen, approve again. Explain that pairing and approval are prototype acknowledgements, not verified guardian consent.
6. **3:30–4:10 — Learning.** Open a short lesson and complete the question. Show that intervention includes education, not only alerting.
7. **4:10–5:00 — Evidence and limits.** Explain 21/24 synthetic hybrid results, retained false positives, Android capture limits and the unresolved India behavioural-monitoring question. Show the report and evaluation artifact.

## Paired Android extension

Only demonstrate after building and testing the APK. Do not narrate this as completed based on browser screenshots.

- Create the family on the teen device. Pair a separate browser/device as parent.
- Approve the agreement separately. Enable notifications and accessibility on Android.
- Display one synthetic example in a supported app. Wait for the sampling/retry interval.
- Open parent activity and verify a generic summary appears, without the original message.
- Disconnect the teen phone after consent sync. Show synthetic text, inspect queued count, reconnect and verify one resulting event.
- Withdraw agreement from the parent session. Allow the phone to sync and verify capture pauses and queue clears.
- Turn accessibility off after the demonstration.

## Optional image extension

Requires a server-side Gemini key, shared cloud/image permission and the teen role. Upload a synthetic screen image in Try a safety check. No key means explicit unavailable feedback; it must not produce a pretend image result. Do not use sensitive photographs or real private conversations.

## Physical-device acceptance checklist

- [x] Debug APK built successfully with Gradle 8.14.8/JDK 21/API 35. SHA-256: `a4b63ff0d18ac9a8d8709b3af0d6f3cb571379e453c82735a103181edf085aa4` (26 November 2026; rebuilds may change the hash).
- [ ] Installs on Android 11+ and opens offline-bundled UI.
- [ ] Notifications visible before capture begins; disabled notifications stop capture.
- [ ] Parent role cannot capture or submit analysis.
- [ ] Teen and parent must both approve the current revision.
- [ ] Supported visible text is analysed from another app.
- [ ] Password screens are skipped; test secure screenshot rejection.
- [ ] Permission changes and service disable stop capture.
- [ ] Offline queue is encrypted, bounded and later uploaded once.
- [ ] Consent withdrawal and family deletion clear pending content on reconnect.
- [ ] Parent sees no captured text, source image or app package name.
- [ ] Image inference verified with a configured provider and synthetic example.
- [ ] Export, deletion and age guidance work on device.
- [ ] OEM battery interruption and app restart behaviour documented.

## Honest answers for review

**Does it read all apps?** It samples content exposed by the supported active screen; secure screens and custom rendering can be unavailable.

**Is it legally compliant?** Compliance is not claimed. The project maps relevant India constraints and identifies substantial remaining gaps.

**Is the model trained?** Yes, a small CPU-trained Naive Bayes classifier uses authored synthetic text. The cloud image model is pretrained by its provider; no local vision training is claimed.

**Does the parent receive everything?** Every supported concern, including uncertain ones, is represented as a generic summary. The parent does not receive source messages or images; a category can still reveal sensitive context.

**Why does it flag a safe sentence?** Isolated word patterns and the small dataset are insufficient for robust context. Known errors are reported instead of removed from the evaluation.
