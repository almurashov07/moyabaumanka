// Optional laptop mode. Only loopback. Never run behind a public tunnel.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { gateway, charge } from './worker/index.mjs';
const app = gateway(true),
  host = '127.0.0.1:8789',
  origin = 'http://' + host;
const code = randomBytes(32).toString('hex');
const types = {
  webmanifest: 'application/manifest+json',
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  mjs: 'text/javascript',
  css: 'text/css',
  woff2: 'font/woff2',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};
let epoch, count, state;
const env = {
  APP_ORIGIN: origin,
  AURA_ACCESS: code,
  OWN_ORIGIN: 'http://127.0.0.1:11434',
  OWN_TOKEN: 'local',
  EDGE: {
    limit() {
      const t = Math.floor(Date.now() / 60000);
      if (t !== epoch) {
        epoch = t;
        count = 0;
      }
      return { success: ++count <= 20 };
    },
  },
  BUDGET: {
    idFromName: () => 1,
    get: () => ({
      fetch() {
        const n = charge(state, Date.now(), 1);
        if (n) state = n;
        return new Response(null, { status: n ? 204 : 429 });
      },
    }),
  },
};
const manifest = await readFile(new URL('./docs/sw.js', import.meta.url), 'utf8');
const files = new Set([
  'sw.js',
  ...Object.keys(JSON.parse(manifest.slice(12, manifest.indexOf(';')))).map((p) => p.split('?')[0]),
]);
createServer(async (req, res) => {
  const stop = (n) => {
    res.writeHead(n);
    res.end();
  };
  try {
    if (req.headers.host !== host || !req.url.startsWith('/') || req.url.startsWith('//')) return stop(403);
    const u = new URL(origin + req.url);
    if (u.origin !== origin || (req.headers.origin && req.headers.origin !== origin)) return stop(403);
    if (['/chat', '/status'].includes(u.pathname)) {
      if (req.method !== 'GET' && req.method !== 'POST') return stop(405);
      if (req.method === 'POST' && !req.headers.origin) return stop(403);
      const abort = new AbortController();
      res.on('close', () => abort.abort());
      const headers = new Headers({
        Origin: origin,
        Authorization: req.headers.authorization || '',
        'Content-Type': req.headers['content-type'] || '',
      });
      const r = await app.fetch(
        new Request(u, {
          method: req.method,
          headers,
          body: req.method === 'POST' ? Readable.toWeb(req) : undefined,
          duplex: 'half',
          signal: abort.signal,
        }),
        env,
      );
      res.writeHead(r.status, Object.fromEntries(r.headers));
      if (r.body)
        Readable.fromWeb(r.body)
          .on('error', () => res.destroy())
          .pipe(res);
      else res.end();
      return;
    }
    const path = u.pathname.slice(1) || 'index.html';
    if (!files.has(path) || req.method !== 'GET') return stop(404);
    const file = await readFile(new URL('./docs/' + path, import.meta.url));
    res.writeHead(200, {
      'Content-Type': types[path.split('.').pop()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(file);
  } catch {
    if (res.headersSent) res.destroy();
    else stop(500);
  }
}).listen(8789, '127.0.0.1', () =>
  console.log(origin + '\nКод доступа AURA на этот запуск (не пересылай):\n' + code),
);
