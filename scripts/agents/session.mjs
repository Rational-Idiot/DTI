#!/usr/bin/env node
import {spawn, execFileSync} from 'node:child_process';
import {mkdir, open, readFile, writeFile, rename, rm, access} from 'node:fs/promises';
import {resolve, dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as pause} from 'node:timers/promises';
import {runWorkflow} from './run.mjs';

const here = fileURLToPath(import.meta.url);
const root = resolve(dirname(here), '../..');
const runs = join(root, '.agent-runs');
const stateFile = join(runs, 'session.json');
const stopFile = join(runs, 'STOP');
const args = process.argv.slice(2);
const lenses = [
  'server authorisation, family isolation, validation and session expiry',
  'agreement revisions, dual approval, pause/withdrawal and privacy of summaries',
  'browser state transitions, stale/error states and accessible interactions',
  'existing Android Java capture/queue/bridge enforcement; no Kotlin implementation',
  'automated regression coverage and implementation/documentation accuracy',
  'developer workflow reliability, process cleanup and commit integrity',
];

async function preflight() {
  const gitDir = execFileSync('git', ['rev-parse', '--absolute-git-dir'], {cwd: root, encoding: 'utf8'}).trim();
  const probe = join(gitDir, `kavach-permission-probe-${process.pid}`);
  const handle = await open(probe, 'wx', 0o600);
  await handle.close();
  await rm(probe);
  const options = {cwd: root, encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe']};
  execFileSync(process.env.KAVACH_CODEX || 'codex', ['login', 'status'], options);
  execFileSync(process.env.KAVACH_CODEX || 'codex', ['app-server', '--strict-config',
    '-c', 'approval_policy="never"', '-c', 'sandbox_mode="danger-full-access"',
    '-c', 'agents.enabled=false', '--print-startup-config'], options);
}

async function main() {
  await mkdir(runs, {recursive: true, mode: 0o700});
  if (args.includes('--stop')) {
    await writeFile(stopFile, 'User requested stop.\n', {mode: 0o600});
    console.log('Stop requested. Active agent processes will be cancelled within one second.');
    return;
  }
  if (args.includes('--status')) {
    console.log(await readFile(stateFile, 'utf8'));
    return;
  }
  if (args.includes('--help')) {
    console.log('Usage: npm run agents:loop -- [--background] [--until ISO_DATE | --duration-minutes 120]\n       npm run agents:loop -- --status\n       npm run agents:stop\nFull-access review/refine/commit passes; stops at deadline or first failure.');
    return;
  }
  for (let i = 0; i < args.length; i++) {
    if (['--until', '--duration-minutes'].includes(args[i])) { i++; continue; }
    if (!['--background', '--session-child'].includes(args[i])) throw new Error(`Unknown option: ${args[i]}`);
  }
  const minutes = args.includes('--duration-minutes') ? Number(args[args.indexOf('--duration-minutes') + 1]) : 120;
  const deadline = args.includes('--until') ? Date.parse(args[args.indexOf('--until') + 1]) : Date.now() + minutes * 60_000;
  if (!Number.isFinite(deadline) || deadline <= Date.now() || deadline - Date.now() > 24 * 60 * 60_000) {
    throw new Error('Specify a future deadline within 24 hours.');
  }
  if (!args.includes('--session-child')) {
    try {
      await access(join(runs, 'session.lock'));
      throw new Error('A timed session is already active; inspect its status before starting another.');
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    await rm(stopFile, {force: true});
  }
  await preflight(); // Fail immediately on permissions, missing CLI, login or incompatible config.
  if (args.includes('--background')) {
    const log = await open(join(runs, 'session.log'), 'a', 0o600);
    try {
      const child = spawn(process.execPath, [here, '--session-child', '--until', new Date(deadline).toISOString()], {
        cwd: root, detached: true, stdio: ['ignore', log.fd, log.fd],
      });
      await new Promise((accept, reject) => { child.once('spawn', accept); child.once('error', reject); });
      child.unref();
      let confirmed = false;
      for (let attempt = 0; attempt < 70; attempt++) {
        try {
          const state = JSON.parse(await readFile(stateFile, 'utf8'));
          if (state.pid === child.pid) {
            if (state.status !== 'running') throw new Error(`Session ${state.status}: ${state.error ?? ''}`);
            confirmed = true;
            break;
          }
        } catch (error) { if (error.code !== 'ENOENT') throw error; }
        if (child.exitCode !== null) throw new Error('Background session exited during startup; inspect session.log.');
        await pause(500);
      }
      if (!confirmed) throw new Error('Background session did not confirm startup; inspect session.log.');
      console.log(JSON.stringify({pid: child.pid, deadline: new Date(deadline).toISOString(), log: join(runs, 'session.log'), status: stateFile}));
    } finally { await log.close(); }
    return;
  }
  const lock = join(runs, 'session.lock');
  await mkdir(lock, {mode: 0o700});
  const controller = new AbortController();
  const state = {pid: process.pid, status: 'running', startedAt: new Date().toISOString(),
    deadline: new Date(deadline).toISOString(), passes: []};
  const save = async () => {
    await writeFile(`${stateFile}.tmp`, `${JSON.stringify(state, null, 2)}\n`, {mode: 0o600});
    await rename(`${stateFile}.tmp`, stateFile);
  };
  const stop = () => controller.abort(new Error('Session stopped.'));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  const end = setTimeout(stop, deadline - Date.now());
  let stopping = false;
  const poll = setInterval(() => {
    if (stopping) return;
    stopping = true;
    access(stopFile).then(stop, () => {}).finally(() => { stopping = false; });
  }, 1000);
  try {
    try { await access(stopFile); stop(); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    await save();
    for (let pass = 0; Date.now() < deadline && !controller.signal.aborted; pass++) {
      state.focus = lenses[pass % lenses.length];
      await save();
      const task = `Perform a focused code review and refinement pass on Kavach: ${state.focus}.
Read AGENTS.md and required documentation. Find and fix concrete existing defects;
do not invent features, widen product scope, add Kotlin/Compose, deploy, push or
contact anyone. Use synthetic data. Keep fixes small and test meaningful behaviour.
Do not modify this automation merely to relax a gate. If no defensible defect is
found, leave the worktree unchanged and explain what was inspected. Complete the
required verification; missing required checks must be reported as blocked.
This is an unattended two-hour session; do not request interactive permission.
The coordinator will arrange independent reviews and a local commit.`;
      const result = await runWorkflow({root, task, signal: controller.signal,
        timeoutMs: Math.min(30 * 60_000, Math.max(1, deadline - Date.now()))});
      state.passes.push({focus: state.focus, status: result.status, commit: result.commitHash,
        directory: result.directory, finishedAt: new Date().toISOString()});
      await save();
      await pause(Math.min(5000, Math.max(1, deadline - Date.now())), undefined, {signal: controller.signal});
    }
    state.status = 'finished';
  } catch (error) {
    state.status = controller.signal.aborted ? 'stopped' : 'failed';
    state.error = error.message;
    if (!controller.signal.aborted) process.exitCode = 1;
  } finally {
    clearInterval(poll);
    clearTimeout(end);
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
    state.finishedAt = new Date().toISOString();
    await save();
    await rm(lock, {recursive: true, force: true});
  }
}

main().catch(error => { console.error(`[agents:loop] ${error.message}`); process.exitCode = 1; });
