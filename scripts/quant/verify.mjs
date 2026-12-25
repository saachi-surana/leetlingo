#!/usr/bin/env node
// Checks every numeric answer in the quant track against an independent
// computation in checks.mjs. A numeric question without a check fails.

import { createRequire } from 'node:module';

import checks from './checks.mjs';
import { Frac } from './lib.mjs';

const { loadContent } = createRequire(import.meta.url)('../content/lib.js');

const questions = loadContent()
  .lessons.filter((l) => l.folder === 'quant')
  .flatMap((l) => l.lesson.exercises)
  .filter((e) => e.kind === 'numeric');

/** "5/36", "$1.50", "12.5%", "1,200", "2 1/2" or "about 0.37" as a number; null for other text. */
function readText(text, unit) {
  const m = /^(?:about )?\$?(-?[\d,]*\.?\d+)(?: (\d+))?(?:\/(\d+))?(%?)/.exec(text);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ''));
  const value = m[2] ? n + Number(m[2]) / Number(m[3]) : m[3] ? n / Number(m[3]) : n;
  return m[4] && unit !== '%' ? value / 100 : value;
}

const errors = [];
const used = new Set();
let exact = 0;
let simulated = 0;
for (const q of questions) {
  used.add(q.id);
  if (!checks[q.id]) {
    errors.push(`${q.id}: no check`);
    continue;
  }
  let result;
  try {
    result = checks[q.id]();
  } catch (e) {
    errors.push(`${q.id}: the check failed with ${e.message}`);
    continue;
  }
  const slack = 1e-9 * Math.max(1, Math.abs(q.answer));
  if (result && typeof result === 'object' && 'error' in result) {
    simulated++;
    // Four standard errors: a wrong answer shows, bad luck does not.
    if (Math.abs(result.value - q.answer) > 4 * result.error + slack) errors.push(`${q.id}: answer ${q.answer}, simulation gives ${result.value.toFixed(5)} ± ${result.error.toFixed(5)}`);
    if (result.error > Math.max(q.tolerance, 0.02 * Math.abs(q.answer))) errors.push(`${q.id}: the simulation is too rough to check this (error ${result.error})`);
    continue;
  }
  exact++;
  const value = Number(result);
  if (!Number.isFinite(value)) {
    errors.push(`${q.id}: the check returned ${result}`);
    continue;
  }
  // Rounded answers must still be well inside what we accept from the learner.
  if (Math.abs(value - q.answer) > q.tolerance / 2 + slack) errors.push(`${q.id}: answer ${q.answer}, computed ${result instanceof Frac ? `${result} = ` : ''}${value}`);
  if (q.answerText) {
    const shown = readText(q.answerText, q.unit);
    if (shown === null || Math.abs(shown - value) > q.tolerance / 2 + slack) errors.push(`${q.id}: shows "${q.answerText}", computed ${value}`);
  }
}
for (const id of Object.keys(checks)) if (!used.has(id)) errors.push(`${id}: a check without a question`);

if (errors.length > 0) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} quant problem(s)`);
  process.exit(1);
}
console.log(`quant: ${exact} answers computed exactly, ${simulated} by simulation`);
