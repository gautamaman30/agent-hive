import { createInterface } from 'node:readline';
import { resumeBackground, startBackground } from './background.js';
import { createRun } from './engine.js';
import { exportMemory, importMemory, inspectMemory, listMemory, transferMemory, type ImportOptions, type Selection } from './memory.js';
import { clientProvider } from './provider.js';
import type { Provider } from './types.js';
import { getRun, stopRun } from './store.js';
import { serverInfo } from './version.js';

const runIdSchema = { type: 'object', required: ['id'], properties: { id: { type: 'string' } }, additionalProperties: false };

const pathArg = { type: 'string', minLength: 1 };
const listArg = { type: 'array', items: pathArg, minItems: 1 };
const selectionArgs = {
  provider: { type: 'string', enum: ['codex', 'claude', 'both'], default: 'both' },
  scope: { type: 'string', enum: ['project', 'global', 'all', 'sessions'] },
  cwd: { ...pathArg, description: 'Source project directory' },
  sessionIds: { ...listArg, description: 'Native session UUIDs. Implies sessions scope.' },
  files: { ...listArg, description: 'Exact file IDs from memory_list in the same scope. Exclusive with sessionIds.' },
  claudeMemoryDir: { ...pathArg, description: 'Custom Claude auto-memory source directory' },
};
const importArgs = {
  fromCwd: { ...pathArg, description: 'Absolute old project path for relocation' },
  dryRun: { type: 'boolean' },
  skipConflicts: { type: 'boolean' },
};

function memoryTool(name: string, description: string, properties: object, required: string[] = []) {
  return { name, description, inputSchema: { type: 'object', properties, required, additionalProperties: false } };
}

const memoryTools = [
  memoryTool('memory_list', 'Discover local Codex and Claude Code memory files and sessions.', selectionArgs),
  memoryTool('memory_export', 'Export a selection to a new versioned memory bundle file.', { ...selectionArgs, bundle: pathArg }, ['bundle']),
  memoryTool('memory_inspect', 'Inspect a memory bundle manifest without importing it.', { bundle: pathArg }, ['bundle']),
  memoryTool('memory_import', 'Restore a bundle into local Codex and Claude Code layouts. Returns conflicts and import counts.', {
    ...importArgs, bundle: pathArg, cwd: { ...pathArg, description: 'Destination project directory' },
    claudeMemoryDir: { ...pathArg, description: 'Custom Claude auto-memory destination directory' },
  }, ['bundle']),
  memoryTool('memory_transfer', 'Stream a memory selection via SSH to the destination Agent Hive importer.', {
    ...selectionArgs, ...importArgs, host: { ...pathArg, description: 'SSH host alias or user@host' },
    toCwd: { ...pathArg, description: 'Remote project directory' },
    toClaudeMemoryDir: { ...pathArg, description: 'Custom remote Claude auto-memory directory' },
  }, ['host']),
];

const tools = [
  {
    name: 'start_run',
    description: 'Start a local software factory run and return a run ID immediately.',
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['objective'],
      properties: {
        objective: { type: 'string' }, cwd: { type: 'string' },
        provider: { type: 'string', enum: ['codex', 'claude'] },
        maxEngineers: { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER, default: 5 },
        checks: { type: 'array', items: { type: 'array', minItems: 1, items: { type: 'string' } } },
      },
    },
  },
  ...['get_status', 'get_result'].map(name => ({
    name,
    description: name === 'get_status'
      ? 'Read the current stage, recent events and handoffs, and engineer activity.'
      : 'Read the outcome, checks, testing and review evidence, and engineer handoffs.',
    inputSchema: runIdSchema,
  })),
  {
    name: 'stop_run',
    description: 'Request interruption of a local run by ID and keep its checkpoint for resume. Check get_status to confirm it stopped.',
    inputSchema: runIdSchema,
  },
  {
    name: 'resume_run',
    description: 'Continue a local run by ID from its saved checkpoint using its original provider and sessions.',
    inputSchema: runIdSchema,
  },
  {
    name: 'get_version',
    description: 'Read the running Agent Hive server version.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  ...memoryTools,
];

type MemoryArguments = Selection & ImportOptions & {
  bundle: string;
  host: string;
  toCwd?: string;
  toClaudeMemoryDir?: string;
};

async function callMemoryTool(name: string, args: MemoryArguments, cwd: string) {
  const schema = memoryTools.find(tool => tool.name === name)!.inputSchema;
  if (!args || typeof args !== 'object' || Array.isArray(args) ||
      Object.keys(args).some(key => !Object.hasOwn(schema.properties, key))) {
    throw new Error('Unexpected memory tool argument');
  }
  for (const key of schema.required as Array<'bundle' | 'host'>) {
    if (typeof args[key] !== 'string' || !args[key].trim()) throw new Error('Required memory tool argument: ' + key);
  }
  const { provider, scope, cwd: project, sessionIds, files, claudeMemoryDir, bundle,
    fromCwd, dryRun, skipConflicts, host, toCwd, toClaudeMemoryDir } = args;
  const selection = { provider, scope, cwd: project, sessionIds, files, claudeMemoryDir };
  const options = { fromCwd, dryRun, skipConflicts };
  switch (name) {
    case 'memory_list': return listMemory(selection, cwd);
    case 'memory_export': return exportMemory(bundle, selection, cwd);
    case 'memory_inspect': return inspectMemory(bundle, cwd);
    case 'memory_import': return importMemory(bundle, { ...options, cwd: project, claudeMemoryDir }, cwd);
    default: return transferMemory(host, selection, { ...options, cwd: toCwd, claudeMemoryDir: toClaudeMemoryDir }, cwd);
  }
}

// Node 22 supplies the source token to the reviver. Check its decimal scale
// before a rounded fraction can pass createRun's safe-integer validation.
function reviveArgument(key: string, value: unknown, context?: { source?: string }) {
  if (key !== 'maxEngineers' || typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) return value;
  if (!context?.source) return NaN;
  const [mantissa, exponent = '0'] = context.source.toLowerCase().split('e');
  const fraction = mantissa.split('.')[1] ?? '';
  const digits = mantissa.replace('.', '');
  const decimalPlaces = fraction.length - Number(exponent);
  return decimalPlaces > 0 && /[1-9]/.test(digits.slice(-decimalPlaces)) ? NaN : value;
}

export async function serveMcp(directory?: string, cwd = process.cwd(), provider?: Provider): Promise<void> {
  let caller: Provider | undefined;
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  const send = (id: unknown, payload: object) =>
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, ...payload }) + '\n');
  for await (const line of input) {
    let request;
    try { request = JSON.parse(line, reviveArgument); }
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
          serverInfo,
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
              maxEngineers: args.maxEngineers, checks: args.checks, factoryDirectory: directory,
            });
            await startBackground(run.id, directory);
            data = { id: run.id, status: run.status };
          } else if (params?.name === 'get_version') {
            data = serverInfo;
          } else if (memoryTools.some(tool => tool.name === params?.name)) {
            data = await callMemoryTool(params.name, args, cwd);
          } else if (params?.name === 'stop_run') {
            data = stopRun(args.id ?? '', directory);
          } else if (params?.name === 'resume_run') {
            data = await resumeBackground(args.id ?? '', directory);
          } else if (params?.name === 'get_status' || params?.name === 'get_result') {
            const run = getRun(args.id ?? '', directory);
            const { id, status, stage, explanation, review, results, implementation, events, messages, testing } = run;
            const sessions = run.sessions ?? [];
            data = params.name === 'get_status'
              ? {
                id, status, stage, explanation, events: events.slice(-10),
                sessions: sessions.map(({ role, roleName, engineer, workstream, assignment, provider, model, status, startedAt, endedAt, usage, costUsd }) =>
                  ({ role, roleName, engineer, workstream, assignment, provider, model, status, startedAt, endedAt, usage, costUsd })),
                ...(testing && { testing: { attempt: testing.attempt, engineer: testing.engineer, findingsRecorded: Boolean(testing.findings) } }),
                ...(messages?.length ? {
                  messages: messages.slice(-10).map(({ id, from, to, createdAt, deliveredAt }) => ({ id, from, to, createdAt, deliveredAt })),
                  pendingMessages: messages.filter(message => !message.deliveredAt).length,
                } : {}),
              }
              : {
                id, status, stage, explanation, review, results, implementation, components: run.components, skills: run.skillUsage, sessions, messages,
                testing: testing && { attempt: testing.attempt, engineer: testing.engineer, question: testing.question, findings: testing.findings },
              };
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
