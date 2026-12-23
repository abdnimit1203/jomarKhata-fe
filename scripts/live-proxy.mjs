/**
 * `npm run live:proxy`: lets the app on http://localhost:3005 use the LIVE backend (owner, 23/12/2026).
 * The live server accepts only the live site's address, so this passes 3005's requests on. Everything
 * written through it is real. No other address may use it; no keys are kept here.
 */
import http from 'node:http';
import https from 'node:https';

const LIVE = new URL(process.env.LIVE_API_URL ?? 'https://jomar-khata-server.vercel.app');
const APP = 'http://localhost:3005';
const PORT = 4005;

http
  .createServer((req, res) => {
    if (req.headers.origin && req.headers.origin !== APP) return void res.writeHead(403).end();
    const cors = { 'access-control-allow-origin': APP, vary: 'Origin' };
    if (req.method === 'OPTIONS') {
      return void res
        .writeHead(204, { ...cors, 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE', 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '', 'access-control-max-age': '600' })
        .end();
    }
    const headers = { ...req.headers, host: LIVE.host };
    for (const h of ['origin', 'referer', 'connection']) delete headers[h];
    const up = https.request(LIVE, { method: req.method, path: req.url, headers }, (r) => {
      const out = Object.fromEntries(Object.entries(r.headers).filter(([k]) => !k.startsWith('access-control-') && k !== 'connection'));
      res.writeHead(r.statusCode ?? 502, { ...out, ...cors });
      r.pipe(res);
    });
    up.on('error', () => (res.headersSent ? res.destroy() : res.writeHead(502, cors).end()));
    req.pipe(up);
  })
  .listen(PORT, 'localhost', () => console.log(`[live-proxy] ${APP} -> ${LIVE.origin} (REAL data)`));
