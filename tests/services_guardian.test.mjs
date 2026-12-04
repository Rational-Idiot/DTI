import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../server/migrations.mjs';
import {deliverPush} from '../server/push.mjs';
import {createGuardianService} from '../server/guardian.mjs';
import {runCloudEvaluation} from '../ml/evaluate-cloud.mjs';

test('external push adapter sends only generic metadata, signs webhooks, and reports retryability', async () => {
  const item = {summary_id: 'sum_123', family_id: 'fam_123', created: 1700000000000};
  const inApp = await deliverPush({subscription: {channel: 'in_app'}, item});
  assert.equal(inApp.delivered, true);

  let capturedWebhook;
  const okWebhook = await deliverPush(
    {subscription: {channel: 'webhook'}, item},
    {
      webhookUrl: 'https://push.example/hook',
      webhookSecret: 'hook-secret',
      fetch: async (url, init) => {
        capturedWebhook = {url, headers: init.headers, body: JSON.parse(init.body)};
        return {ok: true, status: 200};
      }
    }
  );
  assert.equal(okWebhook.delivered, true);
  assert.equal(capturedWebhook.body.message, 'A family summary is ready');
  assert.equal(capturedWebhook.body.eventType, 'SUMMARY_READY');
  assert.ok(capturedWebhook.headers['X-Kavach-Signature']);

  let capturedFcm;
  const okFcm = await deliverPush(
    {subscription: {channel: 'fcm_v1', push_token: 'device-push-token'}, item},
    {
      fcmProjectId: 'kavach-demo',
      fcmAccessToken: 'oauth-token',
      fetch: async (url, init) => {
        capturedFcm = {url, body: JSON.parse(init.body)};
        return {ok: true, status: 200};
      }
    }
  );
  assert.equal(okFcm.delivered, true);
  assert.equal(capturedFcm.body.message.notification.body, 'A family summary is ready');

  const retryable = await deliverPush(
    {subscription: {channel: 'webhook'}, item},
    {webhookUrl: 'https://push.example/hook', fetch: async () => ({ok: false, status: 503})}
  );
  assert.equal(retryable.delivered, false);
  assert.equal(retryable.retryable, true);
});

test('guardian verification adapter stays unverified without provider and verifies via configured adapter', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    migrate(db);
    db.prepare('INSERT INTO accounts VALUES (?,?,?,?,?)').run('acc1', 'parent.guard', 'hash', 'rhash', 1000);
    const guardian = createGuardianService(db);
    assert.equal(guardian.getStatus('acc1').status, 'unverified_academic');

    const unconfigured = await guardian.verify({account_id: 'acc1', username: 'parent.guard'}, {});
    assert.equal(unconfigured.verified, false);
    assert.equal(unconfigured.status, 'unverified_academic');

    const verified = await guardian.verify(
      {account_id: 'acc1', username: 'parent.guard'},
      {verificationToken: 'tok'},
      {
        verifyUrl: 'https://guardian.example/verify',
        fetch: async () => ({
          ok: true,
          json: async () => ({verified: true, method: 'digilocker_sandbox', referenceId: 'ref_001'})
        })
      }
    );
    assert.equal(verified.verified, true);
    assert.equal(verified.status, 'verified_adapter');
    assert.equal(guardian.getStatus('acc1').status, 'verified_adapter');
  } finally {
    db.close();
  }
});

test('guardian API route and cloud evaluation dry-run harness succeed', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'kavach-guard-'));
  const child = spawn(process.execPath, ['server/index.mjs'], {
    env: {...process.env, HOST: '127.0.0.1', PORT: '0', DATA_DIR: dir, NODE_ENV: 'test', COOKIE_SECURE: 'false', GUARDIAN_VERIFY_URL: ''},
    stdio: ['ignore', 'pipe', 'pipe']
  });
  t.after(async () => {
    if (child.exitCode === null) {
      const p = new Promise(r => child.once('exit', r));
      child.kill();
      await p;
    }
    await rm(dir, {recursive: true, force: true});
  });
  const origin = await new Promise((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => reject(new Error('timeout')), 10000);
    child.stdout.on('data', d => {
      log += d;
      const m = log.match(/http:\/\/127\.0\.0\.1:\d+/);
      if (m) {clearTimeout(timer); resolve(m[0]);}
    });
    child.once('exit', c => {clearTimeout(timer); reject(new Error('exited ' + c));});
  });

  const reg = await fetch(origin + '/api/v1/accounts', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: origin},
    body: JSON.stringify({username: 'guard.parent', password: 'a long synthetic passphrase'})
  });
  const regBody = await reg.json();
  const cookie = reg.headers.get('set-cookie').split(';')[0];
  assert.equal(regBody.guardianStatus.status, 'unverified_academic');

  const ver = await fetch(origin + '/api/v1/accounts/current/verify-guardian', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: origin, Cookie: cookie, 'X-CSRF-Token': regBody.csrfToken},
    body: JSON.stringify({})
  });
  const verBody = await ver.json();
  assert.equal(ver.status, 200);
  assert.equal(verBody.verified, false);
  assert.equal(verBody.status, 'unverified_academic');

  const evalReport = await runCloudEvaluation({key: ''});
  assert.equal(evalReport.mode, 'dry_run_mock');
  assert.equal(evalReport.textResults.length, 6);
  assert.equal(evalReport.imageResults.length, 2);
});

