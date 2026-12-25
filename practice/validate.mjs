#!/usr/bin/env node
// Proves the practice material works. For every project and language:
//   - the solution for each level passes that level and all earlier ones
//   - the starter fails, and the previous level's solution fails the new level
// For every code review: the test fails on the code shown and passes on the fix,
// or passes on the code if it is said to have no bug. The app shows this code.
// Unchanged projects are skipped using a hash of their files; --all reruns them.

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { availableParallelism, tmpdir } from 'node:os';
import path from 'node:path';

import { LANGUAGES } from './lib/languages.mjs';
import { listProjects, listReviews, PRACTICE } from './lib/projects.mjs';
import { runGroups } from './lib/run.mjs';

const { loadContent } = createRequire(import.meta.url)('../scripts/content/lib.js');

const CACHE = path.resolve(PRACTICE, '..', 'node_modules', '.cache', 'practice-validation.json');
const all = process.argv.includes('--all');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));

function hashDir(dir, hash = createHash('sha256')) {
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) hashDir(p, hash);
    else hash.update(path.relative(PRACTICE, p)).update('\0').update(readFileSync(p)).update('\0');
  }
  return hash;
}
const toolsHash = hashDir(path.join(PRACTICE, 'lib')).update(hashDir(path.join(PRACTICE, 'harness')).digest('hex')).digest('hex');
const cache = !all && existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};

/** Every check for one project in one language, as independent jobs. */
function jobsFor(project, lang) {
  const where = `${project.id} ${lang}`;
  const groups = project.levels.map((l) => l.group);
  const jobs = [];
  const check = (label, dir, wanted, judge) =>
    jobs.push(async () => {
      if (!existsSync(dir)) return [`${where}: ${label} is missing`];
      const r = await runGroups(lang, dir, wanted, { server: await project.server(), timeoutMs: 8000 });
      if (r.compileError) return [`${where}: ${label} does not compile\n${r.compileError}`];
      return [...(r.warnings ? [`compiles with warnings\n${r.warnings}`] : []), ...judge(r.groups)].map((m) => `${where}: ${label} ${m}`);
    });
  const mustPass = (results) =>
    results.flatMap((g, i) => g.failures.map((f) => `fails level ${i + 1}, "${f.name}"\n    ${f.trace.slice(-3).join('\n    ')}\n    → ${f.message}`));

  if (project.independent) {
    check('solution', project.solution(lang, 1), groups, mustPass);
    check('starter', project.starter(lang), groups, (r) => r.flatMap((g, i) => (g.passed === g.total ? [`already passes task ${i + 1}`] : [])));
    return jobs;
  }
  check('starter', project.starter(lang), groups.slice(0, 1), (r) => (r[0].failures.length === 0 ? ['already passes level 1'] : []));
  for (let n = 1; n <= project.levels.length; n++) {
    check(`level ${n} solution`, project.solution(lang, n), groups.slice(0, n + 1), (r) => [
      ...mustPass(r.slice(0, n)),
      ...(r[n] && r[n].failures.length === 0 ? [`already passes level ${n + 1}, so that level tests nothing new`] : []),
    ]);
  }
  return jobs;
}

const languages = Object.keys(LANGUAGES).filter((lang) => {
  const ok = LANGUAGES[lang].available();
  if (!ok) console.log(`${LANGUAGES[lang].label} is not installed: its solutions are NOT verified. ${LANGUAGES[lang].missing}`);
  return ok;
});

const errors = [];
const queue = [];
let skipped = 0;
for (const project of listProjects().filter((p) => only.length === 0 || only.includes(p.id))) {
  const hash = createHash('sha256').update(toolsHash).update(hashDir(project.dir).digest('hex')).digest('hex');
  for (const lang of languages) {
    if (!existsSync(project.starter(lang))) continue;
    const key = `${project.id}:${lang}`;
    if (cache[key] === hash) {
      skipped++;
      continue;
    }
    const jobs = jobsFor(project, lang);
    let left = jobs.length;
    let clean = true;
    for (const job of jobs)
      queue.push(async () => {
        const found = await job();
        if (found.length > 0) clean = false;
        errors.push(...found);
        if (--left === 0) {
          if (clean) cache[key] = hash;
          else delete cache[key];
        }
      });
  }
}
/** Run a review's test on one version of its code. */
async function testReview(review, version) {
  const dir = mkdtempSync(path.join(tmpdir(), 'review-'));
  try {
    cpSync(path.join(review.dir, version), dir, { recursive: true });
    if (existsSync(path.join(review.dir, 'driver'))) cpSync(path.join(review.dir, 'driver'), dir, { recursive: true });
    const r = await runGroups(review.lang, dir, [review.group], { timeoutMs: 2500 });
    return r.compileError ? { compileError: r.compileError } : r.groups[0];
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const shown = new Map(
  loadContent()
    .lessons.flatMap((l) => l.lesson.exercises)
    .filter((e) => e.kind === 'find-the-bug')
    .map((e) => [e.id, e]),
);
const source = (dir) => readFileSync(path.join(dir, readdirSync(dir)[0]), 'utf8').trimEnd();
let reviews = 0;
for (const review of listReviews().filter((r) => only.length === 0 || only.includes(r.id))) {
  // The app must show exactly the code that was tested.
  const e = shown.get(review.id);
  if (!e) errors.push(`${review.id}: no exercise in the app uses this review`);
  else {
    if (e.code.source.trimEnd() !== source(path.join(review.dir, 'code'))) errors.push(`${review.id}: the app shows different code`);
    if (review.hasBug && e.fix?.trimEnd() !== source(path.join(review.dir, 'fixed'))) errors.push(`${review.id}: the app shows a different fix`);
    if (review.hasBug !== e.bugLines.length > 0) errors.push(`${review.id}: the app and the review disagree about having a bug`);
  }
  if (!languages.includes(review.lang)) continue;
  const hash = createHash('sha256').update(toolsHash).update(hashDir(review.dir).digest('hex')).digest('hex');
  if (cache[review.id] === hash) {
    skipped++;
    continue;
  }
  reviews++;
  queue.push(async () => {
    const found = [];
    const code = await testReview(review, 'code');
    const describe = (g) => g.compileError ?? g.failures.map((f) => `"${f.name}": ${f.message}`).join('; ');
    if (code.compileError) found.push(`${review.id}: the code does not compile\n${code.compileError}`);
    else if (review.hasBug && code.failures.length === 0) found.push(`${review.id}: the test passes on the buggy code`);
    // A test that calls the code wrongly would also "fail", and prove nothing.
    else if (code.failures.some((f) => f.message.startsWith('add this to your code'))) found.push(`${review.id}: the test does not match the code: ${describe(code)}`);
    else if (!review.hasBug && code.failures.length > 0) found.push(`${review.id}: is said to be correct, but fails ${describe(code)}`);
    if (review.hasBug) {
      const fixed = await testReview(review, 'fixed');
      if (fixed.compileError || fixed.failures.length > 0) found.push(`${review.id}: the fix fails ${describe(fixed)}`);
    }
    errors.push(...found);
    if (found.length === 0) cache[review.id] = hash;
    else delete cache[review.id];
  });
}
const total = queue.length - reviews;
await Promise.all(
  Array.from({ length: Math.max(2, Math.floor(availableParallelism() / 2)) }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await job();
  }),
);
mkdirSync(path.dirname(CACHE), { recursive: true });
writeFileSync(CACHE, JSON.stringify(cache));

if (errors.length > 0) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} problem(s) in practice/`);
  process.exit(1);
}
console.log(`practice: ${total} solutions and starters and ${reviews} code reviews checked, ${skipped} unchanged skipped, languages: ${languages.join(', ')}`);
