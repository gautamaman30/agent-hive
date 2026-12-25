import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { constants, createReadStream, createWriteStream } from 'node:fs';
import { copyFile, link, mkdir, mkdtemp, open, realpath, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, posix, resolve } from 'node:path';
import { Readable, type Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { unpackArchive, writeArchive } from './memory/archive.js';
import {
  catalog, claudeMemoryProject, claudeSlug, codexDatabaseHome, codexFilename, entryAllowed, homes, info, isAbsolutePath,
  files as localFiles, jsonLines, missing, portablePath, safeParent, within, zstd,
  type Asset, type Area, type Entry, type Header, type Selection,
} from './memory/catalog.js';
import { exportMemoryRows, restoreMemoryRows } from './memory/database.js';

export type { Selection } from './memory/catalog.js';
export interface ImportOptions {
  cwd?: string;
  fromCwd?: string;
  claudeMemoryDir?: string;
  dryRun?: boolean;
  skipConflicts?: boolean;
}
interface Installation { entry: Entry; source: string; root: string; path: string; target: string; alternate?: string }

export async function listMemory(selection: Selection = {}, cwd = process.cwd()) {
  const result = await selectionAssets(selection, cwd, true);
  return { scope: result.header.scope, sourceCwd: result.header.sourceCwd, sessions: result.sessions,
    files: result.assets.map(({ entry }) => ({ id: fileId(entry), area: entry.area, path: entry.path })) };
}

function fileId(entry: Entry) {
  return entry.area + ':' + entry.path;
}

async function selectionAssets(selection: Selection, cwd: string, listing = false) {
  const files = selection.files;
  if (files !== undefined && (!Array.isArray(files) || !files.length ||
      files.some(file => typeof file !== 'string' || !file) || selection.sessionIds !== undefined)) {
    throw new Error('Select exact memory file IDs or session UUIDs');
  }
  const { header, assets, root, sessions, codexMetadataIds } = await catalog(selection, cwd);
  if (selection.provider !== 'claude' && (!files || files.some(file => file.startsWith('codex-memory-db:')))) {
    const ids = header.scope === 'project' || header.scope === 'sessions' ? codexMetadataIds : undefined;
    if (ids?.size !== 0) assets.push(...await exportMemoryRows(await canonical(codexDatabaseHome(root.codex)), ids));
  }
  let selected = assets;
  if (files) {
    const requested = new Set(files);
    selected = assets.filter(({ entry }) => requested.delete(fileId(entry)));
    if (requested.size) throw new Error('Memory files not found: ' + [...requested].join(', '));
  }
  if (!listing) {
    if (selected.length === 0) throw new Error('No local memory or sessions matched the selection');
    const mappings = new Map<string, string>();
    const rollouts = new Map<string, CodexRollout[]>();
    for (const { entry } of selected) {
      const rollout = codexRollout(entry, entry.path);
      if (rollout) registerIncomingRollout(rollout, mappings, rollouts);
    }
  }
  return { header, assets: selected, sessions: files ? [] : sessions };
}

function exportSummary(snapshot: Awaited<ReturnType<typeof selectionAssets>>) {
  return { scope: snapshot.header.scope, sourceCwd: snapshot.header.sourceCwd,
    sessions: snapshot.sessions, files: snapshot.assets.length };
}

export async function exportMemory(output: string | Writable, selection: Selection = {}, cwd = process.cwd()) {
  if (typeof output === 'string' && !output.trim()) throw new Error('A bundle file is required');
  const snapshot = await selectionAssets(selection, cwd);
  if (typeof output !== 'string') {
    await writeArchive(snapshot.header, snapshot.assets, output);
    return exportSummary(snapshot);
  }
  const file = resolve(cwd, output);
  const temporary = join(dirname(file), '.' + basename(file) + '.' + randomUUID() + '.tmp');
  const handle = await open(temporary, 'wx', 0o600);
  try {
    await writeArchive(snapshot.header, snapshot.assets, handle.createWriteStream());
    await link(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
  return { ...exportSummary(snapshot), file };
}

async function withArchive<T>(input: string | Readable, cwd: string,
  action: (archive: Awaited<ReturnType<typeof unpackArchive>>, staging: string) => Promise<T>) {
  if (typeof input === 'string' && !input.trim()) throw new Error('A bundle file is required');
  const staging = await mkdtemp(join(tmpdir(), 'agent-hive-memory-'));
  try {
    const archive = await unpackArchive(typeof input === 'string' ? createReadStream(resolve(cwd, input)) : input, staging);
    return await action(archive, staging);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

export async function inspectMemory(input: string | Readable, cwd = process.cwd()) {
  return withArchive(input, cwd, async ({ header, files }) => ({
    ...header, files: files.map(({ entry }) => entry),
  }));
}

function validateImport(options: ImportOptions) {
  for (const value of [options.cwd, options.fromCwd, options.claudeMemoryDir]) {
    if (value !== undefined && (typeof value !== 'string' || !value.trim() || value.includes('\0'))) {
      throw new Error('Invalid import path');
    }
  }
  for (const value of [options.dryRun, options.skipConflicts]) {
    if (value !== undefined && typeof value !== 'boolean') throw new Error('Invalid import flag');
  }
  if (options.fromCwd && (!options.cwd || !isAbsolutePath(options.fromCwd))) {
    throw new Error('fromCwd requires an absolute source path and a destination cwd');
  }
}

async function canonical(path: string): Promise<string> {
  try { return await realpath(path); }
  catch (error) {
    if (!missing(error) || await info(path)) throw error;
    const parent = dirname(path);
    if (parent === path) throw error;
    return join(await canonical(parent), basename(path));
  }
}

function projectMapper(header: Header, options: ImportOptions, destination?: string) {
  const source = options.fromCwd ?? header.sourceCwd;
  if (destination && !source && header.scope === 'sessions') {
    throw new Error('These sessions have multiple or unknown project paths. Supply fromCwd to rebase one source path.');
  }
  if (destination && !source && header.scope === 'all') {
    throw new Error('Supply fromCwd to rebase a whole-store bundle exported without a source cwd');
  }
  return (value: unknown) => {
    if (!source || !destination || !isAbsolutePath(value)) return value;
    const difference = within(source, value);
    return difference === undefined ? value : portablePath(destination, difference);
  };
}

async function pathRebased(file: Asset & { source: string }, staged: string, mapProject: (value: unknown) => unknown) {
  const { entry, source } = file;
  const codex = isCodexRollout(entry);
  const claude = entry.area === 'claude' && entry.path.endsWith('.jsonl');
  if (!codex && !claude) return source;
  let changed = false;
  async function* rewritten() {
    for await (const [line, record] of jsonLines(source)) {
      const payload = record?.payload as Record<string, unknown> | undefined;
      const metadata = claude ? record : ['session_meta', 'turn_context'].includes(String(record?.type)) ? payload : undefined;
      const field = entry.path === 'history.jsonl' ? 'project' : 'cwd';
      let edited = false;
      if (metadata && isAbsolutePath(metadata[field])) {
        const mapped = mapProject(metadata[field]);
        if (mapped !== metadata[field]) {
          metadata[field] = mapped;
          edited = true;
        }
      }
      if (codex && Array.isArray(metadata?.runtime_workspace_roots)) {
        const roots = metadata.runtime_workspace_roots.map(mapProject);
        if (roots.some((root, index) => root !== (metadata.runtime_workspace_roots as unknown[])[index])) {
          metadata.runtime_workspace_roots = roots;
          edited = true;
        }
      }
      changed ||= edited;
      yield (edited ? JSON.stringify(record) : line) + '\n';
    }
  }
  const compress = source.endsWith('.zst') ? (await zstd()).createZstdCompress() : undefined;
  const output = createWriteStream(staged, { mode: 0o600, flags: 'wx' });
  if (compress) await pipeline(Readable.from(rewritten()), compress, output);
  else await pipeline(Readable.from(rewritten()), output);
  return changed ? staged : source;
}

function isCodexRollout(entry: Entry) {
  return entry.area === 'codex' && codexFilename.test(posix.basename(entry.path));
}

interface CodexRollout { id: string; segment?: string; archived: boolean; target: string }

function codexRollout(entry: Entry, target: string): CodexRollout | undefined {
  if (entry.area !== 'codex') return;
  const match = codexFilename.exec(posix.basename(entry.path));
  if (!match) return;
  return { id: match[1].toLowerCase(), segment: match[2]?.toLowerCase(), archived: entry.path.startsWith('archived_sessions/'), target };
}

function codexRolloutConflict(rollout: CodexRollout, existing?: CodexRollout[]) {
  return existing?.find(other => destinationKey(other.target) !== destinationKey(rollout.target) &&
    (other.archived !== rollout.archived || other.segment === rollout.segment));
}

function registerRollout(rollouts: Map<string, CodexRollout[]>, rollout: CodexRollout) {
  const entries = rollouts.get(rollout.id) ?? [];
  entries.push(rollout);
  rollouts.set(rollout.id, entries);
}

function registerIncomingRollout(rollout: CodexRollout, mappings: Map<string, string>, rollouts: Map<string, CodexRollout[]>) {
  const { id, target } = rollout;
  const stem = target.replace(/\.zst$/i, '');
  const alternate = stem === target ? target + '.zst' : stem;
  const targetKey = destinationKey(target);
  const alternateKey = destinationKey(alternate);
  const duplicatePath = mappings.get(targetKey) ?? mappings.get(alternateKey);
  if (duplicatePath) {
    throw new Error(`Ambiguous paths map to the same Codex rollout for session UUID ${id}: ${duplicatePath} and ${target}`);
  }
  const conflict = codexRolloutConflict(rollout, rollouts.get(id));
  if (conflict) throw new Error(`Ambiguous rollouts for the same Codex session UUID ${id}: ${conflict.target} and ${target}`);
  mappings.set(targetKey, target);
  mappings.set(alternateKey, target);
  registerRollout(rollouts, rollout);
  return alternate;
}

async function destinationRollouts(root: string, incoming: Map<string, CodexRollout[]>) {
  const rollouts = new Map<string, CodexRollout[]>();
  if (!incoming.size) return rollouts;
  for (const directory of ['sessions', 'archived_sessions']) {
    for await (const path of localFiles(root, directory)) {
      const entry: Entry = { area: 'codex', path };
      const rollout = codexRollout(entry, join(root, path));
      if (rollout && incoming.has(rollout.id) && entryAllowed(entry)) registerRollout(rollouts, rollout);
    }
  }
  return rollouts;
}

function claudeMemorySlug(files: { entry: Entry }[], source?: string, recordedRoot?: string) {
  const anchor = recordedRoot ?? source;
  const slugs = new Set<string>();
  let closest = Infinity;
  let hasMemory = false;
  for (const { entry } of files) {
    const [top, slug, directory] = entry.path.split('/');
    if (entry.area !== 'claude' || top !== 'projects' || directory !== 'memory') continue;
    hasMemory = true;
    const project = entry.project ?? (anchor && slug === anchor.replace(/[^a-zA-Z0-9]/g, '-') ? anchor : undefined);
    const relative = anchor && project ? within(project, anchor) : undefined;
    if (anchor && (relative === undefined || recordedRoot && relative !== '')) continue;
    const distance = relative ? relative.split('/').length : 0;
    if (distance > closest) continue;
    if (distance < closest) slugs.clear();
    slugs.add(slug);
    closest = distance;
  }
  if (hasMemory && slugs.size !== 1) {
    throw new Error('Select one Claude memory project or export with a source cwd to override the memory directory');
  }
  return slugs.values().next().value;
}

function destinationKey(path: string) {
  return process.platform === 'linux' ? path : path.normalize('NFC').toLowerCase();
}

async function sameFile(left: string, right: string) {
  const a = await open(left, 'r');
  try {
    const b = await open(right, 'r');
    try {
      if ((await a.stat()).size !== (await b.stat()).size) return false;
      const first = Buffer.allocUnsafe(64 * 1024);
      const second = Buffer.allocUnsafe(first.length);
      for (let position = 0; ; ) {
        const { bytesRead } = await a.read(first, 0, first.length, position);
        const compared = await b.read(second, 0, bytesRead, position);
        if (bytesRead !== compared.bytesRead || !first.subarray(0, bytesRead).equals(second.subarray(0, bytesRead))) return false;
        if (!bytesRead) return true;
        position += bytesRead;
      }
    } finally { await b.close(); }
  } finally { await a.close(); }
}

function isLog({ entry }: Installation) {
  return (entry.area === 'codex' || entry.area === 'claude') &&
    ['session_index.jsonl', 'history.jsonl'].includes(entry.path);
}

async function mergeLog(item: Installation, staged: string) {
  const seen = new Set<string>();
  let added = 0;
  const key = (line: string, record?: Record<string, unknown>) =>
    item.entry.path === 'session_index.jsonl' && typeof record?.id === 'string' ? record.id.toLowerCase() :
      record ? JSON.stringify(record) : line;
  async function* merged() {
    for await (const [line, record] of jsonLines(item.target)) {
      seen.add(key(line, record));
      yield line + '\n';
    }
    for await (const [line, record] of jsonLines(item.source)) {
      if (!record || seen.has(key(line, record))) continue;
      seen.add(key(line, record));
      added++;
      yield line + '\n';
    }
  }
  await pipeline(Readable.from(merged()), createWriteStream(staged, { mode: 0o600, flags: 'wx' }));
  return added;
}

function fingerprint(file: NonNullable<Awaited<ReturnType<typeof info>>>) {
  return [file.dev, file.ino, file.mtimeMs, file.ctimeMs, file.size].join(':');
}

async function install(item: Installation, previous?: string) {
  if (!await safeParent(item.root, item.path)) throw new Error('Destination contains a symbolic link or non-directory: ' + item.target);
  await mkdir(dirname(item.target), { recursive: true, mode: 0o700 });
  if (!await safeParent(item.root, item.path)) throw new Error('Destination changed during import: ' + item.target);
  const temporary = join(dirname(item.target), '.agent-hive-' + randomUUID() + '.tmp');
  try {
    await copyFile(item.source, temporary, constants.COPYFILE_EXCL);
    if (previous === undefined) {
      if (item.alternate && await info(item.alternate)) throw new Error('Destination changed during import: ' + item.alternate);
      await link(temporary, item.target);
    } else {
      const current = await info(item.target);
      if (!current?.isFile() || fingerprint(current) !== previous) throw new Error('Destination changed during import: ' + item.target);
      await rename(temporary, item.target);
    }
  } finally { await rm(temporary, { force: true }); }
}

export async function importMemory(input: string | Readable, options: ImportOptions = {}, cwd = process.cwd()) {
  validateImport(options);
  return withArchive(input, cwd, async ({ header, files }, staging) => {
    const roots = homes();
    const areas = new Set(files.map(({ entry }) => entry.area));
    if (areas.has('codex') || areas.has('codex-memory-db')) roots.codex = await canonical(roots.codex);
    if (areas.has('claude') || areas.has('claude-memory')) roots.claude = await canonical(roots.claude);
    const destination = options.cwd !== undefined || header.scope === 'project'
      ? await realpath(resolve(cwd, options.cwd ?? '.')) : undefined;
    if (destination && !(await info(destination))?.isDirectory()) throw new Error('Destination cwd must be a directory');
    const mapProject = projectMapper(header, options, destination);
    const memory = options.claudeMemoryDir !== undefined ? await canonical(resolve(cwd, options.claudeMemoryDir)) : undefined;
    const sourceProject = options.fromCwd ?? header.sourceCwd;
    const recordedMemoryRoot = !options.fromCwd || options.fromCwd === header.sourceCwd ? header.sourceClaudeMemoryProject : undefined;
    const memorySlug = memory && !areas.has('claude-memory') ? claudeMemorySlug(files, sourceProject, recordedMemoryRoot) : undefined;
    const mappings = new Map<string, string>();
    const mapped: Installation[] = [];
    const incomingRollouts = new Map<string, CodexRollout[]>();
    const rows = files.filter(({ entry }) => entry.area === 'codex-memory-db');
    for (const { entry, source } of files) {
      if (entry.area === 'codex-memory-db') continue;
      let root: string;
      let path = entry.path;
      let mappedArea: Area = entry.area;
      if (entry.area === 'project') {
        root = destination!;
      } else if (entry.area === 'claude-memory') {
        if (memory) root = memory;
        else {
          const project = destination ?? entry.project;
          if (!project || !isAbsolute(project)) throw new Error('Specify a local destination cwd for Claude project memory');
          root = roots.claude;
          path = 'projects/' + claudeSlug(claudeMemoryProject(project)) + '/memory/' + path;
          mappedArea = 'claude';
        }
      } else {
        root = roots[entry.area];
        if (entry.area === 'claude' && path.startsWith('projects/')) {
          const parts = path.split('/');
          const original = entry.project ?? (sourceProject && parts[1] === sourceProject.replace(/[^a-zA-Z0-9]/g, '-')
            ? sourceProject : undefined);
          const project = mapProject(original);
          if (parts[2] === 'memory' && memory && parts[1] === memorySlug) {
            root = memory;
            path = parts.slice(3).join('/');
            mappedArea = 'claude-memory';
          } else if (typeof project === 'string' && project !== original) {
            parts[1] = claudeSlug(project);
            path = parts.join('/');
          }
        }
      }
      if (!entryAllowed({ area: mappedArea, path })) throw new Error('Invalid mapped memory path');
      const target = join(root, path);
      let alternate: string | undefined;
      const rollout = codexRollout(entry, target);
      if (rollout) {
        alternate = registerIncomingRollout(rollout, mappings, incomingRollouts);
      } else {
        const normalized = destinationKey(target);
        if (mappings.has(normalized)) throw new Error('Multiple bundle files map to ' + target);
        mappings.set(normalized, target);
      }
      mapped.push({ entry, source, root, path, target, alternate });
    }
    for (const target of mappings.keys()) {
      let parent = dirname(target);
      while (parent !== dirname(parent)) {
        if (mappings.has(parent)) throw new Error('Bundle files map to overlapping paths at ' + parent);
        parent = dirname(parent);
      }
    }

    const existingRollouts = await destinationRollouts(roots.codex, incomingRollouts);
    const candidates: Array<{ item: Installation; previous?: string }> = [];
    const conflicts: string[] = [];
    let identical = 0;
    for (const [index, file] of mapped.entries()) {
      const { root, path, target, alternate } = file;
      if (!await safeParent(root, path)) {
        conflicts.push(target);
        continue;
      }
      if (alternate && await info(alternate)) {
        conflicts.push(alternate);
        continue;
      }
      const rollout = codexRollout(file.entry, target);
      const rolloutConflict = rollout && codexRolloutConflict(rollout, existingRollouts.get(rollout.id));
      if (rolloutConflict) {
        if (!conflicts.includes(rolloutConflict.target)) conflicts.push(rolloutConflict.target);
        continue;
      }
      const existing = await info(target);
      if (existing && !existing.isFile()) {
        conflicts.push(target);
        continue;
      }
      const staged = join(staging, 'mapped-' + index);
      const source = destination ? await pathRebased(file, staged, mapProject) : file.source;
      const item = { ...file, source };
      if (!existing) candidates.push({ item });
      else if (await sameFile(source, target)) identical++;
      else if (isLog(item)) {
        const merged = join(staging, 'merged-' + index);
        if (await mergeLog(item, merged)) candidates.push({ item: { ...item, source: merged }, previous: fingerprint(existing) });
        else identical++;
      } else conflicts.push(target);
    }
    const database = rows.length ? await canonical(codexDatabaseHome(roots.codex)) : roots.codex;
    const preview = await restoreMemoryRows(database, rows, staging);
    conflicts.push(...preview.conflicts);
    if (options.dryRun || conflicts.length && !options.skipConflicts) {
      return { dryRun: Boolean(options.dryRun), installed: 0, ready: candidates.length + preview.added,
        identical: identical + preview.identical, conflicts };
    }
    for (const { item, previous } of candidates) await install(item, previous);
    const restored = preview.added ? await restoreMemoryRows(database, rows) : preview;
    for (const conflict of restored.conflicts) if (!conflicts.includes(conflict)) conflicts.push(conflict);
    return { dryRun: false, installed: candidates.length + restored.added, ready: 0,
      identical: identical + restored.identical, conflicts };
  });
}

function shellQuote(value: string) {
  return "'" + value.replaceAll("'", "'\\''") + "'";
}

async function collectOutput(stream: Readable) {
  let output = '';
  for await (const chunk of stream.setEncoding('utf8')) {
    if (output.length < 1024 * 1024) output += chunk.slice(0, 1024 * 1024 - output.length);
  }
  return output;
}

export async function transferMemory(host: string, selection: Selection = {}, options: ImportOptions = {}, cwd = process.cwd()) {
  if (typeof host !== 'string' || !/^[a-zA-Z0-9_][a-zA-Z0-9_.@-]*$/.test(host)) {
    throw new Error('Specify an SSH host alias or user@host');
  }
  validateImport(options);
  const snapshot = await selectionAssets(selection, cwd);
  const args = ['agent-hive', 'memory', 'import', '-'];
  if (options.cwd) args.push('--cwd', options.cwd);
  if (options.fromCwd) args.push('--from-cwd', options.fromCwd);
  if (options.claudeMemoryDir) args.push('--claude-memory-dir', options.claudeMemoryDir);
  if (options.dryRun) args.push('--dry-run');
  if (options.skipConflicts) args.push('--skip-conflicts');
  const ssh = spawn('ssh', ['-T', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', host, args.map(shellQuote).join(' ')]);
  const exit = new Promise<number | null>((resolve, reject) => {
    ssh.once('error', reject);
    ssh.once('close', resolve);
  });
  const [written, status, stdout, stderr] = await Promise.allSettled([
    writeArchive(snapshot.header, snapshot.assets, ssh.stdin), exit, collectOutput(ssh.stdout), collectOutput(ssh.stderr),
  ]);
  if (status.status === 'rejected') throw status.reason;
  let destination;
  if (stdout.status === 'fulfilled') {
    try { destination = JSON.parse(stdout.value); } catch { /* Ignore non-JSON SSH output. */ }
  }
  if (status.value === 0 && written.status === 'rejected') throw written.reason;
  if (destination && typeof destination.installed === 'number' && Array.isArray(destination.conflicts) &&
      (status.value === 0 || status.value === 2 && destination.conflicts.length) && written.status === 'fulfilled') {
    return { host, ...exportSummary(snapshot), destination };
  }
  if (status.value !== 0) throw new Error('SSH memory import failed on ' + host + ': ' +
    (stderr.status === 'fulfilled' && stderr.value.trim() || 'exit ' + status.value));
  throw new Error('Destination did not return a valid Agent Hive import result');
}
