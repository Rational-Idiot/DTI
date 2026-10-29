# Local code review and refinement

Run from the Kavach Git root with Node.js 22.13+ and an authenticated Codex CLI
0.174.0 or newer. No npm dependencies or API key are added. Existing Codex model
and account settings are inherited.

```bash
codex login status
npm run agents -- --dry-run "Describe the scoped change"
npm run agents -- "Describe the scoped change"
```

The second command prints the plan without launching agents. The third starts
independent full-access Codex sessions and creates a local commit on success.
Use `--no-commit` to leave approved changes unstaged. Use `--task-file PATH` for
longer instructions, `--max-rounds 3` to bound refinement, and
`--timeout-minutes 30` to bound each subprocess.

The coordinator in `scripts/agents/run.mjs` executes:

1. An implementation agent reads the task and project guidance, makes a focused
   change and performs the verification required for that change.
2. The coordinator runs applicable automatic checks and synchronises web assets
   before review. Non-document changes run `npm run check` and `npm test`;
   native Android changes also run the existing Android build script.
3. Two independent reviewers inspect the same working tree in parallel, one for
   correctness and one for privacy and role/consent boundaries.
4. A refinement agent addresses findings. Checks and both reviews repeat, up to
   three refinement rounds by default. Failed checks or unavailable required
   verification stop the run. Browser/device evidence remains a reviewer gate;
   the runner does not automatically provision Firefox or a phone.
5. A commit-readiness agent checks the proposed paths and supplies a commit
   message. The coordinator verifies the reviewed bytes and modes against the
   staged files, then commits the index with ordinary hooks and signing intact.
   Hook-induced tree changes are reported as failures even if a commit exists.

Stages use schema-constrained JSON and runtime result validation. Agents cannot
advance a stage by merely exiting successfully. Git operations belong to the
coordinator. Reviewer instructions prohibit edits, and the coordinator detects
working-tree changes between approval and commit. These instructions are not an
OS isolation boundary between full-access agents.

## Permissions

Every agent runs with `--dangerously-bypass-approvals-and-sandbox`; nested
delegation is disabled because the Node coordinator owns orchestration. This
disables Codex command approvals and its filesystem/network sandbox. Working in
this project does **not** confine those processes to the project directory.
Machine permissions, managed organisation policy and external service access
still apply. Incompatible policy fails rather than waiting for approval.

No global configuration is changed. The `.codex/` and `.agents/` mounts in this
workspace are read-only; executable workflow code and prompts therefore live
under `scripts/agents/`. The permission setting is explicit on every launched
Codex process. See the official [CLI reference](https://developers.openai.com/codex/cli/reference)
and [configuration reference](https://developers.openai.com/codex/config-reference).

## Two-hour unattended session

```bash
npm run agents:loop -- --background --duration-minutes 120
npm run agents:loop -- --status
npm run agents:stop
```

`--until 2026-12-05T15:01:11Z` can set an absolute deadline instead. The loop
rotates through server/session checks, agreement/privacy, browser interactions,
the existing Android Java implementation, verification coverage and developer
workflow reliability. It fixes evidenced defects within existing scope; it does
not authorise Kotlin, new product features, deployment, pushes or outreach.

Before launching, preflight checks Git metadata write access, Codex login and
full-access configuration parsing. The background process uses a session lock,
persists its PID/deadline/results in `.agent-runs/session.json`, and writes
progress to `.agent-runs/session.log`. Stop requests are checked every second.
At the deadline, active subprocess groups are cancelled; no further pass starts.
A failed stage stops the session with retained edits and a failure report.
This prevents committing incomplete work; it is not a guarantee that a model,
network, build tool or external service will remain available for two hours.

## Worktree and recovery

Start with a clean worktree and index, and do not edit the project during a run.
Only one workflow and one timed session may run at a time. The runner never
stashes, resets, cleans, amends, force-updates or pushes. A successful pass stages
only its explicit changed paths. No-change passes create no empty commit.

Prompts, outputs, stage logs and reports are stored under ignored `.agent-runs/`
with private permissions. Do not publish them: they can contain task details or
code. On failure, inspect `report.json` and `git status`; a commit failure can
leave files staged. A hook/tree verification failure can leave a commit that
needs manual review. No rollback is attempted.

Normal exit releases locks. After an OS kill or crash, first check the PID in
`session.json` and ensure all old agent processes have stopped before removing
`.agent-runs/lock` or `.agent-runs/session.lock`. Linux process-group cleanup
handles ordinary descendants; separately detached processes and independently
running programs are outside that guarantee.

```bash
npm run agents:test
```

Workflow tests use temporary Git repositories and controlled agent responses.
They exercise real local commits and failure gates without spending model tokens.
They do not establish model quality or Android/device behaviour.
