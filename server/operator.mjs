import {randomBytes, timingSafeEqual} from 'node:crypto';

const uid = () => randomBytes(16).toString('base64url');
const fail = (status, message) => {throw Object.assign(new Error(message), {status});};

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const first = Buffer.from(a), second = Buffer.from(b);
  return first.length === second.length && timingSafeEqual(first, second);
}

/**
 * Separate operator diagnostics & redacted support metadata module (P-14).
 * Operator authentication uses KAVACH_OPERATOR_TOKEN (>=24 chars) and never grants family-content access.
 */
export function createOperator(db, {send, rate}) {
  const startedAt = Date.now();

  function authenticate(req) {
    const configured = process.env.KAVACH_OPERATOR_TOKEN || '';
    if (configured.length < 24) {
      fail(503, 'Operator diagnostics are disabled. Configure KAVACH_OPERATOR_TOKEN (at least 24 characters).');
    }
    const raw = req.headers.authorization?.replace(/^Bearer /, '') || '';
    if (!raw || !safeEqual(raw, configured)) {
      fail(401, 'Valid operator credentials are required.');
    }
  }

  async function handle(req, res, url) {
    const pathname = url.pathname;
    if (!pathname.startsWith('/api/v1/operator/')) return false;
    rate(`operator:${req.socket.remoteAddress}`, 30);
    authenticate(req);

    if (pathname === '/api/v1/operator/health' && req.method === 'GET') {
      const schemaVersion = db.prepare('SELECT COALESCE(MAX(version),0) AS v FROM schema_migrations').get().v;
      const counts = {
        accounts: db.prepare('SELECT COUNT(*) AS n FROM accounts').get().n,
        families: db.prepare('SELECT COUNT(*) AS n FROM families').get().n,
        teens: db.prepare('SELECT COUNT(*) AS n FROM teen_states').get().n,
        activeDevices: db.prepare('SELECT COUNT(*) AS n FROM devices WHERE revoked_at IS NULL').get().n,
        pendingOutbox: db.prepare("SELECT COUNT(*) AS n FROM notification_outbox WHERE state='pending'").get().n,
        activeSessions: db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE expires>?').get(Date.now()).n
      };
      return send(res, 200, {
        ok: true,
        schemaVersion,
        uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
        counts
      }), true;
    }

    const famMatch = pathname.match(/^\/api\/v1\/operator\/families\/([a-zA-Z0-9_-]{4,40})$/);
    if (famMatch && req.method === 'GET') {
      const f = db.prepare('SELECT id, lifecycle_state, created FROM families WHERE id=?').get(famMatch[1]);
      if (!f) fail(404, 'Family record not found.');
      const now = Date.now();
      const memberCount = db.prepare("SELECT COUNT(*) AS n FROM memberships WHERE family_id=? AND status='active'").get(f.id).n;
      const teenCount = db.prepare('SELECT COUNT(*) AS n FROM teen_states WHERE family_id=?').get(f.id).n;
      const activeDeviceCount = db.prepare('SELECT COUNT(*) AS n FROM devices WHERE family_id=? AND revoked_at IS NULL').get(f.id).n;
      const latestRevision = db.prepare('SELECT COALESCE(MAX(revision),1) AS r FROM teen_states WHERE family_id=?').get(f.id).r;
      const lastAuditAt = db.prepare('SELECT MAX(created) AS t FROM audit_events WHERE family_id=?').get(f.id).t;
      // Record every operator metadata inspection for family/service transparency.
      db.prepare('INSERT INTO audit_events (id, family_id, account_id, actor_role, action, reason, created) VALUES (?,?,?,?,?,?,?)')
        .run(uid(), f.id, null, 'operator', 'OPERATOR_METADATA_LOOKUP', 'support_check', now);
      return send(res, 200, {
        familyId: f.id,
        lifecycleState: f.lifecycle_state,
        memberCount,
        teenCount,
        activeDeviceCount,
        latestRevision,
        lastAuditAt,
        created: f.created
      }), true;
    }

    if (pathname === '/api/v1/operator/audit' && req.method === 'GET') {
      const rows = db.prepare('SELECT id, family_id, actor_role, action, reason, created FROM audit_events ORDER BY created DESC LIMIT 50').all();
      return send(res, 200, {
        events: rows.map(r => ({
          id: r.id,
          familyId: r.family_id,
          actorRole: r.actor_role,
          action: r.action,
          reason: r.reason,
          created: r.created
        }))
      }), true;
    }

    send(res, 404, {error: 'Operator endpoint not found.'});
    return true;
  }

  return {handle};
}

