import { mockServer } from '../../lib/mock-server.mjs';

const PAGE = 2;
const write = (version) => `s/${version}+=`;
const read = (cursor) => (cursor === undefined ? 0 : Number(/^s\/(\d+)\+=$/.exec(cursor)?.[1] ?? NaN));

// What happens at the n-th request for tickets: a status to fail with, "empty", or a ticket that changes after it.
const TICKETS = {
  'a ticket changes while you read': { 1: { id: 2, status: 'closed' } },
  'changed tickets are saved again': { 1: { id: 2, status: 'closed' } },
  'an empty page in the middle': { 2: 'empty' },
  'an empty page moves nothing': { 1: 'empty', 3: 'empty' },
  'waits as long as asked': { 2: 429 },
  'three errors, then an answer': { 2: 500, 3: 503, 4: 502 },
  'every page has its own four requests': { 1: 500, 2: 500, 4: 503, 5: 503, 6: 503 },
  'gives up after four requests': { 2: 500, 3: 500, 4: 500, 5: 500 },
  'a refused request is not repeated': { 2: 403 },
  'the tickets are unavailable for a while': { 2: 503, 3: 503, 4: 503, 5: 503 },
};

export async function start(caseName) {
  let version = 0;
  let list = caseName === 'no tickets at all' ? [] : [[30, 'open'], [2, 'open'], [10, 'closed'], [9, 'open'], [31, 'new']].map(([id, status]) => ({ id, status, version: ++version }));
  let checkpoint = null;
  let saved = [];
  let trouble = null;
  let reads = 0;
  let posts = 0;
  let previous = null; // the last failed request, to judge the repeat
  if (caseName.startsWith('continues')) {
    checkpoint = write(2);
    saved = [1, 2];
  }

  const save = ({ after, cursor, tickets }) => {
    if (after !== checkpoint) return { status: 409, body: { error: 'the archive is at another position' } };
    checkpoint = cursor;
    saved.push(...tickets.map((t) => t.version));
    return { status: 201, body: {} };
  };

  const answer = ({ method, path, query, body }) => {
    if (method === 'GET' && path === '/tickets') {
      const from = read(query.cursor);
      if (Number.isNaN(from)) return { status: 400, body: { error: 'unknown cursor' } };
      const event = TICKETS[caseName]?.[++reads];
      if (event === 429) return { status: 429, headers: { 'Retry-After': '1' }, body: {} };
      if (typeof event === 'number') return { status: event, body: {} };
      if (event === 'empty') return { body: { tickets: [], cursor: write(from), more: true } };
      const rest = list.filter((t) => t.version > from);
      const tickets = rest.slice(0, PAGE);
      if (event) list = [...list.filter((t) => t.id !== event.id), { ...event, version: ++version }];
      return { body: { tickets, cursor: write(tickets.at(-1)?.version ?? from), more: rest.length > PAGE } };
    }
    if (method === 'GET' && path === '/archive/checkpoint') return { body: { cursor: checkpoint } };
    if (method === 'POST' && path === '/archive/batches') {
      if (!Array.isArray(body?.tickets) || typeof body.cursor !== 'string' || !('after' in body)) return { status: 400, body: { error: 'send after, cursor and tickets' } };
      if (body.tickets.length === 0) trouble ??= 'an empty batch was sent';
      if (body.tickets.some((t) => typeof t.id !== 'number' || typeof t.version !== 'number' || !t.status)) return { status: 400, body: { error: 'send the tickets as they came' } };
      posts++;
      if (caseName.startsWith('the archive is busy') && posts === 2) return { status: 429, headers: { 'Retry-After': '1' }, body: {} };
      if (caseName.startsWith('saved, but') && posts === 2) return save(body), { status: 502, body: {} };
      if (caseName.startsWith('another process') && posts === 2) {
        save({ after: checkpoint, cursor: write(5), tickets: list.slice(2) });
        return { status: 502, body: {} };
      }
      return save(body);
    }
    return { status: 404, body: {} };
  };

  const server = await mockServer((request) => {
    const what = `${request.method} ${request.path} ${request.query.cursor ?? ''}`;
    const failures = previous?.what === what ? previous.failures : 0;
    if (failures > 0 && failures < 4) {
      const gap = request.at - previous.at;
      if (gap < previous.wait - 5) trouble ??= `${what.trim()} was repeated after ${gap} ms, wait at least ${previous.wait}`;
    }
    const reply = answer(request);
    const status = reply.status ?? 200;
    const wait = status === 429 ? 1000 : status >= 500 ? 50 : 0;
    previous = wait ? { what, wait, at: request.at, failures: (failures % 4) + 1 } : null;
    return reply;
  });
  return {
    ...server,
    check() {
      if (trouble) return trouble;
      if (caseName.startsWith('gives up') && reads !== 5) return `${reads} requests for tickets, expected 1 for the first page and 4 for the second`;
      if (caseName.startsWith('a refused') && reads !== 2) return `${reads} requests for tickets, expected 2`;
      const twice = saved.find((v, i) => saved.indexOf(v) !== i);
      if (twice) return `version ${twice} was saved twice`;
      const missing = checkpoint && list.find((t) => t.version <= read(checkpoint) && !saved.includes(t.version));
      if (missing) return `version ${missing.version} was left out of the archive`;
      return null;
    },
  };
}
