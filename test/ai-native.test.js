const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { generateAiArtifacts, sanitizeText, fmtSize } = require('../scripts/generate-ai-artifacts');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');

test('sanitizeText preserves distinct node indices and fmtSize enforces space before binary units', () => {
  const rawEnv = [
    ['rustfs', 'node1'].join('-') + ':9000',
    ['rustfs', 'node2'].join('-') + ':9000',
    ['rustfs', 'node1'].join('-') + ':9000',
  ].join(',');
  assert.equal(sanitizeText(rawEnv), 'node-1:9000,node-2:9000,node-1:9000');
  assert.equal(fmtSize('8MiB'), '8 MiB');
  assert.equal(fmtSize('16kib'), '16 KiB');
  assert.equal(fmtSize('1 GiB'), '1 GiB');
});

test('generateAiArtifacts emits clean, accurate, SHA-256 verified files with no fake agent-card.json', () => {
  const reports = JSON.parse(fs.readFileSync(path.join(SRC, 'reports.json'), 'utf8'));
  const testResults = JSON.parse(fs.readFileSync(path.join(SRC, 'test-results.json'), 'utf8'));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rustfs-trust-ai-'));
  try {
    const info = generateAiArtifacts(reports, testResults, tmpDir);
    assert.match(info.latestOverallDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(info.summarySizeLabel, /^\d+\.\d KiB$/);

    const requiredFiles = [
      'llms.txt',
      'llms-full.txt',
      'index.md',
      'benchmarks/latest.md',
      'jepsen/latest.md',
      'dst/latest.md',
      'autotesting/latest.md',
      'fuzz/index.md',
      'api/v1/summary.json',
      '.well-known/agent-skills/index.json',
      '.well-known/agent-skills/rustfs-trust-verify/SKILL.md',
      '.well-known/api-catalog',
      'robots.txt',
      'sitemap.xml',
    ];

    for (const rel of requiredFiles) {
      const full = path.join(tmpDir, rel);
      assert.ok(fs.existsSync(full), `missing generated AI artifact: ${rel}`);
      assert.ok(fs.statSync(full).size > 0, `empty generated AI artifact: ${rel}`);
    }

    // Must NOT generate fake static A2A agent-card.json
    assert.equal(fs.existsSync(path.join(tmpDir, '.well-known/agent-card.json')), false);

    // Executive summary includes scenario case counts and proper binary unit spacing
    const indexMd = fs.readFileSync(path.join(tmpDir, 'index.md'), 'utf8');
    assert.match(indexMd, /scenario cases PASS/);
    assert.doesNotMatch(indexMd, /\b\d+(?:KiB|MiB|GiB)\b/, 'binary units in index.md must have a space');
    assert.ok(indexMd.includes(info.summarySizeLabel), 'index.md must report exact dynamic KiB size');

    // Verify SHA-256 digest in .well-known/agent-skills/index.json matches SKILL.md
    const skillsIndex = JSON.parse(fs.readFileSync(path.join(tmpDir, '.well-known/agent-skills/index.json'), 'utf8'));
    assert.equal(skillsIndex.$schema, 'https://schemas.agentskills.io/discovery/0.2.0/schema.json');
    const skillMd = fs.readFileSync(path.join(tmpDir, '.well-known/agent-skills/rustfs-trust-verify/SKILL.md'), 'utf8');
    const expectedDigest = 'sha256:' + crypto.createHash('sha256').update(skillMd, 'utf8').digest('hex');
    assert.equal(skillsIndex.skills[0].digest, expectedDigest);

    // Verify RFC 9727 api-catalog JSON structure
    const catalog = JSON.parse(fs.readFileSync(path.join(tmpDir, '.well-known/api-catalog'), 'utf8'));
    assert.ok(Array.isArray(catalog.linkset) && catalog.linkset.length >= 3);

    // Verify robots.txt welcomes AI crawlers and declares Content-Signal
    const robots = fs.readFileSync(path.join(tmpDir, 'robots.txt'), 'utf8');
    assert.match(robots, /Content-Signal:\s*search=yes, ai-input=yes, ai-train=yes/);
    assert.match(robots, /User-Agent:\s*GPTBot/);
    assert.match(robots, /User-Agent:\s*ClaudeBot/);
    assert.match(robots, /User-Agent:\s*PerplexityBot/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Cloudflare Worker negotiates Markdown, JSON, CORS, virtual-path 302s, and RFC 9727 api-catalog', async () => {
  const mod = await import(pathToFileURL(path.join(ROOT, 'worker/index.mjs')).href);
  const worker = mod.default;

  const assets = new Map([
    ['/', { body: '<html><body>Trust</body></html>', type: 'text/html; charset=utf-8' }],
    ['/index.md', { body: '# RustFS Trust Center\n', type: 'text/plain' }],
    ['/benchmarks/latest.md', { body: '# Benchmarks\n', type: 'text/plain' }],
    ['/api/v1/summary.json', { body: '{"site":"https://trust.rustfs.com"}', type: 'application/json' }],
    ['/llms.txt', { body: '# RustFS Trust Center\n', type: 'text/plain' }],
    ['/.well-known/api-catalog', { body: '{"linkset":[]}', type: 'application/octet-stream' }],
  ]);

  const env = {
    ASSETS: {
      async fetch(req) {
        const u = new URL(req.url);
        const item = assets.get(u.pathname);
        if (!item) return new Response('Not Found', { status: 404 });
        return new Response(req.method === 'HEAD' ? null : item.body, {
          status: 200,
          headers: { 'Content-Type': item.type },
        });
      },
    },
  };

  // 0. CORS OPTIONS preflight
  const preflight = await worker.fetch(new Request('https://trust.rustfs.com/llms.txt', { method: 'OPTIONS' }), env);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), '*');

  // 1. Accept: text/markdown (and text/x-markdown) on / -> serves /index.md + CORS
  const mdRoot = await worker.fetch(
    new Request('https://trust.rustfs.com/', { headers: { Accept: 'text/x-markdown' } }),
    env,
  );
  assert.equal(mdRoot.status, 200);
  assert.equal(mdRoot.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
  assert.equal(mdRoot.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal(mdRoot.headers.get('Vary'), 'Accept');
  assert.equal(mdRoot.headers.get('Content-Signal'), 'ai-train=yes, search=yes, ai-input=yes');
  assert.equal(mdRoot.headers.get('Content-Location'), '/index.md');
  assert.equal(await mdRoot.text(), '# RustFS Trust Center\n');

  // 2. Accept: application/json on / -> serves /api/v1/summary.json + CORS
  const jsonRoot = await worker.fetch(
    new Request('https://trust.rustfs.com/', { headers: { Accept: 'application/json' } }),
    env,
  );
  assert.equal(jsonRoot.status, 200);
  assert.equal(jsonRoot.headers.get('Content-Type'), 'application/json; charset=utf-8');
  assert.equal(jsonRoot.headers.get('Content-Location'), '/api/v1/summary.json');
  assert.equal(jsonRoot.headers.get('Access-Control-Allow-Origin'), '*');

  // 3. Virtual path /s3chaos/ returns Markdown for AI agents and 302 -> /#s3chaos for browsers
  const chaosMd = await worker.fetch(
    new Request('https://trust.rustfs.com/benchmarks/', { headers: { Accept: 'text/markdown' } }),
    env,
  );
  assert.equal(chaosMd.status, 200);
  assert.equal(await chaosMd.text(), '# Benchmarks\n');

  const chaosHtml = await worker.fetch(
    new Request('https://trust.rustfs.com/s3chaos/', { headers: { Accept: 'text/html' } }),
    env,
  );
  assert.equal(chaosHtml.status, 302);
  assert.equal(chaosHtml.headers.get('Location'), 'https://trust.rustfs.com/#s3chaos');

  // 4. /.well-known/api-catalog -> RFC 9727 linkset+json MIME type + CORS
  const catResp = await worker.fetch(new Request('https://trust.rustfs.com/.well-known/api-catalog'), env);
  assert.equal(catResp.status, 200);
  assert.equal(
    catResp.headers.get('Content-Type'),
    'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
  );
  assert.equal(catResp.headers.get('Access-Control-Allow-Origin'), '*');
});
