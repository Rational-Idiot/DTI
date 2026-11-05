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
| D-04 | Implemented local default | 26 November 2026 | Retain teen-first, one parent/one teen pairing and separate approvals; parent account can reconnect from another browser | P-03/P-06; UF-02; Data/API and Roadmap |
| D-06 | Local foundation only | 26 November 2026 | Retain Node/SQLite; apply versioned forward migrations preserving prototype data; hosting/provider/backup choices stay open | Architecture, Implementation and Roadmap |
| D-13 | User-approved direction; implementation deferred | 26 November 2026 | Use Kotlin with Jetpack Compose for future native Android screens. Keep the same design language and service contracts; the existing Java/WebView prototype remains until migration is requested. Add no Kotlin or Compose configuration yet. | Architecture, Platform architecture, AGENTS, Design and Roadmap; P-05/P-09/P-12 |

These defaults follow the instruction to start implementation, rather than a claim that the user selected a specific authentication protocol. Username/password plus a saved code keeps teammate setup independent of email/SMS vendors. Losing both the password and recovery code currently has no supported recovery path. A hosted release can replace the identity adapter after its requirements are chosen.

D-05 device replacement is not implemented by account recovery. Recovery preserves the existing family relationship and agreement state, revokes parent browser sessions and issues no teen credential or approval. A replacement teen phone still needs the future device-binding and fresh-participation flow. D-07 remains unchanged: either existing family role can delete summaries or the family; deleting the family leaves the parent account available with an empty Home. Account deletion is future lifecycle work.

D-13 follows the user's explicit instruction to choose Kotlin/Compose and update the architecture and agent guidance without implementing Kotlin yet. The earlier WebView decision addressed prototype UI reuse. Browser/server implementation and existing native service behaviour remain the compatibility baseline. Future native implementation needs separate build and device evidence.

Keep current implementation descriptions accurate when adding approved future decisions to [Architecture](ARCHITECTURE.md). Mark planned code clearly and claim new checks in [Verification](VERIFICATION.md) only after they have run.

## D-14 — Product copy and onstage service, 8 December 2026

The user requested removal of academic branding and implementation explanations
from the app, followed by a free service for an onstage real family experience.
The interface now uses product language while preserving permission, privacy,
uncertainty and explicit example-data labels. New Android sessions open teen
setup without fabricated activity. Existing Java/WebView assets remain the
installed implementation; this step does not introduce Kotlin/Compose.

For the stage run, use a separate local Node/SQLite service exposed through a
free Cloudflare Quick Tunnel. This avoids a database migration or a hosting
account. The computer, backend and tunnel must stay running; restarting the
tunnel changes its address. This resolves D-06 for this demonstration only.
A stable hosted release, release signing and device capture acceptance remain
separate work. Render Free was considered but its sleeping instances and
nonpersistent local filesystem do not suit the current SQLite demonstration.

`KAVACH_SERVICE_ORIGIN` embeds an HTTPS origin in Android builds. Configured
builds hide the address editor; ordinary local builds retain connection setup.
The address is configuration, not a credential. Session roles and agreement
checks remain server enforced. The stage database is isolated under ignored
`artifacts/stage/data/`; no existing family data is published through it.

## D-15 — Guided first-run onboarding, 8 December 2026

Status: user-requested direction; shared-client onboarding implemented on 8 December 2026. Android build and browser evidence are recorded in Verification; device acceptance remains pending.
The user requires an introduction, then Parent/Teen selection, then guided
setup for the selected role before showing Home, review panels or setup cards.
The executable sequence and acceptance conditions are recorded in the
[guided onboarding plan](USER_FLOWS.md#guided-onboarding-plan--8-december-2026).

Retain teen-first pairing, independent approvals and server-derived roles.
Role selection is an onboarding choice, not authentication. The existing Android bridge now compiles parent account support with
encrypted cookies and CSRF values; physical-device verification remains open. Completed setup sections disappear; unfinished setup resumes
after session and participation revalidation. This plan changes P-01 and the
entry ordering of UF-01–UF-04. It does not claim implemented screens or lift
the existing Kotlin/Compose implementation boundary in D-13.

## D-16 — Exact check times in parent summaries, 8 December 2026

The user requested a timestamp or app identity to help identify an incident
when talking with the teen. Use the existing summary `created` time, displayed
with date, seconds and the viewer's timezone in the activity list and summary
detail. Label it Checked/Checked at. This is summary creation time; it does not
establish when a source message was sent or when an offline screen was seen.
Missing or invalid times show Time unavailable. No source app identity or new
capture metadata is introduced.

## D-17 — Opt-in scrolling break detection, 8 December 2026

The user requested doomscrolling detection. Implement a conservative repeated
scrolling heuristic rather than inferring mood or the meaning of viewed content.
A new `scrollAnalysis` setting defaults to disabled (including older families)
and requires a revised agreement approved by both people. Observe the teen's
supported active app only: at least 60 debounced motion-bearing scroll events
across 10 minutes, with no gap of 60 seconds. Switching apps, excluded/password
screens, loss of capture permission, screen-off observations and agreement
updates reset the session. Limit reminders to one per 30 minutes per running
service. No app blocking or shortened stage-only threshold is introduced.

The teen gets a break suggestion and the parent gets a fixed generic category,
`doomscrolling`, displayed as Possible prolonged scrolling. It is low-confidence
and remains shared as needing context. Raw scroll counts, duration, source app
and screen content are excluded from that summary. Ordinary reading and
browsing may produce the same pattern. No effectiveness or diagnosis is claimed.
