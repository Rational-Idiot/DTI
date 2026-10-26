# Kavach product and platform decisions

Draft · 26 November 2026 · [Blueprint](PLATFORM.md).

The user requested documentation before the next app/platform implementation and will provide clearer product instructions. The choices below make assumptions visible so they can be refined without silently becoming commitments.

## Direction established in this conversation

| Direction | Consequence |
| --- | --- |
| Flesh out docs before the next platform build | Product, journeys, contracts and milestone evidence precede new feature implementation |
| Browser-first visual review | Android build/device work remains a distinct verification step |
| Same design language across browser and Android | Reuse shared tokens, fonts, illustrations, labels and component behavior |
| Parent navigation must be easy and professional | Keep the five-destination shell and readable task-focused flows |
| The initial design needed more character | Retain the applied deep teal Home panel, Poppins headings, illustrated Guides and mint setup steps as the present visual baseline |

The prototype's minimal parent summaries, separate roles and shared participation controls are existing product constraints carried into the draft. That carry-forward is not a claim that they have been approved for real child-data deployment.

## Decisions needing clearer direction

| ID | Decision | Working proposal | Why it matters |
| --- | --- | --- | --- |
| D-01 | Audience, purpose and first-release geography | Continue the parent/teen, India-first context with synthetic testing initially | Determines onboarding, age handling, support and deployment assessment |
| D-02 | First-release clients and priority | Android teen client and parent web dashboard; keep shared UI | Avoids promising unsupported iOS/background capture or rebuilding every client at once |
| D-03 | Identity and recovery | Durable parent account; minimal teen identity; authentication provider/method unselected | Determines sessions, contact data, sign-in screens, abuse controls and account recovery |
| D-04 | Family structure and connection order | One parent/one teen initially; parent-first invitation proposed, teen-first alternative retained | Current demo is teen-first; multiple guardians/teens change visibility and approval rules |
| D-05 | Replacement device and offline lease | Explicit re-pairing and fresh participation confirmation; reassess the current 24-hour lease | Prevents recovered adult credentials or an old phone from silently restoring capture |
| D-06 | Persistence, hosting and operating budget | Modular Node service plus relational persistence; provider/region/database choice pending | Determines migration, backups, secret handling, deployment and cost |
| D-07 | Leaving, deletion and export rights | Preserve current either-role shared-data controls until an explicit replacement policy exists | Family deletion, self-account deletion, orphaned families and offline cleanup need different consequences |
| D-08 | Notifications and delivery expectations | Optional generic push after core flows; keep open-app updates | Requires opt-in, provider selection, lock-screen privacy, retry and realistic delay expectations |
| D-09 | Capture capabilities and device status | Validate supported Android text first; status is timestamped self-report; images separately gated | Sets permission flow, capture lease, freshness and accurate dashboard language |
| D-10 | Model/provider and quality acceptance | Keep current classifier as a synthetic baseline; no product accuracy claim | Determines permitted cloud routing, independent evaluation, provider terms and cost limits |
| D-11 | Support, safeguarding and real-data readiness | Synthetic adult review first; operator responsibilities and escalation process pending | A production support promise needs real staffing and a response procedure |
| D-12 | Commercial scope and later platforms | No billing, school portal, location tools or iOS capture in the candidate first release | Avoids building unrelated flows without a product decision |

These are open decisions, not permission questions waiting for an answer in the current turn. Independent documentation work can proceed. Dependent implementation must use the user's later direction and record the choice.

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
| Pending | No new platform choices confirmed | 26 November 2026 | Await clearer instructions; keep the proposals explicit | Product, journeys, architecture, data/API and roadmap |

Do not rewrite the implemented [Architecture](ARCHITECTURE.md) or claim new checks in [Verification](VERIFICATION.md) until code and evidence support the corresponding change.
