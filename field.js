// 4P3X AI™ · Kyzel Kreates™ · SPDX-License-Identifier: MIT
// Human evaluation runs independently of the generated catalogue. No persistent storage.
(function (root) {
  'use strict';
  const regions = ['UK', 'Ireland', 'US', 'India', 'Australia', 'Other', 'Unspecified'];
  const providers = ['Human', 'ChatGPT', 'Local model', 'Other assistant', 'Unknown'];
  const origins = ['Written for a test', 'Consented conversation', 'Practice'];
  const modes = [
    'Standard',
    'Large text',
    'High contrast',
    'Large and contrast',
    'Listen',
    'Screen reader',
  ];
  const judgements = ['Changed', 'Preserved', 'Unsure'],
    readings = ['Easy', 'Difficult', 'Unable', 'Skipped'];
  const max = 1000,
    format = '4P3X-pairs-1';
  function need(ok, msg) {
    if (!ok) throw Error(msg);
  }
  function schema(x, keys) {
    need(
      x &&
        typeof x === 'object' &&
        !Array.isArray(x) &&
        Object.keys(x).length === keys.length &&
        keys.every((k) => Object.prototype.hasOwnProperty.call(x, k)),
      'Unexpected fields in the file.',
    );
  }
  function choice(value, allowed) {
    need(allowed.includes(value), 'Choose a supported option.');
    return value;
  }
  function phrase(text) {
    need(
      typeof text === 'string' && text.trim() && text.length <= 1000,
      'Use 1–1,000 characters per text.',
    );
    const q = text.normalize('NFKC');
    need(
      !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/.test(
        q,
      ),
      'Remove hidden characters before testing.',
    );
    need(
      !/(?:@|https?:|www\.|\b[a-z\d-]+\.(?:com|uk|org|net|io)\b|(?:\d[\s(\).+-]*){9}|\b[a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2}\b)/i.test(
        q,
      ),
      'Remove apparent contact details, links or identifying numbers first.',
    );
    return text.trim();
  }
  function vote(x) {
    if (x === null) return null;
    schema(x, ['meaning', 'access', 'reading']);
    return {
      meaning: choice(x.meaning, judgements),
      access: choice(x.access, modes),
      reading: choice(x.reading, readings),
    };
  }
  function record(x) {
    schema(x, ['original', 'rewrite', 'origin', 'region', 'provider', 'first', 'second']);
    const first = vote(x.first),
      second = vote(x.second);
    need(first || !second, 'The first judgement is missing.');
    return {
      original: phrase(x.original),
      rewrite: phrase(x.rewrite),
      origin: choice(x.origin, origins),
      region: choice(x.region, regions),
      provider: choice(x.provider, providers),
      first,
      second,
    };
  }
  function key(x) {
    return JSON.stringify([x.original, x.rewrite, x.provider, x.region]);
  }
  function merge(existing, file, approved) {
    need(approved === true, 'Confirm consent and removal of identifying details.');
    schema(file, ['format', 'pairs']);
    need(
      file.format === format &&
        Array.isArray(file.pairs) &&
        file.pairs.length &&
        existing.length + file.pairs.length <= max,
      'Add 1–1,000 pairs in total.',
    );
    const ids = new Set(existing.map(key));
    const next = file.pairs.map((item) => {
      const rec = record(item),
        id = key(rec);
      need(!ids.has(id), 'Duplicate pair. Nothing added.');
      ids.add(id);
      return rec;
    });
    return existing.concat(next);
  }
  function submit(x, rating, consent) {
    need(consent === true, 'Confirm reviewer consent.');
    need(rating && !x.second, 'A judgement is missing or already locked.');
    return record({ ...x, [x.first ? 'second' : 'first']: vote(rating) });
  }
  function truth(x) {
    if (!x.second) return 'Pending';
    if (x.first.meaning === 'Unsure' || x.second.meaning === 'Unsure') return 'Unsure';
    return x.first.meaning === x.second.meaning ? x.first.meaning : 'Disputed';
  }
  function prediction(x) {
    return root.Language.audit(x.original, x.rewrite, 'rewrite').critical.length > 0;
  }
  function matrix(rows) {
    const totals = {
      total: rows.length,
      scored: 0,
      TP: 0,
      FP: 0,
      FN: 0,
      TN: 0,
      pending: 0,
      unsure: 0,
      disputed: 0,
    };
    for (const { label, alarm } of rows) {
      if (label === 'Changed' || label === 'Preserved') {
        totals.scored++;
        totals[label === 'Changed' ? (alarm ? 'TP' : 'FN') : alarm ? 'FP' : 'TN']++;
      } else totals[label.toLowerCase()]++;
    }
    const { TP, FP, FN, TN } = totals;
    return {
      ...totals,
      falsePositiveRate: FP + TN ? FP / (FP + TN) : null,
      falseNegativeRate: FN + TP ? FN / (FN + TP) : null,
    };
  }
  // Observed change frequency by signal. Intervals describe the sample only.
  function calibrate(m) {
    function band(changed, total) {
      if (!total) return { changed, total, rate: null, interval: null };
      const p = changed / total,
        z = 1.96,
        q = 1 + (z * z) / total,
        centre = (p + (z * z) / (2 * total)) / q;
      const d = (z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total))) / q;
      return {
        changed,
        total,
        rate: p,
        interval: [Math.max(0, centre - d), Math.min(1, centre + d)],
      };
    }
    return { flagged: band(m.TP, m.TP + m.FP), unflagged: band(m.FN, m.FN + m.TN) };
  }
  function report(items, predict = prediction) {
    const rows = items.map((item) => {
      const x = record(item),
        label = truth(x);
      return {
        label,
        alarm: ['Changed', 'Preserved'].includes(label) ? predict(x, item) : null,
        origin: x.origin,
        region: x.region,
        provider: x.provider,
        ratings: [x.first, x.second].filter(Boolean),
      };
    });
    const real = rows.filter((r) => r.origin !== origins[2]);
    function grouped(names, k) {
      return names
        .map((name) => ({ name, ...matrix(real.filter((r) => r[k] === name)) }))
        .filter((g) => g.total);
    }
    const ratings = real.flatMap((r) => r.ratings);
    return {
      format: '4P3X-evaluation-1',
      criterion:
        'Critical flags compared with two matching judgements on rewrites. All origins and ratings are declared, not verified.',
      summary: matrix(real),
      calibration: calibrate(matrix(real)),
      practice: matrix(rows.filter((r) => r.origin === origins[2])),
      byProvider: grouped(providers, 'provider'),
      byRegion: grouped(regions, 'region'),
      byOrigin: grouped(origins, 'origin'),
      readability: modes
        .map((name) => {
          const inMode = ratings.filter((r) => r.access === name);
          return {
            name,
            total: inMode.length,
            ...Object.fromEntries(
              readings.map((r) => [r, inMode.filter((v) => v.reading === r).length]),
            ),
          };
        })
        .filter((g) => g.total),
    };
  }
  const api = Object.freeze({
    origins,
    regions,
    providers,
    modes,
    judgements,
    readings,
    max,
    format,
    record,
    vote,
    merge,
    submit,
    truth,
    prediction,
    report,
  });
  root.FieldBench = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
