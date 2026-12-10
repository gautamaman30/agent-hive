// Its parent admits this process to a Windows Job Object before sending start.
// The provider inherits job membership and the original stdio handles at spawn.
import { spawn } from 'node:child_process';

process.once('message', () => {
  const [program, ...args] = process.argv.slice(2);
  const provider = spawn(program, args, { stdio: 'inherit', windowsHide: true });
  provider.on('error', error => process.stderr.write(error.message + '\n'));
  provider.once('close', code => {
    process.exitCode = code ?? 1;
    if (process.connected) process.disconnect();
  });
});
