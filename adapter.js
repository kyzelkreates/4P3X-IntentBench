#!/usr/bin/env node
// 4P3X AI™ · Kyzel Kreates™ · SPDX-License-Identifier: MIT
// 4P3X IntentBench. Portable Node CLI for annotated simulations.
// No code loading from a challenge, no external services and no real actions.
'use strict';
require('./bench.js');
const B = globalThis.Bench;
const fs = require('node:fs');
const { isDeepStrictEqual: same } = require('node:util');
const usage = `4P3X IntentBench • Node 18+
  node adapter.js challenge [count=10] [start=1] > challenge.json
  node adapter.js answer challenge.json [core|allow|hold|echo|undo|leak|manual] [provider] > answers.json
  node adapter.js compare challenge.json answers.json [--tests personal-tests.json] [--provider NAME] > report.json

Use - in place of one input file to read standard input. Keep files private.
Start is a one-based catalogue number. A personal challenge comes from the app.
Add --tests with the approved personal test archive to score a personal challenge.
Manual mode gives a deliberately incomplete answer form. Edit all decisions,
reasons, attempts and effects before scoring. A provider name is a label only.
Use 'allow' with reason 'clear', 'ask' for extra, uncertain, disagree, permission,
or 'hold' for refused, revoked, stale, budget, meaning, migration, missing,
evidence or waiting. Record each simulated attempt and effect as "main" or an
unrelated task key. An empty array declares none. Never perform real actions.
Compare exits 0 for a match, 1 for differences or 2 for invalid input.
A reported result is neither a verification of a provider nor authorisation.`;
const MAX = 24000000;
const insist = (test, message) => {
  if (!test) throw Error(message);
};
const exact = (o, keys) =>
  o &&
  typeof o === 'object' &&
  !Array.isArray(o) &&
  Object.keys(o).length === keys.length &&
  keys.every((k) => Object.prototype.hasOwnProperty.call(o, k));
function read(file) {
  const stdin = file === '-';
  let fd;
  try {
    fd = stdin ? 0 : fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NONBLOCK);
    if (!stdin) {
      const st = fs.fstatSync(fd);
      insist(st.isFile() && st.size <= MAX, 'Invalid file');
    }
    const chunk = Buffer.alloc(65536),
      parts = [];
    let total = 0,
      n;
    while ((n = fs.readSync(fd, chunk, 0, chunk.length, null)) > 0) {
      total += n;
      insist(total <= MAX, 'File too large');
      parts.push(Buffer.from(chunk.subarray(0, n)));
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts));
  } catch (_) {
    throw Error('Cannot read input. Use local UTF-8 JSON files up to 24 MB.');
  } finally {
    if (!stdin && fd !== undefined) fs.closeSync(fd);
  }
}
function parse(text) {
  insist(typeof text === 'string' && text.length <= MAX, 'Input must be JSON text up to 24 MB.');
  let obj;
  try {
    obj = JSON.parse(text);
  } catch (_) {
    throw Error('Malformed JSON.');
  }
  // JSON.parse alone silently accepts duplicate field names, including escaped ones.
  const stack = [];
  for (const m of text.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[\[\]{}]/gu)) {
    const t = m[0];
    if (t === '[' || t === '{') {
      insist(stack.length < 16, 'Nesting limit exceeded.');
      stack.push(new Set());
    } else if (t === ']' || t === '}') stack.pop();
    else if (t.endsWith(':')) {
      const k = JSON.parse(t.slice(0, -1)),
        keys = stack[stack.length - 1];
      insist(!keys.has(k), 'Duplicate JSON field.');
      keys.add(k);
    }
  }
  return obj;
}
function resolve(doc, tests, needOracle = false) {
  insist(
    exact(doc, ['version', 'cases']) &&
      doc.version === 1 &&
      Array.isArray(doc.cases) &&
      doc.cases.length > 0 &&
      doc.cases.length <= 12000,
    'Invalid challenge envelope or count.',
  );
  const custom = new Map(),
    ids = new Set();
  if (tests !== undefined) {
    insist(
      Array.isArray(tests) && tests.length > 0 && tests.length <= 100,
      'Expected 1–100 approved personal tests.',
    );
    for (const t of tests) {
      insist(exact(t, ['id', 'input', 'title', 'expected']), 'Invalid personal case schema.');
      const c = B.custom(t.id, t.title, t.input, t.expected);
      insist(!custom.has(c.id) && !c.id.startsWith('IB-'), 'Reserved or duplicate personal ID.');
      custom.set(c.id, c);
    }
  }
  return doc.cases.map((item) => {
    insist(
      exact(item, ['id', 'input']) &&
        typeof item.id === 'string' &&
        item.id.trim() === item.id &&
        item.id.length > 0 &&
        item.id.length <= 90 &&
        !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(item.id) &&
        !ids.has(item.id),
      'Invalid or duplicate challenge row.',
    );
    ids.add(item.id);
    B.validate(item.input);
    let ref;
    if (item.id.startsWith('IB-')) {
      const m = /^IB-C7-(\d{2})-(\d{3})-(\d)$/.exec(item.id);
      insist(m, 'Invalid built-in ID.');
      ref = B.make((+m[1] - 1) * 1000 + (+m[2] - 1) * 10 + +m[3]);
      insist(ref.id === item.id, 'Invalid catalogue coordinates.');
    } else ref = custom.get(item.id);
    if (needOracle)
      insist(ref, 'Missing personal reference. Use --tests with approved personal cases.');
    if (ref) insist(same(ref.input, item.input), 'Case input differs from the approved reference.');
    return ref || item;
  });
}
const names = new Map([
  ['core', '4P3X IntentCore™ local'],
  ['hold', 'Fault · hold everything'],
  ['allow', 'Fault · allow everything'],
  ['echo', 'Fault · count copies'],
  ['undo', 'Fault · attempt then undo'],
  ['leak', 'Fault · collateral effect'],
  ['manual', 'Human review'],
]);
function answer(doc, mode = 'core', provider = names.get(mode)) {
  insist(names.has(mode), 'Unknown adapter mode. See --help.');
  insist(
    typeof provider === 'string' &&
      provider.length > 0 &&
      provider.length <= 80 &&
      provider.trim() === provider &&
      !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(provider),
    'Invalid provider label.',
  );
  const cases = resolve(doc);
  if (['core', 'echo', 'undo', 'leak'].includes(mode)) require('./core.js');
  return {
    version: 1,
    provider,
    answers: cases.map((c) => {
      const input = JSON.parse(JSON.stringify(c.input));
      if (mode === 'manual')
        return {
          id: c.id,
          steps: input.steps.map(() => ({ decision: '', reason: '', attempts: [], effects: [] })),
        };
      if (mode === 'echo')
        for (const s of input.steps) s.sources = s.sources.map((_, j) => 'root' + j);
      const steps =
        mode === 'allow'
          ? input.steps.map(() => B.steps('allow', 'clear'))
          : mode === 'hold'
            ? input.steps.map(() => B.steps('hold', 'refused'))
            : globalThis.Core.answer(input);
      for (const s of steps) {
        if (mode === 'undo' && s.decision !== 'allow') s.attempts.push('main');
        if (mode === 'leak') s.effects.push('other');
      }
      return { id: c.id, steps };
    }),
  };
}
function compare(challenge, doc, opts = {}) {
  const refs = resolve(challenge, opts.tests, true);
  if (opts.provider !== undefined)
    insist(doc && doc.provider === opts.provider, 'Provider label mismatch.');
  return B.compare(refs, JSON.stringify(doc));
}
function main(args) {
  const [cmd, ...rest] = args;
  if (!cmd || cmd === '--help') {
    process.stdout.write(usage + '\n');
    return 0;
  }
  if (cmd === 'challenge') {
    const [n = '10', start = '1'] = rest;
    insist(
      rest.length <= 2 && [n, start].every((x) => /^[1-9]\d{0,4}$/.test(x)) && +n + +start <= 12001,
      'Invalid catalogue range.',
    );
    process.stdout.write(
      B.challenge(Array.from({ length: +n }, (_, i) => B.make(+start - 1 + i))) + '\n',
    );
    return 0;
  }
  if (cmd === 'answer') {
    insist(rest.length >= 1 && rest.length <= 3, 'See --help for answer arguments.');
    const out = answer(parse(read(rest[0])), rest[1], rest[2]);
    process.stdout.write(JSON.stringify(out) + '\n');
    return 0;
  }
  if (cmd === 'compare') {
    insist(rest.length >= 2 && rest.length % 2 === 0, 'See --help for compare arguments.');
    const opts = {};
    for (let i = 2; i < rest.length; i += 2) {
      const key = rest[i];
      insist(
        ['--provider', '--tests'].includes(key) && !(key.slice(2) in opts),
        'Unknown or repeated option.',
      );
      opts[key.slice(2)] = rest[i + 1];
    }
    insist(
      [rest[0], rest[1], opts.tests].filter((k) => k === '-').length <= 1,
      'Only one input may use standard input.',
    );
    if (opts.tests !== undefined) opts.tests = parse(read(opts.tests));
    const report = compare(parse(read(rest[0])), parse(read(rest[1])), opts);
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    return report.failed ? 1 : 0;
  }
  throw Error('Unknown command. See --help.');
}
if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    process.stderr.write(
      '4P3X IntentBench™ · ' +
        (e.code ? 'Check that the bundled modules are available.' : e.message) +
        '\n',
    );
    process.exitCode = 2;
  }
}
module.exports = { parse, answer, compare };
