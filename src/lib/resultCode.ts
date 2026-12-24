// The short code the laptop runner prints and the app accepts. The runner
// imports this same file, so keep it free of app imports and of TypeScript
// syntax that cannot simply be erased.

/** Bit widths, most significant first. Total 48, plus a 12-bit checksum: 12 characters. */
const FIELDS = [
  ['version', 2],
  ['project', 9],
  ['lang', 2],
  ['levelsPassed', 3],
  ['score', 10],
  ['minutes', 9],
  ['day', 13],
] as const;
const CHECK_BITS = 12;
const VERSION = 1;
/** Crockford base 32: no I, L, O or U. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const EPOCH = Date.UTC(2025, 0, 1);
const DAY_MS = 86_400_000;

export const RESULT_LANGS = ['java', 'python', 'cpp'] as const;
export type ResultLang = (typeof RESULT_LANGS)[number];

export type OaResult = {
  /** The number in the project's project.json. */
  project: number;
  lang: ResultLang;
  levelsPassed: number;
  /** 0 to 1000. An estimate, not an official score. */
  score: number;
  minutes: number;
  /** Local date the session finished, YYYY-MM-DD. */
  date: string;
};

function checksum(value: bigint): bigint {
  // FNV-1a over the six payload bytes, folded to 12 bits.
  let h = 0x811c9dc5;
  for (let i = 5n; i >= 0n; i--) h = Math.imul(h ^ Number((value >> (i * 8n)) & 0xffn), 0x01000193) >>> 0;
  return BigInt((h ^ (h >>> 12) ^ (h >>> 24)) & 0xfff);
}

export function encodeResult(r: OaResult): string {
  const values: Record<string, number> = {
    version: VERSION,
    project: r.project,
    lang: RESULT_LANGS.indexOf(r.lang),
    levelsPassed: r.levelsPassed,
    score: Math.max(0, Math.min(1000, Math.round(r.score))),
    minutes: Math.max(0, Math.min(511, Math.round(r.minutes))),
    day: Math.round((Date.parse(`${r.date}T00:00:00Z`) - EPOCH) / DAY_MS),
  };
  let bits = 0n;
  for (const [name, width] of FIELDS) {
    const v = values[name];
    if (!Number.isInteger(v) || v < 0 || v >= 2 ** width) throw new Error(`${name} is out of range: ${v}`);
    bits = (bits << BigInt(width)) | BigInt(v);
  }
  bits = (bits << BigInt(CHECK_BITS)) | checksum(bits);
  let out = '';
  for (let i = 0; i < 12; i++) {
    out = ALPHABET[Number(bits & 31n)] + out;
    bits >>= 5n;
  }
  return `${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8)}`;
}

/** Uppercase, common misreadings fixed, spaces and dashes dropped. */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}

/** The result in a code, or null when it was mistyped. */
export function decodeResult(input: string): OaResult | null {
  const code = normalizeCode(input);
  if (code.length !== 12) return null;
  let bits = 0n;
  for (const ch of code) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) return null;
    bits = (bits << 5n) | BigInt(v);
  }
  const payload = bits >> BigInt(CHECK_BITS);
  if (checksum(payload) !== (bits & 0xfffn)) return null;
  const values: Record<string, number> = {};
  let rest = payload;
  for (const [name, width] of [...FIELDS].reverse()) {
    values[name] = Number(rest & ((1n << BigInt(width)) - 1n));
    rest >>= BigInt(width);
  }
  const lang = RESULT_LANGS[values.lang];
  if (values.version !== VERSION || !lang || values.score > 1000) return null;
  return {
    project: values.project,
    lang,
    levelsPassed: values.levelsPassed,
    score: values.score,
    minutes: values.minutes,
    date: new Date(EPOCH + values.day * DAY_MS).toISOString().slice(0, 10),
  };
}
