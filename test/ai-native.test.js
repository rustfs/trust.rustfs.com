const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { generateAiArtifacts, sanitizeText, fmtSize } = require('../scripts/generate-ai-artifacts');
const agentHelpers = require('../src/agent/agent.js');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const LANGS = ['en', 'fr', 'zh', 'de', 'ja', 'ko', 'es', 'ar'];

test('all 8 language packs place agentView and llmsTxt under footer.trustLinks, never hero', () => {
  for (const code of LANGS) {
    const pack = require(path.join(SRC, 'i18n', `${code}.js`));
    assert.equal(pack.hero.agentView, undefined, `${code}: hero.agentView must not exist`);
    assert.equal(pack.hero.llmsTxt, undefined, `${code}: hero.llmsTxt must not exist`);
    assert.equal(typeof pack.footer.trustLinks.agentView, 'string', `${code}: missing footer.trustLinks.agentView`);
    assert.ok(pack.footer.trustLinks.agentView.trim().length > 0);
    assert.equal(typeof pack.footer.trustLinks.llmsTxt, 'string', `${code}: missing footer.trustLinks.llmsTxt`);
    assert.ok(pack.footer.trustLinks.llmsTxt.trim().length > 0);
  }
});

test('agent.js sanitizes ?from=, preserves ?lang= before #hash, allowlists ?doc=, and quotes curl', () => {
  const origin = 'https://trust.rustfs.com';

  // 1. Open redirect & encoded bypasses must collapse safely to '/'
  for (const bad of [
    '//evil.com',
    '/\\evil.com',
    '/%09/evil.com',
    'https://evil.com/',
    '/foo\nbar',
    '/arbitrary/path',
    'javascript:alert(1)',
  ]) {
    assert.equal(agentHelpers.sanitizeFrom(bad, origin), '/', `expected '/' for ${bad}`);
  }

  // 2. buildHumanHref places ?lang= before #hash and updates existing lang=
  assert.equal(agentHelpers.buildHumanHref('/#jepsen', 'zh', origin), '../?lang=zh#jepsen');
  assert.equal(agentHelpers.buildHumanHref('/?a=1#performance', 'zh', origin), '../?a=1&lang=zh#performance');
  assert.equal(agentHelpers.buildHumanHref('/?a=1&lang=en#performance', 'fr', origin), '../?a=1&lang=fr#performance');
  assert.equal(agentHelpers.buildHumanHref('/', 'ar', origin), '../?lang=ar');
  assert.equal(agentHelpers.buildHumanHref('/\\evil.com', 'en', origin), '../?lang=en');

  // 3. ?doc= allowlist matches #agent-doc-tabs data-doc attributes in src/agent/index.html
  const agentHtml = fs.readFileSync(path.join(SRC, 'agent/index.html'), 'utf8');
  const htmlDocs = [...agentHtml.matchAll(/data-doc="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(htmlDocs, agentHelpers.DEFAULT_ALLOWED_DOCS);

  for (const badDoc of [
    '/index.md? ;rm -rf /',
    '/index.md\ncurl https://evil.com',
    '//evil.com/index.md',
    '/app.js',
    '/../secrets',
  ]) {
    assert.equal(
      agentHelpers.resolveAllowedDoc(badDoc, htmlDocs, '/jepsen/latest.md'),
      '/jepsen/latest.md',
      `expected fallback for ${badDoc}`,
    );
  }
  assert.equal(agentHelpers.resolveAllowedDoc('/benchmarks/latest.md', htmlDocs, '/index.md'), '/benchmarks/latest.md');

  // 4. curlForDoc quotes validated URLs
  assert.equal(
    agentHelpers.curlForDoc(origin, '/index.md', htmlDocs),
    "curl -H \"Accept: text/markdown\" 'https://trust.rustfs.com/'",
  );
  assert.equal(
    agentHelpers.curlForDoc(origin, '/api/v1/summary.json', htmlDocs),
    "curl -H \"Accept: application/json\" 'https://trust.rustfs.com/'",
  );
  assert.equal(
    agentHelpers.curlForDoc(origin, '/index.md? ;evil', htmlDocs),
    "curl -H \"Accept: text/markdown\" 'https://trust.rustfs.com/'",
  );
});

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

test('generateAiArtifacts emits clean, single-frontmatter Markdown, accurate KiB, and SHA-256 verified skills', () => {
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

    assert.equal(fs.existsSync(path.join(tmpDir, '.well-known/agent-card.json')), false);

    // autotesting/latest.md must have exactly ONE top YAML frontmatter block and one H1
    const autoMd = fs.readFileSync(path.join(tmpDir, 'autotesting/latest.md'), 'utf8');
    assert.ok(autoMd.startsWith('---\n'), 'autotesting/latest.md must start with YAML frontmatter');
    const afterTopFrontmatter = autoMd.replace(/^---\n[\s\S]*?\n---\n/, '');
    assert.doesNotMatch(afterTopFrontmatter, /^title:\s*"/m, 'autotesting/latest.md must not leak mid-document YAML frontmatter');
    assert.doesNotMatch(afterTopFrontmatter, /^canonical:\s*"/m, 'autotesting/latest.md must not leak mid-document YAML frontmatter');
    assert.equal((afterTopFrontmatter.match(/^# /gm) || []).length, 1, 'autotesting/latest.md must have a single H1');
    assert.match(afterTopFrontmatter, /^## Functional Regression Lane \(ft\)/m);
    assert.match(afterTopFrontmatter, /^## Performance Gate Lane \(pf\)/m);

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

test('Cloudflare Worker respects Accept q-values, Object.hasOwn, HEAD token parity, 404 Link suppression, and safe URLs', async () => {
  const mod = await import(pathToFileURL(path.join(ROOT, 'worker/index.mjs')).href);
  const worker = mod.default;

  const indexMdBody = '# RustFS Trust Center\n\nSome verification content for token parity.\n';
  const assets = new Map([
    ['/', { body: '<html><body>Trust</body></html>', type: 'text/html; charset=utf-8', status: 200 }],
    ['/index.md', { body: indexMdBody, type: 'text/plain', status: 200 }],
    ['/benchmarks/latest.md', { body: '# Benchmarks\n', type: 'text/plain', status: 200 }],
    ['/api/v1/summary.json', { body: '{"site":"https://trust.rustfs.com"}', type: 'application/json', status: 200 }],
    ['/llms.txt', { body: '# RustFS Trust Center\n', type: 'text/plain', status: 200 }],
    ['/.well-known/api-catalog', { body: '{"linkset":[]}', type: 'application/octet-stream', status: 200 }],
  ]);

  const env = {
    ASSETS: {
      async fetch(req) {
        const u = new URL(req.url);
        const item = assets.get(u.pathname);
        if (!item) {
          return new Response(req.method === 'HEAD' ? null : '<html><body>404</body></html>', {
            status: 404,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          });
        }
        return new Response(req.method === 'HEAD' ? null : item.body, {
          status: item.status,
          headers: { 'Content-Type': item.type },
        });
      },
    },
  };

  // 0. CORS OPTIONS preflight
  const preflight = await worker.fetch(new Request('https://trust.rustfs.com/llms.txt', { method: 'OPTIONS' }), env);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), '*');

  // 1. Accept q-value precedence: application/json;q=1.0 beats text/markdown;q=0.5 on /
  const preferJson = await worker.fetch(
    new Request('https://trust.rustfs.com/', {
      headers: { Accept: 'application/json;q=1.0, text/markdown;q=0.5' },
    }),
    env,
  );
  assert.equal(preferJson.status, 200);
  assert.equal(preferJson.headers.get('Content-Type'), 'application/json; charset=utf-8');
  assert.equal(preferJson.headers.get('Content-Location'), '/api/v1/summary.json');

  // 2. Accept q-value precedence: text/markdown;q=1.0 beats application/json;q=0.5 on /
  const preferMd = await worker.fetch(
    new Request('https://trust.rustfs.com/', {
      headers: { Accept: 'text/markdown;q=1.0, application/json;q=0.5' },
    }),
    env,
  );
  assert.equal(preferMd.status, 200);
  assert.equal(preferMd.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
  assert.equal(preferMd.headers.get('Content-Location'), '/index.md');

  // 3. Prototype property injection on ?tab=constructor / ?tab=__proto__ safely falls back to /index.md
  for (const protoTab of ['constructor', 'toString', '__proto__', 'valueOf']) {
    const resp = await worker.fetch(
      new Request(`https://trust.rustfs.com/?tab=${protoTab}`, {
        headers: { Accept: 'text/markdown' },
      }),
      env,
    );
    assert.equal(resp.status, 200, `failed for tab=${protoTab}`);
    assert.equal(resp.headers.get('Content-Location'), '/index.md');
  }

  // 4. HEAD returns exact same x-markdown-tokens as GET with empty body
  const getMd = await worker.fetch(new Request('https://trust.rustfs.com/index.md', { method: 'GET' }), env);
  const headMd = await worker.fetch(new Request('https://trust.rustfs.com/index.md', { method: 'HEAD' }), env);
  assert.equal(headMd.status, 200);
  assert.equal(await headMd.text(), '');
  assert.equal(headMd.headers.get('x-markdown-tokens'), getMd.headers.get('x-markdown-tokens'));
  assert.equal(headMd.headers.get('Content-Length'), String(Buffer.byteLength(indexMdBody, 'utf8')));

  // 5. HTML 404 must NOT emit Link discovery alternates
  const notFoundHtml = await worker.fetch(new Request('https://trust.rustfs.com/does-not-exist'), env);
  assert.equal(notFoundHtml.status, 404);
  assert.equal(notFoundHtml.headers.get('Link'), null);

  // 6. Malformed double-slash path must not crash with 500 or leak external Location
  const badPath = await worker.fetch(
    new Request('https://trust.rustfs.com//evil.com/benchmarks', {
      headers: { Accept: 'text/markdown' },
    }),
    env,
  );
  assert.equal(badPath.status, 404);
  assert.equal(badPath.headers.get('Location'), null);

  // 7. Virtual path /s3chaos/ returns 302 -> /#s3chaos for browsers and Markdown for AI agents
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

  // 8. /.well-known/api-catalog -> RFC 9727 linkset+json MIME type + CORS (GET & HEAD)
  const catResp = await worker.fetch(new Request('https://trust.rustfs.com/.well-known/api-catalog'), env);
  assert.equal(catResp.status, 200);
  assert.equal(
    catResp.headers.get('Content-Type'),
    'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
  );
  assert.equal(catResp.headers.get('Access-Control-Allow-Origin'), '*');
  const catHead = await worker.fetch(
    new Request('https://trust.rustfs.com/.well-known/api-catalog', { method: 'HEAD' }),
    env,
  );
  assert.equal(catHead.status, 200);
  assert.equal(await catHead.text(), '');
  assert.equal(
    catHead.headers.get('Content-Type'),
    'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
  );
});
