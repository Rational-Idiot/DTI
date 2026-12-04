import {randomBytes, createHash, randomInt} from 'node:crypto';
import {deliverPush} from './push.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(32).toString('base64url');
const uid = () => randomBytes(16).toString('base64url');
const fail = (status, message, code) => {
  throw Object.assign(new Error(message), {status, ...(code ? {code} : {})});
};

const ACTION_LABELS = {
  FAMILY_CREATED: 'Family space started',
  FAMILY_PAIRED: 'Parent and teen devices connected',
  INVITE_ISSUED: 'Invitation code created',
  INVITE_CANCELLED: 'Invitation code cancelled',
  PARENT_JOINED: 'Second parent joined family',
  TEEN_ADDED: 'Additional teen connected',
  MEMBER_REMOVED: 'Family member removed',
  DEVICE_BOUND: 'Teen device connected',
  DEVICE_REPLACED: 'Replacement teen device connected',
  DEVICE_REVOKED: 'Teen device revoked',
  POLICY_UPDATED: 'Sharing settings updated',
  APPROVAL_RECORDED: 'Agreement approval updated',
  PARTICIPATION_PAUSED: 'Safety checks paused',
  PARTICIPATION_RESUMED: 'Safety checks resumed',
  SUMMARIES_DELETED: 'Shared safety summaries deleted',
  EXPORT_CREATED: 'Generic summary export created',
  FAMILY_DELETED: 'Family connection deleted',
  ACCOUNT_DELETED: 'Parent account deleted',
  OPERATOR_METADATA_LOOKUP: 'Support metadata checked by operator'
};

export function createPlatform(db, {accounts, body, send, rate, analyze, retention, push = deliverPush}) {
  const streams = new Map();
  function emitFamilyUpdate(familyId, type, extra = {}) {
    const subs = streams.get(familyId);
    if (!subs?.size) return;
    const msg = `event: family_update\ndata: ${JSON.stringify({type, timestamp: Date.now(), ...extra})}\n\n`;
    for (const res of subs) {
      try {res.write(msg);} catch {subs.delete(res);}
      if (type === 'family_deleted') {
        try {res.end();} catch {}
      }
    }
    if (type === 'family_deleted') streams.delete(familyId);
  }
  function closeStreams() {
    for (const subs of streams.values()) {
      for (const res of subs) {try {res.end();} catch {}}
    }
    streams.clear();
  }
  const clean = () => {
    const now = Date.now();
    db.prepare('DELETE FROM events WHERE created < ?').run(now - retention);
    db.prepare('DELETE FROM check_attempts WHERE lease_expires < ?').run(now - 86400000);
    db.prepare("UPDATE lifecycle_requests SET state='expired', payload=NULL WHERE expires IS NOT NULL AND expires <= ? AND state='completed'").run(now);
  };

  function audit(familyId, accountId, actorRole, action, reason = null) {
    db.prepare('INSERT INTO audit_events (id, family_id, account_id, actor_role, action, reason, created) VALUES (?,?,?,?,?,?,?)')
      .run(uid(), familyId || null, accountId || null, actorRole, action, reason, Date.now());
  }

  function resolvePrincipal(req, {requireFamily = true, targetFamilyId = null} = {}) {
    const raw = req.headers.authorization?.replace(/^Bearer /, '') || '';
    if (!raw) {
      const current = accounts.session(req);
      if (!['GET', 'HEAD'].includes(req.method)) accounts.protect(req, current);
      let family = null;
      if (targetFamilyId) {
        family = db.prepare(`SELECT f.* FROM families f LEFT JOIN memberships m ON m.family_id=f.id AND m.account_id=? AND m.role='parent' AND m.status='active'
          WHERE f.id=? AND (f.parent_account_id=? OR m.id IS NOT NULL)`).get(current.account_id, targetFamilyId, current.account_id);
      } else {
        family = db.prepare(`SELECT f.* FROM families f LEFT JOIN memberships m ON m.family_id=f.id AND m.account_id=? AND m.role='parent' AND m.status='active'
          WHERE f.parent_account_id=? OR m.id IS NOT NULL ORDER BY f.created ASC LIMIT 1`).get(current.account_id, current.account_id);
      }
      if (requireFamily && !family) fail(404, 'Connect your family first.');
      return {role: 'parent', account: current, family: family || null, device: null, teenId: null, authType: 'cookie'};
    }
    const h = hash(raw);
    const device = db.prepare('SELECT * FROM devices WHERE token_hash=?').get(h);
    if (device) {
      if (device.revoked_at) fail(401, 'This device session was revoked. Reconnect on the teen’s phone.', 'DEVICE_REVOKED');
      const family = db.prepare('SELECT * FROM families WHERE id=?').get(device.family_id);
      if (!family) fail(401, 'This session is no longer valid.');
      db.prepare('UPDATE devices SET last_seen=? WHERE id=?').run(Date.now(), device.id);
      return {role: 'child', account: null, family, device, teenId: device.teen_id || family.id, authType: 'bearer'};
    }
    const family = db.prepare('SELECT * FROM families WHERE child_hash = ? OR parent_hash = ?').get(h, h);
    if (!family) fail(401, 'This session is no longer valid.');
    const role = family.child_hash === h ? 'child' : 'parent';
    return {role, account: null, family, device: null, teenId: role === 'child' ? family.id : null, authType: 'bearer'};
  }

  function assertFamily(principal, familyId) {
    if (!principal.family || principal.family.id !== familyId) fail(404, 'Family not found.');
  }

  function assertRole(principal, role, message) {
    if (principal.role !== role) fail(403, message);
  }

  function resolveTeen(principal, teenId) {
    const teen = db.prepare('SELECT * FROM teen_states WHERE teen_id=?').get(teenId);
    if (!teen || !principal.family || teen.family_id !== principal.family.id) fail(404, 'Teen profile not found.');
    if (principal.role === 'child' && principal.teenId && principal.teenId !== teen.teen_id) {
      fail(404, 'Teen profile not found.');
    }
    return teen;
  }

  function summarizeEvent(row) {
    const payload = JSON.parse(row.payload);
    return {
      ...payload,
      id: row.id,
      teenId: row.teen_id || row.family,
      created: row.created,
      reviewVersion: row.review_version ?? 1,
      reviewUpdated: row.review_updated ?? null
    };
  }

  function dispatchOutbox(familyId, role) {
    const now = Date.now();
    const sub = db.prepare('SELECT * FROM notification_subscriptions WHERE family_id=? AND recipient_role=? AND revoked_at IS NULL ORDER BY updated DESC LIMIT 1')
      .get(familyId, role);
    if (sub && sub.enabled && sub.channel !== 'in_app') return;
    const pending = db.prepare("SELECT * FROM notification_outbox WHERE family_id=? AND recipient_role=? AND state='pending' AND next_retry <= ?")
      .all(familyId, role, now);
    for (const item of pending) {
      if (!sub || !sub.enabled) {
        db.prepare("UPDATE notification_outbox SET state='cancelled' WHERE id=?").run(item.id);
        continue;
      }
      const exists = db.prepare('SELECT id FROM events WHERE id=? AND family=?').get(item.summary_id, familyId);
      if (!exists) {
        db.prepare("UPDATE notification_outbox SET state='cancelled' WHERE id=?").run(item.id);
        continue;
      }
      db.prepare("UPDATE notification_outbox SET state='delivered', delivered_at=?, attempts=attempts+1 WHERE id=?").run(now, item.id);
    }
  }

  async function dispatchExternalOutbox(familyId, role) {
    const now = Date.now();
    const sub = db.prepare('SELECT * FROM notification_subscriptions WHERE family_id=? AND recipient_role=? AND revoked_at IS NULL ORDER BY updated DESC LIMIT 1')
      .get(familyId, role);
    if (!sub || !sub.enabled || sub.channel === 'in_app') {
      dispatchOutbox(familyId, role);
      return;
    }
    const pending = db.prepare("SELECT * FROM notification_outbox WHERE family_id=? AND recipient_role=? AND state='pending' AND next_retry <= ?")
      .all(familyId, role, now);
    for (const item of pending) {
      const exists = db.prepare('SELECT id FROM events WHERE id=? AND family=?').get(item.summary_id, familyId);
      if (!exists) {
        db.prepare("UPDATE notification_outbox SET state='cancelled' WHERE id=?").run(item.id);
        continue;
      }
      const res = await push({subscription: sub, item}).catch(() => ({delivered: false, retryable: true}));
      if (res.delivered) {
        db.prepare("UPDATE notification_outbox SET state='delivered', delivered_at=?, attempts=attempts+1 WHERE id=?").run(Date.now(), item.id);
      } else {
        const nextAttempts = item.attempts + 1;
        if (!res.retryable || nextAttempts >= 3) {
          db.prepare("UPDATE notification_outbox SET state='failed', attempts=? WHERE id=?").run(nextAttempts, item.id);
        } else {
          db.prepare('UPDATE notification_outbox SET attempts=?, next_retry=? WHERE id=?').run(nextAttempts, Date.now() + nextAttempts * 30000, item.id);
        }
      }
    }
  }

  function getDeviceStatusForTeen(teenId, now = Date.now()) {
    const activeDevice = db.prepare('SELECT id FROM devices WHERE (teen_id=? OR (teen_id IS NULL AND family_id=?)) AND revoked_at IS NULL ORDER BY created DESC LIMIT 1')
      .get(teenId, teenId);
    if (!activeDevice) return null;
    const statusRow = db.prepare('SELECT * FROM device_statuses WHERE device_id=?').get(activeDevice.id);
    if (!statusRow) return null;
    return {
      deviceId: statusRow.device_id,
      statusVersion: statusRow.status_version,
      accessibilityEnabled: !!statusRow.accessibility_enabled,
      notificationsEnabled: !!statusRow.notifications_enabled,
      queuedCount: statusRow.queued_count,
      reasonCode: statusRow.reason_code,
      observedAt: statusRow.observed_at,
      receivedAt: statusRow.received_at,
      stale: (now - statusRow.received_at) > 5 * 60000
    };
  }

  function familyState(f, role, selectedTeenId = null) {
    clean();
    const now = Date.now();
    const teenRows = db.prepare('SELECT * FROM teen_states WHERE family_id=? ORDER BY created ASC, rowid ASC').all(f.id);
    const focusTeenId = role === 'child'
      ? (selectedTeenId || f.id)
      : (selectedTeenId && teenRows.some(t => t.teen_id === selectedTeenId) ? selectedTeenId : (teenRows[0]?.teen_id || f.id));
    const focusTeen = teenRows.find(t => t.teen_id === focusTeenId) || {
      teen_id: f.id, family_id: f.id, label: 'Teen', age: f.age, policy: f.policy, revision: f.revision,
      child_ok: f.child_ok, parent_ok: f.parent_ok, paused: f.paused, state_version: f.state_version ?? 1, data_generation: f.data_generation ?? 1
    };

    const devices = db.prepare('SELECT id, teen_id, member_role, platform, label, generation, created, last_seen, revoked_at FROM devices WHERE family_id=? ORDER BY created DESC')
      .all(f.id)
      .map(d => ({
        id: d.id,
        teenId: d.teen_id || f.id,
        role: d.member_role,
        platform: d.platform,
        label: d.label,
        generation: d.generation,
        created: d.created,
        lastSeen: d.last_seen,
        revoked: !!d.revoked_at,
        revokedAt: d.revoked_at
      }));
    const activeDevicesForFocus = devices.filter(d => !d.revoked && d.teenId === focusTeen.teen_id);
    const activeDevice = activeDevicesForFocus[0] || devices.find(d => !d.revoked) || null;
    const deviceStatus = getDeviceStatusForTeen(focusTeen.teen_id, now);
    const activeInvites = db.prepare('SELECT id, intended_role, purpose, target_teen_id, code_hint, created, expires FROM invitations WHERE family_id=? AND used_at IS NULL AND revoked_at IS NULL AND expires > ? ORDER BY created DESC')
      .all(f.id, now)
      .map(inv => ({
        id: inv.id,
        intendedRole: inv.intended_role,
        purpose: inv.purpose,
        targetTeenId: inv.target_teen_id || null,
        codeHint: inv.code_hint,
        created: inv.created,
        expires: inv.expires
      }));
    const activeInvite = activeInvites.find(i => i.intendedRole === 'teen') || activeInvites[0] || null;
    const members = db.prepare(`SELECT m.id, m.role, m.label, m.age_band, m.account_id, m.created, a.username
      FROM memberships m LEFT JOIN accounts a ON a.id=m.account_id
      WHERE m.family_id=? AND m.status='active' ORDER BY m.created ASC, m.rowid ASC`)
      .all(f.id)
      .map(m => ({
        id: m.id,
        role: m.role,
        label: m.label || (m.role === 'parent' ? 'Parent' : 'Teen'),
        username: m.username || null,
        ageBand: m.age_band || null,
        created: m.created
      }));
    const parentUser = f.parent_account_id
      ? db.prepare('SELECT username FROM accounts WHERE id=?').get(f.parent_account_id)?.username || null
      : null;
    const sub = db.prepare('SELECT enabled, updated FROM notification_subscriptions WHERE family_id=? AND recipient_role=? AND revoked_at IS NULL ORDER BY updated DESC LIMIT 1')
      .get(f.id, role);
    if (sub?.enabled) dispatchOutbox(f.id, role);
    const unreadNotifications = db.prepare("SELECT COUNT(*) AS n FROM notification_outbox WHERE family_id=? AND recipient_role=? AND state='delivered'")
      .get(f.id, role).n;

    const parentPaired = !!(f.parent_hash || f.parent_account_id || members.some(m => m.role === 'parent'));
    const teenConnected = !!(f.child_hash || devices.some(d => !d.revoked));
    const focusTeenConnected = focusTeen.teen_id === f.id
      ? !!(f.child_hash || activeDevicesForFocus.length)
      : activeDevicesForFocus.length > 0;

    const eventRows = teenRows.length > 1 || role === 'child'
      ? db.prepare('SELECT id, family, teen_id, created, payload, review_version, review_updated FROM events WHERE family=? AND (teen_id=? OR (teen_id IS NULL AND ?=?)) ORDER BY created DESC LIMIT 100')
        .all(f.id, focusTeen.teen_id, focusTeen.teen_id, f.id)
      : db.prepare('SELECT id, family, teen_id, created, payload, review_version, review_updated FROM events WHERE family=? ORDER BY created DESC LIMIT 100')
        .all(f.id);

    const teens = teenRows.map(t => {
      const tDevices = devices.filter(d => !d.revoked && d.teenId === t.teen_id);
      const tConnected = t.teen_id === f.id ? !!(f.child_hash || tDevices.length) : tDevices.length > 0;
      return {
        teenId: t.teen_id,
        label: t.label,
        age: t.age,
        policy: JSON.parse(t.policy),
        revision: t.revision,
        childApproved: !!t.child_ok,
        parentApproved: !!t.parent_ok,
        paused: !!t.paused,
        connected: tConnected,
        active: !!(t.child_ok && t.parent_ok && !t.paused && parentPaired && tConnected),
        stateVersion: t.state_version ?? 1,
        dataGeneration: t.data_generation ?? 1,
        deviceStatus: getDeviceStatusForTeen(t.teen_id, now)
      };
    });

    return {
      id: f.id,
      activeTeenId: focusTeen.teen_id,
      role,
      age: focusTeen.age,
      parentPaired,
      teenConnected,
      parentUsername: parentUser,
      members,
      teens,
      policy: JSON.parse(focusTeen.policy),
      revision: focusTeen.revision,
      stateVersion: focusTeen.state_version ?? 1,
      dataGeneration: focusTeen.data_generation ?? 1,
      childApproved: !!focusTeen.child_ok,
      parentApproved: !!focusTeen.parent_ok,
      paused: !!focusTeen.paused,
      active: !!(focusTeen.child_ok && focusTeen.parent_ok && !focusTeen.paused && parentPaired && focusTeenConnected),
      devices,
      activeDeviceId: activeDevice?.id || null,
      deviceStatus,
      activeInvitation: activeInvite,
      activeInvitations: activeInvites,
      notificationsEnabled: !!sub?.enabled,
      unreadNotifications,
      events: eventRows.map(summarizeEvent)
    };
  }

  function updatePolicy(f, role, accountId, {revision, cloudAnalysis, visualAnalysis, teenId = null}) {
    const tid = teenId || f.id;
    const teen = db.prepare('SELECT * FROM teen_states WHERE teen_id=? AND family_id=?').get(tid, f.id);
    const curRev = teen ? teen.revision : f.revision;
    if (revision !== curRev) fail(409, 'The agreement changed. Refresh and review it again.', 'AGREEMENT_REVISION_CHANGED');
    const policyObj = {shareUncertain: true, visualAnalysis: visualAnalysis === true, cloudAnalysis: cloudAnalysis === true};
    const nextRevision = curRev + 1;
    const now = Date.now();
    db.exec('BEGIN IMMEDIATE');
    try {
      const updated = db.prepare('UPDATE teen_states SET policy=?, revision=?, child_ok=0, parent_ok=0, state_version=state_version+1 WHERE teen_id=? AND family_id=? AND revision=?')
        .run(JSON.stringify(policyObj), nextRevision, tid, f.id, curRev);
      if (!updated.changes) fail(409, 'The agreement changed. Refresh and review it again.', 'AGREEMENT_REVISION_CHANGED');
      if (tid === f.id) {
        db.prepare('UPDATE families SET policy=?, revision=?, child_ok=0, parent_ok=0, state_version=state_version+1 WHERE id=?')
          .run(JSON.stringify(policyObj), nextRevision, f.id);
      }
      db.prepare('INSERT OR IGNORE INTO agreement_revisions (id, family_id, revision, policy, disclosure_version, created, created_by, teen_id) VALUES (?,?,?,?,?,?,?,?)')
        .run(uid(), f.id, nextRevision, JSON.stringify(policyObj), 'v1', now, role, tid);
      audit(f.id, accountId, role, 'POLICY_UPDATED', `rev_${nextRevision}`);
      db.exec('COMMIT');
    } catch (error) {db.exec('ROLLBACK'); throw error;}
    emitFamilyUpdate(f.id, 'policy_updated', {teenId: tid, revision: nextRevision});
    return db.prepare('SELECT * FROM families WHERE id=?').get(f.id);
  }

  function recordApproval(f, role, accountId, {revision, approve, teenId = null}) {
    const tid = teenId || f.id;
    const teen = db.prepare('SELECT * FROM teen_states WHERE teen_id=? AND family_id=?').get(tid, f.id);
    const curRev = teen ? teen.revision : f.revision;
    if (revision !== curRev) fail(409, 'The agreement changed. Refresh and review it again.', 'AGREEMENT_REVISION_CHANGED');
    if (approve !== true && approve !== false) fail(400, 'Choose approve or revoke.');
    const now = Date.now();
    db.exec('BEGIN IMMEDIATE');
    try {
      const col = role === 'child' ? 'child_ok' : 'parent_ok';
      const updated = db.prepare(`UPDATE teen_states SET ${col}=?, state_version=state_version+1 WHERE teen_id=? AND family_id=? AND revision=?`)
        .run(approve ? 1 : 0, tid, f.id, curRev);
      if (!updated.changes) fail(409, 'The agreement changed. Refresh and review it again.', 'AGREEMENT_REVISION_CHANGED');
      if (tid === f.id) {
        db.prepare(`UPDATE families SET ${col}=?, state_version=state_version+1 WHERE id=?`).run(approve ? 1 : 0, f.id);
      }
      db.prepare(`INSERT INTO approvals (id, family_id, teen_id, revision, role, actor_id, approved, updated) VALUES (?,?,?,?,?,?,?,?)
        ON CONFLICT(family_id, teen_id, revision, role) DO UPDATE SET approved=excluded.approved, actor_id=excluded.actor_id, updated=excluded.updated`)
        .run(uid(), f.id, tid, curRev, role, accountId || null, approve ? 1 : 0, now);
      audit(f.id, accountId, role, 'APPROVAL_RECORDED', approve ? `approved_rev_${curRev}` : `withdrawn_rev_${curRev}`);
      db.exec('COMMIT');
    } catch (error) {db.exec('ROLLBACK'); throw error;}
    emitFamilyUpdate(f.id, 'approval_updated', {teenId: tid, revision: curRev});
    return db.prepare('SELECT * FROM families WHERE id=?').get(f.id);
  }

  function updatePause(f, role, accountId, {paused, expectedStateVersion, teenId = null}) {
    const tid = teenId || f.id;
    const teen = db.prepare('SELECT * FROM teen_states WHERE teen_id=? AND family_id=?').get(tid, f.id);
    const curVer = teen ? teen.state_version : (f.state_version ?? 1);
    if (typeof paused !== 'boolean') fail(400, 'Specify whether checks are paused.');
    if (expectedStateVersion !== undefined && expectedStateVersion !== curVer) {
      fail(409, 'Participation state changed elsewhere. Refresh and try again.', 'STATE_VERSION_CONFLICT');
    }
    db.exec('BEGIN IMMEDIATE');
    try {
      const sql = expectedStateVersion !== undefined
        ? 'UPDATE teen_states SET paused=?, state_version=state_version+1 WHERE teen_id=? AND family_id=? AND state_version=?'
        : 'UPDATE teen_states SET paused=?, state_version=state_version+1 WHERE teen_id=? AND family_id=?';
      const args = expectedStateVersion !== undefined ? [paused ? 1 : 0, tid, f.id, expectedStateVersion] : [paused ? 1 : 0, tid, f.id];
      const updated = db.prepare(sql).run(...args);
      if (!updated.changes) fail(409, 'Participation state changed elsewhere. Refresh and try again.', 'STATE_VERSION_CONFLICT');
      if (tid === f.id) {
        db.prepare('UPDATE families SET paused=?, state_version=state_version+1 WHERE id=?').run(paused ? 1 : 0, f.id);
      }
      audit(f.id, accountId, role, paused ? 'PARTICIPATION_PAUSED' : 'PARTICIPATION_RESUMED', null);
      db.exec('COMMIT');
    } catch (error) {db.exec('ROLLBACK'); throw error;}
    emitFamilyUpdate(f.id, 'participation_updated', {teenId: tid, paused});
    return db.prepare('SELECT * FROM families WHERE id=?').get(f.id);
  }

  function reviewSummary(f, role, accountId, summaryId, {reviewed, expectedVersion, teenId = null}) {
    if (role !== 'parent') fail(403, 'Only the paired parent can mark a summary as reviewed.');
    if (typeof reviewed !== 'boolean') fail(400, 'Choose whether this summary has been reviewed.');
    const row = teenId
      ? db.prepare('SELECT id, family, teen_id, created, payload, review_version, review_updated FROM events WHERE id=? AND family=? AND (teen_id=? OR (teen_id IS NULL AND ?=?))').get(summaryId, f.id, teenId, teenId, f.id)
      : db.prepare('SELECT id, family, teen_id, created, payload, review_version, review_updated FROM events WHERE id=? AND family=?').get(summaryId, f.id);
    if (!row) fail(404, 'This summary is no longer available.');
    const currentVersion = row.review_version ?? 1;
    if (expectedVersion !== undefined && expectedVersion !== currentVersion) {
      return {conflict: true, current: summarizeEvent(row)};
    }
    const now = Date.now();
    const nextVersion = currentVersion + 1;
    const eventPayload = {...JSON.parse(row.payload), status: reviewed ? 'reviewed' : 'new'};
    db.exec('BEGIN IMMEDIATE');
    try {
      const updated = db.prepare('UPDATE events SET payload=?, review_version=?, review_updated=?, review_actor=? WHERE id=? AND family=? AND review_version=?')
        .run(JSON.stringify(eventPayload), nextVersion, now, accountId || 'parent', summaryId, f.id, currentVersion);
      if (!updated.changes) {
        db.exec('ROLLBACK');
        const latest = db.prepare('SELECT id, family, teen_id, created, payload, review_version, review_updated FROM events WHERE id=? AND family=?').get(summaryId, f.id);
        return latest ? {conflict: true, current: summarizeEvent(latest)} : fail(404, 'This summary is no longer available.');
      }
      db.exec('COMMIT');
    } catch (error) {db.exec('ROLLBACK'); throw error;}
    emitFamilyUpdate(f.id, 'review_updated', {summaryId, status: reviewed ? 'reviewed' : 'new'});
    return {conflict: false, event: summarizeEvent(db.prepare('SELECT id, family, teen_id, created, payload, review_version, review_updated FROM events WHERE id=? AND family=?').get(summaryId, f.id))};
  }

  async function submitCheck({family: f, device, role, teenId, body: b}) {
    if (role !== 'child') fail(403, 'Analysis can only be submitted from the teen session.');
    const tid = teenId || device?.teen_id || f.id;
    const teen = db.prepare('SELECT * FROM teen_states WHERE teen_id=? AND family_id=?').get(tid, f.id);
    const cur = teen || {teen_id: f.id, policy: f.policy, revision: f.revision, child_ok: f.child_ok, parent_ok: f.parent_ok, paused: f.paused, data_generation: f.data_generation ?? 1};
    if (!cur.child_ok || !cur.parent_ok || cur.paused) fail(403, 'Both people must approve the current agreement and protection must be unpaused.');
    if (b.expectedRevision !== undefined && b.expectedRevision !== cur.revision) fail(409, 'The agreement changed. Refresh and review it again.', 'AGREEMENT_REVISION_CHANGED');
    if (b.expectedGeneration !== undefined && b.expectedGeneration !== (cur.data_generation ?? 1)) fail(409, 'Family summaries were reset. Refresh and retry.', 'DATA_GENERATION_CHANGED');
    rate(`analysis:${f.id}`, 12);
    const policy = JSON.parse(cur.policy);
    if (typeof b.text !== 'string' || b.text.length > 12000) fail(400, 'Text must be a string under 12,000 characters.');
    if (!b.text.trim() && !b.image) fail(400, 'Add text or an image to check.');
    if (b.image && (!policy.visualAnalysis || !['image/png', 'image/jpeg', 'image/webp'].includes(b.image.mimeType) || typeof b.image.data !== 'string' || b.image.data.length > 2000000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b.image.data))) {
      fail(400, 'Image analysis needs shared permission and a supported image under 1.5 MB.');
    }
    if (process.env.GEMINI_API_KEY && !policy.cloudAnalysis) fail(403, 'Both people must agree to cloud processing before using the configured cloud model.');

    const requestId = typeof b.requestId === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(b.requestId) ? b.requestId : token();
    const existing = db.prepare('SELECT id, family, teen_id, created, payload, review_version, review_updated FROM events WHERE family=? AND request_id=?').get(f.id, requestId);
    if (existing) return summarizeEvent(existing);

    const now = Date.now();
    const generation = cur.data_generation ?? 1;
    db.exec('BEGIN IMMEDIATE');
    try {
      const attempt = db.prepare('SELECT * FROM check_attempts WHERE family_id=? AND request_id=?').get(f.id, requestId);
      if (attempt && attempt.state === 'processing' && attempt.lease_expires > now) {
        fail(409, 'This check is already in progress. Retry shortly.', 'CHECK_IN_PROGRESS');
      }
      db.prepare(`INSERT INTO check_attempts (family_id, request_id, device_id, revision, data_generation, state, lease_expires, summary_id, created, teen_id)
        VALUES (?,?,?,?,?,'processing',?,NULL,?,?)
        ON CONFLICT(family_id, request_id) DO UPDATE SET device_id=excluded.device_id, revision=excluded.revision, data_generation=excluded.data_generation, state='processing', lease_expires=excluded.lease_expires, summary_id=NULL, teen_id=excluded.teen_id`)
        .run(f.id, requestId, device?.id || null, cur.revision, generation, now + 35000, now, tid);
      db.exec('COMMIT');
    } catch (error) {db.exec('ROLLBACK'); throw error;}

    let result;
    try {
      result = await analyze({text: b.text, image: b.image});
    } catch (error) {
      db.prepare("UPDATE check_attempts SET state='discarded' WHERE family_id=? AND request_id=?").run(f.id, requestId);
      throw error;
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      const latestFam = db.prepare('SELECT * FROM families WHERE id=?').get(f.id);
      const latestTeen = db.prepare('SELECT * FROM teen_states WHERE teen_id=? AND family_id=?').get(tid, f.id);
      const latestDevice = device ? db.prepare('SELECT * FROM devices WHERE id=?').get(device.id) : null;
      if (!latestFam || !latestTeen || (device && (!latestDevice || latestDevice.revoked_at)) || latestTeen.revision !== cur.revision || (latestTeen.data_generation ?? 1) !== generation || !latestTeen.child_ok || !latestTeen.parent_ok || latestTeen.paused) {
        db.prepare("UPDATE check_attempts SET state='discarded' WHERE family_id=? AND request_id=?").run(f.id, requestId);
        db.exec('COMMIT');
        fail(403, 'Permission or family state changed during analysis. The result was discarded.', 'PERMISSION_CHANGED');
      }
      const event = {...result, id: token().slice(0, 16), created: Date.now(), source: b.image ? 'Screen image' : 'Screen text', status: 'new', requestId};
      // Privacy boundary: only fixed generic guidance and classifications reach disk or parents.
      event.signals = [];
      db.prepare('INSERT OR IGNORE INTO events (id, family, created, payload, request_id, review_version, teen_id) VALUES (?,?,?,?,?,1,?)')
        .run(event.id, f.id, event.created, JSON.stringify(event), requestId, tid);
      const saved = db.prepare('SELECT id, family, teen_id, created, payload, review_version, review_updated FROM events WHERE family=? AND request_id=?').get(f.id, requestId);
      db.prepare("UPDATE check_attempts SET state='committed', summary_id=? WHERE family_id=? AND request_id=?").run(saved.id, f.id, requestId);
      if (event.category !== 'clear') {
        const sub = db.prepare('SELECT enabled FROM notification_subscriptions WHERE family_id=? AND recipient_role=? AND revoked_at IS NULL ORDER BY updated DESC LIMIT 1')
          .get(f.id, 'parent');
        if (sub?.enabled) {
          db.prepare('INSERT OR IGNORE INTO notification_outbox (id, family_id, summary_id, recipient_role, event_type, message, state, attempts, next_retry, created) VALUES (?,?,?,?,?,?,?,?,?,?)')
            .run(uid(), f.id, saved.id, 'parent', 'SUMMARY_READY', 'A family summary is ready', 'pending', 0, Date.now(), Date.now());
        }
      }
      db.exec('COMMIT');
      dispatchExternalOutbox(f.id, 'parent').catch(() => {});
      emitFamilyUpdate(f.id, 'summary_committed', {teenId: tid, summaryId: saved.id});
      return summarizeEvent(saved);
    } catch (error) {
      try {db.exec('ROLLBACK');} catch {}
      throw error;
    }
  }

  function deleteSummaries(f, role, accountId, teenId = null) {
    const now = Date.now();
    const reqId = uid();
    db.exec('BEGIN IMMEDIATE');
    try {
      if (teenId) {
        db.prepare('DELETE FROM events WHERE family=? AND (teen_id=? OR (teen_id IS NULL AND ?=?))').run(f.id, teenId, teenId, f.id);
        db.prepare("UPDATE notification_outbox SET state='cancelled' WHERE family_id=? AND state IN ('pending','delivered') AND summary_id NOT IN (SELECT id FROM events WHERE family=?)").run(f.id, f.id);
        db.prepare('UPDATE teen_states SET data_generation=data_generation+1, state_version=state_version+1 WHERE teen_id=? AND family_id=?').run(teenId, f.id);
        if (teenId === f.id) db.prepare('UPDATE families SET data_generation=data_generation+1, state_version=state_version+1 WHERE id=?').run(f.id);
      } else {
        db.prepare('DELETE FROM events WHERE family=?').run(f.id);
        db.prepare("UPDATE notification_outbox SET state='cancelled' WHERE family_id=? AND state IN ('pending','delivered')").run(f.id);
        db.prepare('UPDATE teen_states SET data_generation=data_generation+1, state_version=state_version+1 WHERE family_id=?').run(f.id);
        db.prepare('UPDATE families SET data_generation=data_generation+1, state_version=state_version+1 WHERE id=?').run(f.id);
      }
      db.prepare('INSERT INTO lifecycle_requests VALUES (?,?,?,?,?,?,?,?,?,?)').run(reqId, f.id, accountId || null, role, 'delete_summaries', 'completed', null, now, null, teenId);
      audit(f.id, accountId, role, 'SUMMARIES_DELETED', null);
      db.exec('COMMIT');
    } catch (error) {db.exec('ROLLBACK'); throw error;}
    emitFamilyUpdate(f.id, 'summaries_deleted', {teenId});
    return {ok: true, requestId: reqId};
  }

  function deleteFamily(f, role, accountId) {
    const now = Date.now();
    const reqId = uid();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('DELETE FROM events WHERE family=?').run(f.id);
      db.prepare('DELETE FROM families WHERE id=?').run(f.id);
      db.prepare('INSERT INTO lifecycle_requests VALUES (?,?,?,?,?,?,?,?,?,?)').run(reqId, f.id, accountId || null, role, 'delete_family', 'completed', null, now, null, null);
      audit(f.id, accountId, role, 'FAMILY_DELETED', null);
      db.exec('COMMIT');
    } catch (error) {db.exec('ROLLBACK'); throw error;}
    emitFamilyUpdate(f.id, 'family_deleted');
    return {ok: true, requestId: reqId};
  }

  async function handle(req, res, url) {
    const pathname = url.pathname;
    if (!pathname.startsWith('/api/v1/')) return false;
    clean();

    // POST /api/v1/families — signed-in parent starts a family space before inviting teen.
    if (pathname === '/api/v1/families' && req.method === 'POST') {
      const p = resolvePrincipal(req, {requireFamily: false});
      assertRole(p, 'parent', 'Parent account sign-in required.');
      if (!p.account) fail(403, 'Sign in with a parent account to start a family space.');
      if (p.family) fail(409, 'This account already has a connected family.');
      const b = await body(req);
      const age = ['13–15', '16–17'].includes(b.age) ? b.age : '13–15';
      const teenLabel = typeof b.teenLabel === 'string' && b.teenLabel.trim() ? b.teenLabel.trim().slice(0, 32) : 'Teen';
      const id = token().slice(0, 16);
      const policyObj = {shareUncertain: true, visualAnalysis: false, cloudAnalysis: false};
      const now = Date.now();
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('INSERT INTO families (id, age, policy, revision, parent_account_id, state_version, data_generation, lifecycle_state, created) VALUES (?,?,?,1,?,1,1,?,?)')
          .run(id, age, JSON.stringify(policyObj), p.account.account_id, 'active', now);
        db.prepare('INSERT INTO teen_states (teen_id, family_id, label, age, policy, revision, child_ok, parent_ok, paused, state_version, data_generation, created) VALUES (?,?,?,?,?,1,0,0,0,1,1,?)')
          .run(id, id, teenLabel, age, JSON.stringify(policyObj), now);
        db.prepare('INSERT INTO memberships (id, family_id, account_id, role, label, age_band, status, created) VALUES (?,?,?,?,?,?,?,?)')
          .run(uid(), id, p.account.account_id, 'parent', p.account.username, null, 'active', now);
        db.prepare('INSERT INTO agreement_revisions (id, family_id, revision, policy, disclosure_version, created, created_by, teen_id) VALUES (?,?,?,?,?,?,?,?)')
          .run(uid(), id, 1, JSON.stringify(policyObj), 'v1', now, 'parent', id);
        audit(id, p.account.account_id, 'parent', 'FAMILY_CREATED', null);
        db.exec('COMMIT');
      } catch (error) {db.exec('ROLLBACK'); throw error;}
      return send(res, 201, {family: familyState(db.prepare('SELECT * FROM families WHERE id=?').get(id), 'parent')}), true;
    }

    // POST /api/v1/invitations/exchange — exchange code for teen device OR second parent membership.
    if (pathname === '/api/v1/invitations/exchange' && req.method === 'POST') {
      rate(`invite-exchange:${req.socket.remoteAddress}`, 5);
      const b = await body(req);
      const code = String(b.code || '').trim();
      if (!/^[0-9]{8}$/.test(code)) fail(400, 'Enter the 8-digit invitation code.');
      const now = Date.now();
      const invite = db.prepare('SELECT * FROM invitations WHERE code_hash=? AND used_at IS NULL AND revoked_at IS NULL AND expires > ?').get(hash(code), now);
      if (!invite) fail(400, 'The invitation code is invalid, used, or expired.');
      const f = db.prepare('SELECT * FROM families WHERE id=?').get(invite.family_id);
      if (!f) fail(400, 'The invitation code is invalid, used, or expired.');

      if (invite.intended_role === 'parent') {
        const current = accounts.session(req);
        accounts.protect(req, current);
        const existingFamily = db.prepare("SELECT family_id FROM memberships WHERE account_id=? AND role='parent' AND status='active'").get(current.account_id);
        if (existingFamily || db.prepare('SELECT id FROM families WHERE parent_account_id=?').get(current.account_id)) {
          fail(409, 'This account already belongs to a family.');
        }
        db.exec('BEGIN IMMEDIATE');
        try {
          const consumed = db.prepare('UPDATE invitations SET used_at=? WHERE id=? AND used_at IS NULL AND revoked_at IS NULL').run(now, invite.id);
          if (!consumed.changes) fail(400, 'The invitation code is invalid, used, or expired.');
          db.prepare('INSERT INTO memberships (id, family_id, account_id, role, label, age_band, status, created) VALUES (?,?,?,?,?,?,?,?)')
            .run(uid(), f.id, current.account_id, 'parent', current.username, null, 'active', now);
          audit(f.id, current.account_id, 'parent', 'PARENT_JOINED', null);
          db.exec('COMMIT');
        } catch (error) {db.exec('ROLLBACK'); throw error;}
        return send(res, 200, {familyId: f.id, role: 'parent', state: familyState(f, 'parent')}), true;
      }

      if (accounts.session(req, false)) fail(403, 'Create the teen session on a separate device. Parent accounts cannot become teen sessions.');
      const platform = ['android', 'browser'].includes(b.platform) ? b.platform : 'browser';
      const label = typeof b.label === 'string' && b.label.trim() ? b.label.trim().slice(0, 40) : (platform === 'android' ? 'Teen Android phone' : 'Teen browser session');
      const ageBand = ['13–15', '16–17'].includes(b.age) ? b.age : f.age;
      const teenToken = token();
      const deviceId = uid();
      let targetTeenId = invite.target_teen_id || f.id;
      db.exec('BEGIN IMMEDIATE');
      try {
        const consumed = db.prepare('UPDATE invitations SET used_at=? WHERE id=? AND used_at IS NULL AND revoked_at IS NULL').run(now, invite.id);
        if (!consumed.changes) fail(400, 'The invitation code is invalid, used, or expired.');
        if (invite.purpose === 'add_teen') {
          targetTeenId = uid();
          const defaultPolicy = JSON.stringify({shareUncertain: true, visualAnalysis: false, cloudAnalysis: false});
          const teenLabel = typeof b.teenLabel === 'string' && b.teenLabel.trim() ? b.teenLabel.trim().slice(0, 32) : `Teen ${db.prepare('SELECT COUNT(*) AS n FROM teen_states WHERE family_id=?').get(f.id).n + 1}`;
          db.prepare('INSERT INTO teen_states (teen_id, family_id, label, age, policy, revision, child_ok, parent_ok, paused, state_version, data_generation, created) VALUES (?,?,?,?,?,1,0,0,0,1,1,?)')
            .run(targetTeenId, f.id, teenLabel, ageBand, defaultPolicy, now);
          db.prepare('INSERT INTO agreement_revisions (id, family_id, revision, policy, disclosure_version, created, created_by, teen_id) VALUES (?,?,?,?,?,?,?,?)')
            .run(uid(), f.id, 1, defaultPolicy, 'v1', now, 'child', targetTeenId);
          db.prepare('INSERT INTO memberships (id, family_id, account_id, role, label, age_band, status, created) VALUES (?,?,?,?,?,?,?,?)')
            .run(uid(), f.id, null, 'teen', teenLabel, ageBand, 'active', now);
          audit(f.id, null, 'child', 'TEEN_ADDED', platform);
        } else {
          const hasPriorDevice = !!db.prepare('SELECT id FROM devices WHERE family_id=? AND (teen_id=? OR (teen_id IS NULL AND ?=?))').get(f.id, targetTeenId, targetTeenId, f.id);
          db.prepare('UPDATE devices SET revoked_at=? WHERE family_id=? AND (teen_id=? OR (teen_id IS NULL AND ?=?)) AND revoked_at IS NULL')
            .run(now, f.id, targetTeenId, targetTeenId, f.id);
          const teenRow = db.prepare('SELECT * FROM teen_states WHERE teen_id=? AND family_id=?').get(targetTeenId, f.id);
          const nextChildOk = (invite.purpose === 'device_replacement' || hasPriorDevice) ? 0 : (teenRow?.child_ok ?? f.child_ok);
          const nextAge = invite.purpose === 'join' && ['13–15', '16–17'].includes(b.age) ? b.age : (teenRow?.age || f.age);
          db.prepare('UPDATE teen_states SET age=?, child_ok=?, state_version=state_version+1 WHERE teen_id=? AND family_id=?')
            .run(nextAge, nextChildOk, targetTeenId, f.id);
          if (targetTeenId === f.id) {
            db.prepare('UPDATE families SET child_hash=?, age=?, child_ok=?, state_version=state_version+1 WHERE id=?')
              .run(hash(teenToken), nextAge, nextChildOk, f.id);
          }
          if (!db.prepare("SELECT id FROM memberships WHERE family_id=? AND role='teen' AND status='active'").get(f.id)) {
            db.prepare('INSERT INTO memberships (id, family_id, account_id, role, label, age_band, status, created) VALUES (?,?,?,?,?,?,?,?)')
              .run(uid(), f.id, null, 'teen', 'Teen', nextAge, 'active', now);
          }
          audit(f.id, null, 'child', invite.purpose === 'device_replacement' ? 'DEVICE_REPLACED' : 'DEVICE_BOUND', platform);
        }
        db.prepare('INSERT INTO devices (id, family_id, member_role, platform, label, token_hash, generation, created, last_seen, teen_id) VALUES (?,?,?,?,?,?,1,?,?,?)')
          .run(deviceId, f.id, 'teen', platform, label, hash(teenToken), now, now, targetTeenId);
        db.exec('COMMIT');
      } catch (error) {db.exec('ROLLBACK'); throw error;}
      return send(res, 200, {
        token: teenToken,
        deviceId,
        teenId: targetTeenId,
        familyId: f.id,
        role: 'child',
        state: familyState(db.prepare('SELECT * FROM families WHERE id=?').get(f.id), 'child', targetTeenId)
      }), true;
    }

    // Invitations on a family
    let match = pathname.match(/^\/api\/v1\/families\/([a-zA-Z0-9_-]{4,40})\/invitations$/);
    if (match) {
      const p = resolvePrincipal(req, {targetFamilyId: match[1]});
      assertFamily(p, match[1]);
      assertRole(p, 'parent', 'Only a parent can manage family invitations.');
      if (req.method === 'GET') {
        const now = Date.now();
        const rows = db.prepare('SELECT id, intended_role, purpose, target_teen_id, code_hint, created, expires, used_at, revoked_at FROM invitations WHERE family_id=? ORDER BY created DESC LIMIT 15').all(p.family.id);
        return send(res, 200, {
          invitations: rows.map(r => ({
            id: r.id,
            intendedRole: r.intended_role,
            purpose: r.purpose,
            targetTeenId: r.target_teen_id || null,
            codeHint: r.code_hint,
            created: r.created,
            expires: r.expires,
            state: r.used_at ? 'used' : r.revoked_at ? 'revoked' : r.expires <= now ? 'expired' : 'active'
          }))
        }), true;
      }
      if (req.method === 'POST') {
        rate(`invite-create:${p.family.id}`, 15);
        const b = await body(req);
        const intendedRole = b.intendedRole === 'parent' ? 'parent' : 'teen';
        const purpose = intendedRole === 'parent'
          ? 'join'
          : (['device_replacement', 'add_teen'].includes(b.purpose) ? b.purpose : 'join');
        const targetTeenId = intendedRole === 'teen' && purpose === 'device_replacement'
          ? (b.teenId && db.prepare('SELECT teen_id FROM teen_states WHERE teen_id=? AND family_id=?').get(b.teenId, p.family.id)?.teen_id || p.family.id)
          : null;
        if (intendedRole === 'teen' && purpose === 'join') {
          const hasPrimaryTeenDevice = !!(p.family.child_hash || db.prepare('SELECT id FROM devices WHERE family_id=? AND (teen_id=? OR teen_id IS NULL) AND revoked_at IS NULL').get(p.family.id, p.family.id));
          if (hasPrimaryTeenDevice) fail(409, 'A teen device is already connected. Use device replacement or add another teen.');
        }
        const code = String(randomInt(10000000, 99999999));
        const inviteId = uid();
        const now = Date.now();
        const expires = now + 600000;
        const hint = `••••••${code.slice(-2)}`;
        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('UPDATE invitations SET revoked_at=? WHERE family_id=? AND intended_role=? AND purpose=? AND used_at IS NULL AND revoked_at IS NULL')
            .run(now, p.family.id, intendedRole, purpose);
          db.prepare('INSERT INTO invitations VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
            .run(inviteId, p.family.id, intendedRole, purpose, 'parent', hash(code), hint, now, expires, null, null, targetTeenId);
          audit(p.family.id, p.account?.account_id, 'parent', 'INVITE_ISSUED', `${intendedRole}:${purpose}`);
          db.exec('COMMIT');
        } catch (error) {db.exec('ROLLBACK'); throw error;}
        return send(res, 201, {
          invitation: {id: inviteId, familyId: p.family.id, intendedRole, purpose, targetTeenId, codeHint: hint, created: now, expires, state: 'active'},
          code,
          expiresIn: 600
        }), true;
      }
      fail(405, 'Method not allowed.');
    }

    match = pathname.match(/^\/api\/v1\/families\/([a-zA-Z0-9_-]{4,40})\/invitations\/([a-zA-Z0-9_-]{4,40})$/);
    if (match && req.method === 'DELETE') {
      const p = resolvePrincipal(req, {targetFamilyId: match[1]});
      assertFamily(p, match[1]);
      assertRole(p, 'parent', 'Only a parent can cancel invitations.');
      const now = Date.now();
      const updated = db.prepare('UPDATE invitations SET revoked_at=? WHERE id=? AND family_id=? AND used_at IS NULL AND revoked_at IS NULL').run(now, match[2], p.family.id);
      if (!updated.changes) fail(404, 'Invitation not found or already used.');
      audit(p.family.id, p.account?.account_id, 'parent', 'INVITE_CANCELLED', null);
      return send(res, 200, {ok: true}), true;
    }

    // Membership removal (P-16)
    match = pathname.match(/^\/api\/v1\/families\/([a-zA-Z0-9_-]{4,40})\/memberships\/([a-zA-Z0-9_-]{4,64})$/);
    if (match && req.method === 'DELETE') {
      const p = resolvePrincipal(req, {targetFamilyId: match[1]});
      assertFamily(p, match[1]);
      assertRole(p, 'parent', 'Only a parent can manage family memberships.');
      const member = db.prepare("SELECT * FROM memberships WHERE id=? AND family_id=? AND status='active'").get(match[2], p.family.id);
      if (!member) fail(404, 'Member not found.');
      if (member.role === 'parent') {
        const activeParents = db.prepare("SELECT COUNT(*) AS n FROM memberships WHERE family_id=? AND role='parent' AND status='active'").get(p.family.id).n;
        if (activeParents <= 1) fail(409, 'Cannot remove the only active parent. Delete the family instead.');
      }
      const now = Date.now();
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare("UPDATE memberships SET status='revoked', revoked_at=? WHERE id=?").run(now, member.id);
        if (member.role === 'parent' && member.account_id === p.family.parent_account_id) {
          const nextParent = db.prepare("SELECT account_id FROM memberships WHERE family_id=? AND role='parent' AND status='active' AND account_id IS NOT NULL LIMIT 1").get(p.family.id);
          db.prepare('UPDATE families SET parent_account_id=? WHERE id=?').run(nextParent?.account_id || null, p.family.id);
        }
        if (member.role === 'teen') {
          db.prepare('UPDATE devices SET revoked_at=? WHERE family_id=? AND revoked_at IS NULL').run(now, p.family.id);
          db.prepare('UPDATE families SET child_hash=NULL, child_ok=0, state_version=state_version+1 WHERE id=?').run(p.family.id);
          db.prepare('UPDATE teen_states SET child_ok=0, state_version=state_version+1 WHERE family_id=?').run(p.family.id);
        }
        audit(p.family.id, p.account?.account_id, 'parent', 'MEMBER_REMOVED', member.role);
        db.exec('COMMIT');
      } catch (error) {db.exec('ROLLBACK'); throw error;}
      return send(res, 200, {ok: true}), true;
    }

    // Family state, live SSE stream & audit
    match = pathname.match(/^\/api\/v1\/families\/([a-zA-Z0-9_-]{4,40})\/stream$/);
    if (match && req.method === 'GET') {
      const p = resolvePrincipal(req, {targetFamilyId: match[1]});
      assertFamily(p, match[1]);
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no'
      });
      res.write(`event: ready\ndata: ${JSON.stringify({familyId: p.family.id, role: p.role})}\n\n`);
      let subs = streams.get(p.family.id);
      if (!subs) {subs = new Set(); streams.set(p.family.id, subs);}
      subs.add(res);
      const heartbeat = setInterval(() => {
        try {res.write(': ping\n\n');} catch {clearInterval(heartbeat); subs.delete(res);}
      }, 25000);
      heartbeat.unref();
      req.on('close', () => {
        clearInterval(heartbeat);
        subs.delete(res);
        if (subs.size === 0) streams.delete(p.family.id);
      });
      return true;
    }

    match = pathname.match(/^\/api\/v1\/families\/([a-zA-Z0-9_-]{4,40})\/state$/);
    if (match && req.method === 'GET') {
      const p = resolvePrincipal(req, {targetFamilyId: match[1]});
      assertFamily(p, match[1]);
      const requestedTeen = url.searchParams.get('teenId');
      return send(res, 200, familyState(p.family, p.role, p.role === 'child' ? p.teenId : requestedTeen)), true;
    }

    match = pathname.match(/^\/api\/v1\/families\/([a-zA-Z0-9_-]{4,40})\/audit$/);
    if (match && req.method === 'GET') {
      const p = resolvePrincipal(req, {targetFamilyId: match[1]});
      assertFamily(p, match[1]);
      const rows = db.prepare('SELECT id, actor_role, action, reason, created FROM audit_events WHERE family_id=? ORDER BY created DESC LIMIT 30').all(p.family.id);
      return send(res, 200, {
        events: rows.map(r => ({id: r.id, actorRole: r.actor_role, action: r.action, label: ACTION_LABELS[r.action] || r.action, reason: r.reason, created: r.created}))
      }), true;
    }

    // Device revocation
    match = pathname.match(/^\/api\/v1\/families\/([a-zA-Z0-9_-]{4,40})\/devices\/([a-zA-Z0-9_-]{4,64})$/);
    if (match && req.method === 'DELETE') {
      const p = resolvePrincipal(req, {targetFamilyId: match[1]});
      assertFamily(p, match[1]);
      const target = db.prepare('SELECT * FROM devices WHERE id=? AND family_id=?').get(match[2], p.family.id);
      if (!target || target.revoked_at) fail(404, 'Device not found or already revoked.');
      const tid = target.teen_id || p.family.id;
      const now = Date.now();
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('UPDATE devices SET revoked_at=? WHERE id=?').run(now, target.id);
        db.prepare('UPDATE teen_states SET child_ok=0, state_version=state_version+1 WHERE teen_id=? AND family_id=?').run(tid, p.family.id);
        if (target.token_hash === p.family.child_hash) {
          db.prepare('UPDATE families SET child_hash=NULL, child_ok=0, state_version=state_version+1 WHERE id=?').run(p.family.id);
        } else if (tid === p.family.id) {
          db.prepare('UPDATE families SET child_ok=0, state_version=state_version+1 WHERE id=?').run(p.family.id);
        }
        db.prepare('UPDATE notification_subscriptions SET revoked_at=? WHERE device_id=? AND revoked_at IS NULL').run(now, target.id);
        audit(p.family.id, p.account?.account_id, p.role, 'DEVICE_REVOKED', target.platform);
        db.exec('COMMIT');
      } catch (error) {db.exec('ROLLBACK'); throw error;}
      emitFamilyUpdate(p.family.id, 'device_updated', {teenId: tid});
      return send(res, 200, {ok: true, state: familyState(db.prepare('SELECT * FROM families WHERE id=?').get(p.family.id), p.role, tid)}), true;
    }

    // Device status self-report & capture lease
    match = pathname.match(/^\/api\/v1\/devices\/([a-zA-Z0-9_-]{4,64})\/status$/);
    if (match && req.method === 'PUT') {
      const p = resolvePrincipal(req);
      assertRole(p, 'child', 'Only a bound teen device can report its permission status.');
      if (!p.device || p.device.id !== match[1]) fail(404, 'Device not found.');
      const b = await body(req);
      const statusVersion = Number(b.statusVersion);
      if (!Number.isInteger(statusVersion) || statusVersion < 1) fail(400, 'Valid statusVersion integer is required.');
      const existing = db.prepare('SELECT status_version FROM device_statuses WHERE device_id=?').get(p.device.id);
      if (existing && statusVersion <= existing.status_version) {
        fail(409, 'A newer device status report has already been received.', 'STALE_DEVICE_STATUS');
      }
      const now = Date.now();
      const observedAt = typeof b.observedAt === 'number' && Number.isFinite(b.observedAt) ? Math.min(b.observedAt, now + 60000) : now;
      const queuedCount = Number.isInteger(b.queuedCount) ? Math.max(0, Math.min(100, b.queuedCount)) : 0;
      const reasonCode = typeof b.reasonCode === 'string' && /^[a-z0-9_]{1,40}$/.test(b.reasonCode) ? b.reasonCode : 'ok';
      db.prepare(`INSERT INTO device_statuses (device_id, family_id, status_version, accessibility_enabled, notifications_enabled, queued_count, reason_code, observed_at, received_at)
        VALUES (?,?,?,?,?,?,?,?,?)
        ON CONFLICT(device_id) DO UPDATE SET status_version=excluded.status_version, accessibility_enabled=excluded.accessibility_enabled, notifications_enabled=excluded.notifications_enabled, queued_count=excluded.queued_count, reason_code=excluded.reason_code, observed_at=excluded.observed_at, received_at=excluded.received_at`)
        .run(p.device.id, p.family.id, statusVersion, b.accessibilityEnabled ? 1 : 0, b.notificationsEnabled ? 1 : 0, queuedCount, reasonCode, observedAt, now);
      emitFamilyUpdate(p.family.id, 'device_updated', {teenId: p.teenId});
      return send(res, 200, {deviceStatus: getDeviceStatusForTeen(p.teenId, now)}), true;
    }

    match = pathname.match(/^\/api\/v1\/devices\/([a-zA-Z0-9_-]{4,64})\/capture-lease$/);
    if (match && req.method === 'POST') {
      const p = resolvePrincipal(req);
      assertRole(p, 'child', 'Only a bound teen device can refresh a capture lease.');
      if (!p.device || p.device.id !== match[1]) fail(404, 'Device not found.');
      const teen = resolveTeen(p, p.teenId);
      if (!teen.child_ok || !teen.parent_ok || teen.paused) {
        fail(403, 'Both approvals and unpaused participation are required before capture is eligible.');
      }
      const pol = JSON.parse(teen.policy);
      const now = Date.now();
      return send(res, 200, {
        deviceId: p.device.id,
        teenId: teen.teen_id,
        familyId: p.family.id,
        revision: teen.revision,
        dataGeneration: teen.data_generation ?? 1,
        allowedCapabilities: {text: true, cloud: !!pol.cloudAnalysis, image: !!(pol.visualAnalysis && pol.cloudAnalysis)},
        issuedAt: now,
        expiresAt: now + 15 * 60000
      }), true;
    }

    match = pathname.match(/^\/api\/v1\/devices\/([a-zA-Z0-9_-]{4,64})\/notification-subscription$/);
    if (match && req.method === 'PUT') {
      const p = resolvePrincipal(req);
      assertRole(p, 'child', 'Only the teen device can update its notification subscription.');
      if (!p.device || p.device.id !== match[1]) fail(404, 'Device not found.');
      const b = await body(req);
      if (typeof b.enabled !== 'boolean') fail(400, 'Choose whether notifications are enabled.');
      const channel = ['in_app', 'webhook', 'fcm_v1'].includes(b.channel) ? b.channel : 'in_app';
      const pushToken = typeof b.pushToken === 'string' && b.pushToken.trim() ? b.pushToken.trim().slice(0, 512) : null;
      const now = Date.now();
      db.prepare('UPDATE notification_subscriptions SET revoked_at=? WHERE family_id=? AND recipient_role=? AND revoked_at IS NULL').run(now, p.family.id, 'child');
      db.prepare('INSERT INTO notification_subscriptions (id, family_id, account_id, device_id, recipient_role, enabled, channel, updated, revoked_at, push_token) VALUES (?,?,?,?,?,?,?,?,?,?)')
        .run(uid(), p.family.id, null, p.device.id, 'child', b.enabled ? 1 : 0, channel, now, null, pushToken);
      if (!b.enabled) db.prepare("UPDATE notification_outbox SET state='cancelled' WHERE family_id=? AND recipient_role='child' AND state='pending'").run(p.family.id);
      return send(res, 200, {enabled: b.enabled, channel}), true;
    }

    // Agreement revisions, approvals & participation scoped per teen
    match = pathname.match(/^\/api\/v1\/teens\/([a-zA-Z0-9_-]{4,40})\/agreement$/);
    if (match && req.method === 'GET') {
      const p = resolvePrincipal(req);
      const teen = resolveTeen(p, match[1]);
      const history = db.prepare('SELECT revision, policy, disclosure_version, created, created_by FROM agreement_revisions WHERE family_id=? AND (teen_id=? OR (teen_id IS NULL AND ?=?)) ORDER BY revision DESC LIMIT 10')
        .all(p.family.id, teen.teen_id, teen.teen_id, p.family.id)
        .map(r => ({revision: r.revision, policy: JSON.parse(r.policy), disclosureVersion: r.disclosure_version, created: r.created, createdBy: r.created_by}));
      const approvals = db.prepare('SELECT role, approved, updated FROM approvals WHERE family_id=? AND revision=? AND (teen_id=? OR (teen_id IS NULL AND ?=?))')
        .all(p.family.id, teen.revision, teen.teen_id, teen.teen_id, p.family.id);
      return send(res, 200, {
        familyId: p.family.id,
        teenId: teen.teen_id,
        revision: teen.revision,
        age: teen.age,
        policy: JSON.parse(teen.policy),
        childApproved: !!teen.child_ok,
        parentApproved: !!teen.parent_ok,
        paused: !!teen.paused,
        active: !!(teen.child_ok && teen.parent_ok && !teen.paused),
        stateVersion: teen.state_version ?? 1,
        dataGeneration: teen.data_generation ?? 1,
        approvals,
        history
      }), true;
    }

    match = pathname.match(/^\/api\/v1\/teens\/([a-zA-Z0-9_-]{4,40})\/agreement\/revisions$/);
    if (match && req.method === 'POST') {
      const p = resolvePrincipal(req);
      const teen = resolveTeen(p, match[1]);
      const b = await body(req);
      const updated = updatePolicy(p.family, p.role, p.account?.account_id, {
        revision: b.expectedRevision ?? b.revision,
        cloudAnalysis: b.cloudAnalysis,
        visualAnalysis: b.visualAnalysis,
        teenId: teen.teen_id
      });
      return send(res, 201, familyState(updated, p.role, teen.teen_id)), true;
    }

    match = pathname.match(/^\/api\/v1\/teens\/([a-zA-Z0-9_-]{4,40})\/agreement\/approval$/);
    if (match && req.method === 'PUT') {
      const p = resolvePrincipal(req);
      const teen = resolveTeen(p, match[1]);
      const b = await body(req);
      const updated = recordApproval(p.family, p.role, p.account?.account_id, {
        revision: b.expectedRevision ?? b.revision,
        approve: b.approve,
        teenId: teen.teen_id
      });
      return send(res, 200, familyState(updated, p.role, teen.teen_id)), true;
    }

    match = pathname.match(/^\/api\/v1\/teens\/([a-zA-Z0-9_-]{4,40})\/participation$/);
    if (match && req.method === 'PUT') {
      const p = resolvePrincipal(req);
      const teen = resolveTeen(p, match[1]);
      const b = await body(req);
      const updated = updatePause(p.family, p.role, p.account?.account_id, {
        paused: b.paused,
        expectedStateVersion: b.expectedStateVersion,
        teenId: teen.teen_id
      });
      return send(res, 200, familyState(updated, p.role, teen.teen_id)), true;
    }

    // Checks & paginated summaries scoped per teen
    match = pathname.match(/^\/api\/v1\/teens\/([a-zA-Z0-9_-]{4,40})\/checks$/);
    if (match && req.method === 'POST') {
      const p = resolvePrincipal(req);
      const teen = resolveTeen(p, match[1]);
      const b = await body(req);
      const event = await submitCheck({family: p.family, device: p.device, role: p.role, teenId: teen.teen_id, body: b});
      return send(res, 200, event), true;
    }

    match = pathname.match(/^\/api\/v1\/teens\/([a-zA-Z0-9_-]{4,40})\/insights$/);
    if (match && req.method === 'GET') {
      const p = resolvePrincipal(req);
      const teen = resolveTeen(p, match[1]);
      const cutoff = Date.now() - retention;
      const rows = db.prepare('SELECT payload FROM events WHERE family=? AND (teen_id=? OR (teen_id IS NULL AND ?=?)) AND created >= ?')
        .all(p.family.id, teen.teen_id, teen.teen_id, p.family.id, cutoff);
      const labels = {
        dark_pattern: 'Pressure to buy or subscribe',
        cyberbullying: 'Possible hurtful messages',
        grooming: 'Personal boundary concern',
        privacy: 'Personal information request',
        uncertain: 'Needs a closer look'
      };
      const guideMap = {dark_pattern: 'pressure', cyberbullying: 'boundaries', grooming: 'boundaries', privacy: 'privacy', uncertain: 'boundaries'};
      const counts = new Map();
      let clearCount = 0, reviewedCount = 0, pendingCount = 0, uncertainCount = 0;
      for (const r of rows) {
        const ev = JSON.parse(r.payload);
        if (ev.uncertain) uncertainCount++;
        if (ev.category === 'clear') {clearCount++; continue;}
        if (ev.status === 'reviewed') reviewedCount++; else pendingCount++;
        counts.set(ev.category, (counts.get(ev.category) || 0) + 1);
      }
      const byCategory = [...counts.entries()]
        .map(([category, count]) => ({category, label: labels[category] || category, count, guideId: guideMap[category] || 'boundaries'}))
        .sort((a, b) => b.count - a.count);
      return send(res, 200, {
        teenId: teen.teen_id,
        windowDays: 7,
        totalSummaries: rows.length,
        concernCount: rows.length - clearCount,
        clearCount,
        reviewedCount,
        pendingCount,
        uncertainCount,
        byCategory,
        topCategory: byCategory[0] || null,
        disclaimer: 'Counts from retained 7-day summaries only. Never a safety score or proof of harm.'
      }), true;
    }

    match = pathname.match(/^\/api\/v1\/teens\/([a-zA-Z0-9_-]{4,40})\/summaries$/);
    if (match && req.method === 'GET') {
      const p = resolvePrincipal(req);
      const teen = resolveTeen(p, match[1]);
      const status = url.searchParams.get('status') || 'all';
      const category = url.searchParams.get('category') || 'all';
      const limit = Math.max(1, Math.min(50, Number(url.searchParams.get('limit') || 20) || 20));
      const cursor = url.searchParams.get('cursor');
      let cursorCreated = null, cursorId = null;
      if (cursor) {
        try {
          const decoded = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
          if (typeof decoded.created === 'number' && typeof decoded.id === 'string') {
            cursorCreated = decoded.created;
            cursorId = decoded.id;
          }
        } catch {fail(400, 'Invalid pagination cursor.');}
      }
      const allRows = db.prepare('SELECT id, family, teen_id, created, payload, review_version, review_updated FROM events WHERE family=? AND (teen_id=? OR (teen_id IS NULL AND ?=?)) ORDER BY created DESC, id DESC')
        .all(p.family.id, teen.teen_id, teen.teen_id, p.family.id);
      const all = allRows.map(summarizeEvent);
      const pendingCount = all.filter(e => e.category !== 'clear' && e.status !== 'reviewed').length;
      const reviewedCount = all.filter(e => e.status === 'reviewed').length;
      const filtered = all.filter(e => {
        const statusOk = status === 'all' || (status === 'pending' ? e.category !== 'clear' && e.status !== 'reviewed' : e.status === 'reviewed');
        const catOk = category === 'all' || (category === 'uncertain' ? !!e.uncertain : e.category === category);
        const cursorOk = cursorCreated === null || e.created < cursorCreated || (e.created === cursorCreated && e.id < cursorId);
        return statusOk && catOk && cursorOk;
      });
      const pageItems = filtered.slice(0, limit);
      const hasMore = filtered.length > limit;
      const last = pageItems.at(-1);
      const nextCursor = hasMore && last ? Buffer.from(JSON.stringify({created: last.created, id: last.id})).toString('base64url') : null;
      return send(res, 200, {
        summaries: pageItems,
        nextCursor,
        hasMore,
        scope: {totalInFamily: all.length, pendingCount, reviewedCount, retentionDays: 7}
      }), true;
    }

    match = pathname.match(/^\/api\/v1\/teens\/([a-zA-Z0-9_-]{4,40})\/summaries\/([a-zA-Z0-9_-]{1,80})$/);
    if (match && req.method === 'GET') {
      const p = resolvePrincipal(req);
      const teen = resolveTeen(p, match[1]);
      const row = db.prepare('SELECT id, family, teen_id, created, payload, review_version, review_updated FROM events WHERE id=? AND family=? AND (teen_id=? OR (teen_id IS NULL AND ?=?))')
        .get(match[2], p.family.id, teen.teen_id, teen.teen_id, p.family.id);
      if (!row) fail(404, 'This summary is no longer available.');
      return send(res, 200, summarizeEvent(row)), true;
    }

    match = pathname.match(/^\/api\/v1\/teens\/([a-zA-Z0-9_-]{4,40})\/summaries\/([a-zA-Z0-9_-]{1,80})\/review$/);
    if (match && req.method === 'PUT') {
      const p = resolvePrincipal(req);
      const teen = resolveTeen(p, match[1]);
      const b = await body(req);
      const result = reviewSummary(p.family, p.role, p.account?.account_id, match[2], {
        reviewed: b.reviewed,
        expectedVersion: b.expectedVersion,
        teenId: teen.teen_id
      });
      if (result.conflict) return send(res, 409, {error: 'This summary was updated elsewhere. Refresh and try again.', code: 'REVIEW_VERSION_CONFLICT', current: result.current}), true;
      return send(res, 200, result.event), true;
    }

    // Lifecycle: exports & deletions
    match = pathname.match(/^\/api\/v1\/teens\/([a-zA-Z0-9_-]{4,40})\/exports$/);
    if (match && req.method === 'POST') {
      const p = resolvePrincipal(req);
      const teen = resolveTeen(p, match[1]);
      const now = Date.now();
      const expires = now + 15 * 60000;
      const reqId = uid();
      const summaries = db.prepare('SELECT id, family, teen_id, created, payload, review_version, review_updated FROM events WHERE family=? AND (teen_id=? OR (teen_id IS NULL AND ?=?)) ORDER BY created DESC')
        .all(p.family.id, teen.teen_id, teen.teen_id, p.family.id)
        .map(summarizeEvent);
      const exportPayload = JSON.stringify({
        product: 'Kavach family safety export',
        familyId: p.family.id,
        teenId: teen.teen_id,
        age: teen.age,
        exportedAt: new Date(now).toISOString(),
        retentionDays: 7,
        summaries
      }, null, 2);
      db.prepare('INSERT INTO lifecycle_requests VALUES (?,?,?,?,?,?,?,?,?,?)')
        .run(reqId, p.family.id, p.account?.account_id || null, p.role, 'export_summaries', 'completed', exportPayload, now, expires, teen.teen_id);
      audit(p.family.id, p.account?.account_id, p.role, 'EXPORT_CREATED', null);
      return send(res, 201, {
        request: {id: reqId, kind: 'export_summaries', state: 'completed', created: now, expires, downloadUrl: `/api/v1/lifecycle-requests/${reqId}/download`}
      }), true;
    }

    match = pathname.match(/^\/api\/v1\/lifecycle-requests\/([a-zA-Z0-9_-]{4,40})$/);
    if (match && req.method === 'GET') {
      const p = resolvePrincipal(req, {requireFamily: false});
      const row = db.prepare('SELECT id, family_id, account_id, actor_role, kind, state, created, expires FROM lifecycle_requests WHERE id=?').get(match[1]);
      if (!row || (p.family && row.family_id !== p.family.id) || (!p.family && row.account_id !== p.account?.account_id)) {
        fail(404, 'Lifecycle request not found.');
      }
      return send(res, 200, {id: row.id, kind: row.kind, state: row.state, created: row.created, expires: row.expires}), true;
    }

    match = pathname.match(/^\/api\/v1\/lifecycle-requests\/([a-zA-Z0-9_-]{4,40})\/download$/);
    if (match && req.method === 'GET') {
      const p = resolvePrincipal(req);
      const row = db.prepare('SELECT * FROM lifecycle_requests WHERE id=? AND family_id=?').get(match[1], p.family.id);
      if (!row || row.kind !== 'export_summaries') fail(404, 'Export not found.');
      if (row.state === 'expired' || (row.expires && row.expires <= Date.now()) || !row.payload) {
        fail(410, 'This export link has expired. Generate a new export.');
      }
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="kavach-safety-summaries.json"'
      });
      res.end(row.payload);
      return true;
    }

    match = pathname.match(/^\/api\/v1\/teens\/([a-zA-Z0-9_-]{4,40})\/summary-deletions$/);
    if (match && req.method === 'POST') {
      const p = resolvePrincipal(req);
      const teen = resolveTeen(p, match[1]);
      return send(res, 200, deleteSummaries(p.family, p.role, p.account?.account_id, teen.teen_id)), true;
    }

    match = pathname.match(/^\/api\/v1\/families\/([a-zA-Z0-9_-]{4,40})\/deletions$/);
    if (match && req.method === 'POST') {
      const p = resolvePrincipal(req, {targetFamilyId: match[1]});
      assertFamily(p, match[1]);
      return send(res, 200, deleteFamily(p.family, p.role, p.account?.account_id)), true;
    }

    // Generic notifications & preferences (M6)
    if (pathname === '/api/v1/me/notifications' && req.method === 'PUT') {
      const p = resolvePrincipal(req);
      const b = await body(req);
      if (typeof b.enabled !== 'boolean') fail(400, 'Choose whether generic notifications are enabled.');
      const channel = ['in_app', 'webhook', 'fcm_v1'].includes(b.channel) ? b.channel : 'in_app';
      const pushToken = typeof b.pushToken === 'string' && b.pushToken.trim() ? b.pushToken.trim().slice(0, 512) : null;
      const now = Date.now();
      db.prepare('UPDATE notification_subscriptions SET revoked_at=? WHERE family_id=? AND recipient_role=? AND revoked_at IS NULL').run(now, p.family.id, p.role);
      db.prepare('INSERT INTO notification_subscriptions (id, family_id, account_id, device_id, recipient_role, enabled, channel, updated, revoked_at, push_token) VALUES (?,?,?,?,?,?,?,?,?,?)')
        .run(uid(), p.family.id, p.account?.account_id || null, p.device?.id || null, p.role, b.enabled ? 1 : 0, channel, now, null, pushToken);
      if (!b.enabled) db.prepare("UPDATE notification_outbox SET state='cancelled' WHERE family_id=? AND recipient_role=? AND state='pending'").run(p.family.id, p.role);
      return send(res, 200, {enabled: b.enabled, channel}), true;
    }

    if (pathname === '/api/v1/me/notifications' && req.method === 'GET') {
      const p = resolvePrincipal(req);
      await dispatchExternalOutbox(p.family.id, p.role);
      const sub = db.prepare('SELECT enabled FROM notification_subscriptions WHERE family_id=? AND recipient_role=? AND revoked_at IS NULL ORDER BY updated DESC LIMIT 1')
        .get(p.family.id, p.role);
      const rows = db.prepare("SELECT id, summary_id, event_type, message, state, created, delivered_at, read_at FROM notification_outbox WHERE family_id=? AND recipient_role=? AND state IN ('delivered','read') ORDER BY created DESC LIMIT 20")
        .all(p.family.id, p.role);
      return send(res, 200, {
        enabled: !!sub?.enabled,
        notifications: rows.map(r => ({id: r.id, summaryId: r.summary_id, eventType: r.event_type, message: r.message, state: r.state, created: r.created, deliveredAt: r.delivered_at, readAt: r.read_at}))
      }), true;
    }

    match = pathname.match(/^\/api\/v1\/me\/notifications\/([a-zA-Z0-9_-]{4,40})\/read$/);
    if (match && req.method === 'POST') {
      const p = resolvePrincipal(req);
      const updated = db.prepare("UPDATE notification_outbox SET state='read', read_at=? WHERE id=? AND family_id=? AND recipient_role=? AND state IN ('delivered','read')")
        .run(Date.now(), match[1], p.family.id, p.role);
      if (!updated.changes) fail(404, 'Notification not found.');
      return send(res, 200, {ok: true}), true;
    }

    send(res, 404, {error: 'Endpoint not found.'});
    return true;
  }

  return {
    clean,
    audit,
    resolvePrincipal,
    familyState,
    updatePolicy,
    recordApproval,
    updatePause,
    reviewSummary,
    submitCheck,
    deleteSummaries,
    deleteFamily,
    emitFamilyUpdate,
    closeStreams,
    handle
  };
}
