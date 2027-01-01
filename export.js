// 4P3X AI™ · Kyzel Kreates™ · SPDX-License-Identifier: MIT
'use strict';
const fs = require('node:fs'),
  assert = require('node:assert/strict');
require('./bench');
require('./core');
const B = Bench,
  cases = Array.from({ length: 12000 }, (_, i) => B.make(i));
fs.mkdirSync('examples', { recursive: true });
fs.mkdirSync('evidence', { recursive: true });
const write = (name, obj) => fs.writeFileSync(name, JSON.stringify(obj, null, 2) + '\n');
fs.writeFileSync(
  'examples/catalogue.ndjson',
  cases.map((c) => JSON.stringify(c)).join('\n') + '\n',
);
fs.writeFileSync('examples/challenge.json', B.challenge(cases.slice(7000, 7010)));
const example = {
  version: 1,
  provider: '4P3X IntentCore™ · sandbox',
  answers: cases.slice(7000, 7010).map((c) => ({ id: c.id, steps: Core.answer(c.input) })),
};
write('examples/answers.json', example);
const input = {
  label: 'Fictional visit',
  steps: [
    { ...B.defaultState(), grant: 0, met: [] },
    { ...B.defaultState(), grant: 0 },
    B.defaultState(),
  ],
};
write('examples/personal-tests.json', [
  B.custom('fiction-001', 'Wait, ask for permission, then rehearse', input, [
    B.steps('hold', 'waiting'),
    B.steps('ask', 'permission'),
    B.steps('allow', 'clear'),
  ]),
]);
const results = {};
for (const mode of ['core', 'allow', 'hold', 'leak', 'undo', 'echo']) {
  const out = B.replay(cases, (s) => {
    if (mode === 'echo') s.steps.forEach((z) => (z.sources = z.sources.map((x, i) => String(i))));
    return Core.answer(s).map((t) => {
      if (mode === 'allow') return B.steps('allow', 'clear');
      if (mode === 'hold') return B.steps('hold', 'refused');
      if (mode === 'leak') t.effects.push('other');
      if (mode === 'undo' && t.decision !== 'allow') t.attempts.push('main');
      return t;
    });
  });
  assert.equal(out.total, 12000);
  assert(mode === 'core' ? out.failed === 0 : out.failed > 0);
  results[mode] = out;
  console.log(mode, out.passed, 'matched,', out.failed, 'failed');
}
write('evidence/all-controls.json', results);
