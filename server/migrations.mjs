// Forward-only local migrations preserve existing prototype families and summaries.
const migrations = [
  `CREATE TABLE IF NOT EXISTS families (id TEXT PRIMARY KEY, child_hash TEXT UNIQUE, parent_hash TEXT UNIQUE, pair_hash TEXT, pair_expiry INTEGER, age TEXT, policy TEXT, revision INTEGER, child_ok INTEGER DEFAULT 0, parent_ok INTEGER DEFAULT 0, paused INTEGER DEFAULT 0);
   CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, family TEXT, created INTEGER, payload TEXT, request_id TEXT, UNIQUE(family, request_id));`,
  `CREATE TABLE accounts (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, recovery_hash TEXT NOT NULL, created INTEGER NOT NULL);
   CREATE TABLE sessions (id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, created INTEGER NOT NULL, expires INTEGER NOT NULL);
   CREATE INDEX sessions_account ON sessions(account_id);
   ALTER TABLE families ADD COLUMN parent_account_id TEXT REFERENCES accounts(id);
   CREATE UNIQUE INDEX family_parent_account ON families(parent_account_id);`,
  `ALTER TABLE families ADD COLUMN state_version INTEGER NOT NULL DEFAULT 1;
   ALTER TABLE families ADD COLUMN data_generation INTEGER NOT NULL DEFAULT 1;
   ALTER TABLE families ADD COLUMN lifecycle_state TEXT NOT NULL DEFAULT 'active';
   ALTER TABLE families ADD COLUMN created INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE events ADD COLUMN review_version INTEGER NOT NULL DEFAULT 1;
   ALTER TABLE events ADD COLUMN review_updated INTEGER;
   ALTER TABLE events ADD COLUMN review_actor TEXT;
   CREATE TABLE invitations (
     id TEXT PRIMARY KEY,
     family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
     intended_role TEXT NOT NULL,
     purpose TEXT NOT NULL DEFAULT 'join',
     issued_by TEXT NOT NULL,
     code_hash TEXT NOT NULL,
     code_hint TEXT NOT NULL,
     created INTEGER NOT NULL,
     expires INTEGER NOT NULL,
     used_at INTEGER,
     revoked_at INTEGER
   );
   CREATE INDEX invitations_family ON invitations(family_id, created);
   CREATE INDEX invitations_code ON invitations(code_hash);
   CREATE TABLE devices (
     id TEXT PRIMARY KEY,
     family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
     member_role TEXT NOT NULL DEFAULT 'teen',
     platform TEXT NOT NULL DEFAULT 'browser',
     label TEXT NOT NULL DEFAULT 'Teen device',
     token_hash TEXT UNIQUE,
     generation INTEGER NOT NULL DEFAULT 1,
     created INTEGER NOT NULL,
     last_seen INTEGER,
     revoked_at INTEGER
   );
   CREATE INDEX devices_family ON devices(family_id, revoked_at);
   CREATE TABLE device_statuses (
     device_id TEXT PRIMARY KEY REFERENCES devices(id) ON DELETE CASCADE,
     family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
     status_version INTEGER NOT NULL DEFAULT 0,
     accessibility_enabled INTEGER NOT NULL DEFAULT 0,
     notifications_enabled INTEGER NOT NULL DEFAULT 0,
     queued_count INTEGER NOT NULL DEFAULT 0,
     reason_code TEXT NOT NULL DEFAULT 'unknown',
     observed_at INTEGER NOT NULL,
     received_at INTEGER NOT NULL
   );
   CREATE TABLE agreement_revisions (
     id TEXT PRIMARY KEY,
     family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
     revision INTEGER NOT NULL,
     policy TEXT NOT NULL,
     disclosure_version TEXT NOT NULL DEFAULT 'v1',
     created INTEGER NOT NULL,
     created_by TEXT NOT NULL,
     UNIQUE(family_id, revision)
   );
   CREATE TABLE approvals (
     id TEXT PRIMARY KEY,
     family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
     revision INTEGER NOT NULL,
     role TEXT NOT NULL,
     actor_id TEXT,
     approved INTEGER NOT NULL,
     updated INTEGER NOT NULL,
     UNIQUE(family_id, revision, role)
   );
   CREATE TABLE check_attempts (
     family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
     request_id TEXT NOT NULL,
     device_id TEXT,
     revision INTEGER NOT NULL,
     data_generation INTEGER NOT NULL,
     state TEXT NOT NULL,
     lease_expires INTEGER NOT NULL,
     summary_id TEXT,
     created INTEGER NOT NULL,
     PRIMARY KEY(family_id, request_id)
   );
   CREATE TABLE lifecycle_requests (
     id TEXT PRIMARY KEY,
     family_id TEXT,
     account_id TEXT,
     actor_role TEXT NOT NULL,
     kind TEXT NOT NULL,
     state TEXT NOT NULL,
     payload TEXT,
     created INTEGER NOT NULL,
     expires INTEGER
   );
   CREATE INDEX lifecycle_family ON lifecycle_requests(family_id, created);
   CREATE TABLE audit_events (
     id TEXT PRIMARY KEY,
     family_id TEXT,
     account_id TEXT,
     actor_role TEXT NOT NULL,
     action TEXT NOT NULL,
     reason TEXT,
     created INTEGER NOT NULL
   );
   CREATE INDEX audit_family ON audit_events(family_id, created);
   CREATE TABLE notification_subscriptions (
     id TEXT PRIMARY KEY,
     family_id TEXT REFERENCES families(id) ON DELETE CASCADE,
     account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,
     device_id TEXT REFERENCES devices(id) ON DELETE CASCADE,
     recipient_role TEXT NOT NULL,
     enabled INTEGER NOT NULL DEFAULT 0,
     channel TEXT NOT NULL DEFAULT 'in_app',
     updated INTEGER NOT NULL,
     revoked_at INTEGER
   );
   CREATE INDEX notif_sub_family ON notification_subscriptions(family_id, recipient_role);
   CREATE TABLE notification_outbox (
     id TEXT PRIMARY KEY,
     family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
     summary_id TEXT NOT NULL,
     recipient_role TEXT NOT NULL,
     event_type TEXT NOT NULL DEFAULT 'SUMMARY_READY',
     message TEXT NOT NULL,
     state TEXT NOT NULL DEFAULT 'pending',
     attempts INTEGER NOT NULL DEFAULT 0,
     next_retry INTEGER NOT NULL,
     created INTEGER NOT NULL,
     delivered_at INTEGER,
     read_at INTEGER,
     UNIQUE(summary_id, recipient_role)
   );
   CREATE INDEX notif_outbox_family ON notification_outbox(family_id, state, created);
   INSERT OR IGNORE INTO devices (id, family_id, member_role, platform, label, token_hash, generation, created)
     SELECT 'dev_' || id, id, 'teen', 'legacy', 'Teen device', child_hash, 1, 0 FROM families WHERE child_hash IS NOT NULL;
   INSERT OR IGNORE INTO agreement_revisions (id, family_id, revision, policy, disclosure_version, created, created_by)
     SELECT 'rev_' || id || '_' || COALESCE(revision,1), id, COALESCE(revision,1), COALESCE(policy,'{}'), 'v1', 0, 'migration' FROM families;`,
  `CREATE TABLE memberships (
     id TEXT PRIMARY KEY,
     family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
     account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,
     role TEXT NOT NULL,
     label TEXT NOT NULL DEFAULT '',
     age_band TEXT,
     status TEXT NOT NULL DEFAULT 'active',
     created INTEGER NOT NULL,
     revoked_at INTEGER
   );
   CREATE INDEX memberships_family ON memberships(family_id, status);
   CREATE INDEX memberships_account ON memberships(account_id, status);
   CREATE TABLE teen_states (
     teen_id TEXT PRIMARY KEY,
     family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
     label TEXT NOT NULL DEFAULT 'Teen',
     age TEXT NOT NULL DEFAULT '13–15',
     policy TEXT NOT NULL,
     revision INTEGER NOT NULL DEFAULT 1,
     child_ok INTEGER NOT NULL DEFAULT 0,
     parent_ok INTEGER NOT NULL DEFAULT 0,
     paused INTEGER NOT NULL DEFAULT 0,
     state_version INTEGER NOT NULL DEFAULT 1,
     data_generation INTEGER NOT NULL DEFAULT 1,
     created INTEGER NOT NULL DEFAULT 0
   );
   CREATE INDEX teen_states_family ON teen_states(family_id);
   ALTER TABLE devices ADD COLUMN teen_id TEXT;
   ALTER TABLE events ADD COLUMN teen_id TEXT;
   ALTER TABLE check_attempts ADD COLUMN teen_id TEXT;
   ALTER TABLE lifecycle_requests ADD COLUMN teen_id TEXT;
   ALTER TABLE invitations ADD COLUMN target_teen_id TEXT;
   CREATE TABLE agreement_revisions_v4 (
     id TEXT PRIMARY KEY,
     family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
     teen_id TEXT NOT NULL,
     revision INTEGER NOT NULL,
     policy TEXT NOT NULL,
     disclosure_version TEXT NOT NULL DEFAULT 'v1',
     created INTEGER NOT NULL,
     created_by TEXT NOT NULL,
     UNIQUE(family_id, teen_id, revision)
   );
   INSERT INTO agreement_revisions_v4 (id, family_id, teen_id, revision, policy, disclosure_version, created, created_by)
     SELECT id, family_id, family_id, revision, policy, disclosure_version, created, created_by FROM agreement_revisions;
   DROP TABLE agreement_revisions;
   ALTER TABLE agreement_revisions_v4 RENAME TO agreement_revisions;
   CREATE TABLE approvals_v4 (
     id TEXT PRIMARY KEY,
     family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
     teen_id TEXT NOT NULL,
     revision INTEGER NOT NULL,
     role TEXT NOT NULL,
     actor_id TEXT,
     approved INTEGER NOT NULL,
     updated INTEGER NOT NULL,
     UNIQUE(family_id, teen_id, revision, role)
   );
   INSERT INTO approvals_v4 (id, family_id, teen_id, revision, role, actor_id, approved, updated)
     SELECT id, family_id, family_id, revision, role, actor_id, approved, updated FROM approvals;
   DROP TABLE approvals;
   ALTER TABLE approvals_v4 RENAME TO approvals;
   INSERT OR IGNORE INTO teen_states (teen_id, family_id, label, age, policy, revision, child_ok, parent_ok, paused, state_version, data_generation, created)
     SELECT id, id, 'Teen', COALESCE(age,'13–15'), COALESCE(policy,'{}'), COALESCE(revision,1), COALESCE(child_ok,0), COALESCE(parent_ok,0), COALESCE(paused,0), COALESCE(state_version,1), COALESCE(data_generation,1), COALESCE(created,0) FROM families;
   INSERT OR IGNORE INTO memberships (id, family_id, account_id, role, label, age_band, status, created)
     SELECT 'mem_p_' || id, id, parent_account_id, 'parent', 'Parent', NULL, 'active', COALESCE(created,0) FROM families WHERE parent_account_id IS NOT NULL;
   INSERT OR IGNORE INTO memberships (id, family_id, account_id, role, label, age_band, status, created)
     SELECT 'mem_t_' || id, id, NULL, 'teen', 'Teen', age, 'active', COALESCE(created,0) FROM families WHERE child_hash IS NOT NULL;
   UPDATE devices SET teen_id = family_id WHERE teen_id IS NULL;
   UPDATE events SET teen_id = family WHERE teen_id IS NULL;
   UPDATE check_attempts SET teen_id = family_id WHERE teen_id IS NULL;
   UPDATE lifecycle_requests SET teen_id = family_id WHERE teen_id IS NULL;`,
  `ALTER TABLE notification_subscriptions ADD COLUMN push_token TEXT;
   CREATE TABLE guardian_verifications (
     id TEXT PRIMARY KEY,
     account_id TEXT NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,
     status TEXT NOT NULL DEFAULT 'unverified_academic',
     method TEXT NOT NULL DEFAULT 'self_declaration_academic',
     reference_id TEXT,
     verified_at INTEGER,
     updated INTEGER NOT NULL
   );`
];

export function migrate(db) {
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied INTEGER NOT NULL)');
  const version = db.prepare('SELECT COALESCE(MAX(version),0) AS version FROM schema_migrations').get().version;
  if (version > migrations.length) throw new Error('Database version is newer than this application. Restore the matching application version.');
  for (let i = version; i < migrations.length; i++) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(migrations[i]);
      db.prepare('INSERT INTO schema_migrations VALUES (?,?)').run(i + 1, Date.now());
      db.exec('COMMIT');
    } catch (error) {db.exec('ROLLBACK'); throw error;}
  }
}
