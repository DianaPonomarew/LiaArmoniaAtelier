(() => {
  'use strict';
  const all = selector => Array.from(document.querySelectorAll(selector));
  const menu = document.getElementById('house-menu');
  const toggle = document.querySelector('#site-head .menu-trigger');
  const compact = matchMedia('(max-width: 1079px)');
  function setMenu(open) {
    toggle.hidden = !compact.matches;
    menu.hidden = compact.matches && !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Close' : 'Menu';
  }
  setMenu(false);
  compact.addEventListener('change', () => setMenu(false));
  toggle.addEventListener('click', () => setMenu(menu.hidden));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && compact.matches && !menu.hidden) {
      setMenu(false);
      toggle.focus();
    }
  });

  // Preserve direct links to the individual service disclosures.
  function openService() {
    const row = document.getElementById(location.hash.slice(1));
    if (row?.matches('details.sa-service')) row.open = true;
  }
  openService();
  window.addEventListener('hashchange', openService);

  const preference = 'lia_currency';
  const cacheKey = 'lia_usd_eur_quote_v1';
  const lifetime = 12 * 60 * 60 * 1000;
  const buttons = all('[data-currency]');
  const switches = all('.exchange');
  const notes = all('[data-fx-note]');
  const amounts = all('[data-usd]').map(el => ({el, usd: el.textContent, amount: Number(el.dataset.usd)}));
  const eur = new Intl.NumberFormat('en-IE', {style:'currency', currency:'EUR'});
  let current = 'USD';
  let pending;
  let revision = 0;
  let refresh;

  function get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function put(key, value) {
    try { if (get(key) !== value) localStorage.setItem(key, value); } catch { /* Session-only display. */ }
  }
  function valid(quote) {
    const age = Date.now() - quote?.time;
    const day = Date.now() - Date.parse(quote?.date);
    return Number.isFinite(quote?.rate) && quote.rate > 0 && age >= 0 && age < lifetime &&
      day >= -86400000 && day < 7 * 86400000;
  }
  function readQuote() {
    try {
      const saved = JSON.parse(get(cacheKey));
      if (valid(saved)) return saved;
    } catch { /* Ignore damaged cache. */ }
    if (!pending) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8500);
      pending = fetch('/api/design-edition-config?view=eur', {signal:controller.signal})
        .then(response => response.ok ? response.json() : null)
        .then(data => {
          const quote = {time:Date.now(), rate:data?.rate, date:data?.date};
          if (!valid(quote)) return null;
          put(cacheKey, JSON.stringify(quote));
          return quote;
        }).catch(() => null).finally(() => { clearTimeout(timeout); pending = undefined; });
    }
    return pending;
  }
  async function select(currency, persist = false) {
    const id = ++revision;
    clearTimeout(refresh);
    const wantsEuro = currency === 'EUR';
    switches.forEach(node => node.setAttribute('aria-busy', String(wantsEuro)));
    const quote = wantsEuro ? await readQuote() : null;
    if (id !== revision) return;
    current = quote ? 'EUR' : 'USD';
    if (persist || (wantsEuro && !quote)) put(preference, current);
    amounts.forEach(({el, usd, amount}) => {
      el.textContent = quote ? eur.format(quote.rate * amount) : usd;
    });
    notes.forEach(note => { note.hidden = !quote; });
    buttons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.currency === current)));
    switches.forEach(node => {
      node.setAttribute('aria-busy', 'false');
      node.querySelector('[role=status]').textContent = wantsEuro && !quote ? 'EUR unavailable. Showing USD.' : '';
    });
    if (quote) refresh = setTimeout(() => select('EUR'), Math.max(1000, quote.time + lifetime - Date.now()));
  }
  switches.forEach(node => { node.hidden = false; });
  buttons.forEach(btn => btn.addEventListener('click', () => select(btn.dataset.currency, true)));
  window.addEventListener('storage', e => {
    if (e.key === preference || e.key === null) select(e.newValue);
  });
  window.addEventListener('pageshow', e => {
    if (e.persisted) { setMenu(false); select(get(preference) || current); }
  });
  select(get(preference));
})();
