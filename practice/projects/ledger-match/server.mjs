import { mockServer } from '../../lib/mock-server.mjs';

// order, amount in the smallest unit, currency, time
const LEDGER = `
A-1 1999 EUR 2026-03-02T10:00:00Z
A-2 1050 EUR 2026-03-02T11:00:00Z
A-3 800 USD 2026-03-02T12:00:00Z
A-4 1000 EUR 2026-03-05T09:00:00Z
A-1 1999 EUR 2026-03-05T10:00:00Z
A-2 500 EUR 2026-03-05T11:00:00Z
J-1 1200 JPY 2026-03-08T10:00:00Z
J-2 500 JPY 2026-03-08T10:00:00Z
K-1 1005 KWD 2026-03-08T10:00:00Z
K-2 2500 KWD 2026-03-08T10:00:00Z
K-3 8 KWD 2026-03-08T10:00:00Z
C-1 1000 EUR 2026-03-11T10:00:00Z
M-1 500 EUR 2026-04-30T12:00:00Z
M-2 600 EUR 2026-04-30T23:30:00Z
M-3 700 EUR 2026-05-01T12:00:00Z
N-1 500 EUR 2026-05-10T22:00:00Z
N-2 500 EUR 2026-05-10T22:30:00Z
E-1 500 EUR 2026-05-20T10:00:00Z
W-1 700 EUR 2026-05-25T23:00:00Z
P-1 1000 EUR 2026-06-02T10:00:00Z
P-2 1000 EUR 2026-06-02T10:00:00Z
S-1 1000 EUR 2026-06-05T23:00:00Z
T-1 950 EUR 2026-06-10T10:00:00Z
T-2 1000 EUR 2026-06-10T10:00:00Z
D-1 500 EUR 2026-06-14T10:00:00Z
D-2 500 EUR 2026-06-14T23:30:00Z
D-3 500 EUR 2026-06-14T10:00:00Z
X-1 1000 EUR 2026-06-18T10:00:00Z
L-1 900 EUR 2026-06-22T10:00:00Z
`;

// order, amount as printed, currency, settled, and the payment if it matters
const REPORT = `
A-3 8 USD 2026-03-02T12:30:00Z
A-1 19.99 EUR 2026-03-02T10:20:00Z
A-2 10.5 EUR 2026-03-02T11:05:00Z
A-1 19.99 EUR 2026-03-05T10:20:00Z
A-9 3.00 EUR 2026-03-05T10:30:00Z
A-4 9.00 EUR 2026-03-05T09:01:00Z
J-1 1200 JPY 2026-03-08T10:01:00Z
J-2 50000 JPY 2026-03-08T10:01:00Z
K-1 1.005 KWD 2026-03-08T10:01:00Z
K-2 2.5 KWD 2026-03-08T10:01:00Z
K-3 0.008 KWD 2026-03-08T10:01:00Z
C-1 10.00 USD 2026-03-11T10:01:00Z
M-1 5.00 EUR 2026-04-30T12:10:00Z
M-2 6.00 EUR 2026-05-01T00:40:00Z
N-1 5.00 EUR 2026-05-11T00:00:00Z
N-2 5.00 EUR 2026-05-11T00:30:01Z
E-1 5.00 EUR 2026-05-20T09:59:59Z
W-1 6.00 EUR 2026-05-26T00:10:00Z
P-1 4.00 EUR 2026-06-02T10:10:00Z
P-1 6.00 EUR 2026-06-02T10:20:00Z
P-2 4.00 EUR 2026-06-02T10:10:00Z
P-2 5.00 EUR 2026-06-02T10:20:00Z
S-1 2.50 EUR 2026-06-05T23:30:00Z
S-1 7.50 EUR 2026-06-06T00:30:00Z
T-1 10.00 EUR 2026-06-10T10:10:00Z
T-1 -0.50 EUR 2026-06-10T10:50:00Z
T-2 11.24 EUR 2026-06-10T10:10:00Z
T-2 -1.25 EUR 2026-06-10T10:50:00Z
D-1 5.00 EUR 2026-06-14T10:10:00Z pay_d1
D-1 5.00 EUR 2026-06-14T10:10:00Z pay_d1
D-2 5.00 EUR 2026-06-14T23:59:59Z pay_d2
D-3 2.50 EUR 2026-06-14T10:10:00Z pay_d3
D-3 2.50 EUR 2026-06-14T10:10:00Z pay_d3
X-1 4.00 EUR 2026-06-18T10:10:00Z
X-1 6.00 USD 2026-06-18T10:20:00Z
L-1 3.00 EUR 2026-06-22T10:10:00Z
L-1 2.00 EUR 2026-06-22T15:00:00Z
L-1 4.00 EUR 2026-06-22T16:00:00Z
`;

const table = (text) => text.trim().split('\n').map((line) => line.split(' '));
const entries = table(LEDGER).map(([order, cents, currency, at]) => ({ order, cents: Number(cents), currency, at }));
const rows = table(REPORT).map(([order, amount, currency, settled, payment], i) => ({ day: settled.slice(0, 10), line: [payment ?? `pay_${i + 100}`, order, amount, currency, settled].join(',') }));
// The provider listed this payment again in the report of the next day.
rows.push({ ...rows.find((r) => r.line.startsWith('pay_d2')), day: '2026-06-15' });

export async function start() {
  const asked = [];
  const server = await mockServer(({ method, path, query }) => {
    const { day } = query;
    if (method !== 'GET' || !/^\d{4}-\d\d-\d\d$/.test(day)) return { status: 400, body: { error: 'send a day' } };
    asked.push(`${path}?day=${day}`);
    if (path === '/ledger') return { body: { entries: entries.filter((e) => e.at.startsWith(day)) } };
    if (path !== '/report') return { status: 404, body: {} };
    const lines = rows.filter((r) => r.day === day).map((r) => r.line);
    return { headers: { 'Content-Type': 'text/csv' }, raw: ['payment,order,amount,currency,settled', ...lines].map((l) => l + '\n').join('') };
  });
  return {
    ...server,
    check() {
      const twice = asked.find((a, i) => asked.indexOf(a) !== i);
      return twice ? `${twice} was requested twice in one call` : null;
    },
  };
}
