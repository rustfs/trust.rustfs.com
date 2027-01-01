#!/usr/bin/env node
/**
 * Generate AI-Native & Agent-Ready artifacts for trust.rustfs.com from real parsed
 * benchmark reports and daily verification results.
 *
 * Outputs (under src/ at build time):
 *   - llms.txt & llms-full.txt
 *   - index.md
 *   - benchmarks/latest.md
 *   - jepsen/latest.md
 *   - dst/latest.md
 *   - autotesting/latest.md
 *   - fuzz/index.md
 *   - api/v1/summary.json
 *   - .well-known/agent-skills/rustfs-trust-verify/SKILL.md
 *   - .well-known/agent-skills/index.json
 *   - .well-known/api-catalog
 *   - robots.txt
 *   - sitemap.xml
 */
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const { generateBenchmarkPages, reportDate, reportPath, comparisonNote } = require('./benchmark-pages');
const SITE_URL = 'https://trust.rustfs.com';
const MAIN_SITE_URL = 'https://rustfs.com';
const DOCS_URL = 'https://docs.rustfs.com/en';
const DESIGN_AGENTS_URL = 'https://design.rustfs.com/en/agents/';
const TRUST_REPO_URL = 'https://github.com/rustfs/trust.rustfs.com';

const FUZZ_TARGETS = [
  { name: 'fuzz_http1_etag', domain: 'protocol', desc: 'HTTP/1.1 ETag parsing and quoting edge cases.' },
  { name: 'fuzz_list_objects_v1_marker', domain: 'protocol', desc: 'ListObjectsV1 marker pagination and delimiter boundary decoding.' },
  { name: 'fuzz_s3_select_sql', domain: 'protocol', desc: 'S3 Select SQL expression parser and evaluation safety.' },
  { name: 'fuzz_s3_sigv4_and_xml', domain: 'protocol', desc: 'Combined SigV4 signature verification and S3 XML payload parsing.' },
  { name: 'notify_xml', domain: 'protocol', desc: 'Bucket notification XML configuration parser.' },
  { name: 's3_http_operation_attribution', domain: 'protocol', desc: 'HTTP request routing to canonical S3 operation names.' },
  { name: 'fuzz_iam_policy_eval', domain: 'auth', desc: 'IAM policy JSON grammar, wildcards, and condition evaluation.' },
  { name: 'fuzz_kms_envelope', domain: 'auth', desc: 'KMS key envelope serialization, decryption bounds, and header parsing.' },
  { name: 'policy_ingress', domain: 'auth', desc: 'Bucket policy ingress parsing and malformed document rejection.' },
  { name: 'sigv4_request', domain: 'auth', desc: 'AWS Signature Version 4 canonical request and credential scope parsing.' },
  { name: 'fuzz_bitrot_framing', domain: 'storage', desc: 'HighwayHash/bitrot block framing and corruption detection.' },
  { name: 'fuzz_compression_stream', domain: 'storage', desc: 'Streaming compression and decompression frame handling.' },
  { name: 'fuzz_erasure_range_decode', domain: 'storage', desc: 'Reed-Solomon erasure-coded partial byte-range decoding.' },
  { name: 'fuzz_multipart_checksum', domain: 'storage', desc: 'Multipart upload part checksum aggregation and validation.' },
  { name: 'fuzz_multipart_read_ranges', domain: 'storage', desc: 'Multipart object ranged reads across part boundaries.' },
  { name: 'bucket_resync_status', domain: 'metadata', desc: 'Bucket metadata resync state decoding.' },
  { name: 'fuzz_filemeta_decode', domain: 'metadata', desc: 'Binary xl.meta / FileMeta deserialization from untrusted bytes.' },
  { name: 'fuzz_filemeta_version_history', domain: 'metadata', desc: 'Multi-version FileMeta history ordering and delete-marker consistency.' },
  { name: 'local_metadata', domain: 'metadata', desc: 'Local disk metadata record decoding and boundary checks.' },
  { name: 'peer_ip_snapshot', domain: 'metadata', desc: 'Cluster peer IP snapshot parsing and topology membership updates.' },
  { name: 'fuzz_delete_legacy_ambiguous', domain: 'lifecycle', desc: 'Legacy unversioned vs versioned ambiguous object delete resolution.' },
  { name: 'fuzz_delete_log_record', domain: 'lifecycle', desc: 'Durable delete-log record encoding, decoding, and replay safety.' },
  { name: 'fuzz_delete_metadata_quorum', domain: 'lifecycle', desc: 'Delete metadata quorum resolution across inconsistent shard votes.' },
  { name: 'fuzz_lifecycle_version_selection', domain: 'lifecycle', desc: 'Lifecycle expiration and transition rule matching across version stacks.' },
  { name: 'replication_expired_retention', domain: 'lifecycle', desc: 'Replication handling for expired objects and Object Lock retention states.' },
  { name: 'archive_extract', domain: 'security', desc: 'Archive entry path normalization and zip-slip containment checks.' },
  { name: 'bucket_validation', domain: 'security', desc: 'Public S3 bucket-name and object-key syntax validation rules.' },
  { name: 'bucket_validation_storage_api', domain: 'security', desc: 'Storage-layer API bucket and object argument validation invariants.' },
  { name: 'fuzz_extract_quota', domain: 'security', desc: 'Bucket quota configuration extraction and byte-limit boundary parsing.' },
  { name: 'path_containment', domain: 'security', desc: 'Object path normalization and traversal containment invariants.' },
  { name: 'path_containment_storage_api', domain: 'security', desc: 'Storage-API filesystem path containment against traversal and symlink escape.' },
  { name: 'admission_permit', domain: 'healing', desc: 'Admission accounting when HTTP requests and disk jobs release permits out of order.' },
  { name: 'heal_admission', domain: 'healing', desc: 'Best-effort heal queue saturation, abandoned receipts, FIFO dequeue, and guarded retries.' },
];

const LAB_NODE_RE = new RegExp(['rustfs', 'node'].join('-') + '[-a-z0-9]*', 'gi');
const LAB_VM_RE = new RegExp('\\b' + 'vm' + '\\d{3}\\b', 'gi');
const ROOT_HOME_RE = new RegExp('/' + 'root' + '/', 'g');

function writeFileEnsureDir(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function sha256Digest(content) {
  return 'sha256:' + crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

/**
 * Redact lab hostnames and IPv4 addresses while preserving distinct node indices
 * (e.g., node-1:9000, node-2:9000, node-3:9000, node-4:9000) so topology count is retained.
 */
function sanitizeText(str) {
  if (!str) return null;
  const seenHosts = new Map();
  const nextLabel = (prefix, token) => {
    const key = token.toLowerCase();
    if (!seenHosts.has(key)) {
      seenHosts.set(key, `${prefix}-${seenHosts.size + 1}`);
    }
    return seenHosts.get(key);
  };
  return String(str)
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, m => nextLabel('endpoint', m))
    .replace(LAB_NODE_RE, m => nextLabel('node', m))
    .replace(LAB_VM_RE, m => nextLabel('host', m))
    .replace(ROOT_HOME_RE, '~/')
    .trim();
}

/**
 * Enforce RustFS Design System rule: space before binary units (`8MiB` -> `8 MiB`).
 */
function fmtSize(size) {
  if (!size) return '—';
  return String(size).trim().replace(/^(\d+(?:\.\d+)?)\s*(KiB|MiB|GiB)\b/i, (_, n, u) => {
    const canonicalUnit = u[0].toUpperCase() + 'iB';
    return `${n} ${canonicalUnit}`;
  });
}

function fmtKib(bytes) {
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

function fmtNum(val, digits = 1) {
  if (val == null || !Number.isFinite(val)) return '—';
  return Number(val).toFixed(digits);
}

function latestByKind(reports, kind) {
  const list = reports
    .filter(r => r.kind === kind)
    .sort((a, b) => (reportDate(b) || '').localeCompare(reportDate(a) || '') || String(b.id).localeCompare(String(a.id)));
  return list[0] || null;
}

function latestByCategory(testResults, category) {
  const list = testResults
    .filter(r => r.category === category)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return list[0] || null;
}

function summarizeCategory(entry) {
  if (!entry) {
    return {
      date: null,
      suite_runs: 0,
      passed_runs: 0,
      failed_runs: 0,
      other_runs: 0,
      case_total: 0,
      case_passed: 0,
      case_failed: 0,
      pass_rate_pct: null,
      suites: [],
    };
  }
  let passedRuns = 0;
  let failedRuns = 0;
  let otherRuns = 0;
  let caseTotal = 0;
  let casePassed = 0;
  let caseFailed = 0;

  const suites = (entry.sections || []).map(s => {
    if (s.result === 'PASS') passedRuns += 1;
    else if (s.result === 'FAIL') failedRuns += 1;
    else otherRuns += 1;

    let sTotal = 0;
    let sPass = 0;
    let sFail = 0;
    if (s.case_counts && Object.keys(s.case_counts).length) {
      sPass = s.case_counts.PASS || 0;
      sFail = s.case_counts.FAIL || 0;
      sTotal = s.case_count ?? Object.values(s.case_counts).reduce((a, b) => a + b, 0);
    } else if (Array.isArray(s.cases) && s.cases.length) {
      sTotal = s.cases.length;
      sPass = s.cases.filter(c => c.status === 'PASS').length;
      sFail = s.cases.filter(c => c.status === 'FAIL').length;
    }
    caseTotal += sTotal;
    casePassed += sPass;
    caseFailed += sFail;

    return {
      suite: s.suite,
      result: s.result,
      commit: s.commit || 'unknown',
      trigger: s.trigger || 'unknown',
      run_url: s.run_url || null,
      cases_total: sTotal,
      cases_passed: sPass,
      cases_failed: sFail,
    };
  });

  const denom = caseTotal > 0 ? caseTotal : suites.length;
  const numer = caseTotal > 0 ? casePassed : passedRuns;

  return {
    date: entry.date,
    suite_runs: suites.length,
    passed_runs: passedRuns,
    failed_runs: failedRuns,
    other_runs: otherRuns,
    case_total: caseTotal,
    case_passed: casePassed,
    case_failed: caseFailed,
    pass_rate_pct: denom > 0 ? Number(((numer / denom) * 100).toFixed(2)) : null,
    suites,
  };
}

function formatTrackExecutiveLine(sum) {
  if (!sum || !sum.date) return 'Pending first nightly report';
  const suiteBreakdown = sum.suites
    .map(s => (s.cases_total > 0 ? `\`${s.suite}\` ${s.result} (${s.cases_passed}/${s.cases_total} cases)` : `\`${s.suite}\` ${s.result}`))
    .join(', ');
  if (sum.case_total > 0) {
    return `${sum.date} — ${sum.case_passed}/${sum.case_total} scenario cases PASS (${sum.pass_rate_pct}%); suite runs ${sum.passed_runs}/${sum.suite_runs} PASS [${suiteBreakdown}]`;
  }
  return `${sum.date} — ${sum.passed_runs}/${sum.suite_runs} suite runs PASS [${suiteBreakdown}]`;
}

function renderBenchmarkTable(rows, kind) {
  if (!rows || !rows.length) return '_No rows recorded._\n';
  if (kind === 'mixed') {
    const lines = [
      '| Object Size | Throughput (MiB/s) | Objects/sec | GET Avg (ms) | PUT Avg (ms) |',
      '| --- | ---: | ---: | ---: | ---: |',
    ];
    for (const r of rows) {
      lines.push(`| ${fmtSize(r.size)} | ${fmtNum(r.throughput_mib, 2)} | ${fmtNum(r.obj_per_sec, 2)} | ${fmtNum(r.get_avg_ms, 1)} | ${fmtNum(r.put_avg_ms, 1)} |`);
    }
    return lines.join('\n') + '\n';
  }
  const lines = [
    '| Object Size | Throughput (MiB/s) | Objects/sec | Avg (ms) | P50 (ms) | P90 (ms) | P99 (ms) | TTFB Avg (ms) |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ];
  for (const r of rows) {
    lines.push(
      `| ${fmtSize(r.size)} | ${fmtNum(r.throughput_mib, 2)} | ${fmtNum(r.obj_per_sec, 2)} | ${fmtNum(r.avg_ms, 1)} | ${fmtNum(r.p50_ms, 1)} | ${fmtNum(r.p90_ms, 1)} | ${fmtNum(r.p99_ms, 1)} | ${fmtNum(r.ttfb_avg_ms, 1)} |`,
    );
  }
  return lines.join('\n') + '\n';
}

function renderReportMarkdownBlock(report) {
  if (!report) return '_No published report available._\n';
  const out = [];
  const date = reportDate(report);
  out.push(`### ${report.title}${date && !report.title.includes(date) ? ` (${date})` : ''}`);
  out.push('');
  out.push(`- **[Citable HTML report](${SITE_URL}${reportPath(report)})**`);
  out.push(`- **Report ID**: \`${report.id}\``);
  out.push(`- **Set**: \`${report.kind}\``);
  if (report.config && (report.config.concurrency || report.config.duration)) {
    out.push(`- **Warp Config**: concurrency \`${report.config.concurrency ?? '—'}\`, duration \`${report.config.duration ?? '—'}\``);
  }
  if (report.environment) out.push(`- **Endpoints / Topology**: ${sanitizeText(report.environment)}`);
  if (report.tool) out.push(`- **Tool**: ${sanitizeText(report.tool)}`);
  if (report.run_url) out.push(`- **Source Run**: ${report.run_url}`);
  out.push('');
  if (report.get && report.get.length) {
    out.push('#### GET Results');
    out.push('');
    out.push(renderBenchmarkTable(report.get, 'get'));
  }
  if (report.put && report.put.length) {
    out.push('#### PUT Results');
    out.push('');
    out.push(renderBenchmarkTable(report.put, 'put'));
  }
  if (report.mixed && report.mixed.length) {
    out.push('#### MIXED Results');
    out.push('');
    out.push(renderBenchmarkTable(report.mixed, 'mixed'));
  }
  return out.join('\n');
}

function renderDailyCategoryBody(entry, repoUrl, summary, headingLevel = 2) {
  const h = '#'.repeat(headingLevel);
  const out = [];
  if (!entry) {
    out.push('No daily verification reports have been published yet for this track.');
    return out.join('\n') + '\n';
  }
  out.push(`- **Latest Report Date**: ${entry.date}`);
  out.push(`- **Suite Runs**: ${summary.suite_runs} (${summary.passed_runs} PASS, ${summary.failed_runs} FAIL${summary.other_runs ? `, ${summary.other_runs} OTHER` : ''})`);
  if (summary.case_total > 0) {
    out.push(`- **Scenario / Case Outcomes**: ${summary.case_passed}/${summary.case_total} PASS (${summary.pass_rate_pct}%)`);
  }
  out.push(`- **Verification Repository**: ${repoUrl}`);
  out.push('');
  out.push(`${h} Suite Runs`);
  out.push('');
  out.push('| Suite | Suite Verdict | Cases (Pass/Total) | Trigger | Commit |');
  out.push('| --- | --- | ---: | --- | --- |');
  for (const s of summary.suites) {
    const commitShort = s.commit && s.commit !== 'unknown' ? `\`${s.commit.slice(0, 10)}\`` : '—';
    const caseCol = s.cases_total > 0 ? `${s.cases_passed}/${s.cases_total}` : '—';
    out.push(`| ${s.suite} | ${s.result} | ${caseCol} | ${s.trigger} | ${commitShort} |`);
  }
  out.push('');

  for (const sec of entry.sections || []) {
    if (sec.cases && sec.cases.length) {
      out.push(`${h} Case Details — ${sec.suite}`);
      out.push('');
      out.push('| Case | Status | Detail |');
      out.push('| --- | --- | --- |');
      for (const c of sec.cases.slice(0, 80)) {
        const cleanDetail = sanitizeText(c.name || '—').replace(/\|/g, '\\|');
        out.push(`| ${c.case} | ${c.status} | ${cleanDetail} |`);
      }
      if (sec.cases.length > 80) {
        out.push('');
        out.push(`_Showing 80 of ${sec.cases.length} cases. Full dataset available at ${SITE_URL}/test-results.json._`);
      }
      out.push('');
    }
  }
  return out.join('\n');
}

function renderDailyCategoryMarkdown(title, categoryKey, entry, repoUrl, summary) {
  const out = [];
  out.push('---');
  out.push(`title: "${title}"`);
  out.push(`canonical: "${SITE_URL}/#${categoryKey === 'jespen' ? 'jepsen' : categoryKey === 'dst' ? 's3chaos' : 'autotesting'}"`);
  out.push(`source_repo: "${repoUrl}"`);
  out.push(`latest_date: "${summary.date || 'none'}"`);
  out.push('license: "Apache-2.0"');
  out.push('---');
  out.push('');
  out.push(`# ${title}`);
  out.push('');
  out.push(renderDailyCategoryBody(entry, repoUrl, summary, 2));
  return out.join('\n');
}

function generateAiArtifacts(reports, testResults, srcDir) {
  // Remove stale agent-card.json if present from an older build
  const legacyCard = path.join(srcDir, '.well-known', 'agent-card.json');
  if (fs.existsSync(legacyCard)) {
    fs.unlinkSync(legacyCard);
  }

  const comparison = comparisonNote(reports);
  generateBenchmarkPages(reports, srcDir, { site: SITE_URL, sanitizeText, fmtSize, comparison });
  const latestNightly = latestByKind(reports, 'nightly');
  const latestRelease = latestByKind(reports, 'snapshot');
  const minioBaseline = latestByKind(reports, 'minio');
  const primaryBench = latestNightly || latestRelease || reports[reports.length - 1] || null;

  const latestJepsen = latestByCategory(testResults, 'jespen');
  const latestDst = latestByCategory(testResults, 'dst');
  const latestFt = latestByCategory(testResults, 'ft');
  const latestPf = latestByCategory(testResults, 'pf');

  const jepsenSum = summarizeCategory(latestJepsen);
  const dstSum = summarizeCategory(latestDst);
  const ftSum = summarizeCategory(latestFt);
  const pfSum = summarizeCategory(latestPf);

  const dates = [
    latestNightly && latestNightly.date,
    latestRelease && reportDate(latestRelease),
    latestJepsen && latestJepsen.date,
    latestDst && latestDst.date,
    latestFt && latestFt.date,
    latestPf && latestPf.date,
  ].filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const latestOverallDate = dates[dates.length - 1] || '2026-01-01';

  // 1. Compact JSON summary API: src/api/v1/summary.json
  const summaryJson = {
    schema_version: '1.1',
    site: SITE_URL,
    name: 'RustFS Trust Center',
    description: 'Open, reproducible verification data for RustFS: Jepsen distributed consistency and expansion gates, Warp S3 benchmarks, Deterministic Simulation Testing (DST), Auto-testing, and cargo-fuzz.',
    license: 'Apache-2.0',
    latest_data_date: latestOverallDate,
    benchmark_comparison_limit: comparison,
    scale_qualification: {
      max_nodes_validated: 256,
      max_drives_validated: 4096,
      drives_per_node: 16,
      note: 'Scale-qualified up to 256 nodes x 16 drives (4,096 drives) multi-pool clusters; nightly CI suites run on dedicated 4x4 NVMe and expansion-gate runners.',
    },
    endpoints: {
      agent_view: `${SITE_URL}/agent/`,
      llms_txt: `${SITE_URL}/llms.txt`,
      llms_full_txt: `${SITE_URL}/llms-full.txt`,
      markdown_index: `${SITE_URL}/index.md`,
      benchmarks_html: `${SITE_URL}/benchmarks/`,
      benchmarks_markdown: `${SITE_URL}/benchmarks/latest.md`,
      jepsen_markdown: `${SITE_URL}/jepsen/latest.md`,
      dst_markdown: `${SITE_URL}/dst/latest.md`,
      autotesting_markdown: `${SITE_URL}/autotesting/latest.md`,
      fuzz_markdown: `${SITE_URL}/fuzz/index.md`,
      reports_json: `${SITE_URL}/reports.json`,
      test_results_json: `${SITE_URL}/test-results.json`,
      pdf_report: `${SITE_URL}/downloads/rustfs-trust-report.pdf`,
      api_catalog: `${SITE_URL}/.well-known/api-catalog`,
      agent_skills: `${SITE_URL}/.well-known/agent-skills/index.json`,
    },
    counts: {
      benchmark_reports: reports.length,
      daily_test_reports: testResults.length,
      fuzz_targets: FUZZ_TARGETS.length,
    },
    latest_benchmark: primaryBench ? {
      id: primaryBench.id,
      date: reportDate(primaryBench),
      report_url: `${SITE_URL}${reportPath(primaryBench)}`,
      kind: primaryBench.kind,
      title: primaryBench.title,
      config: primaryBench.config,
      get: primaryBench.get,
      put: primaryBench.put,
      mixed: primaryBench.mixed,
    } : null,
    latest_release_benchmark: latestRelease ? {
      id: latestRelease.id,
      date: reportDate(latestRelease),
      report_url: `${SITE_URL}${reportPath(latestRelease)}`,
      title: latestRelease.title,
      get: latestRelease.get,
      put: latestRelease.put,
    } : null,
    minio_baseline: minioBaseline ? {
      id: minioBaseline.id,
      date: reportDate(minioBaseline),
      report_url: `${SITE_URL}${reportPath(minioBaseline)}`,
      title: minioBaseline.title,
      get: minioBaseline.get,
      put: minioBaseline.put,
    } : null,
    tracks: {
      jepsen: jepsenSum,
      dst: dstSum,
      autotesting_functional: ftSum,
      autotesting_performance_gate: pfSum,
      fuzz: {
        targets_count: FUZZ_TARGETS.length,
        domains: [...new Set(FUZZ_TARGETS.map(f => f.domain))],
        repository: 'https://github.com/rustfs/rustfs/tree/main/fuzz',
      },
    },
    ecosystem: {
      website: MAIN_SITE_URL,
      website_agent_view: `${MAIN_SITE_URL}/agent/`,
      website_llms_txt: `${MAIN_SITE_URL}/llms.txt`,
      documentation: DOCS_URL,
      design_system_agents: DESIGN_AGENTS_URL,
    },
  };
  const summarySerialized = JSON.stringify(summaryJson, null, 2) + '\n';
  const summaryBytes = Buffer.byteLength(summarySerialized, 'utf8');
  const summarySizeLabel = fmtKib(summaryBytes);
  writeFileEnsureDir(path.join(srcDir, 'api', 'v1', 'summary.json'), summarySerialized);

  // 2. Per-pillar clean Markdown views
  const benchmarksMd = [
    '---',
    'title: "RustFS Warp Performance Benchmarks (Latest)"',
    `canonical: "${SITE_URL}/benchmarks/"`,
    `updated: "${(primaryBench && reportDate(primaryBench)) || latestOverallDate}"`,
    'license: "Apache-2.0"',
    '---',
    '',
    '# RustFS Warp Performance Benchmarks',
    '',
    'All figures below are parsed verbatim from published Warp benchmark reports in `rustfs/trust.rustfs.com`. Numbers are not normalized across hardware.',
    '',
    `Total published benchmark reports: **${reports.length}**. Full historical JSON: ${SITE_URL}/reports.json`,
    '',
    ...(comparison ? [`> ${comparison.note}`, ''] : []),
    '## Latest Nightly Benchmark',
    '',
    renderReportMarkdownBlock(latestNightly),
    '## Latest Release Benchmark',
    '',
    renderReportMarkdownBlock(latestRelease),
    '## MinIO Baseline Reference',
    '',
    renderReportMarkdownBlock(minioBaseline),
  ].join('\n');
  writeFileEnsureDir(path.join(srcDir, 'benchmarks', 'latest.md'), benchmarksMd);

  const jepsenMd = renderDailyCategoryMarkdown(
    'RustFS Jepsen Distributed Consistency & Expansion Verification',
    'jespen',
    latestJepsen,
    'https://github.com/rustfs/jepsen',
    jepsenSum,
  );
  writeFileEnsureDir(path.join(srcDir, 'jepsen', 'latest.md'), jepsenMd);

  const dstMd = renderDailyCategoryMarkdown(
    'RustFS Deterministic Simulation Testing (DST) & S3 Chaos',
    'dst',
    latestDst,
    'https://github.com/rustfs/dst',
    dstSum,
  );
  writeFileEnsureDir(path.join(srcDir, 'dst', 'latest.md'), dstMd);

  const autoLatestDate = [ftSum.date, pfSum.date]
    .filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort()
    .pop() || 'none';
  const autoMd = [
    '---',
    'title: "RustFS Auto-testing — Functional & Performance Gate Verification"',
    `canonical: "${SITE_URL}/#autotesting"`,
    'source_repo: "https://github.com/rustfs/auto-testing"',
    `latest_date: "${autoLatestDate}"`,
    'license: "Apache-2.0"',
    '---',
    '',
    '# RustFS Auto-testing — Functional & Performance Gate Verification',
    '',
    '## Functional Regression Lane (ft)',
    '',
    renderDailyCategoryBody(latestFt, 'https://github.com/rustfs/auto-testing', ftSum, 3),
    '## Performance Gate Lane (pf)',
    '',
    renderDailyCategoryBody(latestPf, 'https://github.com/rustfs/auto-testing', pfSum, 3),
  ].join('\n');
  writeFileEnsureDir(path.join(srcDir, 'autotesting', 'latest.md'), autoMd);

  const fuzzLines = [
    '---',
    'title: "RustFS Continuous Fuzzing Harness Inventory"',
    `canonical: "${SITE_URL}/#fuzz"`,
    'source_repo: "https://github.com/rustfs/rustfs/tree/main/fuzz"',
    `targets_count: ${FUZZ_TARGETS.length}`,
    'license: "Apache-2.0"',
    '---',
    '',
    '# RustFS Memory Safety & Input Fuzzing Harness',
    '',
    `RustFS maintains **${FUZZ_TARGETS.length} cargo-fuzz targets** covering S3 protocol parsing, SigV4/IAM authentication, erasure-coded storage framing, FileMeta deserialization, lifecycle/delete quorum logic, path containment security, and heal admission control.`,
    '',
    '## Run Locally',
    '',
    '```bash',
    'cargo install cargo-fuzz && rustup toolchain install nightly',
    'cd fuzz && cargo +nightly fuzz list',
    'cargo +nightly fuzz run fuzz_s3_sigv4_and_xml -- -max_total_time=300',
    '```',
    '',
    '## Fuzz Target Inventory',
    '',
    '| Target | Domain | Coverage |',
    '| --- | --- | --- |',
    ...FUZZ_TARGETS.map(f => `| \`${f.name}\` | ${f.domain} | ${f.desc} |`),
    '',
  ];
  writeFileEnsureDir(path.join(srcDir, 'fuzz', 'index.md'), fuzzLines.join('\n'));

  // 3. Compact executive summary: src/index.md
  const peakGet = primaryBench && primaryBench.get.length
    ? primaryBench.get.reduce((best, cur) => ((cur.throughput_mib || 0) > (best.throughput_mib || 0) ? cur : best), primaryBench.get[0])
    : null;
  const peakPut = primaryBench && primaryBench.put.length
    ? primaryBench.put.reduce((best, cur) => ((cur.throughput_mib || 0) > (best.throughput_mib || 0) ? cur : best), primaryBench.put[0])
    : null;

  const indexMd = [
    '---',
    'title: "RustFS Trust Center — Scale, Reliability & Performance Verification"',
    'description: "Open, reproducible verification data for RustFS across 256 nodes and 4,096 drives: Jepsen consistency & expansion gates, Warp S3 benchmarks, DST & S3 Chaos, Auto-testing, and 33 cargo-fuzz targets."',
    `canonical: "${SITE_URL}/"`,
    `agent_view: "${SITE_URL}/agent/"`,
    `llms_txt: "${SITE_URL}/llms.txt"`,
    `llms_full_txt: "${SITE_URL}/llms-full.txt"`,
    `api_summary: "${SITE_URL}/api/v1/summary.json"`,
    `updated: "${latestOverallDate}"`,
    'license: "Apache-2.0"',
    '---',
    '',
    '# RustFS Trust Center',
    '',
    '> Public, reproducible verification portal for RustFS (Apache 2.0 Rust-native S3-compatible distributed object storage). Scale-qualified up to 256 nodes × 16 drives (4,096 drives). Brand principle: "AI infrastructure, accounted for byte by byte."',
    '',
    '## Latest Verified Snapshot',
    '',
    `- **Latest Data Date**: ${latestOverallDate}`,
    `- **Warp S3 Benchmarks**: ${reports.length} published reports (latest: \`${primaryBench ? primaryBench.id : 'none'}\`${peakGet ? `, peak GET ${fmtNum(peakGet.throughput_mib, 1)} MiB/s at ${fmtSize(peakGet.size)}` : ''}${peakPut ? `, peak PUT ${fmtNum(peakPut.throughput_mib, 1)} MiB/s at ${fmtSize(peakPut.size)}` : ''})`,
    `- **Jepsen Consistency & Expansion Gate**: ${formatTrackExecutiveLine(jepsenSum)}`,
    `- **Deterministic Simulation Testing (DST)**: ${formatTrackExecutiveLine(dstSum)}`,
    `- **Auto-testing — Functional Lane (ft)**: ${formatTrackExecutiveLine(ftSum)}`,
    `- **Auto-testing — Performance Gate (pf)**: ${formatTrackExecutiveLine(pfSum)}`,
    `- **Continuous Fuzzing**: ${FUZZ_TARGETS.length} \`cargo-fuzz\` targets across protocol, auth, storage, metadata, lifecycle, security, and healing`,
    '',
    '## Reproducible Verification Harnesses',
    '',
    '- **Cluster Readiness Probe**: `curl -fsS http://localhost:9000/health/ready` (`200` ready, `503` not ready)',
    '- **Jepsen Suite**: https://github.com/rustfs/jepsen',
    '- **Deterministic Simulation (DST)**: https://github.com/rustfs/dst',
    '- **Kubernetes S3 Chaos**: https://github.com/rustfs/s3chaos',
    '- **Auto-testing Regression Suite**: https://github.com/rustfs/auto-testing',
    '- **Cargo Fuzz Targets**: https://github.com/rustfs/rustfs/tree/main/fuzz',
    '',
    '## Machine-Readable Endpoints',
    '',
    `- [Agent Mode Interactive Reader](${SITE_URL}/agent/)`,
    `- [LLMs Index (llms.txt)](${SITE_URL}/llms.txt)`,
    `- [Full Verification Corpus (llms-full.txt)](${SITE_URL}/llms-full.txt)`,
    `- [Compact JSON Summary API (${summarySizeLabel})](${SITE_URL}/api/v1/summary.json)`,
    `- [Warp benchmark archive (HTML)](${SITE_URL}/benchmarks/)`,
    `- [Latest Warp Benchmarks (Markdown)](${SITE_URL}/benchmarks/latest.md)`,
    `- [Latest Jepsen Verification (Markdown)](${SITE_URL}/jepsen/latest.md)`,
    `- [Latest DST & S3 Chaos (Markdown)](${SITE_URL}/dst/latest.md)`,
    `- [Latest Auto-testing Results (Markdown)](${SITE_URL}/autotesting/latest.md)`,
    `- [Fuzz Target Inventory (Markdown)](${SITE_URL}/fuzz/index.md)`,
    `- [Full Benchmark History JSON](${SITE_URL}/reports.json)`,
    `- [Full Daily Test History JSON](${SITE_URL}/test-results.json)`,
    `- [Printable Executive PDF](${SITE_URL}/downloads/rustfs-trust-report.pdf)`,
    '',
    '## Content Negotiation',
    '',
    'Request `/` with `Accept: text/markdown` for Markdown or `Accept: application/json` for structured JSON:',
    '',
    '```bash',
    `curl -H "Accept: text/markdown" ${SITE_URL}/`,
    `curl -H "Accept: application/json" ${SITE_URL}/`,
    '```',
    '',
    '## RustFS Ecosystem',
    '',
    `- [RustFS Main Website](${MAIN_SITE_URL}/) · [Agent View](${MAIN_SITE_URL}/agent/) · [llms.txt](${MAIN_SITE_URL}/llms.txt)`,
    `- [RustFS Documentation](${DOCS_URL})`,
    `- [RustFS Design System for Agents](${DESIGN_AGENTS_URL})`,
    '',
  ].join('\n');
  writeFileEnsureDir(path.join(srcDir, 'index.md'), indexMd);

  // 4. Canonical llmstxt.org root index: src/llms.txt
  const llmsTxt = [
    '# RustFS Trust Center',
    '',
    '> Open, reproducible verification portal for RustFS — an Apache 2.0, Rust-native, S3-compatible distributed object store validated up to 256 nodes and 4,096 drives. All benchmark, consistency, chaos, regression, and fuzzing results are published directly from CI reports without cherry-picking.',
    '',
    'Prefer the compact Markdown endpoints or `/api/v1/summary.json` for fast, low-token ingestion. Send `Accept: text/markdown` or `Accept: application/json` to `/` to negotiate formats directly.',
    '',
    '## Core Verification Reports (Markdown)',
    '',
    `- [Executive Verification Summary](${SITE_URL}/index.md): Compact overview of latest benchmark, Jepsen, DST, Auto-testing, and Fuzz metrics with scenario-level pass counts.`,
    ...(comparison ? [`- **Comparison limit**: ${comparison.note}`] : []),
    `- [Warp benchmark archive](${SITE_URL}/benchmarks/): Cite the report for the exact build and workload. Scale qualification is separate from these throughput measurements.`,
    `- [Latest Warp Benchmarks](${SITE_URL}/benchmarks/latest.md): GET, PUT, and MIXED throughput (MiB/s, obj/s) and latency (Avg, P50, P90, P99, TTFB) for RustFS Nightly, latest Release, and MinIO baseline.`,
    `- [Latest Jepsen Verification](${SITE_URL}/jepsen/latest.md): Distributed consistency, linearizability, and hot/cold pool expansion gate scenario results.`,
    `- [Latest DST & S3 Chaos](${SITE_URL}/dst/latest.md): Deterministic simulation testing invariants and fault-injection results.`,
    `- [Latest Auto-testing](${SITE_URL}/autotesting/latest.md): Nightly functional regression (ft) and performance gate (pf) suite and case outcomes.`,
    `- [Fuzz Harness Inventory](${SITE_URL}/fuzz/index.md): All ${FUZZ_TARGETS.length} cargo-fuzz targets across protocol, auth, storage, metadata, lifecycle, security, and healing.`,
    `- [Full Verification Corpus](${SITE_URL}/llms-full.txt): Single-file combined Markdown digest of all latest verification pillars.`,
    '',
    '## Structured JSON APIs & Downloads',
    '',
    `- [Compact Summary JSON API](${SITE_URL}/api/v1/summary.json): Stable JSON snapshot (${summarySizeLabel}) of all latest verification pillars.`,
    `- [Complete Benchmark History JSON](${SITE_URL}/reports.json): Every published Warp benchmark report (${reports.length} reports).`,
    `- [Complete Daily Test History JSON](${SITE_URL}/test-results.json): Every published nightly Jepsen, DST, Functional, and Perf Gate run (${testResults.length} daily reports).`,
    `- [Executive Trust PDF](${SITE_URL}/downloads/rustfs-trust-report.pdf): Downloadable printable verification summary.`,
    '',
    '## Agent Discovery & Skills',
    '',
    `- [Interactive Agent View](${SITE_URL}/agent/): 8-language Human/Agent switcher with live Markdown/JSON inspector and one-click prompt copy.`,
    `- [Agent Skills Index](${SITE_URL}/.well-known/agent-skills/index.json): Verified Agent Skills manifest (schemas.agentskills.io v0.2.0) with SHA-256 digest.`,
    `- [RFC 9727 API Catalog](${SITE_URL}/.well-known/api-catalog): Machine-readable linkset+json catalog of Trust Center endpoints.`,
    '',
    '## RustFS Ecosystem',
    '',
    `- [RustFS Main Website](${MAIN_SITE_URL}/): Product overview, architecture, downloads, integrations, and pricing.`,
    `- [RustFS Website llms.txt](${MAIN_SITE_URL}/llms.txt): AI index for rustfs.com.`,
    `- [RustFS Website Agent View](${MAIN_SITE_URL}/agent/): Human/Agent mode switcher for rustfs.com.`,
    `- [RustFS Documentation](${DOCS_URL}): Deployment, configuration, S3 API, MCP server, and administration guides.`,
    `- [RustFS Design System (Agents)](${DESIGN_AGENTS_URL}): Machine-readable DESIGN.md and visual tokens.`,
    '',
    '## Optional',
    '',
    `- [Raw Report Markdown Sources](${TRUST_REPO_URL}/tree/main/reports): Upstream Markdown files published by CI.`,
    '- [RustFS Core Repository](https://github.com/rustfs/rustfs): Source code and Apache 2.0 license.',
    '',
  ].join('\n');
  writeFileEnsureDir(path.join(srcDir, 'llms.txt'), llmsTxt);

  // 5. Complete single-file corpus: src/llms-full.txt
  const llmsFullTxt = [
    '# RustFS Trust Center — Complete Verification Corpus (llms-full.txt)',
    '',
    `Source: ${SITE_URL} | Latest Data Date: ${latestOverallDate} | License: Apache-2.0`,
    '',
    '---',
    '',
    indexMd.replace(/^---[\s\S]*?---\n\n/, ''),
    '---',
    '',
    benchmarksMd.replace(/^---[\s\S]*?---\n\n/, ''),
    '---',
    '',
    jepsenMd.replace(/^---[\s\S]*?---\n\n/, ''),
    '---',
    '',
    dstMd.replace(/^---[\s\S]*?---\n\n/, ''),
    '---',
    '',
    autoMd.replace(/^---[\s\S]*?---\n\n/gm, ''),
    '---',
    '',
    fuzzLines.join('\n').replace(/^---[\s\S]*?---\n\n/, ''),
  ].join('\n');
  writeFileEnsureDir(path.join(srcDir, 'llms-full.txt'), llmsFullTxt);

  // 6. Agent Skill (SKILL.md) + .well-known/agent-skills/index.json (with sha256)
  const skillMd = [
    '---',
    'name: rustfs-trust-verify',
    'description: Retrieve, verify, and accurately cite RustFS benchmarks, Jepsen consistency and expansion gate results, Deterministic Simulation Testing (DST), Auto-testing, and cargo-fuzz coverage from trust.rustfs.com.',
    '---',
    '',
    '# RustFS Trust Center Verification Skill',
    '',
    'Use this skill whenever asked about RustFS performance benchmarks, MinIO comparisons, Jepsen linearizability/expansion gates, chaos testing, scale qualification, or fuzzing coverage.',
    '',
    '## Authoritative Machine-Readable Endpoints',
    '',
    `1. **Fast Summary (Markdown)**: \`GET ${SITE_URL}/index.md\` (or \`GET ${SITE_URL}/\` with \`Accept: text/markdown\`).`,
    `2. **Compact Structured JSON (${summarySizeLabel})**: \`GET ${SITE_URL}/api/v1/summary.json\` (or \`GET ${SITE_URL}/\` with \`Accept: application/json\`).`,
    '3. **Per-Pillar Markdown**:',
    `   - Benchmarks: \`${SITE_URL}/benchmarks/latest.md\``,
    `   - Jepsen: \`${SITE_URL}/jepsen/latest.md\``,
    `   - DST & S3 Chaos: \`${SITE_URL}/dst/latest.md\``,
    `   - Auto-testing: \`${SITE_URL}/autotesting/latest.md\``,
    `   - Fuzz Inventory: \`${SITE_URL}/fuzz/index.md\``,
    `4. **Historical Full Datasets**: \`${SITE_URL}/reports.json\` and \`${SITE_URL}/test-results.json\`.`,
    '',
    '## Citation & Accuracy Rules',
    '',
    '- Always cite the exact report date, report ID, object size with a space before the binary unit (e.g., `1 MiB`, `8 MiB`, `16 MiB`), operation (`GET`, `PUT`, `MIXED`), and unit (`MiB/s`, `obj/s`, `ms`).',
    '- When reporting suite outcomes (such as Jepsen `expansion-gate` or Auto-testing `validation`), report BOTH the suite verdict AND the scenario/case pass ratio (e.g., `30/46 scenario cases PASS`) and explain which gate is being exercised (e.g., hot pool expansion fault injection vs baseline cold topology).',
    '- Never extrapolate or fabricate benchmark numbers or claim hardware-normalized comparisons across different test environments.',
    '- Distinguish clearly between 256-node × 16-drive (4,096 drives) scale qualification and nightly 4×4 NVMe CI benchmark runners.',
    '- Link directly to `https://trust.rustfs.com/` or the specific `.md` / `.json` endpoint as evidence.',
    '',
  ].join('\n');
  writeFileEnsureDir(
    path.join(srcDir, '.well-known', 'agent-skills', 'rustfs-trust-verify', 'SKILL.md'),
    skillMd,
  );

  const agentSkillsIndex = {
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [
      {
        name: 'rustfs-trust-verify',
        type: 'skill-md',
        description: 'Retrieve, verify, and accurately cite RustFS benchmarks, Jepsen consistency, DST chaos, Auto-testing, and cargo-fuzz results from trust.rustfs.com.',
        url: `${SITE_URL}/.well-known/agent-skills/rustfs-trust-verify/SKILL.md`,
        digest: sha256Digest(skillMd),
      },
    ],
  };
  writeFileEnsureDir(
    path.join(srcDir, '.well-known', 'agent-skills', 'index.json'),
    JSON.stringify(agentSkillsIndex, null, 2) + '\n',
  );

  // 7. RFC 9727 API Catalog: src/.well-known/api-catalog
  const apiCatalog = {
    linkset: [
      {
        anchor: `${SITE_URL}/api/v1/summary.json`,
        'service-doc': [
          { href: `${SITE_URL}/llms.txt`, type: 'text/markdown' },
          { href: `${SITE_URL}/agent/`, type: 'text/html' },
        ],
        describedby: [
          { href: `${SITE_URL}/index.md`, type: 'text/markdown' },
        ],
      },
      {
        anchor: `${SITE_URL}/reports.json`,
        'service-doc': [
          { href: `${SITE_URL}/benchmarks/latest.md`, type: 'text/markdown' },
        ],
      },
      {
        anchor: `${SITE_URL}/test-results.json`,
        'service-doc': [
          { href: `${SITE_URL}/jepsen/latest.md`, type: 'text/markdown' },
          { href: `${SITE_URL}/dst/latest.md`, type: 'text/markdown' },
          { href: `${SITE_URL}/autotesting/latest.md`, type: 'text/markdown' },
        ],
      },
    ],
  };
  writeFileEnsureDir(
    path.join(srcDir, '.well-known', 'api-catalog'),
    JSON.stringify(apiCatalog, null, 2) + '\n',
  );

  // 8. robots.txt (AI-friendly + Content-Signal)
  const robotsTxt = [
    '# RustFS Trust Center — Public Verification & Benchmark Data (Apache 2.0)',
    '# AI agents and search crawlers are explicitly welcome.',
    `# LLMs Index: ${SITE_URL}/llms.txt`,
    `# Agent View: ${SITE_URL}/agent/`,
    '',
    'User-Agent: *',
    'Content-Signal: search=yes, ai-input=yes, ai-train=yes',
    'Allow: /',
    '',
    'User-Agent: GPTBot',
    'Allow: /',
    '',
    'User-Agent: OAI-SearchBot',
    'Allow: /',
    '',
    'User-Agent: ChatGPT-User',
    'Allow: /',
    '',
    'User-Agent: ClaudeBot',
    'Allow: /',
    '',
    'User-Agent: Claude-SearchBot',
    'Allow: /',
    '',
    'User-Agent: Claude-User',
    'Allow: /',
    '',
    'User-Agent: PerplexityBot',
    'Allow: /',
    '',
    'User-Agent: Perplexity-User',
    'Allow: /',
    '',
    'User-Agent: Google-Extended',
    'Allow: /',
    '',
    'User-Agent: GoogleOther',
    'Allow: /',
    '',
    'User-Agent: Applebot-Extended',
    'Allow: /',
    '',
    'User-Agent: Amazonbot',
    'Allow: /',
    '',
    'User-Agent: DuckAssistBot',
    'Allow: /',
    '',
    'User-Agent: Meta-ExternalAgent',
    'Allow: /',
    '',
    'User-Agent: Bytespider',
    'Allow: /',
    '',
    'User-Agent: CCBot',
    'Allow: /',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n');
  writeFileEnsureDir(path.join(srcDir, 'robots.txt'), robotsTxt);

  // 9. sitemap.xml
  // Only canonical HTML pages. A report date is not a content revision time.
  const sitemapPaths = ['/', '/agent/', '/benchmarks/', ...reports.map(reportPath)];
  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemapPaths.map(p => `  <url><loc>${SITE_URL}${p}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');
  writeFileEnsureDir(path.join(srcDir, 'sitemap.xml'), sitemapXml);

  return {
    latestOverallDate,
    summaryBytes,
    summarySizeLabel,
    llmsFullBytes: Buffer.byteLength(llmsFullTxt),
    skillDigest: agentSkillsIndex.skills[0].digest,
  };
}

module.exports = { generateAiArtifacts, sanitizeText, fmtSize, fmtKib, FUZZ_TARGETS };
