// The test file format. One file per level:
//
//   # name of the case
//   deposit acct 50 -> 50
//   top 2 -> ["a(5)","b(3)"]
//   close acct            (no expected value: the result is not checked)
//
// Words are numbers, true/false/null, JSON, or bare strings. A line starting
// with `new` passes constructor arguments. $BASE is the mock server address.
// @range:1:5 is [1,2,3,4,5] and @repeat:7:3 is [7,7,7], for large inputs.

export function parseValue(word) {
  const big = /^@(range|repeat):(-?\d+):(-?\d+)$/.exec(word);
  if (big) {
    const [a, b] = [Number(big[2]), Number(big[3])];
    return big[1] === 'repeat' ? Array(b).fill(a) : Array.from({ length: b - a + 1 }, (_, i) => a + i);
  }
  if (/^-?\d+(\.\d+)?$/.test(word) || /^(true|false|null)$/.test(word) || /^["[{]/.test(word)) return JSON.parse(word);
  return word;
}

/** Split a line into words, keeping JSON strings and (nested) arrays whole. */
export function splitWords(line) {
  const words = [];
  let i = 0;
  while (i < line.length) {
    if (/\s/.test(line[i])) {
      i++;
      continue;
    }
    const start = i;
    let depth = 0;
    let quoted = false;
    for (; i < line.length; i++) {
      const c = line[i];
      if (quoted) {
        if (c === '\\') i++;
        else if (c === '"') quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === '[' || c === '{') depth++;
      else if (c === ']' || c === '}') depth--;
      else if (depth === 0 && /\s/.test(c)) break;
    }
    words.push(line.slice(start, i));
  }
  return words;
}

export function parseCases(text, file = 'tests') {
  const cases = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    if (line.startsWith('#')) {
      cases.push({ name: line.slice(1).trim(), args: [], calls: [] });
      return;
    }
    const current = cases.at(-1);
    if (!current) throw new Error(`${file}:${i + 1}: a call before the first "# case name"`);
    try {
      const words = splitWords(line);
      const arrow = words.indexOf('->');
      const args = words.slice(1, arrow < 0 ? undefined : arrow).map(parseValue);
      if (words[0] === 'new') {
        current.args = args;
      } else {
        if (arrow >= 0 && words.length !== arrow + 2) throw new Error('expected one value after ->');
        current.calls.push({ method: words[0], args, ...(arrow < 0 ? {} : { expected: parseValue(words[arrow + 1]) }) });
      }
    } catch (e) {
      throw new Error(`${file}:${i + 1}: ${e.message}`);
    }
  });
  for (const c of cases) if (c.calls.length === 0) throw new Error(`${file}: "${c.name}" has no calls`);
  return cases;
}

export function sameValue(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a === b || Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => sameValue(x, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => k in b && sameValue(a[k], b[k]));
  }
  return a === b;
}

const short = (s) => (s.length > 160 ? `${s.slice(0, 150)}… (${s.length} characters)` : s);
export const formatCall = (c) => `${c.method}(${c.args.map((a) => short(JSON.stringify(a))).join(', ')})`;
