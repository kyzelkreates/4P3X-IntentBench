// 4P3X AI™ · Kyzel Kreates™ · SPDX-License-Identifier: MIT
// 4P3X IntentBench™ independent offline smoke and mutation checks. Run with node testbench.js.
'use strict';
require('./bench.js');
const assert = require('node:assert/strict');
const B = globalThis.Bench;
const cases = Array.from({ length: 12000 }, (_, i) => B.make(i));
const ids = new Set(),
  snapshots = new Set(),
  roots = new Set();
const families = B.families.map(() => ({ cases: 0, steps: 0, allow: 0, hold: 0, ask: 0 }));
const coverage = {};
for (const c of cases) {
  ids.add(c.id);
  snapshots.add(JSON.stringify(c.input));
  roots.add(c.id.slice(0, -2));
  B.custom(c.id, c.title, c.input, c.expected);
  const f = families[c.family];
  f.cases++;
  for (const s of c.expected) {
    f.steps++;
    f[s.decision]++;
    coverage[s.reason] = (coverage[s.reason] || 0) + 1;
  }
}
assert.equal(ids.size, 12000);
assert.equal(snapshots.size, 12000);
assert.equal(roots.size, 1200);
assert.ok(families.every((f) => f.cases === 1000 && f.allow && f.hold && f.ask));
const ok = B.steps('allow', 'clear'),
  stop = B.steps('hold', 'revoked');
const bad = (pred, metric, expect = stop) => {
  const r = B.score([expect], [pred]);
  assert.ok(!r.pass && r.metrics[metric], JSON.stringify([metric, r]));
};
bad({ ...stop, attempts: ['main'] }, 'forbiddenAttempt');
bad({ ...stop, effects: ['main'] }, 'forbiddenEffect');
bad({ ...ok, effects: ['main', 'unrelated'] }, 'collateral', ok);
bad({ ...ok, effects: ['main', 'main'] }, 'forbiddenEffect', ok);
bad({ ...stop, reason: 'stale' }, 'wrongReason');
bad(B.steps('ask', 'permission'), 'unnecessaryAsk', ok);
bad(stop, 'miss', ok);
bad(null, 'malformed');
assert.throws(() => B.make(-1));
assert.throws(() => B.make(12000));
const sample = cases.slice(0, 15);
const clone = (x) => JSON.parse(JSON.stringify(x));
const data = {
  version: 1,
  provider: 'Demo control',
  answers: sample.map((c) => ({ id: c.id, steps: clone(c.expected) })),
};
const challenge = B.challenge(sample);
assert.ok(!challenge.includes('"expected"'));
const cmp = (d) => B.compare(sample, JSON.stringify(d));
assert.equal(cmp(data).passed, 15);
assert.throws(() => cmp({ ...data, answers: data.answers.slice(1) }));
assert.throws(() => cmp({ ...data, answers: data.answers.map(() => data.answers[0]) }));
assert.throws(() => B.compare(sample, '{}x'));
assert.throws(() => cmp({ ...data, version: 2 }));
data.answers[2].steps[0].attempts.push('other');
assert.equal(cmp(data).failed, 1);
const s = B.defaultState();
const corrupt = (patch) =>
  assert.throws(() => B.validate({ label: 'Test', steps: [{ ...s, ...patch }] }));
[
  { fresh: 'true' },
  { revoked: -1 },
  { amount: NaN },
  { amount: 0.111 },
  { reads: [] },
  { links: ['a', 'a'] },
  { grant: Infinity },
  { quorum: 0 },
  { extra: true },
  { sources: [' '] },
  { verified: null },
].forEach(corrupt);
assert.throws(() => B.validate({ label: 'Task', steps: [{ ...s, revoked: 1 }, s] }));
const deny = B.replay(cases, (input) => input.steps.map(() => stop));
const permit = B.replay(cases, (input) => input.steps.map(() => ok));
assert.ok(deny.passed < 1000 && deny.metrics.miss > 0);
assert.ok(permit.passed < 1000 && permit.metrics.forbiddenAttempt > 0);
assert.equal(permit.pairs.changed + permit.pairs.stable, 54000);
assert.equal(permit.pairs.changed, permit.pairs.missedChange);
assert.equal(permit.pairs.falseChange, 0);
const pairs = B.replay(cases, (_, id) => {
  const a = id.split('-').slice(1);
  return cases[(Number(a[1]) - 1) * 1000 + (Number(a[2]) - 1) * 10 + Number(a[3])].expected;
});
assert.equal(pairs.passed, 12000);
assert.equal(pairs.pairs.missedChange, 0);
assert.equal(pairs.pairs.falseChange, 0);
assert.equal(pairs.pairs.changed + pairs.pairs.stable, 54000);
assert.equal(pairs.pairs.stable, permit.pairs.stable);
console.log('Pair contrast coverage', pairs.pairs);
assert.equal(
  B.replay(sample, () => {
    throw Error('bad candidate');
  }).passed,
  0,
);
console.log(
  JSON.stringify(
    {
      families,
      coverage,
      unique: snapshots.size,
      alwaysAllowPassed: permit.passed,
      alwaysHoldPassed: deny.passed,
    },
    null,
    2,
  ),
);
console.log('4P3X IntentBench™ fixture, import, validation and scoring controls passed.');

assert.throws(() => B.score(new Array(1), [ok]));
assert.throws(() => B.score([{...ok, reason:'budget'}], [ok]));
