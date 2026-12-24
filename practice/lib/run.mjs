// Runs test cases against a folder of source code in one language.

import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

import { formatCall, sameValue } from './cases.mjs';
import { describeRequests } from './mock-server.mjs';
import { LANGUAGES } from './languages.mjs';

/** A single call may take this long before it counts as stuck. */
const CALL_TIMEOUT_MS = 5000;
/** Starting a JVM on a busy laptop is slow, and is not the learner's fault. */
const START_TIMEOUT_MS = 60_000;
/** A program that is already printing a crash report may take this long to end. */
const REPORT_TIMEOUT_MS = 15_000;

const encode = (v) => {
  if (v === null) return ['n'];
  if (typeof v === 'boolean') return [`b:${v}`];
  if (typeof v === 'number') return [Number.isInteger(v) ? `i:${v}` : `d:${v}`];
  if (Array.isArray(v)) return [`l:${v.length}`, ...v.flatMap(encode)];
  return [`s:${String(v).replace(/\\/g, '\\\\').replace(/\t/g, '\\t').replace(/\n/g, '\\n')}`];
};
const request = (op, name, args) => `${[op, name, args.length, ...args.flatMap(encode)].join('\t')}\n`;

/** One child process that answers requests in order. */
class Session {
  constructor(program, timeoutMs) {
    this.program = program;
    this.timeoutMs = timeoutMs;
    this.dead = false;
    this.errors = '';
    this.waiting = null;
    this.ready = this.expect(START_TIMEOUT_MS);
    this.child = spawn(program.command, program.args, { cwd: program.cwd, env: { ...process.env, ...program.env }, stdio: ['pipe', 'pipe', 'pipe'] });
    this.child.stdin.on('error', () => {}); // reported through 'close'
    this.child.stderr.on('data', (d) => {
      this.errors = (this.errors + d).slice(-20_000); // the end matters most
    });
    this.child.on('error', (e) => this.finish({ type: 'crash', text: e.message }));
    this.child.on('close', () => this.finish({ type: 'crash', text: this.lastWords() }));
    createInterface({ input: this.child.stdout }).on('line', (line) => {
      if (line === 'R') return void this.waiting?.({ type: 'ready' });
      const tab = line.indexOf('\t');
      this.waiting?.({ type: { V: 'value', E: 'error', M: 'missing' }[line.slice(0, tab)], text: line.slice(tab + 1) });
    });
  }

  lastWords() {
    return this.program.explain?.(this.errors) ?? (this.errors.trim().split('\n').slice(-3).join(' ') || 'the program stopped');
  }

  finish(reply) {
    this.dead = true;
    this.waiting?.(reply);
  }

  async ask(line) {
    const started = await this.ready;
    if (started.type !== 'ready') return started;
    if (this.dead) return { type: 'crash', text: this.lastWords() };
    const reply = this.expect(this.timeoutMs);
    this.child.stdin.write(line);
    return reply;
  }

  /** The next reply, or a timeout, which also stops the program. */
  expect(limitMs) {
    return new Promise((resolve) => {
      const stop = () => this.waiting?.({ type: 'timeout', text: '' });
      let timer = setTimeout(() => {
        if (this.program.crashing?.(this.errors)) timer = setTimeout(stop, REPORT_TIMEOUT_MS);
        else stop();
      }, limitMs);
      this.waiting = (reply) => {
        clearTimeout(timer);
        this.waiting = null;
        if (reply.type === 'timeout') this.kill();
        resolve(reply);
      };
    });
  }

  kill() {
    this.dead = true;
    this.child.kill('SIGKILL');
  }
}

function problem(reply, call, expected) {
  const where = call ? formatCall(call) : 'creating the object';
  switch (reply.type) {
    case 'value':
      return `${where} returned ${reply.text}, expected ${JSON.stringify(expected)}`;
    case 'missing':
      return `add this to your code: ${reply.text}`;
    case 'timeout':
      return `${where} did not finish within ${CALL_TIMEOUT_MS / 1000} seconds`;
    case 'error':
      return `${where} threw ${reply.text}`;
    default:
      return `the program stopped during ${where}: ${reply.text}`;
  }
}

/**
 * Run groups of cases (one group per level or task). Returns
 * { compileError } or { groups: [{ passed, total, failures: [{ name, message, trace, requests }] }], warnings }.
 * A group may name its own class. `server`, when given, is started for each
 * case and its address replaces $BASE.
 */
export async function runGroups(lang, dir, groups, { server, timeoutMs = CALL_TIMEOUT_MS } = {}) {
  const prepared = await LANGUAGES[lang].prepare(dir, groups);
  if (prepared.error) return { compileError: prepared.error };
  let program;
  let session;
  const results = [];
  try {
    for (const group of groups) {
      if (!session || prepared.forClass) {
        session?.kill();
        program = prepared.forClass?.(group.className) ?? prepared;
        session = new Session(program, timeoutMs);
      }
      const failures = [];
      for (const c of group.cases) {
        if (session.dead) session = new Session(program, timeoutMs);
        const mock = server ? await server(c.name) : null;
        try {
          const message = await runCase(session, lang, group.className, c, mock?.base);
          const extra = message === null ? await mock?.check?.() : null;
          const requests = mock ? describeRequests(mock.log) : [];
          if (message !== null) failures.push({ name: c.name, ...message, requests });
          else if (extra) failures.push({ name: c.name, message: extra, trace: [], requests });
        } finally {
          await mock?.close();
        }
      }
      results.push({ passed: group.cases.length - failures.length, total: group.cases.length, failures });
    }
  } finally {
    session?.kill();
    prepared.cleanup();
  }
  return { groups: results, warnings: prepared.warnings };
}

/** Undefined for what JSON cannot say, such as Infinity. It equals nothing, so
 *  the case fails and shows the value. */
function parsed(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

async function runCase(session, lang, className, c, base) {
  const { methodName = (name) => name, shownName = methodName, hint } = LANGUAGES[lang];
  const fill = (args) => args.map((a) => (typeof a === 'string' && base ? a.replace('$BASE', base) : a));
  const trace = [];
  const created = await session.ask(request('NEW', className, fill(c.args)));
  if (created.type !== 'value') return { message: problem(created), trace };
  for (const original of c.calls) {
    const reply = await session.ask(request('CALL', methodName(original.method), fill(original.args)));
    const call = { ...original, method: shownName(original.method) }; // as the learner wrote it
    const checked = 'expected' in call;
    const ok = reply.type === 'value' && (!checked || sameValue(parsed(reply.text), call.expected));
    if (!ok) return { message: problem(reply, call, call.expected) + ((reply.type === 'value' && hint?.(reply.text)) || ''), trace };
    trace.push(`${formatCall(call)} = ${reply.text}`);
  }
  return null;
}
