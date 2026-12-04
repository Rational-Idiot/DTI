# Kavach Usability & Safeguarding Walkthrough Protocol

Draft protocol for adult synthetic-scenario validation before any real child-data pilot ([Product requirements](PRODUCT.md), [Privacy](PRIVACY.md)).

## Scope and Ethics Boundary

- Participants in initial validation are **adults only** (parents/educators/reviewers) using **synthetic scenarios**. Do not collect real teen chat logs, screenshots, or personal identifiers during prototype evaluation.
- Record **wrong turns, misunderstandings, and hesitations** alongside task completion.
- Before any real teen/parent study: obtain institutional ethics approval, resolve DPDP Rules 2025 guardian verification (`server/guardian.mjs`), and establish a safeguarding escalation path for unsafe parent-access scenarios.

## Adult Synthetic Walkthrough Tasks

| Task ID | Scenario | Success Criteria | Common Misunderstandings to Watch |
| --- | --- | --- | --- |
| U-01 | Create parent account & save recovery code | Participant saves the single-use recovery code without storing password in plaintext notes; understands password + code loss has no support override | Expecting email/SMS OTP reset |
| U-02 | Connect family via 8-digit code | Participant starts family (or enters teen code) and identifies which device is parent vs teen | Confusing pairing with active monitoring |
| U-03 | Review & approve sharing settings | Participant explains that changing cloud/image toggles resets both approvals and locates Pause | Assuming adult approval alone starts checks |
| U-04 | Interpret an uncertain summary | Participant opens an `uncertain` summary, explains why raw messages are absent, marks reviewed, and undoes review | Treating "Reviewed" as "Concern resolved" |
| U-05 | Verify Android factual status | Participant reads the Android setup card and explains why browser mode cannot verify permissions on a remote phone | Reading "Check teen’s phone" as "Protected" |
| U-06 | Export, delete & revoke | Participant exports generic summaries, revokes a lost teen device, and explains why cloud-sent text cannot be recalled locally | Assuming local delete erases cloud provider logs |

## Safeguarding & Escalation Checklist (Pre-Pilot)

1. **Unsafe parent-access review:** Confirm whether the "share every concern, including uncertain ones" policy creates risk when a household is unsafe; document alternate trusted-adult or teen-only guidance options before real deployment.
2. **Guardian authority verification:** Configure `GUARDIAN_VERIFY_URL` / `GUARDIAN_VERIFY_SECRET` (`server/guardian.mjs`) with an approved verifiable parental consent mechanism under DPDP Rules 2025 before enabling non-academic accounts.
3. **Incident owner & SLA:** Assign a named operational owner with access to `KAVACH_OPERATOR_TOKEN` diagnostics (`GET /api/v1/operator/health`, `/audit`) and `scripts/backup-db.mjs` restore drills.

