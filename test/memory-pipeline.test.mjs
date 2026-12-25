import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import * as zlib from 'node:zlib';

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const codexId = '11111111-1111-4111-8111-111111111111';
const claudeId = '22222222-2222-4222-8222-222222222222';
const unrelatedId = '33333333-3333-4333-8333-333333333333';
const timestamp = '2026-01-02T03:04:05.000Z';
const instructions = '# AGENTS\nSynthetic project instructions.\n';
const memory = '# Project memory\nSynthetic Claude memory.\n';
const auth = [
  { provider: 'codex', name: 'auth.json', source: 'fake-source-codex-auth-canary', destination: 'fake-destination-codex-auth-canary' },
  { provider: 'claude', name: '.credentials.json', source: 'fake-source-claude-auth-canary', destination: 'fake-destination-claude-auth-canary' },
];

function write(path, contents) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, contents);
}

function writeRecords(path, records) {
  write(path, records.map(record => JSON.stringify(record)).join('\n') + '\n');
}

function authContents(canary) {
  return JSON.stringify({ fixture: canary }) + '\n';
}

function codexSession(home, id) {
  return join(home.codex, 'sessions', '2026', '01', '02', `rollout-2026-01-02T03-04-05-${id}.jsonl`);
}

function claudeProject(home) {
  return join(home.claude, 'projects', home.cwd.replace(/[^a-zA-Z0-9]/g, '-'));
}

function fixture(context) {
  const temporary = mkdtempSync(join(tmpdir(), 'hive-memory-test-'));
  context.after(() => rmSync(temporary, { recursive: true, force: true }));
  const root = realpathSync(temporary);
  const emptyPath = join(root, 'empty-path');
  mkdirSync(emptyPath);

  function endpoint(label) {
    const directory = join(root, label);
    const cwd = join(directory, 'project ' + label);
    const home = join(directory, 'home');
    const codex = join(home, 'codex-state');
    const claude = join(home, 'claude-state');
    const hive = join(home, 'hive-state');
    const temp = join(directory, 'tmp');
    for (const path of [cwd, codex, claude, hive, temp]) mkdirSync(path, { recursive: true });

    const env = {
      PATH: emptyPath,
      HOME: home,
      USERPROFILE: home,
      CODEX_HOME: codex,
      CLAUDE_CONFIG_DIR: claude,
      AGENT_HIVE_HOME: hive,
      TMPDIR: temp,
      TMP: temp,
      TEMP: temp,
    };
    if (process.platform === 'win32' && process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
    return { directory, cwd, codex, claude, env };
  }

  const source = endpoint('source');
  const destination = endpoint('destination');
  const unrelated = source.cwd + '-unrelated';
  mkdirSync(unrelated);
  const codexMessage = { type: 'response_item', payload: { type: 'message', role: 'user',
    content: [{ type: 'input_text', text: `Synthetic Codex prompt mentioning ${source.cwd}` }] } };
  const claudeMessage = { role: 'user', content: 'Synthetic Claude prompt.' };
  const codexRecords = cwd => [
    { timestamp, type: 'session_meta', payload: { id: codexId, cwd } },
    { timestamp, type: 'turn_context', payload: { cwd, runtime_workspace_roots: [cwd, join(cwd, 'nested')] } },
    codexMessage,
  ];
  const claudeRecords = cwd => [
    { type: 'user', sessionId: claudeId, cwd, timestamp, message: claudeMessage },
    { type: 'user', sessionId: claudeId, cwd, timestamp, message: { role: 'user', content: 'Synthetic follow-up.' } },
  ];

  writeRecords(codexSession(source, codexId), codexRecords(source.cwd));
  writeRecords(codexSession(source, unrelatedId), [
    { timestamp, type: 'session_meta', payload: { id: unrelatedId, cwd: unrelated } },
  ]);
  writeRecords(join(claudeProject(source), `${claudeId}.jsonl`), claudeRecords(source.cwd));
  write(join(source.cwd, 'AGENTS.md'), instructions);
  write(join(claudeProject(source), 'memory', 'MEMORY.md'), memory);
  for (const { provider, name, source: sourceCanary, destination: destinationCanary } of auth) {
    write(join(source[provider], name), authContents(sourceCanary));
    write(join(destination[provider], name), authContents(destinationCanary));
  }

  return { source, destination, bundle: join(root, 'project bundle.gz'), codexRecords, claudeRecords };
}

function invoke(endpoint, args, { status = 0, input, error } = {}) {
  const result = spawnSync(process.execPath, [cli, 'memory', ...args], {
    cwd: endpoint.env.HOME,
    env: endpoint.env,
    input,
    timeout: 15_000,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, status,
    `${args.join(' ')}\nstderr: ${result.stderr}\nstdout: ${result.status === status ? '' : result.stdout}`);
  if (error) assert.match(result.stderr.toString(), error);
  return result.stdout;
}

function listSessions(endpoint) {
  const { sessions } = JSON.parse(invoke(endpoint, ['list', '--cwd', endpoint.cwd]));
  return sessions.map(({ provider, id, cwd }) => ({ provider, id, cwd }))
    .sort((left, right) => left.id.localeCompare(right.id));
}

function projectSessions(cwd) {
  return [{ provider: 'codex', id: codexId, cwd }, { provider: 'claude', id: claudeId, cwd }];
}

function exportProject(source, bundle) {
  return JSON.parse(invoke(source, ['export', bundle, '--scope', 'project', '--cwd', source.cwd]));
}

function importBundle(destination, bundle, options) {
  const args = ['import', bundle, '--cwd', destination.cwd];
  if (options?.dryRun) args.push('--dry-run');
  return JSON.parse(invoke(destination, args, options));
}

function snapshot(root) {
  return new Map(readdirSync(root, { recursive: true, withFileTypes: true }).map(entry => {
    const path = join(entry.parentPath, entry.name);
    if (entry.isDirectory()) return [relative(root, path), null];
    assert.ok(entry.isFile(), `Unexpected destination entry: ${path}`);
    return [relative(root, path), readFileSync(path)];
  }));
}

function assertBundle(bytes, scope, sourceCwd, expectedFiles) {
  const text = zlib.gunzipSync(bytes).toString('utf8');
  const [header, ...frames] = text.trimEnd().split('\n').map(line => JSON.parse(line));
  assert.equal(header.format, 'agent-hive-memory');
  assert.equal(header.scope, scope);
  assert.equal(header.sourceCwd, sourceCwd);
  const files = frames.filter(frame => frame.file).map(({ file }) => `${file.area}:${basename(file.path)}`);
  assert.deepEqual(files.sort(), [...expectedFiles].sort());
  // Names are in metadata, while file bytes are split across base64 frames.
  const payload = Buffer.concat(frames.filter(frame => typeof frame.data === 'string')
    .map(frame => Buffer.from(frame.data, 'base64')));
  for (const { name, source, destination } of auth) {
    assert.ok(!text.includes(name), `Bundle includes authentication filename ${name}`);
    for (const canary of [source, destination]) {
      assert.ok(!text.includes(canary) && !payload.includes(canary), `Bundle includes ${canary}`);
    }
  }
}

function assertDestination(entries, destination, ids) {
  for (const id of [codexId, claudeId, unrelatedId]) {
    const copies = [...entries.keys()].filter(path => basename(path).toLowerCase().includes(id));
    assert.equal(copies.length, Number(ids.includes(id)), `Unexpected files for session ${id}: ${copies.join(', ')}`);
  }
  for (const { provider, name, source, destination: canary } of auth) {
    const expected = relative(destination.directory, join(destination[provider], name));
    assert.deepEqual([...entries.keys()].filter(path => basename(path).toLowerCase() === name), [expected]);
    assert.deepEqual(entries.get(expected), Buffer.from(authContents(canary)));
    for (const [path, bytes] of entries) {
      assert.ok(!bytes?.includes(source), `Source authentication bytes found in ${path}`);
      if (path !== expected) assert.ok(!bytes?.includes(canary), `Destination authentication bytes copied to ${path}`);
    }
  }
}

function readRecords(path) {
  return readFileSync(path, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line));
}

test('project memory transfers Codex and Claude data to a new checkout', context => {
  const { source, destination, bundle, codexRecords, claudeRecords } = fixture(context);
  assert.deepEqual(listSessions(source), projectSessions(source.cwd));

  const expectedFiles = [
    `codex:${basename(codexSession(source, codexId))}`,
    `claude:${claudeId}.jsonl`,
    'claude-memory:MEMORY.md',
    'project:AGENTS.md',
  ];
  assert.equal(exportProject(source, bundle).files, expectedFiles.length);
  assertBundle(readFileSync(bundle), 'project', source.cwd, expectedFiles);

  const before = snapshot(destination.directory);
  assert.deepEqual(importBundle(destination, bundle, { dryRun: true }), {
    dryRun: true, installed: 0, ready: 4, identical: 0, conflicts: [],
  });
  assert.deepEqual(snapshot(destination.directory), before);

  assert.deepEqual(importBundle(destination, bundle), {
    dryRun: false, installed: 4, ready: 0, identical: 0, conflicts: [],
  });
  assert.deepEqual(readRecords(codexSession(destination, codexId)), codexRecords(destination.cwd));
  assert.deepEqual(readRecords(join(claudeProject(destination), `${claudeId}.jsonl`)), claudeRecords(destination.cwd));
  assert.equal(readFileSync(join(claudeProject(destination), 'memory', 'MEMORY.md'), 'utf8'), memory);
  assert.equal(readFileSync(join(destination.cwd, 'AGENTS.md'), 'utf8'), instructions);
  assert.deepEqual(listSessions(destination), projectSessions(destination.cwd));

  const installed = snapshot(destination.directory);
  assertDestination(installed, destination, [codexId, claudeId]);
  assert.deepEqual(importBundle(destination, bundle), {
    dryRun: false, installed: 0, ready: 0, identical: 4, conflicts: [],
  });
  assert.deepEqual(snapshot(destination.directory), installed);
  assert.deepEqual(listSessions(destination), projectSessions(destination.cwd));
});

test('conflicting project imports report destination paths and preserve existing files', context => {
  const { source, destination, bundle } = fixture(context);
  exportProject(source, bundle);
  const conflicts = [
    join(destination.cwd, 'AGENTS.md'),
    join(claudeProject(destination), 'memory', 'MEMORY.md'),
    codexSession(destination, codexId),
  ];
  write(conflicts[0], '# Existing destination instructions\n');
  write(conflicts[1], '# Existing destination memory\n');
  writeRecords(conflicts[2], [
    { timestamp, type: 'session_meta', payload: { id: codexId, cwd: destination.cwd } },
    { type: 'response_item', payload: { type: 'message', role: 'user', content: 'Existing destination session' } },
  ]);
  const before = snapshot(destination.directory);

  const report = importBundle(destination, bundle, { status: 2 });
  assert.deepEqual({ ...report, conflicts: report.conflicts.sort() }, {
    dryRun: false, installed: 0, ready: 1, identical: 0, conflicts: conflicts.sort(),
  });
  assert.deepEqual(snapshot(destination.directory), before);
});

test('a single Claude session transfers from stdout to stdin', context => {
  const { source, destination, claudeRecords } = fixture(context);
  const bundle = invoke(source, ['export', '-', '--session', claudeId]);
  assertBundle(bundle, 'sessions', source.cwd, [`claude:${claudeId}.jsonl`]);

  assert.deepEqual(importBundle(destination, '-', { input: bundle }), {
    dryRun: false, installed: 1, ready: 0, identical: 0, conflicts: [],
  });
  assert.deepEqual(readRecords(join(claudeProject(destination), `${claudeId}.jsonl`)), claudeRecords(destination.cwd));
  assert.deepEqual(listSessions(destination), [{ provider: 'claude', id: claudeId, cwd: destination.cwd }]);
  assert.deepEqual(readdirSync(destination.cwd), []);
  assert.deepEqual(readdirSync(claudeProject(destination)), [`${claudeId}.jsonl`]);
  assertDestination(snapshot(destination.directory), destination, [claudeId]);
});

test('Claude project history stays scoped when two projects share a session UUID', context => {
  const { source, destination, claudeRecords } = fixture(context);
  const other = { ...source, cwd: source.cwd + '-unrelated' };
  const local = { sessionId: claudeId, project: source.cwd, display: 'Selected history' };
  const child = { sessionId: claudeId, project: join(source.cwd, 'nested'), display: 'Nested history' };
  const foreign = { sessionId: claudeId, project: other.cwd, display: 'Unrelated history' };
  const unknown = { sessionId: claudeId, display: 'History with ambiguous project' };
  writeRecords(join(claudeProject(other), `${claudeId}.jsonl`), claudeRecords(other.cwd));
  writeRecords(join(source.claude, 'history.jsonl'), [local, child, foreign, unknown]);
  const bundle = invoke(source, ['export', '-', '--agent', 'claude', '--cwd', source.cwd]);
  invoke(destination, ['import', '-', '--cwd', destination.cwd], { input: bundle });
  assert.deepEqual(readRecords(join(destination.claude, 'history.jsonl')), [
    { ...local, project: destination.cwd }, { ...child, project: join(destination.cwd, 'nested') },
  ]);
  assert.equal(existsSync(join(claudeProject({ ...destination, cwd: other.cwd }), `${claudeId}.jsonl`)), false);
  rmSync(join(claudeProject(other), `${claudeId}.jsonl`));
  const selected = invoke(source, ['export', '-', '--agent', 'claude', '--session', claudeId]);
  const records = zlib.gunzipSync(selected).toString('utf8').trimEnd().split('\n').map(JSON.parse);
  const payload = Buffer.concat(records.filter(record => record.data).map(record => Buffer.from(record.data, 'base64')));
  assert.equal(payload.includes('Unrelated history'), false);
  assert.equal(payload.includes('Selected history'), true);
});

test('inventory scopes, exact files and repeated UUIDs select only allowed entries', context => {
  const { source, destination, bundle } = fixture(context);
  write(join(source.codex, 'AGENTS.md'), '# User instructions\n');
  write(join(source.codex, 'memories', 'memory_summary.md'), '# Codex memory\n');
  write(join(source.claude, 'CLAUDE.md'), '# User instructions\n');
  write(join(source.claude, 'agent-memory', 'example', 'MEMORY.md'), '# Agent memory\n');
  write(join(source.cwd, '.claude', 'rules', 'project.md'), '# Project rule\n');
  write(join(source.cwd, 'source-code.txt'), 'fake unrelated data');
  write(join(source.cwd, '.claude', 'settings.local.json'), '{}');
  write(join(source.claude, 'file-history', claudeId, 'snapshot.md'), 'fake snapshot');
  write(join(source.claude, 'tasks', claudeId, '1.json'), '{}');
  write(join(source.claude, 'todos', `${claudeId}.json`), '[]');
  write(join(claudeProject(source), claudeId, 'tool-results', 'runtime.txt'), 'fake tool result');
  write(join(claudeProject(source), claudeId, 'subagents', 'agent-fixture.jsonl'), '{}\n');

  const all = JSON.parse(invoke(source, ['list', '--scope', 'all']));
  assert.deepEqual(all.sessions.map(item => item.id).sort(), [codexId, claudeId, unrelatedId]);
  assert.ok(all.files.some(({ id }) => id === 'codex:memories/memory_summary.md'));
  assert.ok(all.files.some(({ id }) => id === 'claude:agent-memory/example/MEMORY.md'));
  assert.ok(all.files.some(({ id }) => id.includes('subagents/agent-fixture.jsonl')));
  assert.ok(all.files.every(({ id }) => !/credentials|auth\.json|settings|file-history|tasks|todos|tool-results|source-code/.test(id)));
  const global = JSON.parse(invoke(source, ['list', '--scope', 'global']));
  assert.deepEqual(global.sessions, []);
  assert.deepEqual(global.files.map(({ id }) => id), [
    'codex:AGENTS.md', 'codex:memories/memory_summary.md', 'claude:CLAUDE.md', 'claude:agent-memory/example/MEMORY.md',
  ]);

  const flags = ['--cwd', source.cwd, '--file', 'project:.claude/rules/project.md', '--file', 'claude-memory:MEMORY.md'];
  invoke(source, ['export', bundle, ...flags]);
  const piped = invoke(source, ['export', '-', ...flags]);
  assert.deepEqual(piped, readFileSync(bundle));
  assertBundle(piped, 'project', source.cwd, ['project:project.md', 'claude-memory:MEMORY.md']);
  const inspected = JSON.parse(invoke(source, ['inspect', '-'], { input: piped }));
  assert.equal(inspected.version, 1);
  const custom = join(destination.directory, 'custom-memory');
  invoke(destination, ['import', bundle, '--cwd', destination.cwd, '--claude-memory-dir', custom]);
  assert.equal(readFileSync(join(custom, 'MEMORY.md'), 'utf8'), memory);

  const selected = invoke(source, ['export', '-', '--session', codexId, '--session', claudeId]);
  assertBundle(selected, 'sessions', source.cwd, [
    `codex:${basename(codexSession(source, codexId))}`, `claude:${claudeId}.jsonl`, 'claude:agent-fixture.jsonl',
  ]);
  writeRecords(join(claudeProject(source), `${codexId}.jsonl`), [{ sessionId: codexId, cwd: source.cwd }]);
  const rejected = bundle + '.rejected';
  for (const [flags, error] of [
    [['--session', codexId], /Ambiguous/],
    [['--session', 'not-a-uuid'], /valid session UUIDs/],
    [['--session', '44444444-4444-4444-8444-444444444444'], /Sessions not found/],
    [['--file', 'project:missing.md', '--cwd', source.cwd], /Memory files not found/],
    [['--session', codexId, '--file', 'project:AGENTS.md'], /Select exact memory file IDs or session UUIDs/],
    [['--dry-run'], /Unexpected option/],
  ]) {
    assert.equal(invoke(source, ['export', rejected, ...flags], { status: 1, error }).length, 0);
    assert.equal(existsSync(rejected), false);
  }
  assertBundle(invoke(source, ['export', '-', '--agent', 'codex', '--session', codexId]),
    'sessions', source.cwd, [`codex:${basename(codexSession(source, codexId))}`]);
  const rollout = codexSession(source, codexId);
  const segment = rollout.replace(/\.jsonl$/, `_${unrelatedId}.jsonl`);
  write(segment, readFileSync(rollout));
  assertBundle(invoke(source, ['export', '-', '--agent', 'codex', '--session', codexId]),
    'sessions', source.cwd, [`codex:${basename(rollout)}`, `codex:${basename(segment)}`]);
  write(rollout.replace('03-04-05', '03-04-06'), readFileSync(rollout));
  invoke(source, ['export', rejected, '--agent', 'codex', '--session', codexId], { status: 1, error: /Ambiguous/ });
});

function memoryDatabase(endpoint) {
  const directory = join(endpoint.directory, 'sqlite');
  mkdirSync(directory);
  endpoint.env.CODEX_SQLITE_HOME = directory;
  const path = join(directory, 'memories_1.sqlite');
  const database = new DatabaseSync(path);
  database.exec(`PRAGMA journal_mode = WAL;
    CREATE TABLE stage1_outputs (
    thread_id TEXT PRIMARY KEY, source_updated_at INTEGER NOT NULL, raw_memory TEXT NOT NULL,
    rollout_summary TEXT NOT NULL, generated_at INTEGER NOT NULL, rollout_slug TEXT,
    selected_for_phase2 INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE jobs (label TEXT)`);
  return { database, path };
}

test('Codex project export omits metadata for threads shared with unrelated or unknown projects', context => {
  const { source, destination, codexRecords } = fixture(context);
  const sourceStore = memoryDatabase(source);
  const targetStore = memoryDatabase(destination);
  const sourceInsert = sourceStore.database.prepare('INSERT INTO stage1_outputs VALUES (?, 1, ?, ?, 2, NULL, 0)');
  const validId = claudeId;
  const ids = [codexId, unrelatedId, validId];
  const history = ids.map((session_id, ts) => ({ session_id, ts, text: `Synthetic prompt ${session_id}` }));
  const index = ids.map(id => ({ id, thread_name: `Synthetic title ${id}`, updated_at: timestamp }));
  writeRecords(join(source.codex, 'history.jsonl'), history);
  writeRecords(join(source.codex, 'session_index.jsonl'), index);
  for (const id of ids) {
    writeRecords(codexSession(source, id), [{ type: 'session_meta', payload: { id, cwd: source.cwd } }]);
    sourceInsert.run(id, `Synthetic memory ${id}`, 'Synthetic summary');
  }
  const archived = (endpoint, id) => join(endpoint.codex, 'archived_sessions', basename(codexSession(endpoint, id)));
  writeRecords(archived(source, codexId), codexRecords(source.cwd + '-unrelated'));
  writeRecords(archived(source, unrelatedId), [{ type: 'session_meta', payload: { id: unrelatedId } }]);
  sourceStore.database.close();
  targetStore.database.prepare('INSERT INTO stage1_outputs VALUES (?, 1, ?, ?, 2, NULL, 0)')
    .run(codexId, 'Existing destination memory', 'Existing summary');
  targetStore.database.close();
  const existingHistory = { ...history[0], text: 'Existing destination prompt' };
  const existingIndex = { ...index[0], thread_name: 'Existing destination title' };
  writeRecords(join(destination.codex, 'history.jsonl'), [existingHistory]);
  writeRecords(join(destination.codex, 'session_index.jsonl'), [existingIndex]);
  const sourceFiles = snapshot(source.directory);

  const flags = ['--agent', 'codex', '--cwd', source.cwd];
  const metadataFiles = ['codex:history.jsonl', 'codex:session_index.jsonl', `codex-memory-db:${validId}.json`];
  const input = invoke(source, ['export', '-', ...flags]);
  assertBundle(input, 'project', source.cwd, [
    ...ids.map(id => `codex:${basename(codexSession(source, id))}`), ...metadataFiles, 'project:AGENTS.md',
  ]);
  assert.deepEqual(importBundle(destination, '-', { input }).conflicts, []);
  for (const id of ids) {
    assert.deepEqual(readRecords(codexSession(destination, id)), [{ type: 'session_meta', payload: { id, cwd: destination.cwd } }]);
    assert.equal(existsSync(archived(destination, id)), false);
  }
  assert.deepEqual(readRecords(join(destination.codex, 'history.jsonl')), [existingHistory, history[2]]);
  assert.deepEqual(readRecords(join(destination.codex, 'session_index.jsonl')), [existingIndex, index[2]]);
  const destinationDatabase = new DatabaseSync(targetStore.path, { readOnly: true });
  try {
    const rows = destinationDatabase.prepare('SELECT raw_memory FROM stage1_outputs ORDER BY thread_id').all();
    assert.deepEqual(rows.map(row => row.raw_memory), ['Existing destination memory', `Synthetic memory ${validId}`]);
  } finally { destinationDatabase.close(); }

  const exactMetadata = invoke(source, ['export', '-', ...flags, ...metadataFiles.flatMap(id => ['--file', id])]);
  assertBundle(exactMetadata, 'project', source.cwd, metadataFiles);
  assert.deepEqual(importBundle(destination, '-', { input: exactMetadata }), {
    dryRun: false, installed: 0, ready: 0, identical: 3, conflicts: [],
  });
  for (const id of [codexId, unrelatedId]) {
    assert.equal(invoke(source, ['export', '-', ...flags, '--file', `codex-memory-db:${id}.json`], {
      status: 1, error: /Memory files not found/,
    }).length, 0);
  }
  const file = relative(source.codex, codexSession(source, codexId)).split(sep).join('/');
  assertBundle(invoke(source, ['export', '-', ...flags, '--file', `codex:${file}`]),
    'project', source.cwd, [`codex:${basename(file)}`]);
  assert.deepEqual(snapshot(source.directory), sourceFiles);
});

test('Codex project metadata accounts for an alternate rollout format', { skip: !zlib.zstdCompressSync }, context => {
  const { source, codexRecords } = fixture(context);
  const primary = codexSession(source, codexId);
  const alternate = primary + '.zst';
  const flags = ['--agent', 'codex', '--cwd', source.cwd];
  const args = ['export', '-', ...flags];
  const files = [`codex:${basename(primary)}`, 'project:AGENTS.md'];
  writeRecords(join(source.codex, 'history.jsonl'), [{ session_id: codexId, ts: 1, text: 'Synthetic prompt' }]);
  write(alternate, zlib.zstdCompressSync(readFileSync(primary)));
  assertBundle(invoke(source, args), 'project', source.cwd, [...files, 'codex:history.jsonl']);

  const matchingCompressed = readFileSync(alternate);
  const unrelatedRollout = codexRecords(source.cwd + '-unrelated');
  write(alternate, zlib.zstdCompressSync(Buffer.from(unrelatedRollout.map(record => JSON.stringify(record)).join('\n') + '\n')));
  assertBundle(invoke(source, args), 'project', source.cwd, files);

  write(alternate, matchingCompressed);
  const file = `codex:${relative(source.codex, alternate).split(sep).join('/')}`;
  const compressedFile = `codex:${basename(alternate)}`;
  for (const plainRecords of [unrelatedRollout, [{ type: 'session_meta', payload: { id: codexId } }]]) {
    writeRecords(primary, plainRecords);
    assertBundle(invoke(source, args), 'project', source.cwd, [compressedFile, 'project:AGENTS.md']);
    const inventory = JSON.parse(invoke(source, ['list', ...flags]));
    assert.ok(inventory.files.some(({ id }) => id === file));
    assertBundle(invoke(source, [...args, '--file', file]), 'project', source.cwd, [compressedFile]);
  }
});

test('Codex export reads committed WAL rows without changing source SQLite files', context => {
  const { source, destination } = fixture(context);
  const { database, path } = memoryDatabase(source);
  const targetStore = memoryDatabase(destination);
  targetStore.database.close();
  try {
    database.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    const mainDatabase = readFileSync(path);
    const expected = 'Synthetic memory committed to the WAL';
    database.prepare('INSERT INTO stage1_outputs VALUES (?, 1, ?, ?, 2, NULL, 0)').run(codexId, expected, 'Synthetic summary');
    assert.deepEqual(readFileSync(path), mainDatabase);
    assert.ok(readFileSync(path + '-wal').length > 0);
    const sourceFiles = snapshot(source.directory);
    const input = invoke(source, ['export', '-', '--agent', 'codex', '--session', codexId]);
    assert.deepEqual(snapshot(source.directory), sourceFiles);
    assert.deepEqual(importBundle(destination, '-', { input }).conflicts, []);
    const restored = new DatabaseSync(targetStore.path, { readOnly: true });
    try {
      assert.equal(restored.prepare('SELECT raw_memory FROM stage1_outputs WHERE thread_id = ?').get(codexId)?.raw_memory, expected);
    } finally { restored.close(); }
  } finally { database.close(); }
});

test('dry runs, skipped conflicts, and retries preserve files, history, and Codex SQLite rows', context => {
  const { source, destination, bundle } = fixture(context);
  const sourceStore = memoryDatabase(source);
  const targetStore = memoryDatabase(destination);
  const insert = sourceStore.database.prepare('INSERT INTO stage1_outputs VALUES (?, 1, ?, ?, 2, NULL, 1)');
  insert.run(codexId, 'synthetic Codex memory', 'synthetic summary');
  insert.run(unrelatedId, 'out-of-scope memory', 'out-of-scope summary');
  sourceStore.database.exec("INSERT INTO jobs VALUES ('runtime job')");
  sourceStore.database.close();
  targetStore.database.close();

  const index = { id: codexId, thread_name: 'source title', updated_at: timestamp };
  const codexHistory = { session_id: codexId, ts: 1, text: 'fixture prompt' };
  const claudeHistory = { sessionId: claudeId, project: source.cwd, timestamp: 1, display: 'fixture prompt' };
  writeRecords(join(source.codex, 'session_index.jsonl'), [index]);
  writeRecords(join(source.codex, 'history.jsonl'), [codexHistory, { ...codexHistory, session_id: unrelatedId }]);
  writeRecords(join(source.claude, 'history.jsonl'), [claudeHistory]);
  writeRecords(join(destination.codex, 'session_index.jsonl'), [{ ...index, thread_name: 'destination title' }]);
  writeRecords(join(destination.codex, 'history.jsonl'), [{ ...codexHistory, session_id: unrelatedId }]);
  writeRecords(join(destination.claude, 'history.jsonl'), [{ ...claudeHistory, display: 'existing fixture', project: destination.cwd }]);
  const conflict = join(destination.cwd, 'AGENTS.md');
  write(conflict, '# Existing instruction\n');
  exportProject(source, bundle);
  const before = snapshot(destination.directory);
  const preview = importBundle(destination, bundle, { dryRun: true });
  assert.deepEqual(preview.conflicts, [conflict]);
  assert.equal(preview.installed, 0);
  assert.deepEqual(snapshot(destination.directory), before);
  assert.equal(importBundle(destination, bundle, { status: 2 }).installed, 0);
  assert.deepEqual(snapshot(destination.directory), before);

  const flags = ['import', bundle, '--cwd', destination.cwd, '--skip-conflicts'];
  const imported = JSON.parse(invoke(destination, flags));
  assert.ok(imported.installed > 0);
  assert.deepEqual(imported.conflicts, [conflict]);
  assert.equal(readFileSync(conflict, 'utf8'), '# Existing instruction\n');
  assert.deepEqual(readRecords(join(destination.codex, 'session_index.jsonl')), [{ ...index, thread_name: 'destination title' }]);
  assert.deepEqual(readRecords(join(destination.codex, 'history.jsonl')), [{ ...codexHistory, session_id: unrelatedId }, codexHistory]);
  assert.deepEqual(readRecords(join(destination.claude, 'history.jsonl')), [
    { ...claudeHistory, display: 'existing fixture', project: destination.cwd }, { ...claudeHistory, project: destination.cwd },
  ]);
  const database = new DatabaseSync(targetStore.path, { readOnly: true });
  try {
    const rows = database.prepare('SELECT thread_id, raw_memory, selected_for_phase2 FROM stage1_outputs').all();
    assert.deepEqual(rows.map(row => ({ ...row })), [{ thread_id: codexId, raw_memory: 'synthetic Codex memory', selected_for_phase2: 0 }]);
    assert.equal(database.prepare('SELECT count(*) AS count FROM jobs').get().count, 0);
  } finally { database.close(); }
  const after = snapshot(destination.directory);
  assert.deepEqual(JSON.parse(invoke(destination, flags)).conflicts, [conflict]);
  assert.deepEqual(snapshot(destination.directory), after);

  const writer = new DatabaseSync(targetStore.path);
  try {
    writer.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    writer.prepare('UPDATE stage1_outputs SET raw_memory = ? WHERE thread_id = ?').run('destination edit', codexId);
    const inWal = snapshot(destination.directory);
    assert.deepEqual(importBundle(destination, bundle, { dryRun: true }).conflicts,
      [conflict, `codex-memory-db:${codexId}.json`]);
    assert.deepEqual(snapshot(destination.directory), inWal);
  } finally { writer.close(); }
});

test('legacy SQLite thread references are checked before applying the import', context => {
  const { source, destination, bundle } = fixture(context);
  const sourceStore = memoryDatabase(source);
  sourceStore.database.prepare('INSERT INTO stage1_outputs VALUES (?, 1, ?, ?, 2, NULL, 0)').run(codexId, 'raw', 'summary');
  sourceStore.database.close();
  const target = join(destination.codex, 'state_1.sqlite');
  const legacy = new DatabaseSync(target);
  legacy.exec(`CREATE TABLE threads (id TEXT PRIMARY KEY);
    CREATE TABLE stage1_outputs (
      thread_id TEXT PRIMARY KEY REFERENCES threads(id), source_updated_at INTEGER NOT NULL,
      raw_memory TEXT NOT NULL, rollout_summary TEXT NOT NULL, generated_at INTEGER NOT NULL);`);
  legacy.close();
  exportProject(source, bundle);
  const before = snapshot(destination.directory);
  assert.deepEqual(importBundle(destination, bundle, { status: 2 }).conflicts,
    [`codex-memory-db:${codexId}.json (thread is not indexed on the destination)`]);
  assert.deepEqual(snapshot(destination.directory), before);
  invoke(destination, ['import', bundle, '--cwd', destination.cwd, '--skip-conflicts']);
  assert.ok(existsSync(codexSession(destination, codexId)));
  const indexed = new DatabaseSync(target);
  indexed.prepare('INSERT INTO threads VALUES (?)').run(codexId);
  indexed.close();
  assert.equal(importBundle(destination, bundle).installed, 1);
  assert.equal(importBundle(destination, bundle).installed, 0);
});

test('relocation of multiple projects requires a source base and only rebases that subtree', context => {
  const { source, destination } = fixture(context);
  const bytes = invoke(source, ['export', '-', '--session', claudeId, '--session', unrelatedId]);
  assert.equal(JSON.parse(invoke(source, ['inspect', '-'], { input: bytes })).sourceCwd, undefined);
  const before = snapshot(destination.directory);
  invoke(destination, ['import', '-', '--cwd', destination.cwd], { status: 1, input: bytes, error: /Supply fromCwd/ });
  assert.deepEqual(snapshot(destination.directory), before);
  invoke(destination, ['import', '-', '--cwd', destination.cwd, '--from-cwd', source.cwd], { input: bytes });
  assert.equal(readRecords(join(claudeProject(destination), `${claudeId}.jsonl`))[0].cwd, destination.cwd);
  assert.equal(readRecords(codexSession(destination, unrelatedId))[0].payload.cwd, source.cwd + '-unrelated');
});

test('whole-store Claude imports can override one memory directory without relocating sessions', context => {
  const { source, destination } = fixture(context);
  const projectDir = basename(claudeProject(source));
  const otherProject = `${projectDir}-unrelated`;
  const otherMemory = '# Unrelated project memory\n';
  write(join(source.claude, 'projects', otherProject, 'memory', 'MEMORY.md'), otherMemory);
  const custom = join(destination.directory, 'custom-memory');
  const flags = ['import', '-', '--claude-memory-dir', custom];

  const unanchored = invoke(source, ['export', '-', '--scope', 'all', '--agent', 'claude']);
  const before = snapshot(destination.directory);
  invoke(destination, flags, { input: unanchored, status: 1, error: /Select one Claude memory project/ });
  assert.deepEqual(snapshot(destination.directory), before);

  const anchored = invoke(source, ['export', '-', '--scope', 'all', '--agent', 'claude', '--cwd', source.cwd]);
  invoke(destination, flags, { input: anchored });
  const project = join(destination.claude, 'projects', projectDir);
  assert.equal(readFileSync(join(custom, 'MEMORY.md'), 'utf8'), memory);
  assert.equal(existsSync(join(project, 'memory')), false);
  assert.equal(readRecords(join(project, `${claudeId}.jsonl`))[0].cwd, source.cwd);
  assert.equal(readFileSync(join(destination.claude, 'projects', otherProject, 'memory', 'MEMORY.md'), 'utf8'), otherMemory);

  const selected = invoke(source, ['export', '-', '--scope', 'all', '--agent', 'claude',
    '--file', `claude:projects/${projectDir}/memory/MEMORY.md`]);
  assert.equal(JSON.parse(invoke(destination, flags, { input: selected })).identical, 1);
});

test('a Claude memory override follows the Git checkout root of a nested source directory', context => {
  const { source, destination } = fixture(context);
  source.env.PATH = process.env.PATH;
  source.env.GIT_CONFIG_NOSYSTEM = '1';
  const git = spawnSync('git', ['init', '--quiet', '--template='], { cwd: source.cwd, env: source.env });
  assert.ifError(git.error);
  assert.equal(git.status, 0, git.stderr?.toString());
  const nested = join(source.cwd, 'nested');
  mkdirSync(nested);
  const otherProject = basename(claudeProject({ ...source, cwd: nested + '-unrelated' }));
  write(join(source.claude, 'projects', otherProject, 'memory', 'MEMORY.md'), '# Unrelated checkout\n');
  const input = invoke(source, ['export', '-', '--scope', 'all', '--agent', 'claude', '--cwd', nested]);
  const custom = join(destination.directory, 'custom-memory');
  invoke(destination, ['import', '-', '--claude-memory-dir', custom], { input });
  const native = join(destination.claude, 'projects', basename(claudeProject(source)));
  assert.equal(readFileSync(join(custom, 'MEMORY.md'), 'utf8'), memory);
  assert.equal(existsSync(join(native, 'memory')), false);
  assert.equal(readRecords(join(native, `${claudeId}.jsonl`))[0].cwd, source.cwd);
  assert.equal(readFileSync(join(destination.claude, 'projects', otherProject, 'memory', 'MEMORY.md'), 'utf8'), '# Unrelated checkout\n');

  const [header, ...records] = zlib.gunzipSync(input).toString('utf8').trimEnd().split('\n');
  const legacyHeader = JSON.parse(header);
  delete legacyHeader.sourceClaudeMemoryProject;
  const legacy = zlib.gzipSync([JSON.stringify(legacyHeader), ...records].join('\n') + '\n');
  assert.equal(JSON.parse(invoke(destination, ['import', '-', '--claude-memory-dir', custom], { input: legacy })).identical, 3);
});

test('malformed, unsafe, duplicate, and overlapping bundles fail before installation', context => {
  const { source, destination } = fixture(context);
  const input = invoke(source, ['export', '-', '--cwd', source.cwd]);
  const header = { format: 'agent-hive-memory', version: 1, scope: 'project', sourceCwd: source.cwd };
  const build = (metadata, paths, area = 'project') => zlib.gzipSync([metadata, ...paths.flatMap(path => [
    { file: { area, path } }, { end: true },
  ]), { files: paths.length }].map(record => JSON.stringify(record)).join('\n') + '\n');
  const rollout = relative(source.codex, codexSession(source, codexId)).split(sep).join('/');
  const otherRollout = basename(codexSession(source, unrelatedId));
  const before = snapshot(destination.directory);
  for (const [bytes, error] of [
    [input.subarray(0, input.length - 5), /unexpected end/i],
    [build({ ...header, version: 2 }, []), /Unsupported/],
    [build(header, ['AGENTS.md', '../AGENTS.md']), /Invalid memory bundle file entry/],
    [build(header, ['AGENTS.md', 'AGENTS.md']), /Duplicate/],
    [build(header, ['AGENTS.md', 'AGENTS.md/AGENTS.md']), /overlapping paths/],
    [build(header, [rollout, rollout + '.zst'], 'codex'), /same Codex rollout/],
    [build(header, [rollout + '.zst', rollout], 'codex'), /same Codex rollout/],
    [build(header, [rollout, `${rollout}.zst/${otherRollout}`], 'codex'), /overlapping paths/],
    [build(header, [rollout, `archived_sessions/${basename(rollout)}`], 'codex'), /same Codex session UUID/],
  ]) {
    invoke(destination, ['import', '-', '--cwd', destination.cwd], { status: 1, input: bytes, error });
    assert.deepEqual(snapshot(destination.directory), before);
  }
});

test('a destination Codex rollout blocks an import of the alternate format', { skip: !zlib.zstdCompressSync }, async context => {
  for (const suffix of ['', '.zst']) {
    await context.test(suffix ? 'compressed import, plain destination' : 'plain import, compressed destination', scenario => {
      const { source, destination } = fixture(scenario);
      const incoming = codexSession(source, codexId);
      const target = codexSession(destination, codexId);
      if (suffix) {
        write(incoming + suffix, zlib.zstdCompressSync(readFileSync(incoming)));
        rmSync(incoming);
      }
      const existing = suffix ? target : target + '.zst';
      const data = Buffer.from(JSON.stringify({ type: 'session_meta', payload: { id: codexId, cwd: destination.cwd } }) + '\n' +
        JSON.stringify({ type: 'response_item', payload: { content: 'Destination transcript' } }) + '\n');
      write(existing, suffix ? data : zlib.zstdCompressSync(data));
      const before = snapshot(destination.directory);
      const bytes = invoke(source, ['export', '-', '--cwd', source.cwd]);
      const flags = ['import', '-', '--cwd', destination.cwd];
      const preview = JSON.parse(invoke(destination, [...flags, '--dry-run'], { input: bytes }));
      assert.deepEqual(preview, { dryRun: true, installed: 0, ready: 3, identical: 0, conflicts: [existing] });
      const blocked = JSON.parse(invoke(destination, flags, { input: bytes, status: 2 }));
      assert.equal(blocked.installed, 0);
      assert.deepEqual(blocked.conflicts, [existing]);
      assert.deepEqual(snapshot(destination.directory), before);

      const skip = [...flags, '--skip-conflicts'];
      assert.deepEqual(JSON.parse(invoke(destination, skip, { input: bytes })), {
        dryRun: false, installed: 3, ready: 0, identical: 0, conflicts: [existing],
      });
      assert.deepEqual(JSON.parse(invoke(destination, skip, { input: bytes })), {
        dryRun: false, installed: 0, ready: 0, identical: 3, conflicts: [existing],
      });
      assert.equal(existsSync(target + suffix), false);
      assert.deepEqual(suffix ? readFileSync(existing) : zlib.zstdDecompressSync(readFileSync(existing)), data);
    });
  }
});

test('Codex import preserves an existing session UUID across active and archived layouts', async context => {
  for (const archiveSource of [false, true]) {
    await context.test(archiveSource ? 'archived to active destination' : 'active to archived destination', scenario => {
      const { source, destination, codexRecords } = fixture(scenario);
      const incoming = codexSession(source, codexId);
      const active = codexSession(destination, codexId);
      const archived = endpoint => join(endpoint.codex, 'archived_sessions', basename(incoming));
      if (archiveSource) {
        write(archived(source), readFileSync(incoming));
        rmSync(incoming);
      }
      const existing = archiveSource ? active : archived(destination);
      const newPath = archiveSource ? archived(destination) : active;
      writeRecords(existing, codexRecords(destination.cwd));
      const before = snapshot(destination.directory);
      const input = invoke(source, ['export', '-', '--cwd', source.cwd]);
      const flags = ['import', '-', '--cwd', destination.cwd];
      const preview = JSON.parse(invoke(destination, [...flags, '--dry-run'], { input }));
      assert.deepEqual(preview, { dryRun: true, installed: 0, ready: 3, identical: 0, conflicts: [existing] });
      const blocked = JSON.parse(invoke(destination, flags, { input, status: 2 }));
      assert.deepEqual(blocked.conflicts, [existing]);
      assert.deepEqual(snapshot(destination.directory), before);
      const skipped = JSON.parse(invoke(destination, [...flags, '--skip-conflicts'], { input }));
      assert.deepEqual(skipped, { dryRun: false, installed: 3, ready: 0, identical: 0, conflicts: [existing] });
      assert.equal(existsSync(newPath), false);
      assert.deepEqual(readRecords(existing), codexRecords(destination.cwd));
      assert.deepEqual(JSON.parse(invoke(destination, ['list', '--agent', 'codex', '--session', codexId])).sessions.map(({ archived }) => archived),
        [!archiveSource]);
    });
  }
});

test('Codex export rejects duplicate continuation UUIDs before writing output', context => {
  const { source, destination, bundle } = fixture(context);
  const primary = codexSession(source, codexId);
  const first = primary.replace(/\.jsonl$/, `_${unrelatedId}.jsonl`);
  const second = first.replace('03-04-05', '03-04-06');
  for (const path of [first, second]) write(path, readFileSync(primary));
  const before = snapshot(source.directory);
  const flags = ['--agent', 'codex', '--session', codexId];
  const error = new RegExp(`Ambiguous rollouts for the same Codex session UUID ${codexId}: .*03-04-05-.*03-04-06-`);
  for (const output of [bundle, '-']) {
    assert.equal(invoke(source, ['export', output, ...flags], { status: 1, error }).length, 0);
  }
  assert.equal(existsSync(bundle), false);
  assert.equal(invoke(source, ['transfer', 'test-host', ...flags], { status: 1, error }).length, 0);

  const { files } = JSON.parse(invoke(source, ['list', ...flags]));
  for (const path of [first, second]) {
    const id = `codex:${relative(source.codex, path).split(sep).join('/')}`;
    assert.ok(files.some(file => file.id === id));
    const input = invoke(source, ['export', '-', '--agent', 'codex', '--cwd', source.cwd, '--file', id]);
    assertBundle(input, 'project', source.cwd, [`codex:${basename(path)}`]);
    assert.deepEqual(importBundle(destination, '-', { input, dryRun: true }), {
      dryRun: true, installed: 0, ready: 1, identical: 0, conflicts: [],
    });
  }
  assert.deepEqual(snapshot(source.directory), before);
});

test('Codex import adds distinct continuations to the matching active session', context => {
  const { source, destination, codexRecords } = fixture(context);
  const continuation = (endpoint, id) => codexSession(endpoint, codexId).replace(/\.jsonl$/, `_${id}.jsonl`);
  const segments = [unrelatedId, claudeId];
  for (const id of segments) writeRecords(continuation(source, id), codexRecords(source.cwd));
  writeRecords(codexSession(destination, codexId), codexRecords(destination.cwd));
  const before = snapshot(source.directory);
  const input = invoke(source, ['export', '-', '--session', codexId]);
  const result = JSON.parse(invoke(destination, ['import', '-', '--cwd', destination.cwd], { input }));
  assert.deepEqual(result, { dryRun: false, installed: 2, ready: 0, identical: 1, conflicts: [] });
  for (const id of segments) assert.deepEqual(readRecords(continuation(destination, id)), codexRecords(destination.cwd));
  assert.deepEqual(readRecords(codexSession(destination, codexId)), codexRecords(destination.cwd));
  assert.deepEqual(snapshot(source.directory), before);
});

test('compressed Codex rollouts keep their native format during relocation', { skip: !zlib.zstdCompressSync }, context => {
  const { source, destination, codexRecords } = fixture(context);
  const plain = codexSession(source, codexId);
  write(plain + '.zst', zlib.zstdCompressSync(readFileSync(plain)));
  rmSync(plain);
  const bytes = invoke(source, ['export', '-', '--session', codexId]);
  invoke(destination, ['import', '-', '--cwd', destination.cwd], { input: bytes });
  const restored = zlib.zstdDecompressSync(readFileSync(codexSession(destination, codexId) + '.zst'));
  assert.deepEqual(restored.toString('utf8').trimEnd().split('\n').map(JSON.parse), codexRecords(destination.cwd));
});

test('MCP uses the same inventory, export, inspection, and import contract', context => {
  const { source, destination, bundle } = fixture(context);
  const call = (endpoint, requests) => {
    const input = requests.map(([name, args], id) => JSON.stringify({
      jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args },
    })).join('\n') + '\n';
    const result = spawnSync(process.execPath, [cli, 'mcp', '--cwd', endpoint.cwd], {
      cwd: endpoint.env.HOME, env: endpoint.env, input, encoding: 'utf8', timeout: 15_000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trimEnd().split('\n').map((line, id) => {
      const reply = JSON.parse(line);
      assert.equal(reply.id, id);
      return reply.result;
    });
  };
  const [inventory, exported, inspected, invalid] = call(source, [
    ['memory_list', {}],
    ['memory_export', { bundle: relative(source.cwd, bundle), files: ['project:AGENTS.md'] }],
    ['memory_inspect', { bundle }],
    ['memory_inspect', { bundle, dryRun: true }],
  ]);
  assert.ok(inventory.structuredContent.files.some(({ id }) => id === 'project:AGENTS.md'));
  assert.equal(exported.structuredContent.files, 1);
  assert.deepEqual(inspected.structuredContent.files.map(file => file.path), ['AGENTS.md']);
  assert.equal(invalid.isError, true);
  const [preview, imported] = call(destination, [
    ['memory_import', { bundle, dryRun: true }], ['memory_import', { bundle }],
  ]);
  assert.equal(preview.structuredContent.ready, 1);
  assert.equal(imported.structuredContent.installed, 1);
  assert.equal(readFileSync(join(destination.cwd, 'AGENTS.md'), 'utf8'), instructions);
});

test('SSH streams a bundle to a local test double and reports remote status', { skip: process.platform === 'win32' }, context => {
  const { source, destination } = fixture(context);
  const quote = value => "'" + value.replaceAll("'", "'\\''") + "'";
  const remoteCwd = join(destination.directory, "some project's $destination");
  const remoteMemory = join(destination.directory, "it's custom memory");
  mkdirSync(remoteCwd);
  const bin = join(source.directory, 'bin');
  const remoteBin = join(destination.directory, 'bin');
  const mock = join(bin, 'ssh');
  const remoteCli = join(remoteBin, 'agent-hive');
  write(remoteCli, `#!/bin/sh\nexec ${quote(process.execPath)} ${quote(cli)} "$@"\n`);
  chmodSync(remoteCli, 0o700);
  const script = join(bin, 'ssh-fixture.mjs');
  write(script, `
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const args = process.argv.slice(2);
assert.deepEqual(args.slice(0, -1), ['-T', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', 'fixture@example.test']);
if (process.env.FIXTURE_SSH_FAIL) {
  console.error('fixture connection failed');
  process.exit(42);
}
const env = ${JSON.stringify({ ...destination.env, PATH: remoteBin })};
const result = spawnSync('/bin/sh', ['-c', args.at(-1)], { env, stdio: 'inherit' });
process.exit(result.status ?? 99);
`);
  write(mock, `#!/bin/sh\nexec ${quote(process.execPath)} ${quote(script)} "$@"\n`);
  chmodSync(mock, 0o700);
  source.env.PATH = bin;
  const flags = ['transfer', 'fixture@example.test', '--cwd', source.cwd,
    '--to-cwd', remoteCwd, '--to-claude-memory-dir', remoteMemory];
  const preview = JSON.parse(invoke(source, [...flags, '--dry-run']));
  assert.equal(preview.destination.ready, 4);
  assert.deepEqual(readdirSync(remoteCwd), []);
  const result = JSON.parse(invoke(source, flags));
  assert.equal(result.destination.installed, 4);
  assert.equal(readFileSync(join(remoteMemory, 'MEMORY.md'), 'utf8'), memory);
  const target = join(remoteCwd, 'AGENTS.md');
  write(target, '# Conflict\n');
  assert.deepEqual(JSON.parse(invoke(source, flags, { status: 2 })).destination.conflicts, [target]);
  assert.equal(readFileSync(target, 'utf8'), '# Conflict\n');
  source.env.FIXTURE_SSH_FAIL = '1';
  assert.equal(invoke(source, flags, { status: 1, error: /fixture connection failed/ }).length, 0);
});
