#!/usr/bin/env node
// `npm run content` rebuilds the index and validates every lesson.
// `npm run content -- --check` only reports, for use in `npm run check`.

const { buildIndex, loadContent, validateContent } = require('./lib');

const checkOnly = process.argv.includes('--check');
const content = loadContent();
const errors = validateContent(content);
if (errors.length === 0) {
  const stale = buildIndex(content, { write: !checkOnly });
  if (stale && checkOnly) errors.push('src/content/generated is out of date: run `npm run content`');
}
if (errors.length > 0) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} content problem(s)`);
  process.exit(1);
}
for (const t of content.tracks) {
  const own = content.lessons.filter((l) => l.folder === t.folder);
  console.log(`${t.id}: ${own.length} lessons, ${own.reduce((n, l) => n + l.lesson.exercises.length, 0)} exercises`);
}
if (content.scenarios.length > 0) console.log(`design scenarios: ${content.scenarios.length}`);
