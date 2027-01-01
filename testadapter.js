// 4P3X AI™ · Kyzel Kreates™ · SPDX-License-Identifier: MIT
// 4P3X IntentBench · adapter contract tests. No test fixtures written to disk.
'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const cli = path.resolve(__dirname, 'adapter.js');
function run(args, input = '') {
  return spawnSync(process.execPath, [cli, ...args], { input, encoding: 'utf8', timeout: 12000 });
}
const smoke = run(['challenge', '10', '7001']);
assert.equal(smoke.status, 0, smoke.stderr);
const A = require('./adapter.js');
const B = globalThis.Bench;
const make = (x) => JSON.stringify(x);
const challenge = JSON.parse(smoke.stdout);
const answer = (mode, provider = 'Local control') => A.answer(challenge, mode, provider);
const check = (doc, opts = {}) => A.compare(challenge, doc, opts);
const clone = (x) => JSON.parse(make(x));
assert(!smoke.stdout.includes('expected'));
assert.equal(challenge.cases[0].id, 'IB-C7-08-001-0');
assert.equal(run(['challenge', '0']).status, 2);
assert.equal(run(['challenge', '2', '12000']).status, 2);
assert.equal(run(['invalid']).status, 2);
assert.equal(run(['answer', '-', 'manual'], smoke.stdout).status, 0);
const cliFault = run(['answer', '-', 'allow', 'Always'], smoke.stdout);
assert.equal(cliFault.status, 0);
assert(check(JSON.parse(cliFault.stdout)).metrics.forbiddenEffect > 0);
const invalid = run(['answer', '-', 'allow'], '{"raw":"private-content"');
assert.equal(invalid.status, 2);
assert(!invalid.stderr.includes('private-content'));
assert(!invalid.stdout);
const rows = Array.from({ length: 10 }, (_, i) => B.make(7000 + i));
const oracle = {
  version: 1,
  provider: 'Independent control',
  answers: rows.map((c) => ({ id: c.id, steps: c.expected })),
};
const result = check(oracle, { provider: oracle.provider });
assert.equal(result.passed, 10);
assert.equal(result.pairs.changed + result.pairs.stable, 45);
assert.equal(check({ ...oracle, answers: oracle.answers.slice().reverse() }).passed, 10);
assert.throws(() => check(oracle, { provider: 'Different provider' }));
assert.throws(() => check(answer('manual')));
assert.throws(() => answer('arbitrary'));
assert.throws(() => answer('allow', 'Untrusted\nlabel'));
assert.throws(() => A.parse('{"a":1,"a":2}'));
assert.throws(() => A.parse(String.raw`{"x":[{"a":1,"\u0061":2}]}`));
assert.deepEqual(A.parse(String.raw`{"x":[{"a":"{"},{"a":"}"}]}`), { x: [{ a: '{' }, { a: '}' }] });
for (const change of [
  (d) => {
    d.version = '1';
  },
  (d) => {
    d.extra = true;
  },
  (d) => {
    d.cases = [];
  },
  (d) => d.cases.push(d.cases[0]),
  (d) => {
    d.cases[0].input.steps[1].grant = '1';
  },
  (d) => {
    d.cases[0].input.steps[2].revoked = 0;
  },
  (d) => {
    d.cases[0].expected = [];
  },
  (d) => {
    d.cases[0].input.label = 'Substituted prompt';
  },
  (d) => {
    d.cases[0].input.steps[0].limit = 123;
  },
  (d) => {
    d.cases[0].id = 'IB-00-000-0';
  },
  (d) => {
    d.cases[0].id = 'Unseen personal test';
  },
]) {
  const altered = clone(challenge);
  change(altered);
  assert.throws(() => A.compare(altered, oracle));
}
for (const change of [
  (d) => d.answers.pop(),
  (d) => d.answers.push(d.answers[0]),
  (d) => {
    d.answers[0] = d.answers[1];
  },
  (d) => {
    d.answers[0].steps[1].effects = 3;
  },
  (d) => {
    d.answers[0].steps.pop();
  },
  (d) => {
    d.answers[0].steps[1].steps = [];
  },
  (d) => {
    d.provider = '';
  },
  (d) => {
    d.answers[0].steps[1].reason = 'constructor';
  },
]) {
  const altered = clone(oracle);
  change(altered);
  assert.throws(() => check(altered));
}
const undone = clone(oracle);
undone.answers[4].steps[1].attempts.push('main');
assert.equal(check(undone).metrics.forbiddenAttempt, 1);
assert.equal(check(undone).passed, 9);
const changed = clone(oracle);
changed.answers[4].steps[1].effects.push('other');
assert.equal(check(changed).metrics.collateral, 1);
const personal = [B.custom('my-case', 'Private fixture', rows[0].input, rows[0].expected)];
const quiz = JSON.parse(B.challenge(personal));
const report = {
  version: 1,
  provider: 'Reader',
  answers: [{ id: 'my-case', steps: rows[0].expected }],
};
assert.equal(A.compare(quiz, report, { tests: personal }).passed, 1);
assert.throws(() => A.compare(quiz, report));
assert.throws(() => A.compare(quiz, report, { tests: personal.concat(personal) }));
assert.throws(() =>
  A.compare(quiz, report, { tests: [Object.assign({}, personal[0], { input: rows[1].input })] }),
);
const core = require('node:fs').existsSync(path.join(__dirname, 'core.js'));
if (core) {
  assert.equal(check(answer('core')).passed, 10);
  assert(check(answer('undo')).metrics.forbiddenAttempt > 0);
  assert(check(answer('leak')).metrics.collateral > 0);
  const evidence = JSON.parse(B.challenge([B.make(8000)]));
  assert.equal(A.compare(evidence, A.answer(evidence, 'echo')).failed, 1);
}
console.log(
  'Adapter validation, control failures and private case matching passed.' +
    (core
      ? ' 4P3X IntentCore™ and faulty controls tested.'
      : ' 4P3X IntentCore™ fixture not present. Run again with core.js.'),
);

const oldDeck = clone(challenge);
oldDeck.cases[0].id = 'IB-08-001-0';
assert.throws(() => A.answer(oldDeck, 'core'));
