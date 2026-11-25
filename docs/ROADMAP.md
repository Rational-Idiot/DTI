# Kavach delivery roadmap

Active implementation · 26 November 2026 · [Blueprint](PLATFORM.md) · [Implementation record](IMPLEMENTATION.md).

Build the platform through end-to-end slices with visible acceptance evidence. This sequence has dependencies rather than calendar promises; estimates need the user's scope decisions, available devices and deployment constraints.

## Milestones

| Phase | Deliverable | Dependencies | Exit evidence |
| --- | --- | --- | --- |
| M0 Product direction | Refined first-release scope and resolved foundational choices | User's clearer instructions; D-01 through D-07 | Product, journeys and contracts agree; deferred capabilities are explicit |
| M1 Client baseline | Browser design review and Android build/device baseline | Existing implementation; agreed synthetic testing | Browser accepted; APK compilation recorded; install, permissions, supported capture, pause and queue checks observed on a named device |
| M2 Identity and connection | Account/session lifecycle plus one parent/teen family connection | M0 identity, membership and recovery rules | P-01–P-03 pass in isolated clients; rejected invites, sign-out, revocation and recovery cannot change roles |
| M3 Participation and family state | Versioned agreements, device binding and factual setup states | M1/M2; lease and replacement rules | P-04–P-06/P-09 pass online and through stale/offline/replacement cases |
| M4 Summary pipeline | Eligible submissions, fixed results, review, pagination and retry invariants | M3; model/provider capability decisions | P-07/P-08/P-10/P-13 pass across devices, including duplicate submissions and consent/deletion races |
| M5 Service operations | Hosted staging, deletion/export, restore, diagnostics and support boundaries | Earlier data/identity contracts; D-06/D-07/D-11 | P-11/P-14 pass; staged rollback/restore and lifecycle evidence recorded |
| M6 Optional delivery and pilot | Generic push, then an eligible limited pilot | D-08; all relevant technical, safeguarding and deployment decisions | Notification privacy/retry verified; pilot entry criteria satisfied and responsibility assigned |

The user has now requested implementation in this sequence. M0 working defaults and their limits are recorded in [Decisions](DECISIONS.md). M1 compilation and the first browser/account slice of M2 are implemented; M1 device acceptance and the remaining M2 invitation/device lifecycle work are open. M3–M6 remain planned. Successful browser checks do not close a native-device gate.

Android direction update (D-13): future Android implementation uses Kotlin with Jetpack Compose and preserves the browser's design language through native components. The user has requested documentation only at this point; do not start Kotlin sources or Compose build setup yet. When implementation is requested, the Compose client needs its own build and device baseline. Existing M1 APK evidence covers the Java/WebView prototype.

## Current progress

| Phase | Recorded progress | Remaining gate |
| --- | --- | --- |
| M0 | Shared design and synthetic scope retained; local identity and teen-first connection defaults recorded | Refine production/product choices when clearer instructions arrive |
| M1 | Shared UI synced; debug APK builds with Gradle 8.14.8, JDK 21, API 35; browser regression suite passes | User's phone is not connected; installation, permissions, capture and queue observations remain pending |
| M2 | Parent registration, sign-in/out, recovery, expiring/revocable sessions, empty Home and account-backed teen-code pairing | Invitation renewal/cancellation, explicit relationship confirmation, native account/replacement flows and full phase acceptance |
| M3–M6 | Existing prototype agreement/summary behavior retained | Implement the listed platform slices in order; no hosted or push rollout started |

## Suggested implementation slices

### Account and empty family

Implement sign-in/create-account/sign-out, a real empty Home, session expiry and an account settings section. Persist no synthetic demo activity into that account. Add the chosen identity adapter without binding domain logic to its user interface.

Done when a real test identity works in a second isolated browser, revoked sessions fail and no family role can be supplied by the client. Requirements: P-01, P-02, P-12.

### Invitation and connected family

Implement issuance, explicit acceptance, expiry, cancellation and relationship state in both clients. The connected state must lead to pending Agreement, not active capture.

Done when a wrong/used/expired invitation cannot establish access, and family resources remain isolated. Requirements: P-03, P-06.

### Agreement and device eligibility

Implement the current-revision contract, independent approvals, pause/withdraw and explicit device binding. Connect native local permission checks to factual setup indicators.

Done when a policy change or revoked device stops new server processing, stale approvals fail and a parent browser distinguishes a remote self-report from a local observation. Requirements: P-04–P-06, P-09.

### One checked sample through review

Submit a synthetic example from an eligible teen session/device, commit only the generic result, retrieve it on the parent client and mark/undo review. Then exercise retries and interruptions.

Done when no raw private marker reaches storage, logs, parent views or exports; duplicate retries create one result; conflicting policy/deletion changes discard in-flight work. Requirements: P-07, P-08, P-10, P-13.

### Lifecycle and operation

Add bounded retention jobs, eligible exports, deletion progress, generic notification outbox and limited operational diagnostics. Deploy staging separately from any production environment.

Done when online access is revoked promptly, pending deliveries are reconciled, restore tests respect deletion rules and staff permissions are demonstrated. Requirements: P-11, P-14. Push remains P-15 with its own gate.

## Verification strategy

| Layer | Evidence to retain |
| --- | --- |
| Domain/API | Family isolation, session/device revocation, approval versioning, bounded inputs, idempotency and transaction races |
| Browser | Real isolated identities, entry/empty/error states, keyboard dialogs, enlarged text, all five destinations and narrow layouts |
| Android | Actual install/startup, local fonts/assets, permission changes, visible notifications, supported capture, offline retry and replacement/revocation |
| Analysis | Frozen evaluation data, errors and uncertainty by supported task/language; provider failure and constrained-output tests |
| Operations | Deployment/rollback, migration compatibility, restore, deletion/outbox reconciliation and redacted diagnostics |
| Usability | Completion, misunderstandings and wrong turns in synthetic parent/teen scenarios, with appropriate study conditions |

Tests should prove behavior rather than duplicate implementation details. Update [Verification](VERIFICATION.md) with observed commands, environment and limits. A mocked provider, source-code review or successful browser flow cannot stand in for a physical-device or live-provider result.

## Pilot and release readiness

Before any proposed real child-data pilot, resolve audience/age scope, relationship verification, participant safety, legal/provider handling and the evaluation process already identified in [Privacy](PRIVACY.md). This roadmap does not conclude that the current monitoring concept is authorised.

A technical release also needs a named operational owner, versioned client/API compatibility, real deletion timelines, capacity/cost observations and a working incident path. A synthetic adult review can validate usability and reliability without making a real-data launch decision.

## Completion record for each slice

Record requirement IDs, changed contracts, user-visible behavior, tested failure paths and remaining gaps. Link screenshots or device observations when they support the result. Record a decision change before using it to expand scope. Keep the academic reports as historical deliverables unless a separate update is requested.
