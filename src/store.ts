import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { ENGINEER_ROLES } from './types.js';
import type { Run } from './types.js';

export function runDirectory(directory?: string): string {
  const candidates = ['.agent-hive', '.factory-workbench', '.software-factory']
    .map(name => join(homedir(), name));
  const fallback = candidates.find(path => existsSync(path)) ?? candidates[0];
  return resolve(directory ?? process.env.AGENT_HIVE_HOME ?? process.env.FACTORY_WORKBENCH_HOME ??
    process.env.SOFTWARE_FACTORY_HOME ?? fallback);
}

export function getRun(id: string, directory?: string): Run {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('Invalid run ID');
  const run: Run = JSON.parse(readFileSync(join(runDirectory(directory), `${id}.json`), 'utf8'));
  run.maxEngineers ??= 5;
  for (const session of run.sessions ?? []) {
    const role = session.role === 'specialist' ? 'plan' : session.role;
    if (Object.hasOwn(ENGINEER_ROLES, role)) session.roleName ??= ENGINEER_ROLES[role];
  }
  if (run.status === 'running' && run.workerPid && !isAlive(run.workerPid)) {
    run.status = 'interrupted';
    run.explanation = 'The previous worker stopped. Resume to continue from the last checkpoint.';
    // A dead worker cannot finish its sessions; report them the way the run is reported.
    for (const session of run.sessions ?? []) {
      if (session.status === 'running') session.status = 'interrupted';
    }
  }
  return run;
}

export function listRuns(directory?: string): Run[] {
  const root = runDirectory(directory);
  mkdirSync(root, { recursive: true, mode: 0o700 });
  return readdirSync(root)
    .filter(file => /^[0-9a-f-]{36}\.json$/.test(file))
    .map(file => getRun(file.slice(0, -5), root))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function saveRun(run: Run, directory?: string, event?: string | string[]): void {
  const root = runDirectory(directory);
  mkdirSync(root, { recursive: true, mode: 0o700 });
  run.updatedAt = new Date().toISOString();
  if (event) {
    for (const message of typeof event === 'string' ? [event] : event) {
      run.events.push({ at: run.updatedAt, stage: run.stage, message: message.slice(0, 1500) });
    }
    run.events = run.events.slice(-300);
  }
  const temporary = join(root, `.${run.id}.${randomUUID()}.tmp`);
  try {
    writeFileSync(temporary, JSON.stringify(run, null, 2), { mode: 0o600, flag: 'wx' });
    renameSync(temporary, join(root, `${run.id}.json`));
  } finally {
    rmSync(temporary, { force: true });
  }
}

export function stopRequestPath(id: string, executionId: string, directory?: string): string {
  return join(runDirectory(directory), `.${id}.${executionId}.stop`);
}

export function stopRun(id: string, directory?: string): { id: string; status: Run['status']; stopRequested: boolean } {
  const { status, executionId } = getRun(id, directory);
  if (status !== 'queued' && status !== 'running') return { id, status, stopRequested: false };
  const target = status === 'queued' ? id : executionId;
  if (!target) throw new Error('This worker was started by an older Agent Hive version and does not support stop.');
  if (!/^[0-9a-f-]{36}$/.test(target)) throw new Error('Invalid execution ID');
  try {
    writeFileSync(stopRequestPath(id, target, directory), '', { mode: 0o600, flag: 'wx' });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
  return { id, status, stopRequested: true };
}

function isAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true; }
  catch (error) { return (error as NodeJS.ErrnoException).code !== 'ESRCH'; }
}

export async function lockProject(path: string): Promise<() => void> {
  const { DatabaseSync } = await import('node:sqlite');
  const database = new DatabaseSync(path);
  try {
    database.exec('BEGIN EXCLUSIVE; COMMIT; BEGIN IMMEDIATE');
  } catch (error) {
    database.close();
    if ((error as { errcode?: number }).errcode === 5) throw new Error('A factory worker is already using this project');
    throw error;
  }
  return () => database.close();
}
