# Kavach app and platform blueprint

Draft · 26 November 2026.

Kavach is moving from a working academic prototype toward a persistent parent-and-teen app with a supporting service. The intended experience is a family space where people understand what is shared, review possible online concerns and retain control over participation. The current browser design is the visual foundation for both web and Android.

The user has authorised starting the listed implementation phases. This blueprint retains the target direction; [Implementation](IMPLEMENTATION.md) distinguishes delivered slices from planned work. It does not establish final hosted scope or authorise a launch. Unresolved choices and working local defaults are collected in [Decisions](DECISIONS.md).

## Start here

| Document | Question it answers |
| --- | --- |
| [Product requirements](PRODUCT.md) | Who is it for, what should the first app do, and what counts as working? |
| [User journeys and screens](USER_FLOWS.md) | How do parents and teens join, connect, review, pause and recover? |
| [Platform architecture](PLATFORM_ARCHITECTURE.md) | How should clients, accounts, policy, analysis and operations fit together? |
| [Data and API contracts](DATA_API.md) | What is stored, who can access it, and what are the proposed service boundaries? |
| [Delivery roadmap](ROADMAP.md) | What should be built first, and what evidence is needed before the next phase? |
| [Decisions](DECISIONS.md) | What is carried forward, what is provisional, and what needs product direction? |
| [Implementation record](IMPLEMENTATION.md) | Which phases have started, which contracts exist, and what remains? |

The existing [architecture](ARCHITECTURE.md) describes implemented code and routes. [DESIGN.md](../DESIGN.md) describes the shared visual system. [Verification](VERIFICATION.md) records observed results. The platform proposals below do not supersede those implementation records.

## Current foundation and remaining work

| Area | Current foundation | Platform work proposed |
| --- | --- | --- |
| Browser app | Shared design, welcome/empty states, durable parent accounts, recovery and session management | Full relationship/device onboarding and remaining lifecycle flows |
| Android | Java WebView prototype, shared assets, capture/queue source; debug APK compilation verified | Approved Kotlin/Jetpack Compose native UI migration, currently documentation only; physical-device evidence and release hardening |
| Family connection | One parent/teen code exchange; signed-in parent account reconnects to its family | Invitation renewal/cancellation, explicit device binding and replacement flows |
| Participation | Revisioned agreement, separate approvals, pause and withdrawal | Per-teen agreement records, recovery/replacement rules and lifecycle audit |
| Safety summaries | Generic categories/advice, uncertainty and persistent parent review/undo | Bounded pagination, consistent review conflicts and reliable cross-device updates |
| Analysis | Synthetic text classifier; optional cloud integration | Independent quality evaluation, explicit capability routing and operational controls |
| Delivery | Open dashboards poll every 15 seconds | Optional private push notifications with retries and delivery state |
| Persistence | Versioned SQLite migrations, accounts, expiring sessions, families and events | Device, membership and lifecycle records for later slices |
| Service operation | Local Node process and automated tests | Isolated environments, deployment, backup/restore, observability and support procedures |

Browser flows have been tested. Android capture and actual provider inference remain unverified as recorded in [Verification](VERIFICATION.md). A visual prototype becoming more complete does not establish a deployable monitoring service.

## Working product assumptions

- The first product serves parents and teens directly, with Android as the supported capture client and the browser as a parent dashboard and review environment.
- The existing India-first context and 13–17 age bands remain planning assumptions until the audience and launch scope are confirmed.
- The initial candidate release supports one parent and one teen per family. The data model anticipates additional members, but additional guardians and siblings are not implicit first-release commitments.
- Parents continue to receive generic summaries and fixed guidance. The proposed service does not expose private transcripts, source images or app identities to parents or support staff.
- All supported concern summaries, including uncertain findings, remain shared under the existing policy. Whether that is suitable for a real deployment remains a product and safeguarding decision.
- Browser and Android reuse the same design tokens, typography, illustrations, navigation labels and content vocabulary. Platform-specific permissions and account mechanics may differ.
- Development and evaluation use synthetic content until the requirements for any real-data pilot have been resolved.

## Candidate first release

A parent can sign in, establish a family connection with a teen, see setup and agreement status, review a generic summary and manage connected sessions. The teen has a visible participation space, approves their own agreement, receives guidance and can pause or withdraw. The service keeps credentials, family data and device state separate and handles retries, session revocation and deletion predictably.

An Android check becomes part of that release only after supported device behaviour is demonstrated. Account-backed browser flows can be developed and reviewed with synthetic submissions first. Optional screen-image processing and push delivery have separate acceptance gates.

## Documentation and implementation workflow

1. Refine the open decisions against the user's next instructions. Record a choice and its consequences rather than silently editing an assumption into a requirement.
2. Keep product requirements, affected user journeys, data contracts and milestone acceptance criteria consistent.
3. Implement an end-to-end slice with its failure states. Avoid building every screen before the account or permission behavior underneath it exists.
4. Update the implemented architecture and verification record only when code and checks support the claim.

Requirement IDs in these documents connect proposed behavior to delivery evidence. They are planning references, not claims that the features already exist. No hosting, identity provider, notification vendor, paid account or public deployment is selected by this draft.
