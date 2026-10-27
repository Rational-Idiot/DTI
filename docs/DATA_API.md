# Kavach data and API contracts

Draft target contracts · 26 November 2026 · [Blueprint](PLATFORM.md).

This proposal separates sign-in identity, family membership, capture devices, participation and generic summaries. Only the account/session subset of `/api/v1` is implemented; see [Implementation](IMPLEMENTATION.md) for exact routes, payloads and the migration boundary. Family/device/agreement routes below remain proposals. Existing family routes and payloads are documented in [Architecture](ARCHITECTURE.md).

## Proposed records

| Record | Principal fields | Constraints |
| --- | --- | --- |
| Account | ID, identity-provider subject/reference, verified contact if required, lifecycle state, timestamps | Minimal identity data; authentication method remains D-03 |
| Family | ID, lifecycle state, creation time | Family scope is checked on every member/resource operation |
| Membership | ID, family ID, optional account ID, role, status, supported age band for teen | Adult memberships require an authenticated account; a teen contact address is not assumed; recovery/binding rules need D-03/D-05 |
| Invitation | ID, family ID, intended role, issuer, hashed secret, expiry, use/revocation state | Single-use exchange; no reusable session credential in an invitation |
| Device | ID, member ID, platform, installation binding, credential generation, revocation state | No advertising ID, app inventory or persistent hardware fingerprint |
| Session | ID, account or bound-device principal, family/member scope when applicable, credential hash/reference, expiry, revocation | Principal type is explicit; family role is derived server-side |
| AgreementRevision | ID, teen member ID, revision, processing choices, disclosure version, creation time | Immutable; policy updates create a new revision |
| Approval | Agreement revision ID, member ID, recorded action/time | Separate parent and teen actions; no client-selected approver |
| ParticipationState | Teen member ID, current revision, paused state, data generation, version | Versioned changes prevent stale writes; generation prevents deleted work from being recreated by old retries |
| DeviceStatus | Device ID, observation/receipt times, allowlisted permission/capability flags and reason code | Self-reported and expiring; no private screen text, source app or activity history |
| CaptureLease | Device/teen binding, revision, data generation, allowed capability, issue/expiry time, server-issued proof/reference | Short-lived cached capture eligibility; never replaces current server authorization at upload |
| CheckAttempt | Scoped request ID, teen/device ID, revision/generation, processing state, lease expiry, result reference | Metadata only; no stored raw source or unkeyed source fingerprint |
| SafetySummary | ID, teen member ID, generic category/advice version, ordinal confidence, uncertainty, creation/expiry times | No captured text, image, username, app identity, URL or provider-written explanation |
| Review | Summary ID, shared review state, parent actor ID, update time, version | One shared organizational state for the initial family; changes are not a resolution verdict |
| NotificationSubscription | Member/device reference, provider token reference, preference/revocation state | Treat delivery tokens as sensitive; never return them to another family member |
| NotificationOutbox | ID, summary/member reference, generic event type, attempts, next retry, completion state | Generic metadata; eligibility is rechecked before sending |
| LifecycleRequest | ID, actor/scope, export/deletion type, state, completion metadata | Recheck download authorization; no permanent export URL |
| AuditEvent | ID, actor type/reference, scope, fixed action/reason, time, request reference | No source content, credentials or arbitrary diagnostic text |

This is a logical schema, not SQL ready for production. Cardinality beyond one parent/one teen, exact account fields and staff permissions remain decisions. Every tenant-owned record needs enforceable foreign keys/indexes or equivalent ownership constraints.

## Relationships

```mermaid
erDiagram
    ACCOUNT o|--o{ MEMBERSHIP : signs_in_as
    FAMILY ||--|{ MEMBERSHIP : contains
    MEMBERSHIP ||--o{ DEVICE : binds
    MEMBERSHIP ||--o{ AGREEMENT_REVISION : teen_subject
    AGREEMENT_REVISION ||--o{ APPROVAL : receives
    MEMBERSHIP ||--o{ SAFETY_SUMMARY : teen_subject
    SAFETY_SUMMARY ||--o| REVIEW : has
    SAFETY_SUMMARY ||--o{ NOTIFICATION_OUTBOX : schedules
```

The optional account relationship allows a future teen device-bound identity without requiring a contact address. It does not let a parent mint a teen approval. The implementation must choose a concrete credential and recovery model before that path exists.

## Data classes and retention

| Class | Allowed handling | Retention direction |
| --- | --- | --- |
| Raw submitted source | Transient server memory; bounded encrypted queue on the teen phone; configured provider only when permitted | No server persistence; queue currently bounded to 24 hours, 25 entries and 8 MB; future limits require a recorded decision |
| Generic summaries and review state | Authorised family access with filtered, paginated retrieval | Carry forward seven-day summary retention as the working default; delete associated review state with the summary |
| Accounts and memberships | Identity and family operations only | Until removal or an explicitly defined retention requirement; no indefinite default without a policy |
| Sessions and invitations | Credential and relationship establishment | Expiry and revocation enforced; avoid retaining expired credential material unnecessarily |
| Device reports and delivery state | Setup, freshness and reliable generic delivery | Short bounded retention to be selected; never become an activity-history substitute |
| Audit and lifecycle evidence | Restricted operations and accountability | Choose purpose, fields and expiry before collection; redact private input |
| Exports and backups | Restricted access with deletion/restore handling | Explicit expiry and backup aging policy required before hosted rollout |

Provider processing is governed separately from local storage. A local deletion response cannot assert that a provider has erased submitted content. The [privacy assessment](PRIVACY.md) remains the baseline for unresolved handling questions, not a current legal certification.

## Authorization matrix

| Operation | Parent member | Teen member/device | Operator |
| --- | --- | --- | --- |
| Read eligible family state and generic summaries | Own family scope | Own family scope | No default family-content access |
| Change sharing choices, pause, withdraw own approval | Yes, within own relationship | Yes, within own relationship | No impersonation |
| Approve as the other person | No | No | No |
| Submit a synthetic example | No live parent submission | Eligible paired teen session | Isolated development fixtures only |
| Submit captured source | No | Bound teen device, policy and capability checks required | No |
| Mark reviewed or undo | Parent only | Read shared result | No default access |
| Revoke own session/device | Own identity/device scope | Own session/device scope | Defined recovery procedure only |
| Export/delete shared family summaries | Preserve current either-role behavior pending D-07 | Same | No unscoped override |
| Delete account/family or remove another member | Requires lifecycle rules in D-07 | Requires lifecycle rules in D-07 | Audited exceptional procedure, if defined |

## Proposed route groups

Local enrollment and recovery URLs are recorded under D-03 in [Implementation](IMPLEMENTATION.md). The family/device domain routes below remain provisional resource boundaries. The implemented `/api/v1/me` currently returns one optional `familyId`; it does not yet return the proposed multi-membership model.

| Method | Proposed route | Purpose |
| --- | --- | --- |
| GET | `/api/v1/me` | Current identity and available memberships |
| GET | `/api/v1/sessions` | Current identity's eligible sessions |
| DELETE | `/api/v1/sessions/:id` | Revoke an eligible session |
| POST | `/api/v1/families` | Start a family under the agreed onboarding flow |
| POST | `/api/v1/families/:id/invitations` | Issue a role-scoped invitation |
| DELETE | `/api/v1/families/:id/invitations/:inviteId` | Cancel an unused invitation |
| POST | `/api/v1/invitations/exchange` | Exchange a short-lived secret for the allowed relationship/session flow |
| GET | `/api/v1/families/:id/state` | Family/member, agreement and setup facts |
| POST | `/api/v1/families/:id/devices` | Bind an eligible installation; never infer a teen role from a body field |
| DELETE | `/api/v1/families/:id/devices/:deviceId` | Revoke an eligible device binding |
| PUT | `/api/v1/devices/:id/status` | Submit a bounded self-report from that device |
| POST | `/api/v1/devices/:id/capture-lease` | Refresh capture eligibility for the current bound teen device; only with current participation |
| GET | `/api/v1/teens/:id/agreement` | Current revision and independent approval state |
| POST | `/api/v1/teens/:id/agreement/revisions` | Create a new policy revision |
| PUT | `/api/v1/teens/:id/agreement/approval` | Record the current actor's approval or withdrawal |
| PUT | `/api/v1/teens/:id/participation` | Pause/resume with a state-version check |
| POST | `/api/v1/teens/:id/checks` | Submit an eligible example or bound-device capture |
| GET | `/api/v1/teens/:id/summaries` | Filtered/cursor-paginated generic summaries and scoped totals |
| GET | `/api/v1/teens/:id/summaries/:summaryId` | Read one eligible generic summary |
| PUT | `/api/v1/teens/:id/summaries/:summaryId/review` | Parent review/undo using an expected version |
| POST | `/api/v1/teens/:id/exports` | Request an eligible generic-summary export |
| GET | `/api/v1/lifecycle-requests/:id` | Observe an eligible export/deletion request |
| GET | `/api/v1/lifecycle-requests/:id/download` | Download an unexpired export after rechecking current authorization |
| POST | `/api/v1/teens/:id/summary-deletions` | Delete shared summaries and invalidate old submission generation |
| POST | `/api/v1/families/:id/deletions` | Start family removal under the agreed lifecycle rights |
| PUT | `/api/v1/devices/:id/notification-subscription` | Optional opt-in/update/revocation of delivery registration |

Account deletion and member-removal routes are deliberately not final until the consequences in D-07 are specified. Existing prototype routes continue to be authoritative for the running app.

## Shared protocol behavior

- Use opaque identifiers, UTC timestamps, bounded input lengths and a strict schema for each body. Do not accept arbitrary JSON as persistent family metadata.
- Browser cookie authentication needs cross-site request protection; native bearer authentication needs secure storage, expiration and revocation. Errors and logs never include credential values.
- Resolve ownership before reading a resource. Use an unavailable/not-found response where exposing existence would leak another family.
- State-changing requests carry an expected policy revision or state/review version as appropriate. Return a conflict for stale state, not silent last-writer overwrite.
- Capture requests carry the server-issued device binding, agreement revision, data generation and stable request ID. Example/capture type is explicit and enforced.
- Capture lease refresh returns the current revision/generation and expiry only for an eligible bound teen device. An unexpired offline lease cannot override a server-side pause or revocation at upload; local permission checks remain mandatory on the phone.
- Retrying a submission key returns its first committed generic result after the applicable authorization checks. A key is never reused for a different logical input. An in-progress claim returns a bounded retry response; no raw payload is stored to make retries work.
- Use cursor pagination with deterministic ordering. Totals must name their scope; a loaded page length is not an account-wide total.
- Validation, authorization, policy/capability conflicts, rate limits and temporary provider failure use distinct fixed error codes and appropriate HTTP statuses.

Example generic result fragment, using the existing category vocabulary:

```json
{
  "id": "summary_example",
  "category": "privacy",
  "confidence": "medium",
  "uncertain": false,
  "summary": "A request may expose personal information or account access.",
  "review": {"state": "new", "version": 1},
  "created_at": "2026-11-26T00:00:00Z",
  "expires_at": "2026-12-03T00:00:00Z"
}
```

Fixed advice and a template version would accompany this fragment. Source content and provider explanations never accompany it. The timestamp representation differs from the current prototype and needs a client/migration adapter.

Example error shape:

```json
{
  "error": {
    "code": "AGREEMENT_REVISION_CHANGED",
    "message": "The sharing settings changed. Review the current agreement.",
    "retryable": false,
    "request_id": "request_example"
  }
}
```

Only allowlisted field identifiers may appear in validation details; do not echo submitted private text. The prototype currently returns a simpler error object, so compatibility work is required.

## Transactions and races to specify before implementation

| Race | Required outcome |
| --- | --- |
| Two clients change the same policy | One new revision wins; the other reconciles a conflict |
| Approval arrives after policy change | Old revision rejected; no approval carried forward |
| Two uploads use the same submission key | At most one generic summary committed; both clients reconcile to it |
| Pause/withdrawal/removal occurs during inference | Recheck fails before commit; discard result and pending delivery |
| Summary deletion occurs during inference/retry | Generation changes; old work cannot recreate deleted summaries |
| Two parent sessions update review | Expected-version check returns a consistent shared state |
| Notification delivery races membership removal | Recheck eligibility; notification content cannot grant access |
| Family removal races export completion | Recheck authorization at download; revoked users cannot fetch the artifact |

Lease expiry and idempotency-record retention must be chosen together with the maximum supported device retry window. Deletion must remove or invalidate result records, outbox references and exports without letting old client requests resurrect them. These are proposed invariants, not claims about the current two-table schema.
