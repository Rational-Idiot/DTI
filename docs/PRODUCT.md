# Kavach product requirements

Draft · 26 November 2026 · [Blueprint](PLATFORM.md).

Kavach should help a parent understand a possible concern and choose a supportive response while giving the teen a clear explanation of capture, processing and sharing. The next product step is a usable account-backed family experience with dependable participation controls. A larger feature list is not a substitute for those controls working across devices.

The requirements below are proposed. Existing behavior and verification remain documented separately in [Architecture](ARCHITECTURE.md) and [Verification](VERIFICATION.md).

## People and their responsibilities

| Actor | Primary tasks | Boundary |
| --- | --- | --- |
| Parent | Connect the family, understand summaries, record reviews, discuss settings, manage their sessions | Cannot approve as the teen, submit captured checks as the teen or request private source content |
| Teen | Understand participation, connect their device, approve settings, receive guidance, pause or withdraw | Has their own session and controls; an adult recovery flow cannot impersonate their approval |
| Support operator | Help with account/device problems using limited service metadata | No default access to source content or private family summaries; operator access is separately authorised and audited |
| Service operator | Maintain availability, deployments, credentials, deletion and incident response | Does not gain a family role merely through infrastructure access |

The first two actors exist in the prototype. Staff roles and support tooling are proposed. The product must resolve unsafe parent-access scenarios before considering a real child-data deployment; [Privacy](PRIVACY.md) records the existing concern.

## First-release scope

| ID | Proposed requirement | Acceptance evidence |
| --- | --- | --- |
| P-01 | Introduction, Parent/Teen selection and guided setup before the main app; an optional labelled example stays separate | New users complete their role's setup before Home; interrupted setup resumes; returning connected users enter their family space; expired sessions never silently become example sessions |
| P-02 | Durable parent identity, sign-out, session listing and recovery | A second browser can access the same authorised family; signing out or revoking one session works without changing roles |
| P-03 | Explicit family invitation and device pairing | Expired, reused, wrong-role and cancelled invitations fail; both people can identify the relationship they are joining |
| P-04 | Separate agreement approval for each person and revision | Changing any sharing choice invalidates both approvals; stale clients cannot approve an old revision |
| P-05 | Visible Android permission onboarding | Capture cannot begin from an approval badge alone; required local permission failures have a specific next action |
| P-06 | Factual Home state and setup progress | Connection, approval, pause and local/remote device observations are distinct; stale or unavailable data has a timestamp or unknown state |
| P-07 | A useful Activity list and summary detail | Review state and concern filters combine; loading, empty, error, pagination and deleted-item states work |
| P-08 | Parent review and undo persist across sessions | A failed save preserves the previous state; concurrent review updates have defined conflict behavior; reviewed does not mean resolved |
| P-09 | Teen guidance and participation controls remain easy to find | The teen can explain what parents receive and pause or withdraw from their own session |
| P-10 | Safe submission, retry and uncertainty handling | Captures require an authorised teen device; examples require an eligible teen session; retries create one result; uncertain concerns follow the agreed sharing rule |
| P-11 | Account, device and data lifecycle actions | Revoke a lost device, export eligible summaries and request deletion; revoked sessions cannot fetch new state |
| P-12 | Consistent browser and Android design | Shared tokens/assets match; platform-specific flows retain the same terminology and accessibility requirements |
| P-13 | Practical Guides and contextual explanations | A parent can reach a relevant guide from a summary; model details do not obstruct the recommended next step |
| P-14 | Operable service and limited support access | A staged release can be rolled back; backup restoration is tested; errors are diagnosable without source-content logging |

P-01/P-02 have a local browser implementation with account recovery and revocable sessions; P-03 has account-linked teen-first pairing. See [Implementation](IMPLEMENTATION.md) for their limits. P-04, parts of P-06–P-10 and P-13 have prototype implementations. Their platform versions still need device, lifecycle and operational evidence. P-05 compiles but needs device verification.

P-12 has a shared source/design baseline and browser evidence; native appearance and device behavior still need verification.

P-01 was refined on 8 December 2026 in the
[guided onboarding plan](USER_FLOWS.md#guided-onboarding-plan--8-december-2026).
Its introduction, role selection and guided setup are planned, not implemented.
Earlier P-01 browser checks cover the account-entry baseline only.

## Optional features with separate gates

| ID | Candidate | Gate |
| --- | --- | --- |
| P-15 | Generic push notifications | Delivery provider selected; user opt-in, revoked device handling, retry and lock-screen privacy tested |
| P-16 | Additional guardians or teens | Explicit membership, visibility, approval and removal rules agreed; account authorization tests cover each relationship |
| P-17 | Screen-image inference | Provider handling and cost policy agreed; device capture and independent image evaluation completed |
| P-19 | Opt-in scrolling break reminders | Both approvals, supported scroll motion, idle reset/cooldown and generic parent summary; physical ten-minute acceptance pending |
| P-18 | Additional languages and locally processed capabilities | Each claimed language/modality has sufficient evaluation and tested UI copy; supported capability limits are visible |

Billing, school administration, iOS capture, location tracking, app blocking, private-message viewing and emergency response are outside the candidate first release. Their inclusion would need explicit product requirements and independent feasibility review.

## Experience requirements

The shared visual system in [DESIGN.md](../DESIGN.md) remains the starting point. Home should answer what needs attention and what to do next. Activity should explain what was observed, its limits and a helpful response. Agreement should show who has approved the current settings. Settings should separate account, family, device and data actions.

Parent and teen experiences may emphasise different tasks, but use the same five destinations: Home, Activity, Agreement, Guides and Settings. A live user's role comes from their authenticated relationship; there is no live role-preview switch. The synthetic checker remains secondary within Guides.

Use plain words and meaningful action labels. Keep source content out of summaries, notifications, accessibility labels and support screens. Never describe a low pending count as proof that a teen is safe.

Every form and remote action needs loading, validation, saving, saved and failure behavior. Retain entered information after a recoverable error. Provide an explicit reconnect route when identity expires. Keep the last successful snapshot visibly stale during connectivity problems.

## Participation rules

- Invitations establish a proposed relationship; they do not establish guardianship or permission to process content.
- The current revision must be approved independently by the parent and teen before checks are eligible. Policy changes require both approvals again.
- Either person can pause or withdraw without negotiating through the other person's session. Resuming does not manufacture missing approval.
- Remote changes are not instantly visible to offline devices. The next design must specify the capture lease and show that delay honestly; the prototype's current maximum is 24 hours.
- A recovered adult account or replacement phone does not restore a teen's missing approval. Replacement capture devices require an explicit reconnect and approval rule.
- A parent review updates organization of a summary. It does not classify the incident as resolved or change participation.

## Analysis behavior

Retain the existing generic category vocabulary unless an explicit taxonomy change is agreed. Display uncertainty prominently and keep confidence ordinal. Do not display a risk percentage or use an alert count as a harm score.

Proposed provider routing should honour both capability and policy. Text permitted for local/server-local classification must not be sent to a cloud provider merely because a provider key exists. Images must fail explicitly when the agreed image capability is unavailable. Provider failures must not become invented successful classifications.

The present synthetic classifier remains a development baseline. Its measured synthetic results do not establish product effectiveness. Promotion to a real-data capability requires the evaluation work described in the [model card](../ml/MODEL_CARD.md), plus an agreed process for reviewing errors and changing versions.

## Quality and service acceptance

| Area | Proposed acceptance condition |
| --- | --- |
| Authorization | No cross-family or cross-teen read/write through IDs, invites, exports, subscriptions or notification links |
| Accessibility | Existing keyboard, screen-width and contrast checks retained; mobile keyboard, assistive technology and native scaling verified before release |
| Reliability | Interrupted submissions, duplicate delivery, stale clients and provider outages preserve policy and data boundaries |
| Data handling | Credentials and source content absent from ordinary logs, traces, analytics, crash reports and parent responses |
| Deletion | Revocation is immediate for online server access; device, outbox and backup handling have explicit tested timelines |
| Operations | Named responsibility for incidents, model rollback, provider disablement and deletion requests |

Latency, availability, notification delay, model acceptance thresholds, infrastructure budget and pilot size are not committed numbers yet. They need workload measurements and product decisions. The service must avoid describing undemonstrated targets as guarantees.

## Questions to validate with people

Use adult participants and synthetic scenarios first. Ask participants to connect a family, explain what leaves the phone, interpret an uncertain summary, record and undo a review, find pause and identify stale device information. Record wrong turns and misunderstandings as well as completion.

For a later appropriate study, investigate whether receiving every uncertain concern changes family trust or creates harm. The existing request to share those findings remains implemented; this draft does not silently change that policy.
