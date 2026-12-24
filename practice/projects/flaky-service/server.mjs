import { mockServer } from '../../lib/mock-server.mjs';

const good = (city, celsius) => ({ body: { city, celsius } });

export async function start() {
  const seen = {};
  const server = await mockServer(({ path }) => {
    const city = decodeURIComponent(path.slice('/weather/'.length));
    const n = (seen[city] = (seen[city] ?? 0) + 1);
    const [kind, count] = city.split('-');
    if (city === 'oslo') return good(city, 3);
    if (city === 'nome') return good(city, -12);
    if (city === 'bad-name') return { status: 400, body: { error: 'bad name' } };
    if (kind === 'flaky') return n > count ? good(city, 20) : { status: [503, 500, 429, 502][n % 4], body: { error: 'try later' } };
    if (kind === 'cut') return n > count ? good(city, 21) : 'hang up';
    if (kind === 'busy') return n > 1 ? good(city, 22) : { status: 429, headers: { 'Retry-After-Ms': count }, body: {} };
    if (city === 'fading') return n === 1 ? good(city, 23) : { status: 503, body: {} };
    if (city === 'leaving') return n === 1 ? good(city, 24) : { status: 404, body: {} };
    return { status: 404, body: { error: 'unknown city' } };
  });
  return {
    ...server,
    // Judge how the client behaved, not only what it returned.
    check() {
      const byCity = Object.groupBy(server.log, (r) => r.path);
      for (const [path, calls] of Object.entries(byCity)) {
        const gaps = calls.slice(1).map((c, i) => c.at - calls[i].at);
        const wanted = path.includes('busy-300') ? [300] : /flaky/.test(path) ? [50, 100, 200] : [];
        if (/flaky|cut/.test(path) && calls.length > 4) return calls.length + ' requests to ' + path + ', at most 4 are allowed';
        if (/bad-name|atlantis/.test(path) && calls.length > 1) return path + ' was requested again, but it can never succeed';
        for (const [i, gap] of gaps.entries())
          if (wanted[i] && gap < wanted[i] - 5) return 'retry ' + (i + 1) + ' of ' + path + ' came after ' + gap + ' ms, wait at least ' + wanted[i];
      }
      return null;
    },
  };
}
