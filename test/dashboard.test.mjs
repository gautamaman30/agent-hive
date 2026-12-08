import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix } from 'node:path';
import { test } from 'node:test';
import { dashboardAssets, dashboardHandler } from '../dist/dashboard.js';
import { getRun, runTitle } from '../dist/index.js';
import { runTitle as uiRunTitle, sessionModels, sessionTotals } from '../ui/js/format.js';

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
    id: run.id, objective: run.objective, title: '<img src=x onerror=alert(1)> Ship it', status: 'completed', stage: 'review',
    provider: 'claude', updatedAt: run.updatedAt, cwdName: 'my-project', startedAt: '2026-01-01T00:00:00.000Z', attempts: 2,
    sessionCount: 0,
  });
  assert.ok(!list.body.includes('secret-client'), 'list must not include the full cwd');

  const detail = JSON.parse(request(handle, '/api/runs/' + run.id).body);
  assert.equal(detail.cwd, cwd);
  assert.equal(detail.events.length, 2);
  assert.equal(detail.sessions, undefined, 'runs saved before sessions existed load unchanged');

  const page = request(handle, '/');
  assert.match(page.body, /Agent Hive/);
  assert.match(page.headers['content-type'], /^text\/html; charset=utf-8$/);
  assert.match(page.headers['content-security-policy'], /default-src 'self'/);
  assert.equal(page.headers['x-content-type-options'], 'nosniff');
  assert.doesNotMatch(page.body, /<style|style=|data:|<script>/);
  assert.match(page.body, /<script src="\/js\/main\.js" type="module"><\/script>/);
});

test('dashboard serves only allowlisted UI modules and stylesheets with correct types', () => {
  const handle = dashboardHandler(() => '127.0.0.1:4321');
  const assets = [...dashboardAssets()];
  assert.ok(assets.includes('index.html') && assets.includes('js/main.js') && assets.includes('css/tokens.css'));
  assert.ok(!assets.includes('app.js') && !assets.includes('style.css'), 'the monolithic files are gone');

  let bundle = '';
  for (const asset of assets.filter(path => path.endsWith('.js'))) {
    const response = request(handle, '/' + asset);
    assert.equal(response.status, 200, asset);
    assert.equal(response.headers['content-type'], 'text/javascript; charset=utf-8', asset);
    assert.doesNotMatch(response.body, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, asset);
    // A missing module stops the whole graph from running, so every import must resolve to a served file.
    for (const [, specifier] of response.body.matchAll(/\bfrom\s+'([^']+)'/g)) {
      assert.match(specifier, /^\.\.?\/[\w/.-]+\.js$/, `${asset} imports ${specifier}`);
      assert.ok(assets.includes(posix.join(posix.dirname(asset), specifier)), `${asset} imports missing ${specifier}`);
    }
    bundle += response.body;
  }
  assert.match(bundle, /Changed components/);
  assert.match(bundle, /Show full objective/);

  const page = request(handle, '/').body;
  for (const [, href] of page.matchAll(/<link rel="stylesheet" href="\/([^"]+)">/g)) assert.ok(assets.includes(href), href);
  for (const asset of assets.filter(path => path.endsWith('.css'))) {
    const response = request(handle, '/' + asset);
    assert.equal(response.headers['content-type'], 'text/css; charset=utf-8', asset);
    assert.doesNotMatch(response.body, /url\(\s*["']?data:/, asset);
  }
  assert.ok(page.includes('href="/css/tokens.css"'));

  for (const path of ['/js/../../package.json', '/%2e%2e/src/store.ts', '/js/%2e%2e/%2e%2e/package.json', '/.hidden',
    '/js/missing.js', '/app.js', '/style.css', '/JS/MAIN.JS', '/js\\main.js', '//js/main.js', '/js/', '/js', '/README.md',
    '/../package.json', '/index.html/']) {
    assert.equal(request(handle, path).status, 404, path);
  }
  assert.equal(request(handle, '/js/main.js?v=1').status, 200, 'query strings are ignored');
});

test('dashboard modules parse as ES modules', () => {
  // Text assertions alone cannot catch a script that fails to load in the browser.
  const root = fileURLToPath(new URL('../ui/', import.meta.url));
  for (const asset of [...dashboardAssets()].filter(path => path.endsWith('.js'))) {
    const result = spawnSync(process.execPath, ['--check', join(root, asset)], { encoding: 'utf8' });
    assert.equal(result.status, 0, `${asset}: ${result.stderr}`);
  }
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
  assert.equal(item.sessionCount, 0);
});

test('a dead worker reports its unfinished sessions as interrupted without rewriting the file', context => {
  const root = mkdtempSync(join(tmpdir(), 'agent-hive-dashboard-'));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const id = '00000000-0000-4000-8000-000000000003';
  const dead = spawnSync(process.execPath, ['-e', '']).pid;
  const sessions = [
    { role: 'plan', provider: 'claude', model: 'm', startedAt: '2026-01-01T00:00:00.000Z', endedAt: '2026-01-01T00:01:00.000Z', status: 'completed' },
    { role: 'specialist', assignment: 'A', provider: 'claude', model: 'unknown', startedAt: '2026-01-01T00:01:00.000Z', status: 'running' },
  ];
  const file = join(root, `${id}.json`);
  const saved = JSON.stringify({
    id, objective: 'Running', cwd: '/tmp/project', provider: 'claude', status: 'running', stage: 'implement', workerPid: dead,
    attempts: 0, maxAttempts: 3, checks: [], results: [], baseline: '', updatedAt: '2026-01-01T00:01:00.000Z', events: [], sessions,
  });
  writeFileSync(file, saved);
  const run = getRun(id, root);
  assert.equal(run.status, 'interrupted');
  assert.deepEqual(run.sessions.map(session => session.status), ['completed', 'interrupted']);
  const [item] = JSON.parse(request(dashboardHandler(() => '127.0.0.1:4321', root), '/api/runs').body);
  assert.equal(item.sessionCount, 2);
  assert.equal(readFileSync(file, 'utf8'), saved, 'getRun does not write');
});

test('run titles are short, clean and identical in the server and the dashboard', () => {
  const cases = new Map([
    ['Objective: Improve the parser. Then ship it.', 'Improve the parser'],
    ['Objective:\n\n  Ship the thing\nmore detail', 'Ship the thing'],
    ['Is it fast? Measure it', 'Is it fast?'],
    ['Use e.g. a map for lookups', 'Use e.g. a map for lookups'],
    ['1. Record every session. 2. Ship', '1. Record every session'],
    ['Refactor the parser:', 'Refactor the parser'],
    ['Done.', 'Done'],
    ['  multiple   spaces\there  ', 'multiple spaces here'],
    ['<img src=x onerror=alert(1)> Ship it', '<img src=x onerror=alert(1)> Ship it'],
    ['', 'Untitled run'],
    ['   \n\n\t \n', 'Untitled run'],
    ['...', 'Untitled run'],
    [null, 'Untitled run'],
  ]);
  for (const [input, expected] of cases) {
    assert.equal(runTitle(input), expected, JSON.stringify(input));
    assert.equal(uiRunTitle(input), expected, JSON.stringify(input));
  }

  const long = 'Improve Agent Hive\'s observability and refactor the dashboard UI into components and much more';
  const inputs = [
    long, 'a'.repeat(200), '🐝'.repeat(100), '👩‍👩‍👧 '.repeat(40), `word ${'x'.repeat(100)}`,
    'alpha, beta, gamma; delta - epsilon: zeta '.repeat(5), `Objective: ${long}.\n\n1. Record every worker session.`,
  ];
  for (const input of inputs) {
    const title = runTitle(input);
    assert.equal(uiRunTitle(input), title, input);
    assert.ok([...new Intl.Segmenter().segment(title)].length <= 71, title);
    assert.ok(title.endsWith('…'), title);
    assert.doesNotMatch(title, /[\s,;:\-–—]…$/, 'no dangling punctuation or whitespace before the ellipsis');
    assert.doesNotMatch(title, /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/, 'no broken surrogate pairs');
  }
  assert.equal(runTitle(long), 'Improve Agent Hive\'s observability and refactor the dashboard UI into…');
  assert.ok(!runTitle(`word ${'x'.repeat(100)}`).includes('x'), 'a word that does not fit is dropped, not cut');
  assert.equal(runTitle('a'.repeat(200)), 'a'.repeat(69) + '…');
});

test('session totals count only reported values and models hide unknown', () => {
  const sessions = [
    { model: 'unknown', usage: { totalTokens: 100 } },
    { model: 'claude-x', usage: { totalTokens: 50 }, costUsd: 0.5 },
    { model: 'claude-x' },
  ];
  assert.deepEqual(sessionTotals(sessions), { tokens: 150, tokensPartial: true, cost: 0.5, costPartial: true });
  assert.deepEqual(sessionTotals([]), { tokens: null, tokensPartial: false, cost: null, costPartial: false });
  assert.deepEqual(sessionModels(sessions), ['claude-x']);
  assert.deepEqual(sessionModels([{ model: 'unknown' }]), ['unknown']);
});
