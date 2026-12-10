import { createHash } from 'node:crypto';
import { chmodSync, closeSync, constants, copyFileSync, linkSync, lstatSync, mkdirSync, mkdtempSync, openSync, realpathSync, readSync, readdirSync,
  readlinkSync, renameSync, rmdirSync, rmSync, symlinkSync, unlinkSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { runCommand } from './process.js';
import type { StreamResult, Workstream } from './types.js';

function safePath(path: unknown): path is string {
  return typeof path === 'string' && !!path && path.split('/').every(part => part &&
    !/[\\:*?"<>|\x00-\x1f]/.test(part) && !/[. ]$/.test(part) && part.toLowerCase() !== '.git');
}

function contains(root: string, path: string) {
  return path === root || path.startsWith(root + '/');
}

export function parseStreams(value: unknown): Workstream[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error('Expected an array of workstreams');
  const ids = new Set<string>();
  const scopes: string[] = [];
  const streams = value.map(item => {
    if (!item || typeof item.id !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/i.test(item.id) ||
      Object.hasOwn(Object.prototype, item.id) || ids.has(item.id) ||
      typeof item.assignment !== 'string' || !item.assignment.trim() ||
      !Array.isArray(item.ownedPaths) || !item.ownedPaths.length || !item.ownedPaths.every(safePath) ||
      !Array.isArray(item.dependsOn) || !item.dependsOn.every((id: unknown) => typeof id === 'string')) {
      throw new Error('Invalid workstream ID, assignment, ownership, or prerequisites');
    }
    ids.add(item.id);
    const paths = [...new Set<string>(item.ownedPaths)];
    const folded = paths.map(path => path.normalize('NFC').toLowerCase());
    if (folded.some(path => scopes.some(other => contains(other, path) || contains(path, other)))) {
      throw new Error('Overlapping workstream ownership');
    }
    scopes.push(...folded);
    return { id: item.id as string, assignment: item.assignment.trim() as string,
      ownedPaths: paths, dependsOn: [...new Set<string>(item.dependsOn)] };
  });
  const consumers = new Map(streams.map(stream => [stream.id, [] as Workstream[]]));
  const remaining = new Map(streams.map(stream => [stream.id, stream.dependsOn.length]));
  for (const stream of streams) {
    for (const id of stream.dependsOn) {
      const dependents = consumers.get(id);
      if (!dependents) throw new Error('Unknown workstream prerequisite: ' + id);
      dependents.push(stream);
    }
  }
  const ordered: Workstream[] = streams.filter(stream => !stream.dependsOn.length);
  for (const stream of ordered) {
    for (const consumer of consumers.get(stream.id)!) {
      const count = remaining.get(consumer.id)! - 1;
      remaining.set(consumer.id, count);
      if (!count) ordered.push(consumer);
    }
  }
  if (ordered.length !== streams.length) throw new Error('Cycle in workstream dependencies');
  return ordered;
}

function state(file: string): string | null {
  const info = lstatSync(file, { throwIfNoEntry: false });
  if (!info) return null;
  if (info.isSymbolicLink()) return 'link:' + readlinkSync(file);
  if (!info.isFile()) throw new Error('Expected a regular file at ' + file);
  const hash = createHash('sha256');
  const fd = openSync(file, 'r');
  try {
    const buffer = Buffer.allocUnsafe(Math.min(info.size + 1, 64 * 1024));
    let bytes;
    while ((bytes = readSync(fd, buffer)) > 0) hash.update(buffer.subarray(0, bytes));
  } finally { closeSync(fd); }
  return (info.mode & 0o777) + ':' + hash.digest('hex');
}

// Copy actual working bytes, including dirty and untracked files. Never share writable
// inodes or Git administration with another writer.
function snapshot(root: string, options: { destination?: string; exclude?: string; git?: boolean }) {
  const { destination, exclude, git } = options;
  const excluded = exclude && directoryIdentity(exclude);
  const files = new Map<string, string>();
  function visit(dir: string) {
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
      const path = dir ? dir + '/' + entry.name : entry.name;
      const source = join(root, path);
      if (path === '.git' && (destination || git)) continue;
      if (excluded && entry.isDirectory() && directoryIdentity(source) === excluded) continue;
      if (!safePath(path)) throw new Error('Unsupported workspace path: ' + path);
      const target = destination && join(destination, path);
      if (entry.isDirectory()) {
        if (target) mkdirSync(target);
        visit(path);
      } else if (entry.isSymbolicLink()) {
        const link = readlinkSync(source);
        // Resolve the whole chain too: a later '..' can traverse a directory
        // symlink before reaching the apparent lexical target.
        const actual = relative(realpathSync(root), realpathSync(source));
        const resolved = relative(root, resolve(dirname(source), link));
        if (actual === '..' || actual.startsWith('..' + sep) || actual.split(sep).includes('.git') || isAbsolute(link) || resolved === '..' || resolved.startsWith('..' + sep) ||
          resolved.split(sep).includes('.git')) throw new Error('External workspace symlink: ' + path);
        if (target) symlinkSync(link, target);
        files.set(path, 'link:' + link);
      } else if (entry.isFile()) {
        if (destination && lstatSync(source).nlink > 1) throw new Error('Hard-linked workspace file: ' + path);
        if (target) copyFileSync(source, target, constants.COPYFILE_FICLONE);
        files.set(path, state(target || source)!);
      } else throw new Error('Unsupported workspace file: ' + path);
    }
  }
  visit('');
  if (destination) {
    // A relative link can leave the tree and re-enter it by the original
    // directory name. Its copy must resolve to the same project-relative file.
    for (const [path, value] of files) {
      if (!value.startsWith('link:')) continue;
      const expected = relative(root, realpathSync(join(root, path)));
      if (relative(destination, realpathSync(join(destination, path))) !== expected) {
        throw new Error('Cannot preserve workspace symlink: ' + path);
      }
    }
  }
  return files;
}

function workspacePrefix(cwd: string, exclude: string, runId: string) {
  const data = realpathSync(exclude);
  const root = directoryIdentity(cwd);
  const insideProject = (directory: string) => {
    for (let path = directory; ; path = dirname(path)) {
      if (directoryIdentity(path) === root) return true;
      if (path === dirname(path)) return false;
    }
  };
  const base = insideProject(data) ? realpathSync(tmpdir()) : data;
  if (insideProject(base)) throw new Error('Private workspace must be outside the project');
  return join(base, '.stream-' + runId + '-');
}

function validateWorkspace(workspace: string, prefix: string) {
  if (dirname(workspace) !== dirname(prefix) || !workspace.startsWith(prefix) ||
    !lstatSync(workspace).isDirectory()) throw new Error('Unexpected private workspace');
}

export function removeWorkspace(cwd: string, exclude: string, runId: string, workspace: string) {
  if (!lstatSync(workspace, { throwIfNoEntry: false })) return;
  validateWorkspace(workspace, workspacePrefix(cwd, exclude, runId));
  rmSync(workspace, { recursive: true, force: true });
}

export async function prepareWorkspace(cwd: string, project: string, exclude: string, runId: string, signal: AbortSignal, existing?: string) {
  const data = realpathSync(exclude);
  if (cwd !== project) throw new Error('The project uses files above the requested working directory');
  if (directoryIdentity(cwd) === directoryIdentity(data)) throw new Error('The run directory is the project directory');
  const prefix = workspacePrefix(cwd, data, runId);
  if (existing) validateWorkspace(existing, prefix);
  const workspace = existing ?? mkdtempSync(prefix);
  // Reuse the directory and session on a normal revision. Refresh all inputs
  // from the combined tree so dependent changes are visible.
  if (existing) for (const name of readdirSync(existing)) rmSync(join(existing, name), { recursive: true, force: true });
  try {
    const hasGit = !!lstatSync(join(cwd, '.git'), { throwIfNoEntry: false });
    if (hasGit) {
      const env = { ...process.env, GIT_CEILING_DIRECTORIES: dirname(workspace) } as NodeJS.ProcessEnv;
      delete env.GIT_DIR;
      delete env.GIT_WORK_TREE;
      delete env.GIT_INDEX_FILE;
      const git = async (...args: string[]) => {
        const result = await runCommand(['git', ...args], { cwd: workspace, env, signal, timeoutMs: 120_000 });
        if (result.code) throw new Error(result.output || 'Could not initialize private Git workspace');
      };
      await git('clone', '--quiet', '--local', '--no-hardlinks', '--no-checkout', '--', cwd, '.');
      await git('remote', 'remove', 'origin');
      if (!(await runCommand(['git', 'rev-parse', '--verify', 'HEAD'], { cwd: workspace, env, signal })).code) await git('read-tree', 'HEAD');
      const index = await runCommand(['git', '--no-optional-locks', 'diff', '--cached', '--quiet'], { cwd, signal });
      if (index.code) throw new Error('The Git index contains staged work');
    }
    return { workspace, hasGit, baseline: snapshot(cwd, { destination: workspace, exclude: data }) };
  } catch (error) {
    if (!existing) rmSync(workspace, { recursive: true, force: true });
    throw error;
  }
}

export function collectChanges(stream: Workstream, baseline: Map<string, string>, hasGit = false): StreamResult['changes'] {
  const current = snapshot(stream.workspace!, { git: hasGit });
  const changes: StreamResult['changes'] = [];
  for (const path of [...new Set([...baseline.keys(), ...current.keys()])].sort()) {
    const before = baseline.get(path) ?? null;
    const after = current.get(path) ?? null;
    if (before === after) continue;
    if (!stream.ownedPaths.some(scope => contains(scope, path))) throw new Error('Out-of-scope change: ' + path);
    if (before?.startsWith('link:') || after?.startsWith('link:')) throw new Error('Unsupported symlink edit: ' + path);
    changes.push({ path, before, after });
  }
  return changes;
}

function guardedPath(root: string, path: string, protectedIdentity?: string) {
  if (!safePath(path)) throw new Error('Unsafe integration path: ' + path);
  let current = root;
  const parts = path.split('/');
  for (const [index, part] of parts.entries()) {
    current = join(current, part);
    const ancestor = index < parts.length - 1;
    if (!ancestor && !protectedIdentity) break;
    const entry = lstatSync(current, { bigint: true, throwIfNoEntry: false });
    if (entry && protectedIdentity === entry.dev + ':' + entry.ino) throw new Error('Run directory edit: ' + path);
    if (entry && ancestor && !entry.isDirectory()) throw new Error('Unsafe integration ancestor: ' + current);
  }
  return current;
}

type Change = StreamResult['changes'][number];

function directoryIdentity(path: string) {
  const entry = lstatSync(path, { bigint: true, throwIfNoEntry: false });
  return entry?.isDirectory() ? entry.dev + ':' + entry.ino : undefined;
}

function transactionDirectory(target: string, change: Change, stagingId: string) {
  if (!change.transaction) return;
  const { name, identity } = change.transaction;
  if (basename(name) !== name || !name.startsWith('.agent-hive-' + stagingId + '-')) throw new Error('Invalid integration directory');
  const directory = join(dirname(target), name);
  if (!lstatSync(directory, { throwIfNoEntry: false }) && state(target) === change.after) return;
  if (directoryIdentity(directory) !== identity) throw new Error('Integration directory changed: ' + directory);
  return directory;
}

// Move the actual destination aside before inspecting it. Publication and
// restoration both use an exclusive hard link so a concurrent creator wins.
function checkOriginal(directory: string, target: string, change: Change) {
  const original = join(directory, 'original');
  const claimed = state(original);
  if (claimed === null) return false;
  if (claimed !== change.before) {
    if (state(target) === null) {
      try { linkSync(original, target); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
        throw new Error('Integration conflict: ' + change.path + '. Captured edit preserved at ' + original);
      }
      unlinkSync(original);
    } else {
      throw new Error('Integration conflict: ' + change.path + '. Captured edit preserved at ' + original);
    }
    throw new Error('Integration conflict: ' + change.path);
  }
  return true;
}

export function integrate(cwd: string, stream: Workstream, result: StreamResult, protectedDirectory: string, save: () => void) {
  if (!/^[0-9a-f-]{36}$/.test(result.stagingId)) throw new Error('Invalid integration receipt');
  const protectedIdentity = directoryIdentity(protectedDirectory);
  if (!protectedIdentity) throw new Error('Missing protected run directory');
  const destination = (path: string) => guardedPath(cwd, path, protectedIdentity);
  for (const change of result.changes) {
    const { path, before, after } = change;
    if (!stream.ownedPaths.some(scope => contains(scope, path))) throw new Error('Out-of-scope receipt: ' + path);
    const target = destination(path);
    const directory = transactionDirectory(target, change, result.stagingId);
    const claimed = directory && checkOriginal(directory, target, change);
    const actual = state(target);
    if (actual === after) continue;
    if (actual !== (claimed ? null : before) || state(guardedPath(stream.workspace!, path)) !== after) {
      throw new Error('Integration conflict: ' + path);
    }
  }
  let allocated = false;
  for (const change of result.changes) {
    const target = destination(change.path);
    if (change.transaction || state(target) === change.after) continue;
    mkdirSync(dirname(target), { recursive: true });
    const directory = mkdtempSync(join(dirname(target), '.agent-hive-' + result.stagingId + '-'));
    // Check hard-link support on this destination filesystem before moving a
    // live file. The probe also covers delete-only changes that may need restoration.
    if (change.before !== null) {
      const probe = join(directory, 'probe');
      try {
        closeSync(openSync(probe, 'wx'));
        linkSync(probe, join(directory, 'probe-link'));
      } catch (error) {
        rmSync(probe, { force: true });
        rmdirSync(directory);
        throw error;
      }
      unlinkSync(join(directory, 'probe-link'));
      unlinkSync(probe);
    }
    change.transaction = { name: basename(directory), identity: directoryIdentity(directory)! };
    allocated = true;
  }
  if (allocated) save(); // Save all reservations before capturing any destination.
  for (const change of result.changes) {
    const { path, before, after } = change;
    const target = destination(path);
    if (state(target) === after) continue;
    const directory = transactionDirectory(target, change, result.stagingId);
    if (!directory) throw new Error('Integration conflict: ' + path);
    const next = join(directory, 'next');
    if (after !== null && state(next) !== after) {
      // A crash may have left a partial copy. Detach the reserved name before
      // rebuilding it so a previously published inode is never overwritten.
      rmSync(next, { force: true });
      copyFileSync(guardedPath(stream.workspace!, path), next, constants.COPYFILE_EXCL);
      chmodSync(next, Number(after.split(':')[0]));
      if (state(next) !== after) throw new Error('Workspace changed during integration: ' + path);
    }
    if (before !== null && !checkOriginal(directory, target, change)) {
      renameSync(target, join(directory, 'original'));
      checkOriginal(directory, target, change);
    }
    if (after !== null) {
      try { linkSync(next, target); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
        throw new Error('Integration conflict: ' + path);
      }
    }
  }
  for (const { path, after } of result.changes) {
    if (state(destination(path)) !== after) throw new Error('Integration conflict: ' + path);
  }
  // The receipt remains durable until cleanup finishes. A missing directory
  // on replay is acceptable only when the target is already at its endpoint.
  for (const change of result.changes) {
    const target = destination(change.path);
    const directory = transactionDirectory(target, change, result.stagingId);
    if (directory) {
      checkOriginal(directory, target, change);
      for (const name of ['next', 'original']) rmSync(join(directory, name), { force: true });
      rmdirSync(directory);
    }
    delete change.transaction;
  }
}
