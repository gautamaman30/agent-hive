import { spawn } from 'node:child_process';
import { openSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getRun, runDirectory } from './store.js';

export async function resumeBackground(id: string, directory?: string) {
  const { status } = getRun(id, directory);
  const resumeRequested = status !== 'running' && status !== 'completed';
  if (resumeRequested) await startBackground(id, directory);
  return { id, status, resumeRequested };
}

export async function startBackground(id: string, directory?: string): Promise<void> {
  const root = runDirectory(directory);
  const log = openSync(join(root, `${id}.log`), 'a', 0o600);
  try {
    const child = spawn(process.execPath,
      [fileURLToPath(new URL('./cli.js', import.meta.url)), 'resume', id, '--data-dir', root],
      { detached: true, stdio: ['ignore', log, log], windowsHide: true });
    await new Promise<void>((resolve, reject) => {
      child.once('spawn', resolve);
      child.once('error', reject);
    });
    child.unref();
  } finally {
    closeSync(log);
  }
}
