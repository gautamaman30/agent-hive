import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

export function windowsWorker(program: string, args: string[], finish: (code: number) => void) {
  const launcher = spawn(process.execPath, [fileURLToPath(new URL('./windows-launcher.js', import.meta.url)), program, ...args], {
    stdio: ['inherit', 'inherit', 'inherit', 'ipc'], windowsHide: true,
  });
  let providerCode = 1;
  const report = (error: Error) => process.stderr.write(error.message + '\n');
  launcher.on('error', report);
  if (!launcher.pid) {
    launcher.once('close', () => finish(1));
    return () => {};
  }
  const shell = join(process.env.SystemRoot!, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const script = fileURLToPath(new URL('../runtime/windows-job.ps1', import.meta.url));
  const job = spawn(shell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, String(launcher.pid)], {
    stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true,
  });
  let stopping = false;
  function stop() {
    stopping = true;
    job.stdin.end();
  }
  job.stdin.on('error', () => {}); // The helper may fail before reading its pipe.
  job.on('error', report);
  createInterface({ input: job.stdout }).once('line', line => {
    if (line === 'ready' && !stopping && launcher.connected) launcher.send('start', error => { if (error) stop(); });
    else stop();
  });
  launcher.once('exit', code => { providerCode = code ?? 1; stop(); });
  job.once('close', code => {
    if (launcher.exitCode === null && launcher.signalCode === null) {
      // Setup failed or the job was cancelled before the launcher exited.
      launcher.once('close', () => finish(1));
      launcher.kill();
    } else finish(code === 0 ? providerCode : 1);
  });
  return stop;
}
