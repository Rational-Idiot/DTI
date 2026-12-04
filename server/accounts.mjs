import {randomBytes, createHash, createHmac, scrypt, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {createGuardianService} from './guardian.mjs';

const derive = promisify(scrypt);
const options = {N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024};
const lifetime = 7 * 86400000;
const secret = () => randomBytes(32).toString('base64url');
const hash = value => createHash('sha256').update(value).digest('hex');
const fail = (status, message) => {throw Object.assign(new Error(message), {status});};
const safeEqual = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const first = Buffer.from(a), second = Buffer.from(b);
  return first.length === second.length && timingSafeEqual(first, second);
};
let hashing = 0;

async function passwordKey(password, salt) {
  if (hashing >= 2) fail(503, 'Sign-in is busy. Please try again shortly.');
  hashing++;
  try {return await derive(password, salt, 64, options);} finally {hashing--;}
}
async function passwordHash(password) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt-v1$${salt}$${(await passwordKey(password, salt)).toString('hex')}`;
}
async function verifyPassword(password, encoded) {
  const [, salt = '00000000000000000000000000000000', expected = '0'.repeat(128)] = (encoded || '').split('$');
  return safeEqual((await passwordKey(password, salt)).toString('hex'), expected);
}
function username(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,63}$/.test(value)) fail(400, 'Use a username of 3–64 letters, numbers, dots, hyphens or underscores. Start with a letter or number.');
  return value.toLowerCase();
}
function password(value) {
  if (typeof value !== 'string' || [...value].length < 15 || value.length > 128) fail(400, 'Use a password of 15–128 characters.');
  return value;
}
export function createAccounts(db, {body, send, rate}) {
  const publicOrigin = process.env.PUBLIC_ORIGIN;
  const expectedOrigin = req => publicOrigin || `http://${req.headers.host}`;
  const cookieValue = req => (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('kavach_session='))?.slice(15) || '';
  const clean = () => db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
  const timer = setInterval(clean, 60000); timer.unref(); clean();

  function session(req, required = true) {
    const raw = cookieValue(req);
    const row = raw && /^[\w-]{43}$/.test(raw) ? db.prepare('SELECT s.*,a.username FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE token_hash=? AND expires>?').get(hash(raw), Date.now()) : null;
    if (!row) {
      if (required || raw) fail(401, 'Your sign-in has expired. Sign in again.');
      return null;
    }
    return {...row, csrf: createHmac('sha256', raw).update('kavach-csrf-v1').digest('base64url')};
  }
  function originCheck(req) {
    if (req.headers.origin !== expectedOrigin(req)) fail(403, 'Open Kavach at its configured address and try again.');
  }
  function protect(req, current) {
    originCheck(req);
    if (!safeEqual(req.headers['x-csrf-token'], current.csrf)) fail(403, 'Refresh the page before saving this change.');
  }
  function cookie(req, res, value, age = lifetime / 1000) {
    const secure = process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production' || expectedOrigin(req).startsWith('https:');
    res.setHeader('Set-Cookie', `kavach_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`);
  }
  function start(req, res, accountId) {
    clean();
    const raw = secret(), id = secret().slice(0, 22), created = Date.now();
    db.prepare('INSERT INTO sessions VALUES (?,?,?,?,?)').run(id, accountId, hash(raw), created, created + lifetime);
    db.prepare('DELETE FROM sessions WHERE account_id=? AND id NOT IN (SELECT id FROM sessions WHERE account_id=? ORDER BY created DESC,rowid DESC LIMIT 10)').run(accountId, accountId);
    cookie(req, res, raw);
    return session({...req, headers: {...req.headers, cookie: `kavach_session=${raw}`}});
  }
  const guardian = createGuardianService(db);
  function me(current) {
    const rows = db.prepare(`SELECT DISTINCT f.id, f.age FROM memberships m JOIN families f ON f.id=m.family_id WHERE m.account_id=? AND m.role='parent' AND m.status='active'
      UNION SELECT id, age FROM families WHERE parent_account_id=?`).all(current.account_id, current.account_id);
    return {account: {id: current.account_id, username: current.username},
      familyId: rows[0]?.id || null,
      memberships: rows.map(r => ({familyId: r.id, role: 'parent', age: r.age})),
      guardianStatus: guardian.getStatus(current.account_id),
      csrfToken: current.csrf, expires: current.expires};
  }
  const identityPaths = new Set(['/api/v1/accounts', '/api/v1/accounts/current', '/api/v1/accounts/current/verify-guardian', '/api/v1/sessions', '/api/v1/recovery', '/api/v1/me']);
  async function handle(req, res, pathname) {
    if (!pathname.startsWith('/api/v1/')) return false;
    if (!identityPaths.has(pathname) && !/^\/api\/v1\/sessions\/[\w-]+$/.test(pathname)) return false;
    if (['/api/v1/accounts', '/api/v1/sessions', '/api/v1/recovery'].includes(pathname) && req.method === 'POST') {
      originCheck(req);
      if (!(req.headers['content-type'] || '').startsWith('application/json')) fail(415, 'Send a JSON request.');
      rate(`identity:${req.socket.remoteAddress}`, 10);
      const b = await body(req), name = username(b.username), pass = password(b.password);
      rate(`identity-name:${hash(name)}`, 8);
      const account = db.prepare('SELECT * FROM accounts WHERE username=?').get(name);
      if (pathname === '/api/v1/accounts') {
        if (account) fail(409, 'This username is taken. Choose another or sign in.');
        const encoded = await passwordHash(pass), recoveryCode = secret(), id = secret().slice(0, 22);
        // Hashing yields; another request may have registered the name meanwhile.
        if (db.prepare('SELECT id FROM accounts WHERE username=?').get(name)) fail(409, 'This username is taken. Choose another or sign in.');
        db.prepare('INSERT INTO accounts VALUES (?,?,?,?,?)').run(id, name, encoded, hash(recoveryCode), Date.now());
        send(res, 201, {...me(start(req, res, id)), recoveryCode});
      } else if (pathname === '/api/v1/sessions') {
        const matches = await verifyPassword(pass, account?.password_hash);
        if (!account || !matches || db.prepare('SELECT password_hash FROM accounts WHERE id=?').get(account.id)?.password_hash !== account.password_hash) fail(401, 'The username or password is incorrect.');
        send(res, 200, me(start(req, res, account.id)));
      } else {
        if (!account || typeof b.recoveryCode !== 'string' || b.recoveryCode.length > 128 || !safeEqual(hash(b.recoveryCode), account.recovery_hash)) fail(401, 'The username or recovery code is incorrect.');
        const encoded = await passwordHash(pass), recoveryCode = secret();
        db.exec('BEGIN IMMEDIATE');
        try {
          const updated = db.prepare('UPDATE accounts SET password_hash=?,recovery_hash=? WHERE id=? AND recovery_hash=?').run(encoded, hash(recoveryCode), account.id, account.recovery_hash);
          if (!updated.changes) fail(401, 'The username or recovery code is incorrect.');
          db.prepare('DELETE FROM sessions WHERE account_id=?').run(account.id);
          db.exec('COMMIT');
        } catch (error) {db.exec('ROLLBACK'); throw error;}
        send(res, 200, {...me(start(req, res, account.id)), recoveryCode});
      }
      return true;
    }
    let current;
    try {current = session(req);} catch (error) {
      if (error.status === 401) cookie(req, res, '', 0);
      throw error;
    }
    if (!['GET','HEAD'].includes(req.method)) protect(req, current);
    if (pathname === '/api/v1/me' && req.method === 'GET') send(res, 200, me(current));
    else if (pathname === '/api/v1/sessions' && req.method === 'GET') {
      send(res, 200, {sessions: db.prepare('SELECT id,created,expires FROM sessions WHERE account_id=? AND expires>? ORDER BY created DESC,rowid DESC').all(current.account_id, Date.now()).map(s => ({...s, current: s.id === current.id}))});
    } else if (/^\/api\/v1\/sessions\/[\w-]+$/.test(pathname) && req.method === 'DELETE') {
      const id = pathname.split('/').at(-1) === 'current' ? current.id : pathname.split('/').at(-1);
      const deleted = db.prepare('DELETE FROM sessions WHERE id=? AND account_id=?').run(id, current.account_id);
      if (!deleted.changes) fail(404, 'This sign-in is no longer available.');
      if (id === current.id) cookie(req, res, '', 0);
      send(res, 200, {ok: true});
    } else if (pathname === '/api/v1/accounts/current' && req.method === 'DELETE') {
      if (!(req.headers['content-type'] || '').startsWith('application/json')) fail(415, 'Send a JSON request.');
      const b = await body(req);
      if (typeof b.password !== 'string' || !b.password) fail(400, 'Enter your password to delete this account.');
      const account = db.prepare('SELECT * FROM accounts WHERE id=?').get(current.account_id);
      if (!account || !(await verifyPassword(b.password, account.password_hash))) fail(401, 'The password is incorrect.');
      const now = Date.now();
      db.exec('BEGIN IMMEDIATE');
      try {
        const mRows = db.prepare("SELECT family_id FROM memberships WHERE account_id=? AND role='parent' AND status='active' UNION SELECT id AS family_id FROM families WHERE parent_account_id=?").all(current.account_id, current.account_id);
        for (const r of mRows) {
          const otherParent = db.prepare("SELECT account_id FROM memberships WHERE family_id=? AND role='parent' AND status='active' AND account_id IS NOT NULL AND account_id!=? LIMIT 1").get(r.family_id, current.account_id);
          if (otherParent) {
            db.prepare('UPDATE families SET parent_account_id=? WHERE id=? AND parent_account_id=?').run(otherParent.account_id, r.family_id, current.account_id);
          } else {
            db.prepare('DELETE FROM events WHERE family=?').run(r.family_id);
            db.prepare('DELETE FROM families WHERE id=?').run(r.family_id);
          }
        }
        const primaryFid = mRows[0]?.family_id || null;
        db.prepare('INSERT INTO lifecycle_requests VALUES (?,?,?,?,?,?,?,?,?,?)').run(secret().slice(0, 22), primaryFid, current.account_id, 'parent', 'delete_account', 'completed', null, now, null, null);
        db.prepare('INSERT INTO audit_events VALUES (?,?,?,?,?,?,?)').run(secret().slice(0, 22), primaryFid, current.account_id, 'parent', 'ACCOUNT_DELETED', primaryFid ? 'with_family' : 'no_family', now);
        db.prepare('DELETE FROM accounts WHERE id=?').run(current.account_id);
        db.exec('COMMIT');
      } catch (error) {db.exec('ROLLBACK'); throw error;}
      cookie(req, res, '', 0);
      send(res, 200, {ok: true});
    } else if (pathname === '/api/v1/accounts/current/verify-guardian' && req.method === 'POST') {
      if (!(req.headers['content-type'] || '').startsWith('application/json')) fail(415, 'Send a JSON request.');
      const b = await body(req);
      const result = await guardian.verify(current, b);
      send(res, 200, result);
    } else send(res, 404, {error: 'Endpoint not found.'});
    return true;
  }
  return {handle, session, protect, me};
}
