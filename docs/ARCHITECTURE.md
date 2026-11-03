# Architecture and API

This document describes the implemented local app and the approved Android direction. Parent accounts and sessions now use `/api/v1`; their concrete contract and storage are recorded in [Implementation](IMPLEMENTATION.md). The remaining target family/device routes in [Platform architecture](PLATFORM_ARCHITECTURE.md) and [Data and API contracts](DATA_API.md) are proposals.

## Approved Android direction: Kotlin and Jetpack Compose

**Future Android implementation must use Kotlin with Jetpack Compose for native application screens.** The user explicitly selected this direction on 26 November 2026. It supersedes the prototype's WebView UI architecture for subsequent Android product work; see decision D-13 in [Decisions](DECISIONS.md).

This decision is documentation only for now. Do not add Kotlin source files, Compose dependencies or Kotlin/Compose Gradle configuration until a later user instruction authorises Android implementation. The existing Java/WebView app remains the runnable prototype; no Compose migration has been implemented or verified.

- Implement Android screens, navigation, accessibility, lifecycle state and permission onboarding natively in Kotlin/Compose. The product UI must not use a WebView to render the browser app.
- Preserve the design language in [DESIGN.md](../DESIGN.md): typography, colours, spacing, illustrations, labels, five primary destinations and interaction states. Browser and Android implement that specification separately.
- Keep the browser's HTML/CSS/JavaScript client and Node backend. Both clients use the same service contracts and retain server-enforced roles, family isolation and agreement rules.
- Keep capture, notifications, secure storage and the encrypted queue within native Android boundaries. Existing Java implementations are the compatibility baseline; any reuse or gradual Kotlin migration must preserve participation checks and queue behaviour.
- During future implementation, select compatible Kotlin/Compose/build-tool versions together and verify native screens and services on a device. The existing WebView APK build and browser checks are evidence for the prototype only.

## Current prototype implementation

The current prototype bundles the responsive browser UI in an Android WebView. Android Java handles accessibility, notifications, encrypted storage and networking. This UI reuse was chosen for the earlier academic prototype deadline. Future Android UI work follows the Kotlin/Compose direction above. The modular Node backend remains the service architecture.

Native files are served only from `https://appassets.androidplatform.net` by an allowlisted request interceptor. Navigation to other origins is blocked, file access is off, and the JavaScript bridge is never exposed to external web content. Native networking uses a user-configured server origin, no redirects and bearer credentials. Debug builds allow HTTP solely for local demonstration; release builds require HTTPS.

## Data flow

```mermaid
flowchart LR
    Screen[Supported active Android screen] --> Capture[Accessibility text / optional image]
    Capture --> Gate[Role + permission + consent lease]
    Gate --> Queue[Keystore AES-GCM queue]
    Queue --> Recheck[Server consent revalidation]
    Recheck --> Analyze[Node classifier / cloud model]
    Analyze --> Filter[Fixed category and advice vocabulary]
    Filter --> DB[(SQLite summaries)]
    DB --> Parent[Paired parent dashboard]
    Filter --> Teen[Teen guidance / notification]
```

The browser demo bypasses capture, queue and network inference: it runs the same trained text model in memory over synthetic examples. Images require a live paired family and configured cloud provider. The Android capture path does not use the browser classifier offline; it queues content for later server inference.

## Permission and processing state machine

`unpaired → parent paired → agreement pending → both approved → active`

- A policy change increments `revision` and resets both approvals.
- A stale approval revision is rejected with HTTP 409.
- Either role can pause. Resuming does not restore missing approvals.
- Either role can withdraw its approval. Android discards its pending queue on sync when approval is absent or revision changes.
- Server checks permission after receiving the upload and again after the asynchronous provider call, before storing results. An internal persisted permission counter advances on pause or withdrawal. Unfinished retry keys are bound to their original revision and permission counter in SQLite, so resuming or reapproving cannot revive a cancelled request, including a later native retry. These counters are separate from device telemetry.
- Analysis rejects a supplied capture `revision` that differs from the current agreement, including retries. Android queue entries already supply this field; browser example checks can omit it and use the agreement current when the request starts.
- Offline devices cannot instantly observe remote changes. A maximum 24-hour cached consent lease permits local encrypted capture; uploads always revalidate. This is a documented privacy tradeoff, not immediate remote revocation.
- Deleting the family invalidates both tokens. Android clears its queue when it next receives a 401. An offline device may retain encrypted content until then or until queue expiry.

## ML pipeline

1. Normalize text to lowercase; extract Latin/digit/Devanagari tokens.
2. Form unigrams and adjacent bigrams; retain the training vocabulary.
3. Compute multinomial Naive Bayes log scores with Laplace smoothing and class priors.
4. Estimate the first/second score margin and vocabulary coverage.
5. Abstain when coverage or margin is low; fuse supported rule signals with the learned prediction. Conflicting evidence lowers confidence.
6. Map the result onto fixed category summaries and age-neutral safety guidance.

The cloud path sends text and optional image to `generateContent` with an untrusted-data instruction and JSON response request. It accepts only enumerated categories, confidence labels and allowlisted generic evidence tags. Shared events discard even these tags. Cloud-generated explanations are never persisted or displayed to a parent.

The model is single-label. It can miss overlapping risks, negation, slang, context across messages and regional languages. No longitudinal conversation profiling is implemented. See the model card for measured errors.

## Persistence

| Store | Contents | Boundary |
|---|---|---|
| Android private preferences | Encrypted bearer token; encrypted pending text/images; cached generic family state | Backup disabled; key in Android Keystore |
| Browser account cookie | Opaque parent session credential | HttpOnly, SameSite=Strict; server stores only a hash; 7-day expiry and explicit revocation |
| Browser local storage | Legacy demo-created bearer session and server preference | Account sign-in removes the legacy browser credential; protect profiles using the older flow |
| Browser demo memory | Synthetic examples and demo agreement | Reset when reloaded |
| SQLite families | Hashed session tokens, hashed short-lived pairing code, age band, policy and approvals | No names, DOB or identity documents |
| SQLite accounts/sessions | Username, salted password hash, recovery-code hash, hashed expiring session credentials and account/family link | No contact address or identity documents; codes shown only at creation/recovery |
| SQLite events | Enumerated classifications, fixed advice, confidence, timestamp and family-scoped retry hash | No screenshots, text, app package or user-defined source string in new records |
| SQLite unfinished analysis requests | Family-scoped retry hash, original revision and permission counter | No source content or raw retry ID; successful checks remove the binding; other bindings remain until family deletion to prevent cancelled retries |
| Cloud provider | Submitted source text/image | External provider terms; not controlled by local deletion |

The queue stores up to 25 entries for up to 24 hours; the oldest is dropped when full. Android retries at most three entries every 30 seconds and pauses retry while another batch is active. A successful response removes the entry. Entries carry stable `requestId` values; the server hashes them with the family ID for the database uniqueness constraint. Client-supplied retry IDs never accompany shared summaries or exports, including older payloads. Legacy database rows remain retryable using their original IDs; those previously stored IDs expire with their events and are not retrospectively erased from SQLite pages or backups. A policy revision change clears queued content rather than reusing consent.

Android retains analysis error responses in its queue. The server rejects a retry whose unfinished binding belongs to an interrupted participation state before calling the provider or creating a summary. These bindings survive server restart, summary deletion and event expiry; family deletion removes them. Fresh checks use a new request ID. This does not change native retry scheduling or immediate offline revocation: the existing queue may retain a rejected entry until it is cleared or expires.

Server events expire after seven days, with cleanup on state requests and every minute while running. SQLite deletion is logical deletion and not a certified forensic wipe. Application logs do not include request content or credentials. SQLite files use the OS account boundary; at-rest disk encryption is a deployment responsibility.

## API

All paths are relative to the local server. Native and legacy demonstration sessions use `Authorization: Bearer <token>`. Signed-in parents use a cookie with server-derived parent/family scope; writes also require same-origin and CSRF checks. Request/response bodies are JSON. The UI is served from the same Node process. Native networking is independent of browser CORS. Account routes are listed in [Implementation](IMPLEMENTATION.md#identity-storage-and-http-contract).

| Method | Route | Role / purpose |
|---|---|---|
| GET | `/api/health` | Public engine and version, no credentials |
| POST | `/api/families` | Create teen session; body `{age:"13–15"}` or `"16–17"`; returns token and pairing code |
| POST | `/api/pair` | Exchange one-time code for a legacy parent token or bind the signed-in parent account |
| GET | `/api/state` | Either role; pairing status (`parentPaired`), current agreement and at most 100 recent shared events |
| POST | `/api/policy` | Either role; `revision`, `cloudAnalysis`, `visualAnalysis`; resets approvals |
| POST | `/api/consent` | Current role; `revision`, `approve` |
| POST | `/api/pause` | Either role; `paused` |
| POST | `/api/analysis` | Teen only; requires both approvals and unpaused state; `text`, optional `image:{mimeType,data}`, `requestId`, optional capture `revision` (must match if supplied) |
| POST | `/api/events/:id/review` | Parent only; `{reviewed:true}` marks a family summary reviewed; `{reviewed:false}` undoes it |
| DELETE | `/api/events` | Either role; delete family summaries |
| DELETE | `/api/family` | Either role; delete summaries, revoke legacy family credentials and remove the parent account's relationship; account sign-ins remain valid |

Review status is stored in the existing event payload (`status: "new"` or `"reviewed"`). Both sessions see the updated status on refresh. Review actions are scoped to the authenticated family, and another family receives HTTP 404. Reviewing a summary does not resolve a concern or change consent. Demo reviews stay in memory and reset on reload. The parent UI uses plain-language display names while retaining the original API categories and labels.

The dashboard distinguishes agreement approval, paused checks, connection errors, and locally observed Android service status. A parent browser cannot verify the teen’s Android permissions; it directs the family to check the teen’s phone.

Limits: 12,000 text characters; 2.5 MB JSON body; image base64 maximum 2 million characters; 40 requests/IP/minute; 12 inference requests/family/minute; five create/pair attempts/IP/minute. Limits are in-memory and intended for a single development process. Pairing is a demonstration association, not proof of guardianship.

Example privacy-filtered event:

```json
{
  "category": "privacy",
  "label": "Privacy exposure",
  "confidence": "medium",
  "summary": "A request may expose personal information or account access.",
  "source": "Screen text",
  "engine": "local_ml",
  "signals": [],
  "uncertain": false
}
```

Confidence is ordinal evidence strength for local inference or model self-assessment for cloud inference. Neither is calibrated. All flagged and uncertain checks become shared events. Even clear checks have generic summary events in this pilot, so timestamps can reveal approximate activity; minimise or aggregate these before production.

## Platform limitations

Accessibility reads only exposed, visible nodes in the active screen. Custom canvas UIs and some WebViews omit text. It cannot inspect all background apps. Screenshot APIs can reject secure windows. Password nodes cause the entire candidate sample to be skipped, but ordinary text fields can still contain private information. Package-name exclusions for banking, password managers, settings and keyboards are heuristic, not comprehensive. There is no guarantee of sanitising source content before cloud processing.

Notifications are required for capture, and the service has a visible persistent notification while enabled. Android battery settings and OEM restrictions may interrupt monitoring. Parent dashboards update only while open, by polling; delivery is not a guaranteed emergency channel.

## Primary implementation references

- [Android accessibility services](https://developer.android.com/guide/topics/ui/accessibility/service)
- [AccessibilityService screenshot and window APIs](https://developer.android.com/reference/android/accessibilityservice/AccessibilityService)
- [Android Gradle plugin 8.9 requirements](https://developer.android.com/build/releases/agp-8-9-0-release-notes)
- [Gemini generateContent reference](https://ai.google.dev/api/generate-content)
- [Mozilla BiDi connection guide](https://developer.mozilla.org/en-US/docs/Web/WebDriver/How_to/Create_BiDi_connection)

## Guided onboarding and native parent account support — 8 December 2026

The current shared client now shows introduction, role selection, role-specific
connection, independent agreement approval, teen permission steps and explicit
completion before the application shell. An account or teen credential resumes
against server state. A family-scoped local completion flag controls the entry
presentation only; it never grants approval or capture. A pairing code and its
expiry remain in session storage for reloads within the same browser session.
Losing that code after process termination requires explicit disconnect and
restart of an unused session; automatic invitation renewal is not implemented.

The existing Java bridge now allowlists account routes under `/api/v1`, stores
parent cookies and CSRF values encrypted in private preferences, and supplies
the configured service Origin for account writes. Bearer teen credentials and
parent cookies remain separate; changing service origin removes the cached
account credentials. Server responses retain their HTTP status across the
bridge, allowing session-expiry recovery. Redirects and external WebView
navigation remain blocked. No Kotlin/Compose migration is introduced here.

Notification permission is requested from its explained teen setup step,
rather than automatically on launch. Local status includes notification
availability; the app rereads status on return from Android settings. Explicit
limited-use completion does not enable missing permissions or change the
native capture gate. Parents never receive phone capture prompts.

## Scrolling break heuristic — 8 December 2026

The existing accessibility service additionally subscribes to TYPE_VIEW_SCROLLED.
`ScrollSession.java` implements a monotonic, in-memory timing rule: 10 minutes,
at least 60 motion events debounced to one per second, idle reset at 60 seconds,
and a 30-minute reminder cooldown. Active-window identity and password checks
precede counting. Scrolling requires existing teen capture eligibility plus
`policy.scrollAnalysis`; toggling it resets both approvals. The new setting is
also present in onboarding's agreement and the normal Agreement screen.

`POST /api/analysis` accepts an alternative teen-only body with `kind:"scroll"`
and `scroll:{durationMs,events}`, without `text` or `image`. Supported bounds are
600000–86400000 ms and 60–200000 integer events. This path checks the current
scrolling setting and existing revision/permission/retry guards, bypasses cloud
inference and creates fixed low-confidence `doomscrolling` guidance. Metrics are
client observations, not attested device telemetry. They never accompany parent
summaries or exports. Content/cloud classification cannot manufacture this
category. No schema migration or trained-model change was needed.

Some apps emit no motion deltas or accessibility scrolling events. Automated
scrolls can resemble gestures. It does not detect emotional state, feed topics,
background usage or all forms of prolonged screen time. App switches/breaks
reset the rule; a process restart resets its cooldown. Native capture acceptance
still requires a supported physical-device session.
