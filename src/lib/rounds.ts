// Timed rounds with feedback held back until the end. A mock interview is a
// round with several sections, each with its own clock.

import { getLesson, getTracks, type Exercise, type Lesson } from '@/content';
import { shuffled } from '@/lib/shuffle';

export type RoundItem = { lesson: Lesson; exercise: Exercise };
export type Section = { title: string; minutes: number; build: (rng: () => number) => RoundItem[] };
export type RoundSpec = { id: string; title: string; blurb: string; track: string; sections: Section[] };

const lessonsOf = (track: string, match: (id: string) => boolean = () => true): Lesson[] =>
  (getTracks().find((t) => t.id === track)?.units ?? [])
    .flatMap((u) => u.lessons)
    .filter((l) => match(l.id))
    .map((l) => getLesson(l.id)!);

/** Take questions at random, spread over as many lessons as possible. */
export function draw(lessons: readonly Lesson[], count: number, rng: () => number, wanted: (e: Exercise) => boolean = () => true): RoundItem[] {
  const piles = shuffled(
    lessons.map((lesson) => shuffled(lesson.exercises.filter(wanted), rng).map((exercise) => ({ lesson, exercise }))),
    rng,
  );
  const out: RoundItem[] = [];
  for (let i = 0; out.length < count && piles.some((p) => p.length > i); i++) for (const p of piles) if (p[i] && out.length < count) out.push(p[i]);
  return out;
}

const bank = () => lessonsOf('quant', (id) => id.startsWith('quant-set-'));
const level = (d: number) => (e: Exercise) => e.difficulty === d;
const isTrading = (l: Lesson) => l.id === 'quant-set-trading' || l.id === 'quant-set-hard-6';
const written = (e: Exercise) => e.kind === 'short-answer';
const quick = (e: Exercise) => e.kind !== 'short-answer' && e.kind !== 'flashcard';

/** `from` leaves out the trading set where that has a part of its own. */
const probability = (minutes: number, counts: [number, number, number], from: (l: Lesson) => boolean = (l) => !isTrading(l)): Section => ({
  title: 'Probability',
  minutes,
  build: (rng) => counts.flatMap((n, i) => draw(bank().filter(from), n, rng, level(i + 1))),
});
const trading: Section = { title: 'Trading problems', minutes: 8, build: (rng) => draw(bank().filter(isTrading), 3, rng) };
const aloud: Section = { title: 'Think aloud', minutes: 8, build: (rng) => draw(lessonsOf('quant', (id) => id === 'quant-mm-talk'), 3, rng) };
const algorithms = () => lessonsOf('dsa', (id) => !/^(ood|con)-/.test(id));
const concepts: Section = { title: 'Algorithms', minutes: 8, build: (rng) => draw(algorithms(), 8, rng, quick) };
const review: Section = { title: 'Code review', minutes: 10, build: (rng) => draw(lessonsOf('ai-assisted', (id) => id.startsWith('ai-review-set-')), 4, rng) };
const design: Section = {
  title: 'System design',
  minutes: 12,
  build: (rng) => [...draw(lessonsOf('system-design'), 5, rng, quick), ...draw(lessonsOf('system-design'), 1, rng, written)],
};

export const QUANT_ROUNDS: RoundSpec[] = [
  { id: 'probability', title: 'Probability round', blurb: '10 mixed problems, easy to hard', track: 'quant', sections: [probability(30, [4, 4, 2], () => true)] },
  { id: 'trader', title: 'Trader interview', blurb: 'Quick probability, trading problems and questions to answer aloud', track: 'quant', sections: [probability(9, [2, 1, 0]), trading, aloud] },
];
export const MOCKS: RoundSpec[] = [
  { id: 'mock-swe', title: 'Software engineering', blurb: 'Algorithms, code review and system design', track: 'mock', sections: [concepts, review, design] },
  { id: 'mock-quant', title: 'Quant trading', blurb: 'Probability, trading problems, coding concepts and thinking aloud', track: 'mock', sections: [probability(15, [2, 2, 1]), trading, { ...concepts, minutes: 5, build: (rng) => draw(algorithms(), 5, rng, quick) }, aloud] },
  { id: 'mock-ai', title: 'AI-assisted round', blurb: 'Reviewing generated code, judgment and design', track: 'mock', sections: [review, { title: 'Working with AI', minutes: 8, build: (rng) => draw(lessonsOf('ai-assisted', (id) => !id.startsWith('ai-review-set-') && !id.startsWith('ai-prompts-')), 6, rng, quick) }, design] },
];
export const getRound = (id: string) => [...QUANT_ROUNDS, ...MOCKS].find((r) => r.id === id);
export const roundMinutes = (r: RoundSpec) => r.sections.reduce((n, s) => n + s.minutes, 0);
