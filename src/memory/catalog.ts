import { execFileSync } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { lstat, readdir, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, posix, resolve, win32 } from 'node:path';
import { createInterface } from 'node:readline';
import type { Provider } from '../types.js';

export type Scope = 'project' | 'sessions' | 'global' | 'all';
export type Area = Provider | 'project' | 'claude-memory' | 'codex-memory-db';
export interface Entry { area: Area; path: string; project?: string }
export interface Asset { entry: Entry; source: string | Buffer }
export interface Session { provider: Provider; id: string; cwd?: string; updatedAt: string; archived: boolean }
export interface Selection {
  provider?: Provider | 'both';
  scope?: Scope;
  cwd?: string;
  sessionIds?: string[];
  claudeMemoryDir?: string;
  files?: string[];
}
export interface Header {
  format: 'agent-hive-memory';
  version: 1;
  scope: Scope;
  sourceCwd?: string;
  sourceClaudeMemoryProject?: string;
}
interface SessionFile extends Session { path: string; source: string; segment?: boolean; alternate?: boolean }

const uuidPattern = '[a-f\\d]{8}(?:-[a-f\\d]{4}){3}-[a-f\\d]{12}';
export const uuid = new RegExp(`^${uuidPattern}$`, 'i');
export const codexFilename = new RegExp(`^rollout-.+?-(${uuidPattern})(?:_(${uuidPattern}))?\\.jsonl(?:\\.zst)?$`, 'i');
const instructions = ['AGENTS.md', 'AGENTS.override.md', 'CLAUDE.md', 'CLAUDE.local.md'];

export function homes() {
  return {
    codex: resolve(process.env.CODEX_HOME || join(homedir(), '.codex')),
    claude: resolve(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude')),
  };
}

export function codexDatabaseHome(codex: string) {
  return process.env.CODEX_SQLITE_HOME ? resolve(process.env.CODEX_SQLITE_HOME) : codex;
}

export function isAbsolutePath(path: unknown): path is string {
  return typeof path === 'string' && path.length < 8192 && !path.includes('\0') &&
    (isAbsolute(path) || win32.isAbsolute(path));
}

export function claudeSlug(project: string): string {
  const override = process.env.CLAUDE_CODE_PROJECT_DIR_NAME;
  if (override && !/^[a-z0-9_-]{1,255}$/i.test(override)) throw new Error('Invalid CLAUDE_CODE_PROJECT_DIR_NAME');
  if (override) return override;
  const slug = project.replace(/[^a-zA-Z0-9]/g, '-');
  if (slug.length > 200) throw new Error('Set CLAUDE_CODE_PROJECT_DIR_NAME for Claude project paths longer than 200 characters');
  return slug;
}

export function claudeMemoryProject(cwd: string): string {
  try {
    const gitDir = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (basename(gitDir) === '.git') return dirname(gitDir);
  } catch { /* Outside a Git worktree. */ }
  return cwd;
}

function safeRelative(path: unknown): path is string {
  return typeof path === 'string' && path.length <= 8192 &&
    path.split('/').every(part => part.length > 0 && part !== '.' && part !== '..' &&
      !/[\\:\x00-\x1f<>|?*"]/.test(part) && !/[. ]$/.test(part) &&
      !/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(part));
}

export function entryAllowed(entry: Entry): boolean {
  if (!entry || !safeRelative(entry.path) || (entry.project !== undefined && !isAbsolutePath(entry.project))) return false;
  const parts = entry.path.split('/');
  const [top, second, third] = parts;
  const name = parts.at(-1)!;
  const markdown = name.endsWith('.md');
  const memory = markdown && parts.every(part => !part.startsWith('.'));
  switch (entry.area) {
    case 'codex':
      return (parts.length === 1 && ['AGENTS.md', 'AGENTS.override.md', 'history.jsonl', 'session_index.jsonl'].includes(top)) ||
        ((top === 'sessions' || top === 'archived_sessions') && parts.slice(1, -1).every(part => !part.startsWith('.')) &&
          codexFilename.test(name)) ||
        (['memories', 'memories_v2'].includes(top) && parts.length > 1 && memory);
    case 'codex-memory-db':
      return parts.length === 1 && name.endsWith('.json') && uuid.test(name.slice(0, -5));
    case 'claude':
      if (parts.length === 1) return ['CLAUDE.md', 'history.jsonl'].includes(top);
      if (top === 'rules' || top === 'agent-memory') return memory;
      if (top !== 'projects' || parts.length < 3 || !/^[a-z0-9_-]+$/i.test(second)) return false;
      if (third === 'memory') return parts.length > 3 && memory;
      return (parts.length === 3 && third.endsWith('.jsonl') && uuid.test(third.slice(0, -6))) ||
        (parts.length === 5 && uuid.test(third) && parts[3] === 'subagents' && /^agent-[a-z0-9_-]+\.jsonl$/i.test(name));
    case 'claude-memory':
      return memory;
    case 'project': {
      const index = parts.indexOf('.claude');
      const directories = parts.slice(0, index < 0 ? -1 : index);
      if (directories.some(part => part.startsWith('.') || ignored.has(part))) return false;
      if (index < 0) return instructions.includes(name);
      return (name === 'CLAUDE.md' && index === parts.length - 2) ||
        (markdown && parts.length > index + 2 && parts.slice(index + 2).every(part => !part.startsWith('.')) &&
          ['rules', 'agent-memory', 'agent-memory-local'].includes(parts[index + 1]));
    }
    default: return false;
  }
}

export function missing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT';
}

export async function info(path: string) {
  try { return await lstat(path); }
  catch (error) { if (!missing(error)) throw error; }
}

export async function children(path: string) {
  const file = await info(path);
  if (!file?.isDirectory() || file.isSymbolicLink()) return [];
  return (await readdir(path, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
}

export async function* files(root: string, base = ''): AsyncGenerator<string> {
  for (const item of await children(join(root, base))) {
    const path = posix.join(base, item.name);
    if (item.isFile()) yield path;
    if (item.isDirectory() && item.name !== '.git') yield* files(root, path);
  }
}

export async function safeParent(root: string, path: string) {
  let directory = root;
  for (const part of ['', ...path.split('/').slice(0, -1)]) {
    if (part) directory = join(directory, part);
    const item = await info(directory);
    if (!item) return true;
    if (!item.isDirectory() || item.isSymbolicLink()) return false;
  }
  return true;
}

export function within(base: string, path: string): string | undefined {
  const paths = /^[a-z]:[\\/]|^\\\\/i.test(base) ? win32 : posix;
  if (!paths.isAbsolute(path)) return;
  const difference = paths.relative(base, path);
  if (difference === '..' || difference.startsWith('..' + paths.sep) || paths.isAbsolute(difference)) return;
  return difference.split(paths.sep).join('/');
}

export async function* jsonLines(path: string): AsyncGenerator<[string, Record<string, unknown> | undefined]> {
  const decompress = path.endsWith('.zst') ? (await zstd()).createZstdDecompress() : undefined;
  const file = createReadStream(path);
  if (decompress) {
    file.on('error', error => decompress.destroy(error));
    file.pipe(decompress);
  }
  const source = decompress ?? file;
  const lines = createInterface({ input: source, crlfDelay: Infinity });
  try {
    for await (const line of lines) {
      let record;
      try { record = JSON.parse(line); } catch { /* Preserve unrecognized native records. */ }
      yield [line, record && typeof record === 'object' && !Array.isArray(record) ? record : undefined];
    }
  } finally {
    lines.close();
    source.destroy();
    file.destroy();
  }
}

export async function zstd() {
  const zlib = await import('node:zlib');
  if (!zlib.createZstdDecompress) throw new Error('Zstandard Codex sessions require Node.js 22.15 or later');
  return zlib;
}

async function projectFromTranscript(provider: Provider, path: string) {
  let inspected = 0;
  for await (const [, row] of jsonLines(path)) {
    const payload = row?.payload as Record<string, unknown> | undefined;
    const cwd = provider === 'codex' ? (row?.type === 'session_meta' ? payload?.cwd : undefined) : row?.cwd;
    if (isAbsolutePath(cwd)) return cwd;
    if (++inspected === 64) break;
  }
}

async function* sessions(provider: Provider, root: string, only?: Set<string>, inspectAlternates = false): AsyncGenerator<SessionFile> {
  const projects = provider === 'claude' ? (await children(join(root, 'projects')))
    .filter(item => item.isDirectory()).map(item => posix.join('projects', item.name)) : ['sessions', 'archived_sessions'];
  for (const directory of projects) {
    const paths = provider === 'codex' ? files(root, directory) :
      (await children(join(root, directory))).filter(item => item.isFile()).map(item => posix.join(directory, item.name));
    for await (const path of paths) {
      const name = posix.basename(path);
      const rollout = provider === 'codex' ? codexFilename.exec(name) : undefined;
      const match = provider === 'codex' ? rollout?.[1] : name.endsWith('.jsonl') ? name.slice(0, -6) : undefined;
      if (!match || !uuid.test(match)) continue;
      if (!entryAllowed({ area: provider, path })) continue;
      const id = match.toLowerCase();
      if (only && !only.has(id)) continue;
      const source = join(root, path);
      const alternate = name.endsWith('.zst') && Boolean((await info(source.slice(0, -4)))?.isFile());
      if (alternate && !inspectAlternates) continue;
      const cwd = await projectFromTranscript(provider, source);
      yield { provider, id, cwd, path, source, segment: Boolean(rollout?.[2]), alternate, archived: directory === 'archived_sessions',
        updatedAt: (await stat(source)).mtime.toISOString() };
    }
  }
}

const ignored = new Set(['node_modules', 'vendor', 'dist', 'build', 'target', '__pycache__']);

async function* projectInstructions(root: string, base = ''): AsyncGenerator<string> {
  for (const item of await children(join(root, base))) {
    const path = posix.join(base, item.name);
    if (item.isFile() && instructions.includes(item.name)) yield path;
    if (item.isDirectory() && item.name === '.claude') {
      const instruction = posix.join(path, 'CLAUDE.md');
      if ((await info(join(root, instruction)))?.isFile()) yield instruction;
      for (const directory of ['rules', 'agent-memory', 'agent-memory-local']) {
        yield* files(root, posix.join(path, directory));
      }
    } else if (item.isDirectory() && !item.name.startsWith('.') && !ignored.has(item.name)) {
      yield* projectInstructions(root, path);
    }
  }
}

function matchesProject(session: SessionFile, cwd: string, slug?: string) {
  if (session.cwd) return within(cwd, session.cwd) !== undefined;
  return session.provider === 'claude' && session.path.split('/')[1] === slug;
}

export async function catalog(selection: Selection = {}, defaultCwd = process.cwd()) {
  const { provider = 'both', sessionIds, claudeMemoryDir } = selection;
  const { scope = sessionIds?.length ? 'sessions' : 'project' } = selection;
  if (!['codex', 'claude', 'both'].includes(provider)) throw new Error('provider must be codex, claude, or both');
  if (!['project', 'sessions', 'global', 'all'].includes(scope)) throw new Error('Invalid memory scope');
  if (selection.cwd !== undefined && (typeof selection.cwd !== 'string' || !selection.cwd.trim() || selection.cwd.includes('\0'))) {
    throw new Error('Invalid source cwd');
  }
  if (claudeMemoryDir !== undefined && (typeof claudeMemoryDir !== 'string' || !claudeMemoryDir.trim() ||
      claudeMemoryDir.includes('\0') || scope === 'global' || scope === 'sessions' || provider === 'codex')) {
    throw new Error('claudeMemoryDir requires a project or all selection that includes Claude');
  }
  if ((sessionIds !== undefined && (!Array.isArray(sessionIds) || sessionIds.some(id => typeof id !== 'string' || !uuid.test(id)))) ||
      (scope === 'sessions' ? !sessionIds?.length : sessionIds !== undefined)) {
    throw new Error('Supply one or more valid session UUIDs for the sessions scope only');
  }
  const requested = sessionIds && new Set(sessionIds.map(id => id.toLowerCase()));
  const root = homes();
  const cwd = selection.cwd !== undefined || scope === 'project' || claudeMemoryDir
    ? await realpath(resolve(defaultCwd, selection.cwd ?? '.')) : undefined;
  if (cwd && !(await info(cwd))?.isDirectory()) throw new Error('Source cwd must be a directory');
  const sourceCwd = cwd && (scope === 'project' || scope === 'all' || scope === 'sessions') ? cwd : undefined;
  const header: Header = { format: 'agent-hive-memory', version: 1, scope, sourceCwd };
  const assets: Asset[] = [];
  const found: Session[] = [];
  const providers: Provider[] = provider === 'both' ? ['codex', 'claude'] : [provider];
  const selected = new Map<Provider, SessionFile[]>();
  const groups = new Map<string, SessionFile[]>();
  const claudeProjects = new Map<string, string>();
  const claudeSessionCounts = new Map<string, number>();
  const outOfProjectCodexIds = new Set<string>();
  const sourceMemoryProject = cwd && providers.includes('claude') && (scope === 'project' || scope === 'all')
    ? claudeMemoryProject(cwd) : undefined;
  if (scope === 'all' && sourceMemoryProject) header.sourceClaudeMemoryProject = sourceMemoryProject;

  for (const current of providers) {
    const base = await realpath(root[current]).catch(error => { if (!missing(error)) throw error; return root[current]; });
    root[current] = base;
    const matching = new Map<string, SessionFile>();
    const slug = current === 'claude' && cwd && scope === 'project' ? claudeSlug(cwd) : undefined;
    if (scope !== 'global') {
      for await (const session of sessions(current, base, requested, scope === 'project')) {
        if (current === 'claude') claudeSessionCounts.set(session.id, (claudeSessionCounts.get(session.id) ?? 0) + 1);
        if (scope === 'project' && !matchesProject(session, cwd!, slug)) {
          if (current === 'codex') outOfProjectCodexIds.add(session.id);
          continue;
        }
        matching.set(session.path, session);
      }
    }
    const candidates: SessionFile[] = [];
    for (const session of matching.values()) {
      // Prefer the plain copy only when both formats passed the project filter.
      if (session.alternate && matching.has(session.path.slice(0, -4))) continue;
      candidates.push(session);
      const { id, cwd: project, archived } = session;
      const location = current === 'claude' ? session.path : [current, id, archived, project].join(':');
      const matches = groups.get(location) ?? [];
      matches.push(session);
      groups.set(location, matches);
      if (current === 'claude' && project) claudeProjects.set(session.path.split('/')[1], project);
    }
    selected.set(current, candidates);
  }
  const codexMetadataIds = new Set(selected.get('codex')?.map(session => session.id));
  for (const id of outOfProjectCodexIds) codexMetadataIds.delete(id);
  const counts = new Map<string, number>();
  for (const group of groups.values()) {
    const primary = group.filter(session => !session.segment);
    for (const { id, provider, cwd, archived, updatedAt } of primary.length ? primary : [group[0]]) {
      found.push({ id, provider, cwd, archived, updatedAt });
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  if (requested) {
    const unknown = [...requested].filter(id => !counts.has(id));
    if (unknown.length) throw new Error('Sessions not found: ' + unknown.join(', '));
    const ambiguous = [...requested].filter(id => counts.get(id)! > 1);
    if (ambiguous.length) throw new Error('Ambiguous session UUIDs. Select a provider or exact file IDs: ' + ambiguous.join(', '));
    if (!sourceCwd) {
      const projects = new Set(found.map(session => session.cwd).filter(isAbsolutePath));
      if (projects.size === 1 && found.every(session => session.cwd)) header.sourceCwd = [...projects][0];
    }
  }
  found.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const seen = new Set<string>();
  function add(area: Area, path: string, source: string | Buffer, project?: string) {
    const entry = { area, path, project };
    const key = area + ':' + path;
    if (!seen.has(key) && entryAllowed(entry)) {
      seen.add(key);
      assets.push({ entry, source });
    }
  }
  async function addFile(area: Area, base: string, path: string, project?: string) {
    const source = join(base, path);
    if (await safeParent(base, path) && (await info(source))?.isFile()) add(area, path, source, project);
  }
  async function addTree(area: Area, base: string, path: string, project?: string) {
    if (!await safeParent(base, path)) return;
    for await (const file of files(base, path)) add(area, file, join(base, file), project);
  }
  for (const current of providers) {
    const base = root[current];
    const candidates = selected.get(current)!;
    const claudeSessionsById = new Map(current === 'claude' ? candidates.map(item => [item.id, item]) : []);
    for (const session of candidates) {
      add(current, session.path, session.source, session.cwd);
      if (current === 'claude') {
        await addTree('claude', base, session.path.slice(0, -6) + '/subagents', session.cwd);
      }
    }
    if (scope === 'all' || scope === 'global') {
      if (current === 'codex') {
        for (const name of ['AGENTS.md', 'AGENTS.override.md']) await addFile(current, base, name);
        for (const name of ['memories', 'memories_v2']) await addTree(current, base, name);
      } else {
        await addFile(current, base, 'CLAUDE.md');
        await addTree(current, base, 'rules');
        await addTree(current, base, 'agent-memory');
        if (scope === 'all') {
          for (const project of await children(join(base, 'projects'))) {
            if (project.isDirectory()) {
              const knownProject = sourceMemoryProject && project.name === claudeSlug(sourceMemoryProject);
              if (knownProject && claudeMemoryDir) continue;
              const projectCwd = knownProject ? sourceMemoryProject : claudeProjects.get(project.name);
              await addTree(current, base, 'projects/' + project.name + '/memory', projectCwd);
            }
          }
        }
      }
    }
    for (const name of current === 'codex' ? ['session_index.jsonl', 'history.jsonl'] : ['history.jsonl']) {
      const source = join(base, name);
      if (scope === 'global' || !(await info(source))?.isFile()) continue;
      if (scope === 'all') {
        add(current, name, source);
        continue;
      }
      const rows = [];
      for await (const [line, row] of jsonLines(source)) {
        const rawId = row?.id ?? row?.session_id ?? row?.sessionId;
        const id = typeof rawId === 'string' ? rawId.toLowerCase() : undefined;
        if (current === 'codex') {
          if (id && codexMetadataIds.has(id)) rows.push(line);
          continue;
        }
        const session = id ? claudeSessionsById.get(id) : undefined;
        if (isAbsolutePath(row?.project)) {
          if (scope === 'project' && within(cwd!, row.project) !== undefined ||
              scope === 'sessions' && session?.cwd && within(session.cwd, row.project) === '') rows.push(line);
        } else if (row?.project === undefined && session && claudeSessionCounts.get(session.id) === 1) {
          rows.push(line);
        }
      }
      if (rows.length) add(current, name, Buffer.from(rows.join('\n') + '\n'));
    }
  }
  if (scope === 'project') {
    for await (const path of projectInstructions(cwd!)) {
      const name = posix.basename(path);
      if ((provider !== 'claude' && name.startsWith('AGENTS')) ||
          (provider !== 'codex' && (name.startsWith('CLAUDE') || path.includes('.claude/')))) {
        add('project', path, join(cwd!, path), cwd);
      }
    }
  }
  if (sourceMemoryProject && (scope === 'project' || claudeMemoryDir)) {
    const explicit = claudeMemoryDir && resolve(defaultCwd, claudeMemoryDir);
    if (explicit) {
      const base = await realpath(explicit);
      if (!(await info(base))?.isDirectory()) throw new Error('Claude memory path must be a directory');
      await addTree('claude-memory', base, '', cwd);
    } else {
      const directory = 'projects/' + claudeSlug(sourceMemoryProject) + '/memory';
      if (await safeParent(root.claude, directory + '/MEMORY.md')) {
        await addTree('claude-memory', join(root.claude, directory), '', cwd);
      }
    }
  }
  return { header, sessions: found, assets, root, codexMetadataIds };
}

export function portablePath(destination: string, difference: string) {
  if (!difference) return destination;
  const mapped = resolve(destination, ...difference.split('/'));
  if (within(destination, mapped) === undefined) throw new Error('Project metadata path escapes the destination project');
  return mapped;
}
