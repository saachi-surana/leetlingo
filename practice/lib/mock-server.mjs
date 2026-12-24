// A tiny JSON server for the integration exercises.

import { createServer } from 'node:http';

/** The last requests a server got, as lines to read: `4. GET /parts?cursor=p/A10 → 429`. */
export function describeRequests(log, last = 6) {
  const lines = log.map(({ method, path, query, body, status }, i) => {
    const asked = Object.entries(query).map(([k, v]) => `${k}=${v}`).join('&');
    const sent = body === undefined ? '' : ` ${JSON.stringify(body)}`;
    return `${i + 1}. ${method} ${path}${asked && `?${asked}`}${sent.length > 80 ? `${sent.slice(0, 80)}…` : sent} → ${status}`;
  });
  return lines.slice(-last);
}

/**
 * Start a server on a free port. `handle({ method, path, query, headers, body, log })`
 * returns { status, body, headers }. Every request is kept in `log`.
 */
export async function mockServer(handle) {
  const log = [];
  const server = createServer((req, res) => {
    let text = '';
    req.on('data', (d) => (text += d));
    req.on('end', async () => {
      const url = new URL(req.url, 'http://localhost');
      const request = { method: req.method, path: url.pathname, query: Object.fromEntries(url.searchParams), headers: req.headers, at: Date.now(), log };
      try {
        request.body = text ? JSON.parse(text) : undefined;
      } catch {
        request.badJson = true;
      }
      const reply = request.badJson ? { status: 400, body: { error: 'the body is not JSON' } } : await handle(request);
      request.status = reply === 'hang up' ? 'no answer' : (reply.status ?? 200);
      log.push(request);
      if (reply === 'hang up') return void req.socket.destroy();
      res.writeHead(reply.status ?? 200, { 'Content-Type': 'application/json', ...reply.headers });
      res.end(reply.raw ?? (reply.body === undefined ? '' : JSON.stringify(reply.body)));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    log,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(resolve);
      }),
  };
}
