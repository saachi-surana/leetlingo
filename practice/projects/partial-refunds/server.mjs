import { mockServer } from '../../lib/mock-server.mjs';

const line = (name, cents) => ({ name, cents });
const PAYMENTS = {
  p1: [line('mug', 2000), line('teapot', 3000)],
  p2: [line('cup', 1000), line('plate', 1000), line('bowl', 1000)],
  p3: [line('pen', 140), line('notebook', 270), line('bag', 590)],
  p4: [line('card', 1), line('poster', 99)],
  p5: [line('free sample', 0), line('lamp', 1000)],
  p6: [line('grand piano', 150_000_000), line('organ', 50_000_000)],
  'p-old': [line('chair', 1000)],
  'p-flaky': [line('vase', 1000)],
};

export async function start(caseName) {
  const refunds = [{ payment: 'p-old', reference: 'early', cents: 700 }];
  const notes = [];
  const tries = {};
  let trouble = null;
  let failed = null; // the last request, if it got a 5xx answer

  /** "lost-2" works but loses its first 2 answers, "down-2" fails 2 times first. */
  const unreliable = (reference, prefix, work) => {
    const [kind, count] = String(reference).split('-');
    const n = (tries[prefix + reference] = (tries[prefix + reference] ?? 0) + 1);
    if (kind === prefix + 'down' && n <= count) return { status: 503, body: {} };
    const reply = work();
    return kind === prefix + 'lost' && n <= count ? { status: 502, body: {} } : reply;
  };

  const answer = ({ method, path, query, body }) => {
    if (path === '/notes') {
      if (method === 'GET') return { body: { notes: notes.filter((n) => n.payment === query.payment) } };
      const { reference, payment, cents, lines } = body ?? {};
      if (!refunds.some((r) => r.reference === reference && r.payment === payment && r.cents === cents)) {
        trouble ??= `a note was posted for ${reference}, but there is no such refund`;
        return { status: 400, body: {} };
      }
      return unreliable(reference, 'note', () => {
        if (notes.some((n) => n.reference === reference)) trouble ??= `there are two notes for ${reference}`;
        notes.push({ reference, payment, cents, ...(lines && { lines }) });
        return { status: 201, body: {} };
      });
    }
    const [, id, action] = /^\/payments\/([^/]+)(\/refunds)?$/.exec(path) ?? [];
    const lines = PAYMENTS[id];
    if (!lines) return { status: 404, body: {} };
    const total = lines.reduce((n, l) => n + l.cents, 0);
    const own = refunds.filter((r) => r.payment === id);
    if (method === 'GET' && !action) {
      if (id === 'p-flaky' && (tries[id] = (tries[id] ?? 0) + 1) < 3) return { status: 500, body: {} };
      return { body: { id, cents: total, lines, refunds: own.map(({ reference, cents }) => ({ reference, cents })) } };
    }
    if (method !== 'POST' || !action) return { status: 405, body: {} };
    const { reference, cents } = body ?? {};
    if (typeof reference !== 'string' || !Number.isInteger(cents) || cents <= 0) return { status: 400, body: {} };
    return unreliable(reference, '', () => {
      const old = refunds.find((r) => r.reference === reference);
      if (old) return old.payment === id && old.cents === cents ? { status: 201, body: {} } : { status: 409, body: {} };
      if (own.reduce((n, r) => n + r.cents, 0) + cents > total) {
        trouble ??= `the refund ${reference} was sent, but it is more than what is left`;
        return { status: 422, body: {} };
      }
      refunds.push({ payment: id, reference, cents });
      return { status: 201, body: {} };
    });
  };

  const server = await mockServer((request) => {
    const what = `${request.method} ${request.path}`;
    if (failed?.what === what && failed.count < 3 && request.at - failed.at < 15) trouble ??= `${what} was repeated after ${request.at - failed.at} ms, wait at least 20`;
    const reply = answer(request);
    failed = reply.status >= 500 ? { what, at: request.at, count: failed?.what === what ? (failed.count % 3) + 1 : 1 } : null;
    return reply;
  });
  return {
    ...server,
    check() {
      if (trouble) return trouble;
      const posts = server.log.filter((r) => r.method === 'POST' && r.path.endsWith('/refunds')).length;
      if (caseName.startsWith('three errors') && posts !== 4) return `${posts} refund requests, expected 3 in the first call and 1 in the second`;
      if (caseName.startsWith('both exist')) {
        const lacking = refunds.find((r) => (r.reference !== 'early' || caseName.includes('another process')) && !notes.some((n) => n.reference === r.reference));
        if (lacking) return `there is no note for ${lacking.reference}`;
      }
      return null;
    },
  };
}
