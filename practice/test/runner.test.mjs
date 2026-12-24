// Node's own test runner: `node --test practice/test/`.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';

import { parseCases, sameValue, splitWords } from '../lib/cases.mjs';
import { explainCppCrash, LANGUAGES } from '../lib/languages.mjs';
import { describeRequests, mockServer } from '../lib/mock-server.mjs';
import { loadProject, PRACTICE } from '../lib/projects.mjs';
import { runGroups } from '../lib/run.mjs';
import { decodeResult } from '../../src/lib/resultCode.ts';

const temp = mkdtempSync(path.join(tmpdir(), 'oa-test-'));
after(() => rmSync(temp, { recursive: true, force: true }));
const HAS = { java: LANGUAGES.java.available(), python: LANGUAGES.python.available(), cpp: LANGUAGES.cpp.available() };

test('test files parse into calls', () => {
  const [a, b] = parseCases('# one\nnew 5\nput k "a b" [1,"x ]"] -> null\nput k\n\n# two\nget -> -1.5');
  assert.deepEqual(a, { name: 'one', args: [5], calls: [{ method: 'put', args: ['k', 'a b', [1, 'x ]']], expected: null }, { method: 'put', args: ['k'] }] });
  assert.equal(b.calls[0].expected, -1.5);
  assert.deepEqual(splitWords('a "b \\" c" [[1, 2], [3]]'), ['a', '"b \\" c"', '[[1, 2], [3]]']);
  assert.throws(() => parseCases('get 1 -> 2'), /before the first/);
  assert.throws(() => parseCases('# x\nget -> 1 2'), /one value/);
  assert.throws(() => parseCases('# empty'), /no calls/);
});

test('a failed integration case shows what the server got', async () => {
  const server = await mockServer(({ query }) => (query.page ? { status: 429 } : { body: {} }));
  await fetch(`${server.base}/a`);
  await fetch(`${server.base}/a?page=x%2B1`, { method: 'POST', body: '{"n":1}' });
  await server.close();
  assert.deepEqual(describeRequests(server.log), ['1. GET /a → 200', '2. POST /a?page=x+1 {"n":1} → 429']);
  assert.deepEqual(describeRequests(server.log, 1), ['2. POST /a?page=x+1 {"n":1} → 429']);
});

test('values compare loosely for decimals and strictly otherwise', () => {
  assert.ok(sameValue([1, { a: 0.1 + 0.2 }], [1, { a: 0.3 }]));
  assert.ok(!sameValue('1', 1) && !sameValue(null, 0) && !sameValue([1], [1, 1]) && !sameValue({ a: 1 }, { b: 1 }));
});

const snippets = {
  java: (body) => ({ 'Thing.java': `import java.util.*;\nclass Thing {\n${body}\n}` }),
  python: (body) => ({ 'thing.py': body }),
  cpp: (body) => ({ 'Thing.cpp': body }),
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
    // JSON has no word for infinity. That is a failed case, not a crash of the runner.
    const endless = (await run('python', 'class Thing:\n    def low(self):\n        return float("inf")\n    def one(self):\n        return 1\n', '# a\nlow -> 3\n# b\none -> 1')).groups[0];
    assert.equal(endless.passed, 1);
    assert.match(endless.failures[0].message, /Infinity/);
  });

  test('c++', { skip: !HAS.cpp }, async () => {
    const r = await run(
      'cpp',
      `#include <iostream>
#include <optional>
#include <string>
#include <vector>
using namespace std;

class Thing {
 public:
  int add(int x) { cout << "noise" << endl; return n += x; }
  string echo(const string& s) { return s; }
  vector<int> twice(vector<int>& a) { vector<int> b = a; b.insert(b.end(), a.begin(), a.end()); return b; }
  int cells(vector<vector<int>> grid) const { return static_cast<int>(grid.size() * grid[0].size()); }
  optional<string> maybe(bool there) { if (there) return "yes"; return nullopt; }
  vector<bool> flags() { return {true, false}; }
  double half(double x) { return x / 2; }
  long long big(long long x) { return x; }
  void nothing() {}
  void delete_() {}
  int spin() { while (true) {} }
  int boom() { return stoi("bad"); }
  int freed() {
    int* p = new int(3);
    delete p;
    return *p;
  }
  int over(int x) { return x + 2147483647; }
  int outside(int i) { vector<int> v{1, 2}; return v[i]; }
  int deep(int x) { return x == 0 ? 0 : 1 + deep(x + 1); }
  int forgotten() { return unset; }
  int wrongType(int id) { return id; }
  int die() { exit(3); }

 private:
  int n = 0;
  int unset;
  string echo(vector<int>&, int) { return "wrong one"; }
  int hidden() { return 1; }
};

int main() { return Thing().add(1); }
`,
      String.raw`# ok
add 2 -> 2
add 3 -> 5
echo "tab\t \\ \" é" -> "tab\t \\ \" é"
twice [1,2] -> [1,2,1,2]
twice [] -> []
cells [[1,2],[3,4]] -> 4
maybe true -> yes
maybe false -> null
flags -> [true,false]
half 5 -> 2.5
half 0.2 -> 0.1
big 5000000000 -> 5000000000
nothing -> null
delete -> null
# fresh object
add 1 -> 2
# hang
spin -> 1
# after a hang
add 1 -> 1
# throws
boom -> 1
# after an exception
add 1 -> 1
# too big
add 5000000000 -> 1
# missing
nope x [1] 1 -> 1
# private
hidden -> 1
# wrong type
wrongType abc -> 1
# constructor
new 5
add 1 -> 1
# freed
freed -> 3
# overflow
over 1 -> 1
# outside
outside 7 -> 1
# deep
deep 1 -> 1
# forgotten
forgotten -> 0
# exits
die -> 0
# after an exit
add 4 -> 4`,
    );
    assert.equal(r.compileError, undefined);
    const g = r.groups[0];
    const by = Object.fromEntries(g.failures.map((f) => [f.name, f.message]));
    assert.equal(by.ok, undefined);
    assert.equal(g.passed, 4);
    assert.match(by['fresh object'], /add\(1\) returned 1, expected 2/);
    assert.match(by.hang, /spin\(\) did not finish/);
    assert.match(by.throws, /boom\(\) threw std::invalid_argument: stoi/);
    assert.match(by['too big'], /threw std::out_of_range: the argument 5000000000 does not fit/);
    assert.match(by.missing, /add this to your code: a public method nope\(std::string, std::vector<int>, int\)/);
    assert.match(by.private, /a public method hidden\(\)/);
    assert.match(by['wrong type'], /a public method wrongType\(std::string\)/);
    assert.match(by.constructor, /a public constructor Thing\(int\)/);
    assert.match(by.freed, /stopped during freed\(\): heap-use-after-free at Thing.cpp:24 .*freed at Thing.cpp:23/);
    assert.match(by.overflow, /signed integer overflow: 1 \+ 2147483647 .* at Thing.cpp:26/);
    assert.match(by.outside, / at Thing.cpp:27/);
    assert.match(by.deep, /stack-overflow at Thing.cpp:28/);
    assert.match(by.forgotten, /before it was given a value/);
    assert.match(by.exits, /stopped/);
  });

  test('c++ code that does not compile', { skip: !HAS.cpp }, async () => {
    const calls = '# a\nx -> 1';
    const [syntax, bracket, noClass, warned, noFile] = await Promise.all([
      run('cpp', 'class Thing {\n public:\n  int x() { return y; }\n};', calls),
      run('cpp', 'class Thing {\n public:\n  int x() { return 1; }\n', calls),
      run('cpp', 'int x() { return 1; }', calls),
      run('cpp', 'class Thing {\n public:\n  int x() { int spare; return 1; }\n};', calls),
      runGroups('cpp', mkdtempSync(path.join(temp, 'cpp-')), [{ className: 'Thing', cases: parseCases(calls) }]),
    ]);
    assert.match(syntax.compileError, /^Thing.cpp:3:20: error: use of undeclared identifier 'y'|^Thing.cpp:.*'y'/);
    assert.match(bracket.compileError, /^Thing.cpp:\d+:\d+: error/);
    assert.ok(!bracket.compileError.includes('driver'));
    assert.match(noClass.groups[0].failures[0].message, /add this to your code: a class called Thing/);
    assert.equal(warned.groups[0].passed, 1);
    assert.match(warned.warnings, /^Thing.cpp:3:\d+: warning: unused variable 'spare'/);
    assert.match(noFile.compileError, /Thing.cpp is missing/);
  });

  test('c++ crash reports are explained', () => {
    const files = ['Thing.cpp'];
    assert.equal(explainCppCrash('/a/Thing.cpp:3:9: runtime error: division by zero\n', files), 'division by zero at Thing.cpp:3');
    assert.match(explainCppCrash("/usr/x/vector:9: libc++ Hardening assertion n < size() failed: vector[] index out of bounds\n #1 0x1 in f() /a/Thing.cpp:8\n", files), /^vector\[\] index out of bounds at Thing.cpp:8$/);
    assert.match(explainCppCrash('==1==ERROR: AddressSanitizer: SEGV on unknown address\n #0 0x1 in f() Thing.cpp:4\n', files), /^SEGV at Thing.cpp:4 \(a null/);
    assert.equal(explainCppCrash('libc++abi: terminating due to uncaught exception of type int', files), 'uncaught exception of type int');
    assert.equal(explainCppCrash('my own debugging output', files), null);
  });

  test('a whole session from start to code', { skip: !HAS.python }, () => {
    const workspace = path.join(temp, 'workspace');
    const withEnv = (env, ...args) => {
      const r = spawnSync(process.execPath, [path.join(PRACTICE, 'oa.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, npm_config_lang: undefined, npm_config_restart: undefined, OA_WORKSPACE: workspace, NODE_NO_WARNINGS: '1', ...env } });
      return { code: r.status, text: r.stdout + r.stderr };
    };
    const oa = (...args) => withEnv({}, ...args);
    const dir = path.join(workspace, 'ledger-python');
    const project = loadProject('ledger');
    const use = (n) => cpSync(path.join(project.solution('python', n), 'ledger.py'), path.join(dir, 'ledger.py'));

    assert.match(oa('list').text, /ledger/);
    assert.match(oa('test').text, /No session is open/);
    assert.match(oa('start', 'nope').text, /no project called/);
    assert.match(oa('start', 'ledger', '--lang', 'rust').text, /java, python or cpp/);
    assert.match(oa('start', 'orders-api', '--lang', 'cpp').text, /has no C\+\+ version. It is available with --lang java or python/);
    assert.equal(oa('start', 'ledger', '--lang', 'python').code, 0);
    // Another project in between, started the way npm passes it on without `--`.
    assert.match(withEnv({ npm_config_lang: 'true' }, 'start', 'file-store', 'python').text, /\(Python\)/);
    assert.match(oa('start', 'ledger', 'pyton').text, /"pyton" is not a language/);
    const again = oa('start', 'ledger', '--lang', 'python');
    assert.match(again.text, /goes on where you left it[\s\S]*npm run oa start ledger -- --lang python --restart/);
    assert.equal(again.code, 0);
    assert.match(oa('status').text, /ledger-python/);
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
    assert.doesNotMatch(done, /## Level 2/); // the diff shows code, not the new part of the spec
    const result = decodeResult(/Result code: (\S+)/.exec(done)[1]);
    assert.equal(result.project, project.number);
    assert.equal(result.lang, 'python');
    assert.equal(result.levelsPassed, 2);
    assert.ok(result.score >= 350 && result.score < 650);
    assert.match(oa('test').text, /finished/);

    assert.match(oa('start', 'ledger', '--lang', 'python').text, /You have finished this one/);
    assert.equal(withEnv({ npm_config_restart: 'true' }, 'start', 'ledger', 'python').code, 0); // old work is kept
    assert.ok(existsSync(path.join(dir, '.session.json')));
    // Passing after the limit does not change the recorded result.
    const file = path.join(dir, '.session.json');
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), startedAt: Date.now() - 94.5 * 60_000 }));
    use(1);
    assert.match(oa('test').text, /Time is up, so this run is not part[\s\S]*5 minutes over/);
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), startedAt: Date.now() - 90.4 * 60_000 }));
    assert.match(oa('status').text, /1 minute over/);
    assert.match(oa('finish').text, /0 of 4 levels passed/);
  });
});
