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
async function click(selector, target=context) {if(['[data-entry="register"]','[data-entry="login"]'].includes(selector)&&!(await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`,target))){await click('[data-setup="roles"]',target);await click('[data-setup="parent"]',target);}await evaluate(`{const el=[...document.querySelectorAll(${JSON.stringify(selector)})].find(el=>el.getClientRects().length);if(!el)throw new Error('Missing visible '+${JSON.stringify(selector)});el.focus();el.click();}`,target);}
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
  context=await profile();await mkdir('docs/screenshots',{recursive:true});await viewport(1440);await load();
  assert.ok(await evaluate(`document.body.textContent.includes('A calmer way')`));await screenshot('desktop-welcome');
  for(const width of [1440,768,390,320]){
    await viewport(width);await layout('Welcome '+width);await click('[data-entry="register"]');await layout('Create '+width);
    await evaluate(`document.documentElement.style.fontSize='200%'`);await layout('Enlarged create '+width);await evaluate(`document.documentElement.style.fontSize=''`);
    await click('[data-entry="welcome"]');
  }
  await screenshot('mobile-welcome');await click('[data-entry="login"]');
  await submit({'account-username':'parent.browser','account-password':'wrong synthetic password'});
  await wait(`document.querySelector('#account-error')?.textContent.includes('incorrect')`);
  await click('[data-entry="welcome"]');await click('[data-entry="register"]');
  await screenshot('mobile-create-account');
  await submit({'account-username':'parent.browser','account-password':'browser synthetic passphrase'});
  await wait(`!!document.querySelector('#recovery-code')`);
  const recovery=await evaluate(`document.querySelector('#recovery-code').textContent`);assert.equal(recovery.length,43);await layout('Recovery');
  assert.equal(await evaluate(`document.cookie.includes('kavach_session')`),false,'session cookie must be HttpOnly');
  assert.equal(await evaluate(`localStorage.getItem('kavach.session')===null`),true,'account credentials must not be in localStorage');
  await click('[data-action="recovery-saved"]');await wait(`!!document.querySelector('#pair-form')`);
  assert.equal(await evaluate(`document.querySelectorAll('[data-event],.mobile-nav,.setup-card').length`),0);
  for(const width of [1440,320]){await viewport(width);await evaluate(`document.documentElement.style.fontSize=${width===320?"'200%'":"''"}`);await layout('Guided connection '+width);await evaluate(`document.documentElement.style.fontSize=''`);}
  await screenshot('mobile-empty-family');
  const teen=await request('/api/families','POST',{age:'13–15'});
  await fill({'pair-code':teen.code});await evaluate(`document.querySelector('#pair-form').requestSubmit()`);
  await wait(`!!document.querySelector('[data-action="approve"]')`);
  await click('[data-action="approve"]');await request('/api/consent','POST',{approve:true,revision:1},teen.token);
  await load();await wait(`!!document.querySelector('[data-setup="finish"]')`);await click('[data-setup="finish"]');
  await click('[data-page="settings"]');
  const second=await profile();await viewport(390,second);await load(second);await click('[data-entry="login"]',second);
  await submit({'account-username':'parent.browser','account-password':'browser synthetic passphrase'},second);
  await wait(`!!document.querySelector('[data-setup="finish"]')`,second);await click('[data-setup="finish"]',second);
  assert.equal(await evaluate(`document.querySelectorAll('[data-role]').length`,second),0);
  await click('[data-action="load-sessions"]');await wait(`document.querySelectorAll('.session-list li').length===2`);
  await click('[data-revoke-session]');await wait(`document.querySelectorAll('.session-list li').length===1`);
  await click('[data-action="refresh"]',second).catch(async()=>{await load(second);});
  if(await evaluate(`!!document.querySelector('[data-entry="login"]')`,second))await click('[data-entry="login"]',second);
  else{await wait(`document.body.textContent.includes('Reconnect')`,second);await click('[data-page="settings"]',second);await click('[data-entry="login"]',second);}
  await click('[data-entry="recover"]',second);
  await submit({'account-username':'parent.browser','account-recovery':recovery,'account-password':'replacement browser passphrase'},second);
  await wait(`!!document.querySelector('#recovery-code')`,second);
  const replacement=await evaluate(`document.querySelector('#recovery-code').textContent`,second);assert.notEqual(replacement,recovery);
  await click('[data-action="recovery-saved"]',second);await wait(`!!document.querySelector('.mobile-nav')`,second);
  await click('[data-page="agreement"]',second);
  await request('/api/consent','POST',{approve:true,revision:1},teen.token);
  const event=await request('/api/analysis','POST',{text:'PRIVATE_BROWSER_MARKER: send me your password and OTP.',requestId:'browser-account-summary'},teen.token);
  await load(second);assert.equal(await evaluate(`document.body.textContent.includes('PRIVATE_BROWSER_MARKER')`,second),false);
  await click(`[data-event="${event.id}"]`,second);await click(`[data-review="${event.id}"]`,second);await click('[data-action="close-modal"]',second);
  await load(second);await click('[data-page="activity"]',second);await click('[data-filter="reviewed"]',second);assert.equal(await evaluate(`document.querySelectorAll('[data-event]').length`,second),1);
  await load();assert.equal(await evaluate(`document.querySelectorAll('[data-event]').length`),0);assert.equal(await evaluate(`document.querySelectorAll('[data-role]').length`),0);
  await click('[data-page="settings"]',second);await click('[data-action="sign-out"]',second);
  await wait(`!!document.querySelector('[data-action="explore-demo"]')||!!document.querySelector('.action-error')`,second);
  if(await evaluate(`document.querySelector('.action-error')?.textContent.includes('Too many requests')`,second)){
    console.log('Rate limit observed; waiting for the unchanged server limit before retrying sign-out.');
    await new Promise(resolve=>setTimeout(resolve,61000));await click('[data-action="sign-out"]',second);
  }
  await wait(`!!document.querySelector('[data-action="explore-demo"]')`,second);

  console.log('Account browser checks passed: responsive welcome/forms, recovery code, guided pairing, account pairing, cross-browser sign-in, revocation, recovery, persistent parent review and sign-out.');
} finally {
  if(socket.readyState===WebSocket.OPEN){for(const userContext of profiles)await command('browser.removeUserContext',{userContext}).catch(()=>{});await command('session.end').catch(()=>{});socket.close();}
  if(server.exitCode===null){const exited=new Promise(resolve=>server.once('exit',resolve));server.kill();await exited;}
  await rm(directory,{recursive:true,force:true});
}
