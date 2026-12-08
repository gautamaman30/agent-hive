import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { basename } from 'node:path';
import { getRun, listRuns } from './store.js';

export function dashboardHandler(expectedHost: () => string, directory?: string) {
  const assets = new Map([
    ['/', { file: 'index.html', type: 'text/html' }],
    ['/app.js', { file: 'app.js', type: 'text/javascript' }],
    ['/style.css', { file: 'style.css', type: 'text/css' }],
  ]);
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
      const asset = assets.get(path);
      if (asset) {
        response.setHeader('Content-Type', `${asset.type}; charset=utf-8`);
        response.end(readFileSync(new URL(`../ui/${asset.file}`, import.meta.url)));
        return;
      }
      if (path === '/api/runs' || path.startsWith('/api/runs/')) {
        const data = path === '/api/runs'
          ? listRuns(directory).map(({ id, objective, status, stage, provider, updatedAt, cwd, attempts, events }) => ({
            id, objective, status, stage, provider, updatedAt,
            cwdName: basename(cwd ?? ''), startedAt: events?.[0]?.at ?? updatedAt, attempts: attempts ?? 0,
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
