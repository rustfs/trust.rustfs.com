/* RustFS Trust Center (trust.rustfs.com). Public, no login. Vanilla JS + Chart.js 4. */
'use strict';

const REPO = 'https://github.com/rustfs/trust.rustfs.com';
const RUSTFS_WEB = 'https://rustfs.com';
const OPS = ['get', 'put', 'mixed'];
const TABS = ['performance', 'fuzz', 'jepsen', 'autotesting', 's3chaos', 'dst', 'sbom'];

const PRODUCT_NAV = [
  {
    key: 'replication',
    href: `${RUSTFS_WEB}/product/replication/`,
    items: [
      { key: 'bucket', href: `${RUSTFS_WEB}/product/replication/#bucket-replication` },
      { key: 'site', href: `${RUSTFS_WEB}/product/replication/#site-replication` },
    ],
  },
  {
    key: 'poolExpansion',
    href: `${RUSTFS_WEB}/product/pool-expansion/`,
    items: [
      { key: 'hot', href: `${RUSTFS_WEB}/product/pool-expansion/#hot-expansion` },
      { key: 'cold', href: `${RUSTFS_WEB}/product/pool-expansion/#cold-expansion` },
    ],
  },
  {
    key: 'multiProtocol',
    href: `${RUSTFS_WEB}/product/multiple-protocol-access/`,
    items: [
      { key: 's3', href: `${RUSTFS_WEB}/product/multiple-protocol-access/#s3-api-compatibility` },
      { key: 'webdav', href: `${RUSTFS_WEB}/product/multiple-protocol-access/#webdav` },
      { key: 'swift', href: `${RUSTFS_WEB}/product/multiple-protocol-access/#swift-api` },
      { key: 'ftp', href: `${RUSTFS_WEB}/product/multiple-protocol-access/#ftp-ftps` },
      { key: 'mcp', href: `${RUSTFS_WEB}/product/multiple-protocol-access/#mcp` },
    ],
  },
  {
    key: 'rdma',
    href: `${RUSTFS_WEB}/product/rdma/`,
    items: [
      { key: 'httpsRdma', href: `${RUSTFS_WEB}/product/rdma/#s3-over-rdma` },
    ],
  },
  {
    key: 'dataManagement',
    href: `${RUSTFS_WEB}/product/data-management/`,
    items: [
      { key: 'migration', href: `${RUSTFS_WEB}/product/data-management/#on-demand-migration` },
      { key: 's3', href: `${RUSTFS_WEB}/product/data-management/#s3` },
      { key: 's3Tables', href: `${RUSTFS_WEB}/product/data-management/#s3-tables` },
      { key: 'kvBucket', href: `${RUSTFS_WEB}/product/data-management/#kv-bucket` },
    ],
  },
  {
    key: 'highAvailability',
    href: `${RUSTFS_WEB}/product/high-availability-scale/`,
    items: [
      { key: 'distributed', href: `${RUSTFS_WEB}/product/high-availability-scale/#distributed-deployment` },
      { key: 'ec', href: `${RUSTFS_WEB}/product/high-availability-scale/#ec-configuration` },
      { key: 'elastic', href: `${RUSTFS_WEB}/product/high-availability-scale/#elastic-scaling` },
      { key: 'healing', href: `${RUSTFS_WEB}/product/high-availability-scale/#node-healing` },
    ],
  },
  {
    key: 'securityCompliance',
    href: `${RUSTFS_WEB}/product/security-compliance/`,
    items: [
      { key: 'iam', href: `${RUSTFS_WEB}/product/security-compliance/#identity-and-access-management` },
      { key: 'encryption', href: `${RUSTFS_WEB}/product/security-compliance/#data-encryption` },
      { key: 'audit', href: `${RUSTFS_WEB}/product/security-compliance/#security-audit` },
      { key: 'auth', href: `${RUSTFS_WEB}/product/security-compliance/#authentication` },
      { key: 'mtls', href: `${RUSTFS_WEB}/product/security-compliance/#mtls` },
    ],
  },
  {
    key: 'operations',
    href: `${RUSTFS_WEB}/product/operational-observability/`,
    items: [
      { key: 'multiTenant', href: `${RUSTFS_WEB}/product/operational-observability/#multi-tenant-management` },
      { key: 'console', href: `${RUSTFS_WEB}/product/operational-observability/#console-operations` },
      { key: 'otel', href: `${RUSTFS_WEB}/product/operational-observability/#otel-support` },
      { key: 'insights', href: `${RUSTFS_WEB}/product/operational-observability/#cluster-insights` },
      { key: 'cli', href: `${RUSTFS_WEB}/product/operational-observability/#rustfs-client-cli` },
    ],
  },
];

const RESOURCE_NAV = [
  { key: 'ecCalculator', href: `${RUSTFS_WEB}/erasure-code-calculator/`, shortcut: true },
  { key: 'configGenerator', href: `${RUSTFS_WEB}/rustfs-config-generator/`, shortcut: true },
  { key: 'multiTenant', href: `${RUSTFS_WEB}/product/operational-observability/#multi-tenant-management`, shortcut: false },
  { key: 'documentation', href: 'https://docs.rustfs.com/en', shortcut: true, docs: true },
  { key: 'blog', href: `${RUSTFS_WEB}/blog/`, shortcut: false },
  { key: 'knowledgeCenter', href: `${RUSTFS_WEB}/knowledge-center/`, shortcut: false },
];

function docsHref() {
  return window.RFS_I18N && window.RFS_I18N.getLang() === 'zh'
    ? 'https://docs.rustfs.com/zh/'
    : 'https://docs.rustfs.com/en';
}

/* Real 33 cargo-fuzz targets maintained in github.com/rustfs/rustfs/tree/main/fuzz/fuzz_targets */
const FUZZ_TARGETS = [
  { name: 'fuzz_http1_etag', domain: 'protocol' },
  { name: 'fuzz_list_objects_v1_marker', domain: 'protocol' },
  { name: 'fuzz_s3_select_sql', domain: 'protocol' },
  { name: 'fuzz_s3_sigv4_and_xml', domain: 'protocol' },
  { name: 'notify_xml', domain: 'protocol' },
  { name: 's3_http_operation_attribution', domain: 'protocol' },
  { name: 'fuzz_iam_policy_eval', domain: 'auth' },
  { name: 'fuzz_kms_envelope', domain: 'auth' },
  { name: 'policy_ingress', domain: 'auth' },
  { name: 'sigv4_request', domain: 'auth' },
  { name: 'fuzz_bitrot_framing', domain: 'storage' },
  { name: 'fuzz_compression_stream', domain: 'storage' },
  { name: 'fuzz_erasure_range_decode', domain: 'storage' },
  { name: 'fuzz_multipart_checksum', domain: 'storage' },
  { name: 'fuzz_multipart_read_ranges', domain: 'storage' },
  { name: 'bucket_resync_status', domain: 'metadata' },
  { name: 'fuzz_filemeta_decode', domain: 'metadata' },
  { name: 'fuzz_filemeta_version_history', domain: 'metadata' },
  { name: 'local_metadata', domain: 'metadata' },
  { name: 'peer_ip_snapshot', domain: 'metadata' },
  { name: 'fuzz_delete_legacy_ambiguous', domain: 'lifecycle' },
  { name: 'fuzz_delete_log_record', domain: 'lifecycle' },
  { name: 'fuzz_delete_metadata_quorum', domain: 'lifecycle' },
  { name: 'fuzz_lifecycle_version_selection', domain: 'lifecycle' },
  { name: 'replication_expired_retention', domain: 'lifecycle' },
  { name: 'archive_extract', domain: 'security' },
  { name: 'bucket_validation', domain: 'security' },
  { name: 'bucket_validation_storage_api', domain: 'security' },
  { name: 'fuzz_extract_quota', domain: 'security' },
  { name: 'path_containment', domain: 'security' },
  { name: 'path_containment_storage_api', domain: 'security' },
  { name: 'admission_permit', domain: 'healing' },
  { name: 'heal_admission', domain: 'healing' },
];

const METRICS = {
  throughput: { key: 'throughput_mib', short: 'MiB/s', unit: 'MiB/s', higher: true, digits: 2 },
  objps: { key: 'obj_per_sec', short: 'obj/s', unit: 'obj/s', higher: true, digits: 2 },
  avg_ms: { key: 'avg_ms', short: 'Avg', unit: 'ms', higher: false, digits: 1 },
  p50_ms: { key: 'p50_ms', short: 'P50', unit: 'ms', higher: false, digits: 1 },
  p90_ms: { key: 'p90_ms', short: 'P90', unit: 'ms', higher: false, digits: 1 },
  p99_ms: { key: 'p99_ms', short: 'P99', unit: 'ms', higher: false, digits: 1 },
  ttfb_avg_ms: { key: 'ttfb_avg_ms', short: 'TTFB avg', unit: 'ms', higher: false, digits: 1 },
  ttfb_p99_ms: { key: 'ttfb_p99_ms', short: 'TTFB P99', unit: 'ms', higher: false, digits: 1 },
  get_avg_ms: { key: 'get_avg_ms', short: 'GET avg', unit: 'ms', higher: false, digits: 1 },
  put_avg_ms: { key: 'put_avg_ms', short: 'PUT avg', unit: 'ms', higher: false, digits: 1 },
};

const TREND_METRICS = {
  get: ['throughput', 'objps', 'avg_ms', 'p50_ms', 'p90_ms', 'p99_ms', 'ttfb_avg_ms', 'ttfb_p99_ms'],
  put: ['throughput', 'objps', 'avg_ms', 'p50_ms', 'p90_ms', 'p99_ms', 'ttfb_avg_ms', 'ttfb_p99_ms'],
  mixed: ['throughput', 'objps', 'get_avg_ms', 'put_avg_ms'],
};

const STANDARD_SETUP = {
  topology: '4 nodes × 4 drives',
  disk: '200 GB NVMe SSD',
  node: '4 cores · 8 GB RAM',
  ec: 'Default',
  method: 'GET / PUT / MIXED',
  concurrency: 64,
  tool: 'warp',
  duration: '5m',
};

const FONT_MONO = '"Geist Mono", ui-monospace, Menlo, monospace';
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const $ = id => document.getElementById(id);
const t = (key, vars) => (window.RFS_I18N ? window.RFS_I18N.t(key, vars) : key);

let reports = [];
let testResults = [];
let sbomReleases = [];
const charts = {};
let lastModalTrigger = null;
let lastPdfTrigger = null;

const state = {
  tab: 'performance',
  perfMode: 'report', // report | compare | trends
  op: { report: 'get', compare: 'get', trends: 'get' },
  kind: null,
  id: null,
  unit: 'mib',
  a: null,
  b: null,
  ref: null,
  metric: 'throughput',
  tMetric: 'throughput',
  tSize: null,
  jepsenDate: null,
  jepsenFilter: 'all',
  jepsenQuery: '',
  dstDate: null,
  dstFilter: 'all',
  dstQuery: '',
  autoCategory: 'ft', // ft | pf
  autoDate: null,
  autoFilter: 'all',
  autoShowAllRuns: false,
  fuzzDomain: 'all',
  fuzzQuery: '',
  pdfModalTab: 'trust',
  pdfReportId: null,
  pdfBaselineId: null,
  pdfOperation: null,
  pdfPreviousTitle: null,
};

/* ---------------- Boot ---------------- */

document.addEventListener('DOMContentLoaded', () => {
  if (window.RFS_I18N) window.RFS_I18N.initLang();
  bindChrome();
  applyStaticI18n();
  renderNavigationMenus();
  renderFooter();
  syncAgentModeLink();
  registerWebMcpTools();

  const fonts = document.fonts
    ? Promise.all([
      document.fonts.load('500 12px "Geist Mono"'),
      document.fonts.load('400 14px Geist'),
      document.fonts.load('600 14px Geist'),
    ]).catch(() => {})
    : Promise.resolve();

  Promise.all([fonts, loadData()]).then(([, ok]) => {
    $('load-state').hidden = true;
    if (!ok) {
      $('load-error').hidden = false;
      return;
    }
    $('suite-stage').hidden = false;
    bindViews();
    applyRoute();
    window.addEventListener('hashchange', applyRoute);
  });
});

async function loadData() {
  try {
    const [reportsRes, testRes, sbomRes] = await Promise.all([
      fetch('reports.json', { cache: 'no-cache' }),
      fetch('test-results.json', { cache: 'no-cache' }),
      fetch('sbom.json', { cache: 'no-cache' }).catch(() => null),
    ]);
    if (!reportsRes.ok) throw new Error(String(reportsRes.status));
    reports = (await reportsRes.json()).slice().sort(byDate);
    testResults = testRes.ok ? (await testRes.json()).slice().sort(byDate) : [];
    sbomReleases = sbomRes && sbomRes.ok ? ((await sbomRes.json()).releases || []) : [];
    return true;
  } catch {
    return false;
  }
}

/* ---------------- i18n Application ---------------- */

function applyStaticI18n() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute('content', t('meta.description'));
  $('skip-link').textContent = t('nav.skip');
  $('brand-home-link').setAttribute('aria-label', t('nav.homeAria'));
  $('main-nav').setAttribute('aria-label', t('nav.mainAria'));
  $('mobile-nav').setAttribute('aria-label', t('nav.mainAria'));
  $('lang-toggle').setAttribute('aria-label', t('nav.languageAria'));
  $('lang-menu').setAttribute('aria-label', t('nav.language'));
  const agentLink = $('agent-mode-link');
  if (agentLink) agentLink.setAttribute('aria-label', t('nav.agentModeAria'));
  $('pillar-tabs').setAttribute('aria-label', t('tabs.ariaLabel'));
  $('pdf-modal-close').setAttribute('aria-label', t('pdf.closeModal'));
  $('report-prev').setAttribute('aria-label', t('perf.olderReport'));
  $('report-next').setAttribute('aria-label', t('perf.newerReport'));
  $('compare-swap').setAttribute('aria-label', t('perf.swapAria'));
  $('report-unit').setAttribute('aria-label', t('perf.unitAria'));
  $('compare-metrics').setAttribute('aria-label', t('perf.metricAria'));
  $('version-copy').setAttribute('aria-label', t('perf.copyVersionAria'));
  $('jepsen-search').placeholder = t('jepsen.searchPlaceholder');
  $('fuzz-search').placeholder = t('fuzz.searchPlaceholder');
  $('dst-search').placeholder = t('dst.searchPlaceholder');

  const tabMap = {
    performance: 'tabs.performance.label',
    fuzz: 'tabs.fuzz.label',
    jepsen: 'tabs.jepsen.label',
    autotesting: 'tabs.autotesting.label',
    s3chaos: 'tabs.s3chaos.label',
    dst: 'tabs.dst.label',
    sbom: 'tabs.sbom.label',
  };
  for (const [id, key] of Object.entries(tabMap)) {
    const btn = $(`tab-${id}`);
    if (btn) {
      btn.textContent = t(key);
      btn.title = t(`tabs.${id}.summary`);
    }
  }
  $('hero-stat-nodes').textContent = t('hero.statNodesValue');
  $('hero-stat-drives').textContent = t('hero.statDrivesValue');
  $('hero-stat-pillars').textContent = t('hero.statPillarsValue');

  const loc = window.RFS_I18N.getLocale();
  $('lang-current').textContent = loc.shortCode;
  renderLangMenu();
  updateThemeButtonLabel();
}

function setLanguage(code) {
  window.RFS_I18N.setLang(code);
  applyStaticI18n();
  renderNavigationMenus();
  renderFooter();
  if (reports.length || testResults.length) render();
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('lang', code);
    history.replaceState(null, '', url.pathname + url.search + url.hash);
  } catch { /* ignore */ }
}

/* ---------------- Header Chrome, Mega-Menus, Language & Theme ---------------- */

let openMega = null;

function closePopovers() {
  openMega = null;
  ['product', 'resources'].forEach(name => {
    const btn = $(`nav-${name}-btn`);
    const panel = $(`mega-${name}`);
    if (btn) btn.setAttribute('aria-expanded', 'false');
    if (panel) panel.hidden = true;
  });
  const langBtn = $('lang-toggle');
  const langMenu = $('lang-menu');
  if (langBtn) langBtn.setAttribute('aria-expanded', 'false');
  if (langMenu) langMenu.hidden = true;
}

function updateThemeButtonLabel() {
  const mode = document.documentElement.dataset.theme || 'system';
  const modeLabel = t(`nav.theme.${mode}`);
  const toggle = $('theme-toggle');
  toggle.setAttribute('aria-label', t('nav.theme.aria', { mode: modeLabel }));
  toggle.title = t('nav.theme.title', { mode: modeLabel });
}

function renderLangMenu() {
  const cur = window.RFS_I18N.getLang();
  const locales = window.RFS_I18N.listLocales();
  $('lang-menu').innerHTML = locales.map(loc => `
    <button type="button" class="lang-option" role="menuitemradio" data-lang="${esc(loc.code)}" aria-checked="${loc.code === cur}">
      <span>${esc(loc.nativeName)}</span>
      <span class="lang-option-code">${esc(loc.code)}</span>
    </button>
  `).join('');
}

function renderNavigationMenus() {
  const resHref = r => (r.docs ? docsHref() : r.href);
  const shortcuts = RESOURCE_NAV.filter(r => r.shortcut).map(r => `
    <a href="${esc(resHref(r))}">
      <span>${esc(t(`nav.resourceItems.${r.key}.title`))}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true" width="14" height="14" style="fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:square;"><path d="M8 6h10v10M18 6L6 18"/></svg>
    </a>
  `).join('');

  $('mega-product-content').innerHTML = `
    <div class="mega-grid-4">
      ${PRODUCT_NAV.map(group => `
        <div class="mega-card">
          <a class="mega-card-head" href="${esc(group.href)}">${esc(t(`nav.productGroups.${group.key}.title`))}</a>
          <ul class="mega-list">
            ${group.items.map(item => `<li><a href="${esc(item.href)}">${esc(t(`nav.productGroups.${group.key}.items.${item.key}`))}</a></li>`).join('')}
          </ul>
        </div>
      `).join('')}
    </div>
    <div class="mega-shortcuts">
      <span class="mega-label mega-shortcuts-label"><span class="mega-shortcuts-sq" aria-hidden="true"></span>${esc(t('nav.toolsAndGuides'))}</span>
      ${shortcuts}
    </div>
  `;

  $('mega-resources-content').innerHTML = `
    <div class="mega-grid-3">
      ${RESOURCE_NAV.map(item => `
        <div class="mega-card">
          <a class="mega-card-head" href="${esc(resHref(item))}">${esc(t(`nav.resourceItems.${item.key}.title`))}</a>
          <p class="mega-card-desc">${esc(t(`nav.resourceItems.${item.key}.desc`))}</p>
        </div>
      `).join('')}
    </div>
  `;

  // Mobile Drawer
  const curLang = window.RFS_I18N.getLang();
  const locales = window.RFS_I18N.listLocales();
  $('mobile-nav').innerHTML = `
    <div class="mobile-section">
      <p class="mobile-section-title">${esc(t('nav.mobileLinks'))}</p>
      <div class="mobile-links">
        <a href="#performance" aria-current="page">${esc(t('nav.trust'))}</a>
        <a href="${RUSTFS_WEB}/integration/">${esc(t('nav.integrations'))}</a>
        <a href="${RUSTFS_WEB}/pricing/">${esc(t('nav.pricing'))}</a>
        <a href="https://github.com/rustfs/rustfs" target="_blank" rel="noopener noreferrer">${esc(t('nav.github'))}</a>
      </div>
      <div class="mobile-cta-row">
        <a class="btn btn-primary" href="${RUSTFS_WEB}/download/">${esc(t('nav.download'))}</a>
        <button type="button" class="btn btn-outline" id="mobile-pdf-btn">${esc(t('hero.downloadPdf'))}</button>
      </div>
    </div>
    <div class="mobile-section">
      <p class="mobile-section-title">${esc(t('nav.product'))}</p>
      <div class="mobile-links">
        ${PRODUCT_NAV.map(g => `<a href="${esc(g.href)}">${esc(t(`nav.productGroups.${g.key}.title`))}</a>`).join('')}
      </div>
    </div>
    <div class="mobile-section">
      <p class="mobile-section-title">${esc(t('nav.resources'))}</p>
      <div class="mobile-links">
        ${RESOURCE_NAV.map(r => `<a href="${esc(resHref(r))}">${esc(t(`nav.resourceItems.${r.key}.title`))}</a>`).join('')}
      </div>
    </div>
    <div class="mobile-section">
      <p class="mobile-section-title">${esc(t('nav.language'))}</p>
      <div class="mobile-lang-grid">
        ${locales.map(l => `<button type="button" class="mobile-lang-btn" data-mobile-lang="${esc(l.code)}" aria-checked="${l.code === curLang}">${esc(l.nativeName)}</button>`).join('')}
      </div>
    </div>
  `;
}

function renderFooter() {
  const productLinks = [
    { label: t('nav.productGroups.replication.title'), href: `${RUSTFS_WEB}/product/replication/` },
    { label: t('nav.productGroups.multiProtocol.items.s3'), href: `${RUSTFS_WEB}/product/multiple-protocol-access/#s3-api-compatibility` },
    { label: t('nav.productGroups.dataManagement.items.s3Tables'), href: `${RUSTFS_WEB}/product/data-management/#s3-tables` },
    { label: t('nav.productGroups.poolExpansion.title'), href: `${RUSTFS_WEB}/product/pool-expansion/` },
    { label: t('nav.productGroups.rdma.title'), href: `${RUSTFS_WEB}/product/rdma/` },
    { label: t('nav.productGroups.highAvailability.title'), href: `${RUSTFS_WEB}/product/high-availability-scale/` },
    { label: t('nav.productGroups.securityCompliance.title'), href: `${RUSTFS_WEB}/product/security-compliance/` },
    { label: t('nav.productGroups.operations.title'), href: `${RUSTFS_WEB}/product/operational-observability/` },
  ];
  const resourceLinks = [
    { label: t('nav.download'), href: `${RUSTFS_WEB}/download/` },
    { label: t('nav.resourceItems.documentation.title'), href: docsHref() },
    { label: t('nav.resourceItems.ecCalculator.title'), href: `${RUSTFS_WEB}/erasure-code-calculator/` },
    { label: t('nav.resourceItems.configGenerator.title'), href: `${RUSTFS_WEB}/rustfs-config-generator/` },
    { label: t('nav.resourceItems.blog.title'), href: `${RUSTFS_WEB}/blog/` },
    { label: t('nav.resourceItems.knowledgeCenter.title'), href: `${RUSTFS_WEB}/knowledge-center/` },
  ];
  const companyLinks = [
    { label: t('footer.companyLinks.about'), href: `${RUSTFS_WEB}/about/` },
    { label: t('footer.companyLinks.legal'), href: 'https://github.com/rustfs/rustfs/blob/main/LICENSE' },
    { label: t('footer.companyLinks.privacy'), href: `${RUSTFS_WEB}/privacy-policy/` },
    { label: t('footer.companyLinks.cookie'), href: `${RUSTFS_WEB}/cookie-policy/` },
    { label: t('footer.companyLinks.contact'), href: `${RUSTFS_WEB}/contact-us/` },
  ];

  $('footer-grid').innerHTML = `
    <div class="footer-brand">
      <a class="brand-home" href="${RUSTFS_WEB}/" aria-label="${esc(t('nav.homeAria'))}">
        <img class="logo logo-light" src="assets/logo/rustfs-wordmark.svg" alt="" width="118" height="20">
        <img class="logo logo-dark" src="assets/logo/rustfs-wordmark-white.svg" alt="" width="118" height="20">
      </a>
      <p>${esc(t('footer.tagline'))}</p>
      <svg class="stripe" viewBox="0 0 91.2 12" width="91" height="12" role="img" aria-label="${esc(t('footer.stripeAria'))}">
        <rect x="0" y="0" width="12" height="12" class="d"/>
        <rect x="15.84" y="0" width="12" height="12" class="d"/>
        <rect x="31.68" y="0" width="12" height="12" class="d"/>
        <rect x="47.52" y="0" width="12" height="12" class="d"/>
        <rect x="63.36" y="0" width="12" height="12" class="p"/>
        <rect x="79.2" y="0" width="12" height="12" class="p"/>
      </svg>
      <div class="footer-contact">
        <a href="mailto:hello@rustfs.com">${esc(t('footer.emailLabel'))}</a>
        <span>${esc(t('footer.address'))}</span>
      </div>
    </div>
    <nav aria-labelledby="f-trust">
      <h2 id="f-trust">${esc(t('footer.colTrust'))}</h2>
      <a href="#performance">${esc(t('footer.trustLinks.performance'))}</a>
      <a href="#fuzz">${esc(t('footer.trustLinks.fuzz'))}</a>
      <a href="#jepsen">${esc(t('footer.trustLinks.jepsen'))}</a>
      <a href="#autotesting">${esc(t('footer.trustLinks.autotesting'))}</a>
      <a href="#s3chaos">${esc(t('footer.trustLinks.s3chaos'))}</a>
      <a href="#dst">${esc(t('footer.trustLinks.dst'))}</a>
      <a href="#sbom">${esc(t('footer.trustLinks.sbom'))}</a>
      <a href="${REPO}/tree/main/reports" target="_blank" rel="noopener noreferrer">${esc(t('footer.trustLinks.rawReports'))}</a>
      <a href="${esc(agentModeHref())}">${esc(t('footer.trustLinks.agentView'))}</a>
      <a href="llms.txt">${esc(t('footer.trustLinks.llmsTxt'))}</a>
      <button type="button" class="footer-link-btn" id="footer-pdf-link">${esc(t('footer.trustLinks.downloadPdf'))}</button>
    </nav>
    <nav aria-labelledby="f-product">
      <h2 id="f-product">${esc(t('footer.colProduct'))}</h2>
      ${productLinks.map(l => `<a href="${esc(l.href)}">${esc(l.label)}</a>`).join('')}
    </nav>
    <nav aria-labelledby="f-resources">
      <h2 id="f-resources">${esc(t('footer.colResources'))}</h2>
      ${resourceLinks.map(l => `<a href="${esc(l.href)}">${esc(l.label)}</a>`).join('')}
    </nav>
    <nav aria-labelledby="f-company">
      <h2 id="f-company">${esc(t('footer.colCompany'))}</h2>
      ${companyLinks.map(l => `<a href="${esc(l.href)}">${esc(l.label)}</a>`).join('')}
    </nav>
  `;
  $('footer-copyright').textContent = t('footer.copyright');
  $('footer-disclaimer').textContent = t('footer.disclaimer');
  const fPdf = $('footer-pdf-link');
  if (fPdf) fPdf.addEventListener('click', () => openPdfModal('trust'));
}

function bindChrome() {
  const root = document.documentElement;
  const toggle = $('theme-toggle');
  const media = window.matchMedia('(prefers-color-scheme: dark)');

  const applyTheme = mode => {
    root.dataset.theme = mode;
    root.classList.toggle('dark', mode === 'dark' || (mode === 'system' && media.matches));
    updateThemeButtonLabel();
    if (reports.length || testResults.length) render();
  };
  toggle.addEventListener('click', () => {
    const next = root.classList.contains('dark') ? 'light' : 'dark';
    try { localStorage.setItem('rfs-theme', next); } catch { /* private mode */ }
    applyTheme(next);
  });
  media.addEventListener('change', () => {
    if ((root.dataset.theme || 'system') === 'system') applyTheme('system');
  });
  applyTheme(root.dataset.theme || 'system');

  // Desktop Mega Popovers
  ['product', 'resources'].forEach(name => {
    const btn = $(`nav-${name}-btn`);
    const panel = $(`mega-${name}`);
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const willOpen = openMega !== name;
      closePopovers();
      if (willOpen) {
        openMega = name;
        btn.setAttribute('aria-expanded', 'true');
        panel.hidden = false;
      }
    });
  });

  // Language switcher (with keyboard Arrow/Home/End navigation)
  const langBtn = $('lang-toggle');
  const langMenu = $('lang-menu');
  langBtn.addEventListener('click', e => {
    e.stopPropagation();
    const willOpen = langMenu.hidden;
    closePopovers();
    if (willOpen) {
      langBtn.setAttribute('aria-expanded', 'true');
      langMenu.hidden = false;
      const activeOpt = langMenu.querySelector('[aria-checked="true"]') || langMenu.querySelector('button[data-lang]');
      if (activeOpt) activeOpt.focus();
    }
  });
  langMenu.addEventListener('click', e => {
    const opt = e.target.closest('button[data-lang]');
    if (!opt) return;
    closePopovers();
    setLanguage(opt.dataset.lang);
    langBtn.focus();
  });
  langMenu.addEventListener('keydown', e => {
    const opts = [...langMenu.querySelectorAll('button[data-lang]')];
    const i = opts.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const next = e.key === 'Home' ? 0
        : e.key === 'End' ? opts.length - 1
          : (i + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length;
      opts[next]?.focus();
    } else if (e.key === 'Tab') {
      closePopovers();
    }
  });

  const trustLink = $('nav-trust-link');
  if (trustLink) {
    trustLink.addEventListener('click', e => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    });
  }

  // Outside click closes popovers
  document.addEventListener('click', e => {
    if (!e.target.closest('#site-header')) closePopovers();
  });

  // Mobile menu
  const menuBtn = $('menu-toggle');
  const mobileNav = $('mobile-nav');
  const setMenu = open => {
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? t('nav.closeMenu') : t('nav.openMenu'));
    mobileNav.hidden = !open;
  };
  menuBtn.addEventListener('click', () => {
    closePopovers();
    setMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
  });
  mobileNav.addEventListener('click', e => {
    const langOpt = e.target.closest('button[data-mobile-lang]');
    if (langOpt) {
      setLanguage(langOpt.dataset.mobileLang);
      setMenu(false);
      return;
    }
    if (e.target.closest('#mobile-pdf-btn')) {
      setMenu(false);
      openPdfModal('trust');
      return;
    }
    if (e.target.closest('a')) setMenu(false);
  });
  window.matchMedia('(min-width: 1024px)').addEventListener('change', e => {
    if (e.matches) setMenu(false);
  });

  // Escape & Modal Focus Trap
  document.addEventListener('keydown', e => {
    if (!$('pdf-modal').hidden && e.key === 'Tab') {
      const box = $('pdf-modal').querySelector('.modal-box');
      const focusables = [...box.querySelectorAll('a[href], button:not(:disabled), select:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])')]
        .filter(el => el.offsetParent !== null);
      if (focusables.length) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }
    if (e.key !== 'Escape') return;
    if (!$('pdf-modal').hidden) {
      closePdfModal();
      return;
    }
    if (document.body.classList.contains('pdf-exporting')) {
      closePdfExport();
      return;
    }
    if (openMega || !$('lang-menu').hidden) {
      const wasLang = !$('lang-menu').hidden;
      closePopovers();
      if (wasLang) langBtn.focus();
      return;
    }
    if (!mobileNav.hidden) {
      setMenu(false);
      menuBtn.focus();
    }
  });

  // PDF Modal buttons
  $('hero-pdf-btn').addEventListener('click', () => openPdfModal('trust'));
  $('perf-pdf-btn').addEventListener('click', () => openPdfModal('compare'));
  $('pdf-modal-close').addEventListener('click', closePdfModal);
  $('pdf-modal').addEventListener('click', e => {
    if (e.target === $('pdf-modal')) closePdfModal();
  });
  $('pdf-modal-tabs').addEventListener('click', e => {
    const btn = e.target.closest('button[data-pdf-tab]');
    if (!btn) return;
    setPdfModalTab(btn.dataset.pdfTab);
  });
}

/* ---------------- Controls & Event Bindings ---------------- */

function bindViews() {
  // Primary 5-tab strip
  $('pillar-tabs').addEventListener('click', e => {
    const btn = e.target.closest('button[data-tab]');
    if (!btn) return;
    state.tab = btn.dataset.tab;
    commit();
  });

  // Jepsen controls
  $('jepsen-date').addEventListener('change', e => { state.jepsenDate = e.target.value; commit(); });
  $('jepsen-filter').addEventListener('click', e => {
    const btn = e.target.closest('button[data-filter]');
    if (!btn) return;
    state.jepsenFilter = btn.dataset.filter;
    renderJepsen();
  });
  $('jepsen-search').addEventListener('input', e => {
    state.jepsenQuery = e.target.value.trim().toLowerCase();
    renderJepsen();
  });

  // Performance mode & controls
  $('perf-mode').addEventListener('click', e => {
    const btn = e.target.closest('button[data-mode]');
    if (!btn) return;
    state.perfMode = btn.dataset.mode;
    commit();
  });
  $('report-kind').addEventListener('click', e => {
    const btn = e.target.closest('button[data-kind]');
    if (!btn || btn.disabled) return;
    state.kind = btn.dataset.kind;
    state.id = latestOf(state.kind)?.id || null;
    commit();
  });
  $('report-select').addEventListener('change', e => { state.id = e.target.value; commit(); });
  $('report-prev').addEventListener('click', () => stepReport(-1));
  $('report-next').addEventListener('click', () => stepReport(1));
  $('report-unit').addEventListener('click', e => {
    const btn = e.target.closest('button[data-unit]');
    if (!btn) return;
    state.unit = btn.dataset.unit;
    commit();
  });
  $('version-copy').addEventListener('click', () => {
    const report = reports.find(r => r.id === state.id);
    if (report?.version) copyCommandText('version-copy', report.version);
  });
  $('s3chaos-copy').addEventListener('click', () => {
    copyCommandText(
      's3chaos-copy',
      "git clone https://github.com/rustfs/s3chaos.git && cd s3chaos && make install\ns3chaos init --kind fault --target lab --context '<kube-context>' --storage-class '<StorageClass>' --image 'rustfs/rustfs:latest'\ns3chaos validate fault smoke\ns3chaos run fault --target lab --suite smoke",
    );
  });
  $('fuzz-copy').addEventListener('click', () => {
    copyCommandText('fuzz-copy', 'cargo install cargo-fuzz && rustup toolchain install nightly\ncd fuzz && cargo +nightly fuzz list\ncargo +nightly fuzz run fuzz_s3_sigv4_and_xml -- -max_total_time=300');
  });

  // Compare
  $('compare-a').addEventListener('change', e => { state.a = e.target.value; commit(); });
  $('compare-b').addEventListener('change', e => { state.b = e.target.value; commit(); });
  $('compare-ref').addEventListener('change', e => { state.ref = e.target.value; commit(); });
  $('compare-swap').addEventListener('click', () => { [state.a, state.b] = [state.b, state.a]; commit(); });
  $('compare-metrics').addEventListener('click', e => {
    const btn = e.target.closest('button[data-metric]');
    if (!btn || btn.disabled) return;
    state.metric = btn.dataset.metric;
    commit();
  });

  // Trends
  $('trend-metric').addEventListener('change', e => { state.tMetric = e.target.value; commit(); });
  $('trend-size').addEventListener('change', e => { state.tSize = e.target.value; commit(); });

  // Performance operation tabs
  [['report-ops', 'report'], ['compare-ops', 'compare'], ['trend-ops', 'trends']].forEach(([id, key]) => {
    $(id).addEventListener('click', e => {
      const btn = e.target.closest('button[data-op]');
      if (!btn || btn.disabled) return;
      state.op[key] = btn.dataset.op;
      commit();
    });
  });

  // DST controls
  $('dst-date').addEventListener('change', e => { state.dstDate = e.target.value; commit(); });
  $('dst-filter').addEventListener('click', e => {
    const btn = e.target.closest('button[data-filter]');
    if (!btn) return;
    state.dstFilter = btn.dataset.filter;
    renderDst();
  });
  $('dst-search').addEventListener('input', e => {
    state.dstQuery = e.target.value.trim().toLowerCase();
    renderDst();
  });

  // Auto-testing controls
  $('auto-lane').addEventListener('click', e => {
    const btn = e.target.closest('button[data-category]');
    if (!btn) return;
    state.autoCategory = btn.dataset.category;
    state.autoDate = null;
    state.autoShowAllRuns = false;
    commit();
  });
  $('auto-date').addEventListener('change', e => {
    state.autoDate = e.target.value;
    state.autoShowAllRuns = false;
    commit();
  });
  $('auto-filter').addEventListener('click', e => {
    const btn = e.target.closest('button[data-filter]');
    if (!btn) return;
    state.autoFilter = btn.dataset.filter;
    renderAutoTesting();
  });
  $('auto-runs-toggle').addEventListener('click', () => {
    state.autoShowAllRuns = !state.autoShowAllRuns;
    renderAutoTesting();
  });

  // Fuzz controls
  $('fuzz-domain').addEventListener('change', e => { state.fuzzDomain = e.target.value; renderFuzz(); });
  $('fuzz-search').addEventListener('input', e => {
    state.fuzzQuery = e.target.value.trim().toLowerCase();
    renderFuzz();
  });

  // PDF controls
  $('pdf-report-select').addEventListener('change', e => {
    state.pdfReportId = e.target.value;
    renderPdfExportControls();
  });
  $('pdf-baseline-select').addEventListener('change', e => { state.pdfBaselineId = e.target.value || null; });
  $('pdf-operation-select').addEventListener('change', e => { state.pdfOperation = e.target.value; });
  $('pdf-export-button').addEventListener('click', exportComparePdf);
  $('pdf-trust-preview-btn').addEventListener('click', exportTrustPdfPreview);
  $('pdf-export-close').addEventListener('click', closePdfExport);
  $('pdf-export-print').addEventListener('click', () => window.print());
  window.addEventListener('afterprint', closePdfExport);

  // Keyboard navigation across all tablists & radiogroups (RTL-aware)
  document.querySelectorAll('[role="tablist"], [role="radiogroup"]').forEach(group => {
    group.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const items = [...group.querySelectorAll('button:not(:disabled)')];
      const i = items.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      const rtl = document.documentElement.dir === 'rtl';
      const step = e.key === 'ArrowRight' ? (rtl ? -1 : 1) : (rtl ? 1 : -1);
      const next = e.key === 'Home' ? 0
        : e.key === 'End' ? items.length - 1
          : (i + step + items.length) % items.length;
      items[next].click();
      const sel = items[next].dataset;
      const attr = Object.keys(sel)[0];
      const again = attr ? group.querySelector(`button[data-${attr}="${sel[attr]}"]`) : null;
      (again || items[next]).focus();
    });
  });
}

function stepReport(dir) {
  const list = reportsOf(state.kind);
  const i = list.findIndex(r => r.id === state.id);
  const next = list[i + dir];
  if (next) { state.id = next.id; commit(); }
}

/* ---------------- Routing (6-Tab + Legacy Hash Aliases) ---------------- */

function applyRoute() {
  const raw = (location.hash || '#performance').slice(1);
  const [rawName, query] = raw.split('?');
  const name = (rawName || 'performance').toLowerCase();
  const p = new URLSearchParams(query || '');

  // Optional ?lang= in hash
  if (p.get('lang') && window.RFS_I18N) {
    const norm = window.RFS_I18N.normalizeLang(p.get('lang'));
    if (norm && norm !== window.RFS_I18N.getLang()) {
      window.RFS_I18N.setLang(norm);
      applyStaticI18n();
      renderNavigationMenus();
      renderFooter();
    }
  }

  // Map primary + legacy hashes
  if (name === 'performance' || name === 'report' || name === 'compare' || name === 'trends') {
    state.tab = 'performance';
    if (name === 'compare' || name === 'trends' || name === 'report') state.perfMode = name;
    else if (['report', 'compare', 'trends'].includes(p.get('mode'))) state.perfMode = p.get('mode');
    const op = p.get('op');
    if (OPS.includes(op)) state.op[state.perfMode] = op;
    if (state.perfMode === 'report') {
      const byId = p.get('id') && reports.find(r => r.id === p.get('id'));
      if (byId) { state.kind = byId.kind; state.id = byId.id; }
      else if (['nightly', 'snapshot', 'minio'].includes(p.get('kind'))) { state.kind = p.get('kind'); state.id = null; }
      if (['mib', 'obj'].includes(p.get('unit'))) state.unit = p.get('unit');
    } else if (state.perfMode === 'compare') {
      if (p.has('a')) state.a = p.get('a');
      if (p.has('b')) state.b = p.get('b');
      if (p.has('ref')) state.ref = p.get('ref');
      if (['throughput', 'objps', 'p50_ms', 'p99_ms'].includes(p.get('metric'))) state.metric = p.get('metric');
    } else if (state.perfMode === 'trends') {
      if (METRICS[p.get('metric')]) state.tMetric = p.get('metric');
      if (p.get('size')) state.tSize = p.get('size');
    }
  } else if (name === 'fuzz' || name === 'security') {
    state.tab = 'fuzz';
  } else if (name === 'jepsen' || name === 'jespen') {
    state.tab = 'jepsen';
    if (p.get('date')) state.jepsenDate = p.get('date');
  } else if (name === 'autotesting' || name === 'auto-testing' || name === 'tests' || name === 'smoke-testing') {
    state.tab = 'autotesting';
    if (['ft', 'pf'].includes(p.get('category'))) state.autoCategory = p.get('category');
    if (p.get('date')) state.autoDate = p.get('date');
  } else if (name === 'dst' || ((name === 's3chaos' || name === 's3-chaos') && p.get('track') === 'dst')) {
    state.tab = 'dst';
    if (p.get('date')) state.dstDate = p.get('date');
  } else if (name === 's3chaos' || name === 's3-chaos' || name === 'chaos') {
    state.tab = 's3chaos';
  } else if (name === 'sbom') {
    state.tab = 'sbom';
  } else {
    state.tab = 'performance';
  }

  render();
}

function writeHash() {
  const p = new URLSearchParams();
  let next = `#${state.tab}`;
  if (state.tab === 'jepsen') {
    if (state.jepsenDate) p.set('date', state.jepsenDate);
  } else if (state.tab === 'performance') {
    p.set('mode', state.perfMode);
    p.set('op', state.op[state.perfMode]);
    if (state.perfMode === 'report') {
      if (state.kind) p.set('kind', state.kind);
      if (state.id) p.set('id', state.id);
      if (state.unit !== 'mib') p.set('unit', state.unit);
    } else if (state.perfMode === 'compare') {
      if (state.a) p.set('a', state.a);
      if (state.b) p.set('b', state.b);
      p.set('ref', state.ref || '');
      p.set('metric', state.metric);
    } else if (state.perfMode === 'trends') {
      p.set('metric', state.tMetric);
      if (state.tSize) p.set('size', state.tSize);
    }
  } else if (state.tab === 'dst') {
    if (state.dstDate) p.set('date', state.dstDate);
  } else if (state.tab === 'autotesting') {
    p.set('category', state.autoCategory);
    if (state.autoDate) p.set('date', state.autoDate);
  }
  const qs = p.toString();
  if (qs) next += `?${qs}`;
  if (location.hash !== next) history.replaceState(null, '', next);
}

function agentModeHref() {
  const hash = location.hash || `#${state.tab || 'jepsen'}`;
  const lang = window.RFS_I18N ? window.RFS_I18N.getLang() : 'en';
  return `agent/?from=${encodeURIComponent('/' + hash)}&lang=${encodeURIComponent(lang)}`;
}

function syncAgentModeLink() {
  const link = $('agent-mode-link');
  if (link) link.href = agentModeHref();
}

function registerWebMcpTools() {
  const ctx =
    (typeof document !== 'undefined' && document.modelContext) ||
    (typeof navigator !== 'undefined' && navigator.modelContext) ||
    null;
  if (!ctx || typeof ctx.registerTool !== 'function') {
    return;
  }
  const asMcpResult = payload => ({
    content: [
      {
        type: 'text',
        text: typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2),
      },
    ],
  });
  try {
    ctx.registerTool({
      name: 'get_trust_summary',
      description: 'Return the compact machine-readable RustFS Trust Center verification summary JSON (benchmarks, Jepsen, DST, Auto-testing, and Fuzz).',
      inputSchema: { type: 'object', properties: {} },
      async execute() {
        const res = await fetch('api/v1/summary.json');
        const data = res.ok ? await res.json() : { error: 'Summary unavailable' };
        return asMcpResult(data);
      },
    });
    ctx.registerTool({
      name: 'get_pillar_markdown',
      description: 'Fetch clean Markdown evidence for a specific RustFS Trust Center pillar: summary, benchmarks, jepsen, dst, autotesting, or fuzz.',
      inputSchema: {
        type: 'object',
        properties: {
          pillar: { type: 'string', enum: ['summary', 'benchmarks', 'jepsen', 'dst', 'autotesting', 'fuzz'] },
        },
      },
      async execute(args) {
        const map = {
          summary: 'index.md',
          benchmarks: 'benchmarks/latest.md',
          jepsen: 'jepsen/latest.md',
          dst: 'dst/latest.md',
          autotesting: 'autotesting/latest.md',
          fuzz: 'fuzz/index.md',
        };
        const targetPath = map[(args && args.pillar) || 'summary'] || 'index.md';
        const res = await fetch(targetPath);
        return asMcpResult(res.ok ? await res.text() : `Unavailable: ${targetPath}`);
      },
    });
  } catch { /* ignore unsupported browser runtimes */ }
}

function commit() {
  render();
  writeHash();
  syncAgentModeLink();
}

function render() {
  // Update 7-tab selection
  TABS.forEach(tab => {
    const btn = $(`tab-${tab}`);
    const panel = $(`panel-${tab}`);
    const active = tab === state.tab;
    if (btn) {
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
      if (active && typeof btn.scrollIntoView === 'function') {
        btn.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      }
    }
    if (panel) panel.hidden = !active;
  });

  const tabTitle = t(`tabs.${state.tab}.label`);
  document.title = t('meta.titleWithTab', { tab: tabTitle });
  syncAgentModeLink();

  if (state.tab === 'performance') renderPerformance();
  else if (state.tab === 'fuzz') renderFuzz();
  else if (state.tab === 'jepsen') renderJepsen();
  else if (state.tab === 'autotesting') renderAutoTesting();
  else if (state.tab === 's3chaos') renderS3Chaos();
  else if (state.tab === 'dst') renderDst();
  else if (state.tab === 'sbom') renderSbom();

  window.RFSAnalytics?.viewReport(state.tab === 'performance' ? state.perfMode : state.tab);
}

/* ---------------- Data & Formatting Helpers ---------------- */

function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1; }
function reportsOf(kind) { return reports.filter(r => r.kind === kind); }
function latestOf(kind) { const list = reportsOf(kind); return list[list.length - 1]; }
function nightlies() { return reports.filter(r => r.kind === 'nightly' && isDate(r.date)); }
function isDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s); }
function rowsOf(report, op) { return (report && report[op]) || []; }
function rowAt(report, op, size) { return rowsOf(report, op).find(r => r.size === size) || null; }
function val(row, metricId) {
  if (!row) return null;
  const v = row[METRICS[metricId].key];
  return v == null ? null : v;
}
function valueAt(report, op, size, metricId) { return val(rowAt(report, op, size), metricId); }
function kindLabel(kind, long) {
  return t(`perf.kinds.${kind}${long ? 'Long' : ''}`);
}
function metricName(id) { return t(`perf.metrics.${id}`); }
function metricShort(id) { return t(`perf.metricsShort.${id}`); }

function calendar(from, to) {
  const out = [];
  const end = Date.parse(`${to}T00:00:00Z`);
  for (let ms = Date.parse(`${from}T00:00:00Z`); ms <= end && out.length < 3660; ms += 86400000) {
    out.push(new Date(ms).toISOString().slice(0, 10));
  }
  return out;
}

function sizeBytes(label) {
  const m = String(label).match(/(\d+(?:\.\d+)?)\s*(KiB|MiB|GiB)/i);
  if (!m) return Number.MAX_SAFE_INTEGER;
  const mul = { kib: 1024, mib: 1024 ** 2, gib: 1024 ** 3 }[m[2].toLowerCase()];
  return parseFloat(m[1]) * mul;
}
function sizeCompare(a, b) { return sizeBytes(a) - sizeBytes(b); }
function unionSizes(...lists) {
  const set = new Set();
  lists.forEach(rows => rows.forEach(r => set.add(r.size)));
  return [...set].sort(sizeCompare);
}
function sizeText(s) { return String(s).replace(/^(\d+(?:\.\d+)?)\s*(KiB|MiB|GiB)/i, '$1 $2'); }
function headlineSize(sizes) {
  if (sizes.includes('1MiB')) return '1MiB';
  return sizes[Math.floor((sizes.length - 1) / 2)] || null;
}
function columnHead(letter, report) {
  const stamp = shortLabel(report);
  return stamp ? `${letter} <span class="u">(${esc(stamp)})</span>` : letter;
}
function sourceUrl(r) { return `${REPO}/blob/main/reports/${encodeURIComponent(r.id)}.md`; }
function safeGithub(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === 'github.com' ? u.href : null;
  } catch { return null; }
}
function safeExternalHref(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch { return null; }
}

function numLocale() {
  const code = window.RFS_I18N ? window.RFS_I18N.getLang() : 'en';
  return ({
    en: 'en-US',
    zh: 'zh-CN',
    ja: 'ja-JP',
    ko: 'ko-KR',
    fr: 'fr-FR',
    de: 'de-DE',
    es: 'es-ES',
    ar: 'en-US',
  }[code] || 'en-US');
}
function opMetricStr(op, metricId) {
  return t('perf.opMetric', { op: op.toUpperCase(), metric: metricName(metricId) });
}
function opMetricSizedStr(op, metricId, size) {
  return t('perf.opMetricSized', { op: op.toUpperCase(), metric: metricName(metricId), size: sizeText(size) });
}
function pct(from, to) {
  if (from == null || to == null || from === 0) return null;
  return ((to - from) / from) * 100;
}
function fmt(v, digits) {
  if (v == null || Number.isNaN(v)) return '—';
  return Number(v).toLocaleString(numLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
function fmtAuto(v) {
  if (v == null || Number.isNaN(v)) return '—';
  const a = Math.abs(v);
  return fmt(v, a >= 1000 ? 0 : a >= 10 ? 1 : 2);
}
function fmtTick(v) {
  const a = Math.abs(v);
  if (a >= 1e6) return `${fmt(v / 1e6, a % 1e6 ? 1 : 0)}M`;
  if (a >= 1e4) return `${fmt(v / 1e3, 0)}k`;
  return Number(v).toLocaleString(numLocale(), { maximumFractionDigits: 2 });
}
function fmtCompact(v) {
  if (v == null) return '';
  const a = Math.abs(v);
  if (a >= 1e6) return `${fmt(v / 1e6, a >= 1e7 ? 0 : 1)}M`;
  if (a >= 1e3) return `${fmt(v / 1e3, a >= 1e4 ? 0 : 1)}k`;
  if (a >= 100) return fmt(v, 0);
  if (a >= 10) return fmt(v, 1);
  return fmt(v, 2);
}
function fmtCell(v, digits) { return v == null ? '<span class="dim">—</span>' : esc(fmt(v, digits)); }
function fmtBytes(n) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  const v = Number(n);
  if (v >= 1048576) return `${fmt(v / 1048576, 1)} MiB`;
  if (v >= 1024) return `${fmt(v / 1024, 1)} KiB`;
  return `${fmt(v, 0)} B`;
}
function deltaInfo(d, higher) {
  if (d == null) return { cls: 'flat', text: '—', word: null };
  const cls = Math.abs(d) <= 1 ? 'flat' : (d > 0) === higher ? 'up' : 'down';
  const arrow = Math.abs(d) <= 1 ? '' : d > 0 ? '↑ ' : '↓ ';
  const text = `${arrow}${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmt(Math.abs(d), 1)}%`;
  const word = cls === 'flat' ? t('perf.wordUnchanged') : cls === 'up' ? t('perf.wordBetter') : t('perf.wordWorse');
  return { cls, text, word };
}
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
const BIDI_TOKEN_RE = /(?<![\w.])(\d{4}-\d{2}-\d{2}(?:\s*[–-]\s*\d{4}-\d{2}-\d{2})?|[+\-−±]?\d[\d,.\u202F\u00A0]*(?:\s*(?:%|KiB\/s|MiB\/s|GiB\/s|KiB|MiB|GiB|obj\/s|ms|s|m))(?![\w/]))/g;
function headline(text) {
  return esc(text).replace(BIDI_TOKEN_RE, '<span class="ltr-inline nowrap" dir="ltr">$1</span>');
}
function lbl(text) {
  return esc(text).replace(/([+\-−±]?\d[\d,.\u202F\u00A0]*\s*(?:%|KiB\/s|MiB\/s|GiB\/s|KiB|MiB|GiB|obj\/s|ms|s|m)(?![\w/])|MiB\/s|obj\/s|\bms\b)/g, '<span class="u" dir="ltr">$1</span>');
}
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function ltr(s) {
  return `<span class="ltr-inline" dir="ltr">${esc(s)}</span>`;
}
function isolateIsoDates(htmlStr) {
  return String(htmlStr).replace(BIDI_TOKEN_RE, '<span class="ltr-inline nowrap" dir="ltr">$1</span>');
}
function statusBadge(status) {
  const code = String(status || 'UNKNOWN').toUpperCase();
  const label = t(`common.status.${code}`) || code;
  return `<span class="test-status test-status-${esc(code.toLowerCase())}">${esc(label)}</span>`;
}

function setRadios(groupId, attr, value) {
  const group = $(groupId);
  if (!group) return;
  group.querySelectorAll(`button[data-${attr}]`).forEach(btn => {
    const on = btn.dataset[attr] === value;
    btn.setAttribute('aria-checked', String(on));
    btn.tabIndex = on ? 0 : -1;
  });
}

function tile({ label, value, unit, foot, key, missing }) {
  return `<article class="tile${missing ? ' is-missing' : ''}">
    <p class="tile-label">${key ? `<i class="key" style="background:${key}" aria-hidden="true"></i>` : ''}<span>${lbl(label)}</span></p>
    <p class="tile-value"><b>${value}</b>${unit ? `<span class="unit">${esc(unit)}</span>` : ''}</p>
    ${foot ? `<p class="tile-foot">${isolateIsoDates(foot)}</p>` : ''}
  </article>`;
}

function emptyState({ title, text, href, action }) {
  const cells = [];
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 8; x++) cells.push(`<rect x="${x * 13 + 0.5}" y="${y * 13 + 0.5}" width="10" height="10"/>`);
  }
  return `<div class="empty">
    <svg viewBox="0 0 102 37" width="102" height="37" aria-hidden="true">${cells.join('')}</svg>
    <h2>${esc(title)}</h2>
    <p>${text}</p>
    ${href ? `<a class="btn btn-primary" href="${href}">${esc(action)}</a>` : ''}
  </div>`;
}

function sourceLine(rs) {
  const parts = [];
  const list = rs.filter(Boolean);
  const one = list.length === 1 ? list[0] : null;
  if (one) {
    const tool = one.tool ? one.tool.split(/[ ,(]/)[0] + (/v\d/.test(one.tool) ? ` ${(one.tool.match(/v[\d.]+/) || [''])[0]}` : '') : 'warp';
    parts.push(esc(tool));
    if (one.config?.concurrency) parts.push(`${esc(t('perf.concurrencyWord'))} ${one.config.concurrency}`);
    if (one.config?.duration) parts.push(esc(one.config.duration));
    if (isDate(one.date)) parts.push(`<span class="nowrap">${one.date}</span>`);
  }
  parts.push(list.map(r => `<a href="${sourceUrl(r)}" target="_blank" rel="noopener noreferrer">reports/${esc(r.id)}.md</a>`).join(', '));
  return `${esc(t('perf.sourcePrefix'))} · ${parts.join(' · ')}`;
}

async function copyCommandText(btnId, rawText) {
  const btn = $(btnId);
  if (!btn) return;
  const label = btn.querySelector('.code-copy-label');
  const clean = String(rawText).split('\n').map(l => l.replace(/^\$ /, '')).join('\n');
  try {
    await navigator.clipboard.writeText(clean);
    btn.dataset.copied = 'true';
    label.textContent = t('perf.copied');
  } catch {
    label.textContent = t('perf.copyFailed');
  }
  clearTimeout(btn._copyTimer);
  btn._copyTimer = setTimeout(() => {
    btn.dataset.copied = 'false';
    label.textContent = t('perf.copy');
  }, 1600);
}

function suiteRunsTable(sections) {
  return `<table>
    <thead><tr>
      <th>${esc(t('common.colSuite'))}</th>
      <th>${esc(t('common.colResult'))}</th>
      <th>${esc(t('common.colTrigger'))}</th>
      <th>${esc(t('common.colCommit'))}</th>
      <th class="num">${esc(t('common.colRunId'))}</th>
      <th class="num">${esc(t('common.colAttempt'))}</th>
      <th>${esc(t('common.colRun'))}</th>
    </tr></thead>
    <tbody>${sections.length ? sections.map(s => `
      <tr>
        <td class="mono-id">${ltr(s.suite)}</td>
        <td>${statusBadge(s.result)}</td>
        <td class="mono-id">${ltr(s.trigger)}</td>
        <td class="mono-id">${s.commit === 'unknown' ? '<span class="dim">—</span>' : ltr(s.commit.slice(0, 12))}</td>
        <td class="num">${esc(s.run_id || '—')}</td>
        <td class="num">${esc(s.attempt || '—')}</td>
        <td>${safeExternalHref(s.run_url) ? `<a href="${esc(safeExternalHref(s.run_url))}" target="_blank" rel="noopener noreferrer">${esc(t('common.viewRun'))}</a>` : '—'}</td>
      </tr>
    `).join('') : `<tr><td colspan="7">${esc(t('common.noSuiteReports'))}</td></tr>`}</tbody>
  </table>`;
}

/* ---------------- Tab 1: Jepsen ---------------- */

function renderJepsen() {
  $('jepsen-eyebrow').textContent = t('jepsen.eyebrow');
  $('jepsen-title').textContent = t('jepsen.title');
  $('jepsen-lede').textContent = t('jepsen.lede');
  $('jepsen-note').textContent = t('jepsen.transparencyNote');
  setRadios('jepsen-filter', 'filter', state.jepsenFilter);

  const list = testResults.filter(r => r.category === 'jespen').slice().sort((a, b) => b.date.localeCompare(a.date));
  const sel = $('jepsen-date');
  sel.innerHTML = list.length
    ? list.map(r => `<option value="${esc(r.date)}">${esc(r.date)}</option>`).join('')
    : `<option value="">${esc(t('common.noReports'))}</option>`;
  if (!state.jepsenDate || !list.some(r => r.date === state.jepsenDate)) {
    state.jepsenDate = list[0]?.date || null;
  }
  if (state.jepsenDate) sel.value = state.jepsenDate;

  const report = list.find(r => r.date === state.jepsenDate);
  if (!report) {
    $('jepsen-tiles').innerHTML = '';
    $('jepsen-bar').innerHTML = '';
    $('jepsen-case-table').innerHTML = `<p class="table-empty">${esc(t('common.noLaneReport'))}</p>`;
    $('jepsen-suite-table').innerHTML = `<p class="table-empty">${esc(t('common.noSuiteReports'))}</p>`;
    return;
  }

  const sections = report.sections || [];
  const allCases = sections.flatMap(s => (s.cases || []).map(c => ({ ...c, suite: s.suite })));
  const passed = allCases.filter(c => c.status === 'PASS').length;
  const failed = allCases.filter(c => c.status === 'FAIL').length;
  const other = allCases.length - passed - failed;
  const total = allCases.length;
  const passRate = total ? Math.round((passed / total) * 100) : 0;

  $('jepsen-tiles').innerHTML = [
    tile({
      label: t('jepsen.tilePassed'),
      value: `<span class="up">${passed}</span>`,
      foot: t('jepsen.passRateFoot', { rate: passRate, date: report.date }),
    }),
    tile({
      label: t('jepsen.tileFailed'),
      value: `<span class="${failed ? 'down' : 'flat'}">${failed}</span>`,
      foot: other ? t('jepsen.unknownFoot', { n: other }) : t('jepsen.classifiedFoot'),
    }),
    tile({
      label: t('jepsen.tileTotal'),
      value: String(total),
      foot: esc(sections[0]?.suite || 'expansion-gate'),
    }),
    tile({
      label: t('jepsen.tileDays'),
      value: String(list.length),
      foot: list.length ? t('perf.toDate', { from: list[list.length - 1].date, to: list[0].date }) : '—',
    }),
  ].join('');

  if (total > 0) {
    const pW = ((passed / total) * 100).toFixed(2);
    const fW = ((failed / total) * 100).toFixed(2);
    const oW = ((other / total) * 100).toFixed(2);
    $('jepsen-bar').innerHTML = `
      <div class="outcome-bar-meta">
        <span>${esc(t('jepsen.progressLabel', { pass: passed, fail: failed, other }))}</span>
        <span>${ltr(t('jepsen.pctFormat', { rate: passRate }))}</span>
      </div>
      <div class="outcome-bar" role="img" aria-label="${esc(t('jepsen.progressLabel', { pass: passed, fail: failed, other }))}">
        ${passed ? `<div class="outcome-seg-pass" style="width:${pW}%"></div>` : ''}
        ${failed ? `<div class="outcome-seg-fail" style="width:${fW}%"></div>` : ''}
        ${other ? `<div class="outcome-seg-other" style="width:${oW}%"></div>` : ''}
      </div>
    `;
  } else {
    $('jepsen-bar').innerHTML = '';
  }

  const filtered = allCases.filter(item => {
    if (state.jepsenFilter === 'pass' && item.status !== 'PASS') return false;
    if (state.jepsenFilter === 'fail' && item.status === 'PASS') return false;
    if (state.jepsenQuery) {
      const hay = `${item.case} ${item.name} ${item.status}`.toLowerCase();
      if (!hay.includes(state.jepsenQuery)) return false;
    }
    return true;
  });

  $('jepsen-case-table').innerHTML = `<table>
    <thead><tr>
      <th>${esc(t('common.colCase'))}</th>
      <th>${esc(t('common.colDetail'))}</th>
      <th>${esc(t('common.colResult'))}</th>
    </tr></thead>
    <tbody>${filtered.length ? filtered.map(c => `
      <tr>
        <td class="mono-id">${ltr(c.case)}</td>
        <td class="wrap-cell">${esc(c.name)}</td>
        <td>${statusBadge(c.status)}</td>
      </tr>
    `).join('') : `<tr><td colspan="3">${esc(t('jepsen.noMatchingScenarios'))}</td></tr>`}</tbody>
  </table>`;

  $('jepsen-suite-table').innerHTML = suiteRunsTable(sections);
}

/* ---------------- Tab 2: Performance (Report / Compare / Trends) ---------------- */

function renderPerformance() {
  setRadios('perf-mode', 'mode', state.perfMode);
  ['report', 'compare', 'trends'].forEach(m => {
    $(`perf-view-${m}`).hidden = m !== state.perfMode;
  });
  if (state.perfMode === 'report') renderReport();
  else if (state.perfMode === 'compare') renderCompare();
  else renderTrends();
}

function theme(forceLight = false) {
  const dark = !forceLight && document.documentElement.classList.contains('dark');
  if (forceLight) {
    return {
      dark: false,
      text: '#5A616D',
      strongText: '#424853',
      grid: '#DCE0E6',
      axis: '#C4C9D2',
      card: '#FFFFFF',
      brand: '#0062FF',
      minio: '#00AEAE',
      ref: '#C51B32',
      neutralA: '#424853',
      blueTones: ['#5C99FF', '#0062FF', '#062F8C'],
      tealTones: ['#00AEAE66', '#00AEAE99', '#00AEAE'],
      tooltipBg: '#0B0E14',
      tooltipBorder: '#0B0E14',
    };
  }
  const cs = getComputedStyle(document.documentElement);
  const v = n => cs.getPropertyValue(n).trim();
  return {
    dark,
    text: v('--muted'),
    strongText: v('--subtle'),
    grid: v('--border'),
    axis: v('--strong'),
    card: v('--card'),
    brand: '#0062FF',
    minio: '#00AEAE',
    ref: v('--ref') || (dark ? '#FF6B78' : '#C51B32'),
    neutralA: dark ? '#9AA0AC' : '#424853',
    blueTones: dark ? ['#5C99FF', '#0062FF', '#C3DBFE'] : ['#5C99FF', '#0062FF', '#062F8C'],
    tealTones: ['#00AEAE66', '#00AEAE99', '#00AEAE'],
    tooltipBg: dark ? '#1E232B' : '#0B0E14',
    tooltipBorder: dark ? '#2B313A' : '#0B0E14',
  };
}

const valueLabels = {
  id: 'valueLabels',
  afterDatasetsDraw(chart, _args, opts) {
    if (!opts || !opts.display) return;
    const digits = opts.digits ?? 2;
    const marks = [];
    chart.data.datasets.forEach((ds, di) => {
      const meta = chart.getDatasetMeta(di);
      if (meta.hidden) return;
      meta.data.forEach((bar, i) => {
        const v = ds.data[i];
        if (v == null || Number.isNaN(v)) return;
        marks.push({ text: opts.full ? fmt(v, digits) : fmtCompact(v), x: bar.x, y: bar.y });
      });
    });
    if (!marks.length) return;
    const { ctx } = chart;
    const gaps = marks.map(m => m.x).sort((a, b) => a - b);
    let minGap = Infinity;
    for (let i = 1; i < gaps.length; i++) minGap = Math.min(minGap, gaps[i] - gaps[i - 1]);
    ctx.save();
    ctx.fillStyle = opts.color;
    let fontSize = chart.width < 720 ? 10 : 11;
    if (Number.isFinite(minGap) && minGap < fontSize + 2) fontSize = Math.max(8, Math.floor(minGap - 2));
    ctx.font = `500 ${fontSize}px ${FONT_MONO}`;
    const boxes = marks.map(m => ({ ...m, tw: ctx.measureText(m.text).width }));
    boxes.sort((a, b) => a.x - b.x);
    let overlap = false;
    for (let i = 0; i < boxes.length; i++) {
      const half = boxes[i].tw / 2 + 2;
      if (boxes[i].x - half < chart.chartArea.left) overlap = true;
      if (i && boxes[i].x - half < boxes[i - 1].x + boxes[i - 1].tw / 2) overlap = true;
    }
    if (!overlap) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      boxes.forEach(m => ctx.fillText(m.text, m.x, m.y - 3));
    } else {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      boxes.forEach(m => {
        ctx.save();
        ctx.translate(m.x, m.y - 4);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText(m.text, 0, 0);
        ctx.restore();
      });
    }
    ctx.restore();
  },
};

function makeChart(id, config) {
  if (charts[id]) charts[id].destroy();
  const canvas = $(id);
  charts[id] = new Chart(canvas, config);
  return charts[id];
}

function sizePlot(canvasId, categories, seriesCount) {
  const plot = $(canvasId)?.parentElement;
  if (!plot || !plot.classList.contains('chart-plot')) return;
  const need = 80 + categories * Math.max(seriesCount, 1) * 24;
  plot.style.minWidth = `${need}px`;
}

function chartOptions({ unit, labels = false, xDates = false, digits = 2, full = false, forceLight = false }) {
  const th = theme(forceLight);
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: reduceMotion.matches ? false : { duration: 320, easing: 'easeOutQuart' },
    interaction: { mode: 'index', intersect: false },
    layout: { padding: { top: labels ? (full ? 64 : 18) : 6, right: 8 } },
    plugins: {
      legend: { display: false },
      valueLabels: { display: labels, color: th.strongText, digits, full },
      tooltip: {
        backgroundColor: th.tooltipBg,
        borderColor: th.tooltipBorder,
        borderWidth: 1,
        cornerRadius: 0,
        padding: { x: 12, y: 10 },
        caretSize: 0,
        titleColor: '#F4F6F9',
        bodyColor: '#C4C9D2',
        titleFont: { family: FONT_MONO, size: 11, weight: '500' },
        bodyFont: { family: FONT_MONO, size: 12 },
        titleMarginBottom: 8,
        bodySpacing: 6,
        usePointStyle: true,
        boxWidth: 8,
        boxHeight: 8,
        boxPadding: 6,
        callbacks: {
          title: items => (items.length ? (xDates ? items[0].label : sizeText(items[0].label)) : ''),
          label: c => ` ${c.dataset.label}  ${c.parsed.y == null ? '—' : fmt(c.parsed.y, digits)} ${unit}`,
          labelPointStyle: () => ({ pointStyle: 'rect', rotation: 0 }),
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { color: th.axis },
        ticks: {
          color: th.text,
          font: { family: FONT_MONO, size: 11 },
          maxRotation: 0,
          autoSkip: true,
          autoSkipPadding: 12,
          callback(value) { const l = this.getLabelForValue(value); return xDates ? l.slice(5) : sizeText(l); },
        },
      },
      y: {
        beginAtZero: true,
        grace: labels ? '6%' : 0,
        grid: { color: th.grid, drawTicks: false },
        border: { display: false },
        title: { display: true, text: unit, color: th.text, font: { family: FONT_MONO, size: 11 }, padding: { bottom: 8 } },
        ticks: { color: th.text, font: { family: FONT_MONO, size: 11 }, padding: 8, maxTicksLimit: 6, callback: v => fmtTick(v) },
      },
    },
  };
}

function lineSet(label, data, color, { dashed = false, emphasizeLast = false } = {}) {
  const n = data.length;
  return {
    label,
    data,
    borderColor: color,
    backgroundColor: color,
    borderWidth: 2,
    borderDash: dashed ? [5, 4] : [],
    pointStyle: 'rect',
    pointRadius: emphasizeLast ? data.map((_, i) => (i === n - 1 ? 5 : n > 40 ? 0 : 3)) : 3,
    pointHoverRadius: 5,
    pointBorderWidth: 0,
    tension: 0,
    spanGaps: false,
    fill: false,
  };
}
function barSet(label, data, color) {
  return {
    label, data,
    backgroundColor: color,
    hoverBackgroundColor: color,
    borderWidth: 0,
    borderRadius: 0,
    categoryPercentage: 0.72,
    barPercentage: 0.9,
  };
}
function legendHtml(items) {
  return items.map(i => `<li><i class="${i.dashed ? 'dash' : ''}" style="${i.dashed ? `border-color:${i.color}` : `background:${i.color}`}" aria-hidden="true"></i>${esc(i.label)}</li>`).join('');
}

function renderOpTabs(id, key, counts) {
  const current = state.op[key];
  const el = $(id);
  el.setAttribute('aria-label', t('perf.opAria'));
  el.innerHTML = OPS.map(op => {
    const n = counts[op] || 0;
    const on = op === current;
    return `<button type="button" class="tab" role="tab" data-op="${op}" aria-selected="${on}" tabindex="${on ? 0 : -1}"${n ? '' : ' disabled'}>${op.toUpperCase()}<span class="count" aria-label="${esc(t('perf.opSizesAria', { n }))}">${n}</span></button>`;
  }).join('');
}

function ensureOp(key, counts) {
  if (!counts[state.op[key]]) {
    const first = OPS.find(op => counts[op]);
    if (first) state.op[key] = first;
  }
}

function rangeFinding(rows, metricId, subject) {
  const m = METRICS[metricId];
  const pts = rows.map(r => ({ size: r.size, v: val(r, metricId) })).filter(p => p.v != null);
  if (!pts.length) return t('perf.rangeNotRecorded', { subject });
  if (pts.length === 1) {
    return t('perf.rangeSingle', { subject, val: fmtAuto(pts[0].v), unit: m.unit, size: sizeText(pts[0].size) });
  }
  const a = pts[0];
  const b = pts[pts.length - 1];
  const dir = b.v > a.v ? t('perf.dirRises') : b.v < a.v ? t('perf.dirFalls') : t('perf.dirHolds');
  return t('perf.rangeMulti', {
    subject, dir,
    a: fmtAuto(a.v), unit: m.unit, sizeA: sizeText(a.size),
    b: fmtAuto(b.v), sizeB: sizeText(b.size),
  });
}

function renderReport() {
  const kindIds = ['nightly', 'snapshot', 'minio'];
  if (!state.kind || !reportsOf(state.kind).length) {
    state.kind = kindIds.find(k => reportsOf(k).length) || 'nightly';
  }
  const list = reportsOf(state.kind);
  let report = list.find(r => r.id === state.id) || list[list.length - 1];
  state.id = report ? report.id : null;

  $('report-kind').innerHTML = kindIds.map(k => {
    const n = reportsOf(k).length;
    const on = k === state.kind;
    return `<button type="button" role="radio" data-kind="${k}" aria-checked="${on}" tabindex="${on ? 0 : -1}"${n ? '' : ' disabled'}>${esc(kindLabel(k, false))}<span class="count">${n}</span></button>`;
  }).join('');

  const sel = $('report-select');
  const newest = list.slice().reverse();
  if (state.kind === 'nightly') {
    const months = [...new Set(newest.map(r => r.date.slice(0, 7)))];
    sel.innerHTML = months.map(m => `<optgroup label="${esc(m)}">${newest.filter(r => r.date.startsWith(m)).map(r => `<option value="${esc(r.id)}">${esc(shortLabel(r))}</option>`).join('')}</optgroup>`).join('');
  } else {
    sel.innerHTML = newest.map(r => `<option value="${esc(r.id)}">${esc(shortLabel(r))}</option>`).join('');
  }
  sel.disabled = list.length < 2;
  if (report) sel.value = report.id;
  const idx = list.indexOf(report);
  $('report-prev').disabled = idx <= 0;
  $('report-next').disabled = idx < 0 || idx >= list.length - 1;
  if (!report) return;

  const counts = { get: report.get.length, put: report.put.length, mixed: report.mixed.length };
  ensureOp('report', counts);
  const op = state.op.report;
  const OP = op.toUpperCase();
  const rows = rowsOf(report, op);
  const minio = report.kind === 'minio';

  $('report-path').innerHTML = `<a href="${sourceUrl(report)}" target="_blank" rel="noopener noreferrer">reports/${esc(report.id)}.md</a>`;
  $('report-eyebrow').textContent = t('perf.reportEyebrow', { kind: kindLabel(report.kind, true) });
  $('report-title').innerHTML = headline(shortLabel(report));

  const run = safeGithub(report.run_url);
  $('report-chips').innerHTML = [
    `<span class="chip"><i class="mark${minio ? ' mark-minio' : ''}" aria-hidden="true"></i>${esc(kindLabel(report.kind, true))}</span>`,
    isDate(report.date) ? `<span class="chip">${report.date}</span>` : '',
    report.config?.concurrency ? `<span class="chip">${esc(t('perf.concurrencyChip', { n: report.config.concurrency }))}</span>` : '',
    report.config?.duration ? `<span class="chip">${lbl(t('perf.durationChip', { dur: report.config.duration }))}</span>` : '',
    run ? `<a class="chip chip-link" href="${esc(run)}" target="_blank" rel="noopener noreferrer">${esc(t('perf.workflowRun'))}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h10v10M18 6L6 18"/></svg></a>` : '',
  ].join('');
  $('report-lede').textContent = report.software ? t('perf.softwareUnderTest', { software: report.software }) : (report.note || '');

  renderOpTabs('report-ops', 'report', counts);
  const th = theme();
  const color = minio ? th.minio : th.brand;
  $('report-tiles').innerHTML = reportTiles(rows, op, color);

  setRadios('report-unit', 'unit', state.unit);
  const mId = state.unit === 'obj' ? 'objps' : 'throughput';
  const m = METRICS[mId];
  const tpTitle = rangeFinding(rows, mId, opMetricStr(op, mId));
  $('throughput-eyebrow').innerHTML = lbl(`${metricName(mId)} · ${m.unit}`);
  $('throughput-title').innerHTML = headline(tpTitle);
  $('throughput-source').innerHTML = sourceLine([report]);
  const tp = makeChart('throughput-chart', {
    type: 'bar',
    data: { labels: rows.map(r => r.size), datasets: [barSet(m.short, rows.map(r => val(r, mId)), color)] },
    options: chartOptions({ unit: m.unit, labels: true, digits: m.digits }),
    plugins: [valueLabels],
  });
  tp.canvas.setAttribute('aria-label', `${tpTitle}. ${t('perf.chartAriaSuffix')}`);

  const tones = minio ? th.tealTones : th.blueTones;
  const specs = op === 'mixed'
    ? [{ id: 'get_avg_ms', label: metricShort('get_avg_ms'), color: tones[1] }, { id: 'put_avg_ms', label: metricShort('put_avg_ms'), color: tones[2] }]
    : [
      { id: 'p50_ms', label: 'P50', color: tones[0], dashed: true },
      { id: 'p90_ms', label: 'P90', color: tones[1] },
      { id: 'p99_ms', label: 'P99', color: tones[2] },
    ];
  const focus = op === 'mixed' ? 'put_avg_ms' : 'p99_ms';
  const latTitle = rangeFinding(rows, focus, opMetricStr(op === 'mixed' ? 'MIXED' : OP, focus));
  $('latency-eyebrow').innerHTML = lbl(op === 'mixed' ? t('perf.latencyAvgEyebrow') : t('perf.latencyPctEyebrow'));
  $('latency-title').innerHTML = headline(latTitle);
  $('latency-legend').innerHTML = legendHtml(specs);
  $('latency-source').innerHTML = sourceLine([report]);
  const lat = makeChart('latency-chart', {
    type: 'line',
    data: { labels: rows.map(r => r.size), datasets: specs.map(s => lineSet(s.label, rows.map(r => val(r, s.id)), s.color, { dashed: s.dashed })) },
    options: chartOptions({ unit: 'ms', digits: 1 }),
  });
  lat.canvas.setAttribute('aria-label', `${latTitle}. ${t('perf.chartAriaSuffix')}`);

  $('report-table').innerHTML = reportTable(rows, op);
  renderSetup(report);
  renderVersion(report);
}

function reportTiles(rows, op, key) {
  if (!rows.length) return '';
  const OP = op.toUpperCase();
  const withTp = rows.filter(r => r.throughput_mib != null);
  const withObj = rows.filter(r => r.obj_per_sec != null);
  const small = withObj[0];
  const large = withTp[withTp.length - 1];
  const midSize = headlineSize(rows.map(r => r.size));
  const mid = rows.find(r => r.size === midSize);
  const sep = '<span class="sep">·</span>';
  const out = [];
  out.push(tile({
    key,
    label: `${OP} · obj/s · ${sizeText(small?.size || '—')}`,
    value: fmtAuto(small?.obj_per_sec), unit: 'obj/s', missing: !small,
    foot: small ? `${fmtAuto(small.throughput_mib)} MiB/s` : t('perf.notRecorded'),
  }));
  out.push(tile({
    key,
    label: `${OP} · ${metricShort('throughput')} · ${sizeText(midSize || '—')}`,
    value: fmtAuto(mid?.throughput_mib), unit: 'MiB/s', missing: mid?.throughput_mib == null,
    foot: mid ? `${fmtAuto(mid.obj_per_sec)} obj/s` : t('perf.notRecorded'),
  }));
  if (op === 'mixed') {
    out.push(tile({
      key,
      label: `MIXED · ${metricShort('get_avg_ms')} · ${sizeText(midSize || '—')}`,
      value: fmtAuto(mid?.get_avg_ms), unit: 'ms', missing: mid?.get_avg_ms == null,
      foot: t('perf.mixedGetFoot'),
    }));
    out.push(tile({
      key,
      label: `MIXED · ${metricShort('put_avg_ms')} · ${sizeText(midSize || '—')}`,
      value: fmtAuto(mid?.put_avg_ms), unit: 'ms', missing: mid?.put_avg_ms == null,
      foot: t('perf.mixedPutFoot'),
    }));
  } else {
    out.push(tile({
      key,
      label: `${OP} · ${metricShort('throughput')} · ${sizeText(large?.size || '—')}`,
      value: fmtAuto(large?.throughput_mib), unit: 'MiB/s', missing: !large,
      foot: large ? `${fmtAuto(large.obj_per_sec)} obj/s` : t('perf.notRecorded'),
    }));
    out.push(tile({
      key,
      label: `${OP} · ${metricShort('p99_ms')} · ${sizeText(midSize || '—')}`,
      value: fmtAuto(mid?.p99_ms), unit: 'ms', missing: mid?.p99_ms == null,
      foot: mid ? `${ltr(`P50 ${fmt(mid.p50_ms, 1)} ms`)}${sep}${ltr(`P90 ${fmt(mid.p90_ms, 1)} ms`)}` : t('perf.notRecorded'),
    }));
  }
  return out.join('');
}

function reportTable(rows, op) {
  if (!rows.length) return `<p class="table-empty">${esc(t('perf.noRowsOp'))}</p>`;
  const h = (label, unit) => `<th class="num" scope="col">${esc(label)}<span class="sub">${esc(unit)}</span></th>`;
  if (op === 'mixed') {
    return `<table><thead><tr><th scope="col">${esc(t('perf.objectSize'))}</th>${h(metricShort('throughput'), 'MiB/s')}${h(metricShort('objps'), 'obj/s')}${h(metricShort('get_avg_ms'), 'ms')}${h(metricShort('put_avg_ms'), 'ms')}</tr></thead><tbody>${
      rows.map(r => `<tr><td class="size">${ltr(sizeText(r.size))}</td><td class="num">${fmtCell(r.throughput_mib, 2)}</td><td class="num">${fmtCell(r.obj_per_sec, 2)}</td><td class="num">${fmtCell(r.get_avg_ms, 1)}</td><td class="num">${fmtCell(r.put_avg_ms, 1)}</td></tr>`).join('')
    }</tbody></table>`;
  }
  return `<table><thead><tr><th scope="col">${esc(t('perf.objectSize'))}</th>${h(metricShort('throughput'), 'MiB/s')}${h(metricShort('objps'), 'obj/s')}${h(metricShort('avg_ms'), 'ms')}${h('P50', 'ms')}${h('P90', 'ms')}${h('P99', 'ms')}${h(metricShort('ttfb_avg_ms'), 'ms')}${h(metricShort('ttfb_p99_ms'), 'ms')}${h(metricShort('ttfb_worst_ms'), 'ms')}</tr></thead><tbody>${
    rows.map(r => `<tr><td class="size">${ltr(sizeText(r.size))}</td><td class="num">${fmtCell(r.throughput_mib, 2)}</td><td class="num">${fmtCell(r.obj_per_sec, 2)}</td><td class="num">${fmtCell(r.avg_ms, 1)}</td><td class="num">${fmtCell(r.p50_ms, 1)}</td><td class="num">${fmtCell(r.p90_ms, 1)}</td><td class="num">${fmtCell(r.p99_ms, 1)}</td><td class="num">${fmtCell(r.ttfb_avg_ms, 1)}</td><td class="num">${fmtCell(r.ttfb_p99_ms, 1)}</td><td class="num">${fmtCell(r.ttfb_worst_ms, 1)}</td></tr>`).join('')
  }</tbody></table>`;
}

function renderSetup(report) {
  const item = (labelKey, value, cls = '') => `<div class="${cls}"><dt>${esc(t(`perf.setupFields.${labelKey}`))}</dt><dd>${value}</dd></div>`;
  const run = safeGithub(report.run_url);
  const runHtml = run ? `<a href="${esc(run)}" target="_blank" rel="noopener noreferrer">${esc(run.replace('https://github.com/', ''))}</a>` : `<span class="dim">${esc(t('perf.notRecorded'))}</span>`;
  const src = `<a href="${sourceUrl(report)}" target="_blank" rel="noopener noreferrer">reports/${esc(report.id)}.md</a>`;
  const conc = report.config?.concurrency;
  const dur = report.config?.duration;
  let html;
  if (report.environment) {
    $('setup-note').textContent = t('perf.setupRecorded');
    html = [
      item('date', esc(isDate(report.date) ? report.date : '—')),
      item('concurrency', conc ? String(conc) : `<span class="dim">${esc(t('perf.notRecorded'))}</span>`),
      dur ? item('duration', esc(dur)) : '',
      item('source', src, dur ? '' : 'wide'),
      report.software ? item('software', esc(report.software), 'wide') : '',
      item('tool', esc(report.tool || 'warp'), 'wide'),
      report.method ? item('method', esc(report.method), 'full') : '',
      item('environment', esc(report.environment), 'full'),
      run ? item('workflow', runHtml, 'full') : '',
    ];
  } else {
    $('setup-note').textContent = t('perf.setupStandard');
    html = [
      item('topology', esc(t('perf.stdTopology'))),
      item('disk', STANDARD_SETUP.disk),
      item('node', esc(t('perf.stdNode'))),
      item('ec', esc(t('perf.stdEc'))),
      item('method', esc(report.method || STANDARD_SETUP.method)),
      item('tool', esc(report.tool || STANDARD_SETUP.tool)),
      item('concurrency', String(conc || STANDARD_SETUP.concurrency)),
      item('duration', esc(dur || STANDARD_SETUP.duration)),
      item('date', esc(isDate(report.date) ? report.date : '—')),
      item('source', src),
      item('workflow', runHtml, 'wide'),
    ];
  }
  $('report-setup').innerHTML = html.join('');
}

function renderVersion(report) {
  const wrap = $('report-version-wrap');
  const missing = $('version-missing');
  if (!report.version) {
    wrap.hidden = true;
    missing.hidden = false;
    return;
  }
  wrap.hidden = false;
  missing.hidden = true;
  const lines = report.version.split('\n');
  const firstCmd = lines.find(l => l.startsWith('$ '));
  $('report-version-name').textContent = firstCmd ? firstCmd.slice(2) : (report.kind === 'minio' ? 'minio --version' : 'rustfs --version');
  $('report-version').innerHTML = lines.map(l => (l.startsWith('$ ')
    ? `<span class="prompt">$ </span><span class="cmd">${esc(l.slice(2))}</span>`
    : `<span class="out">${esc(l)}</span>`)).join('\n');
  const btn = $('version-copy');
  btn.dataset.copied = 'false';
  btn.querySelector('.code-copy-label').textContent = t('perf.copy');
}

/* ---------------- Compare Sub-view ---------------- */

function compareOptions(includeNone) {
  const groups = ['nightly', 'snapshot', 'minio'].map(k => [kindLabel(k, true), reportsOf(k).slice().reverse()]);
  return (includeNone ? `<option value="">${esc(t('pdf.noneOption'))}</option>` : '')
    + groups.map(([label, list]) => (list.length
      ? `<optgroup label="${esc(label)}">${list.map(r => `<option value="${esc(r.id)}">${esc(shortLabel(r))}</option>`).join('')}</optgroup>`
      : '')).join('');
}

function pickCompareDefaults() {
  const ids = new Set(reports.map(r => r.id));
  const valid = id => id && ids.has(id);
  if (!valid(state.a) || !valid(state.b)) {
    const n = nightlies();
    const rust = reports.filter(r => r.kind !== 'minio');
    const pool = n.length > 1 ? n : rust.length > 1 ? rust : reports;
    state.a = pool[pool.length - 2]?.id || pool[0]?.id || null;
    state.b = pool[pool.length - 1]?.id || null;
  }
  if (state.ref == null || (state.ref && !valid(state.ref))) {
    const refs = reportsOf('minio').filter(r => r.id !== state.a && r.id !== state.b);
    state.ref = refs.length ? refs[refs.length - 1].id : '';
  }
}

function renderCompare() {
  const distinct = reports.length;
  const body = $('compare-body');
  const empty = $('compare-empty');
  ['compare-a', 'compare-b', 'compare-ref', 'compare-swap'].forEach(id => { $(id).disabled = distinct < 2; });
  if (distinct < 2) {
    body.hidden = true;
    empty.hidden = false;
    const only = reports[0];
    $('compare-a').innerHTML = compareOptions(false);
    $('compare-b').innerHTML = compareOptions(false);
    $('compare-ref').innerHTML = compareOptions(true);
    empty.innerHTML = emptyState({
      title: t('perf.compareEmptyTitle'),
      text: only ? esc(t('perf.compareEmptyOne', { name: shortLabel(only) })) : esc(t('perf.compareEmptyNone')),
      href: only ? `#performance?mode=report&kind=${only.kind}&id=${encodeURIComponent(only.id)}` : null,
      action: t('perf.openReport'),
    });
    return;
  }
  body.hidden = false;
  empty.hidden = true;

  pickCompareDefaults();
  $('compare-a').innerHTML = compareOptions(false);
  $('compare-b').innerHTML = compareOptions(false);
  $('compare-ref').innerHTML = compareOptions(true);
  $('compare-a').value = state.a;
  $('compare-b').value = state.b;
  $('compare-ref').value = state.ref || '';

  const a = reports.find(r => r.id === state.a);
  const b = reports.find(r => r.id === state.b);
  const ref = state.ref ? reports.find(r => r.id === state.ref) : null;
  const series = [a, b, ref].filter(Boolean);
  const counts = {};
  OPS.forEach(op => { counts[op] = unionSizes(...series.map(r => rowsOf(r, op))).length; });
  ensureOp('compare', counts);
  const op = state.op.compare;
  const OP = op.toUpperCase();

  const latencyOk = op !== 'mixed';
  $('compare-metrics').querySelectorAll('button').forEach(btn => {
    btn.disabled = !latencyOk && /^p\d/.test(btn.dataset.metric);
  });
  if (!latencyOk && /^p\d/.test(state.metric)) state.metric = 'throughput';
  setRadios('compare-metrics', 'metric', state.metric);
  const m = METRICS[state.metric];

  const th = theme();
  const colors = new Map();
  let blueUsed = false;
  [b, a, ref].forEach(r => {
    if (!r || colors.has(r)) return;
    if (ref && r === ref) colors.set(r, th.ref);
    else if (r.kind === 'minio') colors.set(r, th.minio);
    else if (!blueUsed) { colors.set(r, th.brand); blueUsed = true; } else colors.set(r, th.neutralA);
  });
  const key = r => colors.get(r);
  document.querySelector('#perf-view-compare .key-a').style.background = key(a);
  document.querySelector('#perf-view-compare .key-b').style.background = key(b);
  document.querySelector('#perf-view-compare .key-ref').style.background = ref ? key(ref) : 'transparent';
  document.querySelector('#perf-view-compare .key-ref').style.outline = ref ? '' : `1px solid ${th.axis}`;

  const sizes = unionSizes(...series.map(r => rowsOf(r, op)));
  const shared = sizes.filter(s => rowAt(a, op, s) && rowAt(b, op, s));
  const hs = headlineSize(shared.length ? shared : sizes);
  const va = valueAt(a, op, hs, state.metric);
  const vb = valueAt(b, op, hs, state.metric);
  const d = pct(va, vb);
  const info = deltaInfo(d, m.higher);

  let finding;
  if (a === b) finding = t('perf.sameRun');
  else if (d == null) finding = t('perf.compareNoDelta', { op: OP, metric: metricName(state.metric), b: shortLabel(b), a: shortLabel(a) });
  else if (Math.abs(d) <= 1) finding = t('perf.compareFlat', { size: sizeText(hs), op: OP, metric: metricName(state.metric), b: shortLabel(b), a: shortLabel(a) });
  else finding = t('perf.compareDiff', { size: sizeText(hs), op: OP, metric: metricName(state.metric), b: shortLabel(b), pct: fmt(Math.abs(d), 1), dir: d > 0 ? t('perf.higher') : t('perf.lower'), a: shortLabel(a) });

  $('compare-finding').innerHTML = headline(finding);
  $('compare-eyebrow').innerHTML = lbl(`${OP} · ${m.unit}`);
  $('compare-meta').textContent = `${t('perf.compareMeta')}${ref ? ` ${t('perf.compareMetaRef', { ref: shortLabel(ref) })}` : ''} ${t('perf.compareMetaEnv')}`;

  renderOpTabs('compare-ops', 'compare', counts);

  const sep = '<span class="sep">·</span>';
  const tiles = [
    tile({ label: seriesLegend(a, 'A'), key: key(a), value: fmtAuto(va), unit: m.unit, missing: va == null, foot: `${OP}${sep}${esc(sizeText(hs || '—'))}` }),
    tile({ label: seriesLegend(b, 'B'), key: key(b), value: fmtAuto(vb), unit: m.unit, missing: vb == null, foot: `${OP}${sep}${esc(sizeText(hs || '—'))}` }),
    tile({ label: t('perf.changeBvsA'), value: `<span class="${info.cls}">${info.text}</span>`, missing: d == null, foot: info.word ? `${m.higher ? t('perf.higherBetter') : t('perf.lowerBetter')}${sep}${info.word}` : t('perf.needsBoth') }),
  ];
  if (ref) {
    const vr = valueAt(ref, op, hs, state.metric);
    tiles.push(tile({ label: `${t('perf.refPrefix')} · ${shortLabel(ref)}`, key: key(ref), value: fmtAuto(vr), unit: m.unit, missing: vr == null, foot: `${OP}${sep}${esc(sizeText(hs || '—'))}` }));
  } else {
    tiles.push(tile({ label: t('perf.objectSizes'), value: String(shared.length), unit: t('perf.ofN', { n: sizes.length }), foot: t('perf.measuredBoth') }));
  }
  $('compare-tiles').innerHTML = tiles.join('');

  const title = t('perf.bySizeChart', { op: OP, metric: metricName(state.metric) });
  $('compare-eyebrow-2').innerHTML = lbl(`${metricName(state.metric)} · ${m.unit}`);
  $('compare-title').textContent = title;
  $('compare-legend').innerHTML = legendHtml([
    { label: seriesLegend(a, 'A'), color: key(a) },
    { label: seriesLegend(b, 'B'), color: key(b) },
    ...(ref ? [{ label: seriesLegend(ref, 'ref'), color: key(ref) }] : []),
  ]);
  $('compare-source').innerHTML = sourceLine(series);
  sizePlot('compare-chart', sizes.length, series.length);
  const barLabel = r => (ref && r === ref ? seriesLegend(r, 'ref') : r === a ? seriesLegend(r, 'A') : seriesLegend(r, 'B'));
  const main = makeChart('compare-chart', {
    type: 'bar',
    data: { labels: sizes, datasets: series.map(r => barSet(barLabel(r), sizes.map(s => valueAt(r, op, s, state.metric)), key(r))) },
    options: chartOptions({ unit: m.unit, labels: true, digits: m.digits, full: true }),
    plugins: [valueLabels],
  });
  main.canvas.setAttribute('aria-label', `${finding}. ${t('perf.chartAriaSuffix')}`);

  const latId = op === 'mixed' ? 'put_avg_ms' : state.metric === 'p99_ms' ? 'p50_ms' : 'p99_ms';
  const latTitle = t('perf.bySizeChart', { op: op === 'mixed' ? 'MIXED' : OP, metric: metricName(latId) });
  $('compare-latency-title').textContent = latTitle;
  $('compare-latency-source').innerHTML = sourceLine(series);
  sizePlot('compare-latency-chart', sizes.length, series.length);
  const lat = makeChart('compare-latency-chart', {
    type: 'bar',
    data: { labels: sizes, datasets: series.map(r => barSet(barLabel(r), sizes.map(s => valueAt(r, op, s, latId)), key(r))) },
    options: chartOptions({ unit: 'ms', labels: true, digits: 1, full: true }),
    plugins: [valueLabels],
  });
  lat.canvas.setAttribute('aria-label', `${latTitle}. ${t('perf.chartAriaSuffix')}`);

  $('compare-table').innerHTML = compareTable(sizes, a, b, ref, op);
}

function compareTable(sizes, a, b, ref, op) {
  const ids = op === 'mixed' ? ['throughput', 'objps', 'get_avg_ms', 'put_avg_ms'] : ['throughput', 'objps', 'p50_ms', 'p99_ms'];
  const ordered = ids.includes(state.metric) ? [state.metric, ...ids.filter(i => i !== state.metric)] : ids;
  const span = ref ? 4 : 3;
  const top = [`<th rowspan="2" scope="col">${esc(t('perf.objectSize'))}</th>`].concat(ordered.map(id => {
    const m = METRICS[id];
    return `<th colspan="${span}" class="group-start" scope="colgroup">${esc(metricShort(id))} <span class="sub" style="display:inline">${m.unit}</span></th>`;
  }));
  const sub = [];
  ordered.forEach(() => {
    sub.push(`<th class="num group-start" scope="col">${columnHead('A', a)}</th><th class="num" scope="col">${columnHead('B', b)}</th><th class="num" scope="col">${esc(t('perf.changeCol'))}</th>`);
    if (ref) sub.push(`<th class="num" scope="col">${esc(t('perf.refCol'))}</th>`);
  });
  const body = sizes.map(size => {
    const cells = [`<td class="size">${ltr(sizeText(size))}</td>`];
    ordered.forEach(id => {
      const m = METRICS[id];
      const va = valueAt(a, op, size, id);
      const vb = valueAt(b, op, size, id);
      const info = deltaInfo(pct(va, vb), m.higher);
      cells.push(`<td class="num group-start">${fmtCell(va, m.digits)}</td><td class="num lead">${fmtCell(vb, m.digits)}</td><td class="num ${info.cls}">${info.text}</td>`);
      if (ref) cells.push(`<td class="num dim">${fmtCell(valueAt(ref, op, size, id), m.digits)}</td>`);
    });
    return `<tr>${cells.join('')}</tr>`;
  }).join('');
  return `<table><thead><tr class="group">${top.join('')}</tr><tr>${sub.join('')}</tr></thead><tbody>${body}</tbody></table>`;
}

/* ---------------- Trends Sub-view ---------------- */

function renderTrends() {
  const series = nightlies();
  const body = $('trend-body');
  const empty = $('trend-empty');
  $('trend-metric').disabled = !series.length;
  $('trend-size').disabled = !series.length;
  if (!series.length) {
    body.hidden = true;
    empty.hidden = false;
    $('trend-metric').innerHTML = `<option>${esc(metricShort('throughput'))}</option>`;
    $('trend-size').innerHTML = '<option>1 MiB</option>';
    const latest = reports[reports.length - 1];
    empty.innerHTML = emptyState({
      title: t('perf.trendEmptyTitle'),
      text: esc(t('perf.trendEmptyText')),
      href: latest ? `#performance?mode=report&kind=${latest.kind}&id=${encodeURIComponent(latest.id)}` : null,
      action: t('perf.openLatest'),
    });
    return;
  }
  body.hidden = false;
  empty.hidden = true;

  const counts = {};
  OPS.forEach(op => { counts[op] = unionSizes(...series.map(r => rowsOf(r, op))).length; });
  ensureOp('trends', counts);
  const op = state.op.trends;
  const OP = op.toUpperCase();

  const allowed = TREND_METRICS[op];
  if (!allowed.includes(state.tMetric)) state.tMetric = 'throughput';
  $('trend-metric').innerHTML = allowed.map(id => {
    const m = METRICS[id];
    return `<option value="${id}">${esc(cap(metricName(id)))} (${m.unit})</option>`;
  }).join('');
  $('trend-metric').value = state.tMetric;

  const sizes = unionSizes(...series.map(r => rowsOf(r, op)));
  if (!sizes.includes(state.tSize)) state.tSize = sizes.includes('1MiB') ? '1MiB' : sizes[0];
  $('trend-size').innerHTML = sizes.map(s => `<option value="${esc(s)}">${esc(sizeText(s))}</option>`).join('');
  $('trend-size').value = state.tSize;

  const m = METRICS[state.tMetric];
  const size = state.tSize;
  const values = series.map(r => valueAt(r, op, size, state.tMetric));
  const points = series.map((r, i) => ({ r, v: values[i] })).filter(p => p.v != null);
  const days = calendar(series[0].date, series[series.length - 1].date);
  const byDay = new Map(series.map((r, i) => [r.date, values[i]]));
  const dayValues = days.map(d => (byDay.has(d) ? byDay.get(d) : null));
  const last = points[points.length - 1];
  const prev = points[points.length - 2];
  const d = last && prev ? pct(prev.v, last.v) : null;
  const info = deltaInfo(d, m.higher);
  const subject = opMetricSizedStr(op, state.tMetric, size);

  let finding;
  if (!last) finding = t('perf.trendNoPoints', { op: OP, size: sizeText(size) });
  else if (!prev) finding = t('perf.trendSingle', { subject, val: fmtAuto(last.v), unit: m.unit, date: shortLabel(last.r) });
  else if (Math.abs(d) <= 1) finding = t('perf.trendFlat', { subject, val: fmtAuto(last.v), unit: m.unit, date: shortLabel(last.r) });
  else finding = t('perf.trendDiff', { subject, val: fmtAuto(last.v), unit: m.unit, date: shortLabel(last.r), pct: fmt(Math.abs(d), 1), dir: d > 0 ? t('perf.higher') : t('perf.lower') });

  $('trend-finding').innerHTML = headline(finding);
  const nightLabel = series.length === 1 ? t('perf.nightSingle', { n: 1 }) : t('perf.nightPlural', { n: series.length });
  $('trend-eyebrow').innerHTML = lbl(`${OP} · ${sizeText(size)} · ${nightLabel}`);

  renderOpTabs('trend-ops', 'trends', counts);

  const sep = '<span class="sep">·</span>';
  const lo = points.reduce((x, p) => (!x || p.v < x.v ? p : x), null);
  const hi = points.reduce((x, p) => (!x || p.v > x.v ? p : x), null);
  $('trend-tiles').innerHTML = [
    tile({ label: t('perf.tileLatest'), value: fmtAuto(last?.v), unit: m.unit, missing: !last, foot: last ? shortLabel(last.r) : t('perf.noData') }),
    tile({ label: t('perf.tileVsPrev'), value: `<span class="${info.cls}">${info.text}</span>`, missing: d == null, foot: prev ? `${shortLabel(prev.r)}${sep}${fmtAuto(prev.v)} ${m.unit}` : t('perf.needsTwoNights') }),
    tile({ label: t('perf.tileLowest'), value: fmtAuto(lo?.v), unit: m.unit, missing: !lo, foot: lo ? shortLabel(lo.r) : t('perf.noData') }),
    tile({ label: t('perf.tileHighest'), value: fmtAuto(hi?.v), unit: m.unit, missing: !hi, foot: hi ? shortLabel(hi.r) : t('perf.noData') }),
  ].join('');

  const title = t('perf.perNightlyRun', { subject });
  $('trend-panel-eyebrow').innerHTML = lbl(`${metricName(state.tMetric)} · ${m.unit}`);
  $('trend-title').textContent = title;
  const first = series[0];
  const missingNights = days.length - series.length;
  $('trend-source').innerHTML = `${esc(t('perf.sourcePrefix'))} · ${missingNights > 0 ? `${esc(t('perf.missingNightsSource', { n: missingNights }))} · ` : ''}${esc(t('perf.nightlyReportsCount', { n: series.length }))} · <span class="nowrap">${esc(t('perf.toDate', { from: shortLabel(first), to: shortLabel(series[series.length - 1]) }))}</span> · <a href="${REPO}/tree/main/reports" target="_blank" rel="noopener noreferrer">reports/</a>`;

  const th = theme();
  const chart = makeChart('trend-chart', {
    type: 'line',
    data: { labels: days, datasets: [lineSet(m.short, dayValues, th.brand, { emphasizeLast: true })] },
    options: chartOptions({ unit: m.unit, xDates: true, digits: m.digits }),
  });
  chart.canvas.setAttribute('aria-label', `${finding}. ${t('perf.chartAriaSuffix')}`);

  const rowsHtml = series.map((r, i) => {
    const v = values[i];
    let pVal = null;
    for (let j = i - 1; j >= 0; j--) { if (values[j] != null) { pVal = values[j]; break; } }
    const di = deltaInfo(pct(pVal, v), m.higher);
    const run = safeGithub(r.run_url);
    return `<tr><td><a href="#performance?mode=report&kind=nightly&id=${encodeURIComponent(r.id)}&op=${op}">${esc(shortLabel(r))}</a></td><td class="num">${fmtCell(v, m.digits)}</td><td class="num ${di.cls}">${di.text}</td><td>${run ? `<a href="${esc(run)}" target="_blank" rel="noopener noreferrer">${esc(t('perf.runLink'))}</a>` : '<span class="dim">—</span>'}</td></tr>`;
  }).reverse().join('');
  $('trend-table').innerHTML = `<table><thead><tr><th scope="col">${esc(t('perf.dateCol'))}</th><th class="num" scope="col">${esc(cap(metricName(state.tMetric)))}<span class="sub">${m.unit}</span></th><th class="num" scope="col">${esc(t('perf.vsPrevCol'))}</th><th scope="col">${esc(t('perf.workflowCol'))}</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
}

/* ---------------- Tab 5: S3 Chaos (Kubernetes Fault Injection) ---------------- */

function renderS3Chaos() {
  const scenarios = t('chaos.k8sScenarios') || [];
  $('k8s-scenario-table').innerHTML = `<table>
    <thead><tr>
      <th>${esc(t('chaos.k8sColScenario'))}</th>
      <th>${esc(t('chaos.k8sColBackend'))}</th>
      <th>${esc(t('chaos.k8sColVerify'))}</th>
    </tr></thead>
    <tbody>${scenarios.map(s => `
      <tr>
        <td><strong>${esc(s.name)}</strong><br><span class="mono-id" style="color:var(--muted)">${ltr(s.id)}</span></td>
        <td class="mono-id">${ltr(s.backend)}</td>
        <td class="wrap-cell">${esc(s.verify)}</td>
      </tr>
    `).join('')}</tbody>
  </table>`;
}

/* ---------------- Tab 6: DST (Deterministic Simulation Testing) ---------------- */

function renderDst() {
  $('dst-eyebrow').textContent = t('dst.eyebrow');
  $('dst-title').textContent = t('dst.title');
  $('dst-lede').textContent = t('dst.lede');
  setRadios('dst-filter', 'filter', state.dstFilter);

  const list = testResults.filter(r => r.category === 'dst').slice().sort((a, b) => b.date.localeCompare(a.date));
  const sel = $('dst-date');
  sel.innerHTML = list.length
    ? list.map(r => `<option value="${esc(r.date)}">${esc(r.date)}</option>`).join('')
    : `<option value="">${esc(t('common.noReports'))}</option>`;
  if (!state.dstDate || !list.some(r => r.date === state.dstDate)) {
    state.dstDate = list[0]?.date || null;
  }
  if (state.dstDate) sel.value = state.dstDate;

  const report = list.find(r => r.date === state.dstDate);
  if (!report) {
    $('dst-tiles').innerHTML = '';
    $('dst-bar').innerHTML = '';
    $('dst-case-table').innerHTML = `<p class="table-empty">${esc(t('common.noLaneReport'))}</p>`;
    $('dst-suite-table').innerHTML = `<p class="table-empty">${esc(t('common.noSuiteReports'))}</p>`;
    return;
  }

  const sections = report.sections || [];
  const passRuns = sections.filter(s => s.result === 'PASS').length;
  const failRuns = sections.filter(s => s.result !== 'PASS').length;
  const dayCasesPass = sections.reduce((sum, s) => sum + (s.cases?.filter(c => c.status === 'PASS').length || s.case_counts?.PASS || 0), 0);
  const dayCasesFail = sections.reduce((sum, s) => sum + (s.cases?.filter(c => c.status === 'FAIL').length || s.case_counts?.FAIL || 0), 0);
  const dayCasesTotal = sections.reduce((sum, s) => sum + (s.cases?.length || s.case_count || 0), 0);
  const dayCasesOther = Math.max(0, dayCasesTotal - dayCasesPass - dayCasesFail);
  const passRate = dayCasesTotal ? Math.round((dayCasesPass / dayCasesTotal) * 100) : 0;

  const totalAllRuns = list.reduce((sum, r) => sum + (r.sections?.length || 0), 0);
  const totalAllPass = list.reduce((sum, r) => sum + (r.sections?.filter(s => s.result === 'PASS').length || 0), 0);
  const latestSection = sections[sections.length - 1] || sections[0];
  const latestCases = latestSection?.cases || [];

  $('dst-tiles').innerHTML = [
    tile({
      label: t('dst.tilePass'),
      value: `<span class="up">${passRuns}</span>`,
      foot: t('dst.footTotal', { n: sections.length }),
    }),
    tile({
      label: t('dst.tileFail'),
      value: `<span class="${failRuns ? 'down' : 'up'}">${failRuns}</span>`,
      foot: failRuns === 0 ? t('dst.footAllPass', { date: report.date }) : report.date,
    }),
    tile({
      label: t('dst.tileCases'),
      value: String(dayCasesPass),
      foot: t('dst.invariantsFoot', { suite: latestSection?.suite || 'production-ecstore', n: latestCases.length }),
    }),
    tile({
      label: t('dst.tileDays'),
      value: String(list.length),
      foot: list.length
        ? t('dst.cumulativeFoot', { from: list[list.length - 1].date, to: list[0].date, pass: totalAllPass, total: totalAllRuns })
        : '—',
    }),
  ].join('');

  if (dayCasesTotal > 0) {
    const pW = ((dayCasesPass / dayCasesTotal) * 100).toFixed(2);
    const fW = ((dayCasesFail / dayCasesTotal) * 100).toFixed(2);
    const oW = ((dayCasesOther / dayCasesTotal) * 100).toFixed(2);
    $('dst-bar').innerHTML = `
      <div class="outcome-bar-meta">
        <span>${esc(t('dst.progressLabel', { pass: dayCasesPass, fail: dayCasesFail, other: dayCasesOther }))}</span>
        <span>${ltr(t('dst.pctFormat', { rate: passRate }))}</span>
      </div>
      <div class="outcome-bar" role="img" aria-label="${esc(t('dst.progressLabel', { pass: dayCasesPass, fail: dayCasesFail, other: dayCasesOther }))}">
        ${dayCasesPass ? `<div class="outcome-seg-pass" style="width:${pW}%"></div>` : ''}
        ${dayCasesFail ? `<div class="outcome-seg-fail" style="width:${fW}%"></div>` : ''}
        ${dayCasesOther ? `<div class="outcome-seg-other" style="width:${oW}%"></div>` : ''}
      </div>
    `;
  } else {
    $('dst-bar').innerHTML = '';
  }

  const descMap = t('dst.caseDescriptions');
  const mappedCases = latestCases.map(c => {
    const desc = (descMap && typeof descMap === 'object' && descMap[c.case]) ? descMap[c.case] : c.name;
    return { ...c, desc };
  });
  const filtered = mappedCases.filter(item => {
    if (state.dstFilter === 'pass' && item.status !== 'PASS') return false;
    if (state.dstFilter === 'fail' && item.status === 'PASS') return false;
    if (state.dstQuery) {
      const hay = `${item.case} ${item.desc} ${item.status}`.toLowerCase();
      if (!hay.includes(state.dstQuery)) return false;
    }
    return true;
  });

  $('dst-case-table').innerHTML = `<table>
    <thead><tr>
      <th>${esc(t('common.colCase'))}</th>
      <th>${esc(t('common.colDetail'))}</th>
      <th>${esc(t('common.colResult'))}</th>
    </tr></thead>
    <tbody>${filtered.length ? filtered.map(c => `
      <tr>
        <td class="mono-id">${ltr(c.case)}</td>
        <td class="wrap-cell">${esc(c.desc)}</td>
        <td>${statusBadge(c.status)}</td>
      </tr>
    `).join('') : `<tr><td colspan="3">${esc(t('dst.noMatchingCases'))}</td></tr>`}</tbody>
  </table>`;

  $('dst-suite-table').innerHTML = suiteRunsTable(sections.slice().reverse());
}

/* ---------------- Tab 7: SBOM ---------------- */

function renderSbom() {
  $('sbom-eyebrow').textContent = t('sbom.eyebrow');
  $('sbom-title').textContent = t('sbom.title');
  $('sbom-lede').textContent = t('sbom.lede');
  $('sbom-note').textContent = t('sbom.note');

  const list = Array.isArray(sbomReleases) ? sbomReleases : [];
  if (!list.length) {
    $('sbom-table').innerHTML = `<p class="table-empty">${esc(t('sbom.empty'))}</p>`;
    return;
  }

  const assetCell = asset => {
    const href = asset && safeExternalHref(asset.url);
    if (!href) return '<span class="dim">—</span>';
    return `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(asset.name)}</a> <span class="dim">${esc(fmtBytes(asset.size))}</span>`;
  };

  $('sbom-table').innerHTML = `<table>
    <thead><tr>
      <th>${esc(t('sbom.colVersion'))}</th>
      <th>${esc(t('sbom.colPublished'))}</th>
      <th>${esc(t('sbom.colSbom'))}</th>
      <th>${esc(t('sbom.colProvenance'))}</th>
      <th>${esc(t('sbom.colRelease'))}</th>
    </tr></thead>
    <tbody>${list.map(r => {
      const releaseHref = safeGithub(r.html_url);
      const version = ltr(r.version);
      const published = r.published_at ? esc(String(r.published_at).slice(0, 10)) : '—';
      const releaseLink = releaseHref
        ? `<a href="${esc(releaseHref)}" target="_blank" rel="noopener noreferrer">${esc(t('sbom.viewRelease'))}</a>`
        : '—';
      return `<tr>
        <td class="mono-id">${version}</td>
        <td class="mono-id">${published}</td>
        <td>${assetCell(r.sbom)}</td>
        <td>${assetCell(r.provenance)}</td>
        <td>${releaseLink}</td>
      </tr>`;
    }).join('')}</tbody>
  </table>`;
}

/* ---------------- Tab 4: Auto-testing ---------------- */

function renderAutoTesting() {
  const cat = state.autoCategory === 'pf' ? 'pf' : 'ft';
  setRadios('auto-lane', 'category', cat);
  setRadios('auto-filter', 'filter', state.autoFilter);

  $('auto-eyebrow').textContent = cat === 'ft' ? t('auto.eyebrowFt') : t('auto.eyebrowPf');
  $('auto-title').textContent = t('auto.title');
  $('auto-lede').textContent = cat === 'ft' ? t('auto.ledeFt') : t('auto.ledePf');

  const list = testResults.filter(r => r.category === cat).slice().sort((a, b) => b.date.localeCompare(a.date));
  const sel = $('auto-date');
  sel.innerHTML = list.length
    ? list.map(r => `<option value="${esc(r.date)}">${esc(r.date)}</option>`).join('')
    : `<option value="">${esc(t('common.noReports'))}</option>`;
  if (!state.autoDate || !list.some(r => r.date === state.autoDate)) {
    state.autoDate = list[0]?.date || null;
  }
  if (state.autoDate) sel.value = state.autoDate;

  const report = list.find(r => r.date === state.autoDate);
  if (!report) {
    $('auto-tiles').innerHTML = '';
    $('auto-subsystems-block').hidden = true;
    $('auto-suite-table').innerHTML = `<p class="table-empty">${esc(t('common.noLaneReport'))}</p>`;
    $('auto-case-table').innerHTML = `<p class="table-empty">${esc(t('common.noCaseResults'))}</p>`;
    return;
  }

  const sections = report.sections || [];
  // Deduplicate latest status per subsystem for clean human readability
  const latestMap = new Map();
  for (const s of sections) latestMap.set(s.suite, s);
  const latestSuites = [...latestMap.values()];
  const passSuites = latestSuites.filter(s => s.result === 'PASS').length;
  const failSuites = latestSuites.filter(s => s.result !== 'PASS').length;
  const totalCases = sections.reduce((sum, s) => sum + (s.cases?.length || s.case_count || 0), 0);

  const partialFoot = cat === 'ft' && latestSuites.length < 15
    ? t('auto.partialFoot', { reported: latestSuites.length, date: report.date })
    : report.date;
  $('auto-tiles').innerHTML = [
    tile({ label: t('auto.tileSubsystems'), value: String(latestSuites.length), foot: partialFoot }),
    tile({ label: t('auto.tilePass'), value: `<span class="up">${passSuites}</span>`, foot: t('jepsen.pctFormat', { rate: latestSuites.length ? Math.round((passSuites / latestSuites.length) * 100) : 0 }) }),
    tile({ label: t('auto.tileFail'), value: `<span class="${failSuites ? 'down' : 'flat'}">${failSuites}</span>`, foot: t('common.runsAndCases', { runs: sections.length, cases: totalCases }) }),
    tile({ label: t('auto.tileCases'), value: String(totalCases), foot: `reports/${cat}/${report.date}.md` }),
  ].join('');

  const matchStatus = s => {
    if (state.autoFilter === 'pass') return s.result === 'PASS';
    if (state.autoFilter === 'fail') return s.result !== 'PASS';
    return true;
  };

  const filteredLatest = latestSuites.filter(matchStatus);
  $('auto-subsystems-block').hidden = latestSuites.length === 0;
  $('auto-subsystem-grid').innerHTML = filteredLatest.length
    ? filteredLatest.map(s => `
      <div class="subsystem-card">
        <span class="subsystem-name" title="${esc(s.suite)}">${esc(s.suite)}</span>
        <div class="subsystem-foot">
          ${statusBadge(s.result)}
          ${safeExternalHref(s.run_url) ? `<a href="${esc(safeExternalHref(s.run_url))}" target="_blank" rel="noopener noreferrer">${esc(t('common.viewRun'))}</a>` : '<span>—</span>'}
        </div>
      </div>
    `).join('')
    : `<p class="table-empty">${esc(t('auto.noMatchingSuites'))}</p>`;

  const allFiltered = sections.slice().reverse().filter(matchStatus);
  const displayRuns = state.autoShowAllRuns ? allFiltered : filteredLatest;
  const toggleBtn = $('auto-runs-toggle');
  if (allFiltered.length > filteredLatest.length) {
    toggleBtn.hidden = false;
    toggleBtn.textContent = state.autoShowAllRuns
      ? t('auto.showLatestRuns')
      : t('auto.showAllRuns', { n: allFiltered.length });
    $('auto-runs-note').textContent = state.autoShowAllRuns
      ? ''
      : t('auto.latestPerSubsystem', { shown: filteredLatest.length, total: allFiltered.length });
  } else {
    toggleBtn.hidden = true;
    $('auto-runs-note').textContent = '';
  }

  $('auto-suite-table').innerHTML = suiteRunsTable(displayRuns);

  const caseRows = latestSuites
    .flatMap(s => (s.cases || []).map(c => ({ ...c, suite: s.suite })))
    .filter(c => {
      if (state.autoFilter === 'pass') return c.status === 'PASS';
      if (state.autoFilter === 'fail') return c.status !== 'PASS';
      return true;
    });

  $('auto-case-table').innerHTML = `<table>
    <thead><tr>
      <th>${esc(t('common.colSuite'))}</th>
      <th>${esc(t('common.colCase'))}</th>
      <th>${esc(t('common.colDetail'))}</th>
      <th>${esc(t('common.colResult'))}</th>
    </tr></thead>
    <tbody>${caseRows.length ? caseRows.map(c => `
      <tr>
        <td class="mono-id">${ltr(c.suite)}</td>
        <td class="mono-id">${ltr(c.case)}</td>
        <td class="wrap-cell">${esc(c.name)}</td>
        <td>${statusBadge(c.status)}</td>
      </tr>
    `).join('') : `<tr><td colspan="4">${esc(t('common.noCaseResults'))}</td></tr>`}</tbody>
  </table>`;
}

/* ---------------- Tab 5: Fuzz ---------------- */

function renderFuzz() {
  const domainKeys = ['protocol', 'auth', 'storage', 'metadata', 'lifecycle', 'security', 'healing'];
  $('fuzz-tiles').innerHTML = [
    tile({ label: t('fuzz.tileTargets'), value: String(FUZZ_TARGETS.length), foot: 'fuzz/fuzz_targets/*.rs' }),
    tile({ label: t('fuzz.tileDomains'), value: String(domainKeys.length), foot: 'cargo-fuzz' }),
    tile({ label: t('fuzz.tileLang'), value: esc(t('fuzz.langValue')), foot: esc(t('fuzz.langFoot')) }),
    tile({ label: t('fuzz.tileLicense'), value: esc(t('fuzz.licenseValue')), foot: 'rustfs/rustfs' }),
  ].join('');

  const sel = $('fuzz-domain');
  sel.innerHTML = `<option value="all">${esc(t('fuzz.filterAll'))} (${FUZZ_TARGETS.length})</option>`
    + domainKeys.map(k => {
      const count = FUZZ_TARGETS.filter(ft => ft.domain === k).length;
      return `<option value="${k}">${esc(t(`fuzz.domains.${k}`))} (${count})</option>`;
    }).join('');
  sel.value = state.fuzzDomain;

  const filtered = FUZZ_TARGETS.filter(item => {
    if (state.fuzzDomain !== 'all' && item.domain !== state.fuzzDomain) return false;
    if (state.fuzzQuery) {
      const scope = t(`fuzz.targetScopes.${item.name}`) || t(`fuzz.domainScopes.${item.domain}`);
      const hay = `${item.name} ${t(`fuzz.domains.${item.domain}`)} ${scope}`.toLowerCase();
      if (!hay.includes(state.fuzzQuery)) return false;
    }
    return true;
  });

  $('fuzz-table').innerHTML = `<table>
    <thead><tr>
      <th>${esc(t('fuzz.colTarget'))}</th>
      <th>${esc(t('fuzz.colDomain'))}</th>
      <th>${esc(t('fuzz.colScope'))}</th>
      <th>${esc(t('fuzz.colSource'))}</th>
    </tr></thead>
    <tbody>${filtered.map(item => `
      <tr>
        <td class="mono-id">${ltr(item.name)}</td>
        <td><span class="chip">${esc(t(`fuzz.domains.${item.domain}`))}</span></td>
        <td class="wrap-cell">${esc(t(`fuzz.targetScopes.${item.name}`))}</td>
        <td><a href="https://github.com/rustfs/rustfs/blob/main/fuzz/fuzz_targets/${esc(item.name)}.rs" target="_blank" rel="noopener noreferrer">${esc(t('fuzz.viewFile'))}</a></td>
      </tr>
    `).join('')}</tbody>
  </table>`;
}

/* ---------------- PDF Download Modal & Visual PDF Export ---------------- */

function openPdfModal(tab = 'trust') {
  lastModalTrigger = document.activeElement;
  renderPdfExportControls();
  setPdfModalTab(tab);
  $('pdf-modal').hidden = false;
  document.body.classList.add('modal-open');
  $('pdf-modal-close').focus();
}

function closePdfModal({ restoreFocus = true } = {}) {
  $('pdf-modal').hidden = true;
  document.body.classList.remove('modal-open');
  if (restoreFocus && lastModalTrigger && typeof lastModalTrigger.focus === 'function') {
    lastModalTrigger.focus();
  }
}

function setPdfModalTab(tab) {
  state.pdfModalTab = tab;
  $('pdf-modal-tabs').querySelectorAll('button[data-pdf-tab]').forEach(btn => {
    const on = btn.dataset.pdfTab === tab;
    btn.setAttribute('aria-selected', String(on));
    btn.tabIndex = on ? 0 : -1;
  });
  $('pdf-tab-trust').hidden = tab !== 'trust';
  $('pdf-tab-compare').hidden = tab !== 'compare';
}

function renderPdfExportControls() {
  if (!reports.length) return;
  const reportIds = new Set(reports.map(r => r.id));
  if (!reportIds.has(state.pdfReportId)) {
    state.pdfReportId = state.id || latestOf('nightly')?.id || reports[reports.length - 1]?.id;
  }
  const report = reports.find(item => item.id === state.pdfReportId) || reports[reports.length - 1];
  if (!report) return;

  if (!reportIds.has(state.pdfBaselineId) || state.pdfBaselineId === report.id) {
    const minio = reportsOf('minio').find(item => item.id !== report.id);
    const other = reports.slice().reverse().find(item => item.id !== report.id);
    state.pdfBaselineId = (minio || other)?.id || null;
  }
  if (!state.pdfOperation || !rowsOf(report, state.pdfOperation).length) {
    state.pdfOperation = rowsOf(report, state.op.report).length
      ? state.op.report
      : OPS.find(op => rowsOf(report, op).length) || 'get';
  }

  $('pdf-report-select').innerHTML = compareOptions(false);
  $('pdf-baseline-select').innerHTML = compareOptions(true);
  $('pdf-report-select').value = report.id;
  $('pdf-baseline-select').value = state.pdfBaselineId || '';
  $('pdf-baseline-select').querySelectorAll('option').forEach(option => {
    option.disabled = option.value === report.id;
  });
  $('pdf-operation-select').value = state.pdfOperation;
  $('pdf-operation-select').querySelectorAll('option').forEach(option => {
    option.disabled = !rowsOf(report, option.value).length;
  });
}

function pdfSetup(report) {
  const item = (labelKey, value, cls = '') => `<div class="${cls}"><dt>${esc(t(`perf.setupFields.${labelKey}`))}</dt><dd>${value}</dd></div>`;
  const date = isDate(report.date) ? report.date : '—';
  const conc = report.config?.concurrency;
  const duration = report.config?.duration;
  const source = `reports/${esc(report.id)}.md`;
  const fields = report.environment
    ? [
      item('date', esc(date)),
      item('concurrency', conc ? esc(conc) : esc(t('perf.notRecorded'))),
      item('duration', duration ? esc(duration) : esc(t('perf.notRecorded'))),
      item('tool', esc(report.tool || 'warp')),
      report.software ? item('software', esc(report.software), 'wide') : '',
      report.method ? item('method', esc(report.method), 'full') : '',
      item('environment', esc(report.environment), 'full'),
      item('source', esc(source), 'full'),
    ]
    : [
      item('topology', esc(t('perf.stdTopology'))),
      item('disk', esc(STANDARD_SETUP.disk)),
      item('node', esc(t('perf.stdNode'))),
      item('ec', esc(t('perf.stdEc'))),
      item('method', esc(report.method || STANDARD_SETUP.method), 'wide'),
      item('tool', esc(report.tool || STANDARD_SETUP.tool)),
      item('concurrency', esc(conc || STANDARD_SETUP.concurrency)),
      item('duration', esc(duration || STANDARD_SETUP.duration)),
      item('date', esc(date)),
      item('source', esc(source), 'wide'),
    ];
  return `<dl class="spec pdf-spec">${fields.join('')}</dl>`;
}

function pdfVersion(report, label) {
  return `<section class="pdf-section">
    <h3>${esc(label)} · ${esc(shortLabel(report))}</h3>
    ${report.version
      ? `<pre class="pdf-version">${esc(report.version)}</pre>`
      : `<p class="empty-line">${esc(t('pdf.verNotRecorded'))}</p>`}
  </section>`;
}

async function exportTrustPdfPreview() {
  lastPdfTrigger = lastModalTrigger || document.activeElement;
  closePdfModal({ restoreFocus: false });
  const latestRustfs = latestOf('nightly') || latestOf('snapshot') || reports[reports.length - 1];
  const minio = latestOf('minio') || null;
  const series = [latestRustfs, minio].filter(Boolean);
  const sizes = latestRustfs ? unionSizes(...series.map(r => rowsOf(r, 'get'))) : [];
  const today = new Date().toISOString().slice(0, 10);

  const summarize = cat => {
    const list = testResults.filter(r => r.category === cat).sort((a, b) => b.date.localeCompare(a.date));
    const latest = list[0];
    if (!latest) return { date: '—', runs: 0, runPass: 0, runFail: 0, suites: 0, suitePass: 0, suiteFail: 0, casePass: 0, caseFail: 0, caseOther: 0, cases: 0 };
    const secs = latest.sections || [];
    const bySuite = new Map();
    for (const s of secs) bySuite.set(s.suite, s);
    const latestSuites = [...bySuite.values()];
    let casePass = 0;
    let caseFail = 0;
    let cases = 0;
    for (const s of secs) {
      const rows = s.cases || [];
      if (rows.length) {
        cases += rows.length;
        casePass += rows.filter(c => c.status === 'PASS').length;
        caseFail += rows.filter(c => c.status === 'FAIL').length;
      } else if (s.case_count) {
        cases += s.case_count;
        casePass += s.case_counts?.PASS || 0;
        caseFail += s.case_counts?.FAIL || 0;
      }
    }
    return {
      date: latest.date,
      runs: secs.length,
      runPass: secs.filter(s => s.result === 'PASS').length,
      runFail: secs.filter(s => s.result !== 'PASS').length,
      suites: latestSuites.length,
      suitePass: latestSuites.filter(s => s.result === 'PASS').length,
      suiteFail: latestSuites.filter(s => s.result !== 'PASS').length,
      casePass,
      caseFail,
      caseOther: Math.max(0, cases - casePass - caseFail),
      cases,
    };
  };
  const jSum = summarize('jespen');
  const dSum = summarize('dst');
  const fSum = summarize('ft');
  const pSum = summarize('pf');

  state.pdfPreviousTitle = document.title;
  document.title = t('pdf.trustReportTitle');

  const th = theme(true);
  $('pdf-export-content').innerHTML = `
    <header class="sub-head">
      <p class="eyebrow">${esc(t('pdf.trustReportEyebrow'))}</p>
      <h1 class="hero-headline" style="max-width:none;text-align:start">${esc(t('hero.headline'))}</h1>
      <p class="lede">${esc(t('hero.provenance'))}</p>
      <p class="lede">${esc(t('pdf.generatedOn', { date: today }))}</p>
    </header>
    <section class="pdf-section">
      <h2 class="block-title">${esc(t('pdf.secScale'))}</h2>
      <div class="tiles">
        ${tile({ label: t('hero.statNodesLabel'), value: esc(t('hero.statNodesValue')) })}
        ${tile({ label: t('hero.statDrivesLabel'), value: esc(t('hero.statDrivesValue')) })}
        ${tile({ label: t('hero.statPillarsLabel'), value: esc(t('hero.statPillarsValue')) })}
        ${tile({ label: t('fuzz.tileTargets'), value: String(FUZZ_TARGETS.length) })}
      </div>
    </section>
    ${latestRustfs ? `
    <section class="pdf-section">
      <h2 class="block-title">${esc(t('pdf.secBench'))} (${esc(shortLabel(latestRustfs))})</h2>
      <figure class="panel pdf-chart-panel">
        <div class="panel-head">
          <div><p class="panel-eyebrow">GET · ${esc(metricShort('throughput'))} · MiB/s</p><h3 class="panel-title">${esc(t('pdf.throughputBySize'))}</h3></div>
          <ul class="legend">${legendHtml([
            { label: shortLabel(latestRustfs), color: th.brand },
            ...(minio ? [{ label: shortLabel(minio), color: th.minio }] : []),
          ])}</ul>
        </div>
        <div class="chart-frame pdf-chart-frame"><canvas id="pdf-chart" role="img"></canvas></div>
        <figcaption class="source">${sourceLine(series)}</figcaption>
      </figure>
      <div class="table-wrap pdf-table-wrap">${minio ? compareTable(sizes, minio, latestRustfs, null, 'get') : reportTable(rowsOf(latestRustfs, 'get'), 'get')}</div>
    </section>` : ''}
    <section class="pdf-section">
      <h2 class="block-title">${esc(t('pdf.secSuites'))}</h2>
      <div class="table-wrap pdf-table-wrap">
        <table>
          <thead><tr><th>${esc(t('common.colSuite'))}</th><th>${esc(t('perf.dateCol'))}</th><th class="num">${esc(t('common.status.PASS'))}</th><th class="num">${esc(t('common.status.FAIL'))}</th><th>${esc(t('common.colDetail'))}</th></tr></thead>
          <tbody>
            <tr><td>Jepsen (expansion-gate)</td><td class="mono-id">${ltr(jSum.date)}</td><td class="num">${jSum.casePass}</td><td class="num">${jSum.caseFail}</td><td class="wrap-cell">${esc(t('jepsen.progressLabel', { pass: jSum.casePass, fail: jSum.caseFail, other: jSum.caseOther }))}</td></tr>
            <tr><td>Auto-testing (ft)</td><td class="mono-id">${ltr(fSum.date)}</td><td class="num">${fSum.suitePass}</td><td class="num">${fSum.suiteFail}</td><td class="wrap-cell">${esc(t('auto.partialFoot', { reported: fSum.suites, date: fSum.date }))}</td></tr>
            <tr><td>Auto-testing (pf)</td><td class="mono-id">${ltr(pSum.date)}</td><td class="num">${pSum.runPass}</td><td class="num">${pSum.runFail}</td><td class="wrap-cell">${pSum.runPass} / ${pSum.runs}</td></tr>
            <tr><td>S3 Chaos (Kubernetes)</td><td class="mono-id">—</td><td class="num">—</td><td class="num">—</td><td class="wrap-cell">${esc(t('chaos.k8sStatusValue'))}</td></tr>
            <tr><td>DST (production-ecstore)</td><td class="mono-id">${ltr(dSum.date)}</td><td class="num">${dSum.runPass}</td><td class="num">${dSum.runFail}</td><td class="wrap-cell">${dSum.casePass} / ${dSum.cases}</td></tr>
          </tbody>
        </table>
      </div>
    </section>
    <section class="pdf-section">
      <h2 class="block-title">${esc(t('pdf.secFuzz'))}</h2>
      <p class="lede">${esc(t('fuzz.statusNotice'))}</p>
    </section>`;

  $('pdf-export').hidden = false;
  document.body.classList.add('pdf-exporting');
  window.scrollTo(0, 0);
  $('pdf-export-print').focus();
  await document.fonts?.ready;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  if (latestRustfs && sizes.length) {
    makeChart('pdf-chart', {
      type: 'bar',
      data: {
        labels: sizes,
        datasets: [
          barSet(shortLabel(latestRustfs), sizes.map(sz => valueAt(latestRustfs, 'get', sz, 'throughput')), th.brand),
          ...(minio ? [barSet(shortLabel(minio), sizes.map(sz => valueAt(minio, 'get', sz, 'throughput')), th.minio)] : []),
        ],
      },
      options: chartOptions({ unit: 'MiB/s', labels: true, digits: 2, forceLight: true }),
      plugins: [valueLabels],
    });
  }
}

async function exportComparePdf() {
  lastPdfTrigger = lastModalTrigger || document.activeElement;
  closePdfModal({ restoreFocus: false });
  const report = reports.find(item => item.id === state.pdfReportId);
  if (!report) return;
  const baseline = reports.find(item => item.id === state.pdfBaselineId) || null;
  const op = state.pdfOperation;
  const series = [report, baseline].filter(Boolean);
  const sizes = unionSizes(...series.map(item => rowsOf(item, op)));
  const th = theme(true);
  const reportColor = report.kind === 'minio' ? th.minio : th.brand;
  const baselineColor = baseline?.kind === 'minio' ? th.ref : th.neutralA;
  const datasets = [
    barSet(shortLabel(report), sizes.map(size => valueAt(report, op, size, 'throughput')), reportColor),
    ...(baseline ? [barSet(shortLabel(baseline), sizes.map(size => valueAt(baseline, op, size, 'throughput')), baselineColor)] : []),
  ];
  const chartSource = series.map((item, index) =>
    `${index === 0 ? t('pdf.reportPrefix') : t('pdf.baselinePrefix')} · ${sourceLine([item])}`,
  ).join('<br>');
  const legendItems = [
    { label: `${t('pdf.reportPrefix')} · ${shortLabel(report)}`, color: reportColor },
    ...(baseline ? [{ label: `${t('pdf.baselinePrefix')} · ${shortLabel(baseline)}`, color: baselineColor }] : []),
  ];
  const stamp = baseline ? `${shortLabel(report)} vs ${shortLabel(baseline)}` : shortLabel(report);
  state.pdfPreviousTitle = document.title;
  document.title = t('pdf.compareReportTitle', { stamp, op: op.toUpperCase() });

  $('pdf-export-content').innerHTML = `
    <header class="sub-head">
      <p class="eyebrow">${esc(t('pdf.trustReportEyebrow'))} · ${esc(op.toUpperCase())}</p>
      <h1 class="hero-headline" style="max-width:none;text-align:start">${headline(stamp)}</h1>
      <p class="lede">${esc(t('pdf.generatedOn', { date: new Date().toISOString().slice(0, 10) }))}</p>
    </header>
    <section class="pdf-section">
      <h2 class="block-title">${esc(t('pdf.secEnv'))}</h2>
      <div class="pdf-report-pair">
        <section><h3>${esc(t('pdf.reportPrefix'))} · ${esc(shortLabel(report))}</h3>${pdfSetup(report)}</section>
        ${baseline ? `<section><h3>${esc(t('pdf.baselinePrefix'))} · ${esc(shortLabel(baseline))}</h3>${pdfSetup(baseline)}</section>` : ''}
      </div>
    </section>
    <section class="pdf-section">
      <h2 class="block-title">${esc(t('pdf.secVer'))}</h2>
      <div class="pdf-report-pair">
        ${pdfVersion(report, report.kind === 'minio' ? t('pdf.minioVer') : t('pdf.rustfsVer'))}
        ${baseline ? pdfVersion(baseline, baseline.kind === 'minio' ? t('pdf.minioVer') : t('pdf.rustfsVer')) : ''}
      </div>
    </section>
    <section class="pdf-section">
      <h2 class="block-title">${esc(t('pdf.secData'))}</h2>
      <figure class="panel pdf-chart-panel">
        <div class="panel-head">
          <div><p class="panel-eyebrow">${esc(op.toUpperCase())} · ${esc(metricShort('throughput'))} · MiB/s</p><h3 class="panel-title">${esc(t('pdf.throughputBySize'))}</h3></div>
          <ul class="legend">${legendHtml(legendItems)}</ul>
        </div>
        ${sizes.length ? `<div class="chart-frame pdf-chart-frame"><canvas id="pdf-chart" role="img"></canvas></div>` : `<p class="table-empty">${esc(t('pdf.noDataOp'))}</p>`}
        <figcaption class="source">${chartSource}</figcaption>
      </figure>
      <div class="table-wrap pdf-table-wrap">${
        baseline
          ? compareTable(sizes, baseline, report, null, op)
          : reportTable(rowsOf(report, op), op)
      }</div>
    </section>`;

  $('pdf-export').hidden = false;
  document.body.classList.add('pdf-exporting');
  window.scrollTo(0, 0);
  $('pdf-export-print').focus();
  await document.fonts?.ready;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  if (sizes.length) {
    makeChart('pdf-chart', {
      type: 'bar',
      data: { labels: sizes, datasets },
      options: chartOptions({ unit: 'MiB/s', labels: true, digits: 2, forceLight: true }),
      plugins: [valueLabels],
    });
  }
}

function closePdfExport() {
  if (!document.body.classList.contains('pdf-exporting')) return;
  charts['pdf-chart']?.destroy();
  delete charts['pdf-chart'];
  document.body.classList.remove('pdf-exporting');
  $('pdf-export').hidden = true;
  if (state.pdfPreviousTitle) document.title = state.pdfPreviousTitle;
  state.pdfPreviousTitle = null;
  if (lastPdfTrigger && typeof lastPdfTrigger.focus === 'function') {
    lastPdfTrigger.focus();
  }
  lastPdfTrigger = null;
}
