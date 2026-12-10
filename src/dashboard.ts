import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { basename, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resumeBackground, startBackground } from './background.js';
import { createRun } from './engine.js';
import { getRun, listRuns, stopRun } from './store.js';
import { runTitle } from './title.js';

const ui = new URL('../ui/', import.meta.url);
const types: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
// Lowercase path segments with a known extension: no dotfiles, traversal, backslashes or encoded characters.
const SAFE_ASSET = /^[a-z0-9-]+(\/[a-z0-9-]+)*\.(html|js|css)$/;
const RUN_ACTION = /^\/api\/runs\/([0-9a-f-]{36})\/(stop|resume|restart)$/;

function sendJson(response: ServerResponse, data: unknown, status = 200) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(data));
}

async function actOnRun(id: string, action: string, response: ServerResponse, directory?: string) {
  try {
    if (action === 'stop') {
      sendJson(response, stopRun(id, directory));
      return;
    }
    if (action === 'resume') {
      sendJson(response, await resumeBackground(id, directory));
      return;
    }
    const original = getRun(id, directory);
    if (original.status === 'running' || original.status === 'queued') {
      sendJson(response, { error: 'Stop the active run before running it again.' }, 409);
      return;
    }
    const run = await createRun({
      objective: original.objective, cwd: original.cwd, provider: original.provider,
      maxEngineers: original.maxEngineers, maxAttempts: Math.min(original.maxAttempts, 10),
      checks: original.discoverChecks ? undefined : original.checks, factoryDirectory: directory,
    });
    await startBackground(run.id, directory);
    sendJson(response, { id: run.id, status: run.status }, 202);
  } catch (error) {
    const missing = (error as NodeJS.ErrnoException).code === 'ENOENT';
    sendJson(response, { error: (error as Error).message }, missing ? 404 : 500);
  }
}

/** Regular files under ui/ that may be served, as URL paths relative to ui/. */
export function dashboardAssets(): Set<string> {
  const root = fileURLToPath(ui);
  const assets = new Set<string>();
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue; // symlinks and directories are never served
    const path = [...relative(root, entry.parentPath).split(sep).filter(Boolean), entry.name].join('/');
    if (SAFE_ASSET.test(path)) assets.add(path);
  }
  return assets;
}

export function dashboardHandler(expectedHost: () => string, directory?: string) {
  const assets = dashboardAssets();
  return (request: IncomingMessage, response: ServerResponse) => {
    if (request.headers.host !== expectedHost() ||
      request.headers['sec-fetch-site'] === 'cross-site') {
      response.writeHead(403).end();
      return;
    }
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
    const path = request.url?.split('?')[0] ?? '';
    const action = RUN_ACTION.exec(path);
    if (action) {
      if (request.method !== 'POST') { response.writeHead(405).end(); return; }
      if (request.headers.origin !== `http://${expectedHost()}`) { response.writeHead(403).end(); return; }
      return actOnRun(action[1], action[2], response, directory);
    }
    if (request.method !== 'GET') { response.writeHead(405).end(); return; }
    try {
      const asset = path === '/' ? 'index.html' : path.slice(1);
      if (path.startsWith('/') && assets.has(asset)) {
        response.setHeader('Content-Type', `${types[asset.slice(asset.lastIndexOf('.') + 1)]}; charset=utf-8`);
        response.end(readFileSync(new URL(asset, ui)));
        return;
      }
      if (path === '/api/runs' || path.startsWith('/api/runs/')) {
        const data = path === '/api/runs'
          ? listRuns(directory).map(({ id, objective, status, stage, provider, updatedAt, cwd, attempts, events, sessions }) => ({
            id, objective, title: runTitle(objective), status, stage, provider, updatedAt,
            cwdName: basename(cwd ?? ''), startedAt: events?.[0]?.at ?? updatedAt, attempts: attempts ?? 0,
            sessionCount: sessions?.length ?? 0,
          }))
          : getRun(path.slice('/api/runs/'.length), directory);
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        response.end(JSON.stringify(data));
        return;
      }
      response.writeHead(404).end();
    } catch (error) {
      response.writeHead((error as NodeJS.ErrnoException).code === 'ENOENT' ? 404 : 500).end();
    }
  };
}

export async function serveDashboard(port: number, directory?: string) {
  const host = '127.0.0.1';
  let binding = '';
  const server = createServer(dashboardHandler(() => binding, directory));
  return new Promise<{ url: string; close: () => void }>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const address = server.address();
      if (address && typeof address === 'object') {
        binding = `${host}:${address.port}`;
        resolve({ url: `http://${binding}`, close: () => server.close() });
      }
    });
  });
}
