const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { buildReports, parseReport } = require('../build');
const { generateEvidence } = require('../scripts/generate-evidence');
const { reportDate, reportPath, comparisonNote } = require('../scripts/benchmark-pages');

test('release caveats compare measured rows by operation and size with a half-overlap threshold', () => {
  // Use subsets of the published GET tables. No measurements are synthesized.
  const release = (id, sizes) => {
    const file = id + '.md';
    const text = fs.readFileSync(path.join(__dirname, '../reports', file), 'utf8');
    const { get } = parseReport(text, file);
    const selected = sizes.map(size => get.find(row => row.size === size));
    assert.ok(selected.every(Boolean));
    return { id, get: selected, put: [], mixed: [] };
  };
  const a = release('Release-1-0-5', ['1KiB', '4KiB', '16KiB', '128KiB', '1MiB']);
  const b = sizes => release('Release-1-0-7', sizes);

  // 4 KiB and 16 KiB match, while 1 KiB, 128 KiB and 1 MiB differ.
  // 8 MiB is only in the second selection and must not enter the denominator.
  const half = ['8MiB', '128KiB', '16KiB', '4KiB', '1KiB'];
  assert.match(comparisonNote([a, b(half)]).note, /2 of 4 matched rows/);
  assert.equal(comparisonNote([a, b([...half, '1MiB'])]), null);
  assert.equal(comparisonNote([a, b(['8MiB'])]), null);
  assert.equal(comparisonNote([a]), null);
});

test('benchmark pages use the selected data source and preserve measured rows and caveats', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trust-benchmarks-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
  const reports = buildReports();
  generateEvidence(reports, [], dir);
  const archive = read('benchmarks/index.html');
  const summary = JSON.parse(read('api/v1/summary.json'));
  const latest = read('benchmarks/latest.md');
  const sitemap = read('sitemap.xml');
  const caveat = summary.benchmark_comparison_limit;
  assert.deepEqual(caveat.reports, ['Release-1-0-5', 'Release-1-0-7']);
  assert.match(caveat.note, /27 of 30 matched rows/);
  assert.ok(latest.includes(caveat.note));
  assert.ok(read('llms.txt').includes(caveat.note));

  const promotion = /\b(?:minio\s+alternatives?|alternatives?\s+to\s+minio)\b/i;
  for (const text of [archive, latest, read('llms.txt'), JSON.stringify(summary)]) {
    assert.doesNotMatch(text, promotion);
  }
  assert.ok(latest.includes(summary.latest_benchmark.report_url));
  assert.ok(read('robots.txt').includes(summary.site + '/sitemap.xml'));
  assert.doesNotMatch(sitemap, /\.json|\.md|\.txt/);
  for (const report of reports) {
    const route = reportPath(report);
    assert.ok(archive.includes('href="' + route + '"'));
    assert.ok(sitemap.includes('<loc>' + summary.site + route + '</loc>'));
    const html = read(route + 'index.html');
    const data = JSON.parse(read(route + 'data.json'));
    assert.ok(html.includes('rel="canonical" href="' + summary.site + route + '"'));
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
    assert.equal(schema.distribution.contentUrl, summary.site + route + 'data.json');
    assert.equal(data.id, report.id);
    assert.ok(data.source_url.endsWith('/reports/' + report.sourcePath));
    assert.ok(html.includes(data.source_url));
    assert.ok(fs.existsSync(path.join(__dirname, '../reports', report.sourcePath)));
    const affected = caveat.reports.includes(report.id);
    assert.equal(data.limitation, affected ? caveat.note : undefined);
    assert.equal(html.includes(caveat.note), affected);
    assert.doesNotMatch(html, promotion);
    if (report.kind === 'minio') {
      assert.match(html, /<h1[^>]*>MinIO baseline<\/h1>/);
      assert.ok(data.build && report.software.startsWith(data.build));
    }
    for (const op of ['get', 'put', 'mixed']) {
      assert.deepEqual(data[op], report[op]);
      if (data[op].length) assert.ok(html.includes('id="' + op + '"'));
    }
  }
  generateEvidence([], [], dir);
  assert.match(read('benchmarks/latest.md'), /No nightly benchmark/);
  for (const report of reports) {
    assert.ok(!fs.existsSync(path.join(dir, reportPath(report), 'index.html')));
    assert.ok(!fs.existsSync(path.join(dir, reportPath(report), 'data.json')));
  }
});

test('missing dates may come from release headings, never a version number', () => {
  assert.equal(reportDate({ kind: 'snapshot', date: 'Release', title: '(Release, 2026-11-26)' }), '2026-11-26');
  assert.equal(reportDate({ kind: 'minio', title: 'RELEASE.2025-09-07' }), null);
  assert.equal(reportDate({ kind: 'nightly', date: '2026-12-07', title: '(nightly, 2026-12-06)' }), '2026-12-07');
});
