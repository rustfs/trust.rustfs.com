const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { generateAiArtifacts } = require('../scripts/generate-ai-artifacts');
const { reportDate, reportPath } = require('../scripts/benchmark-pages');
const reports = require('../src/reports.json');
const daily = require('../src/test-results.json');

test('Worker serves the public Trust links and the HTML benchmark archive from generated assets', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trust-benchmarks-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const analytics = path.join(__dirname, '../src/analytics.js');
  const consentEnabled = fs.existsSync(analytics);
  if (consentEnabled) fs.copyFileSync(analytics, path.join(dir, 'analytics.js'));
  generateAiArtifacts(reports, daily, dir);
  fs.cpSync(path.join(__dirname, '../src/agent'), path.join(dir, 'agent'), { recursive: true });
  const entry = await import('../worker/index.mjs');
  // workerd treats every entry export as a handler or an RPC entry point.
  assert.deepEqual(Object.keys(entry), ['default']);
  const worker = entry.default;
  const origin = 'https://trust.rustfs.com';
  const types = { '.html': 'text/html', '.json': 'application/json', '.xml': 'application/xml' };
  const env = {
    ASSETS: {
      async fetch(request) {
        const route = new URL(request.url).pathname;
        const file = path.join(dir, route, route.endsWith('/') ? 'index.html' : '');
        if (!fs.existsSync(file)) return new Response(null, { status: 404 });
        return new Response(fs.readFileSync(file), {
          headers: { 'Content-Type': types[path.extname(file)] || 'text/plain' },
        });
      },
    },
  };
  async function read(route, type) {
    const response = await worker.fetch(new Request(origin + route), env);
    assert.equal(response.status, 200, route);
    assert.equal(response.headers.get('Content-Type').split(';')[0], type, route);
    return response.text();
  }

  const archive = await read('/benchmarks/', 'text/html');
  const sitemap = await read('/sitemap.xml', 'application/xml');
  const summary = JSON.parse(await read('/api/v1/summary.json', 'application/json'));
  assert.match(await read('/agent/', 'text/html'), /<h1\b/);
  assert.match(await read('/llms.txt', 'text/markdown'), /\/benchmarks\/\)/);
  assert.equal(summary.counts.benchmark_reports, reports.length);
  assert.equal(summary.endpoints.benchmarks_html, origin + '/benchmarks/');
  assert.doesNotMatch(sitemap, /\.json|\.md|\.txt/);
  for (const report of reports) {
    const route = reportPath(report);
    assert.ok(archive.includes(`href="${route}"`));
    assert.ok(sitemap.includes(`<loc>${origin}${route}</loc>`));
    const html = await read(route, 'text/html');
    assert.ok(html.includes(`rel="canonical" href="${origin}${route}"`));
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
    assert.equal(schema.distribution.contentUrl, origin + route + 'data.json');
    const data = JSON.parse(await read(route + 'data.json', 'application/json'));
    assert.equal(data.id, report.id);
    assert.equal(html.includes('id="cookie-settings"'), consentEnabled);
    assert.equal(html.includes('src="/analytics.js"'), consentEnabled);
    assert.ok(html.includes(data.source_url));
    const source = data.source_url.split('/blob/main/reports/')[1];
    assert.ok(fs.existsSync(path.join(__dirname, '../reports', source)), source);
    if (summary.benchmark_comparison_limit?.reports.includes(report.id)) {
      assert.equal(data.limitation, summary.benchmark_comparison_limit.note);
      assert.ok(html.includes(data.limitation));
      assert.ok((await read('/benchmarks/latest.md', 'text/markdown')).includes(data.limitation));
    }
    for (const op of ['get', 'put', 'mixed']) {
      assert.deepEqual(data[op], report[op]);
      if (data[op].length) assert.ok(html.includes(`id="${op}"`));
    }
  }
});

test('Release heading dates may fill an absent date. Version numbers never substitute for dates.', () => {
  assert.equal(reportDate({ kind: 'snapshot', date: 'Release', title: '(Release, 2026-11-26)' }), '2026-11-26');
  assert.equal(reportDate({ kind: 'minio', title: 'RELEASE.2025-09-07' }), null);
  assert.equal(reportDate({ kind: 'nightly', date: '2026-12-07', title: '(nightly, 2026-12-06)' }), '2026-12-07');
});
