import { runCommand } from './process.js';
import type { Command, Run } from './types.js';

export async function askAgent(
  run: Run,
  prompt: string,
  callbacks: { session: (id: string) => void; event: (message: string) => void },
  signal?: AbortSignal,
): Promise<string> {
  const codex = run.provider === 'codex';
  const args: Command = codex
    ? ['codex', '--ask-for-approval', 'never', 'exec', '--sandbox', run.readOnly ? 'read-only' : 'workspace-write', ...(run.session ? ['resume', '--json', '--skip-git-repo-check', run.session] : ['--json', '--skip-git-repo-check']), '-']
    : ['claude', '--print', '--verbose', '--output-format', 'stream-json', '--permission-mode', run.readOnly ? 'plan' : 'acceptEdits', ...(run.session ? ['--resume', run.session] : [])];

  const env = { ...process.env };
  // This is a separate CLI session launched by an external application.
  delete env.CLAUDECODE;
  env.AGENT_HIVE_WORKER = '1';
  let completed = false;
  let response = '';
  let outcome: string | undefined;
  let error: string | undefined;
  const session = (id: unknown) => {
    if (typeof id === 'string' && id !== run.session) callbacks.session(id);
  };
  const result = await runCommand(args, {
    cwd: run.cwd, input: prompt, signal, env, limit: 8000, timeoutMs: 900_000,
    onLine(line) {
      let event;
      try { event = JSON.parse(line); } catch { return; }
      if (!event || typeof event !== 'object') return;
      if (event.type === 'thread.started') session(event.thread_id);
      if (event.type === 'item.completed' && event.item?.type === 'agent_message') {
        response = event.item.text ?? '';
      }
      if (event.type === 'item.started' && event.item?.type === 'command_execution') {
        callbacks.event(`Agent ran ${event.item.command}`);
      }
      if (event.type === 'turn.completed') completed = true;
      if (event.type === 'turn.failed') error = event.error?.message ?? 'Codex turn failed';
      if (event.type === 'system' && event.subtype === 'init') session(event.session_id);
      if (event.type === 'assistant' && Array.isArray(event.message?.content)) {
        for (const item of event.message.content) {
          if (item.type === 'tool_use') callbacks.event(`Agent used ${item.name}`);
        }
      }
      if (event.type === 'result') {
        session(event.session_id);
        if (event.is_error || event.subtype !== 'success') {
          error = event.result || event.errors?.join('\n') || event.subtype;
        } else {
          completed = true;
          outcome = event.result;
        }
      }
    },
  });
  if (result.code || error) {
    throw new Error(error || `${run.provider} exited with code ${result.code}\n${result.output.trim()}`);
  }
  if (!completed) throw new Error(`${run.provider} stopped before confirming the turn was complete`);
  const answer = outcome ?? response;
  if (typeof answer !== 'string' || !answer.trim()) throw new Error(`${run.provider} returned no answer`);
  return answer.trim();
}
