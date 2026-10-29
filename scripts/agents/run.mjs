#!/usr/bin/env node
import {spawn, execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, writeFile, lstat, readlink, open, rm, rename} from 'node:fs/promises';
import {dirname, resolve, join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const definitions = dirname(fileURLToPath(import.meta.url));
const roles = ['worker', 'reviewer', 'refiner', 'committer'];
const schemas = {worker: 'result', reviewer: 'review', refiner: 'result', committer: 'commit'};

function git(root, args) {
  return execFileSync('git', args[0] === 'check-ignore' ? args : ['--literal-pathspecs', ...args], {
    cwd: root, encoding: 'utf8', timeout: 30_000, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function paths(root) {
  return [...new Set([
    ...git(root, ['diff', '--name-only', '--no-renames', '-z', 'HEAD', '--']).split('\0'),
    ...git(root, ['ls-files', '--others', '--exclude-standard', '-z']).split('\0'),
  ].filter(Boolean))].sort();
}

function assertBaseline(root, head, allowStaged = false) {
  if (git(root, ['rev-parse', 'HEAD']).trim() !== head) throw new Error('HEAD changed outside the coordinator.');
  if (!allowStaged && git(root, ['diff', '--cached', '--name-only', '-z'])) throw new Error('Index changed outside the coordinator.');
}

async function snapshot(root, head, allowStaged = false) {
  assertBaseline(root, head, allowStaged);
  const files = paths(root);
  const hash = createHash('sha256').update(head);
  const objectFormat = git(root, ['rev-parse', '--show-object-format']).trim();
  const entries = {};
  for (const file of files) {
    hash.update(JSON.stringify(file));
    try {
      const info = await lstat(join(root, file));
      hash.update(String(info.mode));
      const content = info.isSymbolicLink() ? Buffer.from(await readlink(join(root, file))) : await readFile(join(root, file));
      hash.update(content);
      const blob = createHash(objectFormat).update(`blob ${content.length}\0`).update(content).digest('hex');
      entries[file] = `${info.isSymbolicLink() ? '120000' : info.mode & 0o111 ? '100755' : '100644'} ${blob} 0`;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error; // Deleted files are already represented in the diff.
      hash.update('deleted');
    }
  }
  return {files, digest: hash.digest('hex'), entries};
}

export function checksFor(files) {
  const commands = [];
  if (files.some(file => file.startsWith('web/'))) commands.push(['npm', ['run', 'android:sync']]);
  if (files.some(file => !/\.(md|txt)$/i.test(file))) {
    commands.push(['npm', ['run', 'check']], ['npm', ['test']]);
  }
  if (files.some(file => file.startsWith('android/') && !file.startsWith('android/app/src/main/assets/')) ||
      files.includes('scripts/build-android.sh')) commands.push(['bash', ['scripts/build-android.sh']]);
  return commands;
}

// No shell interpolation. Each process gets its own group so cancellation also
// stops its command children on Unix. Logs and final responses stay private.
export async function runProcess(command, args, {root, log, input, timeoutMs, signal}) {
  signal?.throwIfAborted();
  const handle = await open(log, 'w', 0o600);
  try {
    await new Promise((accept, reject) => {
      const child = spawn(command, args, {
        cwd: root, detached: process.platform !== 'win32',
        stdio: [input === undefined ? 'ignore' : 'pipe', handle.fd, handle.fd],
      });
      let reason;
      let killTimer;
      const kill = signal => {
        if (!child.pid) return;
        try {
          if (process.platform === 'win32') child.kill(signal);
          else process.kill(-child.pid, signal);
        } catch (error) { if (error.code !== 'ESRCH') throw error; }
      };
      const stop = message => {
        reason ??= message;
        kill('SIGTERM');
        killTimer ??= setTimeout(() => kill('SIGKILL'), 5000);
      };
      const interrupt = () => stop('Interrupted; no commit will be made.');
      const abort = () => stop('Session stopped or deadline reached.');
      signal?.addEventListener('abort', abort, {once: true});
      if (signal?.aborted) abort();
      process.on('SIGINT', interrupt);
      process.on('SIGTERM', interrupt);
      const timer = setTimeout(() => stop('Stage timed out; no commit will be made.'), timeoutMs);
      const cleanup = () => {
        clearTimeout(timer);
        clearTimeout(killTimer);
        process.off('SIGINT', interrupt);
        process.off('SIGTERM', interrupt);
        signal?.removeEventListener('abort', abort);
      };
      child.once('error', error => { cleanup(); reject(error); });
      child.once('exit', (code, signal) => {
        // A shell/agent can exit before its descendants. Do not let background
        // writers survive into the next stage, even on a successful exit.
        if (process.platform !== 'win32') kill('SIGKILL');
        cleanup();
        if (reason || code !== 0) reject(new Error(reason ?? `${command} failed (${signal ?? code}); see ${log}`));
        else accept();
      });
      if (input !== undefined) {
        child.stdin.on('error', error => { if (error.code !== 'EPIPE') stop(error.message); });
        child.stdin.end(input);
      }
    });
  } finally { await handle.close(); }
}

function validate(result, role) {
  if (!result || typeof result.summary !== 'string' || !result.summary.trim()) throw new Error(`${role}: missing summary.`);
  const allowed = role === 'reviewer' ? ['approved', 'changes_requested', 'blocked'] :
    role === 'committer' ? ['ready', 'blocked'] : ['complete', 'blocked'];
  if (!allowed.includes(result.status)) throw new Error(`${role}: invalid status.`);
  if (role === 'reviewer') {
    if (!Array.isArray(result.findings)) throw new Error('Reviewer omitted findings.');
    for (const finding of result.findings) {
      if (!['critical', 'high', 'medium', 'low'].includes(finding.severity) ||
          !Number.isInteger(finding.line) || finding.line < 1 ||
          ['file', 'evidence', 'fix'].some(key => typeof finding[key] !== 'string' || !finding[key].trim())) {
        throw new Error('Reviewer returned a malformed finding.');
      }
    }
    if (result.status === 'approved' && result.findings.length) throw new Error('Approval contains unresolved findings.');
    if (result.status === 'changes_requested' && !result.findings.length) throw new Error('Changes requested without findings.');
  }
  if (role === 'committer' && (typeof result.message !== 'string' ||
      (result.status === 'ready' && (!result.message.trim() || /[\r\n\0]/.test(result.message))))) {
    throw new Error('Invalid commit message.');
  }
}

export function agentArgs(root, schema, output) {
  return ['exec', '--cd', root, '--strict-config', '--dangerously-bypass-approvals-and-sandbox',
    '-c', 'agents.enabled=false', '--output-schema', schema, '--output-last-message', output, '-'];
}

export async function runWorkflow({root = projectRoot, task, commit = true, maxRounds = 3,
  timeoutMs = 30 * 60 * 1000, dryRun = false, signal}, adapters = {}) {
  signal?.throwIfAborted();
  if (typeof task !== 'string' || !task.trim()) throw new Error('Supply a nonempty task.');
  if (!Number.isInteger(maxRounds) || maxRounds < 0 || maxRounds > 10) throw new Error('max-rounds must be 0–10.');
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2_147_483_647) throw new Error('timeout must be positive and within the Node timer limit.');
  root = resolve(root);
  if (resolve(git(root, ['rev-parse', '--show-toplevel']).trim()) !== root) {
    throw new Error('Run at the Kavach Git root; enclosing repositories are not supported.');
  }
  const head = git(root, ['rev-parse', 'HEAD']).trim();
  const plan = {root, head, commit, maxRounds, timeoutMs,
    permissions: 'danger-full-access; approvals disabled; OS and managed policies still apply',
    stages: ['worker', 'checks', 'correctness + privacy reviewers', 'refiner → checks → re-review (if needed)',
      'committer', commit ? 'local Git commit' : 'leave approved changes uncommitted'],
    command: agentArgs(root, '<schema>', '<result>')};
  if (dryRun) return plan;
  if (git(root, ['status', '--porcelain=v1', '--untracked-files=all'])) {
    throw new Error('Start with a clean worktree and index. Commit or move existing work yourself; nothing was changed.');
  }
  if (!git(root, ['check-ignore', '.agent-runs/probe']).trim()) throw new Error('.agent-runs/ must be ignored.');

  const runRoot = join(root, '.agent-runs');
  await mkdir(runRoot, {recursive: true, mode: 0o700});
  const lock = join(runRoot, 'lock');
  try { await mkdir(lock, {mode: 0o700}); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error('A workflow lock exists. Stop the previous run before removing .agent-runs/lock.');
    throw error;
  }
  let directory;
  const report = {...plan, status: 'running', stages: []};
  try {
    directory = await mkdtemp(join(runRoot, 'run-'));
    let pendingSave = Promise.resolve();
    const save = () => {
      const contents = `${JSON.stringify(report, null, 2)}\n`;
      pendingSave = pendingSave.then(async () => {
        const temporary = join(directory, 'report.tmp');
        await writeFile(temporary, contents, {mode: 0o600});
        await rename(temporary, join(directory, 'report.json'));
      });
      return pendingSave;
    };
    await writeFile(join(directory, 'task.txt'), task, {mode: 0o600});
    const prompts = Object.fromEntries(await Promise.all(roles.map(async role =>
      [role, await readFile(join(definitions, `${role}.md`), 'utf8')])));
    prompts.refiner += `\n\nImplementation instructions:\n${prompts.worker}`;
    // Freeze schemas before agents can change workflow files for a task.
    for (const schema of new Set(Object.values(schemas))) {
      await writeFile(join(directory, `${schema}.schema.json`),
        await readFile(join(definitions, `${schema}.schema.json`)), {mode: 0o600});
    }
    const execute = adapters.runProcess ?? runProcess;
    const agent = async (role, id, context) => {
      signal?.throwIfAborted();
      console.log(`[agents] ${id}`);
      const prompt = `${prompts[role]}\n\nTask:\n${task}\n\nStarting HEAD: ${head}\nProject root: ${root}\n\nContext:\n${JSON.stringify(context, null, 2)}\n`;
      await writeFile(join(directory, `${id}.prompt.txt`), prompt, {mode: 0o600});
      let result;
      if (adapters.runAgent) result = await adapters.runAgent(role, id, context);
      else {
        const output = join(directory, `${id}.json`);
        // Pre-create with private permissions before Codex writes the response.
        await writeFile(output, '', {mode: 0o600});
        await execute(process.env.KAVACH_CODEX || 'codex',
          agentArgs(root, join(directory, `${schemas[role]}.schema.json`), output),
          {root, log: join(directory, `${id}.log`), input: prompt, timeoutMs, signal});
        result = JSON.parse(await readFile(output, 'utf8'));
      }
      validate(result, role);
      report.stages.push({id, ...result});
      await save();
      if (result.status === 'blocked') throw new Error(`${id} blocked: ${result.summary}`);
      return result;
    };
    let implementation = await agent('worker', 'worker', {});
    let approved;
    let reviews;
    for (let round = 0; round <= maxRounds; round++) {
      assertBaseline(root, head);
      let current = await snapshot(root, head);
      if (!current.files.length) {
        if (round > 0) throw new Error('Refinement erased all task changes; scope requires a new review.');
        report.status = 'no_changes';
        await save();
        return {...report, directory};
      }
      const checks = [];
      for (const [command, args] of checksFor(current.files)) {
        signal?.throwIfAborted();
        const name = [command, ...args].join(' ');
        console.log(`[agents] ${name}`);
        await execute(command, args, {root, log: join(directory, `checks-${round}-${checks.length}.log`), timeoutMs, signal});
        checks.push(name);
      }
      git(root, ['diff', '--check']);
      current = await snapshot(root, head); // Includes generated assets from checks.
      report.stages.push({id: `checks-${round}`, commands: [...checks, 'git diff --check'], status: 'passed'});
      await save();
      const results = await Promise.allSettled(['correctness', 'privacy'].map(lens =>
        agent('reviewer', `review-${round}-${lens}`, {lens, implementation, ...current, checks})));
      // Wait for BOTH reviewers even if one fails, before releasing the lock.
      if ((await snapshot(root, head)).digest !== current.digest) throw new Error('Reviewer changed the reviewed tree.');
      const failed = results.find(result => result.status === 'rejected');
      if (failed) throw failed.reason;
      reviews = results.map(result => result.value);
      if (reviews.every(review => review.status === 'approved')) { approved = current; break; }
      if (round === maxRounds) throw new Error('Refinement limit reached with unresolved findings; no commit.');
      implementation = await agent('refiner', `refine-${round + 1}`, {reviews, ...current});
    }
    const readiness = await agent('committer', 'committer', {reviews, ...approved,
      checks: report.stages.filter(stage => stage.id.startsWith('checks-'))});
    if ((await snapshot(root, head)).digest !== approved.digest) throw new Error('Tree changed after review approval.');
    report.files = approved.files;
    report.digest = approved.digest;
    report.message = readiness.message;
    if (commit) {
      signal?.throwIfAborted();
      git(root, ['add', '--', ...approved.files]);
      git(root, ['diff', '--cached', '--check']);
      if ((await snapshot(root, head, true)).digest !== approved.digest) throw new Error('Staged content differs from the approved tree.');
      for (const file of approved.files) {
        const entry = git(root, ['ls-files', '--stage', '-z', '--', file]).split('\t')[0];
        if (entry !== (approved.entries[file] ?? '')) {
          throw new Error('Staged bytes or mode differ from reviewed files (possibly a Git filter); inspect the index.');
        }
      }
      // Staging must represent exactly the reviewed paths, with no new work.
      const staged = git(root, ['diff', '--cached', '--name-only', '--no-renames', '-z']).split('\0').filter(Boolean).sort();
      if (JSON.stringify(staged) !== JSON.stringify(approved.files) ||
          git(root, ['diff', '--name-only', '-z']) || git(root, ['ls-files', '--others', '--exclude-standard', '-z'])) {
        throw new Error('Worktree or staged paths changed before commit.');
      }
      const expectedTree = git(root, ['write-tree']).trim();
      await runProcess('git', ['commit', '-m', readiness.message], {
        root, log: join(directory, 'git-commit.log'), timeoutMs, signal,
      });
      report.commitHash = git(root, ['rev-parse', 'HEAD']).trim();
      report.status = 'committed';
      if (git(root, ['rev-parse', 'HEAD^{tree}']).trim() !== expectedTree ||
          git(root, ['rev-parse', 'HEAD^']).trim() !== head) {
        throw new Error('Commit completed but its tree or parent differs from the approved change; inspect the commit.');
      }
      if (git(root, ['status', '--porcelain=v1', '--untracked-files=all'])) {
        throw new Error('Commit completed but hooks or another process left changes; inspect Git status.');
      }
    } else report.status = 'approved_uncommitted';
    await save();
    return {...report, directory};
  } catch (error) {
    report.status = 'failed';
    report.error = error.message;
    if (directory) {
      await writeFile(join(directory, 'report.json'), `${JSON.stringify(report, null, 2)}\n`, {mode: 0o600});
      console.error(`[agents] Report: ${relative(root, directory)}/report.json`);
    }
    throw error;
  } finally { await rm(lock, {recursive: true, force: true}); }
}

async function main() {
  const args = process.argv.slice(2);
  const options = {};
  const words = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      console.log('Usage: npm run agents -- [--dry-run] [--no-commit] [--max-rounds 0..10] [--timeout-minutes N] [--task-file PATH | TASK]\n\nRuns independent Codex agents with full filesystem/network permissions and no command approvals.\nRequires a clean Kavach worktree, Codex CLI 0.174.0+, and an existing Codex login.\nCreates a local commit after passing checks and reviews; never pushes.');
      return;
    }
    if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--no-commit') options.commit = false;
    else if (['--max-rounds', '--timeout-minutes', '--task-file'].includes(arg)) {
      const value = args[++i];
      if (value === undefined) throw new Error(`Missing value for ${arg}.`);
      if (arg === '--task-file') options.task = await readFile(resolve(value), 'utf8');
      else if (arg === '--max-rounds') options.maxRounds = Number(value);
      else options.timeoutMs = Number(value) * 60 * 1000;
    } else if (arg.startsWith('--')) throw new Error(`Unknown option: ${arg}`);
    else words.push(arg);
  }
  if (options.task !== undefined && words.length) throw new Error('Use either task text or --task-file.');
  options.task ??= words.join(' ');
  const result = await runWorkflow(options);
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(`[agents] ${error.message}`); process.exitCode = 1; });
}
