import { mockServer } from '../../lib/mock-server.mjs';

const MEMBERS = {
  ana: { plan: 'basic' },
  bo: { plan: 'basic' },
  cy: { plan: 'plus' },
  dee: { plan: 'basic', until: 0 },
  eve: { plan: 'plus' },
  fay: { plan: 'basic', until: 9 },
  gus: { plan: 'basic' },
};

export async function start() {
  const asked = [];
  let trouble = null;
  const server = await mockServer(({ method, path, query }) => {
    const name = path.slice('/members/'.length);
    if (method !== 'GET' || !path.startsWith('/members/') || !/^\d+$/.test(query.day)) return { status: 400, body: {} };
    const question = `${name} on day ${query.day}`;
    if (asked.includes(question)) trouble ??= `the member service was asked twice about ${question}`;
    asked.push(question);
    const member = MEMBERS[name];
    if (!member) return { status: 404, body: {} };
    return { body: { name, plan: member.plan, active: Number(query.day) <= (member.until ?? Infinity) } };
  });
  return { ...server, check: () => trouble };
}
