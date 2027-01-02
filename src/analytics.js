/* Match rustfs.com's opt-in GA4 settings. Consent is local to the Trust Center. */
(function () {
  'use strict';

  const measurementId = 'G-TWW7WMTWL9';
  const storageKey = 'rustfs-cookie-consent';
  const denialKey = storageKey + '-denied';
  const probeKey = storageKey + '-probe';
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
  const reportNames = new Set([
    'report', 'compare', 'trends', 'fuzz', 'jepsen', 'autotesting', 's3chaos', 'dst', 'sbom',
  ]);
  let currentReport = isBenchmark ? 'benchmark_' + benchmark : undefined;
  let loaded = false;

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

  function readConsent() {
    try {
      const denied = memoryDenial || JSON.parse(sessionStorage.getItem(denialKey));
      const record = denied || JSON.parse(localStorage.getItem(storageKey));
      if (record?.version !== 1 || typeof record.analytics !== 'boolean') return null;
      const age = Date.now() - Date.parse(record.updatedAt);
      if (!(age >= 0 && age < lifetime)) return null;
      if (record.analytics && (denied || !canWriteConsent())) return null;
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

  // Only the router's canonical names go to GA, never search terms, dates or raw hashes.
  function trackReport() {
    if (consent && Date.now() >= expiresAt) checkExpiry();
    if (loaded && consent && currentReport) {
      window.gtag('event', 'trust_report_view', { report_name: currentReport });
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

  function loadAnalytics() {
    if (location.hostname !== 'trust.rustfs.com') return;
    window['ga-disable-' + measurementId] = false;
    if (loaded) {
      window.gtag('consent', 'update', { ...adsOff, analytics_storage: 'granted' });
      trackReport();
      return;
    }
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', { ...adsOff, analytics_storage: 'granted' });
    window.gtag('js', new Date());
    const path = isBenchmark ? '/benchmarks/' :
      location.pathname === '/' || location.pathname === '/index.html' ? '/' : '/404';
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
      cookie_domain: location.hostname,
      cookie_prefix: 'trust',
    });
    // One view per document. Hash-only tab changes use trust_report_view.
    window.gtag('event', 'page_view', page);
    trackReport();

    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.dataset.cookieCategory = 'analytics';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.append(script);
  }

  function stopAnalytics() {
    window['ga-disable-' + measurementId] = true;
    if (loaded) {
      window.gtag('consent', 'update', { ...adsOff, analytics_storage: 'denied' });
    }
    // Keep the main site's cookies intact when a visitor opts out here.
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
    // Only unload the tag if a reload cannot restore stale permission.
    if (loaded && !memoryDenial && readConsent()?.analytics === false) location.reload();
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
        rememberDenial({ analytics: false, updatedAt: new Date().toISOString(), version: 1 });
        applyConsent(memoryDenial);
      };
    } catch { /* Same-tab withdrawal still works with messaging blocked. */ }
  }

  function saveConsent(analytics) {
    const record = { analytics, updatedAt: new Date().toISOString(), version: 1 };
    const value = JSON.stringify(record);
    let saved = false;
    try {
      localStorage.setItem(storageKey, value);
      saved = localStorage.getItem(storageKey) === value;
    } catch { /* Storage may be readable but reject changes. */ }

    if (saved) {
      // Clear a fallback only after a new explicit choice has been stored.
      try { sessionStorage.removeItem(denialKey); } catch { /* readConsent fails closed. */ }
      memoryDenial = undefined;
    } else if (!analytics) {
      // Removing the stale grant can still succeed when the quota is full.
      rememberDenial(record);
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
    if (!document.hidden) checkExpiry();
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
