import assert from 'node:assert/strict';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { collectChanges, integrate, prepareWorkspace } from '../dist/workstreams.js';

for (const operation of ['create', 'replace', 'delete']) {
  test('integration preserves a concurrent edit at ' + operation, async context => {
    const root = fs.mkdtempSync(join(tmpdir(), 'hive-integration-'));
    context.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const cwd = join(root, 'project');
    const data = join(root, 'data');
    fs.mkdirSync(cwd);
    fs.mkdirSync(data);
    const target = join(cwd, 'owned');
    if (operation !== 'create') fs.writeFileSync(target, 'original');
    const { workspace, baseline } = await prepareWorkspace(cwd, cwd, data, randomUUID(), new AbortController().signal);
    const stream = { workspace, ownedPaths: ['owned'] };
    if (operation === 'delete') fs.unlinkSync(join(workspace, 'owned'));
    else fs.writeFileSync(join(workspace, 'owned'), 'implementation');
    const receipt = { stagingId: randomUUID(), changes: collectChanges(stream, baseline) };

    // Interleave exactly at the mutating syscall, after all conflict checks.
    const method = operation === 'create' ? 'linkSync' : 'renameSync';
    const original = fs[method];
    let injected = false;
    context.mock.method(fs, method, (from, to) => {
      if (!injected && (operation === 'create' ? to : from) === target) {
        fs.writeFileSync(target, 'user edit');
        injected = true;
      }
      return original(from, to);
    });
    syncBuiltinESMExports();
    try {
      assert.throws(() => integrate(cwd, stream, receipt, data, () => {}), /Integration conflict/);
      assert.equal(injected, true);
      assert.equal(fs.readFileSync(target, 'utf8'), 'user edit');
      assert.throws(() => integrate(cwd, stream, receipt, data, () => {}), /Integration conflict/);
      assert.equal(fs.readFileSync(target, 'utf8'), 'user edit');
    } finally {
      context.mock.restoreAll();
      syncBuiltinESMExports();
    }
  });
}

test('receipt validation protects the run directory through filesystem aliases', async context => {
  const root = fs.mkdtempSync(join(tmpdir(), 'hive-protected-'));
  context.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const data = join(root, 'runs');
  fs.mkdirSync(data);
  const runId = randomUUID();
  const { workspace, baseline } = await prepareWorkspace(root, root, data, runId, new AbortController().signal);
  context.after(() => fs.rmSync(workspace, { recursive: true, force: true }));
  const aliases = ['runs'];
  if (fs.existsSync(join(root, 'RUNS'))) aliases.push('RUNS');
  for (const alias of aliases) {
    fs.mkdirSync(join(workspace, alias), { recursive: true });
    fs.writeFileSync(join(workspace, alias, 'extra'), 'private writer');
    const stream = { workspace, ownedPaths: [alias] };
    const receipt = { stagingId: randomUUID(), changes: collectChanges(stream, baseline) };
    assert.throws(() => integrate(root, stream, receipt, data, () => {}), /Run directory edit/);
    assert.deepEqual(fs.readdirSync(data), []);
    fs.rmSync(join(workspace, alias), { recursive: true });
  }
});
