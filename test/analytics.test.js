const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../src/analytics.js'), 'utf8');
const key = 'rustfs-cookie-consent';
const id = 'G-TWW7WMTWL9';
const record = (analytics, days = 0, version = 2) => JSON.stringify({
  version, analytics, updatedAt: new Date(Date.now() - days * 86400000).toISOString(),
});

// Exercise the browser entry point without loading any remote code.
function storageFrom(saved) {
  const storage = new Map([[key, saved]]);
  return {
    getItem: k => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v),
    removeItem: k => storage.delete(k),
  };
}

function visit(saved, hostname = 'trust.rustfs.com', benchmark, pathname = '/', referrer = '', stores = {}) {
  const scripts = [];
  const frames = [];
  const sent = [];
  function makeFrame() {
    const tag = {
      fetch(url) { sent.push(['fetch', url]); return Promise.resolve(); },
      navigator: { sendBeacon(url) { sent.push(['beacon', url]); return true; } },
    };
    const doc = {
      createElement: type => ({ type, dataset: {} }),
      location: { pathname: '/analytics/' }, getElementById: id => id === 'trust-tag',
      head: { append(element) {
        if (element.type === 'script') scripts.push(element.src);
        if (element.type === 'meta') doc.policy = element.content;
      } },
    };
    return {
      contentWindow: tag, contentDocument: doc, style: {}, setAttribute() {},
      remove() { this.removed = true; },
    };
  }
  const elements = {};
  const localStorage = stores.localStorage || storageFrom(saved);
  const sessionStorage = stores.sessionStorage || storageFrom();
  const clock = { offset: 0 };
  class FakeDate extends Date {
    static now() { return Date.now() + clock.offset; }
  }
  const document = {
    addEventListener(type, fn) { this[type] = fn; },
    cookie: stores.cookie || '', referrer,
    body: {
      dataset: { benchmark }, insertAdjacentHTML() {},
      append(frame) { frames.push(frame); if (!stores.delay) frame.onload(); },
    },
    documentElement: { scrollHeight: 1000 },
    createElement(type) { assert.equal(type, 'iframe'); return makeFrame(); },
    getElementById: id => elements[id] ??= {
      dataset: {}, querySelectorAll: () => [], setAttribute() {}, addEventListener(type, fn) { this[type] = fn; },
      focus() { document.activeElement = this; },
      matches() { return true; },
      contains(el) { return !!el && (el === elements['cookie-accept'] || el === elements['cookie-reject']); },
    },
  };
  const window = { removeEventListener(type) { delete this[type]; }, BroadcastChannel: stores.BroadcastChannel, RFS_I18N: { t: k => k }, addEventListener(type, fn) { this[type] = fn; } };
  const posthog = [];
  window.RustFSPostHog = {
    capture(event, path, fields) { posthog.push([event, path, fields?.report_name]); },
    reset() { posthog.push(['reset']); },
  };
  const location = { hostname, origin: 'https://' + hostname, pathname, search: '?q=private', hash: '#private', reload() { this.reloaded = true; } };
  vm.runInNewContext(source, {
    window, document, location, localStorage, sessionStorage, URL, DOMException, Date: FakeDate,
    setTimeout(fn, delay) { clock.fire = fn; clock.delay = delay; return 1; },
    clearTimeout() { delete clock.fire; },
  });
  return { window, document, location, localStorage, sessionStorage, scripts, elements, clock, frames, sent, posthog, layer: window.dataLayer };
}

test('the local client loads before consent handling on all public entry points', () => {
  for (const name of ['src/index.html', 'src/404.html', 'scripts/benchmark-pages.js']) {
    const html = fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
    assert.match(html, /<script src="\/?posthog\.js"><\/script>\s*<script src="\/?analytics\.js">/);
  }
});

test('new analytics requires fresh opt-in, without discarding earlier refusals', () => {
  for (const allow of [true, false]) {
    const page = visit(record(allow, 0, 1));
    assert.equal(page.elements['cookie-banner'].hidden, !allow);
    assert.equal(page.scripts.length, 0);
    assert.deepEqual(page.posthog, []);
  }
});

test('PostHog receives only canonical views after consent and resets on withdrawal', () => {
  const page = visit();
  const view = page.window.RFSAnalytics.viewReport;
  view('report');
  view('compare');
  assert.deepEqual(page.posthog, []);
  page.elements['cookie-accept'].click();
  view('compare');
  view('fuzz?private');
  view('fuzz');
  page.localStorage.setItem(key, record(false));
  view('jepsen'); // Storage events are asynchronous.
  page.window.storage({ key });
  view('report');
  assert.deepEqual(page.posthog, [
    ['$pageview', '/', undefined],
    ['trust_report_view', '/', 'compare'],
    ['trust_report_view', '/', 'fuzz'],
    ['reset'],
  ]);
  const report = visit(record(true), undefined, 'nightly', '/benchmarks/2026-12-31/');
  assert.deepEqual(report.posthog, [
    ['$pageview', '/benchmarks/', undefined],
    ['trust_report_view', '/benchmarks/', 'benchmark_nightly'],
  ]);
  assert.deepEqual(visit(record(true), undefined, undefined, '/private/').posthog, [['$pageview', '/404', undefined]]);
  assert.deepEqual(visit(record(true), 'localhost').posthog, []);
});

test('no GA for missing, expired, malformed or refused consent, or on a preview host', () => {
  const denied = record(false);
  for (const saved of [null, '{', record('true'), record(true, 181), denied]) {
    const page = visit(saved);
    assert.equal(page.scripts.length, 0);
    assert.equal(page.window.gtag, undefined);
    assert.deepEqual(page.posthog, []);
    assert.equal(page.elements['cookie-banner'].hidden, saved === denied);
  }
  assert.equal(visit(record(true), 'localhost').scripts.length, 0);
});

test('opt-in loads GA once, denies ads and tracks only the visible report on changes', () => {
  const { window, scripts, elements } = visit();
  const view = window.RFSAnalytics.viewReport;
  view('report');
  view('compare');
  elements['cookie-accept'].click();
  window.storage({ key });
  view('compare');
  view('sbom');
  assert.deepEqual(scripts, ['https://www.googletagmanager.com/gtag/js?id=' + id]);
  const [consent, , config, pageView, ...events] = Array.from(window.dataLayer);
  assert.equal(consent[2].analytics_storage, 'granted');
  for (const name of ['ad_storage', 'ad_user_data', 'ad_personalization']) assert.equal(consent[2][name], 'denied');
  assert.equal(config[1], id);
  assert.equal(config[2].allow_google_signals, false);
  assert.equal(config[2].send_page_view, false);
  assert.equal(pageView[1], 'page_view');
  assert.equal(pageView[2].page_referrer, '');
  assert.equal(config[2].page_location, 'https://trust.rustfs.com/');
  assert.deepEqual(events.map(e => [e[1], e[2].report_name]), [
    ['trust_report_view', 'compare'], ['trust_report_view', 'sbom'],
  ]);
});

test('withdrawal in a second tab disables analytics before reloading', () => {
  const { localStorage, layer, window, location } = visit(record(true));
  localStorage.setItem(key, record(false));
  window.storage({ key });
  assert.equal(window['ga-disable-' + id], true);
  assert.equal(layer.at(-1)[2].analytics_storage, 'denied');
  assert.equal(location.reloaded, true);
});

test('a failed opt-out write drops stale permission and stops sending events', () => {
  const { localStorage, layer, window, location, elements } = visit(record(true));
  localStorage.setItem = () => { throw new Error('storage full'); };
  elements['cookie-reject'].click();
  assert.equal(localStorage.getItem(key), null);
  assert.equal(window['ga-disable-' + id], true);
  assert.ok(!location.reloaded);
  window.RFSAnalytics.viewReport('jepsen');
  assert.deepEqual(Array.from(layer).filter(e => e[0] === 'event').map(e => e[1]), ['page_view']);
});

function resume(stores) {
  return visit(null, undefined, undefined, undefined, undefined, stores);
}

function blockWrites(store, silent = false) {
  const write = store.setItem;
  const remove = store.removeItem;
  store.setItem = store.removeItem = () => {
    if (!silent) throw new Error('read only');
  };
  return () => { store.setItem = write; store.removeItem = remove; };
}

test('a failed withdrawal overrides a readable opt-in on resume and reload until a new explicit grant', () => {
  for (const silent of [false, true]) {
    const old = record(true);
    const page = visit(old);
    assert.equal(page.scripts.length, 1);
    const restore = blockWrites(page.localStorage, silent);
    page.elements['cookie-reject'].click();
    assert.equal(page.localStorage.getItem(key), old);
    page.window.pageshow({ persisted: true });
    page.window.storage({ key });
    page.window.RFSAnalytics.viewReport('compare');
    assert.equal(page.window['ga-disable-' + id], true);
    assert.ok(!page.layer.some(e => e[1] === 'trust_report_view'));
    assert.equal(resume(page).scripts.length, 0);
    restore();
    const next = resume(page);
    assert.equal(next.scripts.length, 0);
    assert.equal(next.elements['cookie-title'].textContent, 'consent.disabled');
    next.elements['cookie-accept'].click();
    assert.equal(next.scripts.length, 1);
    assert.equal(resume(next).scripts.length, 1);
  }
});

test('memory-only denial and read-only storage cannot re-enable analytics', () => {
  for (const silent of [false, true]) {
    const page = visit(record(true));
    blockWrites(page.localStorage, silent);
    blockWrites(page.sessionStorage, silent);
    page.elements['cookie-reject'].click();
    assert.ok(!page.location.reloaded);
    page.window.pageshow({ persisted: true });
    page.window.storage({ key: null });
    assert.equal(page.window['ga-disable-' + id], true);
    assert.equal(page.layer.at(-1)[2].analytics_storage, 'denied');
    assert.equal(resume(page).scripts.length, 0);
  }
});

test('only withdrawal propagates when a failed write cannot trigger storage events', () => {
  const channels = [];
  class BroadcastChannel {
    constructor() { channels.push(this); }
    postMessage(data) {
      for (const peer of channels) if (peer !== this) peer.onmessage({ data });
    }
  }
  const stores = { localStorage: storageFrom(record(true)), BroadcastChannel };
  const active = resume(stores);
  const peer = resume(stores);
  const restore = blockWrites(active.localStorage);
  active.elements['cookie-reject'].click();
  assert.equal(peer.window['ga-disable-' + id], true);
  restore();
  channels[0].postMessage('grant');
  peer.window.pageshow({ persisted: true });
  assert.equal(peer.window['ga-disable-' + id], true);
  assert.equal(resume(peer).scripts.length, 0);
});

test('unwritable or silently ignored grants never load analytics', () => {
  for (const silent of [false, true]) {
    for (const saved of [undefined, record(true)]) {
      const localStorage = storageFrom(saved);
      blockWrites(localStorage, silent);
      const page = resume({ localStorage });
      assert.equal(page.scripts.length, 0);
      page.elements['cookie-accept'].click();
      assert.equal(page.scripts.length, 0);
      assert.equal(page.window.gtag, undefined);
    }
  }
});

test('expiry disables analytics in an open tab, on resume or just before a report event', () => {
  for (const trigger of ['timer', 'resume', 'report']) {
    const { clock, layer, window, document, elements, posthog } = visit(record(true));
    assert.ok(clock.delay > 0 && clock.delay <= 0x7fffffff);
    clock.offset += 179 * 86400000;
    clock.fire();
    assert.ok(clock.delay > 0 && clock.delay <= 86400000);
    clock.offset += 86400000;
    if (trigger === 'timer') clock.fire();
    if (trigger === 'resume') document.visibilitychange();
    window.RFSAnalytics.viewReport('compare');
    assert.equal(window['ga-disable-' + id], true);
    assert.equal(elements['cookie-banner'].hidden, false);
    assert.deepEqual(posthog, [['$pageview', '/', undefined], ['reset']]);
    assert.deepEqual(Array.from(layer).filter(e => e[0] === 'event').map(e => e[1]), ['page_view']);
  }
});

test('closing the banner restores focus only if it was inside', () => {
  const { elements, document, window, localStorage } = visit();
  elements['cookie-accept'].focus();
  elements['cookie-accept'].click();
  assert.equal(document.activeElement, elements['cookie-settings']);
  const outside = {};
  document.activeElement = outside;
  localStorage.setItem(key, record(false));
  window.storage({ key });
  assert.equal(document.activeElement, outside);
});

test('static benchmark reports opt in once with a fixed path and a bounded name', () => {
  for (const name of ['archive', 'nightly', 'release', 'baseline']) {
    const page = visit(null, 'trust.rustfs.com', name);
    assert.equal(page.scripts.length, 0);
    page.elements['cookie-accept'].click();
    page.window.storage({ key });
    const entries = Array.from(page.window.dataLayer);
    const config = entries.find(e => e[0] === 'config')[2];
    assert.equal(config.page_location, 'https://trust.rustfs.com/benchmarks/');
    assert.equal(config.page_path, '/benchmarks/');
    assert.equal(config.page_title, 'RustFS Warp benchmarks');
    const events = entries.filter(e => e[0] === 'event');
    assert.deepEqual(events.map(e => [e[1], e[2].report_name]), [
      ['page_view', undefined], ['trust_report_view', 'benchmark_' + name],
    ]);
    assert.equal(visit(record(false), 'trust.rustfs.com', name).scripts.length, 0);
    assert.equal(visit(record(true), 'localhost', name).scripts.length, 0);
  }
  const unexpected = visit(record(true), 'trust.rustfs.com', 'arbitrary-input');
  assert.ok(!unexpected.window.dataLayer.some(e => e[1] === 'trust_report_view'));
});

test('page views keep canonical paths and referrer origins, without report details', () => {
  for (const [pathname, benchmark, expected] of [
    ['/index.html', undefined, '/'], ['/private/', undefined, '/404'],
    ['/benchmarks/2026-12-31/', 'nightly', '/benchmarks/'],
  ]) {
    const { window } = visit(record(true), undefined, benchmark, pathname,
      'https://rustfs.com/private/path?source=private#private');
    window.storage({ key });
    const commands = Array.from(window.dataLayer);
    const configs = commands.filter(e => e[0] === 'config');
    const views = commands.filter(e => e[1] === 'page_view');
    assert.equal(configs.length, 1);
    assert.equal(configs[0][2].send_page_view, false);
    assert.equal(views.length, 1);
    for (const [, , fields] of [...configs, ...views]) {
      assert.equal(fields.page_referrer, 'https://rustfs.com/');
      assert.equal(fields.page_location, 'https://trust.rustfs.com' + expected);
      assert.equal(fields.page_path, expected);
      assert.ok(fields.page_title);
    }
    assert.doesNotMatch(JSON.stringify(commands), /private|2026-12-31/);
  }
  for (const referrer of ['', 'invalid', 'data:text/plain,private']) {
    const { window } = visit(record(true), undefined, undefined, '/', referrer);
    assert.equal(window.dataLayer.find(e => e[0] === 'config')[2].page_referrer, '');
  }
});

test('unrecognized report names and filters are ignored, including on static reports', () => {
  const { window } = visit(record(true));
  const reports = ['report', 'compare', 'trends', 'jepsen', 'autotesting', 'fuzz', 's3chaos', 'dst', 'sbom'];
  for (const name of reports) {
    window.RFSAnalytics.viewReport(name);
    window.RFSAnalytics.viewReport(name + '?date=private');
    window.RFSAnalytics.viewReport(name);
  }
  const reportNames = w => Array.from(w.dataLayer)
    .filter(e => e[1] === 'trust_report_view').map(e => e[2].report_name);
  assert.deepEqual(reportNames(window), reports);
  const benchmark = visit(record(true), undefined, 'release');
  benchmark.window.RFSAnalytics.viewReport('report');
  assert.deepEqual(reportNames(benchmark.window), ['benchmark_release']);
});

test('clearing permission across tabs blocks reports and removes only Trust cookies', () => {
  const { layer, window, document, localStorage } = visit(record(true));
  const deletions = [];
  Object.defineProperty(document, 'cookie', {
    get: () => 'trust_ga=a; trust_ga_123=b; _ga=c; unrelated=d',
    set: value => deletions.push(value),
  });
  localStorage.removeItem(key);
  window.storage({ key: null });
  window.RFSAnalytics.viewReport('report');
  assert.equal(window['ga-disable-' + id], true);
  assert.equal(layer.at(-1)[2].analytics_storage, 'denied');
  assert.ok(!layer.some(e => e[1] === 'trust_report_view'));
  assert.deepEqual([...new Set(deletions.map(c => c.split('=')[0]))], ['trust_ga', 'trust_ga_123']);
});

test('static responses retain revalidation while disallowing analytics injection', () => {
  const headers = fs.readFileSync(path.join(__dirname, '../src/_headers'), 'utf8');
  assert.match(headers, /^\/\*\n  Cache-Control: public, max-age=0, must-revalidate, no-transform$/m);
});

test('the SDK frame is inert on direct visits and cannot request analytics on its own', () => {
  const html = fs.readFileSync(path.join(__dirname, '../src/analytics/index.html'), 'utf8');
  assert.match(html, /name="robots" content="noindex,nofollow"/);
  assert.match(html, /name="referrer" content="no-referrer"/);
  assert.doesNotMatch(html, /<script|\bsrc=|\bon\w+=|postMessage|googletagmanager/i);
  assert.equal(visit(null).frames.length, 0);
  assert.equal(visit(record(false)).frames.length, 0);
});

test('withdrawal cancels a pending frame load even when it completes after re-consent', () => {
  const page = resume({ localStorage: storageFrom(record(true)), delay: true });
  const first = page.frames[0];
  assert.equal(first.src, '/analytics/');
  assert.equal(first.referrerPolicy, 'no-referrer');
  const load = first.onload;
  page.elements['cookie-reject'].click();
  assert.equal(first.removed, true);
  assert.equal(page.window.gtag, undefined);
  page.elements['cookie-accept'].click();
  load();
  assert.equal(page.scripts.length, 0);
  page.frames[1].onload();
  assert.equal(page.scripts.length, 1);
});

test('a withdrawn SDK batch stays cancelled after a fresh opt-in', async () => {
  const page = visit(record(true));
  const old = page.frames[0];
  const tag = old.contentWindow;
  const send = tag.fetch;
  const beacon = tag.navigator.sendBeacon;
  await send('before');
  assert.equal(beacon('before'), true);
  const restore = blockWrites(page.localStorage);
  page.elements['cookie-reject'].click();
  assert.equal(old.removed, true);
  assert.equal(old.contentDocument.policy, "default-src 'none'");
  assert.equal(tag['ga-disable-' + id], true);
  assert.equal(page.window.dataLayer, undefined);
  assert.equal(page.window.fetch, undefined);
  assert.equal(beacon('after'), false);
  await assert.rejects(send('after'), { name: 'AbortError' });
  restore();
  page.elements['cookie-accept'].click();
  assert.equal(beacon('stale'), false);
  await assert.rejects(send('stale'), { name: 'AbortError' });
  await page.frames[1].contentWindow.fetch('new');
  assert.deepEqual(page.sent, [['fetch', 'before'], ['beacon', 'before'], ['fetch', 'new']]);
});

test('pending transports check expiry and storage before a timer or storage event runs', async () => {
  for (const action of ['expired', 'cleared', 'revoked']) {
    const page = visit(record(true));
    const tag = page.frames[0].contentWindow;
    if (action === 'expired') page.clock.offset = 181 * 86400000;
    if (action === 'cleared') page.localStorage.removeItem(key);
    if (action === 'revoked') page.localStorage.setItem(key, record(false));
    await assert.rejects(tag.fetch('pending'), { name: 'AbortError' });
    assert.equal(tag.navigator.sendBeacon('pending'), false);
    assert.deepEqual(page.sent, []);
  }
});

test('only real document scrolls reaching 90% are counted once after consent', () => {
  const { window, layer, elements } = visit(record(true));
  window.innerHeight = 500;
  window.scrollY = 399;
  window.scroll();
  assert.equal(layer.filter(e => e[1] === 'scroll').length, 0);
  window.scrollY++;
  window.scroll();
  window.scroll();
  assert.equal(layer.filter(e => e[1] === 'scroll').length, 1);
  elements['cookie-reject'].click();
  assert.equal(window.scroll, undefined);
});

test('a fresh tab checks the host-only fallback before restoring a stale grant', () => {
  const page = visit(record(true));
  const restore = blockWrites(page.localStorage);
  page.elements['cookie-reject'].click();
  restore();
  const cookie = page.document.cookie;
  assert.match(cookie, /^__Host-rustfs-analytics-off=1; Max-Age=15552000; Path=\/; Secure; SameSite=Lax$/);
  const next = resume({ localStorage: page.localStorage, cookie });
  assert.equal(next.frames.length, 0);
  next.elements['cookie-accept'].click();
  assert.match(next.document.cookie, /Max-Age=0/);
  assert.equal(next.frames.length, 1);
});

test('blocked session storage does not prevent a durable opt-in or opt-out', () => {
  const localStorage = storageFrom();
  const sessionStorage = storageFrom();
  sessionStorage.getItem = () => { throw new Error('unavailable'); };
  blockWrites(sessionStorage);
  const page = resume({ localStorage, sessionStorage });
  page.elements['cookie-accept'].click();
  assert.equal(page.scripts.length, 1);
  page.elements['cookie-reject'].click();
  const fresh = resume({ localStorage, sessionStorage });
  assert.equal(fresh.frames.length, 0);
  assert.equal(fresh.elements['cookie-banner'].hidden, true);
});

test('a waking tab checks a failed withdrawal even without a broadcast channel', () => {
  const page = visit(record(true));
  page.document.cookie = '__Host-rustfs-analytics-off=1';
  page.document.visibilitychange();
  assert.equal(page.window.gtag, undefined);
  assert.equal(page.frames[0].removed, true);
});
