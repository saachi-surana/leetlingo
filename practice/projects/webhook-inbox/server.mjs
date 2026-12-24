import { mockServer } from '../../lib/mock-server.mjs';

const parcels = { P5: { seq: 4, status: 'delivered' }, P6: { seq: 3, status: 'at_depot' } };

export async function start(caseName) {
  let asked = 0;
  const server = await mockServer(({ method, path }) => {
    if (method !== 'GET') return { status: 405, body: {} };
    asked++;
    const id = path.slice('/parcels/'.length);
    if (!path.startsWith('/parcels/') || !parcels[id]) return { status: 404, body: {} };
    if (id === 'P6' && asked === 1) return { status: 500, body: {} };
    return { body: { id, ...parcels[id] } };
  });
  return {
    ...server,
    check() {
      if (caseName.startsWith('a gap') && asked !== 1) return asked + ' requests to the API, expected 1';
      if (caseName.startsWith('no gap') && asked > 0) return 'the API was asked although nothing was missing';
      return null;
    },
  };
}
