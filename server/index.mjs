import http from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes, createHash, randomInt} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {analyze} from './analyzer.mjs';
import {migrate} from './migrations.mjs';
import {createAccounts} from './accounts.mjs';
import {createPlatform} from './platform.mjs';
import {createOperator} from './operator.mjs';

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
const retention = 7 * 86400000;

function rate(key, max = 120) {
  let v = limits.get(key);
  if (!v || Date.now() > v.until) {v = {count: 0, until: Date.now() + 60000}; limits.set(key, v);}
  if (++v.count > max) throw Object.assign(new Error('Too many requests. Please wait a minute.'), {status: 429});
}
async function body(req) {
  const chunks = []; let size = 0;
  for await (const chunk of req) {size += chunk.length; if (size > 2500000) throw Object.assign(new Error('Input is too large (2.5 MB maximum).'), {status: 413}); chunks.push(chunk);}
  try {const value=JSON.parse(Buffer.concat(chunks).toString() || '{}');if(!value||typeof value!=='object'||Array.isArray(value))throw new Error();return value;} catch {throw Object.assign(new Error('Expected a JSON object.'), {status: 400});}
}
function send(res, status, value) {res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8'}); res.end(JSON.stringify(value));}
const accounts = createAccounts(db, {body, send, rate});
const platform = createPlatform(db, {accounts, body, send, rate, analyze, retention});
const operator = createOperator(db, {send, rate});
setInterval(() => {platform.clean(); for (const [key,v] of limits) if (Date.now() > v.until) limits.delete(key);}, 60000).unref();
platform.clean();
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' http://localhost:* http://127.0.0.1:*; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  const origin = req.headers.origin;
  const ownOrigin = process.env.PUBLIC_ORIGIN || `http://${req.headers.host}`;
  const allowedOrigin = origin && (origins.has(origin) || origin === ownOrigin);
  if (allowedOrigin) {res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary','Origin'); res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization, X-CSRF-Token'); res.setHeader('Access-Control-Allow-Methods','GET, POST, PUT, DELETE, OPTIONS');}
  if (req.method === 'OPTIONS') {res.writeHead(origin && !allowedOrigin ? 403 : 204); return res.end();}
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      if (origin && !allowedOrigin) return send(res, 403, {error:'This browser origin is not allowed.'});
      rate(req.socket.remoteAddress);
      if (await operator.handle(req, res, url)) return;
      if (await accounts.handle(req, res, url.pathname)) return;
      if (await platform.handle(req, res, url)) return;
      if (url.pathname === '/api/health' && req.method === 'GET') return send(res, 200, {ok:true, engine:process.env.GEMINI_API_KEY ? 'cloud' : 'local_ml', model:process.env.GEMINI_API_KEY ? process.env.GEMINI_MODEL || 'gemini-2.5-flash' : null, version:'0.1.0'});
      if (url.pathname === '/api/families' && req.method === 'POST') {
        if (accounts.session(req, false)) return send(res,403,{error:'Create the teen session on a separate device. Parent accounts cannot become teen sessions.'});
        rate(`create:${req.socket.remoteAddress}`, 5);
        const b = await body(req); const age = ['13–15','16–17'].includes(b.age) ? b.age : '13–15';
        const childToken = token(); const id = token().slice(0,16); const code = String(randomInt(10000000,99999999));
        const now = Date.now(); const policyJson = JSON.stringify({shareUncertain:true,visualAnalysis:false,cloudAnalysis:false});
        const deviceId = token().slice(0,16);
        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('INSERT INTO families (id,child_hash,pair_hash,pair_expiry,age,policy,revision,state_version,data_generation,lifecycle_state,created) VALUES (?,?,?,?,?,?,1,1,1,?,?)').run(id,hash(childToken),hash(code),now+600000,age,policyJson,'active',now);
          db.prepare('INSERT INTO teen_states (teen_id,family_id,label,age,policy,revision,child_ok,parent_ok,paused,state_version,data_generation,created) VALUES (?,?,?,?,?,1,0,0,0,1,1,?)').run(id,id,'Teen',age,policyJson,now);
          db.prepare('INSERT INTO memberships (id,family_id,account_id,role,label,age_band,status,created) VALUES (?,?,?,?,?,?,?,?)').run(token().slice(0,16),id,null,'teen','Teen',age,'active',now);
          db.prepare('INSERT INTO devices (id,family_id,member_role,platform,label,token_hash,generation,created,last_seen,teen_id) VALUES (?,?,?,?,?,?,1,?,?,?)').run(deviceId,id,'teen',b.platform==='android'?'android':'browser','Teen device',hash(childToken),now,now,id);
          db.prepare('INSERT INTO agreement_revisions (id,family_id,revision,policy,disclosure_version,created,created_by,teen_id) VALUES (?,?,?,?,?,?,?,?)').run(token().slice(0,16),id,1,policyJson,'v1',now,'child',id);
          platform.audit(id,null,'child','FAMILY_CREATED',null);
          db.exec('COMMIT');
        } catch (err) {db.exec('ROLLBACK'); throw err;}
        return send(res,201,{token:childToken,deviceId,code,expiresIn:600,state:platform.familyState(db.prepare('SELECT * FROM families WHERE id=?').get(id),'child')});
      }
      if (url.pathname === '/api/pair' && req.method === 'POST') {
        const current = accounts.session(req, false);
        if (current) {
          accounts.protect(req, current);
        }
        rate(`pair:${req.socket.remoteAddress}`, 5);
        const b = await body(req); const f = db.prepare('SELECT * FROM families WHERE pair_hash=? AND pair_expiry>? AND parent_hash IS NULL AND parent_account_id IS NULL').get(hash(String(b.code)),Date.now());
        if (current && accounts.me(current).familyId) return send(res,409,{error:'This account already has a connected family.'});
        if (!f) return send(res,400,{error:'The pairing code is invalid, used, or expired.'});
        const parentToken = token();
        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('UPDATE families SET parent_hash=?,pair_hash=NULL,parent_account_id=?,state_version=state_version+1 WHERE id=?').run(hash(parentToken),current?.account_id || null,f.id);
          if (current) {
            db.prepare('INSERT INTO memberships (id,family_id,account_id,role,label,age_band,status,created) VALUES (?,?,?,?,?,?,?,?)').run(token().slice(0,16),f.id,current.account_id,'parent',current.username,null,'active',Date.now());
          }
          platform.audit(f.id,current?.account_id,'parent','FAMILY_PAIRED',null);
          db.exec('COMMIT');
        } catch (err) {db.exec('ROLLBACK'); throw err;}
        platform.emitFamilyUpdate(f.id, 'member_updated');
        return send(res,200,{...(current?{}:{token:parentToken}),state:platform.familyState(db.prepare('SELECT * FROM families WHERE id=?').get(f.id),'parent')});
      }
      const {family:f,role,device,account,teenId} = platform.resolvePrincipal(req);
      const activeTeenId = role === 'child' ? teenId : (url.searchParams.get('teenId') || null);
      if (url.pathname === '/api/state' && req.method === 'GET') return send(res,200,platform.familyState(f,role,activeTeenId));
      if (url.pathname === '/api/policy' && req.method === 'POST') {
        const b = await body(req);
        const updated = platform.updatePolicy(f, role, account?.account_id, {revision: b.revision, cloudAnalysis: b.cloudAnalysis, visualAnalysis: b.visualAnalysis});
        return send(res,200,platform.familyState(updated,role));
      }
      if (url.pathname === '/api/consent' && req.method === 'POST') {
        const b = await body(req);
        const updated = platform.recordApproval(f, role, account?.account_id, {revision: b.revision, approve: b.approve});
        return send(res,200,platform.familyState(updated,role));
      }
      if (url.pathname === '/api/pause' && req.method === 'POST') {
        const b = await body(req);
        const updated = platform.updatePause(f, role, account?.account_id, {paused: b.paused === true});
        return send(res,200,platform.familyState(updated,role));
      }
      const reviewMatch = url.pathname.match(/^\/api\/events\/([a-zA-Z0-9_-]{1,80})\/review$/);
      if (reviewMatch && req.method === 'POST') {
        const b = await body(req);
        const resReview = platform.reviewSummary(f, role, account?.account_id, reviewMatch[1], {reviewed: b.reviewed, expectedVersion: b.expectedVersion});
        if (resReview.conflict) return send(res,409,{error:'This summary was updated elsewhere. Refresh and try again.',code:'REVIEW_VERSION_CONFLICT',current:resReview.current});
        return send(res,200,resReview.event);
      }
      if (url.pathname === '/api/events' && req.method === 'DELETE') {return send(res,200,platform.deleteSummaries(f,role,account?.account_id));}
      if (url.pathname === '/api/family' && req.method === 'DELETE') {return send(res,200,platform.deleteFamily(f,role,account?.account_id));}
      if (url.pathname === '/api/analysis' && req.method === 'POST') {
        const b = await body(req);
        return send(res,200,await platform.submitCheck({family:f,device,role,teenId,body:b}));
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
    send(res,status,{error:status === 500 ? 'The service could not complete the request.' : e.message,...(e.code?{code:e.code}:{})});
  }
});
const port = Number(process.env.PORT || 8787);
server.listen(port,process.env.HOST || '127.0.0.1',() => console.log(`Kavach pilot: http://${process.env.HOST || '127.0.0.1'}:${server.address().port} (${process.env.GEMINI_API_KEY ? 'cloud' : 'local ML + rules'})`));
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,() => {platform.closeStreams();server.close(() => {db.close();process.exit(0);});});
