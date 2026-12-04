import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {backupDatabase, restoreDatabase, verifySqlite} from '../scripts/backup-db.mjs';

const pass = 'a long synthetic passphrase';
const opToken = 'operator-secret-token-24chars-min';

async function fixture(t, extraEnv = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), 'kavach-p14-p16-'));
  let child, origin;
  async function start() {
    child = spawn(process.execPath, ['server/index.mjs'], {
      env: {
        ...process.env,
        HOST: '127.0.0.1',
        PORT: '0',
        DATA_DIR: directory,
        GEMINI_API_KEY: '',
        PUBLIC_ORIGIN: '',
        NODE_ENV: 'test',
        COOKIE_SECURE: 'false',
        ...extraEnv
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    origin = await new Promise((resolve, reject) => {
      let log = '';
      const timeout = setTimeout(() => reject(new Error('Server startup timed out')), 10000);
      child.stdout.on('data', value => {
        log += value;
        const match = log.match(/http:\/\/127\.0\.0\.1:\d+/);
        if (match) {clearTimeout(timeout); resolve(match[0]);}
      });
      child.once('exit', code => {clearTimeout(timeout); reject(new Error(`Server exited ${code}`));});
    });
  }
  async function stop() {
    if (child?.exitCode === null) {
      const exited = new Promise(resolve => child.once('exit', resolve));
      child.kill();
      await exited;
    }
  }
  t.after(async () => {await stop(); await rm(directory, {recursive: true, force: true});});
  await start();

  async function request(endpoint, method = 'GET', data, identity) {
    const headers = {'Content-Type': 'application/json', Origin: origin};
    if (identity?.cookie) {
      headers.Cookie = identity.cookie;
      if (identity.csrf) headers['X-CSRF-Token'] = identity.csrf;
    }
    if (identity?.token) headers.Authorization = `Bearer ${identity.token}`;
    const response = await fetch(origin + endpoint, {
      method,
      headers,
      body: data === undefined ? undefined : JSON.stringify(data)
    });
    const value = await response.json();
    return {status: response.status, data: value, cookie: response.headers.get('set-cookie')?.split(';')[0], csrf: value?.csrfToken};
  }

  return {request, directory, stop, start};
}

test('P-16: multi-parent and multi-teen memberships preserve isolation and independent agreements', async t => {
  const {request} = await fixture(t);
  const parent1 = await request('/api/v1/accounts', 'POST', {username: 'parent.one', password: pass});
  const parent2 = await request('/api/v1/accounts', 'POST', {username: 'parent.two', password: pass});
  assert.equal(parent1.status, 201);
  assert.equal(parent2.status, 201);

  const fam = await request('/api/v1/families', 'POST', {age: '13–15', teenLabel: 'Older Teen'}, parent1);
  assert.equal(fam.status, 201);
  const fid = fam.data.family.id;

  // Teen 1 joins
  const t1Inv = await request(`/api/v1/families/${fid}/invitations`, 'POST', {intendedRole: 'teen', purpose: 'join'}, parent1);
  const t1Ex = await request('/api/v1/invitations/exchange', 'POST', {code: t1Inv.data.code, platform: 'browser'});
  const teen1 = {token: t1Ex.data.token};
  const teen1Id = t1Ex.data.teenId;

  // Parent 2 joins via parent invitation
  const p2Inv = await request(`/api/v1/families/${fid}/invitations`, 'POST', {intendedRole: 'parent'}, parent1);
  assert.equal(p2Inv.status, 201);
  // Teen cannot accept a parent invite
  assert.equal((await request('/api/v1/invitations/exchange', 'POST', {code: p2Inv.data.code})).status, 401);
  const p2Ex = await request('/api/v1/invitations/exchange', 'POST', {code: p2Inv.data.code}, parent2);
  assert.equal(p2Ex.status, 200);
  assert.equal(p2Ex.data.familyId, fid);
  assert.equal((await request('/api/v1/me', 'GET', undefined, parent2)).data.familyId, fid);

  // Teen 2 joins via add_teen invitation
  const t2Inv = await request(`/api/v1/families/${fid}/invitations`, 'POST', {intendedRole: 'teen', purpose: 'add_teen'}, parent2);
  const t2Ex = await request('/api/v1/invitations/exchange', 'POST', {code: t2Inv.data.code, age: '16–17', teenLabel: 'Younger Teen'});
  assert.equal(t2Ex.status, 200);
  const teen2 = {token: t2Ex.data.token};
  const teen2Id = t2Ex.data.teenId;
  assert.notEqual(teen1Id, teen2Id);

  // Approve Teen 1 only; Teen 2 remains unapproved & isolated
  await request(`/api/v1/teens/${teen1Id}/agreement/approval`, 'PUT', {expectedRevision: 1, approve: true}, parent2);
  await request(`/api/v1/teens/${teen1Id}/agreement/approval`, 'PUT', {expectedRevision: 1, approve: true}, teen1);

  const check1 = await request(`/api/v1/teens/${teen1Id}/checks`, 'POST', {text: 'Send me your OTP now', requestId: 'multi-teen-1'}, teen1);
  assert.equal(check1.status, 200);
  assert.equal((await request(`/api/v1/teens/${teen2Id}/checks`, 'POST', {text: 'Send me your OTP now', requestId: 'multi-teen-2'}, teen2)).status, 403);
  assert.equal((await request(`/api/v1/teens/${teen1Id}/summaries`, 'GET', undefined, teen2)).status, 404, 'teen 2 cannot read teen 1 summaries');

  // Parent 2 can read Teen 1 summaries, and deleting Parent 1's account keeps family intact for Parent 2
  const t1Sums = await request(`/api/v1/teens/${teen1Id}/summaries`, 'GET', undefined, parent2);
  assert.equal(t1Sums.status, 200);
  assert.equal(t1Sums.data.summaries.length, 1);

  const fState = await request(`/api/v1/families/${fid}/state`, 'GET', undefined, parent1);
  const p1Member = fState.data.members.find(m => m.username === 'parent.one');
  const p2Member = fState.data.members.find(m => m.username === 'parent.two');
  assert.ok(p1Member && p2Member);

  // Removing Parent 2 revokes access while keeping family intact; cannot remove sole remaining parent
  assert.equal((await request(`/api/v1/families/${fid}/memberships/${p2Member.id}`, 'DELETE', undefined, parent1)).status, 200);
  assert.equal((await request(`/api/v1/families/${fid}/state`, 'GET', undefined, parent2)).status, 404);
  assert.equal((await request(`/api/v1/families/${fid}/memberships/${p1Member.id}`, 'DELETE', undefined, parent1)).status, 409);
});

test('P-14: operator endpoints enforce strict separation, redact family content, log audit, and backup/restore works', async t => {
  const unconf = await fixture(t, {KAVACH_OPERATOR_TOKEN: ''});
  assert.equal((await unconf.request('/api/v1/operator/health', 'GET', undefined, {token: opToken})).status, 503);

  const {request, directory, stop, start} = await fixture(t, {KAVACH_OPERATOR_TOKEN: opToken});
  const parent = await request('/api/v1/accounts', 'POST', {username: 'parent.op', password: pass});
  const fam = await request('/api/v1/families', 'POST', {age: '13–15'}, parent);
  const fid = fam.data.family.id;
  const inv = await request(`/api/v1/families/${fid}/invitations`, 'POST', {}, parent);
  const ex = await request('/api/v1/invitations/exchange', 'POST', {code: inv.data.code});
  const teen = {token: ex.data.token};
  await request(`/api/v1/teens/${fid}/agreement/approval`, 'PUT', {expectedRevision: 1, approve: true}, parent);
  await request(`/api/v1/teens/${fid}/agreement/approval`, 'PUT', {expectedRevision: 1, approve: true}, teen);
  await request(`/api/v1/teens/${fid}/checks`, 'POST', {text: 'SECRET_CONVERSATION_OTP', requestId: 'op-check-1'}, teen);

  // Parent/teen/wrong token cannot access operator; operator cannot access family content
  assert.equal((await request('/api/v1/operator/health', 'GET', undefined, parent)).status, 401);
  assert.equal((await request('/api/v1/operator/health', 'GET', undefined, teen)).status, 401);
  assert.equal((await request('/api/state', 'GET', undefined, {token: opToken})).status, 401);
  assert.equal((await request(`/api/v1/families/${fid}/state`, 'GET', undefined, {token: opToken})).status, 401);

  const health = await request('/api/v1/operator/health', 'GET', undefined, {token: opToken});
  assert.equal(health.status, 200);
  assert.equal(health.data.schemaVersion, 5);
  assert.equal(health.data.counts.families, 1);

  const meta = await request(`/api/v1/operator/families/${fid}`, 'GET', undefined, {token: opToken});
  assert.equal(meta.status, 200);
  assert.equal(meta.data.familyId, fid);
  assert.equal(meta.data.memberCount, 2);
  assert.equal(JSON.stringify(meta.data).includes('parent.op'), false);
  assert.equal(JSON.stringify(meta.data).includes('SECRET_CONVERSATION_OTP'), false);
  assert.equal(JSON.stringify(meta.data).includes('Personal information'), false);

  const opAudit = await request('/api/v1/operator/audit', 'GET', undefined, {token: opToken});
  assert.equal(opAudit.status, 200);
  assert.ok(opAudit.data.events.some(e => e.action === 'OPERATOR_METADATA_LOOKUP'));

  const famAudit = await request(`/api/v1/families/${fid}/audit`, 'GET', undefined, parent);
  assert.ok(famAudit.data.events.some(e => e.action === 'OPERATOR_METADATA_LOOKUP'));

  // Backup -> delete family -> restore -> verify family & summary returned cleanly
  const dbPath = path.join(directory, 'kavach.sqlite');
  const backupPath = path.join(directory, 'backup.sqlite');
  const bak = await backupDatabase(dbPath, backupPath);
  assert.equal(bak.ok, true);
  assert.equal(bak.schemaVersion, 5);
  assert.equal((await verifySqlite(backupPath)).ok, true);

  await request(`/api/v1/families/${fid}/deletions`, 'POST', {}, parent);
  assert.equal((await request(`/api/v1/families/${fid}/state`, 'GET', undefined, parent)).status, 404);

  await stop();
  await restoreDatabase(backupPath, dbPath);
  await start();

  const afterRestore = await request(`/api/v1/families/${fid}/state`, 'GET', undefined, parent);
  assert.equal(afterRestore.status, 200);
  assert.equal(afterRestore.data.events.length, 1);
});

