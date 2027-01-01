// 4P3X AI™ · Kyzel Kreates™ · SPDX-License-Identifier: MIT
'use strict';
const F = require('./field.js'),
  assert = require('node:assert/strict');
const a = {
  original: 'Please cancel.',
  rewrite: 'Please approve.',
  origin: F.origins[0],
  region: 'UK',
  provider: 'Human',
  first: null,
  second: null,
};
const pack = (...pairs) => ({ format: F.format, pairs });
const rating = (meaning) => ({ meaning, access: F.modes[0], reading: 'Easy' });
const rated = (x, m, n) => F.submit(F.submit(x, rating(m), true), rating(n), true);
const sample = (i, m = 'Changed', n = m) => rated({ ...a, original: 'Item ' + i }, m, n);
assert.deepEqual(F.merge([], pack(a), true), [a]);
for (const bad of [
  { ...a, origin: 'not verified' },
  { ...a, provider: 0 },
  { ...a, region: 'xxx' },
  { ...a, original: '' },
  { ...a, original: '\u200b' },
  { ...a, rewrite: '1'.repeat(1001) },
  { ...a, original: 'example@example.invalid' },
  { ...a, original: '＋44 7700 900000' },
  { ...a, original: 'LS1 3AA' },
  { ...a, rewrite: 'www.example' },
  { ...a, foo: 1 },
  { ...a, second: rating('Unsure') },
  { ...a, first: rating('bogus') },
])
  assert.throws(() => F.merge([], pack(bad), true));
assert.throws(() => F.merge([], pack(a), 'true'));
assert.throws(() => F.merge([], pack(a, a), true));
assert.throws(() => F.merge([a], pack(a), true));
assert.throws(() => F.merge([], pack(...Array(1001).fill(a)), true));
assert.throws(() => F.submit(a, rating('Changed'), false));
assert.throws(() => F.submit(sample(0), rating('Changed'), true));
const items = [
  sample(1),
  sample(2),
  sample(3, 'Preserved'),
  sample(4, 'Preserved'),
  a,
  sample(5, 'Unsure'),
  sample(6, 'Changed', 'Preserved'),
  { ...sample(7), origin: 'Practice' },
];
const check = (x) => /1|3|7/.test(x.original);
const r = F.report(items, check);
assert.deepEqual(r.summary, {
  total: 7,
  scored: 4,
  TP: 1,
  FP: 1,
  TN: 1,
  FN: 1,
  pending: 1,
  unsure: 1,
  disputed: 1,
  falseNegativeRate: 0.5,
  falsePositiveRate: 0.5,
});
assert.equal(r.readability[0].Easy, 12);
assert.equal(r.practice.TP, 1);
assert.equal(F.report([a], check).summary.falseNegativeRate, null);
assert(!JSON.stringify(r).includes('Please'));
assert.deepEqual(F.merge([], JSON.parse(JSON.stringify(pack(...items))), true), items);
console.log(
  'PASS · synthetic evaluation workflow fixtures only. Validation, consent checks, locked judgements, round trip, separate practice results, confusion counts and rates, missing denominators, readability feedback, text-free summary.',
);

assert.equal(r.calibration.flagged.rate, 0.5);
assert.equal(r.calibration.unflagged.rate, 0.5);
assert.equal(F.report([]).calibration.flagged.interval, null);
assert(r.calibration.flagged.interval[0] < 0.5 && r.calibration.flagged.interval[1] > 0.5);
console.log('PASS · field calibration denominators and intervals.');
