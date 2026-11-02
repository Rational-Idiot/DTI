# Kavach user journeys and screens

Draft · 26 November 2026 · [Blueprint](PLATFORM.md).

These journeys describe the target account-backed experience. Parent entry, recovery, empty Home and account-linked teen-first pairing are implemented as recorded in [Implementation](IMPLEMENTATION.md). The parent-first invitation journey remains a proposal; device replacement and later lifecycle work are pending.

## Guided onboarding plan — 8 December 2026

Status: **implemented in the current browser/shared-asset client, 8 December 2026**.
The walkthrough replaces dashboard-first entry. Android parent account support
and explained permission requests compile in the existing Java client; physical
device acceptance remains pending. See [Verification](VERIFICATION.md). Related decision: D-15 in [Decisions](DECISIONS.md).

### Screen sequence

| Step | Screen and content | Next action |
| --- | --- | --- |
| 1 | **Welcome to Kavach.** Briefly explain safety summaries, private content staying off the parent dashboard, and each person's control over participation. Use one illustration and short paragraphs. | **Get started** |
| 2 | **Who's using this device?** Two choices: **Parent** and **Teen**, each with one sentence explaining the role. | Select a role, then **Continue** |
| 3P | **Your parent account.** Create an account or sign in; new accounts save their recovery code before continuing. Explain that parents receive summaries and guidance. | **Continue to connect** |
| 4P | **Connect your teen's device.** Explain that the teen creates a code on their own phone. Enter the code and show the connection result. If their phone is not ready, show that single next step. | **Connect devices** |
| 3T | **Your space, your choices.** Explain supported screen access, what leaves the phone, what parents receive, and pause/withdraw controls. Select the supported age group. | **Continue** |
| 4T | **Connect with your parent.** Create a teen session and show its expiring code with clear instructions for the parent's device. Wait for the actual pairing result. | Continue when connected |
| 5 | **Agree on what you share.** Show the sharing choices and separate approvals. Explain cloud text and image processing beside their controls. Each person approves only from their own session. | **Approve agreement**, then wait for the other person if needed |
| 6T | **Set up this phone.** Explain notifications, then request them. Separately explain screen access before opening Android accessibility settings. Read permission status again on return. Parents never receive these prompts. | Enable each permission or explicitly continue with checks unavailable |
| 7 | **You're connected.** Show a concise, factual result. On the teen phone, distinguish approved agreement from enabled permissions. On the parent's device, explain that phone permissions must be checked on that phone. | **Open your family space** |

Keep teen-first code creation for this slice; role selection does not introduce
parent-first invitations. Browser users who choose Teen are directed to the
Android phone for capture setup; the browser never requests Android permissions.
Parent selection uses account sign-in in both clients. The existing Android
bridge now supports the allowlisted account routes, encrypted private cookie
storage and CSRF checks. It does not substitute a legacy pairing token for an
account. Device-level acceptance of native account sign-in remains pending.

### Entry, resume and dashboard rules

- Before completion, show one setup task at a time with Back and a short step
  indicator. Hide bottom navigation, review panels, the setup checklist and
  family status cards. No example activity appears automatically.
- Save a nonsensitive setup checkpoint. On reopening, revalidate the session,
  pairing, current agreement and locally observed permissions, then resume the
  first incomplete step. A saved checkpoint never grants approval or capture.
  Do not persist passwords or the one-time displayed recovery code as drafts.
- Back preserves safe input. Role selection can change before authentication;
  after authentication, the session determines the role. Switching accounts
  requires an explicit sign-out or disconnect with its consequences explained.
- Show expired/used/incorrect codes, lost connection, failed saves, revised
  agreements and denied permissions on the affected step with a useful retry
  or recovery action. Invitation renewal is a separate pending capability;
  do not silently create a replacement family to obtain a new code.
- Keep pause and withdrawal reachable after approval even while setup is
  incomplete. Denying a permission or continuing without it never enables
  capture. A parent's browser cannot mark the teen's permissions as verified.
- After explicit completion, enter the five-destination shell. Completed setup
  cards disappear. An empty Activity list gets one short explanation. Later
  missing permissions or approval changes get one relevant recovery action,
  rather than restarting the entire introduction. Returning connected users
  open their family space directly.
- Keep any example-family preview separate and explicitly labelled. Academic,
  model-training, server-address and architecture explanations stay outside the
  ordinary onboarding journey.

### Implementation order and acceptance

1. Finalise the screen copy and transitions for both roles, including the
   Android parent account dependency. **Implemented; verification evidence is recorded separately.**
2. Implement introduction, role choice and resumable setup routing without
   rendering the main shell during onboarding.
3. Connect account, pairing and agreement screens to existing enforced
   contracts; implement any necessary native account support explicitly.
4. Add teen-only permission steps and factual completion/limited-use states.
5. Refine the post-setup Home and remove completed setup sections.
6. Verify new and returning users in both roles, interrupted setup, invalid
   codes, stale agreements, denied/revoked permissions and session expiry.
   Check keyboard focus, Back, 320px layouts and enlarged text. Verify Android
   permissions, lifecycle and rendered screens on the connected phone
   separately from browser checks.

Done when a new user sees Introduction → Role → Their setup → Completion
before Home; a returning user resumes accurately; neither role sees the other
role's setup controls; and server role/consent isolation remains intact.
Browser acceptance and Android build evidence are recorded in [Verification](VERIFICATION.md); Android installation and device acceptance remain separate.

## Screen structure

| Destination | Parent emphasis | Teen emphasis |
| --- | --- | --- |
| Home | Pending summaries, family state, incomplete setup | Participation state, shared summaries and guidance, local setup |
| Activity | Filter, read, mark reviewed or undo | Read the summaries shared with the family and see their status |
| Agreement | Review choices, approve as parent, pause or withdraw | Understand processing/sharing, approve as teen, pause or withdraw |
| Guides | Responses and conversation prompts | Boundaries, privacy habits and asking for support |
| Settings | Account, connected family, sessions, data controls | Connected family/device, permissions, participation and available data controls |

Sign-in, invitations and first-time onboarding precede the main shell. They retain the same visual language. Account recovery is a separate identity task; it does not substitute for Agreement.

## UF-01 Entry and parent account

Requirements: P-01, P-02, P-12.

The [guided onboarding plan](#guided-onboarding-plan--8-december-2026) replaces
the following entry ordering for the next implementation. The steps below
describe the earlier account/empty-Home baseline.

1. A visitor sees a brief explanation, “Create account”, “Sign in” and “Explore an example”.
2. The local implementation uses a username, password and saved single-use recovery code under D-03. A hosted identity method remains open.
3. The service establishes an authenticated session and shows an empty family state.
4. The parent can start family setup, see connected sessions and sign out.

Keep synthetic demo data separate from account data and mark the demo on every screen. Exiting a real family to the demo is an explicit user action. A failed sign-in retains safe input, explains retry and avoids revealing whether another person's account exists. An account with no family is a valid empty state, not an error.

## UF-02 Establish a family connection

Requirements: P-03, P-06. Related decision: D-04.

1. The parent starts a family space and reads the limits of the parent view.
2. The service creates a short-lived invitation for the intended teen connection.
3. On their own device, the teen chooses “Join family”, enters or scans the invitation and sees the relationship they are joining.
4. Both sides receive a clear connection result. The teen chooses the appropriate supported age band if that remains the agreed product policy.
5. Both clients move to Agreement; capture remains ineligible.

An invitation must be single-use, revocable and scoped to an intended role. Expiry, reuse, typo, wrong-role and removed-family cases need distinct recovery instructions without exposing another family. Code expiry offers a new invitation, not a bypass. Do not place reusable session credentials inside a QR code or shared URL.

The current M2 slice retains teen-first setup under D-04: the teen creates the code and the signed-in parent exchanges it. The parent account is durable; the teen retains a separate session. Renewal/cancellation and explicit relationship confirmation are pending. A child email address is not required for pairing.

## UF-03 Understand and approve sharing

Requirements: P-04, P-09, P-10.

1. Each person sees the same revision and the same description of what is processed and what parents receive.
2. Cloud text and screen-image processing are distinct choices, each with its consequence stated beside the control.
3. Each person approves from their own authenticated session. Their own approval and the other person's pending state are visible.
4. When both approvals are current and checks are unpaused, the UI says the agreement is approved.
5. Android permission setup remains a separate step.

Changing a choice clears both approvals for the new revision. An approval arriving for an old revision is rejected; refresh the agreement and explain the change. A disconnected client cannot claim a new approval was saved. No adult account or recovery action can write an approval as the teen.

## UF-04 Prepare the teen phone

Requirements: P-05, P-06, P-09.

1. The teen sees the paired family, current agreement and what the phone can inspect.
2. Explain notification and accessibility access immediately before the relevant Android settings step.
3. Return to Kavach and re-read locally observed status rather than treating “Open settings” as success.
4. Use a synthetic sample to check the supported capture path.
5. Show the resulting generic summary in a separate parent session.

Denied permission, interrupted service, unsupported screens, unavailable image capability and stale agreement must each have a concrete message. Capture is not silently enabled after installation. A parent's browser displays a timestamped report from the teen phone if the proposed status API exists; otherwise it says to check the phone.

Actual native behavior remains subject to [device acceptance](DEMO.md). UI completion alone does not close this journey.

## UF-05 Read and review a summary

Requirements: P-07, P-08, P-13.

1. Home shows the loaded pending count and a review action.
2. Activity defaults to “To review”. Category filters combine with review state; changing pages does not fabricate totals.
3. Opening a row shows its generic meaning, uncertainty and a helpful next step. No original message or image is available.
4. A parent selects “Mark as reviewed”. While saving, prevent duplicate submissions.
5. On success, counts and filters update. “Move back to review” reverses the organizational action.
6. A relevant Guide is reachable without losing the ability to return to Activity.

An error preserves the previous review state and provides retry. A concurrent change returns the current version or a conflict to reconcile. Deleted/expired summaries explain that the item is unavailable. Closing a dialog restores focus to its row, or the list heading if that row has left the filter.

Pagination must state the scope of visible counts. A missing page or failed refresh must not become zero concerns. “Reviewed” does not mean the concern has ended.

## UF-06 Pause, withdraw and reconnect

Requirements: P-04, P-09, P-11.

1. Either person opens Agreement and selects “Pause checks” or withdraws their approval.
2. The server records the change and rejects new processing that is no longer permitted.
3. Online devices receive the new state on their next supported update. Offline devices display the limits of their cached state.
4. A withdrawn approval requires explicit approval again. Resume only clears the paused state; it does not restore missing approval.

If a remote update has not reached a phone, say so. The capture lease and queue purge rules must match the server policy. An in-flight provider call is rechecked before any result is stored; content already submitted to a provider cannot be recalled by the UI.

## UF-07 Replace a phone or recover an account

Requirements: P-02, P-03, P-11. Related decision: D-05.

1. A parent uses the chosen account recovery method and reviews existing sessions/devices.
2. A lost device can be revoked without granting a new device access to private source content.
3. The teen explicitly reconnects a replacement capture device.
4. The replacement flow requires fresh participation confirmation before capture becomes eligible; the precise approval invalidation rule must be recorded in D-05.

Distinguish signing out one session, revoking a device, leaving a family and deleting a family. A reinstall cannot silently restore monitoring from a cached adult token. Revoking online access does not remotely erase an offline phone immediately.

## UF-08 Export, delete and leave

Requirements: P-11, P-14.

An authorised user can request an export of their eligible generic family summaries. Explain its scope and that a downloaded copy cannot be recalled by later deletion. Require current authorization again when an asynchronous export is downloaded; an expired link or revoked session cannot retrieve it.

Deletion confirmation names the affected family/member, the information being removed and the session consequences. After acceptance, revoke the affected online access immediately and track removal from primary storage, pending deliveries and applicable backups. Summary deletion hides the affected summaries; account/family removal also revokes the corresponding sessions. Show requested/in-progress/completed or failed states for asynchronous cleanup. Do not promise remote erasure from an offline device or from a cloud provider through local deletion.

The current prototype lets either role delete shared summaries or the whole family. Production rights for leaving, family-wide deletion and account deletion need decision D-07. No screen may silently narrow those controls while the decision is open.

## UF-09 Notification to a summary

Optional requirement: P-15.

1. An eligible user opts into notifications and can change that preference later.
2. The notification uses generic lock-screen text such as “A family summary is ready”.
3. Opening it requires a current authorised session and retrieves the summary normally.
4. A missing, expired or no-longer-authorised summary produces an unavailable state.

Receiving a notification is not proof of reading. Repeated delivery should open the same summary rather than create duplicate activity. Delivery failures never change the review state. The service must not present push as an emergency response channel.

## Failure states shared across journeys

| Condition | Required behavior |
| --- | --- |
| Initial data still loading | Reserve layout space, show progress and avoid invented counts or approvals |
| Connection lost after a successful load | Retain the snapshot with its last-successful timestamp and offer retry |
| Session expired or revoked | Request reconnect explicitly; never switch roles or fall into demo automatically |
| Policy conflict | Reload the current revision and require approval of that revision |
| Capability unavailable | Explain the unsupported text/image/device path; do not simulate success |
| Permission changed during processing | Discard the result and explain the current participation state |
| Rate limit | Retain safe form state, show the retry window and prevent rapid repeated attempts |
| Family removed from another device | Clear access and explain the relationship change without leaking another family's details |

Apply [DESIGN.md](../DESIGN.md) to every state, including keyboard focus, enlarged text, dialog dismissal and bottom-navigation clearance. These journeys are acceptance specifications; they do not imply all corresponding screens already exist.
