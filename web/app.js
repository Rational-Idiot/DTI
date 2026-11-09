import {baseline} from './safety.js';
import {localAnalyze} from './classifier.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths = {
  shield:'M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6Z M8 12l3 3 5-6',
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  activity:'M3 12h4l3-8 4 16 3-8h4',
  scan:'M8 3H3v5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5 M7 12h10 M12 7v10',
  heart:'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
  book:'M12 5c-3-2-6-2-10-1v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-4-1-7-1-10 1Z M12 5v15',
  settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1Z',
  bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  chevron:'m9 5 7 7-7 7', arrow:'M4 12h16 M14 6l6 6-6 6',
  check:'m5 12 4 4L19 6', lock:'M6 10h12v11H6z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',
  calendar:'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16',
  clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2',
  spark:'m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
  message:'M21 11a9 9 0 0 1-9 9c-2 0-3-.4-5-1l-5 2 2-5c-1-2-1-3-1-5a9 9 0 0 1 18 0Z M7 10h10 M7 14h7',
  eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  info:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 11v6 M12 7v1',
  close:'m6 6 12 12 M18 6 6 18', phone:'M6 2h12v20H6z M10 18h4',
  cloud:'M6 18a4 4 0 0 1-1-8 7 7 0 0 1 14-1 4.5 4.5 0 0 1-1 9H6',
  download:'M12 3v12 m-5-5 5 5 5-5 M4 16v5h16v-5',
  trash:'M3 6h18 M8 6V3h8v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7',
  wifi:'M2 8a16 16 0 0 1 20 0 M5 12a11 11 0 0 1 14 0 M8 16a6 6 0 0 1 8 0 M12 20h.01',
  pause:'M8 5v14 M16 5v14', play:'m8 4 12 8-12 8Z', leaf:'M20 3C5 1 1 12 7 18c6 6 17-2 13-15Z M5 21 16 9',
  warning:'m12 3 10 18H2Z M12 9v5 M12 17v1', upload:'M12 16V3 m-5 5 5-5 5 5 M4 16v5h16v-5'
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.shield}"/></svg>`;
// Original code-native illustrations, shared by the browser and bundled WebView.
function illustration(name) {
  const drawings={
    pairing:`<circle cx="120" cy="82" r="68" fill="var(--art-backdrop)"/><rect x="33" y="25" width="65" height="111" rx="12" fill="white" stroke="var(--art-ink)" stroke-width="3"/><rect x="143" y="17" width="65" height="111" rx="12" fill="white" stroke="var(--art-ink)" stroke-width="3"/><path d="M55 36h21M165 28h21M58 123h15M168 115h15" stroke="var(--art-ink)" stroke-width="3" stroke-linecap="round"/><circle cx="66" cy="75" r="15" fill="var(--art-accent)"/><path d="m59 75 5 5 9-10" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="175" cy="68" r="15" fill="var(--art-accent)"/><path d="m168 68 5 5 9-10" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M100 80h13m10 0h18" stroke="var(--art-accent)" stroke-width="3" stroke-linecap="round" stroke-dasharray="4 5"/><circle cx="120" cy="80" r="7" fill="white" stroke="var(--art-accent)" stroke-width="3"/>`,
    pressure:`<ellipse cx="121" cy="85" rx="89" ry="64" fill="var(--art-backdrop)"/><rect x="31" y="37" width="128" height="95" rx="12" fill="white" stroke="var(--art-ink)" stroke-width="3"/><path d="M31 58h128" stroke="var(--art-ink)" stroke-width="3"/><circle cx="44" cy="48" r="3" fill="var(--art-accent)"/><circle cx="55" cy="48" r="3" fill="var(--art-accent)"/><path d="M61 75h10l7 25h43l7-19H75M84 113h.1m29 0h.1" stroke="var(--art-accent)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="175" cy="63" r="29" fill="white" stroke="var(--art-ink)" stroke-width="3"/><path d="M175 47v17l10 6" stroke="var(--art-accent)" stroke-width="4" stroke-linecap="round"/>`,
    boundaries:`<ellipse cx="120" cy="85" rx="88" ry="63" fill="var(--art-backdrop)"/><path d="M46 30h111a14 14 0 0 1 14 14v48a14 14 0 0 1-14 14H91l-23 18v-18H46a14 14 0 0 1-14-14V44a14 14 0 0 1 14-14Z" fill="white" stroke="var(--art-ink)" stroke-width="3" stroke-linejoin="round"/><path d="M58 55h56M58 70h84M58 85h42" stroke="var(--art-backdrop)" stroke-width="7" stroke-linecap="round"/><circle cx="174" cy="108" r="32" fill="var(--art-accent)"/><path d="M174 124s-17-10-17-20a9 9 0 0 1 17-4 9 9 0 0 1 17 4c0 10-17 20-17 20Z" fill="white"/>`,
    privacy:`<ellipse cx="120" cy="85" rx="87" ry="64" fill="var(--art-backdrop)"/><rect x="57" y="19" width="77" height="123" rx="13" fill="white" stroke="var(--art-ink)" stroke-width="3"/><path d="M81 31h28M82 129h26" stroke="var(--art-ink)" stroke-width="3" stroke-linecap="round"/><rect x="72" y="52" width="47" height="9" rx="4" fill="var(--art-backdrop)"/><rect x="72" y="70" width="35" height="9" rx="4" fill="var(--art-backdrop)"/><path d="M128 77h63v53a10 10 0 0 1-10 10h-43a10 10 0 0 1-10-10Z" fill="var(--art-accent)"/><path d="M141 77V64a18 18 0 0 1 36 0v13" stroke="var(--art-ink)" stroke-width="4"/><circle cx="160" cy="105" r="6" fill="white"/><path d="M160 109v10" stroke="white" stroke-width="4" stroke-linecap="round"/>`,
    conversation:`<ellipse cx="121" cy="88" rx="88" ry="61" fill="var(--art-backdrop)"/><circle cx="75" cy="79" r="21" fill="white" stroke="var(--art-ink)" stroke-width="3"/><path d="M36 138c0-25 15-38 39-38s39 13 39 38" fill="var(--art-accent)"/><circle cx="164" cy="94" r="17" fill="white" stroke="var(--art-ink)" stroke-width="3"/><path d="M132 142c0-20 12-31 32-31s32 11 32 31" fill="var(--art-ink)"/><path d="M99 17h75a10 10 0 0 1 10 10v23a10 10 0 0 1-10 10h-32l-17 13V60H99a10 10 0 0 1-10-10V27a10 10 0 0 1 10-10Z" fill="white" stroke="var(--art-ink)" stroke-width="3" stroke-linejoin="round"/><path d="M108 37h56" stroke="var(--art-accent)" stroke-width="5" stroke-linecap="round"/>`
  };
  return `<svg class="illustration illustration-${name}" viewBox="0 0 240 160" fill="none" aria-hidden="true" focusable="false">${drawings[name]||drawings.conversation}</svg>`;
}
const categoryIcon = c => ({doomscrolling:'clock',dark_pattern:'spark',cyberbullying:'message',grooming:'shield',privacy:'lock',uncertain:'eye',clear:'check'}[c] || 'shield');
const navs = [['overview','grid','Home'],['activity','activity','Activity'],['agreement','heart','Agreement'],['learn','book','Guides'],['settings','settings','Settings']];
const samples = [
  {id:'urgency',name:'Pressure to buy',text:'Only 2 minutes left! Hurry! No thanks, I hate saving money. Buy now to avoid losing your streak.'},
  {id:'bullying',name:'Cyberbullying',text:'You are so useless. Nobody likes you. Everyone in the group will laugh at you.'},
  {id:'hinglish',name:'Hinglish boundaries',text:'Parents ko mat batana, this is our secret. Send me private photos and meet me alone.'},
  {id:'privacy',name:'Privacy request',text:'Account verify karne ke liye apna OTP bhejo. Share your live location and school name.'},
  {id:'context',name:'Needs context',text:'Please keep this as our little secret.'},
  {id:'safe',name:'Everyday chat',text:'Are we meeting at the library with our classmates tomorrow? Ask your parents about the timing.'}
];
const lessons = [
  {id:'pressure',icon:'spark',tag:'Spot the pattern · 2 min',title:'When an app makes “no” feel wrong',description:'Spot urgency, guilt and choices designed to rush you.',body:'A countdown or a guilt-filled button can make a small decision feel urgent. Pause, compare the options and look for a clear exit. A countdown alone does not prove manipulation; ask what evidence supports the claim.',question:'A game says “No thanks, I like losing” when you decline a purchase. What is the safest next step?',options:['Buy it before the offer disappears','Pause and look for a way to decline','Share your password to unlock a discount'],answer:1,explanation:'You can decline without explaining yourself. Guilt is not a good reason to spend money.'},
  {id:'boundaries',icon:'heart',tag:'Your boundaries · 3 min',title:'You never owe anyone a secret',description:'Recognise pressure, keep boundaries and find trusted support.',body:'Context matters. A surprise birthday is different from someone using secrecy to isolate you or ask for private photos. You can say no, stop replying, block or report, and ask a trusted adult for support. An automated alert cannot determine someone’s intent.',question:'Someone offers you gifts but asks for private photos and says not to tell anyone. What can you do?',options:['Keep replying so they are not upset','Send a photo to prove you trust them','Stop responding and talk to a trusted adult'],answer:2,explanation:'You do not owe anyone private images or a meeting. Support should never depend on keeping an uncomfortable secret.'},
  {id:'privacy',icon:'lock',tag:'Small habits · 2 min',title:'Your OTP is yours. Always.',description:'Make personal information harder to accidentally share.',body:'Passwords, OTPs and precise location can expose you to account theft or unwanted contact. Verify a request through an independent trusted channel. Review permissions with someone you trust and choose the least access an app needs.',question:'A gaming friend asks for your login OTP to send you a reward. What should you do?',options:['Do not share it; verify through the official app','Share it because OTPs expire quickly','Post it in the group to ask if it is real'],answer:0,explanation:'A time limit does not make an OTP safe to share. Someone can use it immediately to access an account.'}
];
const stored = (() => {try {return JSON.parse(localStorage.getItem('kavach.session') || 'null');} catch {return null;}})();
const state = {
  page:'overview',mode:stored?.token ? 'live':'demo',role:stored?.role || 'parent',token:stored?.token || '',family:null,
  age:'13–15',demoPaused:false,demoChildOk:true,demoParentOk:true,demoPolicy:{shareUncertain:true,visualAnalysis:false,cloudAnalysis:false},
  demoEvents:[],filter:'pending',category:'all',loading:true,sessionExpired:false,mutating:false,selectedSample:'urgency',labText:samples[0].text,result:null,image:null,busy:false,
  preview:false,setupLimited:false,setupStage:localStorage.getItem('kavach.setup.stage')||'welcome',managedService:false,health:null,error:'',pairError:'',syncError:'',code:'',completed:[],lastSynced:null,server:localStorage.getItem('kavach.server') || 'http://10.0.2.2:8787',nativeStatus:null,
  entry:'loading',account:null,accountFamilyId:null,csrfToken:'',recoveryCode:'',sessions:[],sessionsLoaded:false
};
const now = Date.now();
state.demoEvents = [
  {...baseline(samples[0].text),id:'demo-1',created:now-12*60000,source:'Synthetic shopping screen',status:'new'},
  {...baseline(samples[3].text),id:'demo-2',created:now-48*60000,source:'Synthetic gaming message',status:'new'},
  {...baseline(samples[1].text),id:'demo-3',created:now-125*60000,source:'Synthetic group conversation',status:'new'},
  {...baseline(samples[4].text),id:'demo-4',created:now-190*60000,source:'Synthetic message',status:'new'},
  {...baseline(samples[5].text),id:'demo-5',created:now-240*60000,source:'Synthetic everyday chat',status:'new'}
].map(e => ({...e,engine:'rules',model:null}));
const events = () => state.mode === 'demo' ? state.demoEvents : state.family?.events || [];
const pendingEvents = () => events().filter(e => e.category !== 'clear' && e.reviewable!==false && e.status !== 'reviewed');
const active = () => state.mode === 'demo' ? !state.demoPaused && state.demoChildOk && state.demoParentOk : !!state.family?.active;
const policy = () => state.mode === 'demo' ? state.demoPolicy : state.family?.policy || {shareUncertain:true,visualAnalysis:false,cloudAnalysis:false};
const time = t => {const minutes=Math.max(0,Math.floor((Date.now()-t)/60000));return minutes < 1 ? 'Just now' : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.floor(minutes/60)} hr ago` : new Date(t).toLocaleDateString('en-IN',{day:'numeric',month:'short'});};
const checkTime = value => {
  if(typeof value!=='number'||!Number.isFinite(value)||value<=0)return 'Time unavailable';
  const date=new Date(value);if(!Number.isFinite(date.getTime()))return 'Time unavailable';
  return `<time datetime="${date.toISOString()}">${esc(new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'long'}).format(date))}</time>`;
};
const badge = (label,color='mint') => `<span class="pill ${color}">${esc(label)}</span>`;
let toastTimer, identityGeneration=0;
function toast(message) {$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4500);}
const native = () => typeof window.KavachNative !== 'undefined';
const nativeRequests = new Map();
window.kavachResponse = (id, data) => {const p=nativeRequests.get(id);if(p){clearTimeout(p.timer);nativeRequests.delete(id);data.error ? p.reject(Object.assign(new Error(data.error),{status:data._status})) : p.resolve(data);}};
window.kavachNativeUpdate = status => {state.nativeStatus=status;if(state.mode==='live') refresh();};
window.kavachAppLimitError = message => {state.error=message;render();};
window.kavachImage = value => {if(value.error){toast(value.error);return;}state.image={mimeType:value.mimeType,data:value.data};render();};
window.kavachBack = () => {if(!$('#modal').hidden){closeModal();return true;}if(state.entry!=='app'){if(['login','register','recover'].includes(state.entry)){entryPage('parent');return true;}if(state.entry==='parent'||state.entry==='roles'){entryPage(state.entry==='parent'?'roles':'welcome');return true;}return false;}if(!state.preview&&!setupComplete())return false;if(state.page!=='overview'){navigate(state.page==='lab'?'learn':'overview');return true;}return false;};

async function api(path,method='GET',data) {
  if (native()) {
    return new Promise((resolve,reject) => {const id=crypto.randomUUID();const timer=setTimeout(()=>{nativeRequests.delete(id);reject(new Error('The server did not respond. Check your connection.'));},40000);nativeRequests.set(id,{resolve,reject,timer});window.KavachNative.request(id,path,method,data ? JSON.stringify(data):'');});
  }
  const response = await fetch(path,{method,credentials:'same-origin',headers:{'Content-Type':'application/json',...(state.token ? {Authorization:`Bearer ${state.token}`} : {}),...(state.csrfToken && method!=='GET' ? {'X-CSRF-Token':state.csrfToken} : {})},body:data ? JSON.stringify(data):undefined,signal:AbortSignal.timeout(35000)});
  const value=await response.json();if(!response.ok){if(response.status===401&&state.account&&!(method==='POST'&&['/api/v1/sessions','/api/v1/recovery'].includes(path)))state.sessionExpired=true;throw Object.assign(new Error(value.error || 'Request failed.'),{status:response.status});}return value;
}
function persist() {
  if(state.token && !native()) localStorage.setItem('kavach.session',JSON.stringify({token:state.token,role:state.role}));else localStorage.removeItem('kavach.session');
  if(native()) window.KavachNative.configure(state.server,state.token,state.role);
}
async function refresh(redraw=true) {
  const generation=identityGeneration;
  try {
    if(state.account){const me=await api('/api/v1/me');if(generation!==identityGeneration)return;state.accountFamilyId=me.familyId;state.csrfToken=me.csrfToken;}
    const health=await api('/api/health');if(generation!==identityGeneration)return;state.health=health;
    if(state.mode==='live' && (state.token || state.accountFamilyId)){const family=await api('/api/state');if(generation!==identityGeneration)return;state.family=family;state.role=family.role;if(native()) window.KavachNative.syncPolicy(JSON.stringify(family));}
    else if(state.account)state.family=null;
    state.lastSynced=Date.now();state.syncError='';state.sessionExpired=false;
  } catch(e){if(generation!==identityGeneration)return;state.syncError=e.message;if(e.status===401)state.sessionExpired=true;}
  state.loading=false;
  if(redraw)render();
}
function useAccount(value) {
  identityGeneration++;
  state.account=value.account;state.accountFamilyId=value.familyId;state.csrfToken=value.csrfToken;
  state.token='';state.family=null;state.code='';state.mode='live';state.role='parent';state.result=null;
  state.error='';state.syncError='';state.sessionExpired=false;state.sessions=[];state.sessionsLoaded=false;persist();
}
function entryPage(view) {
  state.entry=view;state.error='';state.recoveryCode='';render();$('#page-title')?.focus();
}
function accountEntry() {
  const view=state.entry;
  const form=['login','register','recover'].includes(view);
  const title={roles:'Who’s using this device?',parent:'Your parent account',loading:'Opening your family space',welcome:'A calmer way to stay connected.',login:'Welcome back',register:'Create your parent account',recover:'Recover your account',recovery:'Keep your recovery code safe',unavailable:'We couldn’t open Kavach'}[view];
  const intro={roles:'Choose how you’ll use Kavach on this device.',parent:'Your account keeps your family connection and summaries together.',loading:'Checking your sign-in…',welcome:'Understand what needs attention. Make space for the conversations that matter.',login:'Sign in to your family space.',register:'Choose a username and a long password. No email or teen contact details needed.',recover:'Use your saved recovery code to set a new password. All existing sign-ins will end.',recovery:'Save this code somewhere private. You’ll need it if you forget your password. It is shown only once.',unavailable:'Check your connection and try again.'}[view];
  return `<main id="main" class="entry-layout" tabindex="-1"><div class="entry-story"><a class="brand" href="#" ${view==='recovery'?'':'data-entry="welcome"'}><img src="icon.svg" alt="">kavach.</a>${illustration('conversation')}<p>Small steps.<br>Better conversations.</p><span>Private messages stay off the parent dashboard.</span></div><section class="entry-panel"><div class="entry-content"><span class="eyebrow">Family online safety</span><h1 id="page-title" tabindex="-1">${title}</h1><p class="entry-intro">${intro}</p>${state.error?`<p class="inline-error" role="alert">${esc(state.error)}</p>`:''}
    ${view==='welcome'?`<p>Parents receive safety summaries and guidance. Teens keep control of participation. Private messages and images stay off the parent dashboard.</p><div class="entry-actions"><button class="button" data-setup="roles">Get started</button><button class="text-button" data-action="explore-demo">Explore an example family</button></div>`:''}
    ${view==='roles'?`<div class="entry-actions"><button class="button secondary" data-setup="parent">I'm a parent<span class="hint">Connect with your teen and review safety summaries.</span></button><button class="button secondary" data-setup="teen">I'm a child or teen<span class="hint">Choose what you share and set up your phone.</span></button><button class="text-button" data-setup="welcome">Back</button></div>`:''}
    ${view==='parent'?`<div class="entry-actions"><button class="button" data-entry="register">Create parent account</button><button class="button secondary" data-entry="login">Sign in</button><button class="text-button" data-setup="roles">Back</button></div>`:''}
    ${form?`<form id="account-form" data-kind="${view}"><div class="field"><label for="account-username">Username</label><input class="input" id="account-username" name="username" required minlength="3" maxlength="64" pattern="[a-zA-Z0-9][a-zA-Z0-9._-]{2,63}" autocomplete="username" autocapitalize="none" spellcheck="false" aria-describedby="username-help"><small id="username-help">3–64 letters, numbers, dots, hyphens or underscores. Start with a letter or number.</small></div>${view==='recover'?`<div class="field"><label for="account-recovery">Recovery code</label><input class="input" id="account-recovery" name="recoveryCode" required maxlength="128" autocomplete="off" autocapitalize="none" spellcheck="false"></div>`:''}<div class="field"><label for="account-password">${view==='recover'?'New password':'Password'}</label><input class="input" type="password" id="account-password" name="password" required minlength="15" maxlength="128" autocomplete="${view==='login'?'current-password':'new-password'}" aria-describedby="password-help"><small id="password-help">15–128 characters. A long phrase works well.</small></div><div class="inline-error" id="account-error" role="alert"></div><div class="entry-actions"><button class="button" type="submit">${view==='login'?'Sign in':view==='register'?'Create account':'Reset password'}</button><button class="text-button" type="button" data-entry="${view==='login'?'recover':'login'}">${view==='login'?'Forgot your password?':'Back to sign in'}</button><button class="text-button" type="button" data-entry="welcome">Back to welcome</button></div></form>`:''}
    ${view==='recovery'?`<code class="recovery-code" id="recovery-code">${esc(state.recoveryCode)}</code><p class="end-note">Recovery codes work once. Recovering your account gives you a replacement code.</p><button class="button mt" data-action="recovery-saved">I’ve saved my code</button>`:''}
    ${view==='unavailable'?'<button class="button" data-action="retry-entry">Try again</button>':''}
    </div></section></main>`;
}
function accountSettings() {
  if(!state.account)return native()?'':`<section class="card"><div class="card-head"><h2>Parent account</h2>${icon('lock')}</div><div class="card-body"><p>Save your family connection across browsers with a parent account.</p><button class="button" data-entry="register">Create parent account</button><button class="text-button" data-entry="login">Sign in</button></div></section>`;
  if(state.sessionExpired)return `<section class="card"><div class="card-head"><h2>Parent account</h2></div><div class="card-body"><p>Sign in again to access your family.</p><button class="button" data-entry="login">Sign in</button></div></section>`;
  return `<section class="card"><div class="card-head"><div><h2>Your account</h2><p>${esc(state.account.username)}</p></div>${icon('lock')}</div><div class="card-body"><p>Your account keeps your parent role across browsers. Keep your recovery code private.</p><button class="button secondary" data-action="load-sessions">${state.sessionsLoaded?'Refresh sign-ins':'Manage sign-ins'}</button>${state.sessionsLoaded?`<ul class="session-list">${state.sessions.map(s=>`<li><div><strong>${s.current?'This sign-in':'Another sign-in'}</strong><small>Started ${esc(new Date(s.created).toLocaleString('en-IN'))}</small><small>Expires ${esc(new Date(s.expires).toLocaleDateString('en-IN'))}</small></div>${s.current?badge('Current','mint'):`<button class="text-button danger-text" data-revoke-session="${esc(s.id)}">Sign out</button>`}</li>`).join('')}</ul>`:''}<div class="mini-divider"></div><button class="text-button" data-action="sign-out">Sign out of this browser</button></div></section>`;
}
function emptyFamily() {
  return `<section class="status-panel feature-panel"><div class="feature-message"><span class="status-symbol">${icon('heart')}</span><div class="status-copy"><span class="feature-label">Your family space</span><h2>Let’s connect your family</h2><p>Start together on the teen’s device, then enter their one-time code here.</p><button class="button feature-action" data-page="settings">Connect teen’s device</button></div></div>${illustration('pairing')}</section>${setupChecklist()}<section class="tip-card spaced"><h2>Get comfortable before you connect</h2><p>Read a guide together and talk about what you’ll share.</p><button class="text-button" data-page="learn">Explore family guides</button></section>`;
}
function syncLabel() {
  return state.lastSynced ? `Last updated ${time(state.lastSynced).toLowerCase()}.` : 'Not updated yet.';
}
function connectionNotice() {
  if(state.mode!=='live'||!state.syncError)return '';
  return `<section class="notice amber connection-notice" aria-label="Connection status"><span>${icon('wifi')}</span><div><strong>${state.sessionExpired?'Reconnect this device':"We couldn't update your information"}</strong><p>${state.sessionExpired?'This session is no longer valid. Connect again in Settings.':`${esc(state.syncError)} ${state.family?'Showing the last available information.':'Family information is unavailable.'}`}</p><p>${syncLabel()}</p><button class="text-button" ${state.sessionExpired?'data-page="settings"':'data-action="refresh"'}>${state.sessionExpired?'Connect devices':'Try again'}</button></div></section>`;
}
function shell(content) {
  const primary=state.page==='lab'?'learn':state.page;
  const label=navs.find(n=>n[0]===primary)?.[2] || 'Home';
  const count=pendingEvents().length;
  const links=navs.map(([id,i,name])=>`<button data-page="${id}" class="${primary===id?'active':''}" ${primary===id?'aria-current="page"':''} ${id==='activity'&&count?`aria-label="Activity, ${count} to review"`:''}>${icon(i)}<span>${name}</span>${id==='activity'&&count?`<span class="nav-count" aria-hidden="true">${count}</span>`:''}</button>`).join('');
  const role=state.role==='child'?(youngFamily()?'Child':'Teen'):'Parent';
  return `<div class="shell">
    <aside class="sidebar"><a class="brand" href="#overview" data-page="overview"><img src="icon.svg" alt="">kavach.</a><p class="brand-note">Family online safety</p>
      <nav class="nav" aria-label="Main navigation">${links}</nav>
      <div class="sidebar-bottom"><div class="privacy-note">${icon('lock')}<p>Safety summaries, with your family's privacy in mind.</p></div><div class="profile"><div class="avatar ${state.role==='child'?'teen':''}" aria-hidden="true">${role[0]}</div><div><strong>${role} space</strong><small>${state.mode==='demo'?'Example family':state.sessionExpired?'Reconnect needed':state.account?esc(state.account.username):'Paired session'}</small></div></div></div>
    </aside>
    <div class="workspace"><header class="topbar"><a class="brand mobile-brand" href="#overview" data-page="overview"><img src="icon.svg" alt="">kavach.</a><span class="section-name">${label}</span><div class="top-actions ${state.mode==='demo'?'demo-actions':''}">${state.mode==='demo'?badge('Example family','outline'):''}${state.mode==='demo'?`<div class="role-switch" role="group" aria-label="Preview perspective"><span>Preview as</span>${[['parent','Parent'],['child','Teen']].map(([id,name])=>`<button data-role="${id}" class="${state.role===id?'selected':''}" aria-pressed="${state.role===id}">${name}</button>`).join('')}</div>`:''}</div></header>
    <main class="content" id="main" tabindex="-1">${state.page==='lab'?'<button class="text-button back-link" data-page="learn">Back to Guides</button>':''}${heading()}${state.mode==='demo'&&state.page!=='overview'?`<div class="demo-strip"><span><strong>Example family.</strong> Example activity only. No device is being monitored.</span><button class="text-button" data-page="settings">Set up your family</button></div>`:''}${state.page==='overview'?'':connectionNotice()}${state.error&&state.page!=='lab'?`<div class="inline-error action-error" role="alert">${esc(state.error)}</div>`:''}${content}<footer class="page-footer"><span>Kavach</span><span>Family online safety · India</span></footer></main></div>
    <nav class="mobile-nav" aria-label="Mobile navigation">${links}</nav></div>`;
}
function heading() {
  const titles={overview:[state.role==='parent'?'Your family at a glance':'Your safety at a glance','See what needs attention and choose your next step.'],activity:['Safety activity','Read shared summaries and find a helpful next step.'],lab:['Try a safety check','Use a made-up example to see how a summary works.'],agreement:['Family agreement','Choose what is shared and review your approvals together.'],learn:['Guides for your family','Practical advice for conversations that matter.'],settings:['Settings','Connect devices and manage your family’s data.']};
  const [title,sub]=titles[state.page];
  return `<div class="page-heading"><h1 id="page-title" tabindex="-1">${title}</h1><p>${sub}</p></div>`;
}
const parentLabels = {dark_pattern:'Pressure to buy or subscribe',cyberbullying:'Possible hurtful messages',grooming:'Personal boundary concern',privacy:'Personal information request',uncertain:'Needs a closer look',clear:'No listed concern found'};
const eventLabel = e => state.role === 'parent' ? parentLabels[e.category] || e.label : e.label;
function eventRow(e) {
  const reviewed=e.status==='reviewed';
  const status=e.reviewable===false?'For information':reviewed?'Reviewed':e.category==='clear'?'Limited check':'To review';
  return `<button class="activity-item ${reviewed?'is-reviewed':''}" data-event="${esc(e.id)}" aria-label="${esc(eventLabel(e))}. ${status}${e.uncertain?', needs context':''}. Open summary"><span class="event-icon">${icon(categoryIcon(e.category))}</span><span class="event-text"><span class="event-title"><strong>${esc(eventLabel(e))}</strong><span class="badge-row">${badge(status,reviewed?'mint':e.category==='clear'?'slate':'amber')}${e.uncertain?badge('Needs context','slate'):''}</span></span><span class="event-summary">${esc(e.summary)}</span><span class="event-meta">${icon('clock')}<span>Checked ${checkTime(e.created)}</span><span aria-hidden="true">·</span><span>${state.mode==='demo'?'Example summary':'Shared safety summary'}</span></span></span><span class="event-chevron">${icon('chevron')}</span></button>`;
}
function setupChecklist() {
  if(!state.preview&&setupComplete())return '';
  const demo=state.mode==='demo', f=state.family;
  const paired=!demo&&f?.parentPaired, approved=!demo&&f?.childApproved&&f?.parentApproved;
  const steps=[
    {done:paired,title:'Connect parent and teen',text:'Use the one-time code from the teen’s device.',page:'settings'},
    {done:approved,title:'Agree on what is shared',text:'Review the family agreement on both devices.',page:'agreement'},
    {done:false,title:'Check the teen’s Android setup',text:native()&&state.role==='child'&&state.nativeStatus?.enabled?'Service is enabled here. Confirm notifications and test a sample.':'Confirm screen access and notifications on the teen’s phone.',page:'settings'}
  ];
  return `<section class="card setup-card"><div class="card-head setup-intro"><div><h2>${demo?'Get started in three steps':'Your setup checklist'}</h2><p>Set up together, using both devices.</p><div class="setup-progress">${badge(`${steps.filter(s=>s.done).length} of 3 confirmed`,'outline')}</div></div>${illustration('pairing')}</div><ol class="setup-list">${steps.map((s,i)=>`<li><button data-page="${s.page}"><span class="setup-number ${s.done?'done':''}">${s.done?icon('check'):i+1}</span><span><strong>${s.title}</strong><small>${s.text}</small></span>${icon('chevron')}</button></li>`).join('')}</ol></section>`;
}
function overview() {
  if(state.account&&!state.accountFamilyId&&!state.syncError)return emptyFamily();
  const list=events(), pending=pendingEvents(), demo=state.mode==='demo', f=state.family;
  const ready=demo||!!f;
  let status,description,button,target,symbol='info';
  if(demo){status="You're viewing an example family";description='Example activity only. No device is being monitored.';button='Set up your family';target='settings';}
  else if(state.syncError){status=state.sessionExpired?'Reconnect this device':"We couldn't update your information";description=`${state.sessionExpired?'Your session is no longer valid. Connect again in Settings.':f?'Showing the last available information. Check your connection and try again.':'Family information is unavailable. Check your connection and try again.'} ${syncLabel()}`;button=state.sessionExpired?'Connect devices':'Try again';target=state.sessionExpired?'settings':null;symbol='wifi';}
  else if(!f){status=state.loading?'Loading family information':'Connect your family';description=state.loading?'Checking your connection and current agreement.':'Start on the teen’s phone, then connect the parent’s device using the code.';button='Connect devices';target='settings';symbol='link';}
  else if(!f.parentPaired){status='Connect your family';description='Enter the code from the teen’s device on the parent’s device.';button='Connect devices';target='settings';symbol='link';}
  else if(f.paused){status='Safety checks are paused';description='Either of you can resume checks. Both approvals must still be current.';button='View agreement';target='agreement';symbol='pause';}
  else if(!active()){status='Review your family agreement';description='Both of you need to approve the current sharing settings before checks can run.';button='Review agreement';target='agreement';symbol='heart';}
  else{status='Your agreement is approved';description='You receive safety summaries. Check monitoring permissions on the teen’s Android phone.';button=pending.length?'Review summaries':'View agreement';target=pending.length?'activity':'agreement';symbol='check';}
  return `<section class="status-panel feature-panel" aria-label="Family status" ${state.loading&&!ready?'aria-busy="true"':''}><div class="feature-message"><span class="status-symbol">${icon(symbol)}</span><div class="status-copy"><span class="feature-label">${demo?'Example family':state.syncError?'Connection status':'Family status'}</span><h2>${status}</h2><p>${description}</p></div></div><div class="feature-review"><div class="feature-number-line"><span class="feature-count" data-feature-count>${ready?pending.length:'—'}</span><span class="feature-count-label">${demo?'example summaries':'summaries'}<br>to review</span></div><p class="feature-review-note">${!ready?'Waiting for family information':state.syncError?'From your last available update':list.length>=100?'In the latest 100 summaries':'In the checks shown'}</p>${button?`<button class="button feature-action" ${target?`data-page="${target}"`:'data-action="refresh"'}>${button}</button>`:''}</div></section>
    <div class="dashboard-grid"><div class="side-stack"><section class="card review-card" aria-labelledby="review-heading"><div class="card-head"><div><h2 id="review-heading" tabindex="-1">To review${ready?`<span class="heading-count" data-pending-count="${pending.length}">${pending.length}</span>`:''}</h2><p>Possible concerns to read and talk through.</p></div><button class="text-button" data-page="activity">View all activity</button></div>${!ready?empty(state.loading?'Loading summaries':'Summaries unavailable','Your summaries will appear when family information is available.'):pending.length?pending.slice(0,3).map(eventRow).join(''):empty(list.length?'No summaries to review':'No summaries yet',list.length?'No unreviewed concerns in the checks shown. A check can miss a concern.':'Complete setup together. Summaries from supported checks will appear here.')}<div class="card-footer"><span class="locked-note">${icon('lock')}Private messages and images stay off this dashboard.</span></div></section>${setupChecklist()}</div>
    <div class="side-stack"><section class="card family-card"><div class="card-head"><h2>Your family</h2>${icon('heart')}</div><div class="wellbeing"><div class="family-person"><div class="avatar teen" aria-hidden="true">T</div><div><strong>${demo?'Example teen':'Teen’s device'}</strong><small>${ready?`Ages ${esc(f?.age||state.age)}`:'Age group unavailable'}</small></div></div><div class="signal-row"><span>Connection</span><strong>${demo?'Example only':!f?'Unknown':f.parentPaired?'Parent paired':'Waiting for parent'}</strong></div><div class="signal-row"><span>Agreement</span><strong>${demo?'Example only':!f?'Unknown':f.childApproved&&f.parentApproved?'Both approved':'Needs approval'}</strong></div><div class="signal-row"><span>Checks</span><strong>${demo?'Demo only':!f?'Unknown':f.paused?'Paused':active()?'Permission granted':'Waiting for approval'}</strong></div><div class="signal-row"><span>Android service</span><strong>${demo?'Not connected':native()&&state.role==='child'?state.nativeStatus?.enabled?'Enabled on this phone':'Not enabled here':'Check teen’s phone'}</strong></div><div class="privacy-summary">${icon('lock')}<p>Parents see generic summaries and advice. Android permissions are checked on the teen's phone.</p></div><button class="text-button mt" data-page="agreement">View family agreement</button></div></section><section class="tip-card conversation-card"><div class="conversation-intro"><div class="tip-heading">A conversation starter</div>${illustration('conversation')}</div><h3>“Did anything online make you uncomfortable today?”</h3><p>Listen first. Decide on the next step together.</p><button class="text-button" data-page="learn">Read parent guides</button></section><p class="sync-note">${icon('clock')}<span>${demo?'Example activity · no live monitoring':`${syncLabel()} Updates every 15 seconds while open.`}</span></p></div></div>`;
}
function empty(title,desc) {return `<div class="result-empty"><div class="empty-art">${icon('leaf')}</div><h3>${esc(title)}</h3><p>${esc(desc)}</p></div>`;}
function activity() {
  if(state.account&&!state.accountFamilyId&&!state.syncError)return `<section class="card">${empty('No family connected yet','Connect the teen’s device to start sharing safety summaries.')}<div class="card-body"><button class="button" data-page="settings">Connect your family</button></div></section>`;
  const list=events(), ready=state.mode==='demo'||!!state.family;
  const filtered=list.filter(e=>(state.filter==='all'||(state.filter==='pending'?e.category!=='clear'&&e.reviewable!==false&&e.status!=='reviewed':e.status==='reviewed'))&&(state.category==='all'||(state.category==='uncertain'?e.uncertain:e.category===state.category)));
  const categories=[['all','All categories'],['doomscrolling','Long scrolling session'],['dark_pattern','Buying pressure'],['cyberbullying','Hurtful messages'],['grooming','Boundaries'],['privacy','Personal information'],['uncertain','Needs context'],['clear','No listed concern']];
  return `<div class="filter-controls"><div class="filter-bar" role="group" aria-label="Review status">${[['pending',`To review${ready?` (${pendingEvents().length})`:''}`],['reviewed','Reviewed'],['all','All activity']].map(([id,name])=>`<button class="filter-chip ${state.filter===id?'active':''}" data-filter="${id}" aria-pressed="${state.filter===id}">${name}</button>`).join('')}</div><div class="field category-field"><label for="category-filter">Concern category</label><div class="select-wrap"><select id="category-filter">${categories.map(([id,name])=>`<option value="${id}" ${state.category===id?'selected':''}>${name}</option>`).join('')}</select>${icon('chevron')}</div></div></div>
    <p class="activity-counts" id="activity-counts">${ready?`${filtered.length} shown · ${list.filter(e=>e.status==='reviewed').length} reviewed · ${list.length>=100?'Latest 100 summaries · retained for 7 days':state.mode==='demo'?'Example activity':`${list.length} available summaries · retained for 7 days`}`:'Family information unavailable'}</p><h2 class="sr-only" id="activity-heading" tabindex="-1">Safety summaries</h2><section class="card activity-full" aria-labelledby="activity-heading" aria-describedby="activity-counts">${!ready?empty(state.loading?'Loading summaries':'Summaries unavailable','Try refreshing your family information.'):filtered.length?filtered.map(eventRow).join(''):empty(state.filter==='pending'&&state.category==='all'?'No summaries to review':'No matching summaries',state.filter==='pending'&&state.category==='all'?'No unreviewed concerns in the checks shown.':'Try another review status or concern category.')}${ready&&!filtered.length?'<div class="card-body"><button class="text-button" data-action="clear-filters">Clear filters</button></div>':''}</section><div class="notice mt">${icon('info')}<span>A summary is a reason to check in. It does not prove harm occurred. Some checks need more context, and some concerns may be missed.</span></div>`;
}
function resultCard(e,isModal=false) {
  if(!e)return empty('See how a summary works','Choose an example, then select “Check this example” for a result and suggested next steps.');
  const reviewed=e.status==='reviewed';
  return `<div class="${isModal?'':'card-body'}"><div class="result-head"><div class="event-icon">${icon(categoryIcon(e.category))}</div><div>${badge(e.category==='clear'?'Limited check':e.uncertain?'Needs context':'Possible concern',e.uncertain?'slate':'amber')}<h3>${esc(isModal?eventLabel(e):e.label)}</h3></div></div>${e.reviewable===false?'<p class="notice">For information. This check had too little context to identify a supported concern. It stays in All activity without adding a review task.</p>':''}<div class="result-label">Checked at</div><p class="check-timestamp">${checkTime(e.created)}</p><div class="result-label">What this means</div><p class="result-description">${esc(e.summary)}</p><div class="result-label">${state.role==='parent'?'What you can do':'Your next step'}</div><div class="guidance">${esc(state.role==='parent'?e.parentAdvice:e.advice)}</div>${isModal&&state.role==='parent'&&e.category!=='clear'&&e.reviewable!==false?`<div class="review-section"><div class="inline-error" id="review-error" role="alert"></div><p>${reviewed?'You’ve marked this summary as reviewed. You can return it to your review list at any time.':'Mark this as reviewed after you’ve read it. This only updates your list; it doesn’t mean the concern is resolved.'}</p><button class="button ${reviewed?'secondary':''} review-action" data-review="${esc(e.id)}" data-reviewed="${!reviewed}">${icon(reviewed?'activity':'check')}${reviewed?'Move back to review':'Mark as reviewed'}</button></div>`:''}<div class="parent-preview"><div class="result-label">${icon('lock')} Your family’s privacy</div><p>Parents see this summary and guidance. Private messages, usernames, app names, browsing history and images aren’t included.</p></div><details class="check-details"><summary>About this check</summary><div class="result-meta">${badge(e.confidence+' signal strength','outline')}</div><p class="end-note">The check time records when the summary was created. Offline uploads may arrive after the screen activity. Signal strength is an estimate, not a measured chance that harm occurred. A check can be wrong or miss a concern.</p></details></div>`;
}
function lab() {
  if(state.mode==='live'&&state.role==='parent')return `<section class="card"><div class="card-head"><h2>Checks run from the teen's session</h2></div><div class="card-body"><p>Parents receive a generic summary. To try a made-up example together, open Guides on the teen's paired device.</p><button class="button" data-page="activity">Review summaries</button></div></section>`;
  return `<div class="two-col"><section class="card"><div class="card-head"><div><h2>A safe place to test</h2><p>Choose a made-up example. Avoid sharing real private conversations.</p></div></div><div class="card-body"><div class="scenario-chips">${samples.map(s=>`<button class="scenario-chip ${state.selectedSample===s.id?'selected':''}" data-sample="${s.id}" aria-pressed="${state.selectedSample===s.id}">${s.name}</button>`).join('')}</div><form id="analysis-form"><div class="field"><label for="sample-text">Screen text or an example message</label><textarea id="sample-text" aria-describedby="sample-help${state.error?' analysis-error':''}" maxlength="12000" placeholder="Paste an example in English, Hindi or Hinglish…">${esc(state.labText)}</textarea><small id="sample-help">The parent will receive only a generic safety summary.</small></div><div class="upload-zone"><label for="image-input">${icon('scan')} Optional screen image</label><input type="file" id="image-input" accept="image/png,image/jpeg,image/webp"><p class="end-note">Connect your family and both approve cloud and image sharing to check images. JPEG, PNG or WebP, up to 1.5 MB. Synthetic examples only.</p>${state.image?`<img class="image-preview" src="data:${state.image.mimeType};base64,${state.image.data}" alt="Selected sample for analysis"><button type="button" class="text-button mt" data-action="remove-image">Remove image</button>`:''}</div><div class="form-actions"><button class="button" type="submit" ${state.busy?'disabled':''}>${state.busy?'':icon('scan')}${state.busy?'Checking example…':'Check this example'}</button><span class="hint">${state.mode==='demo'?'Runs locally · no content leaves your browser':'Both people must approve checks'}</span></div>${state.error?`<div class="inline-error" role="alert">${esc(state.error)}</div>`:''}</form></div></section><section class="card" id="analysis-result" aria-live="polite"><div class="card-head"><h2>What we noticed</h2>${icon('eye')}</div>${resultCard(state.result)}</section></div><div class="notice mt">${icon('info')}<span>Checks can miss concerns or misunderstand context. Use the guidance to start a conversation, and seek help if someone feels unsafe.</span></div>`;
}
function toggle(name,label,description,on,disabled=false) {return `<div class="setting-row"><div class="setting-copy"><strong>${label}</strong><p>${description}</p></div><button class="toggle ${on?'on':''}" role="switch" aria-checked="${on}" aria-label="${label}" data-toggle="${name}" ${disabled?'disabled':''}></button></div>`;}
function agreement() {
  if(state.account&&!state.accountFamilyId&&!state.syncError)return `<section class="card">${empty('Connect your family first','Then review sharing choices and approve independently on each device.')}<div class="card-body"><button class="button" data-page="settings">Connect your family</button></div></section>`;
  if(state.mode==='live'&&!state.family)return `<section class="card"><div class="card-head"><h2>${state.loading?'Loading agreement':'Agreement unavailable'}</h2></div><div class="card-body"><p>Sharing settings and approvals will appear when family information is available.</p></div></section>`;
  const f=state.family;const p=policy();const childOk=state.mode==='demo'?state.demoChildOk:f?.childApproved;const parentOk=state.mode==='demo'?state.demoParentOk:f?.parentApproved;
  return `<div class="notice agreement-banner">${icon('heart')}<div><strong>Review and approve together</strong><p>Changing a sharing setting requires approval from both of you again. Either of you can pause checks.</p></div></div><div class="two-col"><section class="card"><div class="card-head"><h2>Your sharing settings</h2>${badge(state.mode==='demo'?'Example agreement':`Revision ${f?.revision || '—'}`,'outline')}</div><div class="card-body"><p class="age-label">Age group</p><div class="age-selector">${[['6–9','Parent-led setup and app limits'],['10–12','Parent-set app limits'],['13–15','More guided support'],['16–17','More teen-led discussion']].map(([age,desc])=>`<button class="age-option ${(f?.age||state.age)===age?'active':''}" aria-pressed="${(f?.age||state.age)===age}" data-age="${age}" ${state.mode==='live'&&state.role!=='parent'?'disabled':''}><strong>${age} years</strong><small>${desc}</small></button>`).join('')}</div><div class="notice">${icon('leaf')}<span>${youngFamily()?'For ages 6–12: a parent leads setup and sets app rules. Explain the choices to your child.':(f?.age||state.age)==='16–17'?'For older teens: let the teen lead reviews and choose how to discuss concerns.':'For younger teens: review settings together and practise asking for help.'} All age groups share the same minimal alert data; age never unlocks private transcripts.</span></div>${toggle('shareUncertain','Share uncertain findings','Low confidence checks reach the parent, clearly labelled as needing context.',true,true)}${toggle('scrollAnalysis','Scrolling break reminders','Suggest a break after 10 minutes of sustained scrolling on the teen’s phone. Parents receive a generic summary, without app names or content.',!!policy().scrollAnalysis,state.mode==='live'&&!state.family)}${toggle('cloudAnalysis','Allow cloud text processing','Captured text may include private messages. It is sent to the configured AI provider, not to the parent.',p.cloudAnalysis,state.mode==='live'&&!f)}${toggle('visualAnalysis','Allow screen image analysis','Screen images are sent to the AI provider when both of you agree. They may contain private information and are never shown to parents.',p.visualAnalysis,state.mode==='live'&&!f)}${toggle('transcripts','Share private conversations','Full messages and screen images are never available to the parent dashboard.',false,true)}<p class="end-note">All supported concerns are shared, including checks that need more context.</p></div></section><div class="side-stack agreement-stack"><section class="card"><div class="card-head"><h2>Approval from both of you</h2>${icon('check')}</div><div class="card-body"><div class="approval"><div class="avatar teen">T</div><div><strong>Teen approval</strong><small>Agrees to this revision</small></div>${badge(childOk?'Agreed':'Pending',childOk?'mint':'amber')}</div><div class="approval"><div class="avatar">P</div><div><strong>Parent approval</strong><small>Agrees to this revision</small></div>${badge(parentOk?'Agreed':'Pending',parentOk?'mint':'amber')}</div><div class="form-actions mt"><button class="button" data-action="approve" ${state.mode==='live'&&!f?'disabled':''}>${icon('check')}Agree as ${state.role==='child'?'teen':'parent'}</button><button class="button secondary" data-action="revoke" ${state.mode==='live'&&!f?'disabled':''}>Withdraw approval</button></div><p class="end-note">${state.mode==='demo'?'Use Preview as to try each person’s approval.':'Each person approves from their own paired session.'}</p></div></section><section class="card"><div class="card-head"><h2>Participation</h2></div><div class="card-body"><p>${(state.mode==='demo'?state.demoPaused:f?.paused)?'Safety checks are paused.':'Either person can pause checks or withdraw approval.'}</p><button class="button secondary" data-action="pause" ${state.mode==='live'&&!f?'disabled':''}>${(state.mode==='demo'?state.demoPaused:f?.paused)?'Resume checks':'Pause checks'}</button><p class="end-note">Resuming still requires both current approvals.</p></div></section><section class="card"><div class="card-head"><h2>Your privacy</h2>${icon('lock')}</div><div class="card-body"><ul class="agreement-terms"><li>Protection is visible. There is no hidden monitoring mode.</li><li>Parents receive categories and generic guidance, not private content.</li><li>Neither age group shares transcripts. Review habits change with age.</li><li>Cloud providers receive submitted content when enabled; their terms still apply.</li><li>Either person can pause. Revoking consent clears the device’s pending queue on its next sync.</li><li>Shared alerts expire after seven days.</li></ul></div></section></div></div>`;
}
function learn() {
  return `<div class="learn-grid">${lessons.map(l=>`<article class="card lesson lesson-${l.id}"><div class="lesson-art">${illustration(l.id)}</div><div class="lesson-body"><small>${l.tag}</small><h2>${l.title}</h2><p>${l.description}</p><button class="button secondary" data-lesson="${l.id}">${state.completed.includes(l.id)?'Review lesson':'Read guide'}</button></div></article>`).join('')}</div><section class="tip-card guide-example"><div><h2>See how a safety summary works</h2><p>Try a made-up example in English, Hindi or Hinglish. Private source content stays off the parent dashboard.</p></div><button class="button" data-page="lab">Try a safety check</button></section><section class="tip-card conversation-card spaced"><div class="conversation-intro"><div class="tip-heading">For parents</div>${illustration('conversation')}</div><h3>Start with “How did that feel?”</h3><p>Listen before investigating. A summary can help start a conversation with your teen.</p></section>`;
}
function connectionForms() {
  const parent=`<div class="connection-step"><span class="step-number">${icon('link')}</span><div><strong>On the parent’s device</strong><p>Enter the code shown on the teen’s device to connect your family.</p></div></div><form id="pair-form"><div class="field"><label for="pair-code">8-digit pairing code</label><input id="pair-code" class="input" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" required placeholder="Enter 8 digits" autocomplete="off" aria-describedby="pair-help${state.pairError?' pair-error':''}" ${state.pairError?'aria-invalid="true"':''}><small id="pair-help">Each code can be used once and expires after 10 minutes.</small>${state.pairError?`<div id="pair-error" class="inline-error" role="alert">${esc(state.pairError)}</div>`:''}</div><button class="button" type="submit">${icon('link')}Connect as parent</button></form>`;
  const teen=`<div class="connection-step"><span class="step-number">${icon('phone')}</span><div><strong>On the child’s device</strong><p>Create a family space first. You’ll get a code to enter on the parent’s device.</p></div></div><div class="field"><label for="create-age">Child’s age group</label><div class="select-wrap"><select id="create-age"><option value="6–9">6–9 years · parent-led</option><option value="10–12">10–12 years · parent-led</option><option value="13–15" selected>13–15 years</option><option value="16–17">16–17 years</option></select>${icon('chevron')}</div></div><button class="button" data-action="create-family">${icon('shield')}Create connection code</button>`;
  if(!state.preview&&state.role==='child')return teen;
  if(native()&&!state.token&&!state.account)return teen;
  if(state.account)return state.sessionExpired?'<p>Sign in again to connect your family.</p><button class="button" data-entry="login">Sign in</button>':parent;
  return state.role==='parent'?parent+'<div class="mini-divider"></div>'+teen:teen+'<div class="mini-divider"></div>'+parent;
}
const youngFamily = () => ['6–9','10–12'].includes(state.family?.age||state.age);
function appLimitsPanel(){
 if(!youngFamily()||state.mode!=='live'||!state.family?.parentPaired)return '';
 const apps=state.family.managedApps||[];
 return `<section class="card"><div class="card-head"><h2>Parent-managed app limits</h2>${icon('shield')}</div><div class="card-body"><p>For ages 6–12, parents choose which apps are allowed. Opening a disallowed app returns this phone to Home while Kavach notifications, screen access and app limits are enabled.</p><p class="end-note">These limits do not suspend or uninstall apps. Turning off screen access bypasses them. Phone, settings, the launcher and essential system apps are excluded. Screen-content sharing still needs separate approvals.</p>${native()&&state.role==='child'?`<p>Share eligible installed app names with your parent and enable app limits on this phone. Screen content and app usage history are not included.</p><button class="button" data-action="share-apps">${state.nativeStatus?.appLimits?'Refresh shared app list':'Share apps and enable limits'}</button>`:''}${!apps.length?'<p>No apps shared yet. On the child’s phone, open Settings and choose Share apps and enable limits.</p>':`<p class="end-note">App list last shared by the child’s phone; installed apps may have changed. New rules apply when that phone next connects.</p><ul class="session-list">${apps.map(a=>`<li><div><strong>${esc(a.label)}</strong><small>${a.blocked?'Disallowed':'Allowed'}</small></div>${state.role==='parent'?`<button class="button secondary" data-app-rule="${esc(a.package)}" data-blocked="${!a.blocked}">${a.blocked?'Allow':'Disallow'}</button>`:''}</li>`).join('')}</ul>`}</div></section>`;
}
function settings() {
  const n=native()&&state.role==='child'?state.nativeStatus:null;
  const demo=state.mode==='demo',f=state.family;
  return `<div class="settings-grid">${accountSettings()}${appLimitsPanel()}<section class="card"><div class="card-head"><div><h2>Connect devices</h2><p>Use a one-time code to pair separate teen and parent sessions.</p></div>${icon('link')}</div><div class="card-body">${demo||state.sessionExpired||(!state.token&&!state.account)|| (state.account&&!state.accountFamilyId)?connectionForms():!f?'<p>Family information is unavailable. Use Try again to reconnect.</p>':`<div class="notice">${icon('check')}<span>Connected as <strong>${state.role==='child'?'teen':'parent'}</strong>. Your role is tied to this device’s session.</span></div>${state.code?`<p class="end-note">Enter this code on the parent's device. It can be used once and expires 10 minutes after creation.</p><div class="code-display" aria-label="Pairing code">${esc(state.code)}</div>`:''}<div class="kv"><span>Parent connection</span><strong>${f.parentPaired?'Paired':'Waiting for pairing'}</strong></div><div class="kv"><span>Age group</span><strong>${esc(f.age)}</strong></div><div class="kv"><span>Agreement</span><strong>${f.childApproved&&f.parentApproved?'Both approved':'Needs approval'}</strong></div><div class="form-actions mt"><button class="button" data-page="agreement">Review agreement</button>${state.account?'':'<button class="text-button" data-action="disconnect">Disconnect this device</button>'}</div>`}${native()&&!state.managedService?`<details id="development-details"><summary>Service connection</summary><div class="field"><label for="server-url">Service address</label><input class="input" id="server-url" type="url" value="${esc(state.server)}" aria-describedby="server-help" placeholder="http://10.0.2.2:8787"><small id="server-help">Use the service address supplied for your family’s setup.</small></div><button class="button secondary" data-action="save-server">Save server address</button><div class="kv"><span>Service status</span><strong>${state.health?'Available':'Unavailable'}</strong></div></details>`:''}</div></section>
    <section class="card" id="android-setup"><div class="card-head"><div><h2>Android setup</h2><p>Check permissions on the teen's phone.</p></div>${icon('phone')}</div><div class="card-body"><div class="kv"><span>This device</span><strong>${native()?'Android app':'Browser app'}</strong></div><div class="kv"><span>Teen's service</span><strong>${n?n.enabled?'Enabled on this phone':'Not enabled on this phone':'Check teen’s phone'}</strong></div><div class="kv"><span>Pending encrypted checks</span><strong>${n?n.queued??'Unknown':'Unknown on this device'}</strong></div>${n?`<p class="end-note">${esc(n.message||'No device status available')}</p>`:''}<p class="end-note">The browser does not monitor other apps or verify permissions on a remote phone. Android reads supported visible text; protected screens and some app content are unavailable.</p>${native()&&state.role==='child'?`<div class="form-actions mt"><button class="button secondary" data-action="accessibility">Open permission settings</button><button class="text-button" data-action="native-status">Refresh device status</button></div>`:''}<p class="end-note">Screen images additionally require shared image and cloud permissions.</p></div></section>
    <section class="card"><div class="card-head"><h2>Your data</h2>${icon('lock')}</div><div class="card-body"><p>Parents receive generic safety summaries. Private messages and images are not included.</p><div class="kv"><span>Shared summary retention</span><strong>7 days</strong></div><div class="kv"><span>Device offline queue</span><strong>Encrypted · up to 24 hours</strong></div><div class="kv"><span>Raw content stored on server</span><strong>No</strong></div><p class="end-note">Cloud providers receive submitted content when enabled. Their retention terms apply; local deletion cannot delete information already handled by a provider.</p><div class="form-actions mt"><button class="button secondary" data-action="export">Export summaries</button><button class="text-button danger-text" data-action="delete-events">Delete summaries</button></div>${!demo?'<div class="mini-divider"></div><button class="text-button danger-text" data-action="delete-family">Delete family and revoke sessions</button>':''}</div></section>
    <section class="card"><div class="card-head"><h2>About Kavach</h2>${badge('v0.1','outline')}</div><div class="card-body"><p>Online safety support for Indian families with children aged 6–17.</p><p class="end-note">Review safety summaries, learn together and choose what you share. Checks can make mistakes. For urgent help, contact someone you trust or local emergency services.</p><button class="text-button mt" data-page="learn">Explore guides</button></div></section></div>`;
}
let navObserver;
function focusKey(el) {
  if(!el||!$('#app').contains(el))return null;
  if(el.id)return '#'+CSS.escape(el.id);
  for(const attr of ['data-event','data-filter','data-role','data-sample','data-toggle','data-age','data-action','data-page','data-lesson']){
    if(el.hasAttribute(attr))return `[${attr}="${CSS.escape(el.getAttribute(attr))}"]`;
  }
  return null;
}
function setupKey(){return 'kavach.setup.done.'+(state.family?.id||'');}
function setupComplete(){return !!state.family&&localStorage.getItem(setupKey())==='yes';}
function setupFrame(title,body,step){return `<main id="main" class="entry-layout onboarding" tabindex="-1"><div class="entry-story"><a class="brand" href="#"><img src="icon.svg" alt="">kavach.</a>${illustration('pairing')}<p>Your family.<br>Your choices.</p></div><section class="entry-panel"><div class="entry-content"><p class="eyebrow">${step}</p><h1 id="page-title" tabindex="-1">${title}</h1>${state.error?`<p class="inline-error" role="alert">${esc(state.error)}</p>`:''}${state.syncError?`<div class="notice amber"><p>${esc(state.syncError)}</p><button class="button secondary" data-action="refresh">Try again</button></div>`:''}${body}</div></section></main>`;}
function setupScreen(){
 const f=state.family,button=(label,action)=>`<button class="button" data-setup="${action}">${label}</button>`;
 if(state.sessionExpired)return setupFrame('Reconnect your device',`<p>Your previous session is no longer available.</p>${state.account?'<button class="button" data-entry="login">Sign in again</button>':'<button class="button secondary" data-action="disconnect">Disconnect this device</button>'}`,'Connection');
 if(!f){
  if(state.account)return setupFrame('Connect your teen’s device',`<p>Ask your teen to open Kavach on their Android phone and create a connection code. Enter it here when they’re ready.</p>${connectionForms()}`,'Step 3 · Connect');
  return setupFrame('Your space, your choices',`<p>Kavach checks supported visible screen content. Your parent receives summaries and guidance, never your private messages or images. You can pause checks or withdraw your approval.</p><p>Cloud processing is optional and requires both approvals.</p>${!native()?'<div class="notice"><p>For phone checks, open Kavach on your Android phone. This browser can connect your family and try examples, but cannot monitor apps.</p></div>':''}${connectionForms()}<button class="text-button" data-setup="roles">Back to role selection</button>`,'Step 3 · Your choices');
 }
 if(!f.parentPaired){let pair;try{pair=JSON.parse(sessionStorage.getItem('kavach.pair'));}catch{}const valid=pair?.expires>Date.now();return setupFrame('Connect with your parent',`<p>On your parent’s device, open Kavach, choose Parent and sign in. Enter this code to connect.</p>${valid?`<div class="code-display">${esc(pair.code)}</div><p>This code expires at ${esc(new Date(pair.expires).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}))} and works once.</p>`:'<p>Your connection code is unavailable or expired. Disconnect this unused session to start again. Existing paired families are not replaced.</p><button class="button secondary" data-action="disconnect">Disconnect this device</button>'}<p role="status">Waiting for your parent to connect…</p><button class="button secondary" data-action="refresh">Check connection</button>`,'Step 4 · Connect');}
 if(!f.childApproved||!f.parentApproved)return setupFrame('Agree on what you share',`<p>Each of you approves separately. Changing a choice requires both approvals again.</p>${toggle('scrollAnalysis','Scrolling break reminders','Suggest a break after 10 minutes of sustained scrolling on the teen’s phone. Parents receive a generic summary, without app names or content.',!!policy().scrollAnalysis,state.mode==='live'&&!state.family)}${toggle('cloudAnalysis','Allow cloud text processing','Submitted text is sent to the AI provider. Parents receive summaries only.',f.policy.cloudAnalysis,false)}${toggle('visualAnalysis','Allow screen image processing','Screen images may include private information and go to the AI provider when both permissions are enabled.',f.policy.visualAnalysis,false)}<p>Teen: ${f.childApproved?'Approved':'Waiting for approval'} · Parent: ${f.parentApproved?'Approved':'Waiting for approval'}</p>${(state.role==='parent'?f.parentApproved:f.childApproved)?'<p role="status">Your approval is saved. Waiting for the other person.</p>':'<button class="button" data-action="approve">Approve agreement</button>'}<button class="text-button" data-action="revoke">Withdraw approval</button><button class="text-button" data-action="pause">${f.paused?'Resume checks':'Pause checks'}</button>`,'Step 5 · Agreement');
 if(state.role==='child'&&native()&&!state.setupLimited){const n=state.nativeStatus||{};
 if(!n.notifications)return setupFrame('Stay informed about checks',`<p>Kavach uses a visible notification while checks run. Notifications must be enabled before phone checks can start.</p>${button('Enable notifications','notifications')}<button class="text-button" data-setup="limited">Continue without phone checks</button><button class="text-button" data-action="pause">Pause checks</button><button class="text-button" data-action="revoke">Withdraw approval</button>`,'Step 6 · Notifications');
 if(!n.enabled)return setupFrame('Choose screen access',`<p>Screen access lets Kavach read supported visible text. Protected screens and some app content are unavailable. With shared cloud permission, submitted content goes to the AI provider. Parents receive summaries only.</p>${button('Open screen access settings','access')}<button class="text-button" data-setup="limited">Continue without phone checks</button><button class="text-button" data-action="pause">Pause checks</button><button class="text-button" data-action="revoke">Withdraw approval</button>`,'Step 6 · Screen access');
 }
 return setupFrame('You’re connected',`<p>Your family is paired and both of you have approved the agreement.</p><p>${f.paused?'Checks are paused. You can manage participation in Agreement.':state.role==='parent'?'Check permissions on the teen’s phone to confirm that phone checks can run.':native()&&!state.setupLimited?'Screen access and notifications are enabled on this phone. Supported screens and permissions still limit checks.':'Phone checks are unavailable on this device. You can still read guidance and manage your agreement.'}</p>${button('Open your family space','finish')}`,'Setup complete');
}
async function setupAction(action){
 if(state.mutating)return;
 if(['roles','parent','teen','welcome'].includes(action)&&(state.token||state.account))return;
 if(action==='finish'){localStorage.setItem(setupKey(),'yes');state.page='overview';render();$('#page-title')?.focus();return;}
 if(action==='limited'){state.setupLimited=true;render();return;}
 if(action==='notifications'){window.KavachNative.requestNotifications();return;}
 if(action==='access'){window.KavachNative.openAccessibilitySettings();return;}
 state.setupStage=action;localStorage.setItem('kavach.setup.stage',action);state.preview=false;
 if(action==='teen'){state.mode='live';state.role='child';state.entry='app';persist();await refresh();}
 else entryPage(action);
 $('#page-title')?.focus();
}
function render() {
  if(state.entry!=='app'){navObserver?.disconnect();$('#app').innerHTML=accountEntry();return;}
  if(!state.preview&&!setupComplete()){
    navObserver?.disconnect();const focus=document.activeElement?.id;
    const drafts=[...document.querySelectorAll('#app input,#app select')].map(el=>[el.id,el.value]);
    const title=document.querySelector('#page-title')?.textContent;
    $('#app').innerHTML=setupScreen();
    for(const [id,value] of drafts){const el=document.getElementById(id);if(el)el.value=value;}
    if(title!==document.querySelector('#page-title')?.textContent)$('#page-title')?.focus();else if(focus)document.getElementById(focus)?.focus({preventScroll:true});return;
  }
  const focused=document.activeElement,key=focusKey(focused);
  const selection=focused?.matches('input[type="text"],input:not([type]),textarea')?[focused.selectionStart,focused.selectionEnd]:null;
  const drafts=['pair-code','server-url','create-age'].map(id=>[id,document.getElementById(id)?.value]);
  const openDetails=[...document.querySelectorAll('#app details[open][id]')].map(el=>el.id);
  $('#app').innerHTML=shell(({overview,activity,lab,agreement,learn,settings}[state.page])());
  for(const [id,value] of drafts){const el=document.getElementById(id);if(el&&value!==undefined)el.value=value;}
  for(const id of openDetails){const el=document.getElementById(id);if(el)el.open=true;}
  if(key&&$('#modal').hidden){const target=[...document.querySelectorAll(key)].find(el=>el.getClientRects().length&&!el.disabled);(target||$('#page-title')).focus({preventScroll:true});if(selection&&target?.setSelectionRange)target.setSelectionRange(...selection);}
  navObserver?.disconnect();
  const nav=$('.mobile-nav');
  if(typeof ResizeObserver!=='undefined'){navObserver=new ResizeObserver(()=>{document.documentElement.style.setProperty('--mobile-nav-height',`${nav.getBoundingClientRect().height||88}px`);});navObserver.observe(nav);}
}
function navigate(page) {
  if(![...navs.map(n=>n[0]),'lab'].includes(page))return;
  if(page==='activity'&&state.page!=='activity'){state.filter='pending';state.category='all';}
  state.page=page;state.error='';state.pairError='';render();window.scrollTo(0,0);$('#page-title').focus({preventScroll:true});
}
let previousFocus, previousEvent;
function modal(title,content) {
  previousFocus=document.activeElement;previousEvent=previousFocus?.dataset.event;$('#app').inert=true;document.body.classList.add('modal-open');$('#modal').hidden=false;$('#modal').innerHTML=`<section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading"><div class="modal-title"><h2 id="modal-heading">${esc(title)}</h2><button class="icon-button" data-action="close-modal" aria-label="Close dialog">${icon('close')}</button></div><div class="modal-content">${content}</div></section>`;$('#modal').querySelector('button')?.focus();
}
function closeModal() {$('#modal').hidden=true;$('#modal').innerHTML='';$('#app').inert=false;document.body.classList.remove('modal-open');const target=previousFocus?.isConnected?previousFocus:previousEvent?[...document.querySelectorAll('[data-event]')].find(e=>e.dataset.event===previousEvent):null;(target||$('#activity-heading')||$('#review-heading')||$('#page-title')).focus({preventScroll:true});}
function confirmAction(title,description,action) {modal(title,`<p>${description}</p><div class="modal-actions"><button class="button secondary" data-action="close-modal">Cancel</button><button class="button danger" data-confirm="${action}">${action==='family'?'Delete family':'Delete summaries'}</button><div class="inline-error" id="confirmation-error" role="alert"></div></div>`);}
function savedLesson(id) {const l=lessons.find(l=>l.id===id);if(!l)return;modal(l.title,`<p>${l.body}</p><h3>A quick thought</h3><p>${l.question}</p>${l.options.map((o,i)=>`<button class="quiz-option" data-quiz="${l.id}" data-answer="${i}">${esc(o)}</button>`).join('')}<div id="quiz-feedback" role="status"></div>`);}
async function runAnalysis() {
  if(state.busy||!$('#sample-text'))return;
  state.labText=$('#sample-text').value;state.error='';
  if(!state.labText.trim()&&!state.image){state.error='Add some text or an image first.';render();return;}
  state.busy=true;render();
  try {
    let e;
    if(state.mode==='demo'){
      if(state.image)throw new Error('To check an image, connect your family and both approve cloud and image sharing. You can try text examples here.');
      if(!active())throw new Error('Both people in the example family need to approve the agreement before checking.');
      e={...localAnalyze(state.labText),id:crypto.randomUUID(),created:Date.now(),source:'Synthetic lab example',status:'new'};
      state.demoEvents.unshift(e);
    } else {
      if(state.role!=='child')throw new Error('Run checks from the teen’s paired session. Parents receive the summaries.');
      e=await api('/api/analysis','POST',{text:state.labText,image:state.image,requestId:crypto.randomUUID()});
      await refresh(false);
    }
    state.result=e;toast(e.uncertain?'Uncertain finding shared as a minimal summary.':'Check complete. Only a safety summary is shared.');
  }catch(e){state.error=e.message;}finally{state.busy=false;render();}
}
async function action(name) {
  try {
    if(name==='close-modal'){closeModal();return;}
    if(name==='clear-filters'){state.filter='all';state.category='all';render();return;}
    if(name==='explore-demo'||name==='join-teen'){state.preview=true;
      identityGeneration++;
      state.account=null;state.csrfToken='';state.accountFamilyId=null;state.family=null;state.token='';state.mode='demo';state.role=name==='join-teen'?'child':'parent';persist();state.entry='app';navigate(name==='join-teen'?'settings':'overview');return;
    }
    if(name==='recovery-saved'){state.recoveryCode='';state.entry='app';state.page='overview';await refresh();$('#page-title').focus();return;}
    if(name==='retry-entry'){await bootstrap();return;}
    if(name==='load-sessions'){state.sessions=(await api('/api/v1/sessions')).sessions;state.sessionsLoaded=true;}
    if(name==='sign-out'){
      if(!state.sessionExpired)await api('/api/v1/sessions/current','DELETE');
      identityGeneration++;
      state.account=null;state.csrfToken='';state.accountFamilyId=null;state.family=null;state.token='';state.sessionExpired=false;state.sessions=[];state.sessionsLoaded=false;persist();entryPage('welcome');return;
    }
    if(name==='share-apps'){window.KavachNative.enableAppLimits();toast('Sharing eligible apps from this phone…');return;}
    if(name==='refresh'){await refresh(false);toast(state.syncError?'Still unable to connect. Please check your connection.':'Family information updated.');}
    if(name==='remove-image'){state.image=null;render();return;}
    if(name==='create-family'){
      const age=$('#create-age').value;const r=await api('/api/families','POST',{age});state.mode='live';state.role='child';state.token=r.token;state.code=r.code;sessionStorage.setItem('kavach.pair',JSON.stringify({code:r.code,expires:Date.now()+r.expiresIn*1000}));state.family=r.state;state.result=null;state.sessionExpired=false;state.error='';persist();await refresh(false);toast('Teen session created. Pair a parent using the code.');
    }
    if(name==='save-server'){const value=$('#server-url').value.trim();const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw new Error('Enter a server origin such as http://192.168.1.20:8787.');state.server=u.origin;localStorage.setItem('kavach.server',state.server);persist();await refresh(false);toast('Server address saved.');}
    if(name==='approve'||name==='revoke'){
      if(state.mode==='demo'){if(state.role==='child')state.demoChildOk=name==='approve';else state.demoParentOk=name==='approve';}
      else{state.family=await api('/api/consent','POST',{approve:name==='approve',revision:state.family.revision});if(native())window.KavachNative.syncPolicy(JSON.stringify(state.family));}
      toast(name==='approve'?'Your approval is recorded for this revision.':'Approval withdrawn. Monitoring is paused.');
    }
    if(name==='pause'){if(state.mode==='demo')state.demoPaused=!state.demoPaused;else{state.family=await api('/api/pause','POST',{paused:!state.family.paused});if(native())window.KavachNative.syncPolicy(JSON.stringify(state.family));}toast((state.mode==='demo'?state.demoPaused:state.family.paused)?'Safety checks paused.':'Checks can resume when both approvals are current.');}
    if(name==='disconnect'){state.preview=false;state.entry='welcome';state.setupStage='welcome';localStorage.setItem('kavach.setup.stage','welcome');state.token='';state.family=null;state.mode=native()?'live':'demo';state.role=native()?'child':'parent';state.code='';state.result=null;state.sessionExpired=false;state.syncError='';persist();toast(native()?'Device disconnected. Connect your family to start again.':'Device disconnected. Showing the example family.');}
    if(name==='accessibility'){
      modal('Before enabling screen access',`<p>Kavach can read visible text in supported apps. If both people allow cloud analysis, text is sent to the configured AI provider. If image analysis is also agreed, screenshots may be sent. Parents receive generic summaries only.</p><p>The service is visible, can be disabled in Android settings and cannot read protected screens.</p><div class="modal-actions"><button class="button secondary" data-action="close-modal">Go back</button><button class="button" data-action="open-accessibility">I understand · Open settings</button></div>`);return;
    }
    if(name==='open-accessibility'){closeModal();window.KavachNative.openAccessibilitySettings();return;}
    if(name==='native-status'){state.nativeStatus=JSON.parse(window.KavachNative.status());await refresh(false);}
    if(name==='export'){
      const data=JSON.stringify({product:'Kavach',mode:state.mode,exported:new Date().toISOString(),events:events()},null,2);
      if(native()){window.KavachNative.exportSummaries(data);toast('Choose where to save the summaries.');}
      else{const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='kavach-safety-summaries.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
    }
    if(name==='delete-events'){confirmAction('Delete all safety summaries?','This removes the shared summaries for both people. This cannot be undone. It does not delete data already handled by a cloud provider.','events');return;}
    if(name==='delete-family'){confirmAction('Delete this family?','Both sessions will stop working. All shared events will be removed. The Android queue is cleared on the device’s next server sync.','family');return;}
    state.error='';render();
  }catch(e){state.error=e.message;toast(e.message);render();}
}

document.addEventListener('click',async event=>{
  const el=event.target.closest('button, a[data-page], a[data-entry]');if(!el||el.disabled)return;
  if(el.dataset.setup){event.preventDefault();await setupAction(el.dataset.setup);return;}
  if(el.dataset.entry){event.preventDefault();if(!state.mutating)entryPage(el.dataset.entry);return;}
  if(el.dataset.revokeSession){
    if(state.mutating)return;state.mutating=true;el.disabled=true;
    try{await api(`/api/v1/sessions/${encodeURIComponent(el.dataset.revokeSession)}`,'DELETE');state.sessions=(await api('/api/v1/sessions')).sessions;render();toast('The other sign-in has ended.');}catch(e){state.error=e.message;render();}finally{state.mutating=false;}return;
  }
  if(el.dataset.appRule){
    if(state.mutating||state.role!=='parent')return;state.mutating=true;el.disabled=true;
    try{state.family=await api('/api/apps/'+encodeURIComponent(el.dataset.appRule),'POST',{blocked:el.dataset.blocked==='true'});render();toast('App rule saved. It applies when the child’s phone connects.');}catch(e){state.error=e.message;render();}finally{state.mutating=false;el.disabled=false;}return;
  }
  if(el.dataset.page){event.preventDefault();navigate(el.dataset.page);return;}
  if(el.dataset.role && state.mode==='demo'){state.role=el.dataset.role;render();return;}
  if(el.dataset.filter){state.filter=el.dataset.filter;render();return;}
  if(el.dataset.sample){const s=samples.find(s=>s.id===el.dataset.sample);state.labText=s.text;state.selectedSample=s.id;state.result=null;state.error='';render();return;}
  if(el.dataset.review){
    if(state.role!=='parent'||state.mutating)return;
    const id=el.dataset.review, reviewed=el.dataset.reviewed==='true',original=el.innerHTML;state.mutating=true;el.disabled=true;el.textContent='Saving review…';
    try{
      let e=events().find(e=>e.id===id);if(!e)throw new Error('This summary is no longer available. Close it and refresh your activity.');
      if(state.mode==='live'){const updated=await api(`/api/events/${encodeURIComponent(id)}/review`,'POST',{reviewed});Object.assign(e,updated);}
      else e.status=reviewed?'reviewed':'new';
      render();if($('#modal [data-review]')?.dataset.review===id){$('#modal .modal-content').innerHTML=resultCard(e,true);$('#modal .review-action').focus();}toast(reviewed?'Summary marked as reviewed.':'Summary moved back to review.');
    }catch(e){if($('#review-error'))$('#review-error').textContent=e.message;el.innerHTML=original;el.disabled=false;el.focus();}finally{state.mutating=false;}return;
  }
  if(el.dataset.event){const e=events().find(e=>e.id===el.dataset.event);if(e)modal('Safety summary',resultCard(e,true));return;}
  if(el.dataset.lesson){savedLesson(el.dataset.lesson);return;}
  if(el.dataset.quiz){const l=lessons.find(l=>l.id===el.dataset.quiz);const correct=Number(el.dataset.answer)===l.answer;$('#modal').querySelectorAll('.quiz-option').forEach(b=>{b.disabled=true;b.classList.toggle('correct',Number(b.dataset.answer)===l.answer);});if(!correct)el.classList.add('incorrect');$('#quiz-feedback').innerHTML=`<div class="notice mt">${icon(correct?'check':'leaf')}<span>${l.explanation}</span></div>`;if(correct&&!state.completed.includes(l.id))state.completed.push(l.id);return;}
  if(el.dataset.age&&state.mode==='live'){
    if(state.role!=='parent'||state.mutating)return;state.mutating=true;
    try{state.family=await api('/api/age','POST',{age:el.dataset.age,revision:state.family.revision});render();toast('Age group changed. Review and approve sharing together again.');}catch(e){state.error=e.message;render();}finally{state.mutating=false;}return;
  }
  if(el.dataset.age&&state.mode==='demo'){if(state.age===el.dataset.age)return;state.age=el.dataset.age;state.demoChildOk=false;state.demoParentOk=false;render();toast('Age guidance changed. Review and agree again.');return;}
  if(el.dataset.toggle){
    if(state.mutating)return;state.mutating=true;el.disabled=true;
    const key=el.dataset.toggle;if(!['cloudAnalysis','visualAnalysis','scrollAnalysis'].includes(key)){state.mutating=false;return;}
    try{if(state.mode==='demo'){state.demoPolicy[key]=!state.demoPolicy[key];state.demoChildOk=false;state.demoParentOk=false;}
      else{state.family=await api('/api/policy','POST',{...policy(),[key]:!policy()[key],revision:state.family.revision});if(native())window.KavachNative.syncPolicy(JSON.stringify(state.family));}
      render();toast('Setting changed. Both people need to approve this revision.');}catch(e){state.error=e.message;render();}finally{state.mutating=false;el.disabled=false;}return;
  }
  if(el.dataset.confirm){if(state.mutating)return;state.mutating=true;el.disabled=true;const kind=el.dataset.confirm;try{if(state.mode==='live')await api(kind==='family'?'/api/family':'/api/events','DELETE');else state.demoEvents=[];if(kind==='family'){state.token='';state.family=null;state.mode=state.account||native()?'live':'demo';state.accountFamilyId=null;state.role='parent';state.code='';state.sessionExpired=false;state.syncError='';persist();}else if(state.mode==='live')await refresh(false);state.result=null;if(kind==='family'&&!state.account){state.preview=false;state.entry='welcome';state.setupStage='welcome';localStorage.setItem('kavach.setup.stage','welcome');}closeModal();render();toast(kind==='family'?'Family deleted and both sessions revoked.':'Safety summaries deleted.');}catch(e){$('#confirmation-error').textContent=e.message;}finally{state.mutating=false;el.disabled=false;}return;}
  if(el.dataset.action){if(state.mutating)return;state.mutating=true;el.disabled=true;try{await action(el.dataset.action);}finally{state.mutating=false;el.disabled=false;}}
});
document.addEventListener('submit',async event=>{
  if(event.target.id==='account-form'){
    event.preventDefault();if(state.mutating)return;state.mutating=true;
    const form=event.target,kind=form.dataset.kind,button=form.querySelector('[type="submit"]');button.disabled=true;
    const values=Object.fromEntries(new FormData(form));
    try{
      const value=await api(kind==='login'?'/api/v1/sessions':kind==='register'?'/api/v1/accounts':'/api/v1/recovery','POST',values);
      form.reset();useAccount(value);state.recoveryCode=value.recoveryCode||'';state.entry=value.recoveryCode?'recovery':'app';state.page='overview';
      if(!value.recoveryCode)await refresh(false);render();$('#page-title').focus();
    }catch(e){$('#account-error').textContent=e.message;button.disabled=false;}
    finally{values.password='';values.recoveryCode='';state.mutating=false;}return;
  }
  if(event.target.id==='analysis-form'){event.preventDefault();await runAnalysis();}
  if(event.target.id==='pair-form'){event.preventDefault();if(state.mutating)return;state.mutating=true;state.pairError='';const b=event.target.querySelector('button');b.disabled=true;try{const r=await api('/api/pair','POST',{code:$('#pair-code').value.trim()});state.token=state.account?'':r.token;state.role='parent';state.mode='live';state.family=r.state;state.result=null;state.sessionExpired=false;state.error='';persist();await refresh(false);render();toast('Family connected. Review and approve the agreement together.');}catch(e){state.pairError=e.message;render();}finally{state.mutating=false;b.disabled=false;}}
});
document.addEventListener('input',e=>{if(e.target.id==='sample-text'){state.labText=e.target.value;state.selectedSample='';}});
document.addEventListener('change',async event=>{
  if(event.target.id==='category-filter'){state.category=event.target.value;render();return;}
  if(event.target.id!=='image-input')return;const file=event.target.files[0];if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1500000){state.error='Choose a JPEG, PNG or WebP image under 1.5 MB.';state.image=null;render();return;}
  const reader=new FileReader();reader.onload=()=>{state.image={mimeType:file.type,data:String(reader.result).split(',')[1]};render();};reader.readAsDataURL(file);
});
$('#modal').addEventListener('click',e=>{if(e.target===$('#modal'))closeModal();});
document.addEventListener('keydown',e=>{
  if($('#modal').hidden)return;if(e.key==='Escape'){closeModal();return;}
  if(e.key==='Tab'){const controls=[...$('#modal').querySelectorAll('button:not(:disabled),a,input,select,textarea,summary,[tabindex="0"]')].filter(el=>el.getClientRects().length);const first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
});
if(native()){try{state.nativeStatus=JSON.parse(window.KavachNative.status());const c=JSON.parse(window.KavachNative.getConfig());state.managedService=!!c.managedService;if(c.server)state.server=c.server;if(c.token){state.token=c.token;state.role=c.role;state.mode='live';}persist();}catch{}}
async function bootstrap() {
  if(native()&&state.token){state.entry='app';await refresh();return;}
  state.entry='loading';state.error='';render();
  try{const value=await api('/api/v1/me');useAccount(value);state.entry='app';await refresh();}
  catch(e){if(e.status===401){state.entry=state.token?'app':state.setupStage;if(!['app','welcome','roles','parent','teen'].includes(state.entry))state.entry='welcome';if(state.entry==='teen'){state.mode='live';state.role='child';state.entry='app';}if(state.token)await refresh(false);}else{state.entry='unavailable';state.error=e.message;}render();}
}
bootstrap();
setInterval(async()=>{if(state.entry==='app'&&state.mode==='live'&&!state.busy&&!state.mutating){await refresh(false);if(native())try{state.nativeStatus=JSON.parse(window.KavachNative.status());}catch{}if((!setupComplete()||['overview','activity','agreement'].includes(state.page))&&$('#modal').hidden)render();}},15000);
