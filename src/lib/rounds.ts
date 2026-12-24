// Mock rounds: a timed list of questions, with feedback held back until the end.

import { getLesson, getTracks, type Exercise, type Lesson } from '@/content';
import { shuffled } from '@/lib/shuffle';

export type RoundItem = { lesson: Lesson; exercise: Exercise };
export type RoundSpec = { id: string; title: string; blurb: string; minutes: number; build: (rng: () => number) => RoundItem[] };

const lessonsOf = (track: string, match: (id: string) => boolean): Lesson[] =>
  (getTracks().find((t) => t.id === track)?.units ?? []).flatMap((u) => u.lessons).filter((l) => match(l.id)).map((l) => getLesson(l.id)!);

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

export const QUANT_ROUNDS: RoundSpec[] = [
  {
    id: 'probability',
    title: 'Probability round',
    blurb: '10 mixed problems, easy to hard',
    minutes: 30,
    build: (rng) => [...draw(bank(), 4, rng, level(1)), ...draw(bank(), 4, rng, level(2)), ...draw(bank(), 2, rng, level(3))],
  },
  {
    id: 'trader',
    title: 'Trader interview',
    blurb: 'Quick probability, trading problems and questions to answer aloud',
    minutes: 25,
    build: (rng) => {
      const trading = (e: Lesson) => e.id === 'quant-set-trading';
      return [
        ...draw(bank().filter((l) => !trading(l)), 3, rng, (e) => e.difficulty !== 3),
        ...draw(bank().filter(trading), 3, rng),
        ...draw(lessonsOf('quant', (id) => id === 'quant-mm-talk'), 3, rng),
      ];
    },
  },
];
