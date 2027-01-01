'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { summarizeCategory } = require('./summarize-category');

const { generateBenchmarkPages, reportPath, comparisonNote } = require('./benchmark-pages');

const site = 'https://trust.rustfs.com';
const endpoints = {
  agent_view: site + '/agent/',
  llms_txt: site + '/llms.txt',
  summary_json: site + '/api/v1/summary.json',
  benchmarks_html: site + '/benchmarks/',
  benchmarks_markdown: site + '/benchmarks/latest.md',
  reports_json: site + '/reports.json',
  test_results_json: site + '/test-results.json',
  sbom_json: site + '/sbom.json',
  pdf_report: site + '/downloads/rustfs-trust-report.pdf',
};

function track(results, category) {
  const day = summarizeCategory(results, category);
  if (!day.days) return null;
  return {
    date: day.date,
    id: category + '/' + day.date,
    source: 'https://github.com/rustfs/trust.rustfs.com/blob/main/reports/' + category + '/' + day.date + '.md',
    suite_runs: day.runs,
    passed_runs: day.runPass,
    failed_runs: day.runFail,
    other_runs: day.runs - day.runPass - day.runFail,
    runs_with_case_counts: day.runsWithCases,
    reported_cases: day.runsWithCases ? {
      total: day.caseTotal, passed: day.casePass, failed: day.caseFail, other: day.caseOther,
    } : null,
  };
}

// Keep only measured fields. Free-form environment, commands and version
// output in the report source do not belong in the compact public summary.
function latestNightly(reports) {
  const latest = reports.filter(r => r.kind === 'nightly').sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!latest) return null;
  const rows = values => values.map(({ size, throughput_mib, obj_per_sec, p99_ms }) => ({
    size, throughput_mib_s: throughput_mib, obj_per_sec, p99_ms,
  }));
  return {
    id: latest.id,
    kind: latest.kind,
    date: latest.date,
    source: site + '/#performance?mode=report&kind=nightly&id=' + encodeURIComponent(latest.id),
    report_url: site + reportPath(latest),
    concurrency: latest.config.concurrency,
    duration: latest.config.duration,
    get: rows(latest.get),
    put: rows(latest.put),
    mixed: rows(latest.mixed),
  };
}

function buildSummary(reports, results) {
  const latest = latestNightly(reports);
  const tracks = {
    jepsen: track(results, 'jespen'),
    dst: track(results, 'dst'),
    autotesting_functional: track(results, 'ft'),
    autotesting_performance_gate: track(results, 'pf'),
  };
  // A snapshot's date field can be its release label. Only dated nightlies
  // and daily test reports participate in the freshness calculation.
  const dates = [latest, ...Object.values(tracks)].filter(Boolean).map(entry => entry.date);
  return {
    schema_version: 1,
    site,
    latest_data_date: dates.sort().at(-1) ?? null,
    counts: { benchmark_reports: reports.length, daily_test_reports: results.length },
    endpoints,
    tracks,
    latest_benchmark: latest,
    benchmark_comparison_limit: comparisonNote(reports),
  };
}

function evidenceIndex(summary) {
  return [
    '# RustFS Trust Center',
    '',
    '> Public RustFS benchmark measurements, daily test outcomes and release evidence.',
    '',
    summary.latest_data_date
      ? 'Latest nightly benchmark or daily test date: ' + summary.latest_data_date + '. Check each track’s date before citing it.'
      : 'No nightly benchmarks or daily test reports are available yet.',
    '',
    '## Start here',
    '',
    '- [Verification summary](' + endpoints.summary_json + '): Latest nightly Warp metrics and daily Jepsen, DST, functional and performance gate results.',
    '- [Agent view](' + endpoints.agent_view + '): Read and copy the JSON summary or this Markdown index.',
    '- [Trust dashboard](' + site + '/): Explore reports and compare measurements.',
    '',
    '## Source data',
    '',
    '- [Benchmark archive](' + endpoints.benchmarks_html + '): Cite one build, operation, object size and hardware setup. Scale qualification is separate from throughput measurements.',
    '- [Latest nightly tables](' + endpoints.benchmarks_markdown + '): Warp results and links to the measured data.',
    ...(summary.benchmark_comparison_limit ? ['- ' + summary.benchmark_comparison_limit.note] : []),
    '- [Benchmarks](' + endpoints.reports_json + '): Nightlies, release snapshots and the MinIO baseline. Match by report ID, operation and object size.',
    '- [Daily tests](' + endpoints.test_results_json + '): Match by track ID and inspect suite runs, case outcomes and workflow links. A passing run does not imply every case passed.',
    '- [SBOM and provenance](' + endpoints.sbom_json + '): Release assets by version.',
    '- [Printable report](' + endpoints.pdf_report + '): Overview of the verification results.',
    '',
  ].join('\n');
}

function generateEvidence(reports, results, dir) {
  const summary = buildSummary(reports, results);
  generateBenchmarkPages(reports, dir, summary);
  const apiDir = path.join(dir, 'api', 'v1');
  fs.mkdirSync(apiDir, { recursive: true });
  fs.writeFileSync(path.join(apiDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'llms.txt'), evidenceIndex(summary));
}

module.exports = { generateEvidence, buildSummary };
