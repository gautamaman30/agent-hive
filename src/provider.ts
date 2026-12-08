import type { Provider } from './types.js';

export function callerProvider(env: NodeJS.ProcessEnv = process.env): Provider | undefined {
  const codex = Boolean(env.CODEX_THREAD_ID || env.CODEX_CI === '1');
  const claude = Boolean(env.CLAUDECODE === '1' || env.CLAUDE_CODE_ENTRYPOINT);
  if (claude && codex) return undefined;
  if (claude) return 'claude';
  if (codex) return 'codex';
  return undefined;
}

export function clientProvider(clientName: unknown): Provider | undefined {
  if (typeof clientName !== 'string') return undefined;
  if (/claude/i.test(clientName)) return 'claude';
  if (/codex/i.test(clientName)) return 'codex';
  return undefined;
}
