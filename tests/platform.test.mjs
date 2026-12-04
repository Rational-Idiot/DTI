import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, readdir, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

const pass = 'a long synthetic passphrase';

async function fixture(t) {
  const directory = await mkdtemp(path.join(tmpdir(), 'kavach-platform-'));
  const child = spawn(process.execPath, ['server/index.mjs'], {
    env: {...process.env, HOST: '127.0.0.1', PORT: '0', DATA_DIR: directory, GEMINI_API_KEY: '', PUBLIC_ORIGIN: '', NODE_ENV: 'test', COOKIE_SECURE: 'false'},
    stdio: ['ignore', 'pipe', 'pipe']
  });
  t.after(async () => {
    if (child.exitCode === null) {
      const exited = new Promise(resolve => child.once('exit', resolve));
      child.kill();
      await exited;
    }
    await rm(directory, {recursive: true, force: true});
  });
  const origin = await new Promise((resolve, reject) => {
    let log = '';
    const timeout = setTimeout(() => reject(new Error('Platform server timed out')), 10000);
    child.stdout.on('data', value => {
      log += value;
      const match = log.match(/http:\/\/127\.0\.0\.1:\d+/);
      if (match) {clearTimeout(timeout); resolve(match[0]);}
    });
    child.once('exit', code => {clearTimeout(timeout); reject(new Error(`Server exited ${code}`));});
  });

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
    const text = await response.text();
    let value;
    try {value = JSON.parse(text);} catch {value = text;}
    return {status: response.status, data: value, raw: text, cookie: response.headers.get('set-cookie')?.split(';')[0], csrf: value?.csrfToken};
  }

  async function register(name = 'parent.platform') {
    const r = await request('/api/v1/accounts', 'POST', {username: name, password: pass});
    assert.equal(r.status, 201);
    return r;
  }

  return {request, register, directory, origin};
}

test('M2/M3: parent-first family, invite lifecycle, device binding, status self-report, capture lease and replacement', async t => {
  const {request, register} = await fixture(t);
  const parent = await register('parent.m2');
  const outsider = await register('outsider.m2');

  const famRes = await request('/api/v1/families', 'POST', {age: '13–15'}, parent);
  assert.equal(famRes.status, 201);
  const fid = famRes.data.family.id;
  assert.equal(famRes.data.family.parentPaired, true);
  assert.equal(famRes.data.family.teenConnected, false);
  assert.equal((await request('/api/v1/families', 'POST', {}, parent)).status, 409);

  // Issue, cancel, renew, and exchange invitation
  const inv1 = await request(`/api/v1/families/${fid}/invitations`, 'POST', {}, parent);
  assert.equal(inv1.status, 201);
  assert.equal((await request(`/api/v1/families/${fid}/invitations`, 'DELETE', undefined, outsider)).status, 404);
  assert.equal((await request(`/api/v1/families/${fid}/invitations/${inv1.data.invitation.id}`, 'DELETE', undefined, parent)).status, 200);
  assert.equal((await request('/api/v1/invitations/exchange', 'POST', {code: inv1.data.code})).status, 400);

  const inv2 = await request(`/api/v1/families/${fid}/invitations`, 'POST', {}, parent);
  assert.equal(inv2.status, 201);
  const listInv = await request(`/api/v1/families/${fid}/invitations`, 'GET', undefined, parent);
  assert.equal(listInv.data.invitations.length, 2);
  assert.equal(JSON.stringify(listInv.data).includes(inv2.data.code), false, 'raw invite code must not be re-exposed');

  // Parent cannot become teen via exchange
  assert.equal((await request('/api/v1/invitations/exchange', 'POST', {code: inv2.data.code}, parent)).status, 403);

  // Simultaneous exchange consumes invitation only once
  const [ex1, ex2] = await Promise.all([
    request('/api/v1/invitations/exchange', 'POST', {code: inv2.data.code, age: '16–17', platform: 'android', label: 'Pixel Teen'}),
    request('/api/v1/invitations/exchange', 'POST', {code: inv2.data.code, age: '16–17', platform: 'android', label: 'Pixel Teen'})
  ]);
  assert.deepEqual([ex1.status, ex2.status].sort(), [200, 400]);
  const teenWin = ex1.status === 200 ? ex1 : ex2;
  const teen = {token: teenWin.data.token};
  const deviceId = teenWin.data.deviceId;
  assert.equal(teenWin.data.state.age, '16–17');
  assert.equal(teenWin.data.state.teenConnected, true);
  assert.equal(teenWin.data.state.active, false);

  // Device status self-report & stale version rejection
  const rep1 = await request(`/api/v1/devices/${deviceId}/status`, 'PUT', {
    accessibilityEnabled: true, notificationsEnabled: true, queuedCount: 0, reasonCode: 'ok', statusVersion: 2
  }, teen);
  assert.equal(rep1.status, 200);
  assert.equal(rep1.data.deviceStatus.accessibilityEnabled, true);
  assert.equal(rep1.data.deviceStatus.stale, false);
  assert.equal((await request(`/api/v1/devices/${deviceId}/status`, 'PUT', {
    accessibilityEnabled: false, notificationsEnabled: false, queuedCount: 0, statusVersion: 1
  }, teen)).status, 409);

  // Capture lease requires both approvals and unpaused state
  assert.equal((await request(`/api/v1/devices/${deviceId}/capture-lease`, 'POST', {}, teen)).status, 403);
  await request(`/api/v1/teens/${fid}/agreement/approval`, 'PUT', {expectedRevision: 1, approve: true}, parent);
  await request(`/api/v1/teens/${fid}/agreement/approval`, 'PUT', {expectedRevision: 1, approve: true}, teen);
  const lease = await request(`/api/v1/devices/${deviceId}/capture-lease`, 'POST', {}, teen);
  assert.equal(lease.status, 200);
  assert.equal(lease.data.revision, 1);
  assert.equal(lease.data.allowedCapabilities.text, true);

  // Versioned policy & participation conflict checks
  const pol = await request(`/api/v1/teens/${fid}/agreement/revisions`, 'POST', {expectedRevision: 1, cloudAnalysis: true, visualAnalysis: false}, parent);
  assert.equal(pol.status, 201);
  assert.equal(pol.data.revision, 2);
  assert.equal((await request(`/api/v1/teens/${fid}/agreement/approval`, 'PUT', {expectedRevision: 1, approve: true}, teen)).status, 409);
  await request(`/api/v1/teens/${fid}/agreement/approval`, 'PUT', {expectedRevision: 2, approve: true}, parent);
  await request(`/api/v1/teens/${fid}/agreement/approval`, 'PUT', {expectedRevision: 2, approve: true}, teen);

  const curState = await request(`/api/v1/families/${fid}/state`, 'GET', undefined, parent);
  assert.equal((await request(`/api/v1/teens/${fid}/participation`, 'PUT', {expectedStateVersion: curState.data.stateVersion + 99, paused: true}, parent)).status, 409);
  assert.equal((await request(`/api/v1/teens/${fid}/participation`, 'PUT', {expectedStateVersion: curState.data.stateVersion, paused: true}, parent)).status, 200);

  // Device revocation & replacement flow resets teen approval (D-05)
  const rev = await request(`/api/v1/families/${fid}/devices/${deviceId}`, 'DELETE', undefined, parent);
  assert.equal(rev.status, 200);
  assert.equal(rev.data.state.childApproved, false);
  assert.equal((await request(`/api/v1/families/${fid}/state`, 'GET', undefined, teen)).status, 401);

  const repInv = await request(`/api/v1/families/${fid}/invitations`, 'POST', {purpose: 'device_replacement'}, parent);
  assert.equal(repInv.status, 201);
  const replaced = await request('/api/v1/invitations/exchange', 'POST', {code: repInv.data.code, platform: 'android', label: 'New Phone'});
  assert.equal(replaced.status, 200);
  assert.equal(replaced.data.state.childApproved, false);
  assert.equal(replaced.data.state.devices.filter(d => !d.revoked).length, 1);
});

test('M4/M5/M6: pagination, review conflicts, generation invalidation, export/audit/deletion and generic notifications', async t => {
  const {request, register, directory} = await fixture(t);
  const parent = await register('parent.m4');
  const outsider = await register('outsider.m4');

  const fam = await request('/api/v1/families', 'POST', {age: '13–15'}, parent);
  const fid = fam.data.family.id;
  const inv = await request(`/api/v1/families/${fid}/invitations`, 'POST', {}, parent);
  const ex = await request('/api/v1/invitations/exchange', 'POST', {code: inv.data.code, platform: 'browser'});
  const teen = {token: ex.data.token};

  await request(`/api/v1/teens/${fid}/agreement/approval`, 'PUT', {expectedRevision: 1, approve: true}, parent);
  await request(`/api/v1/teens/${fid}/agreement/approval`, 'PUT', {expectedRevision: 1, approve: true}, teen);

  // M6: Opt into generic notifications
  assert.equal((await request('/api/v1/me/notifications', 'PUT', {enabled: true}, parent)).status, 200);

  // Submit 3 checks with private markers
  const samples = [
    {text: 'PRIVATE_MARKER_1: Send me your OTP right now', requestId: 'req-m4-check-001'},
    {text: 'PRIVATE_MARKER_2: Buy now! Only 1 minute left!', requestId: 'req-m4-check-002'},
    {text: 'PRIVATE_MARKER_3: Are we meeting at school tomorrow?', requestId: 'req-m4-check-003'}
  ];
  const createdIds = [];
  for (const s of samples) {
    const res = await request(`/api/v1/teens/${fid}/checks`, 'POST', {...s, expectedRevision: 1, expectedGeneration: 1}, teen);
    assert.equal(res.status, 200);
    createdIds.push(res.data.id);
  }
  // Idempotent retry returns same ID
  const dup = await request(`/api/v1/teens/${fid}/checks`, 'POST', samples[0], teen);
  assert.equal(dup.status, 200);
  assert.equal(dup.data.id, createdIds[0]);

  // Verify raw markers absent from SQLite/WAL and generic notifications
  for (const file of await readdir(directory)) {
    const bytes = await readFile(path.join(directory, file));
    for (const marker of ['PRIVATE_MARKER_1', 'PRIVATE_MARKER_2', 'PRIVATE_MARKER_3']) {
      assert.equal(bytes.includes(Buffer.from(marker)), false, 'source text must not reach SQLite/WAL');
    }
  }

  // M6: Generic notifications delivered without categories or source text
  const notifs = await request('/api/v1/me/notifications', 'GET', undefined, parent);
  assert.equal(notifs.status, 200);
  assert.equal(notifs.data.notifications.length, 2, 'only non-clear checks schedule parent notifications');
  assert.equal(notifs.data.notifications[0].message, 'A family summary is ready');
  assert.equal(JSON.stringify(notifs.data).includes('privacy'), false);
  assert.equal((await request(`/api/v1/me/notifications/${notifs.data.notifications[0].id}/read`, 'POST', {}, parent)).status, 200);

  // M4: Cursor pagination & combined filters
  const page1 = await request(`/api/v1/teens/${fid}/summaries?limit=2`, 'GET', undefined, parent);
  assert.equal(page1.status, 200);
  assert.equal(page1.data.summaries.length, 2);
  assert.equal(page1.data.hasMore, true);
  assert.equal(page1.data.scope.totalInFamily, 3);
  const page2 = await request(`/api/v1/teens/${fid}/summaries?limit=2&cursor=${encodeURIComponent(page1.data.nextCursor)}`, 'GET', undefined, parent);
  assert.equal(page2.status, 200);
  assert.equal(page2.data.summaries.length, 1);
  assert.equal(page2.data.hasMore, false);
  assert.equal((await request(`/api/v1/teens/${fid}/summaries`, 'GET', undefined, outsider)).status, 404);

  // M4: Concurrent review conflict detection (409)
  const targetId = createdIds[0];
  const rev1 = await request(`/api/v1/teens/${fid}/summaries/${targetId}/review`, 'PUT', {reviewed: true, expectedVersion: 1}, parent);
  assert.equal(rev1.status, 200);
  assert.equal(rev1.data.reviewVersion, 2);
  const staleReview = await request(`/api/v1/teens/${fid}/summaries/${targetId}/review`, 'PUT', {reviewed: false, expectedVersion: 1}, parent);
  assert.equal(staleReview.status, 409);
  assert.equal(staleReview.data.code, 'REVIEW_VERSION_CONFLICT');
  assert.equal(staleReview.data.current.status, 'reviewed');

  // M5: Export & authorization check
  const exp = await request(`/api/v1/teens/${fid}/exports`, 'POST', {}, parent);
  assert.equal(exp.status, 201);
  const dl = await request(exp.data.request.downloadUrl, 'GET', undefined, parent);
  assert.equal(dl.status, 200);
  assert.equal(dl.data.summaries.length, 3);
  assert.equal(JSON.stringify(dl.data).includes('PRIVATE_MARKER'), false);
  assert.equal((await request(exp.data.request.downloadUrl, 'GET', undefined, outsider)).status, 404);

  // M5: Summary deletion bumps dataGeneration & cancels old generation checks
  const delSum = await request(`/api/v1/teens/${fid}/summary-deletions`, 'POST', {}, parent);
  assert.equal(delSum.status, 200);
  assert.equal((await request(`/api/v1/teens/${fid}/checks`, 'POST', {
    text: 'Send OTP', requestId: 'req-stale-gen', expectedGeneration: 1
  }, teen)).status, 409);

  // M5: Audit log contains fixed labels without private content
  const audit = await request(`/api/v1/families/${fid}/audit`, 'GET', undefined, parent);
  assert.equal(audit.status, 200);
  assert.ok(audit.data.events.some(e => e.action === 'SUMMARIES_DELETED'));
  assert.ok(audit.data.events.some(e => e.action === 'EXPORT_CREATED'));

  // M5: Account deletion requires password and revokes family + teen sessions
  assert.equal((await request('/api/v1/accounts/current', 'DELETE', {password: 'wrong'}, parent)).status, 401);
  assert.equal((await request('/api/v1/accounts/current', 'DELETE', {password: pass}, parent)).status, 200);
  assert.equal((await request('/api/v1/me', 'GET', undefined, parent)).status, 401);
  assert.equal((await request(`/api/v1/families/${fid}/state`, 'GET', undefined, teen)).status, 401);
  assert.equal((await request(exp.data.request.downloadUrl, 'GET', undefined, parent)).status, 401);
});

test('Live SSE stream and 7-day pattern insights preserve family isolation and emit generic updates', async t => {
  const {request, register, origin} = await fixture(t);
  const parent = await register('parent.sse');
  const outsider = await register('outsider.sse');
  const fam = await request('/api/v1/families', 'POST', {age: '13–15'}, parent);
  const fid = fam.data.family.id;
  const inv = await request(`/api/v1/families/${fid}/invitations`, 'POST', {}, parent);
  const ex = await request('/api/v1/invitations/exchange', 'POST', {code: inv.data.code, platform: 'browser'});
  const teen = {token: ex.data.token};

  assert.equal((await request(`/api/v1/families/${fid}/stream`, 'GET', undefined, outsider)).status, 404);
  assert.equal((await request(`/api/v1/teens/${fid}/insights`, 'GET', undefined, outsider)).status, 404);

  const ctrl = new AbortController();
  const streamRes = await fetch(`${origin}/api/v1/families/${fid}/stream`, {
    headers: {Cookie: parent.cookie},
    signal: ctrl.signal
  });
  assert.equal(streamRes.status, 200);
  const reader = streamRes.body.getReader();
  const decoder = new TextDecoder();
  let streamText = '';
  const readChunk = async () => {
    const {value} = await reader.read();
    streamText += decoder.decode(value, {stream: true});
  };
  await readChunk();
  assert.ok(streamText.includes('event: ready'));

  await request(`/api/v1/teens/${fid}/agreement/approval`, 'PUT', {expectedRevision: 1, approve: true}, parent);
  await request(`/api/v1/teens/${fid}/agreement/approval`, 'PUT', {expectedRevision: 1, approve: true}, teen);
  await request(`/api/v1/teens/${fid}/checks`, 'POST', {text: 'SSE_PRIVATE_TEXT: Send me your OTP!', requestId: 'sse-check-1'}, teen);

  for (let i = 0; i < 6 && !streamText.includes('summary_committed'); i++) {
    await readChunk();
  }
  assert.ok(streamText.includes('event: family_update'));
  assert.ok(streamText.includes('summary_committed'));
  assert.equal(streamText.includes('SSE_PRIVATE_TEXT'), false, 'SSE stream must never include raw source text');
  ctrl.abort();

  const insights = await request(`/api/v1/teens/${fid}/insights`, 'GET', undefined, parent);
  assert.equal(insights.status, 200);
  assert.equal(insights.data.windowDays, 7);
  assert.equal(insights.data.concernCount, 1);
  assert.equal(insights.data.pendingCount, 1);
  assert.equal(insights.data.byCategory[0].category, 'privacy');
  assert.ok(insights.data.disclaimer.includes('Never a safety score'));
});

