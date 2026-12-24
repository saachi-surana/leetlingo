// Loads, validates and indexes everything under content/. CommonJS so that
// metro.config.js, the command-line script and Jest can all use it.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const GENERATED = path.join(ROOT, 'src', 'content', 'generated');
const INDEX_FILE = path.join(GENERATED, 'index.ts');
const OA_FILE = path.join(GENERATED, 'oa.json');
const PROJECTS_DIR = path.join(ROOT, 'practice', 'projects');

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Error(`${path.relative(ROOT, file)}: ${e.message}`);
  }
};

/** Every folder in content/ with a track.json, plus its lessons. */
function loadContent(dir = CONTENT_DIR) {
  const tracks = [];
  const lessons = [];
  for (const name of fs.readdirSync(dir).sort()) {
    const trackFile = path.join(dir, name, 'track.json');
    if (!fs.existsSync(trackFile)) continue;
    const track = readJson(trackFile);
    tracks.push({ ...track, folder: name });
    for (const unit of track.units) {
      const unitDir = path.join(dir, name, unit.id);
      if (!fs.existsSync(unitDir)) continue;
      for (const f of fs.readdirSync(unitDir).filter((x) => x.endsWith('.json'))) {
        const file = path.join(unitDir, f);
        lessons.push({ file: path.relative(ROOT, file), folder: name, unitFolder: unit.id, lesson: readJson(file) });
      }
    }
  }
  const scenarioDir = path.join(dir, 'system-design', 'scenarios');
  const scenarios = !fs.existsSync(scenarioDir)
    ? []
    : fs
        .readdirSync(scenarioDir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => ({ file: path.relative(ROOT, path.join(scenarioDir, f)), scenario: readJson(path.join(scenarioDir, f)) }))
        .sort((a, b) => a.scenario.difficulty - b.scenario.difficulty || a.scenario.title.localeCompare(b.scenario.title));
  tracks.sort((a, b) => a.order - b.order);
  lessons.sort((a, b) => a.lesson.order - b.lesson.order || a.lesson.id.localeCompare(b.lesson.id));
  return { tracks, lessons, scenarios };
}

const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const norm = (s) => String(s).trim().toLowerCase().replace(/\s+/g, ' ');
const inRange = (i, list) => Number.isInteger(i) && i >= 0 && i < list.length;

/** Reviews and mock rounds show a question by itself, so it may not lean on
 *  the lesson text or on the question before it. */
const NEEDS_CONTEXT =
  /\b(last|previous|earlier|preceding) question\b|\bworked example\b|\bin the (lesson|example)\b|\bsame (game|setting|setup|market|deck|bet|table|chain)\b|\b(in|after) that (game|market|algorithm|lesson|staircase|design)\b|\bfor the same\b|^now suppose\b|\bthis design\b|\bthat same \w+|\bwith the \w+ table\b|\bin the \w+-roll game\b/i;

/** Options are shuffled on screen, so an explanation has to name them. */
const BY_POSITION = /\b(the|both of the) (first|last) (two|three|four|give|is|option)\b|\bfirst and last are\b/i;

function exerciseErrors(ex) {
  const errors = [];
  const context = isText(ex.prompt) && ex.prompt.match(NEEDS_CONTEXT);
  if (context) errors.push(`"${context[0]}" needs text that a review does not show`);
  if (!isText(ex.prompt)) errors.push('missing prompt');
  if (!isText(ex.explanation)) errors.push('missing explanation');
  if (JSON.stringify(ex).includes('\\\\`')) errors.push('a stray backslash before a backtick');
  if (ex.difficulty !== undefined && ![1, 2, 3].includes(ex.difficulty)) errors.push('difficulty must be 1, 2 or 3');
  if (ex.hints && !ex.hints.every(isText)) errors.push('empty hint');

  const position = ex.options && isText(ex.explanation) && ex.explanation.match(BY_POSITION);
  if (position) errors.push(`"${position[0]}" points at options that are shuffled on screen`);

  const options = () => {
    if (!Array.isArray(ex.options) || ex.options.length < 2) {
      errors.push('needs at least 2 options');
      return false;
    }
    if (!ex.options.every(isText)) errors.push('empty option');
    if (new Set(ex.options.map(norm)).size !== ex.options.length) errors.push('duplicate options');
    return true;
  };

  switch (ex.kind) {
    case 'multiple-choice':
      if (options()) {
        if (!inRange(ex.answer, ex.options)) errors.push('answer is not an option');
        else if (!ex.keepOrder) {
          const right = ex.options[ex.answer].length;
          const longest = Math.max(...ex.options.filter((_, i) => i !== ex.answer).map((o) => o.length));
          if (right > 45 && right > 1.6 * longest) errors.push('the right option stands out by length');
        }
      }
      break;
    case 'multi-select':
      if (options()) {
        if (!Array.isArray(ex.answers) || ex.answers.length === 0) errors.push('no answers');
        else if (!ex.answers.every((a) => inRange(a, ex.options))) errors.push('an answer is not an option');
        else if (new Set(ex.answers).size !== ex.answers.length) errors.push('repeated answer');
        else if (ex.answers.length === ex.options.length) errors.push('every option is correct');
      }
      break;
    case 'numeric':
      if (typeof ex.answer !== 'number' || !Number.isFinite(ex.answer)) errors.push('answer must be a number');
      if (typeof ex.tolerance !== 'number' || !(ex.tolerance >= 0)) errors.push('tolerance must be 0 or more');
      // The app asks for 3 decimals when 2 are not enough, so 3 must be accepted.
      else if (Math.abs(Math.round(ex.answer * 1000) / 1000 - ex.answer) > ex.tolerance && !/\b[4-9] decimals\b/.test(ex.prompt)) errors.push('a right answer rounded to 3 decimals is refused; raise the tolerance or ask for 4 decimals');
      break;
    case 'order-steps':
      if (!Array.isArray(ex.steps) || ex.steps.length < 3) errors.push('needs at least 3 steps');
      else if (new Set(ex.steps.map(norm)).size !== ex.steps.length) errors.push('duplicate steps');
      break;
    case 'short-answer':
      if (!isText(ex.modelAnswer)) errors.push('missing model answer');
      if (!Array.isArray(ex.checklist) || ex.checklist.length === 0 || !ex.checklist.every(isText)) errors.push('missing checklist');
      break;
    case 'find-the-bug': {
      if (!ex.code || !isText(ex.code.source)) {
        errors.push('missing code');
        break;
      }
      const lines = ex.code.source.split('\n');
      if (!Array.isArray(ex.bugLines)) errors.push('missing bugLines');
      else if (!ex.bugLines.every((n) => Number.isInteger(n) && n >= 1 && n <= lines.length && isText(lines[n - 1])))
        errors.push('a bug line is outside the code or blank');
      break;
    }
    case 'flashcard':
      if (!isText(ex.back)) errors.push('missing back');
      break;
    default:
      errors.push(`unknown kind "${ex.kind}"`);
  }
  return errors;
}

/** Follow prerequisites depth-first and report the first cycle found. */
function findCycle(byId) {
  const state = new Map();
  const walk = (id, trail) => {
    if (state.get(id) === 'done') return null;
    if (state.get(id) === 'open') return [...trail.slice(trail.indexOf(id)), id];
    state.set(id, 'open');
    for (const p of byId.get(id)?.prerequisites ?? []) {
      const cycle = walk(p, [...trail, id]);
      if (cycle) return cycle;
    }
    state.set(id, 'done');
    return null;
  };
  for (const id of byId.keys()) {
    const cycle = walk(id, []);
    if (cycle) return cycle;
  }
  return null;
}

/** All problems found, as "where: what" strings. Empty means valid. */
const STEP_IDS = ['requirements', 'estimates', 'api', 'data', 'architecture', 'deep-dive', 'bottlenecks'];
const AREA_IDS = ['scope', 'numbers', 'interfaces', 'architecture', 'depth', 'tradeoffs'];

function scenarioErrors(s) {
  const errors = JSON.stringify(s).includes('\\\\`') ? ['a stray backslash before a backtick'] : [];
  for (const f of ['title', 'summary', 'prompt']) if (!isText(s[f])) errors.push(`missing ${f}`);
  if (![1, 2, 3].includes(s.difficulty)) errors.push('difficulty must be 1, 2 or 3');
  for (const id of STEP_IDS) {
    const step = s.steps?.[id];
    if (!isText(step?.model)) errors.push(`step ${id} has no model answer`);
    if (!Array.isArray(step?.hints) || step.hints.length < 2 || !step.hints.every(isText)) errors.push(`step ${id} needs at least 2 hints`);
  }
  for (const id of AREA_IDS) if (!isText(s.rubric?.[id])) errors.push(`rubric has no ${id}`);
  if (!Array.isArray(s.followUps) || s.followUps.length < 3 || !s.followUps.every((f) => isText(f.question) && isText(f.answer))) errors.push('needs at least 3 follow-ups with answers');
  if (!/^```diagram$/m.test(s.steps?.architecture?.model ?? '')) errors.push('the architecture step needs a diagram');
  return errors;
}

function validateContent({ tracks, lessons, scenarios = /** @type {any[]} */ ([]) }) {
  const errors = [];
  const seen = new Map();
  const claim = (id, where) => {
    if (!isText(id) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) errors.push(`${where}: bad id "${id}"`);
    else if (seen.has(id)) errors.push(`${where}: duplicate id "${id}" (also ${seen.get(id)})`);
    else seen.set(id, where);
  };

  for (const t of tracks) {
    const where = `content/${t.folder}/track.json`;
    if (t.id !== t.folder) errors.push(`${where}: id must match its folder`);
    if (!isText(t.title) || !isText(t.blurb) || typeof t.order !== 'number') errors.push(`${where}: needs title, blurb and order`);
    if (new Set(t.units.map((u) => u.id)).size !== t.units.length) errors.push(`${where}: duplicate unit`);
    for (const u of t.units) {
      if (!isText(u.title) || !isText(u.blurb)) errors.push(`${where}: unit "${u.id}" needs a title and blurb`);
      if (!lessons.some((l) => l.folder === t.folder && l.unitFolder === u.id)) errors.push(`${where}: unit "${u.id}" has no lessons`);
    }
  }

  const byId = new Map(lessons.map(({ lesson }) => [lesson.id, lesson]));
  const prompts = new Map();
  for (const { file, folder, unitFolder, lesson: l } of lessons) {
    claim(l.id, file);
    if (path.basename(file, '.json') !== l.id) errors.push(`${file}: file name must match id`);
    if (l.track !== folder || l.unit !== unitFolder) errors.push(`${file}: track or unit does not match its folder`);
    if (!isText(l.title)) errors.push(`${file}: missing title`);
    if (!isText(l.body)) errors.push(`${file}: missing body`);
    if (String(l.body).includes('\\`')) errors.push(`${file}: a stray backslash before a backtick`);
    if ((String(l.body).match(/^```/gm) ?? []).length % 2) errors.push(`${file}: unclosed code fence`);
    if (!Number.isInteger(l.minutes) || l.minutes < 1 || l.minutes > 30) errors.push(`${file}: minutes must be 1 to 30`);
    if (!Number.isInteger(l.version) || l.version < 1) errors.push(`${file}: version must be 1 or more`);
    if (typeof l.order !== 'number') errors.push(`${file}: missing order`);
    for (const p of l.prerequisites ?? []) if (!byId.has(p)) errors.push(`${file}: unknown prerequisite "${p}"`);
    if (!Array.isArray(l.exercises) || l.exercises.length === 0) {
      errors.push(`${file}: no exercises`);
      continue;
    }
    for (const ex of l.exercises) {
      const where = `${file} ${ex.id}`;
      claim(ex.id, where);
      for (const e of exerciseErrors(ex)) errors.push(`${where}: ${e}`);
      const key = norm(ex.prompt) + norm(ex.code?.source ?? '');
      if (prompts.has(key)) errors.push(`${where}: same prompt as ${prompts.get(key)}`);
      else prompts.set(key, ex.id);
    }
  }
  for (const { file, scenario } of scenarios) {
    claim(scenario.id, file);
    if (path.basename(file, '.json') !== scenario.id) errors.push(`${file}: file name must match id`);
    for (const e of scenarioErrors(scenario)) errors.push(`${file}: ${e}`);
  }

  const cycle = findCycle(byId);
  if (cycle) errors.push(`prerequisite cycle: ${cycle.join(' -> ')}`);

  // One long right answer is fine; a track where it is usually the longest
  // teaches the learner to pick the longest option.
  for (const t of tracks) {
    const mc = lessons
      .filter((l) => l.folder === t.folder)
      .flatMap((l) => l.lesson.exercises ?? [])
      .filter((e) => e.kind === 'multiple-choice' && Array.isArray(e.options) && !e.keepOrder && inRange(e.answer, e.options));
    if (mc.length < 20) continue;
    const longest = mc.filter((e) => e.options.every((o, i) => i === e.answer || o.length < e.options[e.answer].length)).length;
    // The app shuffles options, but copied prompts and the files do not.
    for (let at = 0; at < 6; at++) {
      const here = mc.filter((e) => e.answer === at).length;
      if (here / mc.length > 0.5) errors.push(`content/${t.folder}: the right option is number ${at + 1} in ${here} of ${mc.length} questions`);
    }
    if (longest / mc.length > 0.45) errors.push(`content/${t.folder}: the right option is the longest in ${longest} of ${mc.length} questions`);
  }
  return errors;
}

/** Source of the generated index: titles and order now, lessons on demand. */
function renderIndex({ tracks, lessons, scenarios = /** @type {any[]} */ ([]) }) {
  const meta = tracks.map((t) => ({
    id: t.id,
    title: t.title,
    blurb: t.blurb,
    order: t.order,
    units: t.units.map((u) => ({
      id: u.id,
      title: u.title,
      blurb: u.blurb,
      lessons: lessons
        .filter((l) => l.folder === t.folder && l.unitFolder === u.id)
        .map(({ lesson: l }) => ({
          id: l.id,
          title: l.title,
          minutes: l.minutes,
          version: l.version,
          prerequisites: l.prerequisites ?? [],
          ...(l.skill ? { skill: l.skill } : {}),
          exerciseCount: l.exercises.length,
        })),
    })),
  }));
  const loaders = [...lessons]
    .sort((a, b) => a.lesson.id.localeCompare(b.lesson.id))
    .map((l) => `  '${l.lesson.id}': () => require('../../../${l.file.split(path.sep).join('/')}'),`);
  return [
    '// Generated by scripts/content/build.js. Do not edit; run `npm run content`.',
    "import type { Scenario, ScenarioMeta } from '../design';",
    "import type { Lesson, Track } from '../types';",
    '',
    `export const TRACKS: Track[] = ${JSON.stringify(meta, null, 1)};`,
    '',
    '/** Each lesson is parsed only when its loader is called. */',
    'export const LESSON_LOADERS: Record<string, () => Lesson> = {',
    ...loaders,
    '};',
    '',
    `export const SCENARIOS: ScenarioMeta[] = ${JSON.stringify(scenarios.map(({ scenario: { id, title, summary, difficulty } }) => ({ id, title, summary, difficulty })), null, 1)};`,
    '',
    'export const SCENARIO_LOADERS: Record<string, () => Scenario> = {',
    ...scenarios.map((s) => `  '${s.scenario.id}': () => require('../../../${s.file.split(path.sep).join('/')}'),`),
    '};',
    '',
  ].join('\n');
}

/** The laptop projects' titles and specs, for reading in the app. */
function renderOa(dir = PROJECTS_DIR) {
  const projects = fs
    .readdirSync(dir)
    .filter((id) => fs.existsSync(path.join(dir, id, 'project.json')))
    .map((id) => {
      const { className, levels, ...meta } = readJson(path.join(dir, id, 'project.json'));
      return {
        ...meta,
        // In the order the app offers them.
        languages: ['java', 'python', 'cpp'].filter((lang) => fs.existsSync(path.join(dir, id, 'starter', lang))),
        levels: levels.map((l, i) => ({ title: l.title, points: l.points, spec: fs.readFileSync(path.join(dir, id, 'spec', `level${i + 1}.md`), 'utf8').trim() })),
      };
    })
    .sort((a, b) => a.number - b.number);
  return `${JSON.stringify(projects, null, 1)}\n`;
}

/** Write the generated files that changed. Returns whether any was out of date. */
function buildIndex(content = loadContent(), { write = true } = {}) {
  let stale = false;
  for (const [file, next] of [
    [INDEX_FILE, renderIndex(content)],
    [OA_FILE, renderOa()],
  ]) {
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === next) continue;
    stale = true;
    if (!write) continue;
    fs.mkdirSync(GENERATED, { recursive: true });
    fs.writeFileSync(file, next);
  }
  return stale;
}

module.exports = { ROOT, CONTENT_DIR, loadContent, validateContent, renderIndex, buildIndex };
