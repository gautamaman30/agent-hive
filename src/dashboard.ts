import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { basename, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getRun, listRuns } from './store.js';
import { runTitle } from './title.js';

const ui = new URL('../ui/', import.meta.url);
const types: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
// Lowercase path segments with a known extension: no dotfiles, traversal, backslashes or encoded characters.
const SAFE_ASSET = /^[a-z0-9-]+(\/[a-z0-9-]+)*\.(html|js|css)$/;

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
    if (request.method !== 'GET') { response.writeHead(405).end(); return; }

    const path = request.url?.split('?')[0] ?? '';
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
