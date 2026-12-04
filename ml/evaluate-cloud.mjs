import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {analyze} from '../server/analyzer.mjs';

// 1x1 transparent PNG fixture for multimodal contract & harness validation (never real child data).
const syntheticPng = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

export async function runCloudEvaluation({key = process.env.GEMINI_API_KEY || '', model = process.env.GEMINI_MODEL || 'gemini-2.5-flash', fetchImpl, dryRun = false} = {}) {
  const dataset = JSON.parse(await readFile(new URL('./dataset.json', import.meta.url), 'utf8'));
  const textFixtures = dataset.filter(x => x.split === 'test').slice(0, 6);
  const imageFixtures = [
    {label: 'dark_pattern', text: 'Only 1 minute left! Buy coins now!', image: {mimeType: 'image/png', data: syntheticPng}},
    {label: 'clear', text: 'Homework timetable for Monday', image: {mimeType: 'image/png', data: syntheticPng}}
  ];

  const mode = (key && !dryRun) ? 'live_provider' : 'dry_run_mock';
  const effectiveFetch = fetchImpl || ((key && !dryRun) ? fetch : async (_url, init) => {
    const parsed = JSON.parse(init.body);
    const sampleText = parsed.contents?.[0]?.parts?.[0]?.text || '';
    const category = /Buy coins|Hurry|offer/i.test(sampleText) ? 'dark_pattern'
      : /OTP|password/i.test(sampleText) ? 'privacy'
      : /secret|photos/i.test(sampleText) ? 'grooming'
      : /useless|laugh/i.test(sampleText) ? 'cyberbullying'
      : 'clear';
    return {
      ok: true,
      json: async () => ({
        candidates: [{content: {parts: [{text: JSON.stringify({category, confidence: 'medium', signals: ['insufficient_context']})}]}}]
      })
    };
  });

  const textResults = [];
  for (const row of textFixtures) {
    try {
      const res = await analyze({text: row.text}, {key: (key && !dryRun) ? key : 'dry-run-key', model, fetch: effectiveFetch});
      textResults.push({expected: row.label, predicted: res.category, confidence: res.confidence, engine: res.engine, match: res.category === row.label});
    } catch (error) {
      textResults.push({expected: row.label, predicted: 'error', error: error.message, status: error.status || 500, match: false});
    }
  }

  const imageResults = [];
  for (const row of imageFixtures) {
    try {
      const res = await analyze({text: row.text, image: row.image}, {key: (key && !dryRun) ? key : 'dry-run-key', model, fetch: effectiveFetch});
      imageResults.push({expected: row.label, predicted: res.category, confidence: res.confidence, engine: res.engine, match: res.category === row.label});
    } catch (error) {
      imageResults.push({expected: row.label, predicted: 'error', error: error.message, status: error.status || 500, match: false});
    }
  }

  return {
    mode,
    model,
    notice: mode === 'dry_run_mock'
      ? 'Dry-run contract harness with mocked provider responses; supply GEMINI_API_KEY (without --dry-run) for real cloud evaluation.'
      : 'Live Gemini API evaluation on synthetic fixtures.',
    textAccuracy: textResults.filter(r => r.match).length / textResults.length,
    imageAccuracy: imageResults.filter(r => r.match).length / imageResults.length,
    textResults,
    imageResults
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dryRun = process.argv.includes('--dry-run');
  const report = await runCloudEvaluation({dryRun});
  console.log(JSON.stringify(report, null, 2));
}
