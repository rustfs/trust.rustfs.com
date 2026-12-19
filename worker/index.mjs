/**
 * Cloudflare Worker for trust.rustfs.com:
 * - RFC 9110 Content Negotiation:
 *     - `Accept: text/markdown` (or `text/x-markdown`) -> clean Markdown mirrors
 *     - `Accept: application/json` on `/` -> compact `/api/v1/summary.json`
 * - Human browser fallback on virtual pillar paths (`/benchmarks/`, `/jepsen/`, `/dst/`, `/s3chaos/`, `/autotesting/`, `/fuzz/`) -> 302 to `/#<tab>`
 * - CORS (`Access-Control-Allow-Origin: *`) + `OPTIONS` preflight for browser-based AI agents
 * - RFC 8288 `Link` discovery headers + `Content-Signal` headers
 * - RFC 9727 Content-Type (`application/linkset+json`) on `/.well-known/api-catalog`
 */

export const CONTENT_SIGNAL = 'ai-train=yes, search=yes, ai-input=yes';

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Accept, Content-Type',
  'Access-Control-Expose-Headers': 'Content-Type, Content-Signal, Content-Location, Link, Vary, x-markdown-tokens',
};

export const DISCOVERY_LINK_HEADER = [
  '</llms.txt>; rel="describedby"; type="text/markdown"',
  '</index.md>; rel="alternate"; type="text/markdown"',
  '</api/v1/summary.json>; rel="alternate"; type="application/json"',
  '</.well-known/api-catalog>; rel="api-catalog"',
  '</.well-known/agent-skills/index.json>; rel="https://agentskills.io/rel/index"',
  '</agent/>; rel="alternate"; type="text/html"; title="Agent View"',
].join(', ');

const TAB_TO_MARKDOWN = {
  jepsen: '/jepsen/latest.md',
  performance: '/benchmarks/latest.md',
  benchmarks: '/benchmarks/latest.md',
  s3chaos: '/dst/latest.md',
  dst: '/dst/latest.md',
  autotesting: '/autotesting/latest.md',
  fuzz: '/fuzz/index.md',
};

const PATH_TO_MARKDOWN = {
  '/': '/index.md',
  '/index.html': '/index.md',
  '/benchmarks': '/benchmarks/latest.md',
  '/benchmarks/': '/benchmarks/latest.md',
  '/jepsen': '/jepsen/latest.md',
  '/jepsen/': '/jepsen/latest.md',
  '/dst': '/dst/latest.md',
  '/dst/': '/dst/latest.md',
  '/s3chaos': '/dst/latest.md',
  '/s3chaos/': '/dst/latest.md',
  '/autotesting': '/autotesting/latest.md',
  '/autotesting/': '/autotesting/latest.md',
  '/fuzz': '/fuzz/index.md',
  '/fuzz/': '/fuzz/index.md',
};

const VIRTUAL_PATH_TO_HASH = {
  '/benchmarks': '/#performance',
  '/benchmarks/': '/#performance',
  '/jepsen': '/#jepsen',
  '/jepsen/': '/#jepsen',
  '/dst': '/#s3chaos',
  '/dst/': '/#s3chaos',
  '/s3chaos': '/#s3chaos',
  '/s3chaos/': '/#s3chaos',
  '/autotesting': '/#autotesting',
  '/autotesting/': '/#autotesting',
  '/fuzz': '/#fuzz',
  '/fuzz/': '/#fuzz',
};

function parseQuality(accept, targetTypes) {
  if (!accept) return 0;
  let best = 0;
  for (const rawPart of accept.split(',')) {
    const part = rawPart.trim();
    if (!part) continue;
    const [media, ...params] = part.split(';').map(s => s.trim().toLowerCase());
    if (!targetTypes.includes(media)) continue;
    let q = 1;
    for (const p of params) {
      if (p.startsWith('q=')) {
        const parsed = parseFloat(p.slice(2));
        if (Number.isFinite(parsed)) q = parsed;
      }
    }
    if (q > best) best = q;
  }
  return best;
}

export function prefersMarkdown(acceptHeader) {
  if (!acceptHeader) return false;
  const mdQ = parseQuality(acceptHeader, ['text/markdown', 'text/x-markdown']);
  if (mdQ <= 0) return false;
  const htmlQ = parseQuality(acceptHeader, ['text/html']);
  return mdQ >= htmlQ;
}

export function prefersJson(acceptHeader) {
  if (!acceptHeader) return false;
  const jsonQ = parseQuality(acceptHeader, ['application/json']);
  if (jsonQ <= 0) return false;
  const htmlQ = parseQuality(acceptHeader, ['text/html']);
  const mdQ = parseQuality(acceptHeader, ['text/markdown', 'text/x-markdown']);
  return jsonQ > htmlQ && jsonQ > mdQ;
}

export function resolveMarkdownTarget(url) {
  const tab = (url.searchParams.get('tab') || '').trim().toLowerCase();
  if (url.pathname === '/' && tab && TAB_TO_MARKDOWN[tab]) {
    return TAB_TO_MARKDOWN[tab];
  }
  return PATH_TO_MARKDOWN[url.pathname] || null;
}

function applyCors(headers) {
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    headers.set(k, v);
  }
}

function isMachinePath(pathname) {
  return (
    pathname === '/llms.txt' ||
    pathname === '/llms-full.txt' ||
    pathname.endsWith('.md') ||
    pathname.endsWith('.json') ||
    pathname.startsWith('/.well-known/')
  );
}

function estimateTokens(bytes) {
  return String(Math.max(1, Math.ceil(bytes / 4)));
}

async function decorateMarkdownResponse(assetResp, canonicalPath) {
  const body = await assetResp.arrayBuffer();
  const headers = new Headers(assetResp.headers);
  headers.set('Content-Type', 'text/markdown; charset=utf-8');
  headers.set('Vary', 'Accept');
  headers.set('Content-Signal', CONTENT_SIGNAL);
  headers.set('x-markdown-tokens', estimateTokens(body.byteLength));
  headers.set('Link', DISCOVERY_LINK_HEADER);
  if (canonicalPath) {
    headers.set('Content-Location', canonicalPath);
  }
  applyCors(headers);
  return new Response(body, { status: assetResp.status, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method;

    // 0. CORS preflight for browser-resident AI agents & playgrounds
    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // 1. Canonical redirect /agent -> /agent/ preserving query string (?from=...)
    if (url.pathname === '/agent') {
      const target = new URL('/agent/' + url.search, url.origin);
      return new Response(null, {
        status: 301,
        headers: { Location: target.toString() },
      });
    }

    // 2. RFC 9727 API Catalog MIME type + CORS
    if (url.pathname === '/.well-known/api-catalog') {
      const asset = await env.ASSETS.fetch(request);
      if (!asset.ok) return asset;
      const headers = new Headers(asset.headers);
      headers.set('Content-Type', 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"');
      headers.set('Content-Signal', CONTENT_SIGNAL);
      applyCors(headers);
      return new Response(asset.body, { status: asset.status, headers });
    }

    // 3. Direct Markdown & llms*.txt requests
    if (
      url.pathname === '/llms.txt' ||
      url.pathname === '/llms-full.txt' ||
      url.pathname.endsWith('.md')
    ) {
      const asset = await env.ASSETS.fetch(request);
      if (!asset.ok) return asset;
      return decorateMarkdownResponse(asset, url.pathname);
    }

    // 4. RFC 9110 Content Negotiation (`Accept: text/markdown` or `Accept: application/json`)
    if (method === 'GET' || method === 'HEAD') {
      const accept = request.headers.get('Accept');
      if (prefersMarkdown(accept)) {
        const mdPath = resolveMarkdownTarget(url);
        if (mdPath) {
          const mdUrl = new URL(mdPath, url.origin);
          const mdResp = await env.ASSETS.fetch(new Request(mdUrl.toString(), { method }));
          if (mdResp.ok) {
            return decorateMarkdownResponse(mdResp, mdPath);
          }
        }
      } else if ((url.pathname === '/' || url.pathname === '/index.html') && prefersJson(accept)) {
        const jsonUrl = new URL('/api/v1/summary.json', url.origin);
        const jsonResp = await env.ASSETS.fetch(new Request(jsonUrl.toString(), { method }));
        if (jsonResp.ok) {
          const headers = new Headers(jsonResp.headers);
          headers.set('Content-Type', 'application/json; charset=utf-8');
          headers.set('Vary', 'Accept');
          headers.set('Content-Signal', CONTENT_SIGNAL);
          headers.set('Content-Location', '/api/v1/summary.json');
          headers.set('Link', DISCOVERY_LINK_HEADER);
          applyCors(headers);
          return new Response(jsonResp.body, { status: jsonResp.status, headers });
        }
      }
    }

    // 5. Human browser requests to virtual pillar paths -> redirect to hash tab instead of 404
    const hashTarget = VIRTUAL_PATH_TO_HASH[url.pathname];
    if (hashTarget) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: new URL(hashTarget, url.origin).toString(),
          Vary: 'Accept',
        },
      });
    }

    // 6. Default asset response + discovery/CORS headers
    const response = await env.ASSETS.fetch(request);
    const contentType = (response.headers.get('Content-Type') || '').toLowerCase();
    if (contentType.includes('text/html') || isMachinePath(url.pathname)) {
      const headers = new Headers(response.headers);
      if (contentType.includes('text/html')) {
        headers.set('Vary', 'Accept');
        headers.set('Link', DISCOVERY_LINK_HEADER);
      }
      if (isMachinePath(url.pathname)) {
        applyCors(headers);
      }
      headers.set('Content-Signal', CONTENT_SIGNAL);
      return new Response(response.body, { status: response.status, headers });
    }

    return response;
  },
};
