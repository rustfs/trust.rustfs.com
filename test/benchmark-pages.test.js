const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { buildReports } = require('../build');
const { generateEvidence } = require('../scripts/generate-evidence');
const { reportDate, reportPath } = require('../scripts/benchmark-pages');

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
    if (summary.benchmark_comparison_limit?.reports.includes(report.id)) {
      assert.equal(data.limitation, summary.benchmark_comparison_limit.note);
      assert.ok(html.includes(data.limitation));
      assert.ok(latest.includes(data.limitation));
      assert.ok(read('llms.txt').includes(data.limitation));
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
