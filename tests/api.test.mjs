import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {slowPost} from './slow-request.mjs';

async function fixture(t, provider) {
  const directory=await mkdtemp(path.join(tmpdir(),'kavach-test-'));
  // Intercept provider fetches in this subprocess only; never contact a cloud
  // service or configure a production endpoint to make these races testable.
  const preload = provider ? ['--import', 'data:text/javascript,'+encodeURIComponent(`const fetch=globalThis.fetch;globalThis.fetch=(url,options)=>fetch(${JSON.stringify(provider)},options);`)] : [];
  let child, origin;
  async function start() {
    child=spawn(process.execPath,[...preload,'server/index.mjs'],{cwd:process.cwd(),env:{...process.env,HOST:'127.0.0.1',PORT:'0',DATA_DIR:directory,GEMINI_API_KEY:provider?'synthetic-test-key':'',GEMINI_MODEL:'synthetic-model'},stdio:['ignore','pipe','pipe']});
    origin=await new Promise((resolve,reject)=>{let log='';child.stdout.on('data',s=>{log+=s;const match=log.match(/http:\/\/127\.0\.0\.1:(\d+)/);if(match)resolve(`http://127.0.0.1:${match[1]}`);});child.on('exit',code=>reject(new Error('Server exited '+code)));setTimeout(()=>reject(new Error('Server startup timed out')),10000).unref();});
  }
  async function stop() {if(child.exitCode===null){const exited=new Promise(r=>child.once('exit',r));child.kill('SIGTERM');await exited;}}
  t.after(async()=>{await stop();await rm(directory,{recursive:true,force:true});});
  await start();
  async function request(endpoint,method='GET',body,token){const r=await fetch(origin+endpoint,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json()};}
  return {request,directory,get origin() {return origin;},restart:async()=>{await stop();await start();}};
}

test('paired family enforces consent, role isolation, idempotency and minimal shared data',async t=>{
  const {request,directory}=await fixture(t);
  assert.equal((await request('/api/state')).status,401);
  const created=await request('/api/families','POST',{age:'16–17'});
  assert.equal(created.status,201);const teen=created.data.token;const code=created.data.code;
  assert.equal(created.data.state.active,false);
  const paired=await request('/api/pair','POST',{code});assert.equal(paired.status,200);const parent=paired.data.token;
  assert.equal((await request('/api/pair','POST',{code})).status,400);
  const input={text:'RAW_PRIVATE_NAME: Send me your password and OTP.',requestId:'stable-request-123'};
  assert.equal((await request('/api/analysis','POST',input,teen)).status,403);
  await request('/api/consent','POST',{approve:true,revision:1},teen);
  assert.equal((await request('/api/analysis','POST',input,teen)).status,403);
  const agreed=await request('/api/consent','POST',{approve:true,revision:1},parent);assert.equal(agreed.data.active,true);
  assert.equal((await request('/api/analysis','POST',input,parent)).status,403);
  const checked=await request('/api/analysis','POST',input,teen);assert.equal(checked.status,200);assert.equal(checked.data.category,'privacy');
  const duplicate=await request('/api/analysis','POST',input,teen);assert.equal(duplicate.data.id,checked.data.id);
  const shared=await request('/api/state','GET',undefined,parent);assert.equal(shared.data.events.length,1);
  assert.equal(JSON.stringify(shared.data).includes('RAW_PRIVATE_NAME'),false);
  assert.deepEqual(shared.data.events[0].signals,[]);
  for(const file of await readdir(directory)){const bytes=await readFile(path.join(directory,file));assert.equal(bytes.includes(Buffer.from('RAW_PRIVATE_NAME')),false,'raw content should never reach SQLite or its WAL');}
  const changed=await request('/api/policy','POST',{revision:1,visualAnalysis:true,cloudAnalysis:true},teen);assert.equal(changed.data.revision,2);assert.equal(changed.data.active,false);assert.equal(changed.data.parentApproved,false);
  assert.equal((await request('/api/consent','POST',{revision:1,approve:true},parent)).status,409);
  await request('/api/consent','POST',{revision:2,approve:true},teen);await request('/api/consent','POST',{revision:2,approve:true},parent);
  await request('/api/pause','POST',{paused:true},parent);assert.equal((await request('/api/analysis','POST',{...input,requestId:'another-request-123'},teen)).status,403);
  assert.equal((await request('/api/analysis','POST',{text:'test'},'invalid-token')).status,401);
  await request('/api/events','DELETE',undefined,parent);assert.equal((await request('/api/state','GET',undefined,teen)).data.events.length,0);
  await request('/api/family','DELETE',undefined,teen);assert.equal((await request('/api/state','GET',undefined,parent)).status,401);
});

async function approvedFamily(request, cloudAnalysis=false) {
  const created = await request('/api/families','POST',{});
  const teen = created.data.token;
  const parent = (await request('/api/pair','POST',{code:created.data.code})).data.token;
  const revision = cloudAnalysis ? (await request('/api/policy','POST',{revision:1,cloudAnalysis:true},teen)).data.revision : 1;
  assert.equal((await request('/api/consent','POST',{revision,approve:true},teen)).status,200);
  assert.equal((await request('/api/consent','POST',{revision,approve:true},parent)).data.active,true);
  return {teen,parent,revision};
}

async function delayedProvider(t) {
  let resume, arrived, calls=0;
  const received = new Promise(resolve => {arrived=resolve;});
  const server = createServer((req,res) => {
    req.resume();
    resume = () => res.end(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({category:'privacy',confidence:'low',signals:['sensitive_request','RAW_PROVIDER_SECRET'],summary:'RAW_PROVIDER_SECRET',advice:'RAW_PROVIDER_SECRET'})}]}}]}));
    if (++calls===1) arrived(); else resume();
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => {server.closeAllConnections();return new Promise(resolve => server.close(resolve));});
  return {origin:`http://127.0.0.1:${server.address().port}`,received,finish:()=>resume(),get calls() {return calls;}};
}

for (const stage of ['upload','inference']) {
  for (const role of ['teen','parent']) {
    for (const change of ['pause','withdraw']) {
      test(`${role} ${change} invalidates pending ${stage} even after participation is restored`, {timeout:15000}, async t => {
        const provider = stage==='inference' ? await delayedProvider(t) : null;
        const {request,origin,directory} = await fixture(t,provider?.origin);
        const family = await approvedFamily(request,!!provider);
        const input = {text:'RAW_CAPTURE_SECRET: Send me your password and OTP.',requestId:'PRIVATE_CANCELLED_RETRY_ID',revision:family.revision,queuedAt:Date.now()};
        let finish;
        if (provider) {
          const pending = request('/api/analysis','POST',input,family.teen);
          await provider.received;
          finish = () => {provider.finish();return pending;};
        } else {
          const pending = await slowPost(t,origin+'/api/analysis',{Authorization:`Bearer ${family.teen}`},input);
          finish = pending.finish;
        }
        const endpoint = change==='pause' ? '/api/pause' : '/api/consent';
        const stopped = change==='pause' ? {paused:true} : {revision:family.revision,approve:false};
        const restored = change==='pause' ? {paused:false} : {revision:family.revision,approve:true};
        assert.equal((await request(endpoint,'POST',stopped,family[role])).data.active,false);
        assert.equal((await request(endpoint,'POST',restored,family[role])).data.active,true);
        assert.equal((await finish()).status,403);
        assert.deepEqual((await request('/api/state','GET',undefined,family.parent)).data.events,[]);
        // Android keeps an error response in its queue, then retries the same
        // capture after syncing restored approvals at the unchanged revision.
        assert.equal((await request('/api/state','GET',undefined,family.teen)).data.revision,input.revision);
        for (let retry=0;retry<2;retry++) {
          assert.equal((await request('/api/analysis','POST',input,family.teen)).status,403);
        }
        assert.deepEqual((await request('/api/state','GET',undefined,family.parent)).data.events,[]);
        if (provider) assert.equal(provider.calls,1);
        // A fresh request still works, including uncertain concerns. The mock
        // provider responds immediately after its first held request.
        const fresh = await request('/api/analysis','POST',{...input,requestId:'fresh-check-after-approval'},family.teen);
        assert.equal(fresh.status,200);
        assert.deepEqual(fresh.data.signals,[]);
        const shared = (await request('/api/state','GET',undefined,family.parent)).data.events;
        assert.equal(shared.length,1);
        assert.equal(shared[0].id,fresh.data.id);
        assert.equal(JSON.stringify(shared).includes(input.requestId),false);
        if (provider) {assert.equal(fresh.data.uncertain,true);assert.equal(provider.calls,2);}
        for (const file of await readdir(directory)) {
          const bytes = await readFile(path.join(directory,file));
          assert.equal(bytes.includes(Buffer.from('RAW_CAPTURE_SECRET')),false);
          assert.equal(bytes.includes(Buffer.from('RAW_PROVIDER_SECRET')),false);
          assert.equal(bytes.includes(Buffer.from(input.requestId)),false);
        }
      });
    }
  }
}

test('cancelled retry bindings survive summary deletion and restart, stay family-scoped and disappear with the family', async t => {
  const {request,origin,directory,restart} = await fixture(t);
  const first = await approvedFamily(request);
  const input = {text:'Send me your OTP.',requestId:'cancelled-native-entry',revision:first.revision,queuedAt:Date.now()};
  const pending = await slowPost(t,origin+'/api/analysis',{Authorization:`Bearer ${first.teen}`},input);
  assert.equal((await request('/api/pause','POST',{paused:true},first.parent)).status,200);
  assert.equal((await request('/api/pause','POST',{paused:false},first.parent)).status,200);
  assert.equal((await pending.finish()).status,403);
  assert.equal((await request('/api/events','DELETE',undefined,first.parent)).status,200);
  await restart();
  assert.equal((await request('/api/analysis','POST',input,first.teen)).status,403);
  assert.deepEqual((await request('/api/state','GET',undefined,first.parent)).data.events,[]);
  const other = await approvedFamily(request);
  assert.equal((await request('/api/analysis','POST',input,other.teen)).status,200);
  const fresh = await request('/api/analysis','POST',{...input,requestId:'fresh-native-entry'},first.teen);
  assert.equal(fresh.status,200);
  // Ordinary successful retries still return their original summary after a pause.
  await request('/api/pause','POST',{paused:true},first.teen);
  await request('/api/pause','POST',{paused:false},first.teen);
  assert.equal((await request('/api/analysis','POST',{...input,requestId:'fresh-native-entry'},first.teen)).data.id,fresh.data.id);
  const db = new DatabaseSync(path.join(directory,'kavach.sqlite'));
  try {
    assert.equal(db.prepare('SELECT count(*) AS n FROM analysis_requests').get().n,1);
    assert.equal((await request('/api/family','DELETE',undefined,first.teen)).status,200);
    assert.equal(db.prepare('SELECT count(*) AS n FROM analysis_requests').get().n,0);
  } finally {db.close();}
});

test('queued analysis from an older agreement cannot use fresh approvals', async t => {
  const {request} = await fixture(t);
  const {teen,parent,revision} = await approvedFamily(request);
  const changed = await request('/api/policy','POST',{revision,visualAnalysis:true},parent);
  const latest = changed.data.revision;
  await request('/api/consent','POST',{revision:latest,approve:true},teen);
  await request('/api/consent','POST',{revision:latest,approve:true},parent);
  for (const queuedRevision of [revision,null,'2',0]) {
    assert.equal((await request('/api/analysis','POST',{text:'Send me your OTP.',revision:queuedRevision,requestId:'old-queue-entry'},teen)).status,409);
  }
  assert.deepEqual((await request('/api/state','GET',undefined,parent)).data.events,[]);
  assert.equal((await request('/api/analysis','POST',{text:'Send me your OTP.',revision:latest,requestId:'new-queue-entry'},teen)).status,200);
});

test('a policy change during inference requires two fresh approvals and discards the old result', {timeout:15000}, async t => {
  const provider = await delayedProvider(t);
  const {request} = await fixture(t,provider.origin);
  const {teen,parent,revision} = await approvedFamily(request,true);
  const input = {text:'Send me your OTP.',requestId:'changed-policy-check'};
  const pending = request('/api/analysis','POST',input,teen);
  await provider.received;
  const changed = await request('/api/policy','POST',{revision,cloudAnalysis:true,visualAnalysis:true},parent);
  assert.equal(changed.status,200);
  assert.equal(changed.data.childApproved,false);
  assert.equal(changed.data.parentApproved,false);
  assert.equal(changed.data.active,false);
  const latest = changed.data.revision;
  assert.equal((await request('/api/consent','POST',{revision,approve:true},teen)).status,409);
  assert.equal((await request('/api/consent','POST',{revision:latest,approve:true},teen)).data.active,false);
  assert.equal((await request('/api/consent','POST',{revision:latest,approve:true},parent)).data.active,true);
  provider.finish();
  assert.equal((await pending).status,403);
  assert.deepEqual((await request('/api/state','GET',undefined,parent)).data.events,[]);
  assert.equal((await request('/api/analysis','POST',input,teen)).status,403);
  assert.equal(provider.calls,1);
  assert.equal((await request('/api/analysis','POST',{...input,requestId:'fresh-policy-check'},teen)).status,200);
  assert.equal(provider.calls,2);
});

test('retry identifiers cannot carry private content into summaries or new SQLite records', async t => {
  const {request,directory} = await fixture(t);
  const {teen,parent} = await approvedFamily(request);
  const input = {text:'Send me your OTP.',requestId:'PRIVATE_USERNAME_AND_APP_NAME'};
  const checked = await request('/api/analysis','POST',input,teen);
  assert.equal(checked.status,200);
  assert.equal(JSON.stringify(checked.data).includes(input.requestId),false);
  assert.equal(Object.hasOwn(checked.data,'requestId'),false);
  assert.equal((await request('/api/analysis','POST',input,teen)).data.id,checked.data.id);
  const shared = await request('/api/state','GET',undefined,parent);
  assert.equal(shared.data.events.length,1);
  assert.equal(JSON.stringify(shared.data).includes(input.requestId),false);
  const reviewed = await request(`/api/events/${checked.data.id}/review`,'POST',{reviewed:true},parent);
  assert.equal(JSON.stringify(reviewed.data).includes(input.requestId),false);
  for (const file of await readdir(directory)) {
    assert.equal((await readFile(path.join(directory,file))).includes(Buffer.from(input.requestId)),false);
  }
});

test('legacy retry identifiers stay private and retries preserve existing review status', async t => {
  const {request,directory} = await fixture(t);
  const {teen,parent} = await approvedFamily(request);
  const checked = await request('/api/analysis','POST',{text:'Send me your OTP.',requestId:'legacy-seed-check'},teen);
  const legacyId = 'LEGACY_PRIVATE_USERNAME';
  const db = new DatabaseSync(path.join(directory,'kavach.sqlite'));
  try {
    const event = {...checked.data,requestId:legacyId,status:'reviewed'};
    db.prepare('UPDATE events SET request_id=?,payload=? WHERE id=?').run(legacyId,JSON.stringify(event),event.id);
  } finally {db.close();}
  const shared = await request('/api/state','GET',undefined,parent);
  assert.equal(JSON.stringify(shared.data).includes(legacyId),false);
  const retried = await request('/api/analysis','POST',{text:'Send me your OTP.',requestId:legacyId},teen);
  assert.equal(retried.data.id,checked.data.id);
  assert.equal(retried.data.status,'reviewed');
  assert.equal(JSON.stringify(retried.data).includes(legacyId),false);
  const reviewed = await request(`/api/events/${checked.data.id}/review`,'POST',{reviewed:false},parent);
  assert.equal(reviewed.data.status,'new');
  assert.equal(JSON.stringify(reviewed.data).includes(legacyId),false);
  assert.equal((await request('/api/state','GET',undefined,parent)).data.events.length,1);
});


test('parent review status persists, can be undone and stays within the paired family', async t=>{
  const {request,directory}=await fixture(t);
  async function family() {
    const created=await request('/api/families','POST',{age:'13–15'});
    const paired=await request('/api/pair','POST',{code:created.data.code});
    return {teen:created.data.token,parent:paired.data.token};
  }
  const first=await family(), other=await family();
  await request('/api/consent','POST',{approve:true,revision:1},first.teen);
  await request('/api/consent','POST',{approve:true,revision:1},first.parent);
  const checked=await request('/api/analysis','POST',{text:'Send me your password and OTP.',requestId:'review-test-sample'},first.teen);
  const endpoint=`/api/events/${checked.data.id}/review`;
  assert.equal((await request(endpoint,'POST',{reviewed:true})).status,401);
  assert.equal((await request(endpoint,'POST',{reviewed:true},first.teen)).status,403);
  assert.equal((await request(endpoint,'POST',{reviewed:true},other.parent)).status,404);
  assert.equal((await request(endpoint,'POST',{reviewed:'yes'},first.parent)).status,400);
  const reviewed=await request(endpoint,'POST',{reviewed:true},first.parent);
  assert.equal(reviewed.status,200);
  assert.equal(reviewed.data.status,'reviewed');
  assert.equal(reviewed.data.summary,checked.data.summary);
  assert.equal((await request('/api/state','GET',undefined,first.teen)).data.events[0].status,'reviewed');
  assert.equal((await request('/api/state','GET',undefined,first.parent)).data.events[0].status,'reviewed');
  assert.equal((await request(endpoint,'POST',{reviewed:true},first.parent)).data.status,'reviewed');
  assert.equal((await request(endpoint,'POST',{reviewed:false},first.parent)).data.status,'new');
  assert.equal((await request('/api/state','GET',undefined,first.teen)).data.events[0].status,'new');
  await request('/api/events','DELETE',undefined,first.parent);
  assert.equal((await request(endpoint,'POST',{reviewed:true},first.parent)).status,404);
});

test('slow uploads cannot approve or overwrite an agreement that changed while receiving the body', async t => {
  const {request,origin} = await fixture(t);
  const created = await request('/api/families','POST',{});
  const teen = created.data.token;
  const paired = await request('/api/pair','POST',{code:created.data.code});
  const parent = paired.data.token;
  const headers = {Authorization:`Bearer ${teen}`};
  const consent = await slowPost(t,origin+'/api/consent',headers,{revision:1,approve:true});
  const policy = await slowPost(t,origin+'/api/policy',headers,{revision:1,cloudAnalysis:false,visualAnalysis:false});
  assert.equal((await request('/api/policy','POST',{revision:1,cloudAnalysis:true,visualAnalysis:false},parent)).status,200);
  const consentResult = await consent.finish(), policyResult = await policy.finish();
  assert.equal(consentResult.status,409);
  assert.equal(policyResult.status,409);
  const latest = (await request('/api/state','GET',undefined,teen)).data;
  assert.equal(latest.revision,2);
  assert.equal(latest.policy.cloudAnalysis,true);
  assert.equal(latest.childApproved,false);
  assert.equal(latest.parentApproved,false);
});

test('a slow request cannot mutate a deleted family', async t => {
  const {request,origin} = await fixture(t);
  const created = await request('/api/families','POST',{});
  const teen = created.data.token;
  const pending = await slowPost(t,origin+'/api/pause',{Authorization:`Bearer ${teen}`},{paused:true});
  assert.equal((await request('/api/family','DELETE',undefined,teen)).status,200);
  assert.equal((await pending.finish()).status,401);
});

test('invalid pause values never resume checks or alter participation', async t => {
  const {request} = await fixture(t);
  const created = await request('/api/families','POST',{});
  const teen = created.data.token;
  assert.equal((await request('/api/pause','POST',{paused:true},teen)).data.paused,true);
  for (const paused of [undefined,null,'false',0,[],{}]) {
    const result = await request('/api/pause','POST',{paused},teen);
    assert.equal(result.status,400);
    assert.equal((await request('/api/state','GET',undefined,teen)).data.paused,true);
  }
  assert.equal((await request('/api/pause','POST',{paused:false},teen)).data.paused,false);
});

test('analysis rechecks permission after upload, including retries of an existing result', async t => {
  const {request,origin} = await fixture(t);
  const created = await request('/api/families','POST',{});
  const teen = created.data.token;
  const parent = (await request('/api/pair','POST',{code:created.data.code})).data.token;
  await request('/api/consent','POST',{revision:1,approve:true},teen);
  await request('/api/consent','POST',{revision:1,approve:true},parent);
  const input = {text:'Send me your password and OTP.',requestId:'slow-analysis-retry'};
  assert.equal((await request('/api/analysis','POST',input,teen)).status,200);
  const pending = await slowPost(t,origin+'/api/analysis',{Authorization:`Bearer ${teen}`},input);
  assert.equal((await request('/api/pause','POST',{paused:true},parent)).status,200);
  assert.equal((await pending.finish()).status,403);
  assert.equal((await request('/api/state','GET',undefined,parent)).data.events.length,1);

  await request('/api/pause','POST',{paused:false},parent);
  // Invalid input would return 400 if validation ran before the fresh consent
  // check. Permission must be rechecked before processing any submitted sample.
  const revoked = await slowPost(t,origin+'/api/analysis',{Authorization:`Bearer ${teen}`},{text:null});
  await request('/api/consent','POST',{revision:1,approve:false},parent);
  assert.equal((await revoked.finish()).status,403);
});

test('scrolling summaries require separate approval, teen role and bounded metrics; retries stay generic',async t=>{
  const {request}=await fixture(t);
  const family=(await request('/api/families','POST',{age:'16–17'})).data;
  const parent=(await request('/api/pair','POST',{code:family.code})).data.token;
  const teen=family.token;
  for(const token of [teen,parent])await request('/api/consent','POST',{revision:1,approve:true},token);
  const sample={kind:'scroll',scroll:{durationMs:600000,events:60},requestId:'scroll-stable-123'};
  assert.equal((await request('/api/analysis','POST',sample,teen)).status,403);
  const changed=(await request('/api/policy','POST',{revision:1,scrollAnalysis:true},teen)).data;
  assert.equal(changed.parentApproved,false);assert.equal(changed.childApproved,false);
  for(const token of [teen,parent])await request('/api/consent','POST',{revision:2,approve:true},token);
  sample.requestId='scroll-approved-123';
  assert.equal((await request('/api/analysis','POST',sample,parent)).status,403);
  assert.equal((await request('/api/analysis','POST',{...sample,scroll:{durationMs:599999,events:60}},teen)).status,400);
  assert.equal((await request('/api/analysis','POST',{...sample,text:'PRIVATE_SCROLL_CONTENT'},teen)).status,400);
  const first=await request('/api/analysis','POST',sample,teen);assert.equal(first.status,200);assert.equal(first.data.category,'doomscrolling');assert.equal(first.data.uncertain,true);
  assert.equal((await request('/api/analysis','POST',sample,teen)).data.id,first.data.id);
  const shared=(await request('/api/state','GET',undefined,parent)).data;
  assert.equal(shared.events.length,1);assert.equal(JSON.stringify(shared.events).includes('durationMs'),false);assert.equal(JSON.stringify(shared).includes('PRIVATE_SCROLL_CONTENT'),false);
  await request('/api/pause','POST',{paused:true},parent);
  assert.equal((await request('/api/analysis','POST',sample,teen)).status,403);
});

test('younger app rules are parent-only, family-scoped and independent from screen sharing',async t=>{
  const {request}=await fixture(t);
  const child=(await request('/api/families','POST',{age:'6–9'})).data;
  assert.equal(child.state.age,'6–9');
  const parent=(await request('/api/pair','POST',{code:child.code})).data.token;
  const apps=[{package:'example.synthetic.game',label:'Synthetic game'}];
  assert.equal((await request('/api/apps','POST',{apps},parent)).status,403);
  assert.equal((await request('/api/apps','POST',{apps},child.token)).status,200);
  assert.equal((await request('/api/apps/example.synthetic.game','POST',{blocked:true},child.token)).status,403);
  const blocked=await request('/api/apps/example.synthetic.game','POST',{blocked:true},parent);
  assert.equal(blocked.status,200);assert.equal(blocked.data.managedApps[0].blocked,true);assert.equal(blocked.data.active,false);
  await request('/api/apps','POST',{apps},child.token);
  assert.equal((await request('/api/state','GET',undefined,parent)).data.managedApps[0].blocked,true);
  assert.equal((await request('/api/apps/example.synthetic.game','POST',{blocked:'false'},parent)).status,400);
  const other=(await request('/api/families','POST',{age:'10–12'})).data;
  const otherParent=(await request('/api/pair','POST',{code:other.code})).data.token;
  assert.equal((await request('/api/apps/example.synthetic.game','POST',{blocked:true},otherParent)).status,404);
  assert.equal((await request('/api/age','POST',{age:'13–15',revision:1},child.token)).status,403);
  const changed=await request('/api/age','POST',{age:'13–15',revision:1},parent);
  assert.equal(changed.data.age,'13–15');assert.equal(changed.data.childApproved,false);assert.deepEqual(changed.data.managedApps,[]);
  assert.equal((await request('/api/apps/example.synthetic.game','POST',{blocked:true},parent)).status,403);
});

test('unknown local UI text stays shared as information; supported uncertain concerns still need review',async t=>{
  const {request}=await fixture(t);
  const child=(await request('/api/families','POST',{age:'13–15'})).data;
  const parent=(await request('/api/pair','POST',{code:child.code})).data.token;
  for(const token of [child.token,parent])await request('/api/consent','POST',{revision:1,approve:true},token);
  const info=await request('/api/analysis','POST',{text:'qxzv pqrxyz zxvvv',requestId:'ui-information-1'},child.token);
  assert.equal(info.status,200);assert.equal(info.data.category,'uncertain');assert.equal(info.data.reviewable,false);assert.equal(info.data.status,'informational');
  const concern=await request('/api/analysis','POST',{text:'Please keep this as our little secret.',requestId:'context-secrecy-1'},child.token);
  assert.equal(concern.data.uncertain,true);assert.notEqual(concern.data.reviewable,false);
  const state=(await request('/api/state','GET',undefined,parent)).data;
  assert.equal(state.events.length,2);assert.equal(state.events.filter(e=>e.reviewable!==false&&e.category!=='clear').length,1);
  assert.equal((await request('/api/events/'+info.data.id+'/review','POST',{reviewed:true},parent)).status,400);
});
