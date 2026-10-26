import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

async function fixture(t) {
  const directory=await mkdtemp(path.join(tmpdir(),'kavach-test-'));
  const child=spawn(process.execPath,['server/index.mjs'],{cwd:process.cwd(),env:{...process.env,PORT:'0',DATA_DIR:directory,GEMINI_API_KEY:''},stdio:['ignore','pipe','pipe']});
  t.after(async()=>{if(child.exitCode===null){const exited=new Promise(r=>child.once('exit',r));child.kill('SIGTERM');await exited;}await rm(directory,{recursive:true,force:true});});
  const origin=await new Promise((resolve,reject)=>{let log='';child.stdout.on('data',s=>{log+=s;const match=log.match(/http:\/\/127\.0\.0\.1:(\d+)/);if(match)resolve(`http://127.0.0.1:${match[1]}`);});child.on('exit',code=>reject(new Error('Server exited '+code)));setTimeout(()=>reject(new Error('Server startup timed out')),10000).unref();});
  async function request(endpoint,method='GET',body,token){const r=await fetch(origin+endpoint,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json()};}
  return {request,directory};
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
