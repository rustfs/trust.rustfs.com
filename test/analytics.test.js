const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../src/analytics.js'), 'utf8');
const key = 'rustfs-cookie-consent';
const id = 'G-TWW7WMTWL9';
const record = (analytics, days = 0) => JSON.stringify({
  version: 1, analytics, updatedAt: new Date(Date.now() - days * 86400000).toISOString(),
});

// Exercise the browser entry point without loading any remote code.
function visit(saved, hostname = 'trust.rustfs.com', benchmark) {
  const scripts = [];
  const elements = {};
  const storage = new Map([[key, saved]]);
  const localStorage = {
    getItem: k => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v),
    removeItem: k => storage.delete(k),
  };
  const clock = { offset: 0 };
  class FakeDate extends Date {
    static now() { return Date.now() + clock.offset; }
  }
  const document = {
    addEventListener(type, fn) { this[type] = fn; },
    cookie: '',
    body: { dataset: { benchmark }, insertAdjacentHTML() {} },
    head: { append: script => scripts.push(script.src) },
    createElement: () => ({ dataset: {} }),
    getElementById: id => elements[id] ??= {
      dataset: {}, querySelectorAll: () => [], setAttribute() {}, addEventListener(type, fn) { this[type] = fn; },
      focus() { document.activeElement = this; },
      matches() { return true; },
      contains(el) { return !!el && (el === elements['cookie-accept'] || el === elements['cookie-reject']); },
    },
  };
  const window = { RFS_I18N: { t: k => k }, addEventListener(type, fn) { this[type] = fn; } };
  const location = { hostname, origin: 'https://' + hostname, pathname: '/', reload() { this.reloaded = true; } };
  vm.runInNewContext(source, {
    window, document, location, localStorage, Date: FakeDate,
    setTimeout(fn, delay) { clock.fire = fn; clock.delay = delay; return 1; },
    clearTimeout() { delete clock.fire; },
  });
  return { window, document, location, localStorage, scripts, elements, clock };
}

test('no GA for missing, expired, malformed or refused consent, or on a preview host', () => {
  const denied = record(false);
  for (const saved of [null, '{', record('true'), record(true, 181), denied]) {
    const page = visit(saved);
    assert.equal(page.scripts.length, 0);
    assert.equal(page.window.gtag, undefined);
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
  const [consent, , config, ...events] = Array.from(window.dataLayer);
  assert.equal(consent[2].analytics_storage, 'granted');
  for (const name of ['ad_storage', 'ad_user_data', 'ad_personalization']) assert.equal(consent[2][name], 'denied');
  assert.equal(config[1], id);
  assert.equal(config[2].allow_google_signals, false);
  assert.equal(config[2].page_location, 'https://trust.rustfs.com/');
  assert.deepEqual(events.map(e => [e[1], e[2].report_name]), [
    ['trust_report_view', 'compare'], ['trust_report_view', 'sbom'],
  ]);
});

test('withdrawal in a second tab disables analytics before reloading', () => {
  const { localStorage, window, location } = visit(record(true));
  localStorage.setItem(key, record(false));
  window.storage({ key });
  assert.equal(window['ga-disable-' + id], true);
  assert.equal(window.dataLayer.at(-1)[2].analytics_storage, 'denied');
  assert.equal(location.reloaded, true);
});

test('a failed opt-out write drops stale permission and stops sending events', () => {
  const { localStorage, window, location, elements } = visit(record(true));
  localStorage.setItem = () => { throw new Error('storage full'); };
  elements['cookie-reject'].click();
  assert.equal(localStorage.getItem(key), null);
  assert.equal(window['ga-disable-' + id], true);
  assert.ok(!location.reloaded);
  window.RFSAnalytics.viewReport('jepsen');
  assert.ok(!window.dataLayer.some(entry => entry[0] === 'event'));
});

test('expiry disables analytics in an open tab, on resume or just before a report event', () => {
  for (const trigger of ['timer', 'resume', 'report']) {
    const { clock, window, document, elements } = visit(record(true));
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
    assert.ok(!window.dataLayer.some(entry => entry[0] === 'event'));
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
    assert.deepEqual(events.map(e => [e[1], e[2].report_name]), [['trust_report_view', 'benchmark_' + name]]);
    assert.equal(visit(record(false), 'trust.rustfs.com', name).scripts.length, 0);
    assert.equal(visit(record(true), 'localhost', name).scripts.length, 0);
  }
  const unexpected = visit(record(true), 'trust.rustfs.com', 'arbitrary-input');
  assert.ok(!unexpected.window.dataLayer.some(e => e[0] === 'event'));
});
