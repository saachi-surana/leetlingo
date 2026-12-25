import { mockServer } from '../../lib/mock-server.mjs';

const FIXED = { tea: { price: 400 }, mug: { price: 900, sale: 750 }, sticker: { price: 0 }, poster: {}, pin: { price: 10 } };

export async function start(caseName) {
  const asked = {};
  let trouble = null;
  const server = await mockServer(({ path, headers }) => {
    const sku = path.slice('/items/'.length);
    const n = (asked[sku] = (asked[sku] ?? 0) + 1);
    let item = FIXED[sku];
    if (sku === 'rising') item = { price: n === 1 ? 100 : 200 };
    if (sku === 'leaving') item = n === 2 ? undefined : { price: n === 1 ? 5 : 6 };
    if (sku === 'shaky') item = n === 2 ? 'down' : { price: n === 1 ? 300 : 350 };
    if (sku === 'down') item = n === 1 ? { price: 70 } : 'down';
    if (item === 'down') return { status: 503, body: { error: 'maintenance' } };
    if (!item) return { status: 404, body: { error: 'no such item' } };
    const etag = '"' + sku + '-' + (item.price ?? 'none') + '"';
    const sent = headers['if-none-match'];
    if (sku === 'leaving' && n === 3 && sent) trouble = 'an old label was sent for an item that had disappeared';
    if (sent === etag) return { status: 304, headers: { ETag: etag } };
    return { body: { sku, ...item }, headers: { ETag: etag } };
  });
  return {
    ...server,
    check() {
      if (trouble) return trouble;
      if (caseName.startsWith('each item') && asked.pin > 1) return 'pin was requested ' + asked.pin + ' times for one basket';
      if (caseName.startsWith('the service gets') && asked.shaky !== 3) return 'shaky was requested ' + asked.shaky + ' times, expected 3';
      return null;
    },
  };
}
