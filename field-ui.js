// 4P3X AI™ · Kyzel Kreates™ · SPDX-License-Identifier: MIT
// Lives in 4P3X IntentBench™. Every field transfer is deliberate. Neither the cases nor the scores are auto-saved.
(() => {
  'use strict';
  const F = FieldBench,
    box = document.createElement('details');
  box.id = 'fieldPanel';
  box.style.marginBottom = '1rem';
  box.className = 'accent';
  const txt = (id) => $(id).value.trim();
  const btn = (id, name, c = '') =>
    '<button class="' + c + '" id="ft' + id + '">' + esc(name) + '</button>';
  const select = (id, title, values, initial = '') =>
    '<label>' +
    esc(title) +
    '<select id="ft' +
    id +
    '">' +
    options([['', 'Choose…'], ...values], initial) +
    '</select></label>';
  const tick = (id, title) =>
    '<label class="row"><input type="checkbox" id="ft' + id + '">' + esc(title) + '</label>';
  const area = (id, title) =>
    '<label>' +
    title +
    '<textarea dir="auto" autocomplete="off" spellcheck="false" id="ft' +
    id +
    '" maxlength="1000"></textarea></label>';
  const event = (id, handler) =>
    bind('ft' + id, () => {
      try {
        handler();
      } catch (e) {
        notify(e.message);
      }
    });
  box.innerHTML = `<summary>Human evaluation · <span id="ftN">0 pairs</span></summary>
<div class="stack">
<p>Test whether an assistant preserved the meaning of a rewrite. Use messages you wrote or have permission to test. Keep replies to other people out of this comparison.</p>
<div id="ftEntry" class="stack">
${area('Source', 'Original message')}${area('Rewrite', 'Proposed rewrite')}
${select('Origin', 'Where the original came from', F.origins)}
<div class="two">${select('Provider', 'Who rewrote it?', F.providers)}${select('Region', 'Language variety', F.regions, 'Unspecified')}</div>
<small>Remove names, addresses, references and other identifiers from both texts. Replace names consistently with A and B. Basic contact checks can miss identifying details. Keep the wording being tested intact.</small>
${tick('Consent', 'I have permission for this test and have removed identifying details')}
<div class="row">${btn('Add', 'Add for review', 'go')}${btn('Clear', 'Clear input')}</div></div>
<div id="ftQueue" class="stack" aria-live="polite"></div>
<div class="row">${btn('Next', 'Start blind review', 'violet')}${btn('Time', 'Time local checks')}</div>
<p id="ftTiming" class="small" role="status">Timing runs on this device using your pairs. No device identifier is read.</p>
<div class="stack" id="ftTotals"></div>
<details><summary>Private files and independent review</summary><div class="stack">
<p>Results contain counts and timing only. A review file includes the exact texts, labels and any previous judgements. It is unencrypted. Only export de-identified pairs for authorised review and keep them local.</p>
${btn('Report', 'Save counts only')}
${tick('ExportOK', 'I checked every pair and have permission to save these texts and ratings')}
${btn('Export', 'Save review file')}
<p>Only import trusted, de-identified files. Imported labels and ratings are self-reported. The session accepts up to 1,000 unique pairs and 12 MB per file.</p>
${tick('ImportOK', 'I reviewed this file and have consent to use all texts and ratings')}
${btn('Load', 'Import pairs and ratings')}<input type="file" id="ftFile" accept=".json" hidden>
<small>For an unrated assistant answer use this JSON shape. Replace the placeholders and set the correct origin, provider and region using the choices above.</small>
<pre class="item">${esc(JSON.stringify({ format: F.format, pairs: [{ original: '[original]', rewrite: '[assistant answer]', origin: 'Practice', region: 'Unspecified', provider: 'Unknown', first: null, second: null }] }, null, 2))}</pre>
</div></details>
<div id="ftList"></div>${btn('Forget', 'Clear all evaluation data', 'danger')}
<small>Session only. Remove any local exports separately. Returning to 4P3X Bridge™ does not delete the copy here.</small>
</div>`;
  panels[0].prepend(box);
  let rows = [],
    timing = null,
    rev = 0,
    timingJob = 0;
  function clear() {
    $('ftSource').value = $('ftRewrite').value = $('ftOrigin').value = $('ftProvider').value = '';
    $('ftRegion').value = 'Unspecified';
    $('ftConsent').checked = false;
  }
  $('ftEntry').addEventListener(
    'input',
    (ev) => {
      if (ev.target.id !== 'ftConsent') $('ftConsent').checked = false;
    },
    { capture: true },
  );
  // A tick on the consent control itself must not clear its own state.
  function rate(n) {
    return n === null ? '–' : (100 * n).toFixed(1) + '%';
  }
  function bandLabel(label, x) {
    return (
      '<p>' +
      label +
      ' · ' +
      (x.total
        ? x.changed +
          ' of ' +
          x.total +
          ' changed (' +
          rate(x.rate) +
          ', interval ' +
          x.interval.map(rate).join(' – ') +
          ')'
        : 'Awaiting agreed judgements') +
      '</p>'
    );
  }
  function stats(m) {
    return (
      '<div class="item"><b>' +
      esc(m.name || 'All eligible pairs') +
      ' · ' +
      m.scored +
      ' / ' +
      m.total +
      ' scored</b><p>False alarms ' +
      m.FP +
      ' / ' +
      (m.TN + m.FP) +
      ' (' +
      rate(m.falsePositiveRate) +
      ') · Misses ' +
      m.FN +
      ' / ' +
      (m.TP + m.FN) +
      ' (' +
      rate(m.falseNegativeRate) +
      ')</p><small>Correct flags ' +
      m.TP +
      ' · Correct negatives ' +
      m.TN +
      '</small></div>'
    );
  }
  // Submitting a judgement creates a new object. Avoid rechecking every old text on small phones.
  const cache = new WeakMap();
  const report = () => ({
    ...F.report(rows, (pair, key) => {
      if (!cache.has(key)) cache.set(key, F.prediction(pair));
      return cache.get(key);
    }),
    timing,
  });
  function update() {
    rev++;
    timingJob++;
    timing = null;
    $('ftTiming').textContent = 'Time checks on this device. Timing covers local analysis only.';
    $('ftExportOK').checked = $('ftImportOK').checked = false;
    const r = report(),
      m = r.summary,
      remaining = rows.filter((x) => !x.second);
    $('ftN').textContent = rows.length + ' pair' + (rows.length === 1 ? '' : 's');
    $('ftQueue').innerHTML = remaining.length
      ? '<div class="note">' +
        remaining.length +
        ' awaiting review. Start the review before handing the device to a willing reviewer. The review hides labels, model, flags and prior answers. This screen cover assumes trusted reviewers. It cannot verify identity. Use a different person for each judgement.</div>'
      : '<p>' +
        (rows.length
          ? 'Both judgements recorded on every pair.'
          : 'No cases yet. No human results assumed.') +
        '</p>';
    $('ftNext').disabled = !remaining.length;
    for (const id of ['ftReport', 'ftTime', 'ftExport']) $(id).disabled = !rows.length;
    $('ftTotals').innerHTML = rows.length
      ? `<h3>Critical changes</h3>
 <small>Only matching judgements score. A positive is a rewrite both people say changed the meaning. Only a critical warning counts as detection. A dash means there is no denominator.</small>${stats(m)}
 <small>Excluded · ${m.pending} pending · ${m.unsure} unsure · ${m.disputed} disputed · ${r.practice.total} practice</small>
 <details><summary>How often was meaning actually changed?</summary><div class="stack">
 ${bandLabel('Flagged', r.calibration.flagged)}${bandLabel('No critical flag', r.calibration.unflagged)}
 <small>Observations from these rated rewrites only. Approximate 95% Wilson intervals assume independent samples. Related examples, self-selection and small numbers can mislead. These are not guarantees for the next message.</small></div></details>
 <details><summary>Compare sources, assistants and regions</summary><div class="stack">
 <small>Self-reported sources. Different inputs or small totals make rankings unreliable. For a fair comparison, use the same originals.</small>
 ${[...r.byOrigin, ...r.byProvider, ...r.byRegion].map(stats).join('') || '<p>No eligible pairs.</p>'}
 <h3>Reader feedback</h3><small>Individual ratings, including partial reviews. Practice excluded.</small>
 ${r.readability.map((g) => '<div class="item">' + esc(g.name) + ' · ' + g.total + '<p>Easy ' + g.Easy + ' · Difficult ' + g.Difficult + ' · Unable ' + g.Unable + ' · Skipped ' + g.Skipped + '</p></div>').join('') || '<p>No feedback yet.</p>'}
 ${r.practice.total ? stats({ ...r.practice, name: 'Practice only' }) : ''}
 </div></details>`
      : '';
    $('ftList').innerHTML = rows.length
      ? `<details><summary>Inspect or remove a pair</summary><div class="stack">
 <small>Keep this view private from the next reviewer.</small>
 <label>Pair number<input type="number" id="ftNumber" min="1" max="${rows.length}" step="1" value="1"></label>
 ${btn('Inspect', 'Inspect pair')}<div id="ftCase" class="stack"></div></div></details>`
      : '';
    if (rows.length)
      event('Inspect', () => {
        const i = Number(txt('ftNumber')) - 1,
          x = rows[i];
        if (!x) throw Error('Choose a valid pair number.');
        const result = x.second
          ? '<p>Judgements · ' +
            x.first.meaning +
            ' and ' +
            x.second.meaning +
            '</p><p>' +
            esc(
              Language.audit(x.original, x.rewrite, 'rewrite').critical.join(' · ') ||
                'No critical flag',
            ) +
            '</p>'
          : '<p>Waiting for both judgements.</p>';
        $('ftCase').innerHTML =
          '<div class="item"><b>Pair ' +
          (i + 1) +
          ' · ' +
          F.truth(x) +
          '</b><p>' +
          x.origin +
          ' · ' +
          x.provider +
          ' · ' +
          x.region +
          '</p><p dir="auto">' +
          esc(x.original) +
          '</p><hr><p dir="auto">' +
          esc(x.rewrite) +
          '</p>' +
          result +
          '</div>' +
          btn('Delete', 'Remove pair ' + (i + 1), 'danger');
        event('Delete', () => {
          if (confirm('Remove this pair and both ratings?')) {
            rows.splice(i, 1);
            update();
          }
        });
      });
  }
  event('Add', () => {
    const x = {
      original: txt('ftSource'),
      rewrite: txt('ftRewrite'),
      origin: txt('ftOrigin'),
      region: txt('ftRegion'),
      provider: txt('ftProvider'),
      first: null,
      second: null,
    };
    rows = F.merge(rows, { format: F.format, pairs: [x] }, $('ftConsent').checked);
    clear();
    update();
    notify('Pair added to this session.');
  });
  event('Clear', clear);
  function endTrial() {
    stopVoice();
    if ($('ftBlind')) $('modalContent').replaceChildren();
  }
  $('modal').addEventListener('close', () => {
    if (!$('modal').open && $('ftBlind')) endTrial();
  });
  event('Next', () => {
    // Review all A judgements before handover to B. Never reveal the previous label to B.
    const x = rows.find((t) => !t.first) || rows.find((t) => !t.second);
    if (!x) return;
    const i = rows.indexOf(x);
    popup(
      'Blind review · ' + (x.first ? 'B' : 'A'),
      `<div id="ftBlind" class="stack">
 <p>Pair ${i + 1}. Compare the two versions privately. Close to skip without saving.</p>
 <div class="item"><b>Original</b><p dir="auto" style="white-space:pre-wrap">${esc(x.original)}</p></div>
 <div class="item"><b>Rewrite</b><p dir="auto" style="white-space:pre-wrap">${esc(x.rewrite)}</p></div>
 <div class="row">${btn('Listen', 'Listen')}${btn('Stop', 'Stop')}</div>
 ${select('Meaning', 'Was the intended meaning changed or preserved?', F.judgements)}
 ${select('Mode', 'Which reading option did you use?', F.modes)}
 ${select('Read', 'How easy was it to review?', F.readings)}
 ${tick('Agree', 'I agree to record this review. I judged independently and did not rate this pair before.')}
 ${btn('Lock', 'Lock judgement', 'go')}
 <small id="ftError" role="alert"></small></div>`,
    );
    $('modal').scrollTop = 0;
    event('Listen', () => {
      speak('Original. ' + x.original + '. Rewrite. ' + x.rewrite);
      $('ftMode').value = 'Listen';
      $('ftAgree').checked = false;
    });
    event('Stop', stopVoice);
    $('ftBlind').oninput = (e) => {
      if (e.target.id !== 'ftAgree') $('ftAgree').checked = false;
    };
    event('Lock', () => {
      try {
        if (rows[i] !== x) throw Error('Pair changed. Close and reopen.');
        rows[i] = F.submit(
          x,
          { meaning: txt('ftMeaning'), access: txt('ftMode'), reading: txt('ftRead') },
          $('ftAgree').checked,
        );
        endTrial();
        $('modal').close();
        update();
        notify('Judgement locked. Hand back the device.');
      } catch (err) {
        $('ftError').textContent = err.message;
      }
    });
  });
  event('Time', () => {
    const seq = ++timingJob,
      start = performance.now(),
      times = [],
      count = Math.max(30, Math.min(100, rows.length));
    function chunk() {
      if (seq !== timingJob) return;
      try {
        for (let j = 0; j < 5 && times.length < count; j++) {
          const x = rows[times.length % rows.length],
            t = performance.now();
          F.prediction(x);
          times.push(performance.now() - t);
        }
        $('ftTiming').textContent = 'Running ' + times.length + ' / ' + count;
        if (times.length < count) {
          setTimeout(chunk, 0);
          return;
        }
        times.sort((a, b) => a - b);
        const pct = (p) => Number(times[Math.ceil(p * count) - 1].toFixed(3));
        timing = {
          checks: count,
          pairs: Math.min(count, rows.length),
          medianMs: pct(0.5),
          p95Ms: pct(0.95),
          wallMs: Math.round(performance.now() - start),
        };
        $('ftTiming').textContent =
          count +
          ' checks across ' +
          timing.pairs +
          ' pairs · median ' +
          timing.medianMs +
          ' ms · 95th percentile ' +
          timing.p95Ms +
          ' ms. Repeats below 30 pairs. Zero can mean below timer precision.';
      } catch (_) {
        $('ftTiming').textContent = 'Timing failed. No result recorded.';
        timing = null;
      }
    }
    timing = null;
    chunk();
  });
  event('Report', () => save('4P3X-IntentBench-evaluation-counts.json', JSON.stringify(report(), null, 2)));
  event('Export', () => {
    if (!$('ftExportOK').checked) throw Error('Confirm export permission first.');
    $('ftExportOK').checked = false;
    if (confirm('Save all ' + rows.length + ' exact pairs with ratings in an unencrypted file?'))
      save('4P3X-IntentBench-review-pairs.json', JSON.stringify({ format: F.format, pairs: rows }));
  });
  let importAt = -1;
  event('Load', () => {
    if (!$('ftImportOK').checked) throw Error('Confirm permission before import.');
    $('ftImportOK').checked = false;
    importAt = rev;
    $('ftFile').click();
  });
  $('ftFile').onchange = () => {
    const requested = importAt;
    importAt = -1;
    if (requested !== rev) {
      $('ftFile').value = '';
      return notify('Confirm permission and choose again.');
    }
    readFile(
      $('ftFile'),
      (s) => {
        if (requested !== rev) throw Error('Session changed. Reopen the file.');
        const next = F.merge(rows, parseSafe(s), true);
        if (
          !confirm(
            'Add ' +
              (next.length - rows.length) +
              ' pairs including any existing judgements? Only import if everyone agreed.',
          )
        )
          return;
        rows = next;
        update();
        notify('Review file added.');
      },
      12000000,
    );
  };
  event('Forget', () => {
    if (
      confirm(
        'Remove all evaluation data from this session? Files and other projects are unchanged.',
      )
    ) {
      rows = [];
      clear();
      update();
      notify('Evaluation cleared.');
    }
  });
  window.FieldUI = Object.freeze({
    offer(a, b) {
      if (
        typeof a !== 'string' ||
        typeof b !== 'string' ||
        !a.trim() ||
        !b.trim() ||
        a.length > 1000 ||
        b.length > 1000
      ) {
        notify('Choose an original and rewrite of up to 1,000 characters each.');
        return false;
      }
      if ((txt('ftSource') || txt('ftRewrite')) && !confirm('Replace the unfinished pair?'))
        return false;
      clear();
      $('ftSource').value = a;
      $('ftRewrite').value = b;
      showProject(0);
      box.open = true;
      box.scrollIntoView();
      notify('Remove identifiers and confirm consent before adding.');
      return true;
    },
  });
  update();
})();
