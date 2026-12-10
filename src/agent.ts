import { dirname } from 'node:path';
import { runCommand } from './process.js';
import type { Command, EngineerRole, Run, SessionUsage, WorkerSession } from './types.js';

export type SessionReport = Partial<Pick<WorkerSession, 'id' | 'model' | 'usage' | 'costUsd'>>;

const count = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0 ? value as number : undefined;

/** Accepts a model name only if it looks like an identifier, so arbitrary CLI text never reaches storage or the UI. */
export function validModel(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const model = value.trim();
  return model.length <= 100 && /^[\w.:@/[\]-]+$/.test(model) ? model : undefined;
}

export function validCost(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

// Drops absent or invalid fields and totals only what was reported; undefined when nothing usable was reported.
function usage(fields: SessionUsage, totalParts: Array<keyof SessionUsage>): SessionUsage | undefined {
  const result = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as SessionUsage;
  if (result.inputTokens === undefined && result.outputTokens === undefined) return undefined;
  result.totalTokens = totalParts.reduce((sum, key) => sum + (result[key] ?? 0), 0);
  return result;
}

/** Claude `result.usage`: input_tokens excludes cache reads and writes. */
export function claudeUsage(raw: unknown): SessionUsage | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const value = raw as Record<string, unknown>;
  return usage({
    inputTokens: count(value.input_tokens),
    outputTokens: count(value.output_tokens),
    cacheReadTokens: count(value.cache_read_input_tokens),
    cacheCreationTokens: count(value.cache_creation_input_tokens),
  }, ['inputTokens', 'cacheReadTokens', 'cacheCreationTokens', 'outputTokens']);
}

/** Codex `turn.completed.usage`: input_tokens already includes cached tokens and output_tokens includes reasoning. */
export function codexUsage(raw: unknown): SessionUsage | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const value = raw as Record<string, unknown>;
  return usage({
    inputTokens: count(value.input_tokens),
    outputTokens: count(value.output_tokens),
    cacheReadTokens: count(value.cached_input_tokens),
    cacheCreationTokens: count(value.cache_write_input_tokens),
  }, ['inputTokens', 'outputTokens']);
}

const CODEX_USAGE_KEYS = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens'] as const;

/** Adds one Codex `turn.completed.usage` to a running per-session total, skipping invalid counts. */
export function addCodexUsage(total: Record<string, number>, raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return total;
  for (const key of CODEX_USAGE_KEYS) {
    const value = count((raw as Record<string, unknown>)[key]);
    if (value !== undefined) total[key] = (total[key] ?? 0) + value;
  }
  return total;
}

export async function askAgent(
  run: Pick<Run, 'cwd' | 'provider' | 'readOnly' | 'session'> & { role: EngineerRole },
  prompt: string,
  callbacks: { session: (id: string) => void; event: (message: string) => void; report?: (update: SessionReport) => void },
  signal?: AbortSignal,
  projectLock?: string,
  isolated = false,
): Promise<string> {
  const codex = run.provider === 'codex';
  const args: Command = codex
    ? ['codex', ...(run.role === 'research' ? ['--search'] : []), '--ask-for-approval', 'never',
      'exec', '--sandbox', run.readOnly ? 'read-only' : 'workspace-write',
      ...(run.session ? ['resume', '--json', '--skip-git-repo-check', run.session] : ['--json', '--skip-git-repo-check']), '-']
    : ['claude', '--print', '--verbose', '--output-format', 'stream-json', '--permission-mode', run.readOnly ? 'plan' : 'acceptEdits', ...(run.session ? ['--resume', run.session] : [])];

  const env = { ...process.env };
  // This is a separate CLI session launched by an external application.
  delete env.CLAUDECODE;
  env.AGENT_HIVE_WORKER = '1';
  if (isolated) {
    delete env.GIT_DIR;
    delete env.GIT_WORK_TREE;
    delete env.GIT_INDEX_FILE;
    env.GIT_CEILING_DIRECTORIES = dirname(run.cwd);
  }
  let completed = false;
  let response = '';
  let outcome: string | undefined;
  let error: string | undefined;
  let modelKnown = false;
  const codexTotal: Record<string, number> = {};
  const report = (update: SessionReport) => {
    const clean = Object.fromEntries(Object.entries(update).filter(([, value]) => value !== undefined)) as SessionReport;
    if (Object.keys(clean).length) callbacks.report?.(clean);
  };
  const session = (id: unknown) => {
    // Reported even when it repeats run.session, so a resumed launch still records its id.
    if (typeof id !== 'string' || !id || id.length > 200) return;
    if (id !== run.session) callbacks.session(id);
    report({ id });
  };
  const model = (value: unknown) => {
    const name = validModel(value);
    if (name && !modelKnown) { modelKnown = true; report({ model: name }); }
  };
  const result = await runCommand(args, {
    cwd: run.cwd, input: prompt, signal, projectLock, env, limit: 8000, timeoutMs: 900_000,
    onLine(line) {
      let event;
      try { event = JSON.parse(line); } catch { return; }
      if (!event || typeof event !== 'object') return;
      if (event.type === 'thread.started') { session(event.thread_id); model(event.model); }
      if (event.type === 'item.completed' && event.item?.type === 'agent_message') {
        response = event.item.text ?? '';
      }
      if (event.type === 'item.started' && event.item?.type === 'command_execution') {
        callbacks.event(`Agent ran ${event.item.command}`);
      }
      if (event.type === 'turn.completed') {
        completed = true;
        // Each turn reports its own usage; the session's usage is the sum over its turns.
        report({ usage: codexUsage(addCodexUsage(codexTotal, event.usage)) });
      }
      if (event.type === 'turn.failed') error = event.error?.message ?? 'Codex turn failed';
      if (event.type === 'system' && event.subtype === 'init') { session(event.session_id); model(event.model); }
      if (event.type === 'assistant' && Array.isArray(event.message?.content)) {
        model(event.message.model);
        for (const item of event.message.content) {
          if (item.type === 'tool_use') callbacks.event(`Agent used ${item.name}`);
        }
      }
      if (event.type === 'result') {
        session(event.session_id);
        // Error results still carry usage and cost.
        report({ usage: claudeUsage(event.usage), costUsd: validCost(event.total_cost_usd) });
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
