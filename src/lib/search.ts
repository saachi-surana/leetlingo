// Search over everything bundled with the app. Titles are searched at once;
// question text needs every lesson loaded, so that runs in slices afterwards.

import { getLesson, getTracks } from '@/content';
import { getScenarios } from '@/content/design';
import { getOaProjects } from '@/content/oa';
import { MATH_MODES } from '@/lib/mentalMath';
import { MOCKS, QUANT_ROUNDS } from '@/lib/rounds';
import { TRADER_MOCKS } from '@/lib/traderMocks';

export type SearchHit = {
  key: string;
  title: string;
  subtitle: string;
  open: { pathname: '/lesson/[id]' | '/design/[id]' | '/oa/[id]' | '/round' | '/quant/trader' | '/quant/poker' | '/quant/estimate' | '/quant/market' | '/quant/betting' | '/quant/math'; params: { id: string; mode?: string } };
};

const fold = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
const words = (q: string) => fold(q).split(/\s+/).filter(Boolean);

type Entry = SearchHit & { text: string };
let entries: Entry[] | null = null;
function catalog(): Entry[] {
  if (entries) return entries;
  const add = (e: SearchHit, more = ''): Entry => ({ ...e, text: fold(`${e.title} ${e.subtitle} ${more}`) });
  entries = [
    ...getTracks().flatMap((t) =>
      t.units.flatMap((u) =>
        u.lessons.map((l) => add({ key: l.id, title: l.title, subtitle: `${t.title} · ${u.title}`, open: { pathname: '/lesson/[id]', params: { id: l.id } } }, l.skill)),
      ),
    ),
    ...getScenarios().map((s) => add({ key: s.id, title: s.title, subtitle: `Design interview · ${s.summary}`, open: { pathname: '/design/[id]', params: { id: s.id } } })),
    ...getOaProjects().map((p) => add({ key: p.id, title: p.title, subtitle: `Laptop project · ${p.summary}`, open: { pathname: '/oa/[id]', params: { id: p.id } } }, p.levels.map((l) => l.title).join(' '))),
    ...[...MOCKS, ...QUANT_ROUNDS].map((r) => add({ key: r.id, title: r.title, subtitle: `Mock round · ${r.blurb}`, open: { pathname: '/round', params: { id: r.id } } })),
    ...TRADER_MOCKS.map((m) => add({ key: m.id, title: m.title, subtitle: `Trader mock · ${m.blurb}`, open: { pathname: '/quant/trader', params: { id: m.id } } }, m.setup)),
    ...MATH_MODES.map((m) => add({ key: `math-${m.id}`, title: `Mental math: ${m.title}`, subtitle: m.blurb, open: { pathname: '/quant/math', params: { id: m.id, mode: m.id } } })),
    add({ key: 'game-market', title: 'Make a market', subtitle: 'Quant game · Quote two prices on hidden dice', open: { pathname: '/quant/market', params: { id: '' } } }, 'market making spread bid ask'),
    add({ key: 'game-betting', title: 'Size your bets', subtitle: 'Quant game · 20 bets with known chances', open: { pathname: '/quant/betting', params: { id: '' } } }, 'kelly bet sizing'),
    add({ key: 'game-poker', title: 'Pot odds', subtitle: 'Quant game · Call, fold, bet or check', open: { pathname: '/quant/poker', params: { id: '' } } }, 'poker expected value bluff'),
    add({ key: 'game-estimate', title: 'How sure are you?', subtitle: 'Quant game · Ten estimates with a range', open: { pathname: '/quant/estimate', params: { id: '' } } }, 'fermi estimation confidence interval calibration'),
  ];
  return entries;
}

/** Lessons, scenarios, projects and rounds whose title or summary has every word. */
export function searchTitles(query: string, limit = 20): SearchHit[] {
  const q = words(query);
  if (q.length === 0) return [];
  const rank = (e: Entry) => (fold(e.title).startsWith(q[0]) ? 0 : q.every((w) => fold(e.title).includes(w)) ? 1 : 2);
  return catalog()
    .filter((e) => q.every((w) => e.text.includes(w)))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, limit);
}

const SLICE = 12;
/** Plain text of a prompt, cut around the first match. */
function snippet(prompt: string, word: string): string {
  const flat = prompt
    .replace(/^```.*$|^[|\s:-]+$/gm, '') // code fences, and the line under a table's head
    .replace(/^\s*\|.*\|\s*$/gm, (row) => row.replace(/\|/g, ' '))
    .replace(/^\s*(#+|>|-|\d+\.)\s+/gm, '')
    .replace(/[`*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const at = Math.max(0, fold(flat).indexOf(word) - 30);
  return `${at > 0 ? '…' : ''}${flat.slice(at, at + 110)}${flat.length > at + 110 ? '…' : ''}`;
}

/** Questions and lesson text with every word. Pauses between slices so typing
 *  stays smooth, and stops as soon as `stopped` says so. */
export async function searchText(query: string, stopped: () => boolean = () => false, limit = 20): Promise<SearchHit[]> {
  const q = words(query);
  if (q.length === 0 || q.join('').length < 3) return [];
  const hits: SearchHit[] = [];
  const all = getTracks().flatMap((t) => t.units.flatMap((u) => u.lessons));
  for (let i = 0; i < all.length && hits.length < limit; i++) {
    if (i % SLICE === 0) await new Promise((r) => setTimeout(r, 0));
    if (stopped()) return [];
    const lesson = getLesson(all[i].id);
    if (!lesson) continue;
    const has = (s: string) => {
      const f = fold(s);
      return q.every((w) => f.includes(w));
    };
    const found = lesson.exercises.find((e) => has(e.prompt))?.prompt ?? (has(lesson.body) ? lesson.body : null);
    if (found) hits.push({ key: `text-${lesson.id}`, title: lesson.title, subtitle: snippet(found, q[0]), open: { pathname: '/lesson/[id]', params: { id: lesson.id } } });
  }
  return hits;
}
