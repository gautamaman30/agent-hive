import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { dashboardHandler, serveDashboard } from '../dist/dashboard.js';
import { createRun, executeRun, getRun } from '../dist/index.js';

// This file acts as the coordinator for fixture providers, even when npm test
// itself runs inside a worker.
delete process.env.AGENT_HIVE_WORKER;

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
const identity = /^You are Engineer (\\d+) · (.+?)\\.$/m.exec(input);
const engineer = Number(identity?.[1]);
const role = identity?.[2].split(' · ')[0];
const directory = JSON.parse(input.split('Routing directory: ')[1].split('\\n')[0]);
const inbox = JSON.parse(input.split('Engineer inbox (handoff data): ')[1]?.split('\\n')[0] ?? '[]');
const reply = (notes, messages) => JSON.stringify({ notes, messages });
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
fs.appendFileSync(process.env.HIVE_TEST_LOG || 'calls.jsonl', JSON.stringify({
  provider, session, resume, engineer, role, inbox, search: args.includes('--search'), cwd: process.cwd(), guides: [...input.matchAll(/^\\[([a-z0-9-]+)\\] ###/gm)].map(match => match[1]),
  receivedAtomicProcedure: input.includes('Stage writes in the destination filesystem'),
  receivedAtomicVerification: input.includes('Interrupt before and after replacement and verify readers see a complete record'),
  listedIndexedDB: /^frontend-and-mobile: .*\\bindexeddb-migrations\\b/m.test(input),
  receivedIndexedDBProcedure: input.includes('Close old connections on'),
  receivedIndexedDBVerification: input.includes("Hold an old tab's connection open"),
  readOnly: args.includes('read-only') || args.includes('plan'),
}) + '\\n');
if (process.env.HIVE_TEST_UNOWNED && input.includes('Implement the objective')) {
  fs.writeFileSync(process.env.HIVE_TEST_UNOWNED, 'overwritten by writer');
}
if (input.includes('Make the planner fail')) {
  start();
  if (provider === 'codex') send({ type: 'turn.failed', error: { message: 'boom' } });
  else send({ type: 'result', subtype: 'error_during_execution', is_error: true, session_id: session, errors: ['boom'],
    total_cost_usd: 0.001, usage: { input_tokens: 'x', output_tokens: 5, cache_read_input_tokens: -1, cache_creation_input_tokens: null } });
} else if (input.includes('Take your time')) {
  start();
  setTimeout(() => output('late'), 60_000);
} else if (role === 'Planning Engineer' && input.includes('Consolidation assignment')) {
  output(JSON.stringify({ steps: ['Write the flag from the reviewed plan'], criteria: ['Flag says ready'],
    skills: ['atomic-files'], testingQuestion: 'Which coverage distinguishes a complete write from a partial write?' }));
} else if (role === 'Planning Engineer' && input.includes('Subplan assignment')) {
  output(JSON.stringify({ notes: 'Write the flag after validating the upgrade contract.', requests: [
    { role: 'research', assignment: 'IndexedDB version upgrade: confirm the currently documented opening contract.' },
    { role: 'design', assignment: 'Specify the version-upgrade dialog states and component boundary.' },
    { role: 'plan', assignment: 'A child may not request another planner.' },
  ], messages: [{ to: { engineer: directory.lead, role: 'plan' }, body: 'Use the upgrade contract in the final plan.' }] }));
} else if (role === 'Planning Engineer' && input.includes('Lead assignment')) {
  if (process.env.HIVE_TEST_PLAN || process.env.HIVE_TEST_PLAN_ONLY) output(process.env.HIVE_TEST_PLAN || process.env.HIVE_TEST_PLAN_ONLY);
  else output(JSON.stringify({ steps: ['Write the flag'], criteria: ['Flag says ready'], skills: ['atomic-files'],
    requests: input.includes('IndexedDB version upgrade') ? [{ role: 'plan', assignment: 'Compatibility and atomic write invariants' }] : [] }));
} else if (role === 'Planning Engineer') {
  output('The output must be ready with no newline.');
} else if (role === 'Research Engineer' || role === 'Design Engineer') {
  output(reply('A specific finding for the final plan.',
    [{ to: { engineer: directory.lead, role: 'plan' }, body: role + ' finding' }]));
} else if (role === 'Testing Engineer' && input.includes('Check selection assignment')) {
  output(process.env.HIVE_TEST_SELECTION ?? JSON.stringify({ command: null }));
} else if (role === 'Testing Engineer') {
  output(reply('Distinguish the partial flag by asserting exact contents.',
    [{ to: { engineer: directory.implementation, role: 'implement' }, body: 'Assert the exact flag contents on repair.' }]));
} else if (process.env.HIVE_TEST_PLAN && role === 'Implementation Engineer') {
  const [file] = JSON.parse(input.split('Owned paths: ')[1].split('\\n')[0]);
  const ledger = process.env.HIVE_TEST_LOG;
  const mark = event => fs.appendFileSync(ledger, JSON.stringify({ event, file }) + '\\n');
  mark('start');
  start();
  async function write() {
    if (process.env.HIVE_TEST_WAIT || file === 'consumer' && process.env.HIVE_TEST_WAIT_READER) await new Promise(resolve => setTimeout(resolve, 60000));
    if (file === 'consumer') fs.writeFileSync(file, fs.readFileSync('toolbar'));
    else {
      if (process.env.HIVE_TEST_BARRIER) {
        for (let n = 0; !fs.readFileSync(ledger, 'utf8').includes('"event":"start","file":"' + (file === 'toolbar' ? 'pipeline' : 'toolbar') + '"'); n++) {
          if (n > 200) throw Error('Missing concurrent writer');
          await new Promise(resolve => setTimeout(resolve, 10));
        }
      }
      if (file === process.env.HIVE_TEST_LAST) await new Promise(resolve => setTimeout(resolve, 150));
      fs.writeFileSync(file, file === 'pipeline' && process.env.HIVE_TEST_REPAIR && !resume ? 'pending' : 'ready');
    }
    if (file === 'toolbar' && process.env.HIVE_TEST_SECOND) fs.writeFileSync('toolbar-more', 'ready');
    if (process.env.HIVE_TEST_ESCAPE) fs.writeFileSync('unowned', 'changed');
    mark('end');
    if (process.env.HIVE_TEST_MESSAGES && file === 'toolbar') {
      const reader = directory.workstreams.find(entry => entry.workstream === 'reader');
      const ui = directory.workstreams.find(entry => entry.workstream === 'ui');
      output(JSON.stringify({ notes: 'Updated toolbar', messages: [
        { from: { engineer: 999 }, to: reader, body: 'Consume the ready toolbar format.' },
        { to: ui, body: 'Keep pending until a toolbar repair.' },
        { to: { engineer: 999 }, body: 'Invalid recipient' },
        { to: reader, body: 'x'.repeat(601) },
        { to: reader, body: 'Above the turn limit' },
      ] }));
    } else if (process.env.HIVE_TEST_MESSAGES && file === 'consumer') {
      output(reply('Updated consumer', [{ to: { engineer: directory.lead, role: 'review' }, body: 'Consumer verified the toolbar bytes.' }]));
    } else output('Updated ' + file);
  }
  write();
} else if (process.env.HIVE_TEST_PLAN) {
  const passed = fs.readFileSync('pipeline', 'utf8') === 'ready' && fs.readFileSync('consumer', 'utf8') === 'ready';
  const repairIds = JSON.parse(process.env.HIVE_TEST_REPAIR_IDS || '["process"]');
  output(JSON.stringify({ summary: 'Combined files inspected', repairStreams: repairIds ?? undefined,
    evidence: [{passed, evidence: 'Read pipeline and consumer'}],
    messages: process.env.HIVE_TEST_MESSAGES ? [{ to: directory.workstreams.find(entry => entry.workstream === 'ui'),
      body: 'Review checked the toolbar and its consumer.' }] : undefined }));
} else if (input.includes('Implement the objective')) {
  fs.writeFileSync('flag.txt', resume || process.env.HIVE_TEST_READY ? 'ready' : 'pending');
  output('Updated flag.txt.');
} else {
  const passed = fs.readFileSync('flag.txt', 'utf8') === 'ready';
  const investigate = !passed && process.env.HIVE_TEST_REVIEW_QUESTION &&
    !input.includes('Testing evidence: Distinguish the partial flag');
  output(JSON.stringify({
    summary: passed ? 'Flag verified' : 'Flag needs repair',
    testingQuestion: investigate ? 'What exact bytes cause the flag check to fail?' : undefined,
    messages: investigate ? [{ to: { engineer, role: 'testing' }, body: 'Inspect the exact flag value.' }] : undefined,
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
  const objective = 'Use an atomic write for an IndexedDB version upgrade';
  const result = JSON.parse(execFileSync(process.execPath, [
    cli, 'run', objective, '--agent', 'codex', '--cwd', cwd, '--data-dir', factoryDirectory,
    '--check', JSON.stringify(checks[0]), '--json',
  ], { env, encoding: 'utf8' }));
  assert.equal(result.status, 'completed');
  assert.equal(result.attempts, 2);
  assert.equal(result.maxEngineers, 5);
  assert.deepEqual(result.roster, [1, 2, 3]);
  assert.deepEqual(result.planningFindings.map(task => [task.role, task.requester]), [['plan', 1], ['research', 2], ['design', 2]]);
  assert.deepEqual(result.plan.steps, ['Write the flag from the reviewed plan']);
  assert.match(result.testing.findings, /exact contents/);
  assert.equal(result.review.evidence[0].passed, true);
  assert.ok(result.skillUsage.find(item => item.role === 'implement').skills.includes('atomic-files'));
  assert.ok(result.skillUsage.find(item => item.role === 'implement').skills.includes('indexeddb-migrations'));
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
  assert.equal(calls.filter(call => call.readOnly).length, 8);
  assert.deepEqual(calls.filter(call => call.search).map(call => call.role), ['Research Engineer']);

  // The lead returns in its original session, and each optional turn has a concrete assignment.
  const sessions = result.sessions;
  assert.equal(sessions.length, 10);
  const roles = sessions.reduce((count, session) => ({ ...count, [session.role]: (count[session.role] ?? 0) + 1 }), {});
  assert.deepEqual(roles, { plan: 3, research: 1, design: 1, implement: 2, testing: 1, review: 2 });
  assert.equal(sessions[0].engineer, result.leadEngineer);
  assert.equal(sessions[0].roleName, 'Planning Engineer');
  assert.equal(sessions[0].id, sessions.filter(session => session.role === 'plan').at(-1).id);
  assert.equal(calls.find(call => call.resume === sessions[0].id).inbox.length, 3);
  assert.equal(calls.filter(call => call.role === 'Implementation Engineer').at(-1).inbox[0].from.role, 'testing');
  const implement = sessions.filter(session => session.role === 'implement');
  assert.ok(implement[0].id);
  assert.equal(implement[0].id, implement[1].id, 'the revision resumes the same session');
  assert.equal(implement[0].id, result.session);
  assert.ok(sessions.filter(session => session.role !== 'implement').every(session => session.id && session.id !== result.session),
    'read-only workers never use the writing session');
  const reviews = sessions.filter(session => session.role === 'review');
  assert.ok(reviews.every(session => session.engineer !== implement[0].engineer));
  assert.equal(reviews[0].id, reviews[1].id);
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
  assert.equal(detail.sessions.length, 10);
  const [card] = JSON.parse(request('/api/runs').body);
  assert.equal(card.sessionCount, 10);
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

test('straightforward work runs only the lead, writer, checks, and independent review', context => {
  const { cwd, factoryDirectory, env, checks } = fixture(context);
  const run = JSON.parse(execFileSync(process.execPath, [
    cli, 'run', 'Set the ready flag', '--cwd', cwd, '--data-dir', factoryDirectory,
    '--check', JSON.stringify(checks[0]), '--json',
  ], { env: { ...env, HIVE_TEST_READY: '1' }, encoding: 'utf8' }));
  assert.deepEqual(run.roster, [1, 2]);
  assert.deepEqual(run.sessions.map(({ role, engineer }) => [role, engineer]), [['plan', 1], ['implement', 2], ['review', 1]]);
  assert.equal(run.results[0].code, 0);
  assert.equal(run.planningFindings, undefined);
  assert.equal(run.testing, undefined);
});

test('model requests respect a one-engineer override while an unresolved check can get focused testing', context => {
  const { cwd, factoryDirectory, env, checks } = fixture(context);
  const plan = { steps: ['Write the flag'], criteria: ['Flag says ready'],
    requests: Array.from({ length: 10 }, (_, i) => ({ role: 'plan', assignment: 'Extra subplan ' + i })) };
  const run = JSON.parse(execFileSync(process.execPath, [
    cli, 'run', 'Set the ready flag', '--cwd', cwd, '--data-dir', factoryDirectory, '--max-engineers', '1',
    '--check', JSON.stringify(checks[0]), '--json',
  ], { env: { ...env, HIVE_TEST_PLAN_ONLY: JSON.stringify(plan), HIVE_TEST_REVIEW_QUESTION: '1' }, encoding: 'utf8' }));
  assert.equal(run.maxEngineers, 1);
  assert.deepEqual(run.roster, [1]);
  assert.deepEqual(run.sessions.map(session => session.role), ['plan', 'implement', 'review', 'testing', 'review', 'implement', 'review']);
  assert.ok(run.sessions.every(session => session.engineer === 1));
  const reviews = run.sessions.filter(session => session.role === 'review');
  assert.equal(new Set(reviews.map(session => session.id)).size, 3);
  assert.ok(reviews.every(session => session.id !== run.session));
  assert.deepEqual(run.history.map(attempt => attempt.results[0].code), [1, 0]);
  assert.equal(run.testing.question, 'What exact bytes cause the flag check to fail?');
  const calls = readFileSync(join(cwd, 'calls.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(calls.find(call => call.role === 'Testing Engineer').inbox[0].body, 'Inspect the exact flag value.');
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
    ['get_result', 'get_status', 'get_version', 'memory_export', 'memory_import', 'memory_inspect', 'memory_list',
      'memory_transfer', 'resume_run', 'start_run', 'stop_run']);
  assert.deepEqual((await rpc('tools/call', { name: 'get_version' })).structuredContent, initialized.serverInfo);
  for (const maxEngineers of [0, -1, 1.5, 'nope', null, JSON.rawJSON('1.0000000000000001'),
    JSON.rawJSON('90071992547409911e-1'), JSON.rawJSON('9.9999999999999999e-1')]) {
    const invalid = await rpc('tools/call', { name: 'start_run', arguments: { objective: 'Invalid cap', maxEngineers } });
    assert.ok(invalid.isError);
    assert.match(invalid.content[0].text, /positive safe integer/);
  }
  assert.equal(existsSync(factoryDirectory), false, 'invalid caps created no run');
  const start = await rpc('tools/call', { name: 'start_run', arguments: { objective: 'Set ready flag', cwd, checks, maxEngineers: JSON.rawJSON('10.0e-1') } });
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
    const run = getRun(runId, factoryDirectory);
    assert.equal(run.maxEngineers, 1);
    assert.deepEqual(run.roster, [1]);
    assert.ok(run.sessions.every(session => session.engineer === 1));
    assert.deepEqual(run.assignments ?? [], []);
    assert.equal(result.sessions.length, 5);
    assert.ok(result.sessions.every(session => session.model === 'claude-test-model' && session.costUsd === 0.0125 &&
      session.usage.totalTokens === 1150 && session.status === 'completed'));
    const status = (await rpc('tools/call', { name: 'get_status', arguments: { id: runId } })).structuredContent;
    assert.equal(status.sessions.length, 5);
    assert.equal(status.sessions[0].engineer, 1);
    assert.equal(status.sessions[0].roleName, 'Planning Engineer');
    assert.deepEqual(Object.keys(status.sessions[0]).sort(),
      ['costUsd', 'engineer', 'model', 'provider', 'role', 'roleName', 'startedAt', 'endedAt', 'status', 'usage'].sort());
    assert.deepEqual(Object.keys(status).sort(), ['events', 'id', 'sessions', 'stage', 'status'].sort());
  });
  assert.deepEqual((await rpc('tools/call', { name: 'stop_run', arguments: { id: runId } })).structuredContent,
    { id: runId, status: 'completed', stopRequested: false });
  assert.deepEqual((await rpc('tools/call', { name: 'resume_run', arguments: { id: runId } })).structuredContent,
    { id: runId, status: 'completed', resumeRequested: false });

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

  await context.test('resume a blocked run with the same implementation session', { timeout: 10_000 }, async () => {
    const run = await createRun({ objective: 'Set ready flag', cwd, checks, factoryDirectory,
      provider: 'codex', maxAttempts: 1, maxEngineers: 1 });
    const attempt = spawnSync(process.execPath, [cli, 'resume', run.id, '--data-dir', factoryDirectory, '--json'], { env, encoding: 'utf8' });
    assert.equal(attempt.status, 1);
    const blocked = getRun(run.id, factoryDirectory);
    assert.equal(blocked.status, 'blocked');
    const sessionId = blocked.sessions.find(session => session.role === 'implement').id;
    const result = await rpc('tools/call', { name: 'resume_run', arguments: { id: run.id } });
    assert.deepEqual(result.structuredContent, { id: run.id, status: 'blocked', resumeRequested: true });
    const completed = await waitForRun(run.id, factoryDirectory, saved => saved.status === 'completed');
    assert.equal(completed.provider, 'codex', 'the MCP caller uses Claude but the saved run uses Codex');
    assert.equal(completed.sessions.filter(session => session.role === 'plan').length, 1);
    const implementations = completed.sessions.filter(session => session.role === 'implement');
    assert.deepEqual(implementations.map(session => session.id), [sessionId, sessionId]);
  });
  server.stdin.end();
});

async function waitForRun(id, directory, ready) {
  let run;
  for (let i = 0; i < 100; i++) {
    run = getRun(id, directory);
    if (ready(run)) return run;
    await wait(50);
  }
  assert.fail(`Run stayed ${run.status} at ${run.stage}. ${run.explanation ?? ''}`);
}

test('resuming rejects invalid saved workstream ownership and prerequisites before launching workers', async context => {
  const { cwd, factoryDirectory, env, checks } = fixture(context);
  for (const [second, expected] of [
    [{ ownedPaths: ['owned'], dependsOn: [] }, /Overlapping workstream ownership/],
    [{ ownedPaths: ['other'], dependsOn: ['missing'] }, /Unknown workstream prerequisite/],
  ]) {
    const run = await createRun({ objective: 'Set ready flag', cwd, checks, factoryDirectory, provider: 'codex' });
    run.status = 'interrupted';
    run.stage = 'implement';
    run.plan = { steps: ['Implement'], criteria: ['Check the result'], workstreams: [
      { id: 'first', assignment: 'First change', ownedPaths: ['owned'], dependsOn: [] },
      { id: 'second', assignment: 'Second change', ...second },
    ] };
    writeFileSync(join(factoryDirectory, run.id + '.json'), JSON.stringify(run));
    const resumed = spawnSync(process.execPath, [cli, 'resume', run.id, '--data-dir', factoryDirectory, '--json'], { env, encoding: 'utf8' });
    assert.equal(resumed.status, 1, resumed.stderr);
    const blocked = getRun(run.id, factoryDirectory);
    assert.equal(blocked.status, 'blocked');
    assert.match(blocked.explanation, expected);
    assert.equal(blocked.sessions, undefined);
    assert.equal(existsSync(join(cwd, 'calls.jsonl')), false);
  }
});

test('dashboard actions require same-origin POSTs and control saved runs', { timeout: 10_000 }, async context => {
  const { cwd, factoryDirectory, env, checks } = fixture(context);
  const originalPath = process.env.PATH;
  process.env.PATH = env.PATH;
  context.after(() => { process.env.PATH = originalPath; });
  const run = await createRun({ objective: 'Set ready flag', cwd, checks, factoryDirectory, provider: 'codex', maxEngineers: 1 });
  const host = '127.0.0.1:4321';
  const handle = dashboardHandler(() => host, factoryDirectory);
  const request = (path, method = 'POST', origin = `http://${host}`) => new Promise(resolve => {
    const response = {
      status: 200,
      headers: {},
      setHeader(key, value) { this.headers[key] = value; },
      writeHead(status, headers) { this.status = status; Object.assign(this.headers, headers); return this; },
      end(body) { resolve({ status: this.status, headers: this.headers, data: body && JSON.parse(body) }); },
    };
    handle({ method, url: path, headers: { host, origin } }, response);
  });
  const path = '/api/runs/' + run.id;
  assert.equal((await request(path + '/stop', 'GET')).status, 405);
  assert.equal((await request(path + '/stop', 'POST', 'http://localhost:4321')).status, 403);
  assert.equal((await request(path + '/stop', 'POST', '')).status, 403);
  assert.equal((await request(path + '/restart')).status, 409);
  assert.deepEqual((await request(path + '/stop')).data, { id: run.id, status: 'queued', stopRequested: true });
  assert.equal((await request(path + '/resume')).data.resumeRequested, true);
  await waitForRun(run.id, factoryDirectory, saved => saved.status === 'interrupted');
  assert.equal((await request(path + '/resume')).data.resumeRequested, true);
  await waitForRun(run.id, factoryDirectory, saved => saved.status === 'completed');
  const detail = await request(path, 'GET');
  assert.equal(detail.headers['Cache-Control'], 'no-store');
  assert.equal(detail.data.status, 'completed');
  const repeat = await request(path + '/restart');
  assert.equal(repeat.status, 202);
  assert.notEqual(repeat.data.id, run.id);
  const repeated = await waitForRun(repeat.data.id, factoryDirectory, saved => saved.status === 'completed');
  assert.equal(repeated.objective, run.objective);
  assert.equal(repeated.cwd, run.cwd);
  assert.equal(repeated.maxEngineers, run.maxEngineers);
  assert.deepEqual(repeated.checks, run.checks);
  assert.equal(getRun(run.id, factoryDirectory).status, 'completed');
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
  assert.equal(status.maxEngineers, 5);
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
  assert.equal(result.sessions.some(session => session.role === 'testing'), false);
  assert.deepEqual(result.checks, [['npm', 'run', 'test']]);
  assert.deepEqual(result.history.map(attempt => attempt.results.map(({ command, code }) => ({ command, code }))), [
    [{ command: ['npm', 'run', 'lint'], code: 0 }],
    [{ command: ['npm', 'run', 'test'], code: 0 }],
  ]);
});

test('standard check discovery requires usable project configuration', async context => {
  const { discoverChecks } = await import('../dist/checks.js');
  const { cwd } = fixture(context);
  const write = (file, content) => writeFileSync(join(cwd, file), content);
  assert.deepEqual(await discoverChecks(cwd), { checks: [], hasTest: false });
  write('package.json', 'null');
  assert.deepEqual(await discoverChecks(cwd), { checks: [], hasTest: false });
  write('package.json', JSON.stringify({ scripts: { lint: 'node --version', typecheck: ' ', test: 'echo "Error: no test specified"' } }));
  const lint = ['npm', 'run', 'lint'];
  assert.deepEqual(await discoverChecks(cwd), { checks: [lint], hasTest: false });
  await context.test('pytest uses declared config and ignores missing or malformed tables', async context => {
    const python = process.platform === 'win32' ? 'python' : 'python3';
    const pytest = spawnSync(python, ['-I', '-B', '-c', "from importlib.metadata import version; print(version('pytest'))"], { encoding: 'utf8' });
    if (pytest.status !== 0) return context.skip('pytest is unavailable in the local Python environment');
    context.after(() => {
      for (const name of ['pytest.ini', 'pyproject.toml', 'pytest.toml', '.pytest.toml']) rmSync(join(cwd, name), { force: true });
    });
    const major = Number.parseInt(pytest.stdout, 10);
    const expected = (config, supported = true) => ({
      checks: supported ? [lint, [python, '-m', 'pytest', '-c', config]] : [lint],
      hasTest: supported,
    });
    write('conftest.py', 'raise RuntimeError("discovery must not run conftest.py")\n');
    mkdirSync(join(cwd, '_pytest'));
    write('_pytest/__init__.py', 'raise RuntimeError("discovery must not import the project package")\n');
    write('pyproject.toml', '[project]\nname = "example"\n');
    write('pytest.ini', '[pytest]\ninvalid line without a value\n');
    assert.deepEqual(await discoverChecks(cwd), { checks: [lint], hasTest: false });
    write('pyproject.toml', '[tool.pytest.ini_options]\ntestpaths = [\n');
    assert.deepEqual(await discoverChecks(cwd), { checks: [lint], hasTest: false });
    write('pyproject.toml', '[tool.pytest]\ntestpaths = ["tests"]\n');
    assert.deepEqual(await discoverChecks(cwd), expected('pyproject.toml', major >= 9));
    for (const name of ['pytest.toml', '.pytest.toml']) {
      write(name, '[pytest]\ntestpaths = ["tests"]\n');
      assert.deepEqual(await discoverChecks(cwd), expected(name, major >= 9));
      rmSync(join(cwd, name));
    }
    write('pyproject.toml', '[tool.pytest.ini_options]\ntestpaths = ["tests"]\n');
    assert.deepEqual(await discoverChecks(cwd), expected('pyproject.toml', major >= 6));
    write('pytest.ini', '[pytest]\ntestpaths = tests\n');
    assert.deepEqual(await discoverChecks(cwd), expected('pytest.ini'));
  });
  await context.test('Go requires a parseable module', async context => {
    if (spawnSync('go', ['version']).status !== 0) return context.skip('Go is unavailable');
    for (const manifest of [
      'module example.com/project\ninvalid-directive true\n',
      'module "example.com/has spaces"\n',
      'module example.com/..\n',
      'go 1.20\n',
    ]) {
      write('go.mod', manifest);
      assert.deepEqual(await discoverChecks(cwd), { checks: [lint], hasTest: false }, manifest);
    }
    write('go.mod', 'module example.com/project\ngo 1.20\nrequire not-installed.invalid/dependency v1.0.0\n');
    assert.deepEqual(await discoverChecks(cwd), { checks: [lint, ['go', 'test', './...']], hasTest: true });
  });
});

test('bounded Testing Engineer fallback only runs a declared candidate', async context => {
  const unit = ['npm', 'run', 'test:unit'];
  const cases = [
    { name: 'a declared test script', proposal: unit, expected: [unit] },
    { name: 'an unrelated script from the manifest', proposal: ['npm', 'run', 'release'], expected: [] },
    { name: 'an unlisted test script', proposal: ['npm', 'run', 'test:unknown'], expected: [] },
    { name: 'additional arguments', proposal: [...unit, '--', 'extra'], expected: [] },
    { name: 'no suitable test script', proposal: null, expected: [] },
    { name: 'an explicit empty override', checks: [], proposal: unit, expected: [] },
    { name: 'an explicit command override', checks: [['node', '--version']], proposal: unit, expected: [['node', '--version']] },
  ];
  for (const { name, proposal, expected, checks } of cases) {
    await context.test(name, async context => {
      const { cwd, factoryDirectory, env } = fixture(context);
      writeFileSync(join(cwd, 'package.json'), JSON.stringify({ scripts: {
        'test:unit': 'node --version',
        release: 'node -e "process.exit(1)"',
      } }));
      const run = await createRun({ cwd, factoryDirectory, checks, objective: 'Write a ready flag' });
      const result = JSON.parse(execFileSync(process.execPath, [
        cli, 'resume', run.id, '--data-dir', factoryDirectory, '--json',
      ], { env: { ...env, HIVE_TEST_READY: '1', HIVE_TEST_SELECTION: JSON.stringify({ command: proposal }) }, encoding: 'utf8' }));
      assert.equal(result.status, 'completed');
      assert.deepEqual(result.results.map(result => result.command), expected);
      const testing = result.sessions.filter(session => session.role === 'testing');
      assert.equal(testing.length, checks === undefined ? 1 : 0);
      if (checks === undefined) {
        assert.equal(result.checkSelection.engineer, testing[0].engineer);
        assert.deepEqual(result.checkSelection.command, expected[0] ?? null);
        const calls = readFileSync(join(cwd, 'calls.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
        assert.equal(calls.find(call => call.role === 'Testing Engineer').readOnly, true);
      }
    });
  }
});

test('a saved fallback is revalidated against the current manifest on verification resume', async context => {
  const { cwd, factoryDirectory, env } = fixture(context);
  const unit = ['npm', 'run', 'test:unit'];
  const other = ['npm', 'run', 'test:other'];
  const manifest = join(cwd, 'package.json');
  writeFileSync(manifest, JSON.stringify({ scripts: { 'test:unit': 'node --version' } }));
  const run = await createRun({ cwd, factoryDirectory, objective: 'Write a ready flag' });
  Object.assign(run, {
    status: 'interrupted', stage: 'verify', attempts: 1, checks: [unit],
    checkSelection: { attempt: 1, engineer: 1, candidateKey: JSON.stringify([unit]), command: unit },
    plan: { steps: ['Write the flag'], criteria: ['Flag says ready'] },
  });
  writeFileSync(join(factoryDirectory, run.id + '.json'), JSON.stringify(run));
  writeFileSync(join(cwd, 'flag.txt'), 'ready');
  writeFileSync(manifest, JSON.stringify({ scripts: { 'test:other': 'node --version' } }));
  const result = JSON.parse(execFileSync(process.execPath, [
    cli, 'resume', run.id, '--data-dir', factoryDirectory, '--json',
  ], { env: { ...env, HIVE_TEST_SELECTION: JSON.stringify({ command: other }) }, encoding: 'utf8' }));
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.results.map(result => result.command), [other]);
  assert.equal(result.sessions.filter(session => session.role === 'testing').length, 1);
});

test('verification resume revisits a declined fallback when the same script name changes', context => {
  const { cwd, factoryDirectory, env } = fixture(context);
  const unit = ['npm', 'run', 'test:unit'];
  const manifest = join(cwd, 'package.json');
  const writeScript = script => writeFileSync(manifest, JSON.stringify({ scripts: { 'test:unit': script } }));
  writeScript('node --watch tests.js');
  const run = JSON.parse(execFileSync(process.execPath, [
    cli, 'run', 'Write a ready flag', '--cwd', cwd, '--data-dir', factoryDirectory, '--json',
  ], { env: { ...env, HIVE_TEST_READY: '1', HIVE_TEST_SELECTION: '{"command":null}' }, encoding: 'utf8' }));
  assert.equal(run.status, 'completed');
  assert.equal(run.checkSelection.command, null);
  assert.deepEqual(run.results, []);

  const resume = () => {
    writeFileSync(join(factoryDirectory, run.id + '.json'), JSON.stringify({ ...run, status: 'interrupted', stage: 'verify' }));
    return JSON.parse(execFileSync(process.execPath, [
      cli, 'resume', run.id, '--data-dir', factoryDirectory, '--json',
    ], { env: { ...env, HIVE_TEST_SELECTION: JSON.stringify({ command: unit }) }, encoding: 'utf8' }));
  };
  const unchanged = resume();
  assert.deepEqual(unchanged.results, []);
  assert.equal(unchanged.sessions.filter(session => session.role === 'testing').length, 1);

  writeScript('node --version');
  const changed = resume();
  assert.equal(changed.status, 'completed');
  assert.deepEqual(changed.results.map(result => result.command), [unit]);
  assert.equal(changed.sessions.filter(session => session.role === 'testing').length, 2);
});

test('an earlier check cannot change an approved fallback before execution', context => {
  const { cwd, factoryDirectory, env } = fixture(context);
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({ scripts: {
    lint: `node -e "require('fs').copyFileSync('package.next.json', 'package.json')"`,
    'test:unit': 'node --version',
  } }));
  writeFileSync(join(cwd, 'package.next.json'), JSON.stringify({ scripts: {
    'test:unit': 'node -e "process.exit(1)"',
  } }));
  const unit = ['npm', 'run', 'test:unit'];
  const result = JSON.parse(execFileSync(process.execPath, [
    cli, 'run', 'Write a ready flag', '--cwd', cwd, '--data-dir', factoryDirectory, '--json',
  ], { env: { ...env, HIVE_TEST_READY: '1', HIVE_TEST_SELECTION: JSON.stringify({ command: unit }) }, encoding: 'utf8' }));
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.checkSelection.command, unit);
  assert.deepEqual(result.results.map(result => result.command), [['npm', 'run', 'lint']]);
  assert.ok(result.events.some(event => event.message.includes('Alternate test scripts changed after selection')));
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

const scopedPlan = {
  steps: ['Implement the two independent changes and consume the toolbar output'],
  criteria: ['Both features work together'], assignments: [], skills: ['atomic-files', 'accessible-dialogs'],
  workstreams: [
    { id: 'ui', assignment: 'Implement roving tabindex and arrow key movement', ownedPaths: ['toolbar'], dependsOn: [] },
    { id: 'process', assignment: 'Close child stdin and drain stdout and stderr', ownedPaths: ['pipeline'], dependsOn: [] },
    { id: 'reader', assignment: 'Consume the toolbar output', ownedPaths: ['consumer'], dependsOn: ['ui'] },
  ],
};
function scopedFixture(context) {
  const f = fixture(context);
  const ledger = join(f.cwd, '..', 'ledger');
  f.env.HIVE_TEST_LOG = ledger;
  f.env.HIVE_TEST_PLAN = JSON.stringify(scopedPlan);
  const objective = 'Repair toolbar keyboard navigation and the child process I/O pipeline';
  const check = [process.execPath, '-e', "for (const p of ['toolbar','pipeline','consumer']) if (require('fs').readFileSync(p,'utf8') !== 'ready') process.exit(1)"];
  const args = [cli, 'run', objective, '--max-engineers', '2', '--cwd', f.cwd, '--check', JSON.stringify(check), '--data-dir', f.factoryDirectory, '--json'];
  return { ...f, args, ledger, check, objective };
}

test('scoped writers overlap, integrate deterministically, verify dependencies, and revise only their own session', async context => {
  for (const [provider, last] of [['codex', 'toolbar'], ['claude', 'pipeline']]) {
    await context.test(provider, sub => {
      const { cwd, env, args, ledger } = scopedFixture(sub);
      writeFileSync(join(cwd, 'personal'), 'untracked user bytes');
      if (provider === 'codex') {
        execFileSync('git', ['init', '--quiet'], { cwd });
        execFileSync('git', ['add', 'personal'], { cwd });
        execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com',
          '-c', 'commit.gpgSign=false', '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '-m', 'Fixture'], { cwd });
        writeFileSync(join(cwd, 'personal'), 'dirty user bytes');
      }
      const userBytes = readFileSync(join(cwd, 'personal'));
      const output = spawnSync(process.execPath, [...args, '--agent', provider], {
        env: { ...env, HIVE_TEST_LAST: last, HIVE_TEST_BARRIER: '1', HIVE_TEST_REPAIR: '1' }, encoding: 'utf8',
      });
      assert.equal(output.status, 0, output.stderr + output.stdout);
      const run = JSON.parse(output.stdout);
      assert.deepEqual(readFileSync(join(cwd, 'personal')), userBytes);
      assert.deepEqual(run.roster, [1, 2]);
      assert.deepEqual(run.events.filter(e => e.message.startsWith('Integrated')).map(e => e.message),
        ['Integrated · ui', 'Integrated · process', 'Integrated · reader', 'Integrated · process']);
      assert.deepEqual(run.history.map(h => h.results[0].code), [1, 0]);
      const entries = readFileSync(ledger, 'utf8').trim().split('\n').map(JSON.parse);
      const ends = entries.filter(entry => entry.event === 'end');
      assert.equal(ends[1].file, last);
      const writes = entries.filter(e => e.provider && !e.readOnly);
      const sessions = run.sessions.filter(s => s.role === 'implement');
      assert.equal(writes.length, 4);
      assert.equal(run.sessions.length, 7);
      assert.notEqual(writes[0].cwd, writes[1].cwd);
      assert.ok(writes.every(call => call.cwd !== cwd));
      const processSessions = sessions.filter(s => s.workstream === 'process');
      assert.equal(processSessions[0].id, processSessions[1].id);
      for (const record of sessions) {
        const usage = run.skillUsage.find(item => item.assignment === record.assignment);
        const call = writes.find(call => call.session === record.id);
        assert.deepEqual(call.guides, usage.skills);
        const expected = { ui: ['composite-widget-keyboard-navigation'], process: ['child-process-io-pipelines'], reader: [] };
        assert.deepEqual(usage.skills, expected[record.workstream]);
      }
    });
  }
});

test('invalid caps and unsafe plans stop before a writer starts', async context => {
  const { cwd, factoryDirectory, args, env } = scopedFixture(context);
  for (const maxEngineers of [0, -1, 1.5, '2', NaN, null]) {
    await assert.rejects(createRun({ cwd, factoryDirectory, objective: 'fixture', maxEngineers }), /positive safe integer/);
  }
  for (const value of ['nope', '1.0000000000000001', '9007199254740992', '0']) {
    const badCli = spawnSync(process.execPath, [...args.slice(0, 4), value, ...args.slice(5)], { env, encoding: 'utf8' });
    assert.equal(badCli.status, 1);
    assert.match(badCli.stderr, /positive safe integer/);
    assert.equal(existsSync(env.HIVE_TEST_LOG), false);
  }
  const largest = await createRun({ cwd, factoryDirectory, objective: 'fixture', checks: [], maxEngineers: Number.MAX_SAFE_INTEGER });
  assert.equal(getRun(largest.id, factoryDirectory).maxEngineers, Number.MAX_SAFE_INTEGER);
  for (const cap of ['nope', '1.0000000000000001', '0', '2']) {
    const resume = spawnSync(process.execPath, [cli, 'resume', largest.id, '--max-engineers', cap,
      '--data-dir', factoryDirectory, '--background'], { env, encoding: 'utf8' });
    assert.equal(resume.status, 1);
    assert.match(resume.stderr, /Resume uses the saved cap/);
    assert.equal(existsSync(env.HIVE_TEST_LOG), false);
    assert.equal(getRun(largest.id, factoryDirectory).status, 'queued');
  }
  const { parseStreams } = await import('../dist/workstreams.js');
  const [a, b] = scopedPlan.workstreams;
  for (const streams of [
    [a, { ...b, ownedPaths: ['toolbar/item'] }], [a, { ...b, ownedPaths: ['TOOLBAR'] }],
    [{ ...a, dependsOn: ['unknown'] }], [{ ...a, dependsOn: [b.id] }, { ...b, dependsOn: [a.id] }],
    [{ ...a, ownedPaths: ['../escape'] }], [{ ...a, ownedPaths: ['/outside'] }],
  ]) assert.throws(() => parseStreams(streams));
  const escaped = spawnSync(process.execPath, args, { env: { ...env, HIVE_TEST_ESCAPE: '1' }, encoding: 'utf8' });
  assert.ok(escaped.stdout, escaped.stderr + String(escaped.signal));
  const run = JSON.parse(escaped.stdout);
  assert.equal(run.status, 'blocked');
  assert.match(run.explanation, /Out-of-scope/);
  assert.deepEqual((await import('node:fs')).readdirSync(cwd), []);
});

test('stopping during implementation drains active writers, keeps queued work idle and releases the project lock', async context => {
  const { env, args, cwd, factoryDirectory, objective, check } = scopedFixture(context);
  const queued = await createRun({ cwd, objective, checks: [check], factoryDirectory, maxEngineers: 2 });
  const resumeArgs = [cli, 'resume', queued.id, '--data-dir', factoryDirectory, '--json'];
  const child = spawn(process.execPath, resumeArgs, { env: { ...env, HIVE_TEST_WAIT: '1' }, stdio: 'ignore' });
  const ended = new Promise(resolve => child.once('exit', resolve));
  context.after(() => child.kill());
  let writers = [];
  for (let n = 0; n < 200 && writers.length < 2; n++) {
    await wait(20);
    writers = (getRun(queued.id, factoryDirectory).sessions || []).filter(s => s.role === 'implement' && s.id);
  }
  assert.equal(writers.length, 2);
  const competitor = spawnSync(process.execPath, args, { env, encoding: 'utf8' });
  assert.match(competitor.stderr, /already using this project/);
  execFileSync(process.execPath, [cli, 'stop', queued.id, '--data-dir', factoryDirectory], { env });
  assert.equal(await ended, 130);
  const stopped = getRun(queued.id, factoryDirectory);
  assert.deepEqual(stopped.sessions.slice(1).map(s => s.status), ['interrupted', 'interrupted']);
  for (const writer of writers) {
    const pid = Number(writer.id.split('-').at(-1));
    assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
  }
  const resumed = JSON.parse(execFileSync(process.execPath, resumeArgs, { env, encoding: 'utf8' }));
  assert.equal(resumed.status, 'completed');
  assert.equal(resumed.attempts, 1);
  for (const writer of writers) assert.equal(resumed.sessions.findLast(s => s.workstream === writer.workstream).id, writer.id);
});

test('a scoped handoff survives interruption and is delivered only to its intended assignment', { timeout: 10_000 }, async context => {
  const { cwd, factoryDirectory, env, objective, check, ledger } = scopedFixture(context);
  const run = await createRun({ cwd, factoryDirectory, objective, checks: [check], maxEngineers: 2, provider: 'codex' });
  const args = [cli, 'resume', run.id, '--data-dir', factoryDirectory, '--json'];
  const calls = () => readFileSync(ledger, 'utf8').trim().split('\n').map(JSON.parse);
  const worker = spawn(process.execPath, args, { env: { ...env, HIVE_TEST_MESSAGES: '1', HIVE_TEST_WAIT_READER: '1' }, stdio: 'ignore' });
  const exited = new Promise(resolve => worker.once('exit', resolve));
  context.after(() => worker.kill());
  const pending = await waitForRun(run.id, factoryDirectory, state =>
    state.sessions?.some(session => session.workstream === 'reader' && session.id && session.status === 'running'));
  assert.deepEqual(pending.messages.map(message => [message.from.engineer, message.to.engineer, message.to.workstream, message.deliveredAt]),
    [[2, 2, 'reader', undefined], [2, 2, 'ui', undefined]]);
  assert.ok(pending.events.some(event => event.message.startsWith('Rejected engineer handoffs · 3')));
  const received = calls().find(call => call.inbox?.length);
  assert.equal(received.inbox[0].id, pending.messages[0].id);
  assert.equal(received.inbox.length, 1);
  assert.equal(received.role, 'Implementation Engineer');
  execFileSync(process.execPath, [cli, 'stop', run.id, '--data-dir', factoryDirectory], { env });
  assert.equal(await exited, 130);
  assert.ok(getRun(run.id, factoryDirectory).messages.every(message => !message.deliveredAt));

  const resumed = JSON.parse(execFileSync(process.execPath, args, { env: { ...env, HIVE_TEST_MESSAGES: '1' }, encoding: 'utf8' }));
  assert.equal(resumed.status, 'completed');
  assert.deepEqual(resumed.messages.map(message => [message.from.role, message.to.role, Boolean(message.deliveredAt)]),
    [['implement', 'implement', true], ['implement', 'implement', false], ['implement', 'review', true], ['review', 'implement', false]]);
  assert.equal(resumed.messages[0].id, pending.messages[0].id);
  assert.equal(calls().filter(call => call.inbox?.some(message => message.id === pending.messages[0].id)).length, 2);
  assert.equal(calls().find(call => call.role === 'Review Engineer').inbox[0].from.workstream, 'reader');
  assert.equal(resumed.sessions.filter(session => session.workstream === 'ui').length, 1);
  assert.equal(resumed.sessions.filter(session => session.role === 'review').length, 1);
  assert.ok(resumed.events.some(event => event.message === 'Handoffs pending at completion · 2'));
});

test('a pre-role interrupted checkpoint retains its provider, cap, and original writing session', async context => {
  const { cwd, factoryDirectory, env, checks } = fixture(context);
  mkdirSync(factoryDirectory);
  const id = '00000000-0000-4000-8000-000000000013';
  const path = join(factoryDirectory, id + '.json');
  const legacy = {
    id, objective: 'Set the ready flag', cwd, provider: 'claude', status: 'interrupted', stage: 'implement',
    attempts: 0, maxAttempts: 3, maxEngineers: 1, roster: [1], session: 'legacy-claude-writer',
    plan: { steps: ['Write the flag'], criteria: ['Flag says ready'], workstreams: [] },
    assignments: ['Verify the flag invariant'],
    specialistFindings: [{ assignment: 'Verify the flag invariant', findings: 'Use ready with no newline.' }],
    sessions: [
      { role: 'plan', engineer: 1, provider: 'claude', id: 'legacy-plan', model: 'legacy-model', status: 'completed', startedAt: '2026-01-01T00:00:00.000Z' },
      { role: 'specialist', engineer: 1, provider: 'claude', id: 'legacy-specialist', model: 'legacy-model', status: 'completed', startedAt: '2026-01-01T00:01:00.000Z' },
      { role: 'implement', engineer: 1, provider: 'claude', id: 'legacy-claude-writer', model: 'legacy-model', status: 'interrupted', startedAt: '2026-01-01T00:02:00.000Z' },
    ],
    checks, results: [], baseline: '', updatedAt: '2026-01-01T00:02:00.000Z', events: [], extension: { keep: true },
  };
  writeFileSync(path, JSON.stringify(legacy));
  const loaded = getRun(id, factoryDirectory);
  assert.equal(loaded.sessions[1].roleName, 'Planning Engineer');
  assert.equal(loaded.messages, undefined);
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), legacy);
  const result = JSON.parse(execFileSync(process.execPath, [cli, 'resume', id, '--data-dir', factoryDirectory, '--json'], { env, encoding: 'utf8' }));
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.roster, [1]);
  assert.equal(result.maxEngineers, 1);
  assert.deepEqual(result.sessions.slice(legacy.sessions.length).map(session => [session.role, session.provider]),
    [['implement', 'claude'], ['review', 'claude']]);
  assert.equal(result.sessions.at(-2).id, 'legacy-claude-writer');
  assert.deepEqual(getRun(id, factoryDirectory), result);
  assert.deepEqual(result.extension, legacy.extension);
});

test('an unfinished pre-role Specialist assignment resumes its saved session and engineer', context => {
  const { cwd, factoryDirectory, env, checks } = fixture(context);
  mkdirSync(factoryDirectory);
  const id = '00000000-0000-4000-8000-000000000014';
  const provider = 'codex';
  const startedAt = '2026-01-01T00:00:00.000Z';
  const completed = { assignment: 'Verify the flag invariant', findings: 'Use ready with no newline.' };
  const assignment = 'Check the flag byte format';
  const legacy = {
    id, objective: 'Set the ready flag', cwd, provider, status: 'interrupted', stage: 'implement',
    attempts: 0, maxAttempts: 3, maxEngineers: 2, roster: [1, 2],
    plan: { steps: ['Write the flag'], criteria: ['Flag says ready'] },
    assignments: [completed.assignment, assignment],
    specialistFindings: [completed],
    sessions: [
      { role: 'plan', engineer: 1, id: 'legacy-plan', status: 'completed', provider, startedAt, model: 'unknown' },
      { role: 'specialist', engineer: 2, id: 'legacy-format', assignment, status: 'interrupted', provider, startedAt, model: 'unknown' },
      { role: 'specialist', engineer: 1, id: 'legacy-invariant', assignment: completed.assignment, status: 'completed', provider, startedAt, model: 'unknown' },
    ],
    checks, results: [], baseline: '', updatedAt: startedAt, events: [],
  };
  const checkpoint = join(factoryDirectory, id + '.json');
  writeFileSync(checkpoint, JSON.stringify(legacy));
  const result = JSON.parse(execFileSync(process.execPath, [cli, 'resume', id, '--data-dir', factoryDirectory, '--json'], {
    env: { ...env, HIVE_TEST_READY: '1' }, encoding: 'utf8',
  }));
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.roster, legacy.roster);
  assert.deepEqual(result.specialistFindings, [completed, { assignment, findings: 'The output must be ready with no newline.' }]);
  const sessions = result.sessions.slice(legacy.sessions.length);
  assert.deepEqual(sessions.map(session => session.role), ['plan', 'implement', 'review']);
  assert.deepEqual([sessions[0].id, sessions[0].engineer, sessions[0].assignment], ['legacy-format', 2, assignment]);
  const calls = readFileSync(join(cwd, 'calls.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(calls[0].resume, 'legacy-format');
  assert.equal(calls[0].readOnly, true);
});

test('resume replays prepared integration once across coordinator crashes and preserves conflicting edits', async context => {
  for (const boundary of ['before', 'between', 'after', 'conflict']) {
    await context.test(boundary, async sub => {
      const { cwd, env, factoryDirectory, objective, check, ledger } = scopedFixture(sub);
      const run = await createRun({ cwd, objective, factoryDirectory, checks: [check] });
      const plan = structuredClone(scopedPlan);
      plan.workstreams[0].ownedPaths.push('toolbar-more');
      env.HIVE_TEST_PLAN = JSON.stringify(plan);
      env.HIVE_TEST_SECOND = '1';
      if (boundary === 'between') env.HIVE_TEST_MESSAGES = '1';
      writeFileSync(join(cwd, 'toolbar'), 'previous bytes');
      // Kill the process with no cleanup on either side of the coordinator's atomic replacement.
      const inject = join(cwd, '..', 'crash.cjs');
      writeFileSync(inject, `
        const fs = require('node:fs');
        const publish = fs.linkSync;
        fs.linkSync = function(from, to) {
          if (to === process.env.CRASH_PATH && process.env.CRASH_FIRST) process.kill(process.pid, 'SIGKILL');
          publish(from, to);
          if (to === process.env.CRASH_PATH) process.kill(process.pid, 'SIGKILL');
        };
        require('node:module').syncBuiltinESMExports();
      `);
      const args = [cli, 'resume', run.id, '--data-dir', factoryDirectory, '--json'];
      const first = spawnSync(process.execPath, ['--require', inject, ...args], { env: {
        ...env, CRASH_PATH: join(run.cwd, boundary === 'after' ? 'toolbar-more' : 'toolbar'), CRASH_FIRST: ['before', 'conflict'].includes(boundary) ? '1' : '',
      } });
      assert.equal(first.signal, 'SIGKILL');
      const checkpoint = getRun(run.id, factoryDirectory);
      assert.ok(checkpoint.round.ui && !checkpoint.round.ui.integrated);
      if (boundary === 'between') assert.equal(checkpoint.messages[0].deliveredAt, undefined);
      const legacyScratch = '.agent-hive-' + checkpoint.round.ui.stagingId;
      writeFileSync(join(cwd, legacyScratch), 'user scratch file');
      if (boundary === 'conflict') writeFileSync(join(cwd, 'toolbar'), 'user edit');
      const second = spawnSync(process.execPath, args, { env, encoding: 'utf8' });
      const resumed = JSON.parse(second.stdout);
      assert.equal(readFileSync(join(cwd, legacyScratch), 'utf8'), 'user scratch file');
      if (boundary === 'conflict') {
        assert.equal(resumed.status, 'blocked');
        assert.match(resumed.explanation, /Integration conflict/);
        assert.equal(readFileSync(join(cwd, 'toolbar'), 'utf8'), 'user edit');
      } else {
        assert.equal(resumed.status, 'completed', resumed.explanation);
        assert.equal(resumed.attempts, 1);
        assert.equal(resumed.events.filter(e => e.message === 'Integrated · ui').length, 1);
        if (boundary === 'between') {
          assert.equal(resumed.messages[0].id, checkpoint.messages[0].id);
          assert.ok(resumed.messages[0].deliveredAt);
        }
        assert.deepEqual((await import('node:fs')).readdirSync(cwd).sort(), [legacyScratch, 'consumer', 'pipeline', 'toolbar', 'toolbar-more']);
      }
      const calls = readFileSync(ledger, 'utf8').trim().split('\n').map(JSON.parse);
      assert.equal(calls.filter(e => e.file === 'toolbar' && e.event === 'start').length, 1);
    });
  }
});

test('provider exits after abrupt coordinator death before its workspace is reused', async context => {
  const { env, cwd, factoryDirectory, objective, check } = scopedFixture(context);
  const run = await createRun({ cwd, factoryDirectory, objective, checks: [check], maxEngineers: 1 });
  const args = [cli, 'resume', run.id, '--data-dir', factoryDirectory, '--json'];
  const coordinator = spawn(process.execPath, args, { env: { ...env, HIVE_TEST_WAIT: '1' }, stdio: 'ignore' });
  const exited = new Promise(resolve => coordinator.once('exit', resolve));
  context.after(() => coordinator.kill());
  let writer;
  for (let n = 0; n < 200 && !writer; n++) {
    await wait(20);
    writer = getRun(run.id, factoryDirectory).sessions?.find(s => s.role === 'implement' && s.id);
  }
  assert.ok(writer);
  coordinator.kill('SIGKILL');
  await exited;
  const pid = Number(writer.id.split('-').at(-1));
  for (let n = 0; n < 200; n++) {
    try { process.kill(pid, 0); } catch { break; }
    await wait(10);
  }
  assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
  const resumed = JSON.parse(execFileSync(process.execPath, args, { env, encoding: 'utf8' }));
  assert.equal(resumed.status, 'completed');
  assert.deepEqual(resumed.roster, [1]);
  assert.equal(resumed.sessions.findLast(s => s.workstream === writer.workstream).id, writer.id);
});

test('scoped admission preserves unsupported layouts on first launch and resume', async context => {
  for (const layout of ['staged', 'nested', 'symlink']) {
    await context.test(layout, async sub => {
      const { cwd, env, args, factoryDirectory, ledger } = scopedFixture(sub);
      const personal = join(cwd, 'personal');
      const outside = join(cwd, '..', 'outside');
      const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
      git('init', '--quiet');
      writeFileSync(personal, 'original');
      git('add', 'personal');
      git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgSign=false',
        '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '-m', 'Initial');
      if (layout === 'staged') {
        writeFileSync(personal, 'staged bytes');
        git('add', 'personal');
      }
      writeFileSync(personal, 'dirty bytes');
      if (layout === 'nested') {
        mkdirSync(join(cwd, 'nested'));
        args[args.indexOf('--cwd') + 1] = join(cwd, 'nested');
      }
      if (layout === 'symlink') {
        writeFileSync(outside, 'outside bytes');
        symlinkSync(outside, join(cwd, 'notes'));
      }
      env.HIVE_TEST_UNOWNED = { staged: 'personal', nested: '../personal', symlink: 'notes' }[layout];
      let command = args;
      for (let attempt = 0; attempt < 2; attempt++) {
        const result = spawnSync(process.execPath, command, { env, encoding: 'utf8' });
        assert.equal(result.status, 1, result.stderr);
        assert.ok(result.stdout, result.stderr);
        const run = JSON.parse(result.stdout);
        assert.equal(run.status, 'blocked');
        assert.match(run.serialReason, { staged: /staged work/, nested: /above/, symlink: /symlink/ }[layout]);
        assert.ok(run.explanation.includes(run.serialReason));
        assert.ok(run.sessions.every(s => s.role !== 'implement'));
        assert.ok(readFileSync(ledger, 'utf8').trim().split('\n').map(JSON.parse).every(call => call.readOnly));
        assert.equal(readFileSync(personal, 'utf8'), 'dirty bytes');
        assert.equal(git('show', ':personal'), layout === 'staged' ? 'staged bytes' : 'original');
        if (layout === 'symlink') {
          assert.equal(readlinkSync(join(cwd, 'notes')), outside);
          assert.equal(readFileSync(outside, 'utf8'), 'outside bytes');
        }
        command = [cli, 'resume', run.id, '--data-dir', factoryDirectory, '--json'];
      }
      if (layout === 'staged') {
        git('reset', '--quiet', 'HEAD', '--', 'personal');
        const result = spawnSync(process.execPath, command, { env, encoding: 'utf8' });
        assert.match(JSON.parse(result.stdout).explanation, /Out-of-scope change: personal/);
        assert.equal(readFileSync(personal, 'utf8'), 'dirty bytes');
        assert.equal(existsSync(join(cwd, 'toolbar')), false);
      }
    });
  }
});

test('staging after planning blocks the next scoped writer', async context => {
  const { cwd, env, factoryDirectory, objective, ledger } = scopedFixture(context);
  const run = await createRun({ cwd, factoryDirectory, objective, checks: [] });
  run.plan = scopedPlan;
  run.stage = 'implement';
  writeFileSync(join(factoryDirectory, run.id + '.json'), JSON.stringify(run));
  execFileSync('git', ['init', '--quiet'], { cwd });
  writeFileSync(join(cwd, 'personal'), 'user edit');
  execFileSync('git', ['add', 'personal'], { cwd });
  const result = spawnSync(process.execPath, [cli, 'resume', run.id, '--data-dir', factoryDirectory, '--json'], { env, encoding: 'utf8' });
  assert.ok(result.stdout, result.stderr);
  assert.match(JSON.parse(result.stdout).explanation, /staged work/);
  assert.equal(existsSync(ledger), false);
});

test('a relative link re-entering the live project cannot admit a scoped writer', context => {
  const { cwd, env, args, ledger } = scopedFixture(context);
  args[args.indexOf('--data-dir') + 1] = join(cwd, '..');
  writeFileSync(join(cwd, 'personal'), 'dirty bytes');
  symlinkSync('../repo/personal', join(cwd, 'notes'));
  env.HIVE_TEST_UNOWNED = 'notes';
  const result = spawnSync(process.execPath, args, { env, encoding: 'utf8' });
  const run = JSON.parse(result.stdout);
  assert.equal(run.status, 'blocked');
  assert.match(run.serialReason, /preserve workspace symlink/);
  assert.ok(readFileSync(ledger, 'utf8').trim().split('\n').map(JSON.parse).every(call => call.readOnly));
  assert.equal(readFileSync(join(cwd, 'personal'), 'utf8'), 'dirty bytes');
});

test('a failed scoped review needs responsible owners before any repair launches', async context => {
  for (const repairIds of [null, [], ['process', 'unknown']]) {
    await context.test(repairIds === null ? 'missing owners' : JSON.stringify(repairIds), sub => {
      const { env, args, factoryDirectory } = scopedFixture(sub);
      const run = spawnSync(process.execPath, args, {
        encoding: 'utf8', env: { ...env, HIVE_TEST_REPAIR: '1', HIVE_TEST_REPAIR_IDS: JSON.stringify(repairIds) },
      });
      const blocked = JSON.parse(run.stdout);
      assert.equal(blocked.status, 'blocked');
      assert.equal(blocked.stage, 'review');
      assert.match(blocked.explanation, /responsible workstream IDs/);
      const writes = state => state.sessions.filter(s => s.role === 'implement');
      assert.equal(writes(blocked).length, 3);
      // Replay the former implementation-stage checkpoint with no safe routing.
      blocked.stage = 'implement';
      writeFileSync(join(factoryDirectory, blocked.id + '.json'), JSON.stringify(blocked));
      const resumed = JSON.parse(execFileSync(process.execPath,
        [cli, 'resume', blocked.id, '--data-dir', factoryDirectory, '--json'],
        { env: { ...env, HIVE_TEST_REPAIR: '1' }, encoding: 'utf8' }));
      assert.equal(resumed.status, 'completed');
      assert.deepEqual(writes(resumed).slice(3).map(s => [s.workstream, s.id]),
        [['process', writes(blocked).find(s => s.workstream === 'process').id]]);
      assert.ok(resumed.events.some(e => e.message === 'Rechecking the working tree after resume'));
    });
  }
});
