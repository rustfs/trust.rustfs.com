/* The two option values are the complete list of previewable documents. */
(function () {
  'use strict';

  const { initLang, setLang, listLocales, t } = window.RFS_I18N;
  const language = document.getElementById('agent-language');
  const picker = document.getElementById('agent-doc');
  const original = document.getElementById('agent-open');
  const preview = document.getElementById('agent-preview');
  const status = document.getElementById('agent-status');
  const copy = document.getElementById('agent-copy');
  const label = copy.querySelector('span');
  const url = new URL(location.href);
  let request;
  let resetTimer;

  function translate() {
    document.title = t('meta.titleWithTab', { tab: t('agent.title') });
    language.setAttribute('aria-label', t('nav.languageAria'));
    document.querySelectorAll('[data-i18n]').forEach(el => {
      el.textContent = t(el.dataset.i18n);
    });
  }

  function message(key) {
    if (key) status.dataset.i18n = key;
    else delete status.dataset.i18n;
    status.textContent = key ? t(key) : '';
  }

  function resetCopy() {
    clearTimeout(resetTimer);
    copy.dataset.copied = 'false';
    label.dataset.i18n = 'perf.copy';
    label.textContent = t('perf.copy');
  }

  async function load() {
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    const path = picker.value;
    original.href = path;
    document.getElementById('agent-path').textContent = path;
    preview.parentElement.hidden = true;
    resetCopy();
    message('agent.loading');
    try {
      const response = await fetch(path, { signal, cache: 'no-cache' });
      if (!response.ok) throw new Error(response.status);
      const text = await response.text();
      if (signal.aborted) return;
      preview.textContent = text;
      preview.parentElement.hidden = false;
      preview.scrollTop = 0;
      message('');
    } catch {
      if (!signal.aborted) message('agent.error');
    }
  }

  copy.addEventListener('click', async () => {
    const { signal } = request;
    try {
      await navigator.clipboard.writeText(preview.textContent);
      if (signal.aborted) return;
      message('');
      copy.dataset.copied = 'true';
      label.dataset.i18n = 'perf.copied';
      label.textContent = t('perf.copied');
      clearTimeout(resetTimer);
      resetTimer = setTimeout(resetCopy, 1800);
    } catch {
      if (signal.aborted) return;
      resetCopy();
      window.getSelection()?.selectAllChildren(preview);
      message('agent.copyError');
    }
  });

  for (const { code, nativeName } of listLocales()) language.add(new Option(nativeName, code));
  language.value = initLang();
  language.parentElement.hidden = false;
  language.addEventListener('change', () => {
    url.searchParams.set('lang', setLang(language.value));
    history.replaceState(null, '', url);
    translate();
  });
  translate();

  // A native select only accepts exact option values. Ignore unknown paths and "from".
  picker.value = url.searchParams.get('doc');
  if (picker.selectedIndex < 0) picker.selectedIndex = 0;
  picker.addEventListener('change', () => {
    url.searchParams.set('doc', picker.value);
    history.replaceState(null, '', url);
    load();
  });
  document.getElementById('agent-reader').hidden = false;
  load();
})();
