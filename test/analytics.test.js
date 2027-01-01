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
function visit(saved, hostname = 'trust.rustfs.com') {
  const scripts = [];
  const elements = {};
  const storage = new Map([[key, saved]]);
  const localStorage = {
    getItem: k => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v),
    removeItem: k => storage.delete(k),
  };
  const document = {
    cookie: '',
    body: { insertAdjacentHTML() {} },
    head: { append: script => scripts.push(script.src) },
    createElement: () => ({ dataset: {} }),
    getElementById: id => elements[id] ??= {
      dataset: {}, setAttribute() {}, addEventListener(type, fn) { this[type] = fn; },
    },
  };
  const window = { RFS_I18N: { t: k => k }, addEventListener(type, fn) { this[type] = fn; } };
  const location = { hostname, origin: 'https://' + hostname, pathname: '/', reload() { this.reloaded = true; } };
  vm.runInNewContext(source, { window, document, location, localStorage });
  return { window, location, localStorage, scripts, elements };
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
