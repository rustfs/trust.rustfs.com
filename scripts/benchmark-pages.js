'use strict';

const fs = require('node:fs');
const path = require('node:path');

const escape = value => String(value ?? '—').replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function reportDate(report) {
  // Older release reports use their filename as "date". Use the date in
  // the release heading, never the date embedded in a MinIO version string.
  if (/^\d{4}-\d{2}-\d{2}$/.test(report.date)) return report.date;
  return report.kind === 'snapshot' ? report.title.match(/,\s*(\d{4}-\d{2}-\d{2})\)/)?.[1] ?? null : null;
}

function reportPath(report) {
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(report.id)) throw new Error('Invalid benchmark report ID');
  return `/benchmarks/${report.id}/`;
}

// Recompute this note from the published tables. It must not survive a
// replacement of the original measurements with independent reports.
function comparisonNote(reports) {
  const [a, b] = ['Release-1-0-5', 'Release-1-0-7'].map(id => reports.find(r => r.id === id));
  if (!a || !b) return null;
  let count = 0;
  let matching = 0;
  for (const op of ['get', 'put', 'mixed']) {
    for (const row of a[op]) {
      const peer = b[op].find(x => x.size === row.size);
      if (!peer) continue;
      count++;
      if (JSON.stringify(row) === JSON.stringify(peer)) matching++;
    }
  }
  if (!count || matching < count / 2) return null;
  return {
    reports: [a.id, b.id],
    note: `The published tables for RustFS 1.0.5-preview.1 and 1.0.7 have identical metrics in ${matching} of ${count} matched rows. These tables alone cannot establish a performance change between releases.`,
  };
}

function page({ title, heading, label, description, url, content, dataset, category, hasConsent }) {
  const data = dataset ? `<script type="application/ld+json">${JSON.stringify(dataset).replaceAll('<', '\\u003c')}</script>` : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)} | RustFS Trust Center</title>
  <meta name="description" content="${escape(description)}">
  <link rel="canonical" href="${url}">
  <link rel="icon" href="/assets/logo/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/fonts/fonts.css">
  <link rel="stylesheet" href="/style.css">
  ${data}
  <script>
    let mode = 'system';
    try { mode = localStorage.getItem('rfs-theme') || mode; } catch {}
    document.documentElement.classList.toggle('dark', mode === 'dark' ||
      (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches));
  </script>
</head>
<body data-benchmark="${category}">
  <a class="skip" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="container header-row">
      <a class="brand-home" href="/" aria-label="RustFS Trust Center">
        <img class="logo logo-light" src="/assets/logo/rustfs-wordmark.svg" alt="" width="118" height="20">
        <img class="logo logo-dark" src="/assets/logo/rustfs-wordmark-white.svg" alt="" width="118" height="20">
      </a>
      <a class="btn btn-outline btn-sm" href="${dataset ? '/benchmarks/' : '/#performance'}">${dataset ? 'All benchmarks' : 'Interactive charts'}</a>
    </div>
  </header>
  <main class="container benchmark-page" id="main">
    <div class="block-head">
      <p class="eyebrow"><span class="path">RustFS Trust Center</span> · ${escape(label)}</p>
      <h1 class="hero-headline">${escape(heading)}</h1>
      <p class="lede">${escape(description)}</p>
    </div>
    ${content}
  </main>
  ${hasConsent ? `<footer class="container footer-base">
    <button type="button" class="cookie-settings" id="cookie-settings" aria-controls="cookie-banner" hidden>Cookie settings</button>
  </footer>
  <script src="/i18n/en.js"></script>
  <script src="/i18n/index.js"></script>
  <script src="/analytics.js"></script>` : ''}
</body>
</html>
`;
}

function table(operation, rows, fmtSize) {
  if (!rows?.length) return '';
  const values = [
    ['Throughput', 'MiB/s', 'throughput_mib'], ['Objects', 'obj/s', 'obj_per_sec'],
    ...(operation === 'mixed'
      ? [['GET avg', 'ms', 'get_avg_ms'], ['PUT avg', 'ms', 'put_avg_ms']]
      : [['Avg', 'ms', 'avg_ms'], ['P50', 'ms', 'p50_ms'], ['P90', 'ms', 'p90_ms'],
        ['P99', 'ms', 'p99_ms'], ['TTFB avg', 'ms', 'ttfb_avg_ms']]),
  ];
  const name = operation.toUpperCase();
  const head = values.map(([key, unit]) => `<th scope="col" class="num">${key} <span class="u">(${unit})</span></th>`).join('');
  const body = rows.map(row => `<tr><td class="size">${escape(fmtSize(row.size))}</td>${
    values.map(([, , k]) => `<td class="num">${escape(row[k])}</td>`).join('')
  }</tr>`).join('\n');
  return `<section class="block" id="${operation}">
    <div class="block-head"><h2 class="block-title">${name} by object size</h2></div>
    <div class="table-wrap" tabindex="0" role="region" aria-label="${name} results">
      <table aria-label="${name} throughput and latency">
        <thead><tr><th scope="col">Object size</th>${head}</tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>
  </section>`;
}

function generateBenchmarkPages(reports, srcDir, { site, sanitizeText, fmtSize, comparison }) {
  // Build independently on branches without the optional consent module.
  const hasConsent = fs.existsSync(path.join(srcDir, 'analytics.js'));
  const archive = '/benchmarks/';
  const output = (pathname, file, body) => {
    const dir = path.join(srcDir, pathname);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, file), body);
  };
  const links = [];
  const byDate = [...reports].sort((a, b) => (reportDate(b) || '').localeCompare(reportDate(a) || ''));
  for (const report of byDate) {
    const pathname = reportPath(report);
    const url = site + pathname;
    const date = reportDate(report);
    const { id, kind, config, get, put, mixed } = report;
    const heading = kind === 'minio' ? 'MinIO baseline' : kind === 'snapshot' ? 'RustFS release benchmark' : 'RustFS nightly benchmark';
    const title = `${heading} · ${id}`;
    const description = `Warp throughput and latency by object size for ${id}. These results apply to the setup below. Scale qualification is a separate test.`;
    const hardware = sanitizeText(report.environment);
    const sourceName = id + '.md';
    const sourcePath = fs.existsSync(path.join(__dirname, '..', 'reports', sourceName))
      ? sourceName : 'pf/' + sourceName;
    const sourceUrl = 'https://github.com/rustfs/trust.rustfs.com/blob/main/reports/' + sourcePath;
    const tool = sanitizeText(report.tool);
    const method = sanitizeText(report.method)?.replace(/(\d)(KiB|MiB|GiB|s)\b/g, '$1 $2');
    const build = sanitizeText(report.software || report.version?.match(/^rustfs .+$/im)?.[0] || report.title);
    const limitation = comparison?.reports.includes(id) ? comparison.note : undefined;
    const data = { id, kind, date, build, hardware, tool, config, method, limitation, source_url: sourceUrl, get, put, mixed };
    output(pathname, 'data.json', JSON.stringify(data, null, 2) + '\n');
    const details = [
      ['Report date', date], ['Report ID', id], ['Concurrency', config?.concurrency],
      ['Duration per round', config?.duration?.replace(/^(\d+)([hms])$/, (s, n, u) => `${n} ${u === 'm' ? 'min' : u}`)],
      ['Software', build, 'wide'], ['Benchmark tool', tool, 'wide'],
      ['Test environment', hardware, 'full'], ['Method', method, 'full'],
    ];
    const setup = details.map(([k, v, cls]) => `<div class="${cls || ''}"><dt>${k}</dt><dd>${escape(v)}</dd></div>`).join('\n');
    const source = report.run_url?.startsWith('https://github.com/')
      ? ` · <a href="${escape(report.run_url)}">GitHub run or release</a>` : '';
    const content = `<div class="benchmark-links">
      <a href="data.json">Report data (JSON)</a> · <a href="/#report?id=${id}">Interactive charts</a>${source}
    </div>
    ${limitation ? `<aside class="alert benchmark-note">${escape(limitation)}</aside>` : ''}
    <dl class="spec">${setup}</dl>
    ${['get', 'put', 'mixed'].map(op => table(op, report[op], fmtSize)).join('\n')}
    <p class="source">${escape(tool)} · ${escape(date)} · <a href="${sourceUrl}">${sourcePath}</a> · <a href="/reports.json">All reports (JSON)</a></p>`;
    const dataset = {
      '@context': 'https://schema.org', '@type': 'Dataset', name: title, description, url,
      identifier: id, isBasedOn: sourceUrl, measurementTechnique: tool || undefined,
      distribution: { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: url + 'data.json' },
    };
    const category = kind === 'minio' ? 'baseline' : kind === 'snapshot' ? 'release' : 'nightly';
    output(pathname, 'index.html', page({ title, heading, label: id, description, url, content, dataset, category, hasConsent }));
    links.push(`<tr><td><a href="${pathname}">${id}</a></td><td class="mono-id">${escape(date)}</td><td class="wrap-cell">${escape(build)}</td></tr>`);
  }
  const content = links.length ? `<div class="table-wrap" role="region" aria-label="Benchmark archive" tabindex="0">
    <table aria-label="Published Warp benchmark reports">
      <thead><tr><th scope="col">Report</th><th scope="col">Report date</th><th scope="col">Software</th></tr></thead>
      <tbody>${links.join('\n')}</tbody>
    </table>
  </div>` : '<div class="empty"><p>No benchmark reports have been published yet.</p><a href="/">Open Trust Center</a></div>';
  output(archive, 'index.html', page({
    title: 'RustFS Warp benchmarks by release and date', heading: 'Object storage benchmarks', label: 'Warp reports',
    description: 'Choose a RustFS nightly build, a release or the MinIO baseline to inspect throughput and latency. Check the test environment and workload before comparing runs.',
    url: site + archive, content, category: 'archive', hasConsent,
  }));
}

module.exports = { generateBenchmarkPages, reportDate, reportPath, comparisonNote };
