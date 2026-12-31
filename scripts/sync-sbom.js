#!/usr/bin/env node
/**
 * Refresh src/sbom.json from the rustfs/rustfs GitHub Releases.
 *
 * Every stable RustFS release (x.y.z) from 1.0.0 onward publishes a CycloneDX
 * SBOM (rustfs-<version>.sbom.cdx.json) and a build provenance attestation
 * (rustfs-<version>.provenance.json) as GitHub Release assets. The trust site
 * lists those releases and links to the official assets; this script keeps the
 * list up to date. Prereleases and releases before 1.0.0 are ignored.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO = 'rustfs/rustfs';
const API = `https://api.github.com/repos/${REPO}/releases`;
const OUT_FILE = path.join(__dirname, '..', 'src', 'sbom.json');
const MIN_VERSION = '1.0.0';

function parseTag(tag) {
  const m = String(tag || '').match(/^v?(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/);
  if (!m) return null;
  return {
    base: [Number(m[1]), Number(m[2]), Number(m[3])],
    prerelease: m[4] || '',
  };
}

function compareVersion(a, b) {
  const pa = parseTag(a);
  const pb = parseTag(b);
  if (!pa || !pb) return String(a).localeCompare(String(b));
  for (let i = 0; i < 3; i += 1) {
    if (pa.base[i] !== pb.base[i]) return pa.base[i] - pb.base[i];
  }
  // A stable release sorts above its own prereleases.
  if (pa.prerelease === pb.prerelease) return 0;
  if (!pa.prerelease) return 1;
  if (!pb.prerelease) return -1;
  return pa.prerelease.localeCompare(pb.prerelease, 'en', { numeric: true });
}

function isTrackedVersion(tag) {
  const parsed = parseTag(tag);
  // Stable x.y.z releases only: no preview, rc, beta or alpha tags.
  if (!parsed || parsed.prerelease) return false;
  return compareVersion(tag, MIN_VERSION) >= 0;
}

function releaseEntry(release) {
  if (release.draft || release.prerelease) return null;
  if (!isTrackedVersion(release.tag_name)) return null;

  const assets = Array.isArray(release.assets) ? release.assets : [];
  const sbom = assets.find(asset => asset.name.endsWith('.sbom.cdx.json'));
  const provenance = assets.find(asset => asset.name.endsWith('.provenance.json'));
  if (!sbom && !provenance) return null;

  const entry = {
    version: release.tag_name,
    published_at: release.published_at || release.created_at || null,
    html_url: release.html_url || `https://github.com/${REPO}/releases/tag/${release.tag_name}`,
  };
  if (sbom) {
    entry.sbom = {
      name: sbom.name,
      size: sbom.size,
      url: sbom.browser_download_url,
    };
  }
  if (provenance) {
    entry.provenance = {
      name: provenance.name,
      size: provenance.size,
      url: provenance.browser_download_url,
    };
  }
  return entry;
}

function buildIndex(rawReleases) {
  const releases = rawReleases
    .map(releaseEntry)
    .filter(Boolean)
    .sort((a, b) => compareVersion(b.version, a.version));

  return {
    generated_at: new Date().toISOString(),
    source: `https://github.com/${REPO}/releases`,
    releases,
  };
}

async function fetchReleases({ token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN } = {}) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'rustfs-trust-sbom-sync',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const all = [];
  for (let page = 1; page <= 10; page += 1) {
    const response = await fetch(`${API}?per_page=100&page=${page}`, { headers });
    if (!response.ok) {
      throw new Error(`GitHub releases request failed with status ${response.status}`);
    }
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('GitHub releases response was not an array');
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

async function main() {
  try {
    const raw = await fetchReleases();
    const index = buildIndex(raw);
    if (index.releases.length === 0) {
      throw new Error('no tracked release with SBOM assets found');
    }
    fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
    fs.writeFileSync(OUT_FILE, `${JSON.stringify(index, null, 2)}\n`);
    console.log(`wrote ${path.relative(process.cwd(), OUT_FILE)} (${index.releases.length} releases)`);
  } catch (error) {
    // Keep the committed src/sbom.json when GitHub is unreachable so a
    // transient API failure never blocks a site deploy.
    console.error(`sync-sbom: ${error.message}`);
    console.error('sync-sbom: keeping the existing src/sbom.json');
  }
}

module.exports = {
  parseTag,
  compareVersion,
  isTrackedVersion,
  releaseEntry,
  buildIndex,
  fetchReleases,
};

if (require.main === module) main();
