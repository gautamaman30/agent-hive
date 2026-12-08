import { createInterface } from 'node:readline';
import { startBackground } from './background.js';
import { createRun } from './engine.js';
import { clientProvider } from './provider.js';
import type { Provider } from './types.js';
import { getRun } from './store.js';

const tools = [
  {
    name: 'start_run',
    description: 'Start a local software factory run and return a run ID immediately.',
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['objective'],
      properties: {
        objective: { type: 'string' }, cwd: { type: 'string' },
        provider: { type: 'string', enum: ['codex', 'claude'] },
        checks: { type: 'array', items: { type: 'array', minItems: 1, items: { type: 'string' } } },
      },
    },
  },
  ...['get_status', 'get_result'].map(name => ({
    name,
    description: name === 'get_status' ? 'Read the current stage and latest events.' : 'Read the outcome, checks, and acceptance evidence.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } }, additionalProperties: false },
  })),
];

export async function serveMcp(directory?: string, cwd = process.cwd(), provider?: Provider): Promise<void> {
  let caller: Provider | undefined;
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  const send = (id: unknown, payload: object) =>
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, ...payload }) + '\n');
  for await (const line of input) {
    let request;
    try { request = JSON.parse(line); }
    catch { send(null, { error: { code: -32700, message: 'Parse error' } }); continue; }
    if (!request || request.jsonrpc !== '2.0' || typeof request.method !== 'string') {
      send(request?.id ?? null, { error: { code: -32600, message: 'Invalid request' } }); continue;
    }
    const { id, method, params } = request;
    if (id === undefined) continue;
    let result: unknown;
    switch (method) {
      case 'initialize':
        caller = clientProvider(params?.clientInfo?.name);
        result = {
          protocolVersion: ['2025-03-26', '2025-06-18', '2025-11-25'].includes(params?.protocolVersion)
            ? params.protocolVersion : '2025-11-25',
          serverInfo: { name: 'agent-hive', version: '0.1.0' },
          capabilities: { tools: {} },
        };
        break;
      case 'ping': result = {}; break;
      case 'tools/list': result = { tools }; break;
      case 'tools/call': {
        try {
          const args = params?.arguments ?? {};
          let data: object;
          if (params?.name === 'start_run') {
            if (caller && args.provider && args.provider !== caller) throw new Error(`This run was invoked by ${caller}; select that provider for its workers.`);
            const run = await createRun({
              objective: args.objective, cwd: args.cwd ?? cwd, provider: caller ?? args.provider ?? provider,
              checks: args.checks, factoryDirectory: directory,
            });
            await startBackground(run.id, directory);
            data = { id: run.id, status: run.status };
          } else if (params?.name === 'get_status' || params?.name === 'get_result') {
            const run = getRun(args.id ?? '', directory);
            const { id, status, stage, explanation, review, results, implementation, events } = run;
            const sessions = run.sessions ?? [];
            data = params.name === 'get_status'
              ? {
                id, status, stage, explanation, events: events.slice(-10),
                sessions: sessions.map(({ role, assignment, provider, model, status, startedAt, endedAt, usage, costUsd }) =>
                  ({ role, assignment, provider, model, status, startedAt, endedAt, usage, costUsd })),
              }
              : { id, status, stage, explanation, review, results, implementation, components: run.components, skills: run.skillUsage, sessions };
          } else throw new Error('Unknown tool');
          result = { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data };
        } catch (error) {
          result = { isError: true, content: [{ type: 'text', text: (error as Error).message }] };
        }
        break;
      }
      default: send(id, { error: { code: -32601, message: 'Method not found' } }); continue;
    }
    send(id, { result });
  }
}
