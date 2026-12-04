# Kavach product and platform decisions

Draft · 26 November 2026 · [Blueprint](PLATFORM.md).

The user requested documentation first, then authorised starting implementation in the listed phases and creating a teammate repository. The choices below distinguish working local defaults from decisions still needed for a hosted product.

## Direction established in this conversation

| Direction | Consequence |
| --- | --- |
| Flesh out docs before the next platform build | Product, journeys, contracts and milestone evidence precede new feature implementation |
| Browser-first visual review | Android build/device work remains a distinct verification step |
| Same design language across browser and Android | Reuse shared tokens, fonts, illustrations, labels and component behavior |
| Native Android in Kotlin with Jetpack Compose | Implement Android screens separately from the browser while preserving the shared design; Kotlin implementation is explicitly deferred for now |
| Parent navigation must be easy and professional | Keep the five-destination shell and readable task-focused flows |
| The initial design needed more character | Retain the applied deep teal Home panel, Poppins headings, illustrated Guides and mint setup steps as the present visual baseline |

The prototype's minimal parent summaries, separate roles and shared participation controls are existing product constraints carried into the draft. That carry-forward is not a claim that they have been approved for real child-data deployment.

## Decisions needing clearer direction

| ID | Decision | Working proposal | Why it matters |
| --- | --- | --- | --- |
| D-01 | Audience, purpose and first-release geography | Continue the parent/teen, India-first context with synthetic testing initially | Determines onboarding, age handling, support and deployment assessment |
| D-02 | First-release clients and priority | Android teen client and parent web dashboard; same design language with separate screen implementations; Android stack is selected in D-13 | Avoids promising unsupported iOS/background capture; preserves visual consistency |
| D-03 | Identity and recovery | Implemented local default: parent username/password plus a single-use recovery code; no external provider; teen retains its separate device session | Hosted identity, relationship verification and lost-code support remain open |
| D-04 | Family structure and connection order | Implemented local default: one parent/one teen; teen creates an expiring code, signed-in parent exchanges it | Parent-first invitations, renewal/cancellation and additional members remain future work |
| D-05 | Replacement device and offline lease | Explicit re-pairing and fresh participation confirmation; reassess the current 24-hour lease | Prevents recovered adult credentials or an old phone from silently restoring capture |
| D-06 | Persistence, hosting and operating budget | Modular Node service plus relational persistence; provider/region/database choice pending | Determines migration, backups, secret handling, deployment and cost |
| D-07 | Leaving, deletion and export rights | Preserve current either-role shared-data controls until an explicit replacement policy exists | Family deletion, self-account deletion, orphaned families and offline cleanup need different consequences |
| D-08 | Notifications and delivery expectations | Optional generic push after core flows; keep open-app updates | Requires opt-in, provider selection, lock-screen privacy, retry and realistic delay expectations |
| D-09 | Capture capabilities and device status | Validate supported Android text first; status is timestamped self-report; images separately gated | Sets permission flow, capture lease, freshness and accurate dashboard language |
| D-10 | Model/provider and quality acceptance | Keep current classifier as a synthetic baseline; no product accuracy claim | Determines permitted cloud routing, independent evaluation, provider terms and cost limits |
| D-11 | Support, safeguarding and real-data readiness | Synthetic adult review first; operator responsibilities and escalation process pending | A production support promise needs real staffing and a response procedure |
| D-12 | Commercial scope and later platforms | No billing, school portal, location tools or iOS capture in the candidate first release | Avoids building unrelated flows without a product decision |
| D-13 | Android implementation stack | Accepted: Kotlin with Jetpack Compose for native Android UI; documentation only until later implementation instruction | Supersedes the prototype WebView choice for future Android product work |

These are not permission questions waiting for an answer. The user authorised local implementation; D-03/D-04 use reversible defaults described below. Other open choices remain explicit and do not imply authority to select paid services, deploy publicly or begin a real-data pilot.

## Decisions to make before each milestone

| Milestone | Required decisions |
| --- | --- |
| Account/family implementation | D-01, D-02, D-03, D-04, D-05, D-07 |
| Hosted staging and durable lifecycle | D-06, D-07, D-11 |
| Android capture beyond the synthetic baseline | D-05, D-09, D-10 and applicable deployment assessment |
| Push notifications | D-08 and member/device lifecycle behavior |
| Any real-data pilot | Audience, safeguarding, provider/data handling, operational responsibility and relevant independent assessment all resolved |

An unknown decision is not resolved by a tool's default setting or a convenient SDK. Do not invent a guardian relationship, require child contact information unnecessarily, select a paid service or weaken participation merely to finish a screen.

## Change record format

For each accepted decision, add its date, status, user direction, chosen behavior, alternatives that materially affect the outcome, consequences and affected requirement/flow IDs. Mark superseded decisions and update the relevant documents together.

| Decision ID | Status | Date | Chosen behavior | Affected documents |
| --- | --- | --- | --- | --- |
| D-03 | Implemented local default | 26 November 2026 | Username/password parent identity, 7-day cookie sessions, saved single-use recovery code; recovery revokes old parent sessions and does not grant a teen role | P-01/P-02/P-12; UF-01/UF-07; Architecture and Implementation |
| D-04 | Implemented local default | 4 December 2026 | Support both parent-first invitations (issue, renew, cancel, exchange) and teen-first pairing with separate approvals; extended in v4 to support multi-parent (`intendedRole: "parent"`) and multi-teen (`purpose: "add_teen"`) memberships with per-teen agreement states | P-03/P-06/P-16; UF-02; Data/API and Roadmap |
| D-05 | Implemented local device binding | 4 December 2026 | Explicit device binding, revocation (`401` immediately), and `device_replacement` invitation flow; revoking or replacing a teen device resets teen approval (`child_ok = 0`) so fresh confirmation is required; local 24-hour prototype offline lease remains on Android | P-03/P-05/P-11; UF-07; Architecture and Implementation |
| D-06 | Local & container packaging | 4 December 2026 | Retain Node/SQLite with forward migrations (v1–v5); added `Dockerfile`, `compose.yaml` and `deploy/Caddyfile.example` for self-hosted container deployment; cloud vendor selection stays open | Architecture, Implementation and Roadmap |
| D-07 | Implemented local lifecycle controls | 4 December 2026 | Either role can export or delete summaries and delete the family; summary deletion increments `data_generation`; parent account deletion requires current password; `server/guardian.mjs` defaults to `unverified_academic` unless `GUARDIAN_VERIFY_URL` is configured | P-11/P-14; UF-08; Implementation, Privacy and Usability Protocol |
| D-08 | Generic outbox & push adapters | 4 December 2026 | Opt-in generic notification outbox (`"A family summary is ready"` with zero text/category exposure) supporting `in_app`, signed `webhook` (`PUSH_WEBHOOK_URL`) and `fcm_v1` (`FCM_PROJECT_ID`/`FCM_ACCESS_TOKEN`) adapters with bounded retries | P-15; UF-09; Implementation and Roadmap |
| D-13 | Native Kotlin/Compose scaffolded | 4 December 2026 | User authorized Kotlin/Jetpack Compose implementation; `android-compose/` implements native Compose screens, Keystore queue, `/api/v1/*` client and `KavachSafetyService` while preserving `android/` WebView prototype; compilation/device verification pending Android SDK | Architecture, Platform architecture, Implementation, Verification and Roadmap; P-05/P-09/P-12 |

These defaults follow the instruction to complete the local platform slices, rather than a claim that hosted infrastructure, external identity providers, or push vendors have been selected. Username/password plus a saved code keeps teammate setup independent of email/SMS vendors. Losing both the password and recovery code currently has no supported recovery path. A hosted release can replace the identity adapter after its requirements are chosen.

D-05 device replacement is separated from parent account recovery: recovery preserves the existing family relationship and revokes parent browser sessions without issuing a teen credential or approval, while device revocation/replacement resets teen participation confirmation until the new device connects and approves. D-07 now includes password-confirmed parent account deletion (`DELETE /api/v1/accounts/current`) alongside either-role summary and family deletion.

D-13 follows the user's explicit instruction to choose Kotlin/Compose and update the architecture and agent guidance without implementing Kotlin yet. The earlier WebView decision addressed prototype UI reuse. Browser/server implementation and existing native service behaviour remain the compatibility baseline. Future native implementation needs separate build and device evidence.

Keep current implementation descriptions accurate when adding approved future decisions to [Architecture](ARCHITECTURE.md). Mark planned code clearly and claim new checks in [Verification](VERIFICATION.md) only after they have run.
