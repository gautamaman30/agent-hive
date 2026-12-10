// Keep a SQLite reader lease for the lifetime of a launched process. The
// coordinator holds the writer lease. A successor must obtain exclusive access
// once, so it cannot dispatch while an orphaned provider is shutting down.
import { spawn, type ChildProcess } from 'node:child_process';
import { windowsWorker } from './windows-worker.js';
import { DatabaseSync } from 'node:sqlite';

const [lock, program, ...args] = process.argv.slice(2);
const lease = new DatabaseSync(lock, { readOnly: true });
lease.exec('BEGIN; SELECT COUNT(*) FROM sqlite_master');
let stopWindows: (() => void) | undefined;
let child: ChildProcess | undefined;
let escalation: NodeJS.Timeout | undefined;
function kill(signal: NodeJS.Signals) {
  if (!child?.pid) return;
  try {
    process.kill(-child.pid, signal);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error;
  }
}
function finish(code: number) {
  clearTimeout(escalation);
  kill('SIGKILL'); // Retire descendants that closed their pipes.
  lease.close();
  process.exitCode = code;
  process.removeAllListeners('disconnect');
  if (process.connected) process.disconnect();
}
function stop() {
  if (stopWindows) { stopWindows(); return; }
  if (!child) process.exit(1);
  if (escalation) return;
  kill('SIGTERM');
  escalation = setTimeout(() => kill('SIGKILL'), 3000);
}
process.once('disconnect', stop);
process.once('SIGTERM', stop);
process.on('message', message => {
  if (message === 'stop') { stop(); return; }
  if (stopWindows || child || message !== 'start') return;
  if (!process.connected) process.exit(1);
  if (process.platform === 'win32') {
    stopWindows = windowsWorker(program, args, finish);
    return;
  }
  child = spawn(program, args, { stdio: 'inherit', detached: true, windowsHide: true });
  child.on('error', error => process.stderr.write(error.message + '\n'));
  child.once('close', code => finish(code ?? 1));
});
process.send!('ready');
