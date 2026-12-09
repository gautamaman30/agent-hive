import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { dashboardHandler, serveDashboard } from '../dist/dashboard.js';
import { createRun, executeRun, getRun } from '../dist/index.js';

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const fake = `#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const provider = path.basename(process.argv[1]);
const args = process.argv.slice(2);
const resume = args.includes('resume') ? args[args.indexOf('resume') + 3] : args.includes('--resume') ? args.at(-1) : undefined;
const session = resume ?? (provider + '-' + process.pid);
const input = fs.readFileSync(0, 'utf8');
const send = event => console.log(JSON.stringify(event));
const start = () => {
  if (provider === 'codex') {
    send({ type: 'thread.started', thread_id: session });
    send({ type: 'turn.started' });
  } else send({ type: 'system', subtype: 'init', session_id: session, model: 'claude-test-model', cwd: process.cwd(), tools: [] });
};
const usage = { input_tokens: 100, output_tokens: 40, cache_read_input_tokens: 1000, cache_creation_input_tokens: 10 };
const output = answer => {
  start();
  if (provider === 'codex') {
    send({ type: 'item.completed', item: { type: 'agent_message', text: answer } });
    // Two turns in one session: the recorded usage must be their sum (1200 in, 200 cached, 300 out).
    send({ type: 'turn.completed', usage: { input_tokens: 1000, cached_input_tokens: 200, output_tokens: 100, reasoning_output_tokens: 20 } });
    send({ type: 'turn.completed', usage: { input_tokens: 200, cached_input_tokens: 0, output_tokens: 200, reasoning_output_tokens: 30 } });
  } else {
    send({ type: 'result', subtype: 'success', is_error: false, session_id: session, result: answer, total_cost_usd: 0.0125, usage,
      modelUsage: { 'claude-test-model': { inputTokens: 100, outputTokens: 40, costUSD: 0.0125 } } });
  }
};
fs.appendFileSync('calls.jsonl', JSON.stringify({
  provider, session, resume,
  receivedAtomicProcedure: input.includes('Stage writes in the destination filesystem'),
  receivedAtomicVerification: input.includes('Interrupt before and after replacement and verify readers see a complete record'),
  listedIndexedDB: /^frontend-and-mobile: .*\\bindexeddb-migrations\\b/m.test(input),
  receivedIndexedDBProcedure: input.includes('Close old connections on'),
  receivedIndexedDBVerification: input.includes("Hold an old tab's connection open"),
  readOnly: args.includes('read-only') || args.includes('plan'),
}) + '\\n');
if (input.includes('Make the planner fail')) {
  start();
  if (provider === 'codex') send({ type: 'turn.failed', error: { message: 'boom' } });
  else send({ type: 'result', subtype: 'error_during_execution', is_error: true, session_id: session, errors: ['boom'],
    total_cost_usd: 0.001, usage: { input_tokens: 'x', output_tokens: 5, cache_read_input_tokens: -1, cache_creation_input_tokens: null } });
} else if (input.includes('Take your time')) {
  start();
  setTimeout(() => output('late'), 60_000);
} else if (input.includes('Decide whether parallel')) {
  output(JSON.stringify({ steps: ['Write the flag'], criteria: ['Flag says ready'], skills: ['atomic-files'], specialistSkills: { Bounds: ['formal-invariants'] }, assignments: ['Bounds', 'Compatibility', 'Ordering', 'Parsing', 'Precision', 'Persistence'] }));
} else if (input.includes('Investigate one specific part')) {
  output('The output must be ready with no newline.');
} else if (input.includes('Implement the objective')) {
  fs.writeFileSync('flag.txt', resume ? 'ready' : 'pending');
  output('Updated flag.txt.');
} else {
  const passed = fs.readFileSync('flag.txt', 'utf8') === 'ready';
  output(JSON.stringify({
    summary: passed ? 'Flag verified' : 'Flag needs repair',
    evidence: [{ passed, evidence: 'Read flag.txt' }],
    components: [{ name: 'Flag', summary: 'Changes the status flag.', files: ['flag.txt'] }],
  }));
}`;

function fixture(context) {
  const root = mkdtempSync(join(tmpdir(), 'agent-hive-test-'));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const bin = join(root, 'bin');
  const cwd = join(root, 'repo');
  const factoryDirectory = join(root, 'runs');
  mkdirSync(bin);
  mkdirSync(cwd);
  for (const provider of ['codex', 'claude']) {
    const executable = join(bin, provider);
    writeFileSync(executable, fake);
    chmodSync(executable, 0o755);
  }
  return {
    cwd, factoryDirectory,
    env: { ...process.env, PATH: bin + ':' + process.env.PATH },
    checks: [[process.execPath, '-e', "process.exit(require('fs').readFileSync('flag.txt','utf8') === 'ready' ? 0 : 1)"]],
  };
}

test('adaptive team, independent review, revision in the same Codex session, and dashboard', async context => {
  const { cwd, factoryDirectory, env, checks } = fixture(context);
  const objective = 'Write a ready flag for an IndexedDB version upgrade';
  const result = JSON.parse(execFileSync(process.execPath, [
    cli, 'run', objective, '--cwd', cwd, '--data-dir', factoryDirectory,
    '--check', JSON.stringify(checks[0]), '--json',
  ], { env, encoding: 'utf8' }));
  assert.equal(result.status, 'completed');
  assert.equal(result.attempts, 2);
  assert.equal(result.assignments.length, 6);
  assert.equal(result.specialistFindings.length, 6);
  assert.equal(result.review.evidence[0].passed, true);
  assert.ok(result.skillUsage.find(item => item.role === 'implement').skills.includes('atomic-files'));
  assert.ok(result.skillUsage.find(item => item.role === 'implement').skills.includes('indexeddb-migrations'));
  assert.ok(result.skillUsage.find(item => item.assignment === 'Bounds').skills.includes('formal-invariants'));
  assert.equal(result.results[0].code, 0);
  assert.deepEqual(result.history.map(attempt => attempt.results[0].code), [1, 0]);
  assert.equal(result.components[0].files[0], 'flag.txt');
  assert.ok(result.events.some(event => event.message.startsWith('Failed')));
  const calls = readFileSync(join(cwd, 'calls.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.ok(calls[0].listedIndexedDB);
  const writes = calls.filter(call => !call.readOnly);
  assert.equal(writes.length, 2);
  assert.ok(writes.every(call => call.receivedAtomicProcedure && call.receivedAtomicVerification));
  assert.ok(writes.every(call => call.receivedIndexedDBProcedure && call.receivedIndexedDBVerification));
  assert.equal(writes[0].session, writes[1].resume);
  assert.equal(calls.filter(call => call.readOnly).length, 9);

  // One session per CLI launch: 1 plan, 6 specialists, 2 implementation attempts, 2 reviews.
  const sessions = result.sessions;
  assert.equal(sessions.length, 11);
  const roles = sessions.reduce((count, session) => ({ ...count, [session.role]: (count[session.role] ?? 0) + 1 }), {});
  assert.deepEqual(roles, { plan: 1, specialist: 6, implement: 2, review: 2 });
  assert.deepEqual(new Set(sessions.filter(s => s.role === 'specialist').map(s => s.assignment)), new Set(result.assignments));
  assert.ok(sessions.filter(s => s.role !== 'specialist').every(s => s.assignment === undefined));
  const implement = sessions.filter(session => session.role === 'implement');
  assert.ok(implement[0].id);
  assert.equal(implement[0].id, implement[1].id, 'the revision resumes the same session');
  assert.equal(implement[0].id, result.session);
  assert.ok(sessions.filter(session => session.role !== 'implement').every(session => session.id && session.id !== result.session),
    'read-only workers get fresh sessions');
  for (const session of sessions) {
    assert.equal(session.status, 'completed');
    assert.equal(session.provider, result.provider);
    assert.ok(Date.parse(session.endedAt) >= Date.parse(session.startedAt));
    assert.equal(session.error, undefined);
    if (result.provider === 'codex') {
      assert.equal(session.model, 'unknown');
      assert.deepEqual(session.usage, { inputTokens: 1200, outputTokens: 300, cacheReadTokens: 200, totalTokens: 1500 });
      assert.equal(session.costUsd, undefined);
    } else {
      assert.equal(session.model, 'claude-test-model');
      assert.deepEqual(session.usage, { inputTokens: 100, outputTokens: 40, cacheReadTokens: 1000, cacheCreationTokens: 10, totalTokens: 1150 });
      assert.equal(session.costUsd, 0.0125);
    }
  }

  const handle = dashboardHandler(() => '127.0.0.1:4321', factoryDirectory);
  function request(url, host = '127.0.0.1:4321') {
    let result;
    const response = {
      status: 200,
      setHeader() {},
      writeHead(status) { this.status = status; return this; },
      end(body) { result = { status: this.status, body: body?.toString() }; },
    };
    handle({ method: 'GET', url, headers: { host } }, response);
    return result;
  }
  assert.match(request('/').body, /Agent Hive/);
  const detail = JSON.parse(request('/api/runs/' + result.id).body);
  assert.equal(detail.status, 'completed');
  assert.equal(detail.sessions.length, 11);
  const [card] = JSON.parse(request('/api/runs').body);
  assert.equal(card.sessionCount, 11);
  assert.equal(card.title, objective);
  assert.equal(request('/js/main.js').status, 200);
  assert.match(request('/js/components/diff.js').body, /Changed components/);
  assert.equal(request('/app.js').status, 404);
  assert.equal(request('/api/runs', 'example.com').status, 403);

  await context.test('loopback HTTP transport', async subtest => {
    let dashboard;
    try { dashboard = await serveDashboard(0, factoryDirectory); }
    catch (error) {
      if (error.code !== 'EPERM') throw error;
      subtest.skip('Environment forbids local listening sockets');
      return;
    }
    subtest.after(dashboard.close);
    assert.match(await (await fetch(dashboard.url)).text(), /Agent Hive/);
  });
});

test('Claude workers via MCP report evidence and can be stopped', async context => {
  const { cwd, factoryDirectory, env, checks } = fixture(context);
  const server = spawn(process.execPath, [cli, 'mcp', '--data-dir', factoryDirectory], { env });
  context.after(() => server.kill());
  const { createInterface } = await import('node:readline');
  const replies = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
  let id = 0;
  const rpc = async (method, params) => {
    server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n');
    const reply = JSON.parse((await replies.next()).value);
    assert.equal(reply.id, id);
    return reply.result;
  };
  const initialized = await rpc('initialize', { protocolVersion: '2025-11-25', clientInfo: { name: 'claude-code' } });
  assert.equal(initialized.protocolVersion, '2025-11-25');
  assert.deepEqual(initialized.serverInfo, { name: 'agent-hive', version });
  assert.deepEqual((await rpc('tools/list')).tools.map(tool => tool.name).sort(),
    ['get_result', 'get_status', 'get_version', 'start_run', 'stop_run']);
  assert.deepEqual((await rpc('tools/call', { name: 'get_version' })).structuredContent, initialized.serverInfo);
  const start = await rpc('tools/call', { name: 'start_run', arguments: { objective: 'Set ready flag', cwd, checks } });
  assert.equal(start.isError, undefined, JSON.stringify(start));
  const runId = start.structuredContent.id;
  await context.test('detached run reached completion', { timeout: 10_000 }, async () => {
    for (let i = 0; i < 80; i++) {
      const status = (await rpc('tools/call', { name: 'get_status', arguments: { id: runId } })).structuredContent;
      assert.notEqual(status.status, 'blocked', status.explanation);
      if (status.status === 'completed') break;
      await wait(100);
    }
    const result = (await rpc('tools/call', { name: 'get_result', arguments: { id: runId } })).structuredContent;
    assert.equal(result.status, 'completed');
    assert.equal(result.review.passed, true);
    assert.equal(getRun(runId, factoryDirectory).attempts, 2);
    assert.equal(getRun(runId, factoryDirectory).provider, 'claude');
    assert.equal(result.sessions.length, 11);
    assert.ok(result.sessions.every(session => session.model === 'claude-test-model' && session.costUsd === 0.0125 &&
      session.usage.totalTokens === 1150 && session.status === 'completed'));
    const status = (await rpc('tools/call', { name: 'get_status', arguments: { id: runId } })).structuredContent;
    assert.equal(status.sessions.length, 11);
    assert.deepEqual(Object.keys(status.sessions[0]).sort(), ['costUsd', 'model', 'provider', 'role', 'startedAt', 'endedAt', 'status', 'usage'].sort());
    assert.deepEqual(Object.keys(status).sort(), ['events', 'id', 'sessions', 'stage', 'status'].sort());
  });
  assert.deepEqual((await rpc('tools/call', { name: 'stop_run', arguments: { id: runId } })).structuredContent,
    { id: runId, status: 'completed', stopRequested: false });

  await context.test('stop a live worker and keep its checkpoint', { timeout: 10_000 }, async () => {
    const started = await rpc('tools/call', { name: 'start_run', arguments: { objective: 'Take your time', cwd, checks } });
    assert.equal(started.isError, undefined, JSON.stringify(started));
    const id = started.structuredContent.id;
    const args = { arguments: { id } };
    const getStatus = async () => (await rpc('tools/call', { name: 'get_status', ...args })).structuredContent;
    let status = await getStatus();
    for (let i = 0; i < 80 && status.sessions[0]?.status !== 'running'; i++) {
      await wait(50);
      status = await getStatus();
    }
    assert.equal(status.sessions[0]?.status, 'running');
    assert.deepEqual((await rpc('tools/call', { name: 'stop_run', ...args })).structuredContent,
      { id, status: 'running', stopRequested: true });
    for (let i = 0; i < 80 && status.status !== 'interrupted'; i++) {
      await wait(50);
      status = await getStatus();
    }
    assert.equal(status.status, 'interrupted');
    assert.equal(status.stage, 'plan');
    assert.equal(status.sessions[0].status, 'interrupted');
    assert.deepEqual((await rpc('tools/call', { name: 'stop_run', ...args })).structuredContent,
      { id, status: 'interrupted', stopRequested: false });
  });
  server.stdin.end();
});

test('CLI reports the package version and can stop a queued run before it starts', async context => {
  const { cwd, factoryDirectory, env, checks } = fixture(context);
  for (const flag of ['--version', '-v', 'version']) {
    assert.equal(execFileSync(process.execPath, [cli, flag], { env, encoding: 'utf8' }).trim(), version);
  }
  const { id } = await createRun({ objective: 'Set ready flag', cwd, factoryDirectory, checks, provider: 'codex' });
  const metadata = ['--data-dir', factoryDirectory, '--json'];
  const invoke = command => spawnSync(process.execPath, [cli, command, id, ...metadata], { env, encoding: 'utf8' });
  for (let i = 0; i < 2; i++) {
    const stop = invoke('stop');
    assert.equal(stop.status, 0, stop.stderr);
    assert.deepEqual(JSON.parse(stop.stdout), { id, status: 'queued', stopRequested: true });
  }
  const stopped = invoke('resume');
  assert.equal(stopped.status, 130, stopped.stderr);
  const interrupted = JSON.parse(stopped.stdout);
  assert.equal(interrupted.status, 'interrupted');
  assert.equal(interrupted.stage, 'plan');
  assert.equal(interrupted.sessions, undefined);
  const resumed = invoke('resume');
  assert.equal(resumed.status, 0, resumed.stderr);
  assert.equal(JSON.parse(resumed.stdout).status, 'completed');
});

test('an interrupted run retains its checkpoint and can resume', async context => {
  const { cwd, factoryDirectory, env, checks } = fixture(context);
  const path = process.env.PATH;
  process.env.PATH = env.PATH;
  context.after(() => { process.env.PATH = path; });
  const queued = await createRun({ objective: 'Set ready flag', cwd, factoryDirectory, checks });
  const controller = new AbortController();
  controller.abort(new Error('Test interruption'));
  const stopped = await executeRun(queued.id, { factoryDirectory, signal: controller.signal });
  assert.equal(stopped.status, 'interrupted');
  assert.equal(stopped.stage, 'plan');
  assert.equal((await executeRun(queued.id, { factoryDirectory })).status, 'completed');
});

test('a failed CLI session is recorded as failed with its error and any reported usage', async context => {
  const { cwd, factoryDirectory, env, checks } = fixture(context);
  const path = process.env.PATH;
  process.env.PATH = env.PATH;
  context.after(() => { process.env.PATH = path; });
  for (const provider of ['claude', 'codex']) {
    const queued = await createRun({ objective: 'Make the planner fail', cwd, factoryDirectory, checks, provider });
    const run = await executeRun(queued.id, { factoryDirectory });
    assert.equal(run.status, 'blocked');
    assert.equal(run.sessions.length, 1);
    const [session] = run.sessions;
    assert.equal(session.role, 'plan');
    assert.equal(session.status, 'failed');
    assert.match(session.error, /boom/);
    assert.ok(session.endedAt && session.id);
    if (provider === 'claude') {
      assert.equal(session.model, 'claude-test-model');
      assert.equal(session.costUsd, 0.001);
      // Invalid counts are dropped rather than stored as NaN or 0.
      assert.deepEqual(session.usage, { outputTokens: 5, totalTokens: 5 });
    } else {
      assert.equal(session.model, 'unknown');
      assert.equal(session.usage, undefined);
      assert.equal(session.costUsd, undefined);
    }
  }
});

test('aborting a run marks its in-flight session interrupted', async context => {
  const { cwd, factoryDirectory, env, checks } = fixture(context);
  const path = process.env.PATH;
  process.env.PATH = env.PATH;
  context.after(() => { process.env.PATH = path; });
  const queued = await createRun({ objective: 'Take your time', cwd, factoryDirectory, checks, provider: 'codex' });
  const controller = new AbortController();
  const running = executeRun(queued.id, { factoryDirectory, signal: controller.signal });
  for (let i = 0; i < 100 && !getRun(queued.id, factoryDirectory).sessions?.[0]?.id; i++) await wait(50);
  assert.equal(getRun(queued.id, factoryDirectory).sessions[0].status, 'running');
  controller.abort(new Error('Test interruption'));
  const run = await running;
  assert.equal(run.status, 'interrupted');
  assert.equal(run.sessions.length, 1);
  assert.equal(run.sessions[0].status, 'interrupted');
  assert.ok(run.sessions[0].id.startsWith('codex-'));
  assert.ok(run.sessions[0].endedAt);
  assert.equal(getRun(queued.id, factoryDirectory).sessions[0].status, 'interrupted');
});

test('runs saved before sessions existed load through the CLI and MCP', async context => {
  const { factoryDirectory, env } = fixture(context);
  mkdirSync(factoryDirectory);
  const id = '00000000-0000-4000-8000-000000000009';
  writeFileSync(join(factoryDirectory, id + '.json'), JSON.stringify({
    id, objective: 'Legacy run', cwd: '/tmp/legacy', provider: 'codex', status: 'completed', stage: 'review', session: 'thread-1',
    attempts: 1, maxAttempts: 3, checks: [], results: [], baseline: '', updatedAt: '2026-01-01T00:00:00.000Z', events: [],
  }));
  const status = JSON.parse(execFileSync(process.execPath, [cli, 'status', id, '--data-dir', factoryDirectory], { env, encoding: 'utf8' }));
  assert.equal(status.sessions, undefined);
  assert.equal(status.session, 'thread-1');
  assert.deepEqual(JSON.parse(execFileSync(process.execPath, [cli, 'list', '--data-dir', factoryDirectory], { env, encoding: 'utf8' })),
    [{ id, objective: 'Legacy run', status: 'completed', stage: 'review' }]);

  const server = spawn(process.execPath, [cli, 'mcp', '--data-dir', factoryDirectory], { env });
  context.after(() => server.kill());
  const { createInterface } = await import('node:readline');
  const replies = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
  const call = async (name, index) => {
    server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: index, method: 'tools/call', params: { name, arguments: { id } } }) + '\n');
    return JSON.parse((await replies.next()).value).result.structuredContent;
  };
  assert.deepEqual((await call('get_status', 1)).sessions, []);
  const result = await call('get_result', 2);
  assert.deepEqual(result.sessions, []);
  assert.equal(result.status, 'completed');
  server.stdin.end();
});

test('session telemetry parsers keep only valid values', async () => {
  const { addCodexUsage, claudeUsage, codexUsage, validCost, validModel } = await import('../dist/agent.js');
  const total = {};
  addCodexUsage(total, { input_tokens: 10, cached_input_tokens: 2, output_tokens: 5 });
  addCodexUsage(total, { input_tokens: 7, output_tokens: 'x', cache_write_input_tokens: 3 });
  addCodexUsage(total, null);
  assert.deepEqual(codexUsage(total), { inputTokens: 17, outputTokens: 5, cacheReadTokens: 2, cacheCreationTokens: 3, totalTokens: 22 });
  assert.deepEqual(claudeUsage({ input_tokens: 1, output_tokens: 2, cache_read_input_tokens: 3, cache_creation_input_tokens: 4 }),
    { inputTokens: 1, outputTokens: 2, cacheReadTokens: 3, cacheCreationTokens: 4, totalTokens: 10 });
  assert.deepEqual(claudeUsage({ input_tokens: 0, output_tokens: 0 }), { inputTokens: 0, outputTokens: 0, totalTokens: 0 });
  assert.equal(claudeUsage({ input_tokens: 'x', output_tokens: -1, cache_read_input_tokens: 5 }), undefined);
  assert.equal(claudeUsage(null), undefined);
  assert.deepEqual(codexUsage({ input_tokens: 10, cached_input_tokens: 4, output_tokens: Infinity }),
    { inputTokens: 10, cacheReadTokens: 4, totalTokens: 10 });
  assert.deepEqual(codexUsage({ input_tokens: 1.5, output_tokens: 3 }), { outputTokens: 3, totalTokens: 3 });
  assert.equal(validCost(0.5), 0.5);
  assert.equal(validCost(0), 0);
  for (const bad of [-1, NaN, Infinity, '1', null]) assert.equal(validCost(bad), undefined);
  assert.equal(validModel(' claude-opus-4-1[1m] '), 'claude-opus-4-1[1m]');
  assert.equal(validModel('gpt-5.1-codex'), 'gpt-5.1-codex');
  for (const bad of ['', 'has space', '<script>', 'x'.repeat(101), 42]) assert.equal(validModel(bad), undefined);
});

test('resuming a review reruns checks against subsequent workspace edits', async context => {
  const { cwd, factoryDirectory, env } = fixture(context);
  const previousPath = process.env.PATH;
  process.env.PATH = env.PATH;
  context.after(() => { process.env.PATH = previousPath; });
  const checks = [[process.execPath, '-e', "process.exit(require('fs').existsSync('required.txt') ? 0 : 1)"]];
  const run = await createRun({ objective: 'Write a ready flag', cwd, factoryDirectory, checks, maxAttempts: 1 });
  // Model a durable checkpoint after a successful check, then change the tree.
  run.status = 'interrupted';
  run.stage = 'review';
  run.plan = { steps: ['Write the flag'], criteria: ['Flag says ready'] };
  run.attempts = 1;
  run.results = [{ command: checks[0], code: 0, output: '' }];
  writeFileSync(join(cwd, 'flag.txt'), 'ready');
  writeFileSync(join(factoryDirectory, run.id + '.json'), JSON.stringify(run));
  const result = await executeRun(run.id, { factoryDirectory });
  assert.equal(result.status, 'blocked');
  assert.equal(result.results[0].code, 1);
  assert.equal(result.review.evidence[0].passed, true);
  assert.equal(result.review.passed, false);
});

test('resuming a review rediscovers automatic checks and preserves saved check selections', async context => {
  const { cwd, factoryDirectory, env } = fixture(context);
  execFileSync('git', ['init', '--quiet'], { cwd });
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgSign=false',
    '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '--allow-empty', '-m', 'Test baseline'], { cwd });
  const manifest = join(cwd, 'package.json');
  const diff = ['git', '--no-optional-locks', 'diff', '--check', 'HEAD', '--', '.'];
  const lint = ['npm', 'run', 'lint'];
  const cases = [
    { name: 'automatic checks', expected: [diff, ['npm', 'run', 'test']], exit: 0 },
    { name: 'explicit checks', checks: [lint], expected: [lint], exit: 1 },
    { name: 'explicit empty checks', checks: [], expected: [], exit: 0 },
    { name: 'legacy saved checks', legacy: true, expected: [diff, lint], exit: 1 },
  ];
  writeFileSync(join(cwd, 'flag.txt'), 'ready');
  for (const { name, checks, legacy, expected, exit } of cases) {
    await context.test(name, async () => {
      writeFileSync(manifest, JSON.stringify({ scripts: { lint: 'node --version' } }));
      const run = await createRun({ objective: 'Write a ready flag', cwd, factoryDirectory, checks, maxAttempts: 1 });
      assert.deepEqual(run.checks, checks ?? [diff, lint]);
      // Save a review checkpoint with successful results from the previous manifest.
      run.status = 'interrupted';
      run.stage = 'review';
      run.plan = { steps: ['Write the flag'], criteria: ['Flag says ready'] };
      run.attempts = 1;
      run.results = run.checks.map(command => ({ command, code: 0, output: '' }));
      if (legacy) delete run.discoverChecks;
      writeFileSync(join(factoryDirectory, run.id + '.json'), JSON.stringify(run));
      writeFileSync(manifest, JSON.stringify({ scripts: { test: 'node --version' } }));

      const processResult = spawnSync(process.execPath, [
        cli, 'resume', run.id, '--data-dir', factoryDirectory, '--json',
      ], { env, encoding: 'utf8' });
      assert.ifError(processResult.error);
      const result = JSON.parse(processResult.stdout);
      assert.deepEqual(result.checks, expected);
      assert.deepEqual(result.results.map(({ command }) => command), expected);
      assert.equal(processResult.status, exit);
      assert.equal(result.status, exit === 0 ? 'completed' : 'blocked');
      assert.equal(result.review.evidence[0].passed, true);
      if (exit === 1) {
        assert.equal(result.attempts, result.maxAttempts);
        assert.match(result.results.at(-1).output, /Missing script: "lint"/);
        assert.notEqual(result.results.at(-1).code, 0);
      } else {
        assert.ok(result.results.every(({ code }) => code === 0));
      }
    });
  }
});

test('a new implementation attempt rediscovers automatic checks', context => {
  const { cwd, factoryDirectory, env } = fixture(context);
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({
    scripts: { lint: `node -e "require('fs').copyFileSync('package.next.json', 'package.json')"` },
  }));
  writeFileSync(join(cwd, 'package.next.json'), JSON.stringify({ scripts: { test: 'node --version' } }));

  const result = JSON.parse(execFileSync(process.execPath, [
    cli, 'run', 'Write a ready flag', '--cwd', cwd, '--data-dir', factoryDirectory, '--json',
  ], { env, encoding: 'utf8' }));
  assert.equal(result.status, 'completed');
  assert.equal(result.attempts, 2);
  assert.deepEqual(result.checks, [['npm', 'run', 'test']]);
  assert.deepEqual(result.history.map(attempt => attempt.results.map(({ command, code }) => ({ command, code }))), [
    [{ command: ['npm', 'run', 'lint'], code: 0 }],
    [{ command: ['npm', 'run', 'test'], code: 0 }],
  ]);
});

test('bundled skills are individually routable and include verification', async () => {
  const { chooseSkills, skillDirectory, skillInstructions } = await import('../dist/skills.js');
  const ids = skillDirectory.split('\n').flatMap(line => line.split(': ')[1].split(', '));
  assert.ok(new Set(ids).size >= 100);
  for (const id of ids) {
    const [skill] = chooseSkills('', [id]);
    assert.equal(skill.id, id);
    assert.ok(skill.terms.length && skill.procedure && skill.verify);
  }
  const result = chooseSkills('reduce errors from floating point cancellation');
  assert.equal(result[0].id, 'numerical-stability');
  assert.match(skillInstructions(result), /higher-precision reference/);
  assert.deepEqual(chooseSkills('', ['missing-skill']), []);
});

test('worker provider resolution recognizes both calling agents', async () => {
  const { callerProvider, clientProvider } = await import('../dist/provider.js');
  assert.equal(callerProvider({ CLAUDECODE: '1' }), 'claude');
  assert.equal(callerProvider({ CODEX_THREAD_ID: 'thread' }), 'codex');
  assert.equal(clientProvider('Claude Code'), 'claude');
  assert.equal(clientProvider('codex-mcp-client'), 'codex');
  assert.equal(clientProvider('generic-client'), undefined);
});
