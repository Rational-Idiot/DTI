# Kavach platform architecture

Draft target architecture · 26 November 2026 · [Blueprint](PLATFORM.md).

The platform uses separate browser and native Android interfaces with the same design language and service contracts. **Android will use Kotlin with Jetpack Compose**, as explicitly selected by the user in D-13. The existing Node service evolves into a modular backend with explicit identity, membership, device and participation boundaries. Start with one deployable service and a relational store.

This is a target design. The current WebView, Node and SQLite implementation is described in [Architecture](ARCHITECTURE.md). No hosting provider, identity vendor, database replacement or notification service is selected here.

The Kotlin/Compose direction is approved, but implementation is deferred by the user's current instruction. No Kotlin files, Compose dependencies or build configuration are added at this stage. The existing Java/WebView APK remains the prototype baseline.

The local identity/session module and forward SQLite migrations are now implemented. Parent browsers can reconnect to an account-linked family; explicit membership/device records, outbox and operational modules below remain target work. See [Implementation](IMPLEMENTATION.md) for the concrete boundary.

## System boundaries

```mermaid
flowchart LR
    Web[Parent browser and family UI] --> API[Authenticated API]
    Teen[Teen Android app] --> API
    API --> Identity[Identity and sessions]
    API --> Family[Family membership and invitations]
    API --> Policy[Agreement and permission checks]
    Policy --> Analysis[Transient source processing]
    Analysis --> Provider[Optional allowed provider]
    Analysis --> Fixed[Fixed generic result mapping]
    Fixed --> Store[(Relational application store)]
    Store --> Delivery[Generic notification outbox]
    Delivery --> Push[Optional push adapter]
    Store --> API
    Support[Limited operator console] --> Admin[Separate operator authorization]
    Admin --> API
```

Only the permitted source-processing path receives submitted text or images. The application store, outbox and support views receive generic results or operational metadata. The outbox is not a queue of source screenshots or conversations.

## Client responsibilities

| Client | Responsibility | Must not assume |
| --- | --- | --- |
| Browser UI | Web navigation, account/family screens, readable state, review controls and Guides | An approval means monitoring is running; a missing response means zero concerns |
| Android UI, planned Kotlin/Compose | Native screens, navigation, accessible state, permission onboarding and participation controls using the shared design specification | Browser layout/code reuse supplies a native Android experience or has verified device behaviour |
| Android platform services | Secure local credentials, local permissions, capture, bounded encrypted queue and platform notifications; currently Java | The server can instantly revoke an offline cached lease or inspect every screen |
| Browser live session | Account-backed review and permitted family actions | Browser access supplies cross-app capture or a native device permission observation |
| Demo | Synthetic examples isolated from live identities and data | Demo approvals or generated summaries establish a real relationship |

Keep one design specification, including typography, colours, spacing, illustrations, labels and the five primary destinations. The browser implements it with HTML/CSS/JavaScript; Android will implement it with Kotlin/Compose themes and components. Native UI connects to Android state and service boundaries without a JavaScript bridge.

The existing prototype still exposes native functionality through its trusted WebView bridge. Preserve its origin and path allowlists while that prototype remains in use. Those bridge constraints describe current compatibility work, not the target Compose rendering architecture.

## Backend modules

| Module | Owns |
| --- | --- |
| Identity | Account enrollment, recovery integration, sessions, credential rotation and revocation |
| Families | Family/member relationships, invitations and membership changes |
| Devices | Device bindings, credential state, reported capabilities and freshness |
| Agreement | Immutable revisions, independent approvals, pause and policy generation |
| Analysis | Authorization, idempotency, capability routing, transient processing and output validation |
| Summaries | Generic result retrieval, filters, pagination, shared review state and exports |
| Lifecycle | Deletion requests, revocation, cleanup and retention |
| Delivery | Generic notifications, subscriptions, retry and deduplication |
| Operations | Bounded diagnostics, audited staff access and service configuration |

Domain modules should call an explicit policy layer rather than duplicate role checks in each endpoint. Keep database access within these boundaries and use migrations. A relational store is the proposed persistence model; whether to retain SQLite during early development or move to a managed database is decision D-06.

## Identity and authorization

An account represents a sign-in identity. Membership represents a person's role in a family. A device binding represents an installation acting for a member. These are different records; a client cannot set its authority by posting a role string.

Proposed browser sessions use secure, HTTP-only cookies with appropriate cross-site request protection. Proposed native sessions use short-lived access credentials with revocable rotating renewal credentials stored using the native secure-storage boundary. Exact lifetime, recovery method and identity-provider integration remain D-03.

Each operation checks the authenticated principal, active session, family/member scope, resource ownership and required role. Capture submissions additionally check the bound teen device, current agreement, capture lease and supported capability. Operators use separate authentication and permissions; staff access is not a parent role.

A family membership check must cover list queries, details, exports, notifications and cached updates, not only writes. A client-provided family or teen ID is a lookup parameter, never authorization.

## Agreement and device status

Agreement belongs to the teen relationship being processed. Each revision is immutable, with distinct parent and teen approvals. Policy update, revocation and pause are server-enforced state transitions. Authorization is checked before source processing and again before a result is committed.

Do not flatten eligibility into a single `protected` flag. Model these facts separately:

- Account/session and membership are valid.
- The intended family connection exists.
- The current revision has both approvals and is unpaused.
- This capture device has a current binding and lease.
- Required local permissions/capabilities were reported, with an observation time.
- The latest server communication succeeded, with a timestamp.

A remote device report is self-reported evidence from that installation, not independent proof of complete monitoring. Freshness and upload cadence must be chosen in D-09. Stale reports become unknown/stale in the parent UI rather than remaining green indefinitely.

Retain server receipt time separately from device observation time and reject stale/replayed status versions. A delayed “enabled” report cannot revive a revoked binding or override a newer pause.

## Source processing and reliable delivery

Preserve the current boundary that raw source content is not stored on the server. In the proposed first architecture, source processing stays within a bounded request and memory lifetime. A durable outbox contains generic result-delivery metadata only.

1. Authenticate the submitting session/device and check the current revision, generation and permitted modality.
2. Claim an idempotency record with a bounded processing lease. Retain no source payload in that record.
3. Run permitted local/server-local text inference or the explicitly enabled provider within a timeout.
4. Validate the result against the fixed category vocabulary and map it to generic guidance.
5. Recheck policy, generation, membership and device authorization.
6. Commit the generic summary and delivery-outbox entry atomically.
7. Return the generic result. The device removes its pending entry only after a definitive acknowledged result or rejection requiring purge.

If the request or process fails, the device keeps its encrypted source payload within the agreed queue bounds and retries with the same request ID. A crashed in-progress metadata lease can expire without losing a server-persisted payload because none exists. At most one generic result is committed for the submission key.

Durable background inference with raw payloads would require a different retention and consent design; it is not hidden inside the term “job queue”. Such a change requires a recorded decision before implementation.

## Notification and update model

The current app polls while open. Keep that path available while introducing an optional generic notification adapter. A push notification carries a notification identifier and a non-sensitive indication that a summary is available. It does not carry source text, a category accusation or an approval.

Outbox workers support bounded retry and at-least-once delivery. Consumers deduplicate notification IDs. Fetching the result still requires a current authorized session. Revoked membership or devices cancel pending delivery where possible; already delivered notifications do not grant continuing access.

Do not commit to sockets, server-sent events or a specific push vendor until the delivery needs and operational cost are understood. Eventual UI updates must not disturb form edits or keyboard focus.

## Deployment and operations

| Concern | Proposed requirement before a controlled release |
| --- | --- |
| Environments | Separate development, test, staging and production credentials/data; synthetic demo stays isolated |
| Network boundary | HTTPS outside local development; explicit origins and narrowly scoped native networking |
| Configuration | Server-side secrets, separate provider capability configuration, auditable changes and no secrets in client bundles |
| Storage | Migration history, restricted database access, backups with defined retention and a tested restore procedure |
| Diagnostics | Request IDs, fixed failure codes, latency and queue/outbox metadata; redact credentials and source payloads before logs/traces |
| Availability | Startup/readiness checks, bounded provider timeouts, retry limits and measured capacity |
| Release | Staged rollout, compatible client/API versions, rollback plan and controlled database migrations |
| Incident response | Named owner, safe provider/capture disablement and a process for communicating affected capability limits |
| Support | Least-privilege access, audited actions and explicit escalation for relationship/account disputes |
| Deletion | Track primary storage, delivery records, devices and backups separately; document real completion windows |

Infrastructure region, provider retention, backup timelines, availability targets, budget and staffing are decisions, not existing service guarantees. Technical settings alone do not establish a lawful child-data deployment; resolve the assessment identified in [Privacy](PRIVACY.md) before considering such a rollout.

## Migration from the prototype

Keep the current `/api/*` app working while a versioned platform contract is designed. Add migration scripts and compatibility boundaries rather than rewriting clients and persistence in one step. Existing prototype tokens are not verified accounts and must not be silently promoted into guardian identities or production approvals.

The initial migration should target synthetic records. A later migration of any real data needs explicit eligibility, retention and participation rules. Client and database rollback tests must be part of the account and policy milestones in [Roadmap](ROADMAP.md).
