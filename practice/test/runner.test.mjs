// Node's own test runner: `node --test practice/test/`.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';

import { parseCases, sameValue, splitWords } from '../lib/cases.mjs';
import { LANGUAGES } from '../lib/languages.mjs';
import { loadProject, PRACTICE } from '../lib/projects.mjs';
import { runGroups } from '../lib/run.mjs';
import { decodeResult } from '../../src/lib/resultCode.ts';

const temp = mkdtempSync(path.join(tmpdir(), 'oa-test-'));
after(() => rmSync(temp, { recursive: true, force: true }));
const HAS = { java: LANGUAGES.java.available(), python: LANGUAGES.python.available() };

test('test files parse into calls', () => {
  const [a, b] = parseCases('# one\nnew 5\nput k "a b" [1,"x ]"] -> null\nput k\n\n# two\nget -> -1.5');
  assert.deepEqual(a, { name: 'one', args: [5], calls: [{ method: 'put', args: ['k', 'a b', [1, 'x ]']], expected: null }, { method: 'put', args: ['k'] }] });
  assert.equal(b.calls[0].expected, -1.5);
  assert.deepEqual(splitWords('a "b \\" c" [[1, 2], [3]]'), ['a', '"b \\" c"', '[[1, 2], [3]]']);
  assert.throws(() => parseCases('get 1 -> 2'), /before the first/);
  assert.throws(() => parseCases('# x\nget -> 1 2'), /one value/);
  assert.throws(() => parseCases('# empty'), /no calls/);
});

test('values compare loosely for decimals and strictly otherwise', () => {
  assert.ok(sameValue([1, { a: 0.1 + 0.2 }], [1, { a: 0.3 }]));
  assert.ok(!sameValue('1', 1) && !sameValue(null, 0) && !sameValue([1], [1, 1]) && !sameValue({ a: 1 }, { b: 1 }));
});

const snippets = {
  java: (body) => ({ 'Thing.java': `import java.util.*;\nclass Thing {\n${body}\n}` }),
  python: (body) => ({ 'thing.py': body }),
};
async function run(lang, body, cases) {
  const dir = mkdtempSync(path.join(temp, `${lang}-`));
  for (const [name, text] of Object.entries(snippets[lang](body))) writeFileSync(path.join(dir, name), text);
  return runGroups(lang, dir, [{ className: 'Thing', cases: parseCases(cases) }], { timeoutMs: 1500 });
}

describe('failures are explained', { concurrency: 3 }, () => {
  test('java', { skip: !HAS.java }, async () => {
    const r = await run(
      'java',
      `int n = 0;
       int add(int x) { System.out.println("noise"); return n += x; }
       int spin() { while (true) {} }
       int boom() { throw new IllegalStateException("bad\\tidea"); }
       String echo(String s) { return s; }
       private String echo(Object o) { return "wrong one"; }
       List<Integer> twice(List<Integer> a) { List<Integer> b = new ArrayList<>(a); b.addAll(a); return b; }
       int first(int[] a) { return a[0]; }
       int die() { System.exit(3); return 0; }`,
      '# ok\nadd 2 -> 2\nadd 3 -> 5\necho "tab\\there \\\\ \\" é" -> "tab\\there \\\\ \\" é"\ntwice [1,2] -> [1,2,1,2]\nfirst [7] -> 7\n# fresh object\nadd 1 -> 2\n# hang\nspin -> 1\n# after a hang\nadd 1 -> 1\n# throws\nboom -> 1\n# missing\nnope 1 -> 1\n# exits\ndie -> 0\n# after an exit\nadd 4 -> 4',
    );
    const g = r.groups[0];
    assert.equal(g.passed, 3);
    const by = Object.fromEntries(g.failures.map((f) => [f.name, f.message]));
    assert.match(by['fresh object'], /add\(1\) returned 1, expected 2/);
    assert.match(by.hang, /spin\(\) did not finish/);
    assert.match(by.throws, /IllegalStateException: bad idea at Thing.java:\d+/);
    assert.match(by.missing, /add this to your code: nope with 1 parameter/);
    assert.match(by.exits, /stopped/);
    assert.match((await run('java', 'int x = ;', '# a\nx -> 1')).compileError, /^Thing.java:3: error/);
  });

  test('python', { skip: !HAS.python }, async () => {
    const r = await run(
      'python',
      'class Thing:\n    def __init__(self):\n        self.n = 0\n    def add_up(self, x):\n        print("noise")\n        self.n += x\n        return self.n\n    def spin(self):\n        while True: pass\n    def boom(self):\n        return {}["k"]\n    def echo(self, s):\n        return s\n',
      '# ok\naddUp 2 -> 2\necho "tab\\t é" -> "tab\\t é"\n# hang\nspin -> 1\n# after a hang\naddUp 1 -> 1\n# throws\nboom -> 1\n# missing\nnopeAtAll -> 1',
    );
    const g = r.groups[0];
    assert.equal(g.passed, 2);
    const by = Object.fromEntries(g.failures.map((f) => [f.name, f.message]));
    assert.match(by.hang, /did not finish/);
    assert.match(by.throws, /KeyError: 'k' at thing.py:11/);
    assert.match(by.missing, /nope_at_all with 0/);
    assert.match((await run('python', 'def x(:\n', '# a\nx -> 1')).compileError, /SyntaxError/);
  });

  test('a whole session from start to code', { skip: !HAS.python }, () => {
    const workspace = path.join(temp, 'workspace');
    const oa = (...args) => {
      const r = spawnSync(process.execPath, [path.join(PRACTICE, 'oa.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, OA_WORKSPACE: workspace, NODE_NO_WARNINGS: '1' } });
      return { code: r.status, text: r.stdout + r.stderr };
    };
    const dir = path.join(workspace, 'ledger-python');
    const project = loadProject('ledger');
    const use = (n) => cpSync(path.join(project.solution('python', n), 'ledger.py'), path.join(dir, 'ledger.py'));

    assert.match(oa('list').text, /ledger/);
    assert.match(oa('test').text, /No session is open/);
    assert.match(oa('start', 'nope').text, /no project called/);
    assert.match(oa('start', 'ledger', '--lang', 'rust').text, /java or python/);
    assert.equal(oa('start', 'ledger', '--lang', 'python').code, 0);
    assert.match(oa('start', 'ledger', '--lang', 'python').text, /already exists/);
    assert.ok(!readFileSync(path.join(dir, 'SPEC.md'), 'utf8').includes('Level 2'));

    assert.equal(oa('test').code, 1); // the starter fails
    use(1);
    assert.match(oa('test').text, /Level 2 is unlocked/);
    assert.ok(readFileSync(path.join(dir, 'SPEC.md'), 'utf8').includes('Level 2'));
    assert.match(oa('test').text, /✓ Level 1[\s\S]*✗ Level 2/);
    use(2);
    assert.match(oa('test').text, /Level 3 is unlocked/);
    // Breaking level 1 while working on level 3 is caught.
    writeFileSync(path.join(dir, 'ledger.py'), readFileSync(path.join(dir, 'ledger.py'), 'utf8').replace('account.balance += amount', 'account.balance += amount + 1'));
    assert.match(oa('test').text, /An earlier level broke/);
    use(2);
    oa('test');

    assert.match(oa('status').text, /Level 4 {2}locked/);
    const done = oa('finish').text;
    assert.match(done, /2 of 4 levels passed/);
    assert.match(done, /Level 1 to 2: \+\d+/);
    const result = decodeResult(/Result code: (\S+)/.exec(done)[1]);
    assert.equal(result.project, project.number);
    assert.equal(result.lang, 'python');
    assert.equal(result.levelsPassed, 2);
    assert.ok(result.score >= 350 && result.score < 650);
    assert.match(oa('test').text, /finished/);

    assert.equal(oa('start', 'ledger', '--lang', 'python', '--restart').code, 0); // old work is kept
    assert.ok(existsSync(path.join(dir, '.session.json')));
    // Passing after the limit does not change the recorded result.
    const file = path.join(dir, '.session.json');
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), startedAt: Date.now() - 95 * 60_000 }));
    use(1);
    assert.match(oa('test').text, /5 minutes over/);
    assert.match(oa('finish').text, /0 of 4 levels passed/);
  });
});
