// Forward-only local migrations preserve existing prototype families and summaries.
const migrations = [
  `CREATE TABLE IF NOT EXISTS families (id TEXT PRIMARY KEY, child_hash TEXT UNIQUE, parent_hash TEXT UNIQUE, pair_hash TEXT, pair_expiry INTEGER, age TEXT, policy TEXT, revision INTEGER, child_ok INTEGER DEFAULT 0, parent_ok INTEGER DEFAULT 0, paused INTEGER DEFAULT 0);
   CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, family TEXT, created INTEGER, payload TEXT, request_id TEXT, UNIQUE(family, request_id));`,
  `CREATE TABLE accounts (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, recovery_hash TEXT NOT NULL, created INTEGER NOT NULL);
   CREATE TABLE sessions (id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, created INTEGER NOT NULL, expires INTEGER NOT NULL);
   CREATE INDEX sessions_account ON sessions(account_id);
   ALTER TABLE families ADD COLUMN parent_account_id TEXT REFERENCES accounts(id);
   CREATE UNIQUE INDEX family_parent_account ON families(parent_account_id);`,
  `ALTER TABLE families ADD COLUMN permission_epoch INTEGER NOT NULL DEFAULT 0;`,
  `CREATE TABLE analysis_requests (family TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE, request_id TEXT NOT NULL, revision INTEGER NOT NULL, permission_epoch INTEGER NOT NULL, PRIMARY KEY (family, request_id));`,
  `CREATE TABLE managed_apps (family TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE, package TEXT NOT NULL, label TEXT NOT NULL, blocked INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(family,package));`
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
