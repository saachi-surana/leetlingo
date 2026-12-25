import type { Exercise } from '@/content/types';
import { hashString, seededRandom, shuffled } from '@/lib/shuffle';

/** How well the learner says they did on a self-graded item. */
export type SelfGrade = 'got-it' | 'partly' | 'missed';

/** What the learner submitted. Indices always refer to the stored order, never
 *  the shuffled order on screen. */
export type Response =
  | { kind: 'choice'; index: number }
  | { kind: 'choices'; indices: number[] }
  | { kind: 'number'; text: string }
  | { kind: 'order'; order: number[] }
  | { kind: 'lines'; lines: number[] }
  | { kind: 'self'; grade: SelfGrade; text?: string };

/**
 * Read a number the way people type one: "0.25", "1,200", "25%", "1/6",
 * "2 1/2", "-3", "1.5e3". Null when it is not a number. A percent sign divides
 * by 100 unless the answer is itself asked for in percent.
 */
export function parseNumber(input: string, unit?: string): number | null {
  let s = input.trim().replace(/[\u2212\u2013]/g, '-').replace(/^\$/, '').replace(/,(?=\d{3}(\D|$))/g, '');
  const percent = /%$/.test(s);
  if (percent) s = s.slice(0, -1).trim();
  const N = String.raw`\d+(?:\.\d*)?|\.\d+`;
  let value: number;
  let m: RegExpExecArray | null;
  if ((m = new RegExp(String.raw`^([+-]?)(\d+)\s+(\d+)\s*/\s*(\d+)$`).exec(s))) {
    value = (m[1] === '-' ? -1 : 1) * (Number(m[2]) + Number(m[3]) / Number(m[4]));
  } else if ((m = new RegExp(`^([+-]?(?:${N}))\\s*/\\s*(${N})$`).exec(s))) {
    value = Number(m[1]) / Number(m[2]);
  } else if (new RegExp(`^[+-]?(?:${N})(?:e[+-]?\\d+)?$`, 'i').test(s)) {
    value = Number(s);
  } else {
    return null;
  }
  if (!Number.isFinite(value)) return null;
  return percent && unit !== '%' ? value / 100 : value;
}

const sameSet = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && new Set(a).size === a.length && a.every((x) => b.includes(x));

/** Whether a response is right. A response of the wrong type is wrong. */
export function grade(exercise: Exercise, response: Response): boolean {
  switch (exercise.kind) {
    case 'multiple-choice':
      return response.kind === 'choice' && response.index === exercise.answer;
    case 'multi-select':
      return response.kind === 'choices' && sameSet(response.indices, exercise.answers);
    case 'numeric': {
      if (response.kind !== 'number') return false;
      const value = parseNumber(response.text, exercise.unit);
      // The small slack absorbs floating-point error at the edge of tolerance.
      return value !== null && Math.abs(value - exercise.answer) <= exercise.tolerance + 1e-9 * Math.max(1, Math.abs(exercise.answer));
    }
    case 'order-steps':
      return response.kind === 'order' && response.order.length === exercise.steps.length && response.order.every((v, i) => v === i);
    case 'find-the-bug':
      // Any faulty line will do, but marking a correct line is a miss.
      if (response.kind !== 'lines') return false;
      if (exercise.bugLines.length === 0) return response.lines.length === 0;
      return response.lines.length > 0 && response.lines.every((l) => exercise.bugLines.includes(l));
    case 'short-answer':
    case 'flashcard':
      return response.kind === 'self' && response.grade === 'got-it';
  }
}

/** Stored indices in display order. The same seed always gives the same order. */
export function displayOrder(exercise: Exercise, seed: number): number[] {
  const count =
    exercise.kind === 'order-steps'
      ? exercise.steps.length
      : exercise.kind === 'multiple-choice' || exercise.kind === 'multi-select'
        ? exercise.options.length
        : 0;
  const natural = Array.from({ length: count }, (_, i) => i);
  if ('keepOrder' in exercise && exercise.keepOrder) return natural;
  const order = shuffled(natural, seededRandom(seed ^ hashString(exercise.id)));
  // Steps must never start out already solved.
  if (exercise.kind === 'order-steps' && order.every((v, i) => v === i)) order.push(order.shift()!);
  return order;
}

/** How many decimals an answer needs, or null when 2 are enough. The learner
 *  has to be told, or loses a point for rounding. */
export function decimalsNeeded(e: Extract<Exercise, { kind: 'numeric' }>): number | null {
  const accepted = (d: number) => Math.abs(Math.round(e.answer * 10 ** d) / 10 ** d - e.answer) <= e.tolerance;
  if (accepted(2)) return null;
  for (let d = 3; d < 8; d++) if (accepted(d)) return d;
  return 8;
}
