import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { lockProject } from '../dist/store.js';

const processModule = new URL('../dist/process.js', import.meta.url).href;
const storeModule = new URL('../dist/store.js', import.meta.url).href;

for (const mode of ['exit', 'stop', 'timeout', 'crash']) {
  test('lease handoff drains a grandchild on ' + mode, async context => {
    const cwd = mkdtempSync(join(tmpdir(), 'hive-tree-'));
    context.after(() => rmSync(cwd, { recursive: true, force: true }));
    const lock = join(cwd, 'project.sqlite');
    writeFileSync(join(cwd, 'writer.cjs'), `
      const fs = require('node:fs');
      const timer = setInterval(() => {
        if (fs.existsSync('gate')) {
          fs.writeFileSync('target', 'stale');
          clearInterval(timer);
        }
      }, 10);
      setTimeout(() => process.exit(), 30000).unref();
      fs.writeFileSync('pid', String(process.pid));
      fs.writeFileSync('ready', '');
    `);
    writeFileSync(join(cwd, 'provider.cjs'), `
      require('node:child_process').spawn(process.execPath, ['writer.cjs'], {stdio:'ignore'}).unref();
      setInterval(() => { if (require('node:fs').existsSync('exit')) process.exit(7); }, 10);
    `);
    const timeoutMs = mode === 'timeout' ? (process.platform === 'win32' ? 10000 : 2000) : 30000;
    const coordinator = spawn(process.execPath, ['--input-type=module', '-e', `
      import { runCommand } from ${JSON.stringify(processModule)};
      import { lockProject } from ${JSON.stringify(storeModule)};
      import { existsSync } from 'node:fs';
      const release = await lockProject('project.sqlite');
      const abort = new AbortController();
      const poll = setInterval(() => { if (existsSync('stop')) abort.abort(new Error('explicit stop')); }, 10);
      try {
        const result = await runCommand([process.execPath, 'provider.cjs'], {
          cwd: process.cwd(), projectLock: 'project.sqlite', signal: abort.signal, timeoutMs: ${timeoutMs},
        });
        if (${JSON.stringify(mode)} !== 'exit' || result.code !== 7) throw Error('unexpected result ' + JSON.stringify(result));
      } catch (error) {
        const expected = ${JSON.stringify(mode === 'timeout' ? 'timed out' : mode === 'stop' ? 'explicit stop' : '')};
        if (!expected || !error.message.includes(expected)) throw error;
      } finally { clearInterval(poll); release(); }
    `], { cwd, stdio: 'ignore' });
    const ended = new Promise(resolve => coordinator.once('exit', resolve));
    context.after(() => coordinator.kill());
    const deadline = Date.now() + 25000;
    while (!existsSync(join(cwd, 'ready')) && Date.now() < deadline && coordinator.exitCode === null) await wait(10);
    assert.ok(existsSync(join(cwd, 'ready')), 'grandchild armed its pending write');
    const pid = Number(readFileSync(join(cwd, 'pid'), 'utf8'));
    context.after(() => { try { process.kill(pid, 'SIGKILL'); } catch {} });
    if (mode === 'crash') coordinator.kill('SIGKILL');
    if (mode === 'exit' || mode === 'stop') writeFileSync(join(cwd, mode), '');
    let release;
    while (!release && Date.now() < deadline) {
      try { release = await lockProject(lock); }
      catch (error) { assert.match(error.message, /already using/); await wait(10); }
    }
    assert.ok(release, 'successor acquired lease');
    try {
      let alive = true;
      try { process.kill(pid, 0); } catch (error) { assert.equal(error.code, 'ESRCH'); alive = false; }
      writeFileSync(join(cwd, 'target'), 'successor');
      writeFileSync(join(cwd, 'gate'), '');
      await wait(200);
      assert.equal(readFileSync(join(cwd, 'target'), 'utf8'), 'successor');
      assert.equal(alive, false, 'grandchild already exited at handoff');
    } finally { release(); }
    const code = await ended;
    if (mode !== 'crash') assert.equal(code, 0);
  });
}
