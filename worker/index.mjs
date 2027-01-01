/**
 * Cloudflare Worker for trust.rustfs.com:
 * - RFC 9110 Content Negotiation with full quality-weight precedence:
 *     - `Accept: application/json` vs `Accept: text/markdown` (or `text/x-markdown`) vs `text/html`
 * - Human browser fallback on virtual pillar paths (`/jepsen/`, `/dst/`, `/s3chaos/`, `/autotesting/`, `/fuzz/`) -> 302 to `/#<tab>`
 * - CORS (`Access-Control-Allow-Origin: *`) + `OPTIONS` preflight for browser-based AI agents
 * - RFC 8288 `Link` discovery headers + `Content-Signal` headers (suppressed on 404 HTML responses)
 * - Accurate `x-markdown-tokens` on both `GET` and `HEAD` without returning a body on `HEAD`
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

const TAB_TO_MARKDOWN = Object.assign(Object.create(null), {
  jepsen: '/jepsen/latest.md',
  performance: '/benchmarks/latest.md',
  benchmarks: '/benchmarks/latest.md',
  s3chaos: '/dst/latest.md',
  dst: '/dst/latest.md',
  autotesting: '/autotesting/latest.md',
  fuzz: '/fuzz/index.md',
});

const PATH_TO_MARKDOWN = Object.assign(Object.create(null), {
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
});

const VIRTUAL_PATH_TO_HASH = Object.assign(Object.create(null), {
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
});

function ownLookup(table, key) {
  return typeof key === 'string' && Object.hasOwn(table, key) ? table[key] : null;
}

export function isSafeSameOriginPath(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith('/')) return false;
  if (pathname.includes('//') || pathname.includes('\\') || /[\u0000-\u001F\u007F]/.test(pathname)) {
    return false;
  }
  return true;
}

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
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) q = parsed;
      }
    }
    if (q > best) best = q;
  }
  return best;
}

/**
 * Determine preferred response representation respecting explicit RFC 9110 q-values.
 * Returns 'json', 'markdown', or 'html'.
 */
export function negotiateFormat(acceptHeader, allowJson = false) {
  if (!acceptHeader) return 'html';
  const mdQ = parseQuality(acceptHeader, ['text/markdown', 'text/x-markdown']);
  const jsonQ = allowJson ? parseQuality(acceptHeader, ['application/json']) : 0;
  const htmlQ = parseQuality(acceptHeader, ['text/html']);

  if (jsonQ > 0 && jsonQ > htmlQ && jsonQ > mdQ) {
    return 'json';
  }
  if (mdQ > 0 && mdQ >= htmlQ && mdQ >= jsonQ) {
    return 'markdown';
  }
  return 'html';
}

export function prefersMarkdown(acceptHeader, allowJson = false) {
  return negotiateFormat(acceptHeader, allowJson) === 'markdown';
}

export function prefersJson(acceptHeader) {
  return negotiateFormat(acceptHeader, true) === 'json';
}

export function resolveMarkdownTarget(url) {
  if (!isSafeSameOriginPath(url.pathname)) return null;
  const tab = (url.searchParams.get('tab') || '').trim().toLowerCase();
  if ((url.pathname === '/' || url.pathname === '/index.html') && tab) {
    const tabTarget = ownLookup(TAB_TO_MARKDOWN, tab);
    if (tabTarget) return tabTarget;
  }
  return ownLookup(PATH_TO_MARKDOWN, url.pathname);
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

async function fetchMarkdownAndDecorate(env, assetUrl, method, canonicalPath) {
  // Always fetch GET from ASSETS when calculating exact byte length for HEAD token parity
  const assetResp = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: 'GET' }));
  if (!assetResp.ok) {
    return method === 'HEAD'
      ? new Response(null, { status: assetResp.status, headers: assetResp.headers })
      : assetResp;
  }
  const body = await assetResp.arrayBuffer();
  const headers = new Headers(assetResp.headers);
  headers.set('Content-Type', 'text/markdown; charset=utf-8');
  headers.set('Content-Length', String(body.byteLength));
  headers.set('Vary', 'Accept');
  headers.set('Content-Signal', CONTENT_SIGNAL);
  headers.set('x-markdown-tokens', estimateTokens(body.byteLength));
  headers.set('Link', DISCOVERY_LINK_HEADER);
  if (canonicalPath) {
    headers.set('Content-Location', canonicalPath);
  }
  applyCors(headers);
  return new Response(method === 'HEAD' ? null : body, { status: assetResp.status, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method;

    // 0. CORS preflight for browser-resident AI agents & playgrounds
    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // Reject malformed paths with leading //, backslashes, or control characters safely
    if (!isSafeSameOriginPath(url.pathname)) {
      return env.ASSETS.fetch(request);
    }

    // 1. Keep the trailing slash on HTML entry points and preserve query strings.
    if (url.pathname === '/agent' || (url.pathname === '/benchmarks' && !prefersMarkdown(request.headers.get('Accept')))) {
      const target = new URL(url.pathname + '/' + url.search, url.origin);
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
      return new Response(method === 'HEAD' ? null : asset.body, { status: asset.status, headers });
    }

    // 3. Direct Markdown & llms*.txt requests
    if (
      url.pathname === '/llms.txt' ||
      url.pathname === '/llms-full.txt' ||
      url.pathname.endsWith('.md')
    ) {
      if (method !== 'GET' && method !== 'HEAD') {
        return env.ASSETS.fetch(request);
      }
      return fetchMarkdownAndDecorate(env, url, method, url.pathname);
    }

    // 4. RFC 9110 Content Negotiation (`Accept: application/json` vs `Accept: text/markdown`)
    if (method === 'GET' || method === 'HEAD') {
      const accept = request.headers.get('Accept');
      const isRoot = url.pathname === '/' || url.pathname === '/index.html';
      const preferred = negotiateFormat(accept, isRoot);

      if (preferred === 'json' && isRoot) {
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
          return new Response(method === 'HEAD' ? null : jsonResp.body, { status: jsonResp.status, headers });
        }
      } else if (preferred === 'markdown') {
        const mdPath = resolveMarkdownTarget(url);
        if (mdPath) {
          const mdUrl = new URL(mdPath, url.origin);
          const mdResp = await fetchMarkdownAndDecorate(env, mdUrl, method, mdPath);
          if (mdResp.ok) return mdResp;
        }
      }
    }

    // 5. Human browser requests to virtual pillar paths -> redirect to hash tab instead of 404
    const hashTarget = ownLookup(VIRTUAL_PATH_TO_HASH, url.pathname);
    if (hashTarget) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: new URL(hashTarget, url.origin).toString(),
          Vary: 'Accept',
        },
      });
    }

    // 6. Default asset response + discovery/CORS headers (never advertise Markdown alternates on 404 HTML)
    const response = await env.ASSETS.fetch(request);
    const contentType = (response.headers.get('Content-Type') || '').toLowerCase();
    if ((contentType.includes('text/html') && response.ok) || isMachinePath(url.pathname)) {
      const headers = new Headers(response.headers);
      if (contentType.includes('text/html') && response.ok) {
        headers.set('Vary', 'Accept');
        if (url.pathname.startsWith('/benchmarks/')) {
          headers.set('Link', '</llms.txt>; rel="describedby"; type="text/markdown"');
        } else {
          headers.set('Link', DISCOVERY_LINK_HEADER);
        }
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
