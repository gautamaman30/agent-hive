import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import type { Command } from './types.js';

export function runCommand(
  [program, ...args]: Command,
  options: {
    cwd: string;
    signal?: AbortSignal;
    input?: string;
    onLine?: (line: string) => void;
    limit?: number;
    timeoutMs?: number;
    env?: NodeJS.ProcessEnv;
    projectLock?: string;
  },
): Promise<{ code: number; output: string }> {
  options.signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const detached = process.platform !== 'win32';
    const guard = options.projectLock;
    const command = guard ? ['--disable-warning=ExperimentalWarning', fileURLToPath(new URL('./worker-guard.js', import.meta.url)), guard, program, ...args] : args;
    const child = spawn(guard ? process.execPath : program, command, {
      cwd: options.cwd, env: options.env, detached, windowsHide: true,
      stdio: guard ? ['pipe', 'pipe', 'pipe', 'ipc'] : ['pipe', 'pipe', 'pipe'],
    });
    if (guard) child.once('message', () => {
      if (child.connected && !options.signal?.aborted) child.send('start', () => {});
    });
    const limit = options.limit ?? 32_000;
    let output = '';
    let killTimer: NodeJS.Timeout | undefined;
    let stopped: unknown;
    const append = (chunk: Buffer) => { output = (output + chunk.toString()).slice(-limit); };
    child.stdout!.on('data', append);
    child.stderr!.on('data', append);
    child.stdin!.on('error', () => {});
    child.stdin!.end(options.input);
    if (options.onLine) {
      createInterface({ input: child.stdout! }).on('line', options.onLine);
    }
    function kill(signal: NodeJS.Signals) {
      try {
        if (detached && child.pid) process.kill(-child.pid, signal);
        else child.kill(signal);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error;
      }
    }
    function stop(reason: unknown) {
      if (stopped) return;
      stopped = reason;
      if (guard) {
        if (child.connected) child.send('stop', () => {});
        return;
      }
      kill('SIGTERM');
      killTimer = setTimeout(() => kill('SIGKILL'), 3000);
      killTimer.unref();
    }
    const abort = () => stop(options.signal?.reason ?? new Error('Interrupted'));
    const timeout = options.timeoutMs === undefined ? undefined : setTimeout(
      () => stop(new Error(`Command timed out after ${options.timeoutMs} ms`)), options.timeoutMs);
    timeout?.unref();
    function cleanup() {
      clearTimeout(timeout);
      options.signal?.removeEventListener('abort', abort);
      clearTimeout(killTimer);
    }
    options.signal?.addEventListener('abort', abort, { once: true });
    child.once('error', error => { cleanup(); reject(error); });
    child.once('close', code => {
      cleanup();
      if (stopped) {
        if (detached && !guard) kill('SIGKILL');
        reject(stopped);
      } else resolve({ code: code ?? 1, output });
    });
  });
}
