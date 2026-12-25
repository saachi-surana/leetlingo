import { parseBlocks, parseInline, plainText } from '@/lib/markdown';

it('parses every block type', () => {
  const md = `## Title
A line
continues.

- one
  more
- two

1. first
2. second

> note a
> note b

| a | b |
|---|---|
| 1 \\| 2 | 3 |

\`\`\`java
int x = 1;

// - not a list
\`\`\`
after`;
  expect(parseBlocks(md)).toEqual([
    { type: 'heading', text: 'Title' },
    { type: 'paragraph', text: 'A line continues.' },
    { type: 'list', ordered: false, items: ['one more', 'two'] },
    { type: 'list', ordered: true, items: ['first', 'second'] },
    { type: 'note', text: 'note a note b' },
    { type: 'table', head: ['a', 'b'], rows: [['1 | 2', '3']] },
    { type: 'code', lang: 'java', source: 'int x = 1;\n\n// - not a list' },
    { type: 'paragraph', text: 'after' },
  ]);
});

it('always terminates and keeps text on odd input', () => {
  expect(parseBlocks('')).toEqual([]);
  expect(parseBlocks('```\nunclosed')).toEqual([{ type: 'code', lang: '', source: 'unclosed' }]);
  expect(parseBlocks('-5 is negative')).toEqual([{ type: 'paragraph', text: '-5 is negative' }]);
});

it('parses inline marks', () => {
  expect(parseInline('a **b** `c*d`')).toEqual([{ text: 'a ' }, { text: 'b', bold: true }, { text: ' ' }, { text: 'c*d', code: true }]);
  expect(parseInline('the *smallest* one')).toEqual([{ text: 'the ' }, { text: 'smallest', italic: true }, { text: ' one' }]);
  expect(plainText('a*b*c, 4 * x * 2 and SELECT *')).toBe('a*b*c, 4 * x * 2 and SELECT *');
  expect(plainText('2 * 3 ** 4 and `x`')).toBe('2 * 3 ** 4 and x');
});
