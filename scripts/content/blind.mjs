#!/usr/bin/env node
// Blind check of the content: someone answers the questions without seeing the
// stored answers, then the two are compared.
//
//   blind.mjs export <dir> [--all-quant] [--changed-since <git ref>]
//   blind.mjs compare <dir> <batch>   needs <dir>/<batch>/answers.json
//   blind.mjs reveal <dir> <batch>    lesson text and explanations, afterwards
//
// `answers.json` maps an exercise id to an answer: a letter, a list of letters,
// a number, an order of letters, a list of bug lines ([] for "no bug") or text.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const { loadContent } = createRequire(import.meta.url)('./lib.js');
const [command, dir, ...rest] = process.argv.slice(2);
const ORDER = ['dsa', 'cpp', 'system-design', 'oa', 'ai-assisted', 'sql', 'behavioral', 'quant'];
const SIZE = 25;
const letter = (i) => String.fromCharCode(65 + i);

/** The same shuffle every time, so that compare can undo it. */
function shuffled(steps, id) {
  let seed = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  const order = steps.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const j = (seed >>> 8) % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function question(ex) {
  const out = [`### ${ex.id} (${ex.kind})`, '', ex.prompt, ''];
  if (ex.code) {
    const lines = ex.code.source.split('\n');
    out.push('```' + (ex.code.lang ?? ''), ...(ex.kind === 'find-the-bug' ? lines.map((l, i) => `${String(i + 1).padStart(3)}  ${l}`) : lines), '```', '');
  }
  if (ex.options) out.push(...ex.options.map((o, i) => `${letter(i)}. ${o}`), '');
  if (ex.steps) out.push(...shuffled(ex.steps, ex.id).map((s, i) => `${letter(i)}. ${ex.steps[s]}`), '');
  if (ex.unit) out.push(`(answer in ${ex.unit})`, '');
  return out.join('\n');
}

function verdict(ex, given) {
  if (given === undefined) return 'NOT ANSWERED';
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const list = [].concat(given);
  switch (ex.kind) {
    case 'multiple-choice':
      return String(given).trim()[0]?.toUpperCase() === letter(ex.answer) ? null : `stored ${letter(ex.answer)}, given ${given}`;
    case 'multi-select': {
      const want = ex.answers.map(letter).sort();
      return same(want, list.map((x) => String(x).toUpperCase()).sort()) ? null : `stored ${want}, given ${list}`;
    }
    case 'numeric':
      return Math.abs(Number(given) - ex.answer) <= ex.tolerance + 1e-9 ? null : `stored ${ex.answer} ± ${ex.tolerance}, given ${given}`;
    case 'order-steps': {
      const order = shuffled(ex.steps, ex.id);
      const want = ex.steps.map((_, i) => letter(order.indexOf(i)));
      return same(want, list) ? null : `stored order ${want}, given ${list}`;
    }
    case 'find-the-bug': {
      // As the app grades it: one line outside the list is a wrong answer.
      const hit = ex.bugLines.length === 0 ? list.length === 0 : list.length > 0 && list.every((n) => ex.bugLines.includes(Number(n)));
      return hit ? null : `stored bug lines [${ex.bugLines}], given [${list}]`;
    }
    default:
      return null; // judged by reading, in reveal
  }
}

const content = loadContent();
const exercises = new Map(content.lessons.flatMap((l) => l.lesson.exercises.map((e) => [e.id, e])));

if (command === 'export') {
  const since = rest.includes('--changed-since') ? rest[rest.indexOf('--changed-since') + 1] : null;
  let lessons = content.lessons;
  let isNew = () => true;
  if (since) {
    // Only exercises whose text differs from that commit.
    const before = new Map();
    for (const l of lessons) {
      try {
        const old = JSON.parse(execFileSync('git', ['show', `${since}:${l.file}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
        for (const e of old.exercises) before.set(e.id, JSON.stringify(e));
      } catch {
        // A new file.
      }
    }
    isNew = (e) => before.get(e.id) !== JSON.stringify(e);
  }
  const wanted = (l, e) => isNew(e) && (l.folder !== 'quant' || e.kind !== 'numeric' || rest.includes('--all-quant'));
  let n = 0;
  for (const track of [...ORDER, ...content.tracks.map((t) => t.id).filter((id) => !ORDER.includes(id))]) {
    const own = content.lessons.filter((l) => l.folder === track).sort((a, b) => a.unitFolder.localeCompare(b.unitFolder) || a.lesson.order - b.lesson.order);
    let batch = [];
    const flush = () => {
      if (batch.length === 0) return;
      const name = `${String(++n).padStart(2, '0')}-${track}`;
      mkdirSync(path.join(dir, name), { recursive: true });
      const ids = batch.flatMap((b) => b.ids);
      writeFileSync(path.join(dir, name, 'questions.md'), ids.map((id) => question(exercises.get(id))).join('\n'));
      writeFileSync(path.join(dir, name, 'ids.json'), JSON.stringify(batch));
      console.log(`${name}: ${ids.length}`);
      batch = [];
    };
    for (const l of own) {
      const ids = l.lesson.exercises.filter((e) => wanted(l, e)).map((e) => e.id);
      if (ids.length === 0) continue;
      batch.push({ lesson: l.lesson.id, ids });
      if (batch.reduce((sum, b) => sum + b.ids.length, 0) >= SIZE - 2) flush();
    }
    flush();
  }
} else if (command === 'compare' || command === 'reveal') {
  const folder = path.join(dir, rest[0]);
  const batch = JSON.parse(readFileSync(path.join(folder, 'ids.json'), 'utf8'));
  const file = path.join(folder, 'answers.json');
  if (!existsSync(file)) {
    console.error('Write answers.json first.');
    process.exit(1);
  }
  const answers = JSON.parse(readFileSync(file, 'utf8'));
  const missing = batch.flatMap((b) => b.ids).filter((id) => !(id in answers));
  if (missing.length) {
    console.error(`No answer yet for ${missing.join(', ')}`);
    process.exit(1);
  }
  // The first answers are the blind ones. Keep them.
  const frozen = path.join(folder, 'answers.frozen.json');
  if (!existsSync(frozen)) writeFileSync(frozen, readFileSync(file));
  const blind = JSON.parse(readFileSync(frozen, 'utf8'));
  for (const { lesson: id, ids } of batch) {
    const { lesson } = content.lessons.find((l) => l.lesson.id === id);
    if (command === 'reveal') console.log(`\n# LESSON ${id}: ${lesson.title}\n\n${lesson.body}\n`);
    for (const e of ids.map((x) => exercises.get(x))) {
      const v = verdict(e, blind[e.id]);
      if (v) console.log(`MISMATCH ${e.id}: ${v}`);
      if (command === 'compare') continue;
      const stored = { 'multiple-choice': () => letter(e.answer), 'multi-select': () => e.answers.map(letter).join(), numeric: () => `${e.answer} ± ${e.tolerance}`, 'find-the-bug': () => `lines [${e.bugLines}]` }[e.kind]?.();
      console.log(`- ${e.id}${stored ? ` stored: ${stored}` : ''}`);
      if (e.hints) console.log(`  hints: ${e.hints.join(' | ')}`);
      if (e.back) console.log(`  back: ${e.back}`);
      if (e.modelAnswer) console.log(`  model answer: ${e.modelAnswer}\n  checklist: ${e.checklist.join(' | ')}`);
      if (e.fix) console.log(`  fix:\n${e.fix}`);
      console.log(`  explanation: ${e.explanation}`);
    }
  }
} else {
  console.error('Usage: blind.mjs export|compare|reveal <dir> [batch]');
  process.exit(1);
}
