import { mockServer } from '../../lib/mock-server.mjs';

const PAGE = 2;
const part = (sku, name, price) => ({ sku, name, price });
const put = (sku, name, price) => ({ type: 'upsert', part: part(sku, name, price) });
const drop = (sku) => ({ type: 'delete', sku });
const EXPIRE = 'expire'; // all changes until now are forgotten

const OFFERED = [part('C1', 'Chain', 1900), part('A10', 'Axle', 700), part('B7', 'Brake pad', 450), part('A2', 'Air pump', 1500), part('D4', 'Dynamo', 3200)];

// after[n]: what the supplier changes right after the n-th request. A full import of five parts takes three requests.
// fail[n]: the status of the n-th request. empty: this request gets a page without parts.
const CASES = {
  'nothing on offer': { offered: [] },
  'an empty page in the middle': { empty: 2 },
  'parts that are gone': { after: { 3: [drop('B7'), put('E5', 'Eye bolt', 90)] } },

  'changes since the import': { after: { 3: [put('B7', 'Brake pad', 480), drop('C1'), put('E5', 'Eye bolt', 90)] } },
  'the order of changes matters': { after: { 3: [drop('A2'), put('A2', 'Air pump', 1600), put('E5', 'Eye bolt', 90), drop('E5'), drop('A10')] } },
  'a change behind your back': { after: { 1: [put('A10', 'Axle', 750), drop('A2')], 2: [put('D4', 'Dynamo', 3000)] } },
  'two syncs': { after: { 3: [put('B7', 'Brake pad', 480)], 4: [drop('B7')] } },
  'an import in between': { after: { 3: [put('B7', 'Brake pad', 480)], 6: [drop('C1')] } },
  'sync before any import': { after: { 3: [drop('C1')] } },

  'notes survive a change': { after: { 3: [put('B7', 'Brake pad', 480), drop('C1')] } },
  'a part that comes back has no note': { after: { 3: [drop('B7'), put('B7', 'Brake pad', 450)] } },
  'an expired token': { after: { 3: [drop('C1'), put('B7', 'Brake pad', 480), put('E5', 'Eye bolt', 90), EXPIRE], 7: [put('E5', 'Eye bolt', 95)] } },
  'expired in the middle': { after: { 3: [drop('A2'), drop('A10'), drop('C1')], 4: [put('A2', 'Air pump', 1700), EXPIRE] } },
  'a second import keeps the notes': { after: { 3: [drop('C1')] } },

  'waits as long as asked': { fail: { 2: 429, 5: 429 }, after: { 4: [drop('C1')] }, requests: 6 },
  'every request has three tries': { fail: { 1: 429, 3: 429, 4: 429 }, requests: 6 },
  'gives up after three tries': { fail: { 4: 429, 5: 429, 6: 429 }, after: { 3: [drop('C1')] }, requests: 7 },
  'another error is not repeated': { fail: { 2: 503 }, requests: 2 },
  'a failed import changes nothing': { fail: { 5: 500 }, after: { 3: [drop('A2'), put('B7', 'Brake pad', 480)] }, requests: 6 },
  'a failed sync keeps its first pages': { fail: { 5: 500 }, after: { 3: [drop('A2'), put('B7', 'Brake pad', 480), drop('C1')] }, requests: 6 },
  'expired, and then the import fails': { fail: { 6: 500 }, after: { 3: [drop('A2'), put('B7', 'Brake pad', 480), EXPIRE] }, requests: 9 },
  'a dry run changes nothing': { after: { 3: [put('B7', 'Brake pad', 480), drop('C1'), put('A1', 'Allen key', 200)] }, requests: 7 },
  'only the result counts': { after: { 3: [put('E5', 'Eye bolt', 90), drop('E5'), put('B7', 'Brake pad', 480), put('B7', 'Brake pad', 450), drop('A2'), put('A2', 'Foot pump', 1500)] }, requests: 6 },
  'a dry run before any import': { requests: 6 },
  'a dry run with an expired token': { after: { 3: [drop('C1'), put('D4', 'Dynamo', 3300), put('E5', 'Eye bolt', 90), EXPIRE] }, requests: 11 },
  'a dry run that fails': { fail: { 5: 503 }, after: { 3: [drop('A2'), put('B7', 'Brake pad', 480), drop('C1')] }, requests: 7 },
};

export async function start(caseName) {
  const { offered = OFFERED, after = {}, fail = {}, empty, requests } = CASES[caseName] ?? {};
  const parts = new Map(offered.map((p) => [p.sku, p]));
  const changes = [];
  const FIRST = 12; // the version before the first change
  let oldest = 0; // tokens before this one have expired
  let count = 0;
  let trouble = null;
  let waiting = null; // the last request, if it got a 429 and may be repeated

  const now = () => FIRST + changes.length;
  const token = (version) => `t/${version}&=`;
  const happen = (event) => {
    if (event === EXPIRE) return void (oldest = now());
    changes.push(event);
    if (event.type === 'delete') parts.delete(event.sku);
    else parts.set(event.part.sku, event.part);
  };

  const answer = ({ method, path, query }) => {
    if (method !== 'GET') return { status: 405, body: {} };
    const status = fail[count];
    if (status) return { status, headers: status === 429 ? { 'Retry-After': '1' } : {}, body: { error: 'not now' } };
    if (path === '/parts') {
      const last = query.cursor === undefined ? '' : /^p\/(\w*)\+=$/.exec(query.cursor)?.[1];
      if (last === undefined) return { status: 400, body: { error: 'unknown cursor' } };
      if (count === empty) return { body: { parts: [], next: `p/${last}+=`, token: token(now()) } };
      const rest = [...parts.values()].filter((p) => p.sku > last).sort((a, b) => (a.sku < b.sku ? -1 : 1));
      const page = rest.slice(0, PAGE);
      return { body: { parts: page, next: rest.length > PAGE ? `p/${page.at(-1).sku}+=` : null, token: token(now()) } };
    }
    if (path === '/changes') {
      const since = Number(/^t\/(\d+)&=$/.exec(query.since)?.[1] ?? NaN);
      if (Number.isNaN(since)) return { status: 400, body: { error: 'unknown token' } };
      if (since < oldest) return { status: 410, body: { error: 'this token has expired' } };
      const rest = changes.slice(since - FIRST);
      const page = rest.slice(0, PAGE);
      return { body: { changes: page, token: token(since + page.length), more: rest.length > PAGE } };
    }
    return { status: 404, body: {} };
  };

  const server = await mockServer((request) => {
    count++;
    const what = `${request.path} ${JSON.stringify(request.query)}`;
    const tries = waiting?.what === what ? waiting.tries + 1 : 1;
    if (tries > 1) {
      const gap = request.at - waiting.at;
      if (gap < 995) trouble ??= `${request.path} was repeated after ${gap} ms, wait at least 1000`;
    }
    const reply = answer(request);
    waiting = reply.status === 429 && tries < 3 ? { what, tries, at: request.at } : null;
    after[count]?.forEach(happen);
    return reply;
  });
  return {
    ...server,
    check() {
      if (trouble) return trouble;
      if (requests && count !== requests) return `${count} requests were sent, expected ${requests}`;
      return null;
    },
  };
}
