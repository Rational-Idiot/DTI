// Requires the isolated Firefox BiDi process described in README.
// Runs a separate temporary backend; never creates accounts in the teammate database.
import {spawn} from 'node:child_process';
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const directory = await mkdtemp(path.join(tmpdir(), 'kavach-browser-accounts-'));
const server = spawn(process.execPath, ['server/index.mjs'], {env:{...process.env, HOST:'127.0.0.1', PORT:'0', DATA_DIR:directory, GEMINI_API_KEY:'', PUBLIC_ORIGIN:'', NODE_ENV:'test', COOKIE_SECURE:'false'}, stdio:['ignore','pipe','pipe']});
const socket = new WebSocket('ws://127.0.0.1:9222/session');
const profiles = [], pending = new Map();
let next = 0, context, origin;
socket.onmessage = event => {const value=JSON.parse(event.data), task=pending.get(value.id); if(task){pending.delete(value.id);value.type==='error'?task.reject(new Error(JSON.stringify(value))):task.resolve(value.result);}};
function command(method, params={}) {return new Promise((resolve,reject)=>{const id=++next;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression, target=context) {const result=await command('script.evaluate',{expression,target:{context:target},awaitPromise:true});if(result.type==='exception')throw new Error(JSON.stringify(result.exceptionDetails));return result.result?.value;}
async function wait(expression, target=context) {for(let i=0;i<200;i++){if(await evaluate(expression,target))return;await new Promise(r=>setTimeout(r,100));}throw new Error('Timed out: '+expression);}
async function click(selector, target=context) {await evaluate(`{const el=[...document.querySelectorAll(${JSON.stringify(selector)})].find(el=>el.getClientRects().length);if(!el)throw new Error('Missing visible '+${JSON.stringify(selector)});el.focus();el.click();}`,target);}
async function viewport(width, target=context) {await command('browsingContext.setViewport',{context:target,viewport:{width,height:1080},devicePixelRatio:1});}
async function load(target=context) {await command('browsingContext.navigate',{context:target,url:origin,wait:'complete'});await wait(`!document.body.textContent.includes('Checking your sign-in…')&&!!document.querySelector('#page-title')`,target);await evaluate('document.fonts.ready.then(()=>true)',target);}
async function profile() {const result=await command('browser.createUserContext');profiles.push(result.userContext);return (await command('browsingContext.create',{type:'tab',userContext:result.userContext})).context;}
async function fill(values, target=context) {await evaluate(`{const values=${JSON.stringify(values)};for(const [id,value] of Object.entries(values))document.getElementById(id).value=value;}`,target);}
async function submit(values, target=context) {await fill(values,target);await evaluate(`document.querySelector('#account-form').requestSubmit()`,target);}
async function layout(label, target=context) {
  assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth',target),false,label+' overflow');
  assert.equal(await evaluate('document.querySelectorAll("h1").length',target),1,label+' heading');
  assert.equal(await evaluate(`JSON.stringify([...document.querySelectorAll('main button,main input')].filter(el=>el.getClientRects().length&&!el.disabled).filter(el=>{const r=el.getBoundingClientRect();return r.width<43.9||r.height<43.9}).map(el=>el.outerHTML))`,target),'[]',label+' target sizes');
}
async function screenshot(name, target=context) {const result=await command('browsingContext.captureScreenshot',{context:target,origin:'viewport',format:{type:'image/png'}});await writeFile(`docs/screenshots/${name}.png`,Buffer.from(result.data,'base64'));}
async function request(endpoint, method='GET', data, token) {const response=await fetch(origin+endpoint,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:data===undefined?undefined:JSON.stringify(data)});assert.ok(response.ok,`API ${endpoint}: ${response.status}`);return response.json();}

try {
  origin=await new Promise((resolve,reject)=>{let log='';const timeout=setTimeout(()=>reject(new Error('Temporary backend timed out')),10000);server.stdout.on('data',value=>{log+=value;const match=log.match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timeout);resolve(match[0]);}});server.once('exit',code=>{clearTimeout(timeout);reject(new Error('Temporary backend exited '+code));});});
  await new Promise((resolve,reject)=>{if(socket.readyState===WebSocket.OPEN)resolve();else{socket.onopen=resolve;socket.onerror=reject;}});
  await command('session.new',{capabilities:{alwaysMatch:{}}});
  context=await profile();await mkdir('docs/screenshots',{recursive:true});await viewport(320);await load();
  async function noShell(target=context){assert.equal(await evaluate(`document.querySelectorAll('.mobile-nav,.sidebar,.review-card,.setup-card').length`,target),0);await layout('Onboarding',target);await evaluate(`document.documentElement.style.fontSize='200%'`,target);await layout('Enlarged onboarding',target);await evaluate(`document.documentElement.style.fontSize=''`,target);}
  await noShell();await screenshot('onboarding-introduction');await click('[data-setup="roles"]');await screenshot('onboarding-role-selection');await noShell();await click('[data-setup="teen"]');await noShell();await screenshot('onboarding-teen-choices');
  assert.equal(await evaluate(`!!document.querySelector('#pair-form')`),false);
  await click('[data-action="create-family"]');await wait(`!!document.querySelector('.code-display')`);
  const code=await evaluate(`document.querySelector('.code-display').textContent.trim()`);const teen=context;
  await load();await wait(`!!document.querySelector('.code-display')`);await noShell();
  const parent=await profile();context=parent;await viewport(390);await load();await click('[data-setup="roles"]');await click('[data-setup="parent"]');await click('[data-entry="register"]');await noShell();
  await submit({'account-username':'onboard_'+Date.now(),'account-password':'a long synthetic passphrase 12345'});await wait(`!!document.querySelector('[data-action="recovery-saved"]')`);await noShell();
  await click('[data-action="recovery-saved"]');await wait(`!!document.querySelector('#pair-form')`);await noShell();
  await fill({'pair-code':'00000000'});await evaluate(`document.querySelector('#pair-form').requestSubmit()`);await wait(`!!document.querySelector('#pair-error')`);
  await fill({'pair-code':code});await evaluate(`document.querySelector('#pair-form').requestSubmit()`);await wait(`!!document.querySelector('[data-action="approve"]')`);await noShell();await screenshot('onboarding-agreement');
  await click('[data-action="approve"]');await wait(`document.body.textContent.includes('Your approval is saved')`);
  context=teen;await click('[data-action="refresh"]');await wait(`!!document.querySelector('[data-action="approve"]')`);await click('[data-action="approve"]');await wait(`!!document.querySelector('[data-setup="finish"]')`);await noShell();
  await click('[data-setup="finish"]');await wait(`!!document.querySelector('.mobile-nav')`);
  await load();assert.ok(await evaluate(`!!document.querySelector('.mobile-nav')`));assert.equal(await evaluate(`document.querySelectorAll('.setup-card').length`),0);
  context=parent;await load();await wait(`!!document.querySelector('[data-setup="finish"]')`);await noShell();await click('[data-setup="finish"]');await wait(`!!document.querySelector('.mobile-nav')`);
  await screenshot('onboarding-parent-complete');
  const device=await request('/api/families','POST',{age:'13–15'});
  const legacy=await request('/api/pair','POST',{code:device.code});
  await request('/api/consent','POST',{approve:true,revision:1},legacy.token);
  await request('/api/consent','POST',{approve:true,revision:1},device.token);
  const phone=await profile();const preload=await command('script.addPreloadScript',{contexts:[phone],functionDeclaration:`() => {
    window.permissionPrompts=0;window.KavachNative={status:()=>JSON.stringify({notifications:false,enabled:false,queued:0}),getConfig:()=>JSON.stringify({server:'https://service.example',managedService:true,token:${JSON.stringify(device.token)},role:'child'}),configure:()=>{},syncPolicy:()=>{},requestNotifications:()=>{window.permissionPrompts++},request:async(id,path,method,raw)=>{const r=await fetch(path,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+${JSON.stringify(device.token)}},body:raw||undefined});window.kavachResponse(id,{...await r.json(),_status:r.status});}};
  }`});
  await viewport(320,phone);await load(phone);await wait(`!!document.querySelector('[data-setup="notifications"]')`,phone);
  assert.equal(await evaluate(`window.permissionPrompts`,phone),0,'permission must follow an explanation');
  await noShell(phone);await click('[data-setup="notifications"]',phone);assert.equal(await evaluate(`window.permissionPrompts`,phone),1);
  await click('[data-setup="limited"]',phone);await wait(`!!document.querySelector('[data-setup="finish"]')`,phone);
  assert.ok(await evaluate(`document.body.textContent.includes('Phone checks are unavailable')`,phone));
  await load(phone);await wait(`!!document.querySelector('[data-setup="notifications"]')`,phone);
  await evaluate(`window.KavachNative.openAccessibilitySettings=()=>window.kavachNativeUpdate({notifications:true,enabled:true});window.kavachNativeUpdate({notifications:true,enabled:false})`,phone);
  await wait(`!!document.querySelector('[data-setup="access"]')`,phone);await noShell(phone);
  await click('[data-setup="access"]',phone);await wait(`!!document.querySelector('[data-setup="finish"]')`,phone);
  assert.ok(await evaluate(`document.body.textContent.includes('enabled on this phone')`,phone));
  await click('[data-setup="finish"]',phone);await wait(`!!document.querySelector('.mobile-nav')`,phone);
  await command('script.removePreloadScript',{script:preload.script});
  console.log('Onboarding passed: introduction, roles, teen-only setup, resume with code, parent recovery, invalid pairing/retry, independent approvals, completion, returning user and no premature dashboard.');
} finally {
  if(socket.readyState===WebSocket.OPEN){for(const userContext of profiles)await command('browser.removeUserContext',{userContext}).catch(()=>{});await command('session.end').catch(()=>{});socket.close();}
  if(server.exitCode===null){const exited=new Promise(resolve=>server.once('exit',resolve));server.kill();await exited;}
  await rm(directory,{recursive:true,force:true});
}
