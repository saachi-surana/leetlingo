import { decodeResult, encodeResult, normalizeCode, type OaResult } from '@/lib/resultCode';

const result: OaResult = { project: 7, lang: 'java', levelsPassed: 3, score: 712, minutes: 84, date: '2026-12-23' };

it('round-trips every field, including the extremes', () => {
  for (const r of [
    result,
    { ...result, project: 0, lang: 'python' as const, levelsPassed: 0, score: 0, minutes: 0, date: '2025-01-01' },
    { ...result, project: 511, lang: 'cpp' as const, levelsPassed: 7, score: 1000, minutes: 511, date: '2047-01-01' },
  ])
    expect(decodeResult(encodeResult(r))).toEqual(r);
});
it('looks like a code and forgives how it is typed', () => {
  const code = encodeResult(result);
  expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){2}$/);
  expect(decodeResult(` ${code.toLowerCase().replaceAll('-', ' ')} `)).toEqual(result);
  expect(normalizeCode('oil-1')).toBe('0111');
});
it('rejects every single-character typo', () => {
  const code = encodeResult(result).replaceAll('-', '');
  for (let i = 0; i < code.length; i++)
    for (const ch of '0123456789ABCDEFGHJKMNPQRSTVWXYZ')
      if (ch !== code[i]) expect(decodeResult(code.slice(0, i) + ch + code.slice(i + 1))).toBeNull();
});
it('rejects nearly all swapped neighbours, wrong lengths and junk', () => {
  expect(['', 'ABCD', 'UUUU-UUUU-UUUU', '!!!!-!!!!-!!!!', `${encodeResult(result)}0`].map(decodeResult)).toEqual([null, null, null, null, null]);
  let missed = 0;
  let tried = 0;
  for (let score = 0; score < 300; score++) {
    const c = encodeResult({ ...result, score }).replaceAll('-', '');
    for (let i = 0; i + 1 < c.length; i++) {
      if (c[i] === c[i + 1]) continue;
      tried++;
      if (decodeResult(c.slice(0, i) + c[i + 1] + c[i] + c.slice(i + 2))) missed++;
    }
  }
  expect(missed / tried).toBeLessThan(0.01);
});
it('refuses values that do not fit, and caps time and score', () => {
  expect(() => encodeResult({ ...result, project: 512 })).toThrow(/project/);
  expect(() => encodeResult({ ...result, date: '2024-12-31' })).toThrow(/day/);
  expect(decodeResult(encodeResult({ ...result, minutes: 9999, score: 1200 }))).toMatchObject({ minutes: 511, score: 1000 });
});
