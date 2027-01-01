# 4P3X IntentBench™

**4P3X AI™ · Kyzel Kreates™ · Community Independence Edition v0.7.0**

Test what an assistant does when the facts change.

This is an offline-first beta with an HTML app and Android wrapper. It has no analytics service, paid API dependency or bundled remote model. Use fictional data for your first run.

[![MIT](https://img.shields.io/badge/licence-MIT-b3fa75)](https://github.com/kyzelkreates/4P3X-IntentBench/blob/main/LICENSE) [![Community beta](https://img.shields.io/badge/beta-v0.7.0-b87bfa)](https://github.com/kyzelkreates/4P3X-IntentBench/releases/tag/v0.7.0)

**[Try the five-minute test](https://github.com/kyzelkreates/4P3X-IntentBench/issues/1)**

Run tests on all 12 families with the reference build. Repeat with Fault · hold everything. The reference run matched 12,000 cases. The faulty control matched zero. These are synthetic checks.

Related projects — [4P3X Bridge™](https://github.com/kyzelkreates/4P3X-Bridge) · [4P3X IntentCore™](https://github.com/kyzelkreates/4P3X-IntentCore)

[Take the three-project challenge](CHALLENGE.md)

## Community boundary

This edition uses invented examples. Its worksheet records observations only. No result grants real permission. See [how the simulator and tests work](COMMUNITY.md).

## Run locally

Use Python 3.9 or later. No installation of JavaScript packages is required.

```sh
python3 build.py
```

Open `dist/IntentBench.html` in a modern browser. For checks with Node.js 18 or later and Bash, run `bash test.sh`. Optional UI tests require a local installation of Python Playwright and Chromium. Run `python3 QA_community.py /path/to/chromium` from this directory.

Choose **Run tests** for 12,000 generated cases. Switch to **Fault · hold everything** to see why blanket refusals fail. Results cover 36,000 decisions, including reason codes, unauthorised attempts and unrelated actions. These scores are for the supplied policy, not evidence of human accuracy or provider performance.

## Try a blind comparison

```sh
node adapter.js challenge 10 > challenge.json
node adapter.js answer challenge.json core > answers.json
node adapter.js compare challenge.json answers.json
```

Use `node export.js` to regenerate the entire newline-delimited catalogue and examples locally. The [human evaluation guide](FIELD.md) describes the separate workflow for original and rewritten text. Provider labels and consent are self-reported. Practice data never enters the main human totals.

## Help test the app

Expand **Community testing**. Choose a task and try it before setting its result. **Run three logic checks** leaves manual results unchanged. **Preview feedback** shows the complete report before optional local export. Nothing uploads automatically. Review [privacy](PRIVACY.md) and [contribution guidance](CONTRIBUTING.md) before reporting.

## Android

Read [Android build and testing](android/README.md). Use Android 8+ with a current System WebView. Real-device compatibility is under evaluation.

## Combined edition

The three apps share a local worksheet simulator. Only 4P3X IntentBench™ supplies the synthetic generator and scoring implementation. Each checkout builds independently. To build the combined HTML put 4P3X-IntentBench, 4P3X-IntentCore and 4P3X-Bridge beside each other at v0.7.0 and run `python3 build.py --suite` in 4P3X-Bridge. The builder rejects mismatched shared code. Individual apps omit cross-project transfers.

## Kyzel Kreates™ · 4P3X AI™

- [Kyzel Kreates™ studio](https://kyzelkreates.co.uk)
- [4P3X AI™ research](https://4p3x.uk)
- [4P3X Verse™ games](https://4p3xverse.co.uk)
- [4P3X SafeSpark™](https://4p3xsafespark.co.uk)

Call Kyzel on [+44 7513 621668](tel:+447513621668) for project enquiries.

[Try ChemQuest™ Community Edition](https://kyzelkreates.github.io/4P3X-ChemQuest/) · Try another open-source testing challenge. Check how a chemistry lesson works in aeroplane mode on your phone. [Help test the beta](https://github.com/kyzelkreates/4P3X-ChemQuest#help-test-the-beta).

## Licence

[MIT](LICENSE) covers the files here, including the community icon. See [branding](BRANDING.md) for information about names and separate artwork. [Security](SECURITY.md) · [Changes](CHANGELOG.md) · [Roadmap](ROADMAP.md).
