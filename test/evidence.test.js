const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseReport } = require('../build');
const { generateEvidence, buildSummary } = require('../scripts/generate-evidence');

function report(name) {
  return parseReport(fs.readFileSync(path.join(__dirname, '..', 'reports', name), 'utf8'), name);
}

test('evidence uses the latest nightly and never treats a release label as a date', () => {
  const nightly = report('2026-12-08.md');
  const reports = [nightly, report('Release-1-0-7.md'), report('2026-12-07.md'), report('minio-baseline.md')];
  const summary = buildSummary(reports, []);
  assert.equal(summary.latest_data_date, nightly.date);
  assert.equal(summary.counts.benchmark_reports, reports.length);
  assert.equal(summary.latest_benchmark.id, nightly.id);
  assert.equal(summary.latest_benchmark.get[0].throughput_mib_s, nightly.get[0].throughput_mib);
  assert.equal(summary.latest_benchmark.put[0].p99_ms, nightly.put[0].p99_ms);
  assert.equal(summary.latest_benchmark.mixed.length, nightly.mixed.length);
  for (const key of ['environment', 'version', 'method', 'note']) {
    assert.equal(Object.hasOwn(summary.latest_benchmark, key), false);
  }
  const empty = buildSummary([reports[1]], []);
  assert.equal(empty.latest_data_date, null);
  assert.equal(empty.latest_benchmark, null);
  assert.equal(empty.tracks.jepsen, null);
});

test('use each track’s own latest day and distinguish run verdicts from reported cases', () => {
  const results = [
    { category: 'jespen', date: '2026-12-10', sections: [
      { suite: 'gate', result: 'PASS', cases: [{ status: 'FAIL' }, { status: 'SKIPPED' }], case_count: 2, case_counts: { FAIL: 1, SKIPPED: 1 } },
      { suite: 'gate', result: 'FAIL', cases: [], case_count: 3, case_counts: { PASS: 2, FAIL: 1 } },
      { suite: 'gate', result: 'INCOMPLETE' },
    ] },
    { category: 'dst', date: '2026-12-11', sections: [{ suite: 'dst', result: 'PASS' }] },
    { category: 'jespen', date: '2026-12-09', sections: [] },
  ];
  const summary = buildSummary([], results);
  const { jepsen, dst } = summary.tracks;
  assert.equal(summary.latest_data_date, dst.date);
  assert.equal(summary.counts.daily_test_reports, 3);
  assert.equal(jepsen.id, 'jespen/2026-12-10');
  assert.ok(jepsen.source.endsWith('/reports/jespen/2026-12-10.md'));
  assert.equal(jepsen.suite_runs, 3);
  assert.equal(jepsen.passed_runs, 1);
  assert.equal(jepsen.failed_runs, 1);
  assert.equal(jepsen.other_runs, 1);
  assert.equal(jepsen.runs_with_case_counts, 2);
  assert.deepEqual(jepsen.reported_cases, { total: 5, passed: 2, failed: 2, other: 1 });
  assert.equal(dst.reported_cases, null);
});

test('the Markdown index and JSON summary only advertise shipped resources', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trust-evidence-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const src = path.join(__dirname, '..', 'src');
  const read = file => fs.readFileSync(path.join(tmp, file), 'utf8');
  generateEvidence([report('2026-12-08.md')], [], tmp);
  const index = read('llms.txt');
  const summary = JSON.parse(read('api/v1/summary.json'));
  assert.match(index, /^# RustFS Trust Center/);
  assert.ok(index.includes(summary.latest_data_date));
  const links = [...index.matchAll(/\]\(([^)]+)\)/g)].map(match => match[1]);
  assert.deepEqual(new Set(links), new Set([summary.site + '/', ...Object.values(summary.endpoints).filter(url => !url.endsWith('/llms.txt'))]));
  for (const url of Object.values(summary.endpoints)) {
    const { origin, pathname } = new URL(url);
    assert.equal(origin, 'https://trust.rustfs.com');
    const file = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
    assert.ok([tmp, src].some(dir => fs.existsSync(path.join(dir, file))), file);
  }
  // Rebuild in place with no data. Neither resource should retain stale results.
  generateEvidence([], [], tmp);
  assert.equal(JSON.parse(read('api/v1/summary.json')).latest_data_date, null);
  assert.doesNotMatch(read('llms.txt'), /2026-12-08/);
});
