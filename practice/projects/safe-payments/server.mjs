import { mockServer } from '../../lib/mock-server.mjs';

export async function start(caseName) {
  const answers = new Map(); // idempotency key -> { cents, reply }
  const charges = [];
  const refunds = [];
  const tries = {};
  let trouble = null;
  let refundLost = false;
  const server = await mockServer(({ method, path, headers, body }) => {
    if (method !== 'POST') return { status: 405, body: {} };
    if (!String(headers['content-type']).startsWith('application/json') || typeof body !== 'object') return { status: 400, body: { error: 'send JSON' } };
    const key = headers['idempotency-key'];
    const old = key && answers.get(key);
    if (path === '/payments') {
      const { order, cents } = body;
      const n = (tries[order] = (tries[order] ?? 0) + 1);
      const [kind, count] = String(order).split('-');
      if (order === 'refuse-me') return n > 1 ? ((trouble = 'a refused card was tried again'), { status: 402, body: {} }) : { status: 402, body: {} };
      if (kind === 'error' && n <= count) return { status: 500, body: {} };
      if (kind === 'slow' && n <= count) return { status: 425, body: {} };
      if (old) return old.cents === cents ? old.reply : { status: 409, body: { error: 'key used for another amount' } };
      charges.push(order);
      const reply = { status: 201, body: { id: 'p' + charges.length, status: 'charged' } };
      if (key) answers.set(key, { cents, reply });
      return kind === 'lost' && n <= count ? 'hang up' : reply;
    }
    const id = /^\/payments\/(p\d+)\/refund$/.exec(path)?.[1];
    if (!id || Number(id.slice(1)) > charges.length) return { status: 404, body: {} };
    if (old) return old.reply;
    refunds.push(id);
    const reply = { status: 200, body: { id, status: 'refunded' } };
    if (key) answers.set(key, { reply });
    if (refundLost) return reply;
    refundLost = true; // the first answer goes missing
    return { status: 502, body: {} };
  });
  return {
    ...server,
    check() {
      if (trouble) return trouble;
      const twice = charges.find((o, i) => charges.indexOf(o) !== i);
      if (twice) return 'order ' + twice + ' was charged twice';
      if (new Set(refunds).size !== refunds.length) return 'a payment was refunded twice';
      if (caseName.includes('three failures') && server.log.length !== 3) return server.log.length + ' requests were sent, expected 3';
      return null;
    },
  };
}
