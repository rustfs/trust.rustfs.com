const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const {
  parseTag,
  compareVersion,
  isTrackedVersion,
  buildIndex,
} = require('../scripts/sync-sbom.js');

function release(tag, { prerelease = false, draft = false, assets = [], published = '2026-01-01T00:00:00Z' } = {}) {
  return {
    tag_name: tag,
    prerelease,
    draft,
    published_at: published,
    html_url: `https://github.com/rustfs/rustfs/releases/tag/${tag}`,
    assets: assets.map(name => ({
      name,
      size: 1234,
      browser_download_url: `https://github.com/rustfs/rustfs/releases/download/${tag}/${name}`,
    })),
  };
}

test('parseTag parses release and prerelease tags', () => {
  assert.deepEqual(parseTag('1.1.0'), { base: [1, 1, 0], prerelease: '' });
  assert.deepEqual(parseTag('1.1.0-preview.2'), { base: [1, 1, 0], prerelease: 'preview.2' });
  assert.equal(parseTag('latest'), null);
});

test('compareVersion orders stable above its prereleases and sorts numerically', () => {
  assert.ok(compareVersion('1.1.0', '1.1.0-preview.2') > 0);
  assert.ok(compareVersion('1.1.0-preview.2', '1.1.0-preview.1') > 0);
  assert.ok(compareVersion('1.1.0-preview.1', '1.0.7') > 0);
  assert.ok(compareVersion('1.0.7', '1.0.6') > 0);
  assert.ok(compareVersion('1.0.10', '1.0.9') > 0);
});

test('isTrackedVersion accepts stable x.y.z from 1.0.0 and rejects prereleases and older tags', () => {
  assert.equal(isTrackedVersion('1.0.0'), true);
  assert.equal(isTrackedVersion('1.0.7'), true);
  assert.equal(isTrackedVersion('1.2.0'), true);
  assert.equal(isTrackedVersion('1.1.0-preview.1'), false);
  assert.equal(isTrackedVersion('1.2.0-preview.1'), false);
  assert.equal(isTrackedVersion('1.0.0-rc.6'), false);
  assert.equal(isTrackedVersion('1.0.0-beta.12'), false);
  assert.equal(isTrackedVersion('0.9.9'), false);
});

test('buildIndex keeps stable releases with SBOM assets from 1.0.0 onward, newest first', () => {
  const out = buildIndex([
    release('1.0.0', { assets: ['rustfs-1.0.0.sbom.cdx.json', 'rustfs-1.0.0.provenance.json'], published: '2026-09-16T00:00:00Z' }),
    release('1.1.0-preview.1', { prerelease: true, assets: ['rustfs-1.1.0-preview.1.sbom.cdx.json', 'rustfs-1.1.0-preview.1.provenance.json'] }),
    release('1.1.0', { assets: ['rustfs-1.1.0.sbom.cdx.json', 'rustfs-1.1.0.provenance.json'] }),
    release('1.2.0-preview.1', { assets: ['rustfs-1.2.0-preview.1.sbom.cdx.json'] }),
    release('1.0.0-rc.6', { prerelease: true, assets: ['rustfs-1.0.0-rc.6.sbom.cdx.json'] }),
    release('1.0.1', { assets: ['rustfs-1.0.1.zip'] }),
    release('1.1.0-draft', { draft: true, assets: ['rustfs-1.1.0-draft.sbom.cdx.json'] }),
  ]);

  assert.deepEqual(out.releases.map(r => r.version), ['1.1.0', '1.0.0']);
  assert.equal(out.releases[0].sbom.url, 'https://github.com/rustfs/rustfs/releases/download/1.1.0/rustfs-1.1.0.sbom.cdx.json');
  assert.equal(out.releases[0].provenance.name, 'rustfs-1.1.0.provenance.json');
  assert.equal('prerelease' in out.releases[0], false);
});

test('src/sbom.json is a valid, sorted 1.0.0+ index with GitHub release URLs', () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'sbom.json'), 'utf8'));
  assert.ok(Array.isArray(data.releases) && data.releases.length > 0);

  let previous = null;
  for (const entry of data.releases) {
    assert.ok(isTrackedVersion(entry.version), `${entry.version} is below 1.0.0`);
    if (previous) assert.ok(compareVersion(previous, entry.version) > 0, `${previous} should sort above ${entry.version}`);
    previous = entry.version;

    for (const kind of ['sbom', 'provenance']) {
      const asset = entry[kind];
      if (!asset) continue;
      assert.match(asset.name, kind === 'sbom' ? /\.sbom\.cdx\.json$/ : /\.provenance\.json$/);
      assert.ok(asset.url.startsWith('https://github.com/rustfs/rustfs/releases/download/'), `${asset.url} must be a GitHub Release asset URL`);
      assert.ok(asset.size > 0);
    }
    assert.ok(entry.sbom || entry.provenance, `${entry.version} has neither SBOM nor provenance`);
  }
});
