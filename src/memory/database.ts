import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { children, info, uuid, type Asset } from './catalog.js';

const memoryColumns = [
  'thread_id', 'source_updated_at', 'raw_memory', 'rollout_summary', 'generated_at', 'rollout_slug',
] as const;
const required = memoryColumns.slice(0, 5);
type MemoryRow = Record<string, string | number | null>;

type StagingDirectory = () => string | Promise<string>;

async function readOnlyDatabasePath(path: string, staging: StagingDirectory) {
  const wal = await info(path + '-wal');
  // SQLite may create WAL and shared-memory sidecars even on a read-only connection.
  if (wal && !wal.isFile()) throw new Error('Invalid Codex memory database WAL: ' + path);
  if (!wal?.size) return pathToFileURL(path).href + '?immutable=1';

  const database = await info(path);
  const directory = await mkdtemp(join(await staging(), 'sqlite-'));
  const snapshot = join(directory, basename(path));
  await copyFile(path, snapshot);
  await copyFile(path + '-wal', snapshot + '-wal');
  const unchanged = async (source: string, before: typeof database) => {
    const after = await info(source);
    return after?.ino === before?.ino && after?.size === before?.size && after?.mtimeMs === before?.mtimeMs;
  };
  if (!await unchanged(path, database) || !await unchanged(path + '-wal', wal)) {
    throw new Error('Codex memory database changed while creating a read-only snapshot: ' + path);
  }
  return snapshot;
}

async function openMemoryDatabase(home: string, staging?: StagingDirectory) {
  const items = (await children(home)).filter(item => item.isFile() && /^(memories|state)_\d+\.sqlite$/.test(item.name));
  items.sort((a, b) => a.name.split('_')[0].localeCompare(b.name.split('_')[0]) ||
    Number(b.name.match(/\d+/)![0]) - Number(a.name.match(/\d+/)![0]));
  if (!items.length) return;
  const { DatabaseSync } = await import('node:sqlite');
  for (const item of items) {
    const path = join(home, item.name);
    const database = new DatabaseSync(staging ? await readOnlyDatabasePath(path, staging) : path, { readOnly: Boolean(staging) });
    try {
      database.exec('PRAGMA trusted_schema = OFF; PRAGMA busy_timeout = 5000');
      const table = database.prepare("SELECT type FROM sqlite_schema WHERE name = 'stage1_outputs'").get();
      const available = new Set(database.prepare('PRAGMA table_info(stage1_outputs)').all().map(column => column.name));
      if (table?.type === 'table' && required.every(column => available.has(column))) {
        const columns = memoryColumns.filter(column => available.has(column));
        return { database, columns };
      }
    } catch (error) {
      database.close();
      throw error;
    }
    database.close();
  }
}

export async function exportMemoryRows(home: string, ids?: Set<string>): Promise<Asset[]> {
  if (ids?.size === 0) return [];
  let directory: string | undefined;
  try {
    const store = await openMemoryDatabase(home, async () => directory ??= await mkdtemp(join(tmpdir(), 'agent-hive-memory-')));
    if (!store) return [];
    const { database, columns } = store;
    try {
      const projection = 'SELECT ' + columns.join(', ') + ' FROM stage1_outputs';
      const rows = ids ? selectMemoryRows(database, projection, ids) : database.prepare(projection).iterate();
      const assets: Asset[] = [];
      for (const row of rows) {
        const id = row.thread_id;
        if (typeof id === 'string' && uuid.test(id)) {
          assets.push({ entry: { area: 'codex-memory-db', path: id.toLowerCase() + '.json' },
            source: Buffer.from(JSON.stringify({ ...row, thread_id: id.toLowerCase() })) });
        }
      }
      return assets;
    } finally { database.close(); }
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true });
  }
}

function* selectMemoryRows(database: DatabaseSync, projection: string, ids: Set<string>) {
  const select = database.prepare(projection + ' WHERE thread_id = ?');
  for (const id of ids) yield* select.iterate(id);
}

export async function restoreMemoryRows(home: string, files: { entry: { path: string }; source: string }[], staging?: string) {
  if (!files.length) return { added: 0, identical: 0, conflicts: [] as string[] };
  const rows = [];
  const seen = new Set<string>();
  for (const { entry, source } of files) {
    const row = JSON.parse(await readFile(source, 'utf8')) as MemoryRow;
    if (!row || typeof row.thread_id !== 'string' || row.thread_id !== basename(entry.path, '.json') ||
        typeof row.raw_memory !== 'string' || typeof row.rollout_summary !== 'string' ||
        !Number.isSafeInteger(row.source_updated_at) || !Number.isSafeInteger(row.generated_at) ||
        (row.rollout_slug != null && typeof row.rollout_slug !== 'string')) {
      throw new Error('Invalid Codex memory record ' + entry.path);
    }
    const id = row.thread_id.toLowerCase();
    if (seen.has(id)) throw new Error('Duplicate Codex memory UUID ' + id);
    seen.add(id);
    rows.push({ path: entry.path, row, id });
  }
  const dryRun = staging !== undefined;
  const store = await openMemoryDatabase(home, staging === undefined ? undefined : () => staging);
  if (!store) throw new Error('Open Codex once on the destination to initialize a compatible local memory database, then retry');
  const { database, columns } = store;
  const conflicts: string[] = [];
  let added = 0;
  let identical = 0;
  try {
    database.exec(dryRun ? 'BEGIN' : 'BEGIN IMMEDIATE');
    const projection = 'SELECT ' + columns.join(', ') + ' FROM stage1_outputs WHERE thread_id = ?';
    const select = database.prepare(projection);
    const findThread = database.prepare(projection + ' COLLATE NOCASE');
    const legacyReference = database.prepare('PRAGMA foreign_key_list(stage1_outputs)').all()
      .some(key => key.table === 'threads' && key.from === 'thread_id');
    const indexedThread = legacyReference ? database.prepare('SELECT id FROM threads WHERE id = ?') : undefined;
    const insert = dryRun ? undefined : database.prepare('INSERT INTO stage1_outputs (' + columns.join(', ') +
      ') VALUES (' + columns.map(() => '?').join(', ') + ')');
    for (const { path, row, id } of rows) {
      const existing = select.get(id) ?? findThread.get(id);
      if (existing) {
        if (columns.slice(1).every(column => (existing[column] ?? null) === (row[column] ?? null))) identical++;
        else conflicts.push('codex-memory-db:' + path);
      } else if (indexedThread && !indexedThread.get(id)) {
        conflicts.push('codex-memory-db:' + path + ' (thread is not indexed on the destination)');
      } else {
        insert?.run(...columns.map((column): SQLInputValue => column === 'thread_id' ? id : row[column] ?? null));
        added++;
      }
    }
    database.exec(dryRun ? 'ROLLBACK' : 'COMMIT');
    return { added, identical, conflicts };
  } finally { database.close(); }
}
