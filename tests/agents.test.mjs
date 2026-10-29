import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp, writeFile, readFile, mkdir, rm, readdir, stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runWorkflow, checksFor, agentArgs, runProcess} from '../scripts/agents/run.mjs';

const git = (root, ...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}).trim();
const complete = {status: 'complete', summary: 'Implemented and checked.'};
const approved = {status: 'approved', summary: 'Reviewed actual diff.', findings: []};
const ready = {status: 'ready', summary: 'Paths and checks match.', message: 'fix: refine example'};
const finding = {severity: 'high', file: 'example.txt', line: 1, evidence: 'Incorrect example.', fix: 'Use fixed value.'};

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'kavach-agents-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  git(root, 'init', '--quiet');
  git(root, 'config', 'user.name', 'Workflow Test');
  git(root, 'config', 'user.email', 'workflow@example.invalid');
  git(root, 'config', 'commit.gpgsign', 'false');
  await writeFile(join(root, '.gitignore'), '.agent-runs/\n');
  await writeFile(join(root, 'example.txt'), 'initial\n');
  git(root, 'add', '.gitignore', 'example.txt');
  git(root, 'commit', '-qm', 'test baseline');
  return root;
}

function adapters(root, override = {}) {
  return {
    runProcess: async () => {},
    runAgent: async (role, id, context) => {
      if (override[role]) return override[role](id, context);
      if (role === 'worker') { await writeFile(join(root, 'example.txt'), 'changed\n'); return complete; }
      if (role === 'reviewer') return approved;
      if (role === 'committer') return ready;
      return complete;
    },
  };
}

test('clean task passes two independent reviews and commits only task files', async t => {
  const root = await fixture(t);
  const baseline = git(root, 'rev-parse', 'HEAD');
  const result = await runWorkflow({root, task: 'Fix example'}, adapters(root, {
    worker: async () => {
      await writeFile(join(root, 'example.txt'), 'changed\n');
      await writeFile(join(root, 'new file.txt'), 'new\n');
      return complete;
    },
  }));
  assert.equal(result.status, 'committed');
  assert.notEqual(result.commitHash, baseline);
  assert.equal(git(root, 'status', '--porcelain'), '');
  assert.deepEqual(result.files, ['example.txt', 'new file.txt']);
  assert.equal(result.stages.filter(stage => stage.status === 'approved').length, 2);
  assert.equal((await stat(result.directory)).mode & 0o777, 0o700);
  assert.equal((await stat(join(result.directory, 'task.txt'))).mode & 0o777, 0o600);
});

test('review findings trigger refinement and both reviewers run again', async t => {
  const root = await fixture(t);
  let reviewCount = 0;
  let refinements = 0;
  const result = await runWorkflow({root, task: 'Fix example'}, adapters(root, {
    reviewer: async id => {
      reviewCount++;
      return id === 'review-0-correctness' ? {status: 'changes_requested', summary: 'Fix example.', findings: [finding]} : approved;
    },
    refiner: async (_, context) => {
      refinements++;
      assert.equal(context.reviews[0].findings[0].severity, 'high');
      await writeFile(join(root, 'example.txt'), 'fixed\n');
      return complete;
    },
  }));
  assert.equal(result.status, 'committed');
  assert.equal(reviewCount, 4);
  assert.equal(refinements, 1);
  assert.equal(await readFile(join(root, 'example.txt'), 'utf8'), 'fixed\n');
});

test('dirty/staged work is rejected without altering files or invoking an agent', async t => {
  const root = await fixture(t);
  await writeFile(join(root, 'example.txt'), 'user work\n');
  git(root, 'add', 'example.txt');
  await assert.rejects(runWorkflow({root, task: 'Fix example'}, {
    runAgent: () => assert.fail('Must not start'),
  }), /clean worktree/);
  assert.equal(await readFile(join(root, 'example.txt'), 'utf8'), 'user work\n');
  assert.equal(git(root, 'diff', '--cached', '--name-only'), 'example.txt');
});

test('unresolved findings stop at the round limit, keep edits and release lock', async t => {
  const root = await fixture(t);
  const baseline = git(root, 'rev-parse', 'HEAD');
  await assert.rejects(runWorkflow({root, task: 'Fix example', maxRounds: 0}, adapters(root, {
    reviewer: async () => ({status: 'changes_requested', summary: 'Fix required.', findings: [finding]}),
  })), /Refinement limit/);
  assert.equal(git(root, 'rev-parse', 'HEAD'), baseline);
  assert.equal(await readFile(join(root, 'example.txt'), 'utf8'), 'changed\n');
  assert.equal((await readdir(join(root, '.agent-runs'))).includes('lock'), false);
});

test('no-commit still requires reviews and commit-readiness, leaving index empty', async t => {
  const root = await fixture(t);
  const baseline = git(root, 'rev-parse', 'HEAD');
  const result = await runWorkflow({root, task: 'Fix example', commit: false}, adapters(root));
  assert.equal(result.status, 'approved_uncommitted');
  assert.equal(git(root, 'rev-parse', 'HEAD'), baseline);
  assert.equal(git(root, 'diff', '--cached', '--name-only'), '');
  assert.equal(result.stages.at(-1).id, 'committer');
});

test('review mutation invalidates approval and prevents commit', async t => {
  const root = await fixture(t);
  const baseline = git(root, 'rev-parse', 'HEAD');
  await assert.rejects(runWorkflow({root, task: 'Fix example'}, adapters(root, {
    reviewer: async id => {
      if (id.endsWith('privacy')) await writeFile(join(root, 'example.txt'), 'unreviewed\n');
      return approved;
    },
  })), /Reviewer changed/);
  assert.equal(git(root, 'rev-parse', 'HEAD'), baseline);
});

test('commit-readiness mutation invalidates approval and prevents staging', async t => {
  const root = await fixture(t);
  await assert.rejects(runWorkflow({root, task: 'Fix example'}, adapters(root, {
    committer: async () => { await writeFile(join(root, 'extra.txt'), 'unreviewed\n'); return ready; },
  })), /Tree changed after review/);
  assert.equal(git(root, 'diff', '--cached', '--name-only'), '');
});

test('failed check prevents reviews and commits', async t => {
  const root = await fixture(t);
  const hooks = adapters(root, {
    worker: async () => { await writeFile(join(root, 'change.js'), 'bad syntax'); return complete; },
    reviewer: () => assert.fail('Checks must finish first'),
  });
  hooks.runProcess = async () => { throw new Error('check failed'); };
  await assert.rejects(runWorkflow({root, task: 'Fix example'}, hooks), /check failed/);
  assert.equal(git(root, 'log', '--format=%s'), 'test baseline');
});

test('malformed approval cannot pass and both review processes finish before lock release', async t => {
  const root = await fixture(t);
  let privacyFinished = false;
  await assert.rejects(runWorkflow({root, task: 'Fix example'}, adapters(root, {
    reviewer: async id => {
      if (id.endsWith('correctness')) return {...approved, findings: [finding]};
      await new Promise(accept => setTimeout(accept, 20));
      assert.ok((await readdir(join(root, '.agent-runs'))).includes('lock'));
      privacyFinished = true;
      return approved;
    },
  })), /unresolved findings/);
  assert.equal(privacyFinished, true);
});

test('no changes never creates an empty commit', async t => {
  const root = await fixture(t);
  const result = await runWorkflow({root, task: 'Inspect example'}, adapters(root, {worker: async () => complete}));
  assert.equal(result.status, 'no_changes');
  assert.equal(git(root, 'log', '--format=%s'), 'test baseline');
});

test('run lock prevents overlapping workflows', async t => {
  const root = await fixture(t);
  await mkdir(join(root, '.agent-runs', 'lock'), {recursive: true});
  await assert.rejects(runWorkflow({root, task: 'Fix example'}, adapters(root)), /workflow lock exists/);
  assert.ok((await readdir(join(root, '.agent-runs'))).includes('lock'));
});

test('dry run launches nothing, allows dirty files, and describes full access', async t => {
  const root = await fixture(t);
  await writeFile(join(root, 'example.txt'), 'dirty\n');
  const plan = await runWorkflow({root, task: 'Fix example', dryRun: true}, {
    runAgent: () => assert.fail('Must not launch'),
  });
  assert.match(plan.permissions, /danger-full-access/);
  assert.ok(plan.command.includes('--dangerously-bypass-approvals-and-sandbox'));
  assert.equal((await readdir(root)).includes('.agent-runs'), false);
});

test('check selection handles web sync and native builds without Android dependencies for docs', () => {
  assert.deepEqual(checksFor(['README.md']), []);
  assert.deepEqual(checksFor(['web/app.js']).map(([cmd, args]) => [cmd, ...args].join(' ')),
    ['npm run android:sync', 'npm run check', 'npm test']);
  assert.ok(checksFor(['android/app/build.gradle']).some(([cmd]) => cmd === 'bash'));
  assert.ok(agentArgs('/project', '/schema', '/result').includes('agents.enabled=false'));
});

test('process timeout and nonzero exit propagate failure and retain local logs', async t => {
  const root = await fixture(t);
  const log = join(root, 'process.log');
  await assert.rejects(runProcess(process.execPath, ['-e', 'process.exit(7)'], {root, log, timeoutMs: 1000}), /failed \(7\)/);
  await assert.rejects(runProcess(process.execPath, ['-e', 'setInterval(() => {}, 1000)'],
    {root, log, timeoutMs: 40}), /timed out/);
  assert.equal((await stat(log)).mode & 0o777, 0o600);
});

test('refinement cannot erase all changes and silently bypass findings', async t => {
  const root = await fixture(t);
  await assert.rejects(runWorkflow({root, task: 'Fix example'}, adapters(root, {
    reviewer: async () => ({status: 'changes_requested', summary: 'Fix required.', findings: [finding]}),
    refiner: async () => { await writeFile(join(root, 'example.txt'), 'initial\n'); return complete; },
  })), /erased all task changes/);
  assert.equal(git(root, 'log', '--format=%s'), 'test baseline');
});

test('aborted session launches no agent and makes no commit', async t => {
  const root = await fixture(t);
  const controller = new AbortController();
  controller.abort(new Error('Deadline reached'));
  await assert.rejects(runWorkflow({root, task: 'Fix example', signal: controller.signal}, {
    runAgent: () => assert.fail('Must not launch'),
  }), /Deadline reached/);
  assert.equal(git(root, 'log', '--format=%s'), 'test baseline');
});

test('abort cancels an active subprocess without awaiting an approval', async t => {
  const root = await fixture(t);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 50);
  try {
    await assert.rejects(runProcess(process.execPath, ['-e', 'setInterval(() => {}, 1000)'],
      {root, log: join(root, 'abort.log'), timeoutMs: 10000, signal: controller.signal}), /Session stopped/);
  } finally { clearTimeout(timer); }
});
