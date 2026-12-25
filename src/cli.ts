#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { startBackground } from './background.js';
import { serveDashboard } from './dashboard.js';
import { createRun, executeRun } from './engine.js';
import { exportMemory, importMemory, inspectMemory, listMemory, transferMemory, type Selection } from './memory.js';
import { serveMcp } from './mcp.js';
import { getRun, listRuns, stopRun } from './store.js';
import { ENGINEER_ROLES, type Command, type EngineerAddress, type Provider, type Run } from './types.js';
import { serverInfo } from './version.js';

const help = `agent-hive run "objective" [--agent codex|claude] [--cwd path] [--max-engineers N] [--background]
agent-hive resume <id> [--background]
agent-hive stop <id>
agent-hive status <id>
agent-hive list
agent-hive --version | -v
agent-hive ui [--port 4321]
agent-hive mcp [--cwd path] [--agent codex|claude]
agent-hive memory list [selection flags]
agent-hive memory export <bundle|-> [selection flags]
agent-hive memory inspect <bundle|->
agent-hive memory import <bundle|-> [--cwd path] [--from-cwd path] [--claude-memory-dir path] [--dry-run] [--skip-conflicts]
agent-hive memory transfer <ssh-host> [selection flags] [--to-cwd path] [--from-cwd path]
    [--to-claude-memory-dir path] [--dry-run] [--skip-conflicts]

Memory selection flags include --scope project|global|all|sessions, --agent codex|claude|both,
--cwd path, and --claude-memory-dir path. Repeat --session UUID or --file ID to select exact entries.
Session UUIDs imply sessions scope. Use file IDs from memory list in the same scope.
Use - for bundle stdin or stdout. Import and transfer exit with status 2 for blocking conflicts.

Pass --check '["npm","test"]' multiple times to choose verification commands.
Pass --json to print the full foreground run record on stdout.
Set AGENT_HIVE_HOME or use --data-dir to choose where runs are saved.`;

const selectionFlags = ['scope', 'agent', 'cwd', 'session', 'file', 'claude-memory-dir'];
const importFlags = ['from-cwd', 'dry-run', 'skip-conflicts'];
const transferFlags = ['to-cwd', 'to-claude-memory-dir'];
const memoryFlags: Record<string, string[]> = {
  list: selectionFlags, export: selectionFlags, inspect: [],
  import: ['cwd', 'claude-memory-dir', ...importFlags],
  transfer: [...selectionFlags, ...importFlags, ...transferFlags],
};

function address({ engineer, role, workstream }: EngineerAddress) {
  return `${role ? ENGINEER_ROLES[role] : 'Engineer'} #${engineer}${workstream ? ` (${JSON.stringify(workstream)})` : ''}`;
}

function printRunActivity(run: Run) {
  const assignments = new Set<string>();
  for (const { engineer, role, workstream } of run.sessions ?? []) {
    const name = role === 'specialist' ? 'Specialist' : ENGINEER_ROLES[role];
    const lead = role === 'plan' && engineer != null && engineer === run.leadEngineer ? ' (lead)' : '';
    assignments.add(`${name}${engineer == null ? '' : ` #${engineer}`}${lead}${workstream ? ` (${JSON.stringify(workstream)})` : ''}`);
  }
  if (assignments.size) console.error(`Engineering team · ${[...assignments].join(', ')}`);
  if (run.discoverChecks === true && (run.results.length || run.stage === 'review')) {
    console.error(`Testing Engineer · ${run.checks.length} automatic project check(s)`);
  }
  if (run.testing) {
    const { attempt, engineer, question, findings } = run.testing;
    console.error(`${address({ engineer, role: 'testing' })} · Attempt ${attempt} · ${JSON.stringify(question)}`);
    if (findings) console.error(`Testing findings · ${JSON.stringify(findings)}`);
  }
  for (const { from, to, body, deliveredAt } of run.messages ?? []) {
    console.error(`Handoff (${deliveredAt ? 'delivered' : 'pending'}) · ${address(from)} → ${address(to)} · ${JSON.stringify(body)}`);
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      agent: { type: 'string' }, cwd: { type: 'string' }, 'data-dir': { type: 'string' },
      check: { type: 'string', multiple: true }, attempts: { type: 'string' }, 'max-engineers': { type: 'string' },
      background: { type: 'boolean' }, json: { type: 'boolean' },
      port: { type: 'string' }, help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
      scope: { type: 'string' }, session: { type: 'string', multiple: true }, file: { type: 'string', multiple: true },
      'from-cwd': { type: 'string' }, 'to-cwd': { type: 'string' }, 'claude-memory-dir': { type: 'string' },
      'to-claude-memory-dir': { type: 'string' }, 'dry-run': { type: 'boolean' }, 'skip-conflicts': { type: 'boolean' },
    },
  });
  const [command, ...args] = positionals;
  const directory = values['data-dir'];
  if (values.version || command === 'version') { console.log(serverInfo.version); return; }
  if (values.help || !command) { console.log(help); return; }
  if (command === 'memory') {
    const [action, path, ...extra] = args;
    if (!Object.hasOwn(memoryFlags, action) || extra.length || (action === 'list' ? path !== undefined : !path)) throw new Error(help);
    for (const option of Object.keys(values)) {
      if (!memoryFlags[action].includes(option)) throw new Error('Unexpected option for memory ' + action + ': --' + option);
    }
    const selection: Selection = {
      provider: values.agent as Selection['provider'], scope: values.scope as Selection['scope'],
      sessionIds: values.session, cwd: values.cwd, claudeMemoryDir: values['claude-memory-dir'], files: values.file,
    };
    const options = { fromCwd: values['from-cwd'], dryRun: values['dry-run'], skipConflicts: values['skip-conflicts'] };
    const input = path === '-' ? process.stdin : path;
    let result;
    switch (action) {
      case 'list': result = await listMemory(selection); break;
      case 'inspect': result = await inspectMemory(input); break;
      case 'export':
        result = await exportMemory(path === '-' ? process.stdout : path, selection);
        if (path === '-') return;
        break;
      case 'import':
        result = await importMemory(input, { ...options, cwd: values.cwd, claudeMemoryDir: values['claude-memory-dir'] });
        if (result.conflicts.length && !options.dryRun && !options.skipConflicts) process.exitCode = 2;
        break;
      case 'transfer':
        result = await transferMemory(path, selection, {
          ...options, cwd: values['to-cwd'], claudeMemoryDir: values['to-claude-memory-dir'],
        });
        if (result.destination.conflicts.length && !options.dryRun && !options.skipConflicts) process.exitCode = 2;
        break;
      default: throw new Error(help);
    }
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  for (const option of [...selectionFlags, ...importFlags, ...transferFlags]) {
    if (option !== 'agent' && option !== 'cwd' && Object.hasOwn(values, option)) {
      throw new Error('Unexpected option: --' + option);
    }
  }
  if (command === 'mcp') return serveMcp(directory, values.cwd, values.agent as Provider | undefined);
  if (command === 'ui') {
    const port = Number(values.port ?? 4321);
    if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid port');
    const dashboard = await serveDashboard(port, directory);
    console.log(dashboard.url);
    return;
  }
  if (command === 'list') {
    console.log(JSON.stringify(listRuns(directory).map(({ id, objective, status, stage }) => ({ id, objective, status, stage })), null, 2));
    return;
  }
  if (command === 'status') { console.log(JSON.stringify(getRun(args[0] ?? '', directory), null, 2)); return; }
  if (command === 'stop') { console.log(JSON.stringify(stopRun(args[0] ?? '', directory), null, 2)); return; }
  if (command !== 'run' && command !== 'resume') throw new Error(`Unknown command ${command}\n${help}`);
  const cap = values['max-engineers'];
  if (command === 'resume' && cap !== undefined) {
    throw new Error('--max-engineers applies to run only. Resume uses the saved cap.');
  }
  if (cap !== undefined && !/^\d+$/.test(cap)) {
    throw new Error('maxEngineers must be a positive safe integer');
  }
  const run = command === 'run' ? await createRun({
    objective: args.join(' '), cwd: values.cwd, provider: values.agent as Provider | undefined,
    checks: values.check?.map(value => JSON.parse(value) as Command),
    maxEngineers: cap === undefined ? undefined : Number(cap),
    maxAttempts: values.attempts === undefined ? undefined : Number(values.attempts),
    factoryDirectory: directory,
  }) : getRun(args[0] ?? '', directory);
  if (values.background) {
    if (run.status !== 'completed' && run.status !== 'running') await startBackground(run.id, directory);
    console.log(JSON.stringify({ id: run.id, status: run.status }));
    return;
  }
  const controller = new AbortController();
  const interrupt = () => controller.abort(new Error('Run interrupted. Resume to continue.'));
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  if (!values.json) console.error(`Run ${run.id}`);
  let updated = '';
  const watch = values.json ? undefined : setInterval(() => {
    const current = getRun(run.id, directory);
    if (current.updatedAt === updated) return;
    updated = current.updatedAt;
    console.error(`[${current.stage}] ${current.events.at(-1)?.message ?? current.status}`);
  }, 1200);
  try {
    const result = await executeRun(run.id, { factoryDirectory: directory, signal: controller.signal });
    if (!values.json) printRunActivity(result);
    console.log(values.json ? JSON.stringify(result, null, 2)
      : `${result.status} · ${result.explanation ?? result.review?.summary ?? result.id}`);
    if (result.status !== 'completed') process.exitCode = result.status === 'interrupted' ? 130 : 1;
  } finally {
    clearInterval(watch);
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
