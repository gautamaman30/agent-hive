import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { dashboardHandler } from '../dist/dashboard.js';

function request(handle, url) {
  let result;
  const response = {
    status: 200,
    headers: {},
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    writeHead(status) { this.status = status; return this; },
    end(body) { result = { status: this.status, headers: this.headers, body: body?.toString() }; },
  };
  handle({ method: 'GET', url, headers: { host: '127.0.0.1:4321' } }, response);
  return result;
}

test('dashboard run list exposes card fields without leaking the full project path', context => {
  const root = mkdtempSync(join(tmpdir(), 'agent-hive-dashboard-'));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const data = join(root, 'runs');
  mkdirSync(data);
  const cwd = join(root, 'private', 'secret-client', 'my-project');
  const run = {
    id: '00000000-0000-4000-8000-000000000001',
    objective: '<img src=x onerror=alert(1)> Ship it',
    cwd, provider: 'claude', status: 'completed', stage: 'review',
    attempts: 2, maxAttempts: 3, checks: [], results: [], baseline: '',
    updatedAt: '2026-01-01T00:05:00.000Z',
    events: [
      { at: '2026-01-01T00:00:00.000Z', stage: 'plan', message: 'Run created' },
      { at: '2026-01-01T00:05:00.000Z', stage: 'review', message: 'Completed' },
    ],
  };
  writeFileSync(join(data, `${run.id}.json`), JSON.stringify(run));
  const handle = dashboardHandler(() => '127.0.0.1:4321', data);

  const list = request(handle, '/api/runs');
  assert.equal(list.status, 200);
  const [item] = JSON.parse(list.body);
  assert.deepEqual(item, {
    id: run.id, objective: run.objective, status: 'completed', stage: 'review', provider: 'claude',
    updatedAt: run.updatedAt, cwdName: 'my-project', startedAt: '2026-01-01T00:00:00.000Z', attempts: 2,
  });
  assert.ok(!list.body.includes('secret-client'), 'list must not include the full cwd');

  const detail = JSON.parse(request(handle, '/api/runs/' + run.id).body);
  assert.equal(detail.cwd, cwd);
  assert.equal(detail.events.length, 2);

  const page = request(handle, '/');
  assert.match(page.body, /Agent Hive/);
  assert.match(page.headers['content-security-policy'], /default-src 'self'/);
  assert.doesNotMatch(page.body, /<style|style=|data:/);
  const script = request(handle, '/app.js').body;
  assert.match(script, /Changed components/);
  assert.doesNotMatch(script, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  assert.doesNotMatch(request(handle, '/style.css').body, /url\(\s*["']?data:/);
});

test('dashboard script parses as an ES module', () => {
  // Text assertions alone cannot catch a script that fails to load in the browser.
  const script = fileURLToPath(new URL('../ui/app.js', import.meta.url));
  const result = spawnSync(process.execPath, ['--check', script], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});

test('dashboard run list falls back to updatedAt when a run has no events', context => {
  const root = mkdtempSync(join(tmpdir(), 'agent-hive-dashboard-'));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const id = '00000000-0000-4000-8000-000000000002';
  writeFileSync(join(root, `${id}.json`), JSON.stringify({
    id, objective: 'Queued', cwd: '/tmp/project/', provider: 'codex', status: 'queued', stage: 'plan',
    attempts: 0, maxAttempts: 3, checks: [], results: [], baseline: '', updatedAt: '2026-01-02T00:00:00.000Z', events: [],
  }));
  const [item] = JSON.parse(request(dashboardHandler(() => '127.0.0.1:4321', root), '/api/runs').body);
  assert.equal(item.cwdName, 'project');
  assert.equal(item.startedAt, '2026-01-02T00:00:00.000Z');
  assert.equal(item.attempts, 0);
});
