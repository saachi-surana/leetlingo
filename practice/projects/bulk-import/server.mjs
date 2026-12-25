import { mockServer } from '../../lib/mock-server.mjs';

export async function start(caseName) {
  let token = 0;
  let logins = 0;
  let trouble = null;
  let expired = false;
  let crashed = false;
  const batches = [];
  const saved = new Set();
  const server = await mockServer(({ method, path, headers, body }) => {
    if (method !== 'POST') return { status: 405, body: {} };
    if (path === '/token') {
      if (body?.client !== 'importer') return { status: 400, body: {} };
      logins++;
      return { body: { token: 't' + ++token } };
    }
    if (path !== '/contacts') return { status: 404, body: {} };
    if (headers.authorization !== 'Bearer t' + token) return { status: 401, body: {} };
    const emails = body?.emails;
    if (!Array.isArray(emails) || emails.length === 0) return { status: 400, body: { error: 'send emails' } };
    if (emails.length > 3) trouble = 'a batch had ' + emails.length + ' emails, the limit is 3';
    if (emails.includes('expire@x.io') && !expired) {
      expired = true;
      token = 100; // whatever the client holds is now refused
      return { status: 401, body: {} };
    }
    if (emails.includes('crash@x.io') && !crashed) {
      crashed = true;
      return { status: 500, body: {} };
    }
    if (emails.filter((e) => e.startsWith('huge')).length > 1) return { status: 413, body: {} };
    batches.push(emails.length);
    for (const e of emails) {
      if (saved.has(e)) trouble = e + ' was sent again after it was saved';
      saved.add(e);
    }
    const bad = emails.filter((e) => !e.includes('@'));
    return { body: { created: emails.length - bad.length, rejected: bad.reverse().map((email) => ({ email, reason: 'invalid' })) } };
  });
  return {
    ...server,
    check() {
      if (trouble) return trouble;
      if (caseName === 'nothing to send' && server.log.length > 0) return 'a request was sent for an empty list';
      if (caseName.startsWith('one login') && logins !== 1) return logins + ' logins, expected 1';
      if (caseName.startsWith('a token expires') && logins !== 2) return logins + ' logins, expected 2';
      if (caseName.startsWith('batches') && batches.join() !== '3,3,1') return 'batch sizes were ' + batches.join(', ') + ', expected 3, 3, 1';
      if (caseName.startsWith('a smaller') && batches.join() !== '1,1,1,1') return 'batch sizes were ' + batches.join(', ') + ', expected 1, 1, 1, 1';
      return null;
    },
  };
}
