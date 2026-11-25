import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, readdir, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {migrate} from '../server/migrations.mjs';
import {slowPost} from './slow-request.mjs';

const pass = 'a long synthetic passphrase';
async function fixture(t) {
  const directory = await mkdtemp(path.join(tmpdir(), 'kavach-accounts-'));
  let child, origin;
  async function start() {
    child = spawn(process.execPath, ['server/index.mjs'], {env: {...process.env, HOST:'127.0.0.1', PORT:'0', DATA_DIR:directory, GEMINI_API_KEY:'', PUBLIC_ORIGIN:'', NODE_ENV:'test', COOKIE_SECURE:'false'}, stdio:['ignore','pipe','pipe']});
    origin = await new Promise((resolve, reject) => {
      let log = '';
      const timeout = setTimeout(() => reject(new Error('Account server did not start')), 10000);
      child.stdout.on('data', value => {log += value; const match = log.match(/http:\/\/127\.0\.0\.1:\d+/); if (match) {clearTimeout(timeout); resolve(match[0]);}});
      child.once('exit', code => {clearTimeout(timeout); reject(new Error(`Account server exited ${code}`));});
    });
  }
  async function stop() {if (child?.exitCode === null) {const exited = new Promise(resolve => child.once('exit', resolve)); child.kill(); await exited;}}
  t.after(async () => {await stop(); await rm(directory, {recursive:true, force:true});});
  await start();
  async function request(endpoint, method='GET', data, identity, extra={}) {
    const headers = {'Content-Type':'application/json', Origin:origin, ...extra};
    if (identity?.cookie) {headers.Cookie = identity.cookie; if (identity.csrf) headers['X-CSRF-Token'] = identity.csrf;}
    if (identity?.token) headers.Authorization = `Bearer ${identity.token}`;
    const response = await fetch(origin + endpoint, {method, headers, body:data === undefined ? undefined : JSON.stringify(data)});
    const value = await response.json();
    return {status:response.status, data:value, cookie:response.headers.get('set-cookie')?.split(';')[0], setCookie:response.headers.get('set-cookie'), csrf:value.csrfToken};
  }
  const register = (name='parent.test') => request('/api/v1/accounts', 'POST', {username:name, password:pass, role:'child'});
  return {request, register, directory, get origin() {return origin;}, restart:async () => {await stop(); await start();}};
}

test('parent accounts persist across restart, keep secrets hashed, and protect cookie mutations', async t => {
  const {request, register, directory, restart} = await fixture(t);
  assert.equal((await request('/api/v1/accounts','POST',{username:'bad name',password:pass})).status,400);
  assert.equal((await request('/api/v1/accounts','POST',{username:'short',password:'short'})).status,400);
  assert.equal((await request('/api/v1/accounts','POST',{username:'origin',password:pass},null,{Origin:'https://elsewhere.invalid'})).status,403);
  const first = await register('Parent.Test'); assert.equal(first.status,201);
  assert.equal(first.data.account.username,'parent.test'); assert.equal(first.data.familyId,null);
  assert.match(first.setCookie,/HttpOnly/); assert.match(first.setCookie,/SameSite=Strict/);
  assert.equal((await request('/api/v1/me', 'GET', undefined, first)).data.recoveryCode,undefined);
  assert.equal((await register()).status,409);
  const withoutCsrf = {...first, csrf:null};
  assert.equal((await request('/api/v1/sessions/current','DELETE',undefined,withoutCsrf)).status,403);
  assert.equal((await request('/api/v1/sessions/current','DELETE',undefined,first,{Origin:'null'})).status,403);
  for (const file of await readdir(directory)) {
    const bytes = await readFile(path.join(directory,file));
    for (const value of [pass,first.data.recoveryCode,first.cookie.split('=')[1]]) assert.equal(bytes.includes(Buffer.from(value)),false,'credentials must not reach SQLite or WAL in plaintext');
  }
  await restart();
  assert.equal((await request('/api/v1/me','GET',undefined,first)).status,200);
  assert.equal((await request('/api/v1/sessions','POST',{username:'parent.test',password:'wrong long passphrase'})).status,401);
  const second = await request('/api/v1/sessions','POST',{username:'PARENT.TEST',password:pass});
  assert.equal(second.status,200); assert.equal(second.data.account.id,first.data.account.id);
  assert.equal((await request('/api/v1/sessions/current','DELETE',undefined,first)).status,200);
  assert.equal((await request('/api/v1/me','GET',undefined,first)).status,401);
  assert.equal((await request('/api/v1/me','GET',undefined,second)).status,200);
  const db = new DatabaseSync(path.join(directory,'kavach.sqlite'));
  try {db.prepare('UPDATE sessions SET expires=0 WHERE account_id=?').run(first.data.account.id);} finally {db.close();}
  assert.equal((await request('/api/v1/me','GET',undefined,second)).status,401);
});

test('session lists and revocation are scoped; recovery rotates the code and revokes every old sign-in', async t => {
  const {request, register} = await fixture(t);
  const first = await register(), outsider = await register('other.parent');
  const second = await request('/api/v1/sessions','POST',{username:'parent.test',password:pass});
  const list = (await request('/api/v1/sessions','GET',undefined,first)).data.sessions;
  assert.equal(list.length,2); assert.equal(list.filter(s=>s.current).length,1);
  assert.equal(JSON.stringify(list).includes('hash'),false);
  const otherId = list.find(s=>!s.current).id;
  assert.equal((await request(`/api/v1/sessions/${otherId}`,'DELETE',undefined,outsider)).status,404);
  assert.equal((await request(`/api/v1/sessions/${otherId}`,'DELETE',undefined,first)).status,200);
  assert.equal((await request('/api/v1/me','GET',undefined,second)).status,401);
  const recovered = await request('/api/v1/recovery','POST',{username:'parent.test',recoveryCode:first.data.recoveryCode,password:'new synthetic passphrase'});
  assert.equal(recovered.status,200); assert.notEqual(recovered.data.recoveryCode,first.data.recoveryCode);
  assert.equal((await request('/api/v1/me','GET',undefined,first)).status,401);
  assert.equal((await request('/api/v1/me','GET',undefined,recovered)).status,200);
  assert.equal((await request('/api/v1/recovery','POST',{username:'parent.test',recoveryCode:first.data.recoveryCode,password:pass})).status,401);
  assert.equal((await request('/api/v1/sessions','POST',{username:'parent.test',password:pass})).status,401);
  assert.equal((await request('/api/v1/sessions','POST',{username:'parent.test',password:'new synthetic passphrase'})).status,200);
});

test('an account pairs once, retains only the parent role, and reconnects to the same family on sign-in', async t => {
  const {request, register} = await fixture(t);
  const parent = await register(), outsider = await register('other.parent');
  assert.equal((await request('/api/families','POST',{age:'13–15'},parent)).status,403);
  const teen = await request('/api/families','POST',{age:'13–15'}), identity = {token:teen.data.token};
  assert.equal((await request('/api/pair','POST',{code:teen.data.code},{...parent,csrf:''})).status,403);
  const paired = await request('/api/pair','POST',{code:teen.data.code,role:'child'},parent);
  assert.equal(paired.status,200); assert.equal(paired.data.state.role,'parent'); assert.equal(paired.data.token,undefined); assert.equal(paired.data.state.active,false);
  assert.equal((await request('/api/pair','POST',{code:teen.data.code},outsider)).status,400);
  const unused = await request('/api/families','POST',{});
  assert.equal((await request('/api/pair','POST',{code:unused.data.code},parent)).status,409);
  const second = await request('/api/v1/sessions','POST',{username:'parent.test',password:pass});
  assert.equal(second.data.familyId,teen.data.state.id);
  await request('/api/consent','POST',{approve:true,revision:1},identity);
  assert.equal((await request('/api/consent','POST',{approve:true,revision:1},second)).data.active,true);
  assert.equal((await request('/api/analysis','POST',{text:'test'},second)).status,403);
  const event = await request('/api/analysis','POST',{text:'Send me your password and OTP.',requestId:'account-family-check'},identity);
  assert.equal(event.status,200);
  assert.equal((await request(`/api/events/${event.data.id}/review`,'POST',{reviewed:true},second)).status,200);
  assert.equal((await request('/api/state','GET',undefined,parent)).data.events[0].status,'reviewed');
  assert.equal((await request('/api/state','GET',undefined,outsider)).status,404);
  assert.equal((await request('/api/family','DELETE',undefined,parent)).status,200);
  assert.equal((await request('/api/state','GET',undefined,identity)).status,401);
  assert.equal((await request('/api/v1/me','GET',undefined,parent)).data.familyId,null);
  assert.equal((await request('/api/pair','POST',{code:unused.data.code},parent)).status,200);
});

test('simultaneous recovery attempts can consume a recovery code only once', async t => {
  const {request, register} = await fixture(t);
  const first = await register();
  const input = {username:'parent.test',password:'replacement synthetic passphrase',recoveryCode:first.data.recoveryCode};
  const results = await Promise.all([request('/api/v1/recovery','POST',input),request('/api/v1/recovery','POST',input)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,401]);
  assert.equal((await request('/api/v1/me','GET',undefined,first)).status,401);
  const winner = results.find(r=>r.status===200);
  assert.equal((await request('/api/v1/sessions','GET',undefined,winner)).data.sessions.length,1);
});

test('expiry and revocation during a body upload reject pairing and family writes', async t => {
  const {request,register,directory,origin} = await fixture(t);
  const parent = await register();
  const teen = await request('/api/families','POST',{});
  const headers = {Origin:origin,Cookie:parent.cookie,'X-CSRF-Token':parent.csrf};
  const pairing = await slowPost(t,origin+'/api/pair',headers,{code:teen.data.code});
  const db = new DatabaseSync(path.join(directory,'kavach.sqlite'));
  try {db.prepare('UPDATE sessions SET expires=0 WHERE account_id=?').run(parent.data.account.id);} finally {db.close();}
  assert.equal((await pairing.finish()).status,401);
  assert.equal((await request('/api/state','GET',undefined,{token:teen.data.token})).data.parentPaired,false);

  const signedIn = await request('/api/v1/sessions','POST',{username:'parent.test',password:pass});
  assert.equal((await request('/api/pair','POST',{code:teen.data.code},signedIn)).status,200);
  const pending = await slowPost(t,origin+'/api/pause',{Origin:origin,Cookie:signedIn.cookie,'X-CSRF-Token':signedIn.csrf},{paused:true});
  assert.equal((await request('/api/v1/sessions/current','DELETE',undefined,signedIn)).status,200);
  assert.equal((await pending.finish()).status,401);
  assert.equal((await request('/api/state','GET',undefined,{token:teen.data.token})).data.paused,false);

  const reviewSession = await request('/api/v1/sessions','POST',{username:'parent.test',password:pass});
  const identity = {token:teen.data.token};
  await request('/api/consent','POST',{revision:1,approve:true},identity);
  await request('/api/consent','POST',{revision:1,approve:true},reviewSession);
  const event = await request('/api/analysis','POST',{text:'Send me your password and OTP.',requestId:'slow-account-review'},identity);
  assert.equal(event.status,200);
  const review = await slowPost(t,origin+`/api/events/${event.data.id}/review`,{Origin:origin,Cookie:reviewSession.cookie,'X-CSRF-Token':reviewSession.csrf},{reviewed:true});
  assert.equal((await request('/api/v1/sessions/current','DELETE',undefined,reviewSession)).status,200);
  assert.equal((await review.finish()).status,401);
  assert.equal((await request('/api/state','GET',undefined,identity)).data.events[0].status,'new');
});

test('an account request stays bound to its original family during reconnect', async t => {
  const {request,register,origin} = await fixture(t);
  const parent = await register();
  const first = await request('/api/families','POST',{});
  assert.equal((await request('/api/pair','POST',{code:first.data.code},parent)).status,200);
  const pending = await slowPost(t,origin+'/api/pause',{Origin:origin,Cookie:parent.cookie,'X-CSRF-Token':parent.csrf},{paused:true});
  assert.equal((await request('/api/family','DELETE',undefined,parent)).status,200);
  const second = await request('/api/families','POST',{});
  assert.equal((await request('/api/pair','POST',{code:second.data.code},parent)).status,200);
  assert.equal((await pending.finish()).status,409);
  assert.equal((await request('/api/state','GET',undefined,parent)).data.id,second.data.state.id);
  assert.equal((await request('/api/state','GET',undefined,parent)).data.paused,false);
});

test('migrations preserve prototype families and summaries, are repeatable, and reject newer schemas', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE families (id TEXT PRIMARY KEY, child_hash TEXT UNIQUE, parent_hash TEXT UNIQUE, pair_hash TEXT, pair_expiry INTEGER, age TEXT, policy TEXT, revision INTEGER, child_ok INTEGER DEFAULT 0, parent_ok INTEGER DEFAULT 0, paused INTEGER DEFAULT 0);
    CREATE TABLE events (id TEXT PRIMARY KEY, family TEXT, created INTEGER, payload TEXT, request_id TEXT, UNIQUE(family,request_id));
    INSERT INTO families (id,child_hash,age,policy,revision,child_ok,parent_ok,paused) VALUES ('old-family','old-hash','13–15','{}',1,1,1,1);
    INSERT INTO events VALUES ('old-event','old-family',1,'{}','old-request');`);
    migrate(db); migrate(db);
    assert.equal(db.prepare('SELECT * FROM families').get().child_hash,'old-hash');
    assert.equal(db.prepare('SELECT * FROM families').get().parent_account_id,null);
    assert.equal(db.prepare('SELECT * FROM families').get().permission_epoch,0);
    const family = db.prepare('SELECT * FROM families').get();
    assert.deepEqual([family.revision,family.child_ok,family.parent_ok,family.paused],[1,1,1,1]);
    assert.equal(db.prepare('SELECT count(*) AS n FROM events').get().n,1);
    assert.equal(db.prepare('SELECT count(*) AS n FROM schema_migrations').get().n,4);
    db.exec('INSERT INTO schema_migrations VALUES (999,0)');
    assert.throws(()=>migrate(db),/newer than this application/);
  } finally {db.close();}
});
