import http from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes, createHash, randomInt} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {analyze,makeResult} from './analyzer.mjs';
import {migrate} from './migrations.mjs';
import {createAccounts} from './accounts.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.resolve(process.env.DATA_DIR || path.join(root, 'data'));
await mkdir(dataDir, {recursive: true, mode: 0o700});
const db = new DatabaseSync(path.join(dataDir, 'kavach.sqlite'));
migrate(db);
const hash = s => createHash('sha256').update(s).digest('hex');
const token = () => randomBytes(32).toString('base64url');
const origins = new Set((process.env.ALLOWED_ORIGINS || 'http://localhost:8787,http://127.0.0.1:8787,https://appassets.androidplatform.net').split(','));
if (process.env.PUBLIC_ORIGIN) origins.add(process.env.PUBLIC_ORIGIN);
const limits = new Map();
const ages=['6–9','10–12','13–15','16–17'];
const younger = age => ['6–9','10–12'].includes(age);
const retention = 7 * 86400000;
const clean = () => db.prepare('DELETE FROM events WHERE created < ?').run(Date.now() - retention);
setInterval(() => {clean(); for (const [key,v] of limits) if (Date.now() > v.until) limits.delete(key);}, 60000).unref();
clean();

function rate(key, max = 40) {
  let v = limits.get(key);
  if (!v || Date.now() > v.until) {v = {count: 0, until: Date.now() + 60000}; limits.set(key, v);}
  if (++v.count > max) throw Object.assign(new Error('Too many requests. Please wait a minute.'), {status: 429});
}
async function body(req) {
  const chunks = []; let size = 0;
  for await (const chunk of req) {size += chunk.length; if (size > 2500000) throw Object.assign(new Error('Input is too large (2.5 MB maximum).'), {status: 413}); chunks.push(chunk);}
  try {const value=JSON.parse(Buffer.concat(chunks).toString() || '{}');if(!value||typeof value!=='object'||Array.isArray(value))throw new Error();return value;} catch {throw Object.assign(new Error('Expected a JSON object.'), {status: 400});}
}
function auth(req) {
  const raw = req.headers.authorization?.replace(/^Bearer /, '') || '';
  if (!raw) {
    const current = accounts.session(req);
    if (!['GET','HEAD'].includes(req.method)) accounts.protect(req, current);
    const family = db.prepare('SELECT * FROM families WHERE parent_account_id=?').get(current.account_id);
    if (!family) throw Object.assign(new Error('Connect your family first.'), {status: 404});
    return {family, role: 'parent'};
  }
  const h = hash(raw);
  const family = db.prepare('SELECT * FROM families WHERE child_hash = ? OR parent_hash = ?').get(h, h);
  if (!family) throw Object.assign(new Error('This session is no longer valid.'), {status: 401});
  return {family, role: family.child_hash === h ? 'child' : 'parent'};
}
function currentFamily(req, previous) {
  // Receiving a body yields to other requests, including sign-out, expiry and
  // family deletion/reconnection. Keep this request bound to its original family.
  const {family} = auth(req);
  if (family.id !== previous.id) throw Object.assign(new Error('Your connected family changed. Refresh before trying again.'), {status: 409});
  return family;
}
function sharedEvent(payload) {
  // Older payloads included a client-supplied retry ID. It is operational input,
  // not parent-facing summary data, and could contain a name or other content.
  const {requestId, ...event} = JSON.parse(payload);
  // Unknown-vocabulary local checks carry no supported concern category.
  // Keep them visible, without turning ordinary UI chrome into review tasks.
  if(event.category==='uncertain'&&event.engine==='local_ml')return {...event,reviewable:false,status:event.status==='reviewed'?'reviewed':'informational'};
  return event;
}
function state(f, role) {
  clean();
  return {id: f.id, role, age: f.age, parentPaired: !!f.parent_hash, policy: JSON.parse(f.policy), revision: f.revision,
    childApproved: !!f.child_ok, parentApproved: !!f.parent_ok, paused: !!f.paused,
    managedApps: younger(f.age) ? db.prepare('SELECT package,label,blocked FROM managed_apps WHERE family=? ORDER BY label').all(f.id).map(a=>({...a,blocked:!!a.blocked})) : [],
    active: !!(f.child_ok && f.parent_ok && !f.paused),
    events: db.prepare('SELECT payload FROM events WHERE family = ? ORDER BY created DESC LIMIT 100').all(f.id).map(e => sharedEvent(e.payload))};
}
function send(res, status, value) {res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8'}); res.end(JSON.stringify(value));}
const accounts = createAccounts(db, {body, send, rate});
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' http://localhost:* http://127.0.0.1:*; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  const origin = req.headers.origin;
  const ownOrigin = process.env.PUBLIC_ORIGIN || `http://${req.headers.host}`;
  const allowedOrigin = origin && (origins.has(origin) || origin === ownOrigin);
  if (allowedOrigin) {res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary','Origin'); res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization, X-CSRF-Token'); res.setHeader('Access-Control-Allow-Methods','GET, POST, DELETE, OPTIONS');}
  if (req.method === 'OPTIONS') {res.writeHead(origin && !allowedOrigin ? 403 : 204); return res.end();}
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      if (origin && !allowedOrigin) return send(res, 403, {error:'This browser origin is not allowed.'});
      rate(req.socket.remoteAddress);
      if (await accounts.handle(req, res, url.pathname)) return;
      if (url.pathname === '/api/health' && req.method === 'GET') return send(res, 200, {ok:true, engine:process.env.GEMINI_API_KEY ? 'cloud' : 'local_ml', model:process.env.GEMINI_API_KEY ? process.env.GEMINI_MODEL || 'gemini-2.5-flash' : null, version:'0.1.0'});
      if (url.pathname === '/api/families' && req.method === 'POST') {
        if (accounts.session(req, false)) return send(res,403,{error:'Create the teen session on a separate device. Parent accounts cannot become teen sessions.'});
        rate(`create:${req.socket.remoteAddress}`, 5);
        const b = await body(req); const age = ages.includes(b.age) ? b.age : '13–15';
        const childToken = token(); const id = token().slice(0,16); const code = String(randomInt(10000000,99999999));
        db.prepare('INSERT INTO families (id,child_hash,pair_hash,pair_expiry,age,policy,revision) VALUES (?,?,?,?,?,?,1)').run(id,hash(childToken),hash(code),Date.now()+600000,age,JSON.stringify({shareUncertain:true,visualAnalysis:false,cloudAnalysis:false}));
        return send(res,201,{token:childToken,code,expiresIn:600,state:state(db.prepare('SELECT * FROM families WHERE id=?').get(id),'child')});
      }
      if (url.pathname === '/api/pair' && req.method === 'POST') {
        let current = accounts.session(req, false);
        if (current) {
          accounts.protect(req, current);
        }
        rate(`pair:${req.socket.remoteAddress}`, 5);
        const b = await body(req);
        current = accounts.session(req, false);
        if (current) accounts.protect(req, current);
        const f = db.prepare('SELECT * FROM families WHERE pair_hash=? AND pair_expiry>? AND parent_hash IS NULL').get(hash(String(b.code)),Date.now());
        if (current && accounts.me(current).familyId) return send(res,409,{error:'This account already has a connected family.'});
        if (!f) return send(res,400,{error:'The pairing code is invalid, used, or expired.'});
        const parentToken = token(); db.prepare('UPDATE families SET parent_hash=?,pair_hash=NULL,parent_account_id=? WHERE id=?').run(hash(parentToken),current?.account_id || null,f.id);
        return send(res,200,{...(current?{}:{token:parentToken}),state:state(db.prepare('SELECT * FROM families WHERE id=?').get(f.id),'parent')});
      }
      let {family:f,role} = auth(req);
      if (url.pathname === '/api/state' && req.method === 'GET') return send(res,200,state(f,role));
      if(url.pathname==='/api/age'&&req.method==='POST'){
        if(role!=='parent')return send(res,403,{error:'Only the parent can change the age group.'});
        const b=await body(req);f=currentFamily(req,f);
        if(!ages.includes(b.age))return send(res,400,{error:'Choose a supported age group.'});
        if(b.revision!==f.revision)return send(res,409,{error:'Refresh the family before changing the age group.'});
        db.prepare('UPDATE families SET age=?,revision=revision+1,child_ok=0,parent_ok=0 WHERE id=?').run(b.age,f.id);
        return send(res,200,state(db.prepare('SELECT * FROM families WHERE id=?').get(f.id),role));
      }
      if(url.pathname==='/api/apps'&&req.method==='POST'){
        if(role!=='child')return send(res,403,{error:'Share the app list from the child’s phone.'});
        const b=await body(req);f=currentFamily(req,f);
        if(!younger(f.age)||!f.parent_hash)return send(res,403,{error:'App limits are available for paired children aged 6–12.'});
        if(!Array.isArray(b.apps)||b.apps.length>200||b.apps.some(a=>!a||typeof a.package!=='string'||!/^[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_]+)+$/.test(a.package)||a.package.length>180||typeof a.label!=='string'||!a.label.trim()||a.label.length>80)||new Set(b.apps.map(a=>a.package)).size!==b.apps.length)return send(res,400,{error:'Share a supported app list from the phone.'});
        db.exec('BEGIN IMMEDIATE');try{
          const insert=db.prepare('INSERT INTO managed_apps(family,package,label) VALUES (?,?,?) ON CONFLICT(family,package) DO UPDATE SET label=excluded.label');
          for(const app of b.apps)insert.run(f.id,app.package,app.label.trim());
          db.exec('COMMIT');
        }catch(e){db.exec('ROLLBACK');throw e;}
        return send(res,200,state(f,role));
      }
      const appRule=url.pathname.match(/^\/api\/apps\/([a-zA-Z0-9_.]{3,180})$/);
      if(appRule&&req.method==='POST'){
        if(role!=='parent')return send(res,403,{error:'Only the parent can set app rules.'});
        const b=await body(req);f=currentFamily(req,f);
        if(!younger(f.age))return send(res,403,{error:'Parent-managed app limits are for ages 6–12.'});
        if(typeof b.blocked!=='boolean')return send(res,400,{error:'Choose allow or disallow.'});
        const updated=db.prepare('UPDATE managed_apps SET blocked=? WHERE family=? AND package=?').run(b.blocked?1:0,f.id,appRule[1]);
        if(!updated.changes)return send(res,404,{error:'Refresh the app list from the child’s phone first.'});
        return send(res,200,state(f,role));
      }
      if (url.pathname === '/api/policy' && req.method === 'POST') {
        const b = await body(req);
        f = currentFamily(req, f);
        if (b.revision !== f.revision) return send(res,409,{error:'The agreement changed. Refresh and review it again.'});
        const p = {shareUncertain:true, visualAnalysis:b.visualAnalysis === true, cloudAnalysis:b.cloudAnalysis === true, scrollAnalysis:b.scrollAnalysis === true};
        db.prepare('UPDATE families SET policy=?,revision=revision+1,child_ok=0,parent_ok=0 WHERE id=?').run(JSON.stringify(p),f.id);
        return send(res,200,state(db.prepare('SELECT * FROM families WHERE id=?').get(f.id),role));
      }
      if (url.pathname === '/api/consent' && req.method === 'POST') {
        const b = await body(req);
        f = currentFamily(req, f);
        if (b.revision !== f.revision) return send(res,409,{error:'The agreement changed. Refresh and review it again.'});
        if (b.approve !== true && b.approve !== false) return send(res,400,{error:'Choose approve or revoke.'});
        db.prepare(`UPDATE families SET ${role === 'child' ? 'child_ok' : 'parent_ok'}=?,permission_epoch=permission_epoch+? WHERE id=?`).run(b.approve ? 1 : 0,b.approve ? 0 : 1,f.id);
        return send(res,200,state(db.prepare('SELECT * FROM families WHERE id=?').get(f.id),role));
      }
      if (url.pathname === '/api/pause' && req.method === 'POST') {
        const b = await body(req);
        f = currentFamily(req, f);
        if (typeof b.paused !== 'boolean') return send(res,400,{error:'Choose whether checks should be paused.'});
        db.prepare('UPDATE families SET paused=?,permission_epoch=permission_epoch+? WHERE id=?').run(b.paused ? 1 : 0,b.paused ? 1 : 0,f.id);
        return send(res,200,state(db.prepare('SELECT * FROM families WHERE id=?').get(f.id),role));
      }
      const reviewMatch = url.pathname.match(/^\/api\/events\/([a-zA-Z0-9_-]{1,80})\/review$/);
      if (reviewMatch && req.method === 'POST') {
        if (role !== 'parent') return send(res,403,{error:'Only the paired parent can mark a summary as reviewed.'});
        const b = await body(req);
        f = currentFamily(req, f);
        if (typeof b.reviewed !== 'boolean') return send(res,400,{error:'Choose whether this summary has been reviewed.'});
        const row = db.prepare('SELECT payload FROM events WHERE id=? AND family=?').get(reviewMatch[1],f.id);
        if (!row) return send(res,404,{error:'This summary is no longer available.'});
        if(sharedEvent(row.payload).reviewable===false)return send(res,400,{error:'This informational check does not need a review.'});
        const event = {...sharedEvent(row.payload),status:b.reviewed ? 'reviewed' : 'new'};
        db.prepare('UPDATE events SET payload=? WHERE id=? AND family=?').run(JSON.stringify(event),reviewMatch[1],f.id);
        return send(res,200,event);
      }
      if (url.pathname === '/api/events' && req.method === 'DELETE') {db.prepare('DELETE FROM events WHERE family=?').run(f.id); return send(res,200,{ok:true});}
      if (url.pathname === '/api/family' && req.method === 'DELETE') {
        db.exec('BEGIN'); try {db.prepare('DELETE FROM events WHERE family=?').run(f.id);db.prepare('DELETE FROM families WHERE id=?').run(f.id); db.exec('COMMIT');} catch (e) {db.exec('ROLLBACK');throw e;}
        return send(res,200,{ok:true});
      }
      if (url.pathname === '/api/analysis' && req.method === 'POST') {
        if (role !== 'child') return send(res,403,{error:'Analysis can only be submitted from the teen session.'});
        if (!f.child_ok || !f.parent_ok || f.paused) return send(res,403,{error:'Both people must approve the current agreement and protection must be unpaused.'});
        rate(`analysis:${f.id}`, 12);
        const b = await body(req);
        const current = currentFamily(req, f);
        const rawRequestId = typeof b.requestId === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(b.requestId) ? b.requestId : token();
        // Bind an unfinished retry to the participation under which its first
        // upload began. Keep only a family-scoped hash, never captured content.
        const requestId = 'sha256:' + hash(f.id + ':' + rawRequestId);
        db.prepare('INSERT OR IGNORE INTO analysis_requests (family,request_id,revision,permission_epoch) VALUES (?,?,?,?)').run(f.id,requestId,f.revision,f.permission_epoch);
        if (current.revision !== f.revision || current.permission_epoch !== f.permission_epoch || !current.child_ok || !current.parent_ok || current.paused) return send(res,403,{error:'Permission changed during analysis. The result was discarded.'});
        // Native queue entries carry their capture revision. Fresh approvals
        // cannot authorise content captured under an older agreement.
        if (b.revision !== undefined && b.revision !== current.revision) return send(res,409,{error:'The agreement changed. Discard this check and use the current agreement.'});
        const attempt = db.prepare('SELECT revision,permission_epoch FROM analysis_requests WHERE family=? AND request_id=?').get(f.id,requestId);
        if (attempt.revision !== current.revision || attempt.permission_epoch !== current.permission_epoch) return send(res,403,{error:'Permission changed for this check. Discard it and submit a fresh check.'});
        const policy = JSON.parse(current.policy);
        const scrolling = b.kind === 'scroll';
        if(scrolling){
          if(!policy.scrollAnalysis)return send(res,403,{error:'Both people must approve scrolling reminders first.'});
          if(b.text!==undefined||b.image!==undefined||!b.scroll||!Number.isSafeInteger(b.scroll.durationMs)||b.scroll.durationMs<600000||b.scroll.durationMs>86400000||!Number.isSafeInteger(b.scroll.events)||b.scroll.events<60||b.scroll.events>200000)return send(res,400,{error:'Scrolling checks need a supported duration and event count, without screen content.'});
        }else{
        if (typeof b.text !== 'string' || b.text.length > 12000) return send(res,400,{error:'Text must be a string under 12,000 characters.'});
        if (!b.text.trim() && !b.image) return send(res,400,{error:'Add text or an image to check.'});
        if (b.image && (!policy.visualAnalysis || !['image/png','image/jpeg','image/webp'].includes(b.image.mimeType) || typeof b.image.data !== 'string' || b.image.data.length > 2000000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b.image.data))) return send(res,400,{error:'Image analysis needs shared permission and a supported image under 1.5 MB.'});
        if (process.env.GEMINI_API_KEY && !policy.cloudAnalysis) return send(res,403,{error:'Both people must agree to cloud processing before using the configured cloud model.'});
        }
        const existing = db.prepare('SELECT payload FROM events WHERE family=? AND request_id IN (?,?)').get(f.id, requestId, rawRequestId);
        if (existing) {
          db.prepare('DELETE FROM analysis_requests WHERE family=? AND request_id=?').run(f.id,requestId);
          return send(res,200,sharedEvent(existing.payload));
        }
        const result = scrolling ? makeResult('doomscrolling','low',[],'device_rules',null) : await analyze({text:b.text,image:b.image});
        // An intervening pause/withdrawal invalidates this request even if both
        // approvals and participation have since been restored.
        const latest = db.prepare('SELECT * FROM families WHERE id=?').get(f.id);
        if (!latest || latest.revision !== f.revision || latest.permission_epoch !== f.permission_epoch || !latest.child_ok || !latest.parent_ok || latest.paused) return send(res,403,{error:'Permission changed during analysis. The result was discarded.'});
        const event = {...result,id:token().slice(0,16),created:Date.now(),source:scrolling ? 'Scrolling pattern' : b.image ? 'Screen image' : 'Screen text',status:'new'};
        // Privacy boundary: only fixed generic guidance and classifications reach disk or parents.
        // Even model-produced evidence tags stay out of the shared event.
        event.signals = [];
        db.prepare('INSERT OR IGNORE INTO events (id,family,created,payload,request_id) VALUES (?,?,?,?,?)').run(event.id,f.id,event.created,JSON.stringify(event),requestId);
        // Successful checks use the event's retry key. Unfinished bindings stay
        // durable so restored approvals, restarts or summary deletion cannot
        // revive a capture whose participation was interrupted.
        db.prepare('DELETE FROM analysis_requests WHERE family=? AND request_id=?').run(f.id,requestId);
        return send(res,200,sharedEvent(db.prepare('SELECT payload FROM events WHERE family=? AND request_id=?').get(f.id,requestId).payload));
      }
      return send(res,404,{error:'Endpoint not found.'});
    }
    if (req.method !== 'GET') return send(res,405,{error:'Method not allowed.'});
    const allowed = new Set(['/', '/index.html','/app.js','/safety.js','/classifier.js','/model.js','/style.css','/manifest.webmanifest','/icon.svg','/poppins-semibold.ttf','/poppins-bold.ttf','/OFL-Poppins.txt']);
    if (!allowed.has(url.pathname)) return send(res,404,{error:'Not found.'});
    const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const content = await readFile(path.join(root,'web',name));
    res.writeHead(200,{'Content-Type':mime[path.extname(name)] || 'application/octet-stream'});res.end(content);
  } catch (e) {
    // Never log request bodies, captured text, image data, bearer tokens or provider responses.
    const status = e.status || (e.name === 'TimeoutError' ? 503 : 500);
    send(res,status,{error:status === 500 ? 'The service could not complete the request.' : e.message});
  }
});
const port = Number(process.env.PORT || 8787);
server.listen(port,process.env.HOST || '127.0.0.1',() => console.log(`Kavach pilot: http://${process.env.HOST || '127.0.0.1'}:${server.address().port} (${process.env.GEMINI_API_KEY ? 'cloud' : 'local ML + rules'})`));
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,() => server.close(() => {db.close();process.exit(0);}));
