import {randomBytes} from 'node:crypto';

const uid = () => randomBytes(16).toString('base64url');

/**
 * Guardian verification adapter (DPDP Rules 2025 / privacy baseline).
 * Without a configured verification provider (GUARDIAN_VERIFY_URL), accounts stay explicitly
 * in 'unverified_academic' mode and never fabricate verified guardianship.
 */
export function createGuardianService(db, config = {}) {
  function getStatus(accountId) {
    const row = db.prepare('SELECT status, method, reference_id, verified_at, updated FROM guardian_verifications WHERE account_id=? ORDER BY updated DESC LIMIT 1')
      .get(accountId);
    if (!row) {
      return {status: 'unverified_academic', method: 'self_declaration_academic', verifiedAt: null, providerConfigured: !!(config.verifyUrl ?? process.env.GUARDIAN_VERIFY_URL)};
    }
    return {
      status: row.status,
      method: row.method,
      referenceId: row.reference_id || null,
      verifiedAt: row.verified_at || null,
      providerConfigured: !!(config.verifyUrl ?? process.env.GUARDIAN_VERIFY_URL)
    };
  }

  async function verify(account, payload = {}, overrideConfig = {}) {
    const url = overrideConfig.verifyUrl ?? config.verifyUrl ?? process.env.GUARDIAN_VERIFY_URL ?? '';
    const secret = overrideConfig.verifySecret ?? config.verifySecret ?? process.env.GUARDIAN_VERIFY_SECRET ?? '';
    const fetchImpl = overrideConfig.fetch ?? config.fetch ?? fetch;
    const now = Date.now();

    if (!url) {
      db.prepare(`INSERT INTO guardian_verifications (id, account_id, status, method, reference_id, verified_at, updated)
        VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(account_id) DO UPDATE SET status='unverified_academic', method='self_declaration_academic', updated=excluded.updated`)
        .run(uid(), account.account_id, 'unverified_academic', 'self_declaration_academic', null, null, now);
      return {
        status: 'unverified_academic',
        verified: false,
        message: 'External guardian verification provider is not configured. Remaining in academic pilot mode.'
      };
    }

    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(secret ? {Authorization: `Bearer ${secret}`} : {})
      },
      body: JSON.stringify({
        accountId: account.account_id,
        username: account.username,
        token: typeof payload.verificationToken === 'string' ? payload.verificationToken.slice(0, 256) : '',
        method: typeof payload.method === 'string' ? payload.method.slice(0, 40) : 'adapter'
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) {
      throw Object.assign(new Error('Guardian verification service is unavailable.'), {status: 503});
    }
    const result = await res.json();
    const verified = result?.verified === true;
    const status = verified ? 'verified_adapter' : 'rejected';
    const method = typeof result?.method === 'string' ? result.method.slice(0, 40) : 'adapter';
    const refId = typeof result?.referenceId === 'string' ? result.referenceId.slice(0, 80) : null;
    db.prepare(`INSERT INTO guardian_verifications (id, account_id, status, method, reference_id, verified_at, updated)
      VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(account_id) DO UPDATE SET status=excluded.status, method=excluded.method, reference_id=excluded.reference_id, verified_at=excluded.verified_at, updated=excluded.updated`)
      .run(uid(), account.account_id, status, method, refId, verified ? now : null, now);
    return {status, verified, method, referenceId: refId, verifiedAt: verified ? now : null};
  }

  return {getStatus, verify};
}

