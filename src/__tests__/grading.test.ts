import type { Exercise } from '@/content/types';
import { decimalsNeeded, displayOrder, grade, parseNumber } from '@/lib/grading';

const base = { id: 'x', prompt: 'p', explanation: 'e' };

describe('parseNumber', () => {
  it.each([
    ['0.25', 0.25],
    [' 1,200 ', 1200],
    ['1,234,567.5', 1234567.5],
    ['1/6', 1 / 6],
    ['-3/4', -0.75],
    ['2 1/2', 2.5],
    ['-1 1/2', -1.5],
    ['25%', 0.25],
    ['1/2%', 0.005],
    ['.5', 0.5],
    ['5.', 5],
    ['1.5e3', 1500],
    ['\u22123', -3],
    ['$40', 40],
  ])('reads %s', (text, value) => expect(parseNumber(text)).toBeCloseTo(value, 10));
  it.each(['', 'abc', '1/0', '1/2/3', '--1', '1 2', '%', '1,2'])('rejects %j', (t) => expect(parseNumber(t)).toBeNull());
  it('keeps percent as is when the answer is in percent', () => {
    expect(parseNumber('25%', '%')).toBe(25);
    expect(parseNumber('25', '%')).toBe(25);
  });
});

describe('grade', () => {
  const num: Exercise = { ...base, kind: 'numeric', answer: 1 / 6, tolerance: 0.001 };
  it('accepts numbers within tolerance only', () => {
    expect(grade(num, { kind: 'number', text: '1/6' })).toBe(true);
    expect(grade(num, { kind: 'number', text: '0.167' })).toBe(true);
    expect(grade(num, { kind: 'number', text: '0.17' })).toBe(false);
    expect(grade(num, { kind: 'number', text: '' })).toBe(false);
  });
  it('allows an exact decimal at zero tolerance', () => {
    expect(grade({ ...base, kind: 'numeric', answer: 0.3, tolerance: 0 }, { kind: 'number', text: '0.3' })).toBe(true);
  });
  it('needs exactly the right set for multi-select', () => {
    const ex: Exercise = { ...base, kind: 'multi-select', options: ['a', 'b', 'c'], answers: [0, 2] };
    expect(grade(ex, { kind: 'choices', indices: [2, 0] })).toBe(true);
    expect(grade(ex, { kind: 'choices', indices: [0] })).toBe(false);
    expect(grade(ex, { kind: 'choices', indices: [0, 1, 2] })).toBe(false);
  });
  it('checks order', () => {
    const ex: Exercise = { ...base, kind: 'order-steps', steps: ['a', 'b', 'c'] };
    expect(grade(ex, { kind: 'order', order: [0, 1, 2] })).toBe(true);
    expect(grade(ex, { kind: 'order', order: [1, 0, 2] })).toBe(false);
  });
  it('accepts any faulty line, and "no bug" only when there is none', () => {
    const ex: Exercise = { ...base, kind: 'find-the-bug', code: { lang: 'java', source: 'a\nb\nc' }, bugLines: [2, 3] };
    expect(grade(ex, { kind: 'lines', lines: [3] })).toBe(true);
    expect(grade(ex, { kind: 'lines', lines: [1, 2] })).toBe(false);
    expect(grade(ex, { kind: 'lines', lines: [] })).toBe(false);
    expect(grade({ ...ex, bugLines: [] }, { kind: 'lines', lines: [] })).toBe(true);
    expect(grade({ ...ex, bugLines: [] }, { kind: 'lines', lines: [1] })).toBe(false);
  });
  it('counts a self-graded item only when fully right, and rejects a mismatched response', () => {
    const ex: Exercise = { ...base, kind: 'flashcard', back: 'b' };
    expect(grade(ex, { kind: 'self', grade: 'got-it' })).toBe(true);
    expect(grade(ex, { kind: 'self', grade: 'partly' })).toBe(false);
    expect(grade(ex, { kind: 'choice', index: 0 })).toBe(false);
  });
});

describe('displayOrder', () => {
  const mc = (id: string): Exercise => ({ ...base, id, kind: 'multiple-choice', options: ['a', 'b', 'c', 'd'], answer: 0 });
  it('is a stable permutation for a seed', () => {
    expect(displayOrder(mc('a'), 7)).toEqual(displayOrder(mc('a'), 7));
    expect([...displayOrder(mc('a'), 7)].sort()).toEqual([0, 1, 2, 3]);
  });
  it('spreads the right answer over every position', () => {
    const at = [0, 0, 0, 0];
    for (let s = 0; s < 4000; s++) at[displayOrder(mc('q'), s).indexOf(0)]++;
    for (const n of at) expect(Math.abs(n - 1000)).toBeLessThan(150);
  });
  it('respects a natural order, and never shows steps already solved', () => {
    expect(displayOrder({ ...mc('a'), keepOrder: true } as Exercise, 3)).toEqual([0, 1, 2, 3]);
    const steps: Exercise = { ...base, kind: 'order-steps', steps: ['a', 'b', 'c'] };
    for (let s = 0; s < 200; s++) expect(displayOrder(steps, s)).not.toEqual([0, 1, 2]);
  });
});

it('says when two decimals are not enough', () => {
  const e = (answer: number, tolerance: number) => ({ kind: 'numeric', id: 'x', prompt: 'x', explanation: 'x', answer, tolerance }) as Extract<Exercise, { kind: 'numeric' }>;
  expect(decimalsNeeded(e(0.81757, 0.0006))).toBe(3);
  expect(decimalsNeeded(e(1 / 70, 0.0000857))).toBe(4);
  expect(decimalsNeeded(e(0.00144, 0.0000086))).toBe(5);
  expect(decimalsNeeded(e(0.25, 0.0006))).toBeNull();
  expect(decimalsNeeded(e(6.2837, 0.01))).toBeNull();
  expect(decimalsNeeded(e(12, 0))).toBeNull();
});
