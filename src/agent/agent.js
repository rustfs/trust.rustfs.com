/* Interactive 8-language Agent Mode reader for trust.rustfs.com/agent/ */
'use strict';

(function () {
  const ORIGIN = 'https://trust.rustfs.com';
  const DEFAULT_ALLOWED_DOCS = [
    '/index.md',
    '/llms.txt',
    '/benchmarks/latest.md',
    '/jepsen/latest.md',
    '/dst/latest.md',
    '/autotesting/latest.md',
    '/fuzz/index.md',
    '/api/v1/summary.json',
    '/llms-full.txt',
  ];

  const $ = id => document.getElementById(id);

  function t(key, vars) {
    return window.RFS_I18N ? window.RFS_I18N.t(key, vars) : key;
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getOrigin() {
    return (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin !== 'null')
      ? window.location.origin
      : ORIGIN;
  }

  /**
   * Strict same-origin validation for ?from=.
   * Rejects backslashes, leading //, control characters, encoded path tricks, and non-root paths.
   */
  function sanitizeFrom(raw, origin = ORIGIN) {
    if (!raw || typeof raw !== 'string') return '/';
    const trimmed = raw.trim();
    if (
      !trimmed.startsWith('/') ||
      trimmed.startsWith('//') ||
      trimmed.includes('\\') ||
      /[\u0000-\u001F\u007F]/.test(trimmed)
    ) {
      return '/';
    }
    try {
      const parsed = new URL(trimmed, origin);
      if (parsed.origin !== origin) return '/';
      if (parsed.pathname !== '/' && parsed.pathname !== '/index.html') return '/';
      return '/' + parsed.search + parsed.hash;
    } catch {
      return '/';
    }
  }

  /**
   * Build the return link to Human View, always placing `?lang=` in the query string
   * BEFORE `#hash` and updating any existing `lang=` parameter when switching locales.
   */
  function buildHumanHref(fromPath, lang, origin = ORIGIN) {
    const safeFrom = sanitizeFrom(fromPath, origin);
    const parsed = new URL(safeFrom, origin);
    if (lang) {
      parsed.searchParams.set('lang', String(lang));
    }
    return '..' + parsed.pathname + parsed.search + parsed.hash;
  }

  function inferInitialDoc(fromPath) {
    const lower = String(fromPath || '').toLowerCase();
    if (lower.includes('performance') || lower.includes('benchmark') || lower.includes('compare') || lower.includes('trends')) {
      return '/benchmarks/latest.md';
    }
    if (lower.includes('jepsen')) return '/jepsen/latest.md';
    if (lower.includes('s3chaos') || lower.includes('dst')) return '/dst/latest.md';
    if (lower.includes('autotesting')) return '/autotesting/latest.md';
    if (lower.includes('fuzz')) return '/fuzz/index.md';
    return '/index.md';
  }

  /**
   * Strictly allowlist `?doc=` against declared `#agent-doc-tabs` `data-doc` values.
   */
  function resolveAllowedDoc(rawDoc, allowedDocs, fallbackDoc = '/index.md') {
    const allowlist = Array.isArray(allowedDocs) && allowedDocs.length ? allowedDocs : DEFAULT_ALLOWED_DOCS;
    const safeFallback = allowlist.includes(fallbackDoc) ? fallbackDoc : allowlist[0];
    if (typeof rawDoc === 'string' && allowlist.includes(rawDoc)) {
      return rawDoc;
    }
    return safeFallback;
  }

  function shellQuote(value) {
    return "'" + String(value).replace(/'/g, "'\\''") + "'";
  }

  function curlForDoc(origin, docPath, allowedDocs = DEFAULT_ALLOWED_DOCS) {
    const safeDoc = resolveAllowedDoc(docPath, allowedDocs, '/index.md');
    if (safeDoc === '/index.md') {
      return `curl -H "Accept: text/markdown" ${shellQuote(origin + '/')}`;
    }
    if (safeDoc === '/api/v1/summary.json') {
      return `curl -H "Accept: application/json" ${shellQuote(origin + '/')}`;
    }
    return `curl -s ${shellQuote(origin + safeDoc)}`;
  }

  function toRelativeAsset(docPath) {
    return '..' + docPath;
  }

  function flashButton(btn, doneText) {
    if (!btn) return;
    const label = btn.querySelector('.code-copy-label') || btn;
    const prev = label.textContent;
    btn.classList.add('copied');
    label.textContent = doneText || t('perf.copied');
    setTimeout(() => {
      btn.classList.remove('copied');
      label.textContent = prev;
    }, 1500);
  }

  async function copyText(text, btn, doneText) {
    try {
      await navigator.clipboard.writeText(text);
      flashButton(btn, doneText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      ta.remove();
      flashButton(btn, doneText);
    }
  }

  let allowedDocs = DEFAULT_ALLOWED_DOCS.slice();
  let activeDoc = '/index.md';
  let activeContent = '';
  let currentFrom = '/';

  function syncHumanLinks() {
    const lang = window.RFS_I18N ? window.RFS_I18N.getLang() : 'en';
    const humanHref = buildHumanHref(currentFrom, lang, getOrigin());
    $('switch-human-link').href = humanHref;
    $('back-human-btn').href = humanHref;
  }

  function applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      el.textContent = t(el.dataset.i18n);
    });
    document.title = t('agentPage.metaTitle');
    $('agent-brand-home').setAttribute('aria-label', t('nav.homeAria'));
    $('agent-lang-toggle').setAttribute('aria-label', t('nav.languageAria'));
    $('agent-lang-menu').setAttribute('aria-label', t('nav.language'));
    const loc = window.RFS_I18N ? window.RFS_I18N.getLocale() : { shortCode: 'EN' };
    $('agent-lang-current').textContent = loc.shortCode;
    renderLangMenu();
    syncHumanLinks();
  }

  function renderLangMenu() {
    if (!window.RFS_I18N) return;
    const cur = window.RFS_I18N.getLang();
    const locales = window.RFS_I18N.listLocales();
    $('agent-lang-menu').innerHTML = locales.map(loc => `
      <button type="button" class="lang-option" role="menuitemradio" data-lang="${esc(loc.code)}" aria-checked="${loc.code === cur}">
        <span>${esc(loc.nativeName)}</span>
        <span class="lang-option-code">${esc(loc.code)}</span>
      </button>
    `).join('');
  }

  function syncUrlState() {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('doc', activeDoc);
      if (window.RFS_I18N) {
        url.searchParams.set('lang', window.RFS_I18N.getLang());
      }
      history.replaceState(null, '', url.pathname + url.search);
    } catch { /* ignore */ }
  }

  async function loadDoc(docPath, { focusTab = false, updateUrl = true } = {}) {
    const safeDoc = resolveAllowedDoc(docPath, allowedDocs, '/index.md');
    activeDoc = safeDoc;
    const tabs = [...document.querySelectorAll('#agent-doc-tabs [role="tab"]')];
    tabs.forEach(tab => {
      const selected = tab.dataset.doc === safeDoc;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focusTab) tab.focus();
    });

    if (updateUrl) syncUrlState();

    $('viewer-path').textContent = ORIGIN + safeDoc;
    $('btn-open-raw').href = toRelativeAsset(safeDoc);
    $('viewer-content').textContent = 'Loading ' + safeDoc + '...';

    try {
      const res = await fetch(toRelativeAsset(safeDoc));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      activeContent = text;
      $('viewer-content').textContent = text;
      const bytes = new TextEncoder().encode(text).length;
      const tokens = Math.max(1, Math.ceil(bytes / 4));
      $('stat-mime').textContent = safeDoc.endsWith('.json') ? 'application/json' : 'text/markdown';
      $('stat-bytes').textContent = (bytes / 1024).toFixed(1) + ' KiB';
      $('stat-tokens').textContent = '~' + tokens.toLocaleString('en-US') + ' tokens';
    } catch (err) {
      activeContent = '';
      $('viewer-content').textContent = 'Could not load ' + safeDoc + ' (' + err.message + '). Run `npm run build` to generate AI artifacts.';
    }
  }

  function bindRovingTabs() {
    const tablist = $('agent-doc-tabs');
    const tabs = [...tablist.querySelectorAll('[role="tab"]')];
    allowedDocs = tabs.map(tab => tab.dataset.doc).filter(Boolean);
    tabs.forEach(tab => {
      tab.addEventListener('click', () => loadDoc(tab.dataset.doc));
    });
    tablist.addEventListener('keydown', e => {
      const idx = tabs.indexOf(document.activeElement);
      if (idx < 0) return;
      let next = -1;
      if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      if (next >= 0) {
        e.preventDefault();
        loadDoc(tabs[next].dataset.doc, { focusTab: true });
      }
    });
  }

  function bindChrome() {
    const root = document.documentElement;
    const toggle = $('agent-theme-toggle');
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = mode => {
      root.dataset.theme = mode;
      root.classList.toggle('dark', mode === 'dark' || (mode === 'system' && media.matches));
    };
    if (toggle) {
      toggle.addEventListener('click', () => {
        const next = root.classList.contains('dark') ? 'light' : 'dark';
        try { localStorage.setItem('rfs-theme', next); } catch { /* ignore */ }
        apply(next);
      });
    }

    const langBtn = $('agent-lang-toggle');
    const langMenu = $('agent-lang-menu');
    if (langBtn && langMenu && window.RFS_I18N) {
      const closeMenu = () => {
        langBtn.setAttribute('aria-expanded', 'false');
        langMenu.hidden = true;
      };
      langBtn.addEventListener('click', e => {
        e.stopPropagation();
        const open = langMenu.hidden;
        if (open) {
          langBtn.setAttribute('aria-expanded', 'true');
          langMenu.hidden = false;
        } else {
          closeMenu();
        }
      });
      langMenu.addEventListener('click', e => {
        const opt = e.target.closest('button[data-lang]');
        if (!opt) return;
        window.RFS_I18N.setLang(opt.dataset.lang);
        applyI18n();
        syncUrlState();
        closeMenu();
      });
      document.addEventListener('click', closeMenu);
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape') closeMenu();
      });
    }
  }

  function init() {
    if (window.RFS_I18N) window.RFS_I18N.initLang();
    const params = new URLSearchParams(window.location.search);
    currentFrom = sanitizeFrom(params.get('from'), getOrigin());
    $('agent-from-label').textContent = currentFrom;

    bindChrome();
    applyI18n();
    bindRovingTabs();

    $('btn-copy-doc').addEventListener('click', () => copyText(activeContent, $('btn-copy-doc'), t('perf.copied')));
    $('viewer-copy-btn').addEventListener('click', () => copyText(activeContent, $('viewer-copy-btn'), t('perf.copied')));
    $('btn-copy-bundle').addEventListener('click', () => {
      const safeDoc = resolveAllowedDoc(activeDoc, allowedDocs, '/index.md');
      const header = `Official RustFS Trust Center verification payload (${ORIGIN + safeDoc}, index: ${ORIGIN}/llms.txt). Cite exact dates, report IDs, scenario pass counts, object sizes, and units:\n\n`;
      copyText(header + activeContent, $('btn-copy-bundle'), t('perf.copied'));
    });
    $('btn-copy-curl').addEventListener('click', () => {
      copyText(curlForDoc(ORIGIN, activeDoc, allowedDocs), $('btn-copy-curl'), t('perf.copied'));
    });
    $('cli-copy-btn').addEventListener('click', () => {
      const raw = [
        "curl -H \"Accept: text/markdown\" 'https://trust.rustfs.com/'",
        "curl -H \"Accept: application/json\" 'https://trust.rustfs.com/' | jq .",
        "curl -H \"Accept: text/markdown\" 'https://trust.rustfs.com/?tab=performance'",
        "curl -fsS 'http://localhost:9000/health/ready'",
      ].join('\n');
      copyText(raw, $('cli-copy-btn'), t('perf.copied'));
    });

    const initialDoc = resolveAllowedDoc(params.get('doc'), allowedDocs, inferInitialDoc(currentFrom));
    loadDoc(initialDoc, { updateUrl: false });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      DEFAULT_ALLOWED_DOCS,
      sanitizeFrom,
      buildHumanHref,
      inferInitialDoc,
      resolveAllowedDoc,
      shellQuote,
      curlForDoc,
    };
  } else if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})();
