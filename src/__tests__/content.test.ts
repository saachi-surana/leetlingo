import { loadContent, validateContent } from '../../scripts/content/lib';

const ex = (id: string, over: object = {}) => ({
  id,
  kind: 'multiple-choice',
  prompt: `prompt ${id}`,
  options: ['a', 'b'],
  answer: 0,
  explanation: 'because',
  ...over,
});
const lesson = (id: string, over: object = {}) => ({
  file: `content/t/u/${id}.json`,
  folder: 't',
  unitFolder: 'u',
  lesson: { id, track: 't', unit: 'u', title: id, minutes: 5, order: 1, version: 1, prerequisites: [] as string[], body: 'text', exercises: [ex(`${id}-q1`)], ...over },
});
const tracks = [{ id: 't', folder: 't', title: 'T', blurb: 'B', order: 1, units: [{ id: 'u', title: 'U', blurb: 'B' }] }];
const errors = (...lessons: ReturnType<typeof lesson>[]) => validateContent({ tracks, lessons }).join('\n');

it('accepts valid content, including everything bundled', () => {
  expect(errors(lesson('a'), lesson('b', { prerequisites: ['a'] }))).toBe('');
  expect(validateContent(loadContent())).toEqual([]);
});
it('rejects a track whose right option is always in the same place', () => {
  const many = (answer: (i: number) => number) => lesson('a', { exercises: Array.from({ length: 24 }, (_, i) => ex(`q${i}`, { options: ['a', 'b', 'c'], answer: answer(i) })) });
  expect(errors(many(() => 1))).toMatch(/right option is number 2 in 24 of 24/);
  expect(errors(many((i) => i % 3))).toBe('');
});
it.each([
  ['a duplicate exercise id', [lesson('a', { exercises: [ex('q'), ex('q', { prompt: 'other' })] })], /duplicate id "q"/],
  ['a missing explanation', [lesson('a', { exercises: [ex('q', { explanation: ' ' })] })], /missing explanation/],
  ['an answer out of range', [lesson('a', { exercises: [ex('q', { answer: 2 })] })], /answer is not an option/],
  ['duplicate options', [lesson('a', { exercises: [ex('q', { options: ['Same', 'same '] })] })], /duplicate options/],
  ['an empty lesson', [lesson('a', { exercises: [] })], /no exercises/],
  ['a missing body', [lesson('a', { body: '' })], /missing body/],
  ['an unknown prerequisite', [lesson('a', { prerequisites: ['zz'] })], /unknown prerequisite "zz"/],
  ['a prerequisite cycle', [lesson('a', { prerequisites: ['b'] }), lesson('b', { prerequisites: ['a'] })], /cycle: a -> b -> a/],
  ['a NaN answer', [lesson('a', { exercises: [ex('q', { kind: 'numeric', answer: NaN, tolerance: 0 })] })], /must be a number/],
  ['a bug line outside the code', [lesson('a', { exercises: [ex('q', { kind: 'find-the-bug', code: { source: 'x' }, bugLines: [2] })] })], /outside the code/],
  ['an all-correct multi-select', [lesson('a', { exercises: [ex('q', { kind: 'multi-select', answers: [0, 1] })] })], /every option is correct/],
  ['an unknown kind', [lesson('a', { exercises: [ex('q', { kind: 'essay' })] })], /unknown kind/],
  ['a repeated question', [lesson('a', { exercises: [ex('q1', { prompt: 'Same?' }), ex('q2', { prompt: 'same? ' })] })], /same prompt/],
  ['a question that needs the one before it', [lesson('a', { exercises: [ex('q', { prompt: 'In the last question, what changes?' })] })], /does not show/],
  ['an explanation by position', [lesson('a', { exercises: [ex('q', { explanation: 'The first two are wrong.' })] })], /shuffled on screen/],
  ['a give-away length', [lesson('a', { exercises: [ex('q', { options: ['x'.repeat(80), 'short'] })] })], /stands out by length/],
])('rejects %s', (_name, lessons, message) => {
  expect(errors(...(lessons as ReturnType<typeof lesson>[]))).toMatch(message as RegExp);
});
