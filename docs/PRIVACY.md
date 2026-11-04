# Privacy, safety and India regulatory mapping

Research baseline: 16 November 2026. This is a design assessment for an academic prototype, not legal advice, a certification or a claim that child monitoring is authorised. Recheck official notifications and obtain qualified advice before any actual child-data pilot or distribution.

## Core tension

The brief requests all supported concerns, including uncertain ones, to reach parents while preserving the teen’s privacy. Kavach resolves only part of that tension: it shares fixed generic categories and guidance rather than source messages, images, usernames or app identities. A category and timestamp can still reveal something about a teen. It cannot guarantee confidentiality from a parent while simultaneously reporting every concern to that parent.

Some parents are unsafe recipients. The requested always-share policy is implemented explicitly; the prototype has no safeguarding team or alternate trusted-adult routing. This unresolved issue should be discussed in the course report and tested through ethical design research, rather than hidden behind a privacy claim. Until resolved, use synthetic content and adult demonstrations.

## India baseline

| Requirement / source | Design response | Remaining gap |
|---|---|---|
| DPDP Act Section 9: child-data safeguards including consent, detrimental processing and tracking/behavioural monitoring restrictions, subject to prescribed exceptions | Visible protection, minimal parent summaries, no ads or monetisation of captured content | Parent approval is not blanket permission. Applicability, purpose, exemption eligibility and commencement need assessment; no automatic “parental safety app” exemption is asserted |
| DPDP Rules 2025: verifiable parental consent mechanisms and phased commencement | Separate paired sessions and revisioned acknowledgements demonstrate a consent flow | No verified adult/guardian identity; pairing does not prove guardianship. Relevant Rules have different commencement timelines |
| Purpose limitation and minimisation | Store no DOB, names, source messages or screenshots on the server; seven-day event retention | Source content still traverses server memory and cloud if enabled; local encrypted queue retains content temporarily |
| User control and transparency | Explicit disclosure, visible notification, permissions, both approvals, pause, withdrawal, export and deletion; local parent accounts support recovery and session revocation | Offline revocation is delayed; legacy bearer sessions and hosted account/device lifecycle still need production controls |
| CCPA dark patterns guidelines | Educational pressure/choice-friction detection and plain-language explanations | A text phrase or screenshot does not establish intent, deception, legal violation or complete guideline coverage |

The 2025 Rules specify staged commencement, including one year for Rule 4 and eighteen months for Rules 3, 5–16, 22 and 23. A notification being published is not equivalent to every obligation taking effect that day. Check the applicable Act commencement notifications, Rules, amendments and exceptions as a whole before a real deployment. This repository deliberately does not declare the product “DPDP compliant”.

The CCPA guidelines identify thirteen specified dark patterns; the pilot demonstrates a narrow subset of pressure, confirm-shaming and subscription-friction cues. It does not claim thirteen-pattern detection. The consumer-protection framework is a useful taxonomy and design reference, not a classifier ground-truth label for any arbitrary UI.

## Threat model

| Threat | Mitigation implemented | Residual risk |
|---|---|---|
| Parent reads a private transcript | Parent API returns only fixed summaries; no source persisted | Categories/times may still expose private activity |
| Teen token used as parent identity | Separate random tokens, hashed server-side, role checked | Token theft still grants session access; there is no account recovery or verified identity |
| Pairing code guessed | Eight random digits, ten-minute expiry, single use, attempt limit | Network-level/routing abuse and distributed guessing need stronger production controls |
| Cloud prompt injection | Treat input as untrusted; enumerate output; discard free-form explanations | Model classification can still be manipulated or wrong |
| Personal content in model output | Generic allowlisted signals; shared events discard signals; fixed advice | Provider itself receives source content when allowed |
| Lost Android phone | Keystore-encrypted tokens and pending content; private storage; backup off | An unlocked/compromised device remains a risk |
| Offline retry duplicates an alert | Stable request ID and database uniqueness | Delivery timing is not guaranteed |
| Consent changes during inference | Recheck revision, approvals and persisted pause/withdrawal counter before storing; bind unfinished retry hashes to their original participation state so restored approvals cannot revive cancelled uploads | Content already sent to a provider cannot be unsent; Android may retain rejected queue entries until clearing or expiry |
| Offline device misses withdrawal | Revalidate before upload; clear queue on withdrawal/revision/401; 24-hour capture lease | Capture may continue under cached approval until lease expires or device reconnects |
| Sensitive screen captured | Skip visible password nodes, selected sensitive package names; respect secure screens | Ordinary text fields, unknown banking apps and race conditions remain; not comprehensive redaction |
| Hidden monitoring | Prominent disclosure, OS accessibility indicator, ongoing notification; notifications required for capture | OEM behaviour and user settings require physical-device testing |
| HTTP interception | Release builds require HTTPS | Debug uses HTTP for LAN demonstrations; do not use real data |
| Misleading reassurance or false accusation | Neutral labels, uncertainty, no automated punishment, explicit limits | False positives and false negatives still occur |

## Data lifecycle

1. Android sees only supported active-window content after both approvals. No keystroke logger, microphone capture or account credential interception is implemented.
2. Pending text/images are encrypted with AES-GCM using Android Keystore. At most 25 entries (and an 8 MB content budget); entries older than 24 hours are discarded when the queue is accessed. This is not guaranteed wall-clock forensic erasure while the app is stopped.
3. Before upload, Android fetches current consent. Revoked/changed approval discards the pending queue.
4. Backend checks permission before and after inference. Unfinished requests retain a family-scoped retry hash and original agreement/permission counters in SQLite. Cancelled retries remain rejected after restored approval, server restart or summary deletion without another provider call. Successful checks remove their unfinished binding; other bindings remain until family deletion to prevent later replay. No text, image, raw retry ID or timestamp is stored in these bindings. Source content is processed transiently; it is not written to the application database or logs.
5. With cloud enabled, the provider receives the content. Its retention, training, security and transfer terms apply independently. No zero-retention contract is assumed.
6. Backend persists only fixed summaries and operational metadata. New retry identifiers are stored as family-scoped hashes and are excluded from every summary response, including legacy payloads and exported summaries. Previously stored unhashed retry IDs remain in older database rows until event expiry/deletion; this change is not forensic erasure of SQLite pages or backups. Parent dashboards poll while open. Alerts expire after seven days.
7. Either role can delete shared summaries or delete the entire family. Exports are user-managed copies and are not recalled by deletion. Cloud-held content is outside local deletion control.

## Consent text for the academic demonstration

“Kavach is an academic safety prototype. It can inspect supported visible screen text. If we both enable cloud analysis, source text is sent to the configured AI provider. If we also enable images, supported screen images may be sent. Parents receive general safety summaries, including uncertain ones, rather than private messages or images. Either person can pause or withdraw. Offline processing and provider retention have limitations. We will demonstrate with synthetic examples.”

This text explains the prototype. It is not a production privacy notice, a verified consent mechanism or an institutional research approval.

## Primary sources

- [DPDP Act 2023, official MeitY text](https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf)
- [DPDP Rules 2025, official MeitY Gazette](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf)
- [Government explanation of phased implementation](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2202901&lang=2&reg=3)
- [CCPA Guidelines for Prevention and Regulation of Dark Patterns, official Gazette](https://egazette.gov.in/WriteReadData/2023/250339.pdf)
- [Government explanation of thirteen specified dark patterns](https://www.pib.gov.in/PressReleasePage.aspx?PRID=1983994&lang=2&reg=48)
- [Android AccessibilityService API and secure screenshot limitations](https://developer.android.com/reference/android/accessibilityservice/AccessibilityService)

## Before any real child-data pilot

Determine legal basis and exemption applicability, secure institutional ethics approval, verify guardian authority, obtain age-appropriate teen participation, assess harmful parent-access scenarios, contract with providers, test deletion/security/accessibility, and conduct expert-reviewed independent model evaluation. These are unimplemented deployment requirements, not features implied by this academic build.

## Onboarding storage update — 8 December 2026

The guided setup stores a nonsensitive role/setup checkpoint and a family-scoped
completion flag locally for navigation. These values do not authorise capture.
Browser-session storage holds an unpaired teen's code and expiry for reloads;
no password or displayed recovery code is saved as an onboarding draft.
Android parent account cookies and CSRF values use the existing Keystore-backed
encryption in private preferences. They are removed when the configured origin
changes; successful sign-out clears them. Parent source-content exclusions,
separate approvals and capture permissions remain enforced independently of
onboarding completion. Examples used for verification remain synthetic.

## Optional scrolling pattern — 8 December 2026

`scrollAnalysis` is a separate shared setting, off until both people approve a
new revision. On supported Android screens, the service keeps only a current
app identifier, elapsed start/last times and a debounced event counter in memory.
The identifier resets the session on app switches; it is not uploaded or stored
as history. Password/excluded screens are skipped. This observes behaviour and
has the same unresolved deployment concerns described above; it does not prove
compulsive use, distress or exposure to harmful content.

A threshold crossing queues `{kind:"scroll",scroll:{durationMs,events}}` with
the existing encrypted queue and revision/retry fields. No screen text or image
is included in this request. The server validates the metrics and scrolling
permission, then persists only the fixed generic summary, check time and existing
retry/consent metadata. Counts and duration are not retained in the summary or
shared with the parent. Scroll checks use no cloud provider. Queue retention,
revocation delays, parent sharing and seven-day summary expiry remain as already
specified. Process restart loses the local session and reminder cooldown.
