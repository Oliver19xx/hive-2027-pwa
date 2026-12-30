import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore, normalizeCode } from './store.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');
const DEFAULT_DIST = join(ROOT_DIR, 'dist');
const DEFAULT_DATA = join(ROOT_DIR, 'server', 'data', 'groups.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 1_000_000) {
        const err = new Error('Payload zu groß.');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) {
        resolveBody({});
        return;
      }
      try {
        resolveBody(JSON.parse(raw));
      } catch {
        const err = new Error('Ungültiges JSON.');
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export function createAppServer({
  dataFile = process.env.HIVE_DATA_FILE || DEFAULT_DATA,
  distDir = process.env.HIVE_DIST_DIR || DEFAULT_DIST,
} = {}) {
  const store = createStore(dataFile);
  /** @type {Map<string, Set<import('node:http').ServerResponse>>} */
  const sseClients = new Map();

  function broadcast(code, snapshot) {
    const normalized = normalizeCode(code);
    const clients = sseClients.get(normalized);
    if (!clients || clients.size === 0) return;
    const frame = `event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`;
    for (const res of clients) {
      try {
        res.write(frame);
      } catch {
        clients.delete(res);
      }
    }
  }

  function addSseClient(code, res) {
    const normalized = normalizeCode(code);
    let clients = sseClients.get(normalized);
    if (!clients) {
      clients = new Set();
      sseClients.set(normalized, clients);
    }
    clients.add(res);
    return () => {
      clients.delete(res);
      if (clients.size === 0) sseClients.delete(normalized);
    };
  }

  function serveStatic(req, res, pathname) {
    if (!existsSync(distDir)) {
      sendJson(res, 404, { error: 'Frontend-Build (dist/) nicht gefunden. Bitte zuerst npm run build ausführen.' });
      return;
    }

    const safePath = pathname === '/' ? '/index.html' : pathname;
    const candidate = resolve(distDir, `.${safePath}`);
    if (!candidate.startsWith(resolve(distDir))) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    let filePath = candidate;
    if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
      filePath = join(distDir, 'index.html');
    }

    const ext = extname(filePath);
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const isImmutable = filePath.includes('/assets/');
    const isSw = filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js') || filePath.endsWith('.webmanifest');

    const headers = {
      'Content-Type': mime,
      'Cache-Control': isSw
        ? 'no-cache'
        : isImmutable
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=300',
    };

    const content = readFileSync(filePath);
    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
    } else {
      res.end(content);
    }
  }

  const server = createServer(async (req, res) => {
    const method = req.method || 'GET';
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      res.end();
      return;
    }

    try {
      // Health check
      if (pathname === '/api/health' && method === 'GET') {
        sendJson(res, 200, { ok: true, service: 'hive-2027-sync', time: new Date().toISOString() });
        return;
      }

      // Create group
      if (pathname === '/api/groups' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.createGroup({ name: body.name, nickname: body.nickname });
        sendJson(res, 201, result);
        return;
      }

      // Match /api/groups/:code/...
      const groupMatch = pathname.match(/^\/api\/groups\/([A-Za-z0-9]+)(?:\/(join|picks|events|batch))?$/);
      if (groupMatch) {
        const code = normalizeCode(groupMatch[1]);
        const sub = groupMatch[2] || '';

        if (!sub && method === 'GET') {
          const snapshot = store.getSnapshot(code);
          if (!snapshot) {
            sendJson(res, 404, { error: `Gruppe "${code}" wurde nicht gefunden.` });
            return;
          }
          sendJson(res, 200, snapshot);
          return;
        }

        if (sub === 'join' && method === 'POST') {
          const body = await readJsonBody(req);
          const result = store.joinGroup({
            code,
            nickname: body.nickname,
            memberId: body.memberId,
          });
          broadcast(code, result.snapshot);
          sendJson(res, 200, result);
          return;
        }

        if (sub === 'picks' && (method === 'PUT' || method === 'POST')) {
          const body = await readJsonBody(req);
          const snapshot = store.upsertPick({
            code,
            memberId: body.memberId,
            artistId: body.artistId,
            status: body.status ?? null,
          });
          broadcast(code, snapshot);
          sendJson(res, 200, snapshot);
          return;
        }

        if (sub === 'batch' && method === 'POST') {
          const body = await readJsonBody(req);
          const snapshot = store.importBatchPicks({
            code,
            memberId: body.memberId,
            picks: body.picks,
          });
          broadcast(code, snapshot);
          sendJson(res, 200, snapshot);
          return;
        }

        if (sub === 'events' && method === 'GET') {
          const snapshot = store.getSnapshot(code);
          if (!snapshot) {
            sendJson(res, 404, { error: `Gruppe "${code}" wurde nicht gefunden.` });
            return;
          }
          res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'Access-Control-Allow-Origin': '*',
            'X-Accel-Buffering': 'no',
          });
          res.write(`event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`);

          const remove = addSseClient(code, res);
          const heartbeat = setInterval(() => {
            try {
              res.write(': ping\n\n');
            } catch {
              clearInterval(heartbeat);
              remove();
            }
          }, 25_000);

          req.on('close', () => {
            clearInterval(heartbeat);
            remove();
          });
          return;
        }
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'API-Endpoint nicht gefunden.' });
        return;
      }

      serveStatic(req, res, pathname);
    } catch (err) {
      const status = err && typeof err.statusCode === 'number' ? err.statusCode : 500;
      sendJson(res, status, { error: err?.message || 'Interner Serverfehler.' });
    }
  });

  return server;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || 8787);
  const host = process.env.HOST || '0.0.0.0';
  const server = createAppServer();
  server.listen(port, host, () => {
    console.log(`[hive-2027-sync] Server läuft auf http://localhost:${port}`);
  });
}
