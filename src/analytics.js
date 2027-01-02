/* GA4 and PostHog share one opt-in, local to the Trust Center. */
(function () {
  'use strict';

  const measurementId = 'G-TWW7WMTWL9';
  const policyVersion = 2;
  const storageKey = 'rustfs-cookie-consent';
  const denialKey = storageKey + '-denied';
  const probeKey = storageKey + '-probe-' + Math.random().toString(36).slice(2);
  const denialCookie = '__Host-rustfs-analytics-off';
  let memoryDenial;
  let withdrawals;
  const lifetime = 180 * 24 * 60 * 60 * 1000;
  const settings = document.getElementById('cookie-settings');
  const adsOff = { ad_personalization: 'denied', ad_storage: 'denied', ad_user_data: 'denied' };
  let consent;
  let expiresAt = 0;
  let expiryTimer;
  // The static benchmark generator sets a category. Never use the report
  // filename, date, query string or hash as a page path or event parameter.
  const benchmark = document.body.dataset?.benchmark;
  const isBenchmark = ['archive', 'nightly', 'release', 'baseline'].includes(benchmark);
  const path = isBenchmark ? '/benchmarks/' :
    location.pathname === '/' || location.pathname === '/index.html' ? '/' : '/404';
  const reportNames = new Set([
    'report', 'compare', 'trends', 'fuzz', 'jepsen', 'autotesting', 's3chaos', 'dst', 'sbom',
  ]);
  let currentReport = isBenchmark ? 'benchmark_' + benchmark : undefined;
  let analyticsFrame;
  let scrolled = false;

  // Read access alone cannot establish that the visitor can withdraw a saved grant.
  // Probe a separate key so a concurrent withdrawal is never overwritten.
  function canWriteConsent() {
    try {
      localStorage.setItem(probeKey, '1');
      const written = localStorage.getItem(probeKey) === '1';
      localStorage.removeItem(probeKey);
      return written && localStorage.getItem(probeKey) === null;
    } catch {
      return false;
    }
  }

  function hasDenialCookie() {
    return document.cookie.split(';').some(part => part.trim() === denialCookie + '=1');
  }

  // Cover fresh tabs without the session flag when a stale grant remains readable.
  function setDenialCookie(denied) {
    try {
      if (!denied && !hasDenialCookie()) return;
      document.cookie = denialCookie + (denied ? '=1; Max-Age=' + lifetime / 1000 : '=; Max-Age=0') +
        '; Path=/; Secure; SameSite=Lax';
    } catch { /* Memory and session denial remain active. */ }
  }

  function readConsent(verifyWrite = true) {
    try {
      let denied = memoryDenial;
      try { denied ||= JSON.parse(sessionStorage.getItem(denialKey)); } catch { /* Optional tab storage. */ }
      const record = denied || JSON.parse(localStorage.getItem(storageKey));
      // Honor earlier refusals, but require fresh consent for the new provider.
      if (record?.version !== policyVersion && !(record?.version === 1 && record.analytics === false)) return null;
      if (typeof record.analytics !== 'boolean') return null;
      const age = Date.now() - Date.parse(record.updatedAt);
      if (!(age >= 0 && age < lifetime)) return null;
      if (record.analytics && (denied || hasDenialCookie() || (verifyWrite && !canWriteConsent()))) return null;
      return record;
    } catch {
      return null;
    }
  }

  function checkExpiry() {
    clearTimeout(expiryTimer);
    if (!expiresAt) return;
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      applyConsent(null);
      return;
    }
    // The 180-day lifetime exceeds the browser's signed 32-bit timeout limit.
    expiryTimer = setTimeout(checkExpiry, Math.min(remaining, 0x7fffffff));
  }

  // Only send canonical report names, never search terms, dates or raw hashes.
  function trackReport() {
    if (consent && Date.now() >= expiresAt) checkExpiry();
    if (analyticsFrame && consent && currentReport && readConsent(false)?.analytics === true) {
      const fields = { report_name: currentReport };
      window.gtag('event', 'trust_report_view', fields);
      window.RustFSPostHog?.capture('trust_report_view', path, fields);
    }
  }

  window.RFSAnalytics = {
    viewReport(name) {
      if (isBenchmark || !reportNames.has(name) || name === currentReport) return;
      currentReport = name;
      trackReport();
    },
  };

  function referrerOrigin() {
    try {
      const referrer = new URL(document.referrer);
      if (referrer.protocol === 'https:' || referrer.protocol === 'http:') return referrer.origin + '/';
    } catch { /* No referrer, or the browser supplied a non-URL. */ }
    return '';
  }

  // The tag cannot observe the outer page's scroll depth from its own document.
  function trackScroll() {
    if (scrolled || !consent || !analyticsFrame || Date.now() >= expiresAt) return;
    const height = document.documentElement.scrollHeight;
    if (height <= window.innerHeight || window.scrollY + window.innerHeight < height * 0.9) return;
    scrolled = true;
    window.gtag('event', 'scroll', { percent_scrolled: 90 });
  }

  function loadAnalytics() {
    if (location.hostname !== 'trust.rustfs.com') return;
    window['ga-disable-' + measurementId] = false;
    // A fresh browsing context owns the SDK, including its private batch timer.
    const frame = document.createElement('iframe');
    analyticsFrame = frame;
    frame.title = 'Trust Center analytics';
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'visibility:hidden;position:fixed;top:0;left:0;width:1px;height:1px;border:0';
    frame.referrerPolicy = 'no-referrer';
    frame.src = '/analytics/';
    const layer = window.dataLayer = [];
    window.gtag = function () {
      if (analyticsFrame === frame) layer.push(arguments);
    };
    window.gtag('consent', 'default', { ...adsOff, analytics_storage: 'granted' });
    window.gtag('js', new Date());
    const page = {
      page_location: location.origin + path,
      page_path: path,
      page_title: isBenchmark ? 'RustFS Warp benchmarks' :
        path === '/' ? 'RustFS Trust Center' : '404 · RustFS Trust Center',
      page_referrer: referrerOrigin(),
    };
    window.gtag('config', measurementId, {
      ...page,
      send_page_view: false,
      allow_ad_personalization_signals: false,
      allow_google_signals: false,
      anonymize_ip: true,
      cookie_domain: 'none',
      cookie_prefix: 'trust',
    });
    // One view on opt-in. Hash-only tab changes use trust_report_view.
    window.gtag('event', 'page_view', page);
    if (readConsent(false)?.analytics === true) window.RustFSPostHog?.capture('$pageview', path);
    trackReport();

    window.addEventListener('scroll', trackScroll, { passive: true });
    frame.onload = () => {
      if (analyticsFrame !== frame || !consent || Date.now() >= expiresAt) return;
      const doc = frame.contentDocument;
      if (!doc || doc.location.pathname !== '/analytics/' || !doc.getElementById('trust-tag')) return;
      frame.onload = null;
      const tag = frame.contentWindow;
      // A queued hit can flush on visibilitychange, pagehide or a batch timer,
      // even with ga-disable set. Gate only the dedicated tag frame, never the page.
      const permitted = () => analyticsFrame === frame && consent && Date.now() < expiresAt &&
        readConsent(false)?.analytics === true;
      if (!permitted()) return;
      if (tag.fetch) {
        const send = tag.fetch.bind(tag);
        tag.fetch = (...args) => permitted() ? send(...args) :
          Promise.reject(new DOMException('Analytics consent withdrawn', 'AbortError'));
      }
      if (tag.navigator.sendBeacon) {
        const send = tag.navigator.sendBeacon.bind(tag.navigator);
        tag.navigator.sendBeacon = (...args) => permitted() && send(...args);
      }
      tag.dataLayer = layer;
      tag.gtag = window.gtag;
      const script = doc.createElement('script');
      script.async = true;
      script.referrerPolicy = 'no-referrer';
      script.dataset.cookieCategory = 'analytics';
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
      doc.head.append(script);
    };
    document.body.append(frame);
  }

  function stopAnalytics() {
    window['ga-disable-' + measurementId] = true;
    const frame = analyticsFrame;
    if (frame) {
      // Never erase a sibling site's identifier on a first visit with no decision.
      window.RustFSPostHog?.reset();
      frame.onload = null;
      window.removeEventListener('scroll', trackScroll);
      const doc = frame.contentDocument;
      if (doc?.head) {
        frame.contentWindow['ga-disable-' + measurementId] = true;
        // Also deny fallback transports (such as pixel images) during teardown.
        const policy = doc.createElement('meta');
        policy.httpEquiv = 'Content-Security-Policy';
        policy.content = "default-src 'none'";
        doc.head.append(policy);
      }
      try {
        window.gtag('consent', 'update', { ...adsOff, analytics_storage: 'denied' });
      } catch { /* Teardown must continue even when a tag fails. */ }
      analyticsFrame = undefined;
      frame.remove();
      delete window.gtag;
      delete window.dataLayer;
    }
    // Keep the main site's Google cookies intact when a visitor opts out here.
    try {
      for (const part of document.cookie.split(';')) {
        const name = part.split('=')[0].trim();
        if (name === 'trust_ga' || name.startsWith('trust_ga_')) {
          const expired = name + '=; Max-Age=0; Path=/';
          document.cookie = expired;
          document.cookie = expired + '; Domain=' + location.hostname;
        }
      }
    } catch { /* Cookies may be blocked. */ }
    // Retain the existing reload only after a durable opt-out.
    if (frame && !memoryDenial && readConsent()?.analytics === false) location.reload();
  }

  // The same data-i18n pass translates these controls on both entry pages.
  document.body.insertAdjacentHTML('beforeend', `
    <section class="cookie-banner" id="cookie-banner" aria-labelledby="cookie-title" hidden>
      <div class="container cookie-inner">
        <div>
          <strong id="cookie-title" data-i18n="consent.title"></strong>
          <p><span data-i18n="consent.description"></span>
            <a href="https://rustfs.com/cookie-policy/" data-i18n="consent.policy"></a>
          </p>
        </div>
        <div class="cookie-actions">
          <button type="button" class="btn btn-outline" id="cookie-reject" data-i18n="consent.reject"></button>
          <button type="button" class="btn btn-primary" id="cookie-accept" data-i18n="consent.accept"></button>
        </div>
      </div>
    </section>`);
  const banner = document.getElementById('cookie-banner');
  const title = document.getElementById('cookie-title');
  const reject = document.getElementById('cookie-reject');
  const accept = document.getElementById('cookie-accept');

  function showBanner(open) {
    if (!open && banner.contains(document.activeElement)) {
      // Restore keyboard focus without scrolling pointer users down to the footer.
      settings.focus({ preventScroll: !document.activeElement.matches(':focus-visible') });
    }
    banner.hidden = !open;
    settings.setAttribute('aria-expanded', String(open));
    title.dataset.i18n = consent === null ? 'consent.title' : consent ? 'consent.enabled' : 'consent.disabled';
    title.textContent = window.RFS_I18N.t(title.dataset.i18n);
  }

  function applyConsent(record) {
    expiresAt = record ? Date.parse(record.updatedAt) + lifetime : 0;
    const previous = consent;
    consent = record?.analytics ?? null;
    showBanner(consent === null);
    checkExpiry();
    if (consent === previous) return;
    if (consent) loadAnalytics();
    else stopAnalytics();
  }

  function rememberDenial(record) {
    memoryDenial = record;
    try { sessionStorage.setItem(denialKey, JSON.stringify(record)); } catch { /* Memory only. */ }
  }

  // A failed write produces no storage event. Peers can only revoke, never grant.
  if (window.BroadcastChannel) {
    try {
      withdrawals = new window.BroadcastChannel(denialKey);
      withdrawals.onmessage = event => {
        if (event.data !== 'withdraw') return;
        rememberDenial({ analytics: false, updatedAt: new Date().toISOString(), version: policyVersion });
        applyConsent(memoryDenial);
      };
    } catch { /* Same-tab withdrawal still works with messaging blocked. */ }
  }

  function saveConsent(analytics) {
    const record = { analytics, updatedAt: new Date().toISOString(), version: policyVersion };
    const value = JSON.stringify(record);
    let saved = false;
    try {
      localStorage.setItem(storageKey, value);
      saved = localStorage.getItem(storageKey) === value;
    } catch { /* Storage may be readable but reject changes. */ }

    if (saved) {
      // Clear a fallback only after a new explicit choice has been stored.
      try { sessionStorage.removeItem(denialKey); } catch { /* Optional tab storage. */ }
      memoryDenial = undefined;
      setDenialCookie(false);
    } else if (!analytics) {
      // Removing the stale grant can still succeed when the quota is full.
      rememberDenial(record);
      setDenialCookie(true);
      try { localStorage.removeItem(storageKey); } catch { /* The stale grant stays blocked. */ }
      try { withdrawals?.postMessage('withdraw'); } catch { /* Messaging is unavailable. */ }
    }
    if (analytics) applyConsent(saved ? readConsent() : null);
    else applyConsent(record);
  }

  settings.hidden = false;
  settings.addEventListener('click', () => {
    showBanner(banner.hidden || consent === null);
    if (!banner.hidden) (consent ? accept : reject).focus();
  });
  accept.addEventListener('click', () => saveConsent(true));
  reject.addEventListener('click', () => saveConsent(false));
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) applyConsent(readConsent());
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) applyConsent(readConsent());
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) applyConsent(readConsent());
  });
  if (isBenchmark) {
    banner.querySelectorAll('[data-i18n]').forEach(el => {
      el.textContent = window.RFS_I18N.t(el.dataset.i18n);
    });
  }
  applyConsent(readConsent());
})();
