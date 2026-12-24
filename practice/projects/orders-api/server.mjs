import { mockServer } from '../../lib/mock-server.mjs';

const line = (sku, quantity, unitCents, extra) => ({ sku, quantity, unitCents, ...extra });
const order = (id, customer, lines, status = 'paid') => ({ id, customer, status, lines });
const ORDERS = [
  order('A1', 'ana', [line('mug', 2, 750, { discountCents: 100 }), line('tea', 1, 500)]),
  order('A2', 'ana', [line('pot', 1, 3000), line('lid', 5, 100, { discountCents: null })]),
  order('A3', 'ana', []),
  order('B1', 'bo', [line('pen', 1, 10)]),
  order('B2', 'bo', [line('desk', 1, 90000)], 'cancelled'),
  order('B 7/x', 'Tom & Co', [line('pin', 42, 1)]),
  order('C1', 'cy', [line('pin', 1, 1)]),
  order('C2', 'cy', [line('pin', 1, 1, { discountCents: 0 })]),
  order('C3', 'cy', [line('pin', 1, 1)]),
];
// One list of orders per page.
const PAGES = { ana: [['A1'], ['A2'], ['A3']], bo: [['B1', 'B2']], 'Tom & Co': [['B 7/x']], cy: [['C3'], [], ['C1', 'C2']] };

export const start = () =>
  mockServer(({ method, path, query }) => {
    if (method !== 'GET') return { status: 405, body: { error: 'use GET' } };
    if (path === '/orders') {
      const pages = PAGES[query.customer] ?? [[]];
      const page = query.cursor ? Number(query.cursor.slice(1)) - 1 : 0;
      if (!pages[page]) return { status: 400, body: { error: 'bad cursor' } };
      const more = page + 1 < pages.length;
      return { body: { orders: pages[page].map((id) => ORDERS.find((o) => o.id === id)), nextCursor: more ? 'c' + (page + 2) : null } };
    }
    const found = ORDERS.find((o) => path === '/orders/' + encodeURIComponent(o.id));
    return found ? { body: found } : { status: 404, body: { error: 'no such order' } };
  });
