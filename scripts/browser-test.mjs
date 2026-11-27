// Run npm start and an isolated headless Firefox with --remote-debugging-port 9222.
// Uses the installed browser's WebDriver BiDi endpoint; no npm dependencies.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const socket=new WebSocket('ws://127.0.0.1:9222/session');
await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
let next=0;const pending=new Map();
socket.onmessage=event=>{const message=JSON.parse(event.data);const task=pending.get(message.id);if(task){pending.delete(message.id);message.type==='error'?task.reject(new Error(JSON.stringify(message))):task.resolve(message.result);}};
function command(method,params={}){return new Promise((resolve,reject)=>{const id=++next;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});}
const profiles=[];
let context;
async function evaluate(expression,target=context){const result=await command('script.evaluate',{expression,target:{context:target},awaitPromise:true});if(result.type==='exception')throw new Error(JSON.stringify(result.exceptionDetails));return result.result?.value;}
async function wait(expression,target=context){for(let i=0;i<200;i++){if(await evaluate(expression,target))return;await new Promise(resolve=>setTimeout(resolve,100));}throw new Error('Timed out: '+expression);}
async function click(selector,target=context){await evaluate(`{const el=[...document.querySelectorAll(${JSON.stringify(selector)})].find(el=>el.getClientRects().length);if(!el)throw new Error('No visible control: '+${JSON.stringify(selector)});el.focus();el.click();}`,target);}
async function page(name,target=context){if(name==='lab'){await page('learn',target);await click('[data-page="lab"]',target);}else await click(`[data-page="${name}"]`,target);}
async function viewport(width,height=1000,target=context){await command('browsingContext.setViewport',{context:target,viewport:{width,height},devicePixelRatio:1});}
async function load(target=context){await command('browsingContext.navigate',{context:target,url:'http://127.0.0.1:8787',wait:'complete'});await wait(`!document.body.textContent.includes('Checking your sign-in…')&&!!document.querySelector('#page-title')`,target);if(await evaluate(`!!document.querySelector('[data-action="explore-demo"]')`,target))await click('[data-action="explore-demo"]',target);if(await evaluate(`!!document.querySelector('[data-setup="finish"]')`,target))await click('[data-setup="finish"]',target);await evaluate(`document.fonts.ready.then(()=>true)`,target);}
async function profile(){const result=await command('browser.createUserContext');profiles.push(result.userContext);return (await command('browsingContext.create',{type:'tab',userContext:result.userContext})).context;}
async function screenshot(name,target=context,section=''){await evaluate(`document.querySelector('#toast').style.transition='none';document.querySelector('#toast').classList.remove('show');window.scrollTo(0,0);${section?`document.querySelector(${JSON.stringify(section)}).scrollIntoView({block:'start'});`:''}`,target);const result=await command('browsingContext.captureScreenshot',{context:target,origin:'viewport',format:{type:'image/png'}});await writeFile('docs/screenshots/'+name+'.png',Buffer.from(result.data,'base64'));await evaluate(`window.scrollTo(0,0)`,target);}
async function key(value,shift=false){await command('input.performActions',{context,actions:[{type:'key',id:'keyboard',actions:[...(shift?[{type:'keyDown',value:'\uE008'}]:[]),{type:'keyDown',value},{type:'keyUp',value},...(shift?[{type:'keyUp',value:'\uE008'}]:[])]}]});}
async function category(value){await evaluate(`{const el=document.querySelector('#category-filter');el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('change',{bubbles:true}));}`);}
async function assertLayout(label){
  assert.equal(await evaluate(`document.documentElement.scrollWidth>innerWidth`),false,label+' horizontal overflow');
  assert.equal(await evaluate(`document.querySelectorAll('h1').length`),1,label+' heading');
  const small=await evaluate(`JSON.stringify([...document.querySelectorAll('main button, main input:not([type="file"]), main select, main textarea, .topbar button, .mobile-nav button, .nav button')].filter(el=>el.getClientRects().length&&!el.disabled).filter(el=>{const r=el.getBoundingClientRect();return r.width<43.9||r.height<43.9;}).map(el=>({text:el.textContent.trim().slice(0,50),width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})))`);
  assert.equal(small,'[]',label+' undersized targets: '+small);
}
await command('session.new',{capabilities:{alwaysMatch:{}}});
try {
  context=await profile();await viewport(1440,1080);await load();await mkdir('docs/screenshots',{recursive:true});
  assert.equal(await evaluate(`JSON.stringify([...document.fonts].filter(font=>font.family==='Poppins'&&font.status==='loaded').map(font=>font.weight).sort())`),JSON.stringify(['600','700']),'bundled heading fonts must load');
  assert.equal(await evaluate(`document.querySelector('[data-feature-count]').textContent`),'4');
  await screenshot('desktop-overview');
  await screenshot('desktop-setup',context,'.setup-card');
  assert.equal(await evaluate(`document.querySelector('[data-pending-count]').textContent`),'4');
  assert.equal(await evaluate(`JSON.stringify([...document.querySelectorAll('.nav button > span:first-of-type')].map(el=>el.textContent))`),JSON.stringify(['Home','Activity','Agreement','Guides','Settings']));
  // Real keyboard focus containment and restoration, including a row removed by review.
  await click('[data-event="demo-1"]');
  assert.equal(await evaluate(`document.querySelector('#app').inert`),true);
  assert.ok(await evaluate(`!!document.querySelector('.check-timestamp time[datetime]')`),'summary must include an exact check time');
  await key('\uE004',true);
  assert.equal(await evaluate(`document.activeElement.tagName`),'SUMMARY');
  await key('\uE004');
  assert.equal(await evaluate(`document.activeElement.dataset.action`),'close-modal');
  await click('[data-review="demo-1"]');
  assert.equal(await evaluate(`document.querySelector('[data-pending-count]').textContent`),'3');
  assert.equal(await evaluate(`document.querySelector('[data-feature-count]').textContent`),'3');
  await key('\uE00C');
  assert.equal(await evaluate(`document.querySelector('#app').inert`),false);
  assert.equal(await evaluate(`document.activeElement.id`),'review-heading');
  await page('activity');await click('[data-filter="reviewed"]');
  assert.equal(await evaluate(`document.querySelectorAll('.activity-item').length`),1);
  await category('privacy');assert.equal(await evaluate(`document.querySelectorAll('.activity-item').length`),0);
  await click('[data-action="clear-filters"]');
  assert.equal(await evaluate(`document.querySelectorAll('.activity-item').length`),5);
  await click('[data-filter="reviewed"]');await click('[data-event="demo-1"]');await click('[data-review="demo-1"]');await key('\uE00C');
  assert.equal(await evaluate(`document.activeElement.id`),'activity-heading');
  await click('[data-filter="pending"]');await category('uncertain');
  assert.equal(await evaluate(`document.querySelectorAll('.activity-item').length`),1);
  assert.ok(await evaluate(`document.querySelector('.activity-item').textContent.includes('Needs context')`));
  await category('all');assert.equal(await evaluate(`document.querySelectorAll('.activity-item').length`),4);
  await click('[data-role="child"]');await click('[data-event="demo-1"]');
  assert.equal(await evaluate(`!!document.querySelector('[data-review]')`),false);await key('\uE00C');await click('[data-role="parent"]');
  await screenshot('desktop-activity');
  await page('lab');assert.equal(await evaluate(`document.querySelector('.nav [aria-current]').dataset.page`),'learn');
  await click('[data-sample="hinglish"]');await evaluate(`document.querySelector('#analysis-form').requestSubmit()`);
  await wait(`document.querySelector('#analysis-result h3')?.textContent.includes('Boundary')`);
  assert.ok(await evaluate(`document.querySelector('#analysis-result').textContent.includes('signal strength')`));
  assert.equal(await evaluate(`/academic|naive bayes|local ml|gemini/i.test(document.body.textContent)`),false);
  await screenshot('desktop-safety-lab');
  assert.equal(await evaluate(`window.kavachBack()`),true);assert.ok(await evaluate(`document.querySelector('h1').textContent.includes('Guides')`));
  await page('agreement');await click('[data-toggle="cloudAnalysis"]');
  assert.equal(await evaluate(`document.querySelectorAll('.approval .pill.amber').length`),2);
  await click('[data-action="approve"]');await click('[data-role="child"]');await click('[data-action="approve"]');
  assert.equal(await evaluate(`document.querySelectorAll('.approval .pill.mint').length`),2);
  await click('[data-action="pause"]');assert.ok(await evaluate(`document.querySelector('[data-action="pause"]').textContent.includes('Resume')`));
  await click('[data-action="pause"]');await screenshot('desktop-agreement');
  await page('learn');await screenshot('desktop-guides');await click('[data-lesson="privacy"]');await click('[data-quiz="privacy"][data-answer="0"]');
  assert.ok(await evaluate(`document.querySelector('#quiz-feedback').textContent.includes('OTP')`));await key('\uE00C');
  await click('[data-role="parent"]');await page('settings');await screenshot('desktop-settings');
  // All six screens at each design breakpoint, plus real enlarged text.
  for(const width of [1440,1024,768,390,320]){
    await viewport(width,width<768?844:1080);
    for(const route of ['overview','activity','agreement','learn','settings','lab']){await page(route);await assertLayout(`${width}px ${route}`);}
  }
  await viewport(390,844);await load();await page('overview');await screenshot('mobile-overview');await page('lab');await screenshot('mobile-safety-lab');
  await page('activity');await screenshot('mobile-activity');
  await page('learn');await screenshot('mobile-guides');
  await viewport(320,740);await evaluate(`document.documentElement.style.fontSize='200%'`);
  for(const route of ['overview','activity','agreement','learn','settings','lab']){await page(route);await assertLayout('200% text '+route);}
  await page('settings');await evaluate(`window.scrollTo(0,document.body.scrollHeight)`);
  assert.equal(await evaluate(`document.querySelector('.page-footer').getBoundingClientRect().bottom<=document.querySelector('.mobile-nav').getBoundingClientRect().top`),true,'navigation covers final content');
  await evaluate(`document.documentElement.style.fontSize=''`);await viewport(390,844);await page('activity');await click('[data-event="demo-1"]');
  assert.equal(await evaluate(`document.querySelector('.modal').scrollWidth>document.querySelector('.modal').clientWidth`),false);
  await key('\uE00C');
  console.log('Design checks passed: five consistent destinations, six screens at five widths, 200% text, 44px targets, category/review filters, review/undo, keyboard dialogs, Guides example and screenshots.');
  // Truly isolated teen/parent sessions exercise the existing live API.
  await page('settings');await click('[data-action="create-family"]');await wait(`!!document.querySelector('.code-display')`);
  const code=await evaluate(`document.querySelector('.code-display').textContent.trim()`);
  const parent=await profile();await viewport(1440,1080,parent);await load(parent);await page('settings',parent);
  await evaluate(`document.querySelector('#pair-code').value='00000000';document.querySelector('#pair-form').requestSubmit()`,parent);
  await wait(`!!document.querySelector('#pair-error')`,parent);
  assert.equal(await evaluate(`document.querySelector('#pair-code').getAttribute('aria-invalid')`,parent),'true');
  assert.equal(await evaluate(`document.querySelector('#pair-code').value`,parent),'00000000');
  await evaluate(`document.querySelector('#pair-code').value=${JSON.stringify(code)};document.querySelector('#pair-form').requestSubmit()`,parent);
  await wait(`document.body.textContent.includes('Connected as parent')`,parent);
  assert.equal(await evaluate(`document.querySelectorAll('[data-role]').length`,parent),0);
  await page('lab',parent);assert.equal(await evaluate(`!!document.querySelector('#analysis-form')`,parent),false);
  await page('agreement',parent);await click('[data-action="approve"]',parent);
  await page('agreement');await wait(`document.querySelectorAll('.approval .pill.mint').length===1`);await click('[data-action="approve"]');
  await wait(`document.querySelectorAll('.approval .pill.mint').length===2`);
  await page('lab');await click('[data-sample="privacy"]');await evaluate(`document.querySelector('#analysis-form').requestSubmit()`);
  await wait(`document.querySelector('#analysis-result h3')?.textContent.includes('Privacy')`);
  await load(parent);await wait(`!!document.querySelector('[data-event]')`,parent);
  assert.equal(await evaluate(`document.body.textContent.includes('Account verify karne')`,parent),false);
  await click('[data-event]',parent);
  // A failed save must preserve the review state and offer a usable retry.
  await evaluate(`window.originalFetch=window.fetch;window.fetch=(url,options)=>String(url).includes('/review')?Promise.resolve(new Response(JSON.stringify({error:'Could not save. Try again.'}),{status:503,headers:{'Content-Type':'application/json'}})):window.originalFetch(url,options)`,parent);
  await click('[data-review]',parent);await wait(`document.querySelector('#review-error').textContent.includes('Could not save')`,parent);
  assert.equal(await evaluate(`document.querySelector('[data-review]').dataset.reviewed`,parent),'true');
  await evaluate(`window.fetch=window.originalFetch`,parent);await click('[data-review]',parent);
  await wait(`document.querySelector('[data-review]')?.textContent.includes('Move back')`,parent);await click('[data-action="close-modal"]',parent);
  await load(parent);await wait(`document.querySelector('[data-pending-count]')?.textContent==='0'`,parent);
  await page('activity',parent);await click('[data-filter="reviewed"]',parent);
  assert.equal(await evaluate(`document.querySelectorAll('.activity-item').length`,parent),1);
  await load();await wait(`document.querySelector('[data-pending-count]')?.textContent==='0'`);await page('activity');await click('[data-filter="reviewed"]');
  assert.equal(await evaluate(`document.querySelectorAll('.activity-item').length`),1);
  await page('overview',parent);assert.equal(await evaluate(`document.querySelectorAll('.setup-card').length`,parent),0);
  assert.ok(await evaluate(`document.querySelector('.wellbeing').textContent.includes('Check teen’s phone')`,parent));
  await page('agreement',parent);await click('[data-action="pause"]',parent);await wait(`document.querySelector('[data-action="pause"]').textContent.includes('Resume')`,parent);
  await page('overview',parent);assert.ok(await evaluate(`document.querySelector('.status-copy h2').textContent.includes('paused')`,parent));
  // Simulate connection and session failures without changing server data.
  await evaluate(`window.originalFetch=window.fetch;window.failedRefresh=false;window.fetch=(url,options)=>{if(String(url)==='/api/state'){window.failedRefresh=true;return Promise.reject(new TypeError('Network unavailable'));}return window.originalFetch(url,options)};window.kavachNativeUpdate({})`,parent);
  await wait(`window.failedRefresh`,parent);await page('overview',parent);
  assert.ok(await evaluate(`document.querySelector('.status-copy h2').textContent.includes("couldn't update")`,parent));
  assert.ok(await evaluate(`document.querySelector('.wellbeing').textContent.includes('Paused')`,parent));
  await evaluate(`window.fetch=window.originalFetch`,parent);await click('[data-action="refresh"]',parent);await wait(`document.querySelector('.status-copy h2').textContent.includes('paused')`,parent);
  await evaluate(`window.failedRefresh=false;window.fetch=(url,options)=>{if(String(url)==='/api/state'){window.failedRefresh=true;return Promise.resolve(new Response(JSON.stringify({error:'This session is no longer valid.'}),{status:401,headers:{'Content-Type':'application/json'}}));}return window.originalFetch(url,options)};window.kavachNativeUpdate({})`,parent);
  await wait(`window.failedRefresh`,parent);await page('overview',parent);
  assert.ok(await evaluate(`document.querySelector('.status-copy h2').textContent.includes('Reconnect')`,parent));
  assert.equal(await evaluate(`document.querySelectorAll('[data-role]').length`,parent),0,'must not silently enter demo');
  await evaluate(`window.fetch=window.originalFetch;window.kavachNativeUpdate({})`,parent);await page('agreement',parent);
  // Wait for the successful refresh before acting on the restored live session.
  await wait(`document.querySelector('[data-action="pause"]')?.textContent.includes('Resume')`,parent);
  await page('settings',parent);await click('[data-action="delete-family"]',parent);
  assert.equal(await evaluate(`document.querySelector('[data-confirm="family"]').textContent`,parent),'Delete family');
  await click('[data-confirm="family"]',parent);await wait(`!!document.querySelector('[data-setup="roles"]')`,parent);
  console.log('Live checks passed: isolated pairing, role restrictions, separate approvals, privacy, failed review/retry, persistent review in both sessions, paused/stale/expired states, reconnect recovery and deletion.');
  // A new Android installation starts real teen setup without sample activity.
  const phone=await profile();
  const preload=await command('script.addPreloadScript',{contexts:[phone],functionDeclaration:`() => {window.KavachNative={status:()=>JSON.stringify({enabled:false,queued:0}),getConfig:()=>JSON.stringify({server:'https://service.example',managedService:true,token:'',role:'child'}),configure:()=>{},request:(id,path)=>setTimeout(()=>window.kavachResponse(id,path==='/api/health'?{ok:true}:{error:'Sign in required',_status:401}),0)};}`});
  await viewport(320,740,phone);
  await command('browsingContext.navigate',{context:phone,url:'http://127.0.0.1:8787',wait:'complete'});
  await wait(`!!document.querySelector('[data-setup="roles"]')`,phone);await click('[data-setup="roles"]',phone);await click('[data-setup="teen"]',phone);await wait(`!!document.querySelector('[data-action="create-family"]')`,phone);
  assert.equal(await evaluate(`document.querySelectorAll('[data-role],#pair-form,#server-url,.demo-strip').length`,phone),0);
  assert.equal(await evaluate(`/academic|naive bayes|local ml|gemini|example family/i.test(document.body.textContent)`,phone),false);
  assert.equal(await evaluate(`document.querySelectorAll('[data-event]').length`,phone),0,'new teen app must contain no example events');
  assert.equal(await evaluate(`document.querySelectorAll('.mobile-nav').length`,phone),0);
  await command('script.removePreloadScript',{script:preload.script});
  console.log('Android bridge simulation passed: real teen setup, managed service hidden, no role switch or sample events.');
} finally {
  for(const userContext of profiles)await command('browser.removeUserContext',{userContext}).catch(()=>{});
  await command('session.end').catch(()=>{});socket.close();
}
