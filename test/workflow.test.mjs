import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { dashboardHandler, serveDashboard } from '../dist/dashboard.js';
import { createRun, executeRun, getRun } from '../dist/index.js';

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const fake = `#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const provider = path.basename(process.argv[1]);
const args = process.argv.slice(2);
const resume = args.includes('resume') ? args[args.indexOf('resume') + 3] : args.includes('--resume') ? args.at(-1) : undefined;
const session = resume ?? (provider + '-' + process.pid);
const input = fs.readFileSync(0, 'utf8');
const send = event => console.log(JSON.stringify(event));
const output = answer => {
  if (provider === 'codex') {
    send({ type: 'thread.started', thread_id: session });
    send({ type: 'item.completed', item: { type: 'agent_message', text: answer } });
    send({ type: 'turn.completed' });
  } else {
    send({ type: 'system', subtype: 'init', session_id: session });
    send({ type: 'result', subtype: 'success', session_id: session, result: answer });
  }
};
fs.appendFileSync('calls.jsonl', JSON.stringify({ provider, session, resume, receivedAtomicProcedure: input.includes('Stage writes in the destination filesystem'), readOnly: args.includes('read-only') || args.includes('plan') }) + '\\n');
if (input.includes('Decide whether parallel')) {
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
  const result = JSON.parse(execFileSync(process.execPath, [
    cli, 'run', 'Write a ready flag', '--cwd', cwd, '--data-dir', factoryDirectory,
    '--check', JSON.stringify(checks[0]), '--json',
  ], { env, encoding: 'utf8' }));
  assert.equal(result.status, 'completed');
  assert.equal(result.attempts, 2);
  assert.equal(result.assignments.length, 6);
  assert.equal(result.specialistFindings.length, 6);
  assert.equal(result.review.evidence[0].passed, true);
  assert.ok(result.skillUsage.find(item => item.role === 'implement').skills.includes('atomic-files'));
  assert.ok(result.skillUsage.find(item => item.assignment === 'Bounds').skills.includes('formal-invariants'));
  assert.equal(result.results[0].code, 0);
  assert.deepEqual(result.history.map(attempt => attempt.results[0].code), [1, 0]);
  assert.equal(result.components[0].files[0], 'flag.txt');
  assert.ok(result.events.some(event => event.message.startsWith('Failed')));
  const calls = readFileSync(join(cwd, 'calls.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  const writes = calls.filter(call => !call.readOnly);
  assert.equal(writes.length, 2);
  assert.ok(writes.every(call => call.receivedAtomicProcedure));
  assert.equal(writes[0].session, writes[1].resume);
  assert.equal(calls.filter(call => call.readOnly).length, 9);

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
  assert.equal(JSON.parse(request('/api/runs/' + result.id).body).status, 'completed');
  assert.match(request('/app.js').body, /Changed components/);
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

test('Claude worker via MCP completes in the background and reports evidence', async context => {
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
  assert.equal((await rpc('initialize', { protocolVersion: '2025-11-25', clientInfo: { name: 'claude-code' } })).protocolVersion, '2025-11-25');
  assert.equal((await rpc('tools/list')).tools.length, 3);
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
  });
  server.stdin.end();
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
