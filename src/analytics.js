/* Match rustfs.com's opt-in GA4 settings. Consent is local to the Trust Center. */
(function () {
  'use strict';

  const measurementId = 'G-TWW7WMTWL9';
  const storageKey = 'rustfs-cookie-consent';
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

  function readConsent() {
    try {
      const record = JSON.parse(localStorage.getItem(storageKey));
      if (record?.version !== 1 || typeof record.analytics !== 'boolean') return null;
      const age = Date.now() - Date.parse(record.updatedAt);
      return age >= 0 && age < lifetime ? record : null;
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
    if (loaded && readConsent()?.analytics === false) location.reload();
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

  function saveConsent(analytics) {
    const record = { analytics, updatedAt: new Date().toISOString(), version: 1 };
    try {
      localStorage.setItem(storageKey, JSON.stringify(record));
    } catch {
      // A full store can reject writes but still allow removal of an old opt-in.
      if (!analytics) {
        try { localStorage.removeItem(storageKey); } catch { /* Storage is blocked. */ }
      }
    }
    applyConsent(record);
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
