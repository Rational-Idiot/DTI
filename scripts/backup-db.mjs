import {DatabaseSync} from 'node:sqlite';
import {copyFile, mkdir, mkdtemp, rename, rm, stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

function quoteSqlitePath(p) {
  return `'${p.replace(/'/g, "''")}'`;
}

export async function verifySqlite(dbPath) {
  const db = new DatabaseSync(dbPath, {readOnly: true});
  try {
    const integrity = db.prepare('PRAGMA integrity_check').get();
    if (integrity?.integrity_check !== 'ok') {
      throw new Error(`SQLite integrity check failed: ${JSON.stringify(integrity)}`);
    }
    const version = db.prepare('SELECT COALESCE(MAX(version),0) AS v FROM schema_migrations').get().v;
    return {ok: true, schemaVersion: version};
  } finally {
    db.close();
  }
}

export async function backupDatabase(sourcePath, destinationPath) {
  await stat(sourcePath);
  await mkdir(path.dirname(destinationPath), {recursive: true, mode: 0o700});
  await rm(destinationPath, {force: true});
  const db = new DatabaseSync(sourcePath);
  try {
    db.exec(`VACUUM INTO ${quoteSqlitePath(path.resolve(destinationPath))}`);
  } finally {
    db.close();
  }
  return verifySqlite(destinationPath);
}

export async function restoreDatabase(backupPath, targetPath) {
  const verified = await verifySqlite(backupPath);
  await mkdir(path.dirname(targetPath), {recursive: true, mode: 0o700});
  const tmpDir = await mkdtemp(path.join(path.dirname(targetPath), '.restore-'));
  const staged = path.join(tmpDir, path.basename(targetPath));
  try {
    await copyFile(backupPath, staged);
    await rm(`${targetPath}-wal`, {force: true});
    await rm(`${targetPath}-shm`, {force: true});
    await rename(staged, targetPath);
  } finally {
    await rm(tmpDir, {recursive: true, force: true});
  }
  return {restored: true, ...verified};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const defaultDb = path.join(path.resolve(process.env.DATA_DIR || path.join(root, 'data')), 'kavach.sqlite');
  const [cmd, arg, flag] = process.argv.slice(2);
  if (cmd === 'backup' && arg) {
    const result = await backupDatabase(defaultDb, path.resolve(arg));
    console.log(JSON.stringify({action: 'backup', target: path.resolve(arg), ...result}));
  } else if (cmd === 'verify' && arg) {
    const result = await verifySqlite(path.resolve(arg));
    console.log(JSON.stringify({action: 'verify', target: path.resolve(arg), ...result}));
  } else if (cmd === 'restore' && arg && flag === '--force') {
    const result = await restoreDatabase(path.resolve(arg), defaultDb);
    console.log(JSON.stringify({action: 'restore', target: defaultDb, ...result}));
  } else {
    console.error('Usage: node scripts/backup-db.mjs <backup|verify> <file> | restore <file> --force');
    process.exit(1);
  }
}

