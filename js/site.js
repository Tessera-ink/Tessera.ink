(function () {
  const cfg = window.TESSERA_CONFIG || {};
  const db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
    }
    kids.flat().forEach((k) => k != null && n.append(k));
    return n;
  };
  const byOrder = (a, b) => (a.sort || 0) - (b.sort || 0);
  const tgUrl = (v) => !v ? null : /^https?:/.test(v) ? v : 'https://t.me/' + v.replace(/^@/, '');
  const igUrl = (v) => !v ? null : /^https?:/.test(v) ? v : 'https://instagram.com/' + v.replace(/^@/, '');
  const igName = (v) => /^https?:/.test(v) ? '@' + v.replace(/\/+$/, '').split('/').pop() : '@' + v.replace(/^@/, '');

  async function load() {
    const q = (t) => db.from(t).select('*');
    const [s, tabs, cats, photos, prices, sales, info] = await Promise.all([
      db.from('settings').select('*').eq('id', 1).maybeSingle(), q('tabs'), q('categories'), q('photos'), q('prices'), q('sales'), q('info')
    ]);
    renderSettings(s.data || {});
    renderGallery((tabs.data || []).sort(byOrder), (cats.data || []).sort(byOrder), (photos.data || []).sort(byOrder));
    renderPrices((prices.data || []).sort(byOrder));
    renderSales((sales.data || []).filter((x) => x.active).sort(byOrder));
    renderInfo((info.data || []).sort(byOrder));
  }

  function renderSettings(s) {
    $$('[data-f]').forEach((n) => {
      const v = s[n.dataset.f];
      if (v) n.textContent = (n.dataset.prefix || '') + v;
    });
    if (s.alias) document.title = s.alias + ' — ' + (s.tagline || 'тату-мастер');
    if (s.hero_image) $('.hero').style.backgroundImage = 'url("' + encodeURI(s.hero_image) + '")';
    const tg = tgUrl(s.telegram);
    if (tg) $$('[data-tg]').forEach((a) => { a.href = tg; a.target = '_blank'; a.rel = 'noopener'; });
    const ig = igUrl(s.instagram);
    if (ig) {
      $$('[data-ig]').forEach((a) => { a.href = ig; a.hidden = false; });
      $$('[data-ig-name]').forEach((n) => { n.textContent = igName(s.instagram); });
    }
    const place = [s.city, s.address].filter(Boolean).join(', ');
    if (place) $('#map').src = 'https://maps.google.com/maps?q=' + encodeURIComponent(place) + '&z=16&output=embed';
    else $('.map').hidden = true;
  }

  function renderGallery(tabs, cats, photos) {
    let tab = tabs[0] && tabs[0].id, cat = null;
    const catName = Object.fromEntries(cats.map((c) => [c.id, c.name]));
    const draw = () => {
      $('#tabs').replaceChildren(...tabs.map((t) => el('button', { class: t.id === tab ? 'on' : '', onclick: () => { tab = t.id; draw(); } }, t.name)));
      const used = new Set(photos.filter((p) => p.tab_id === tab).map((p) => p.category_id));
      const shown = cats.filter((c) => used.has(c.id));
      $('#cats').replaceChildren(...(shown.length ? [{ id: null, name: 'Все' }, ...shown] : []).map((c) =>
        el('button', { class: c.id === cat ? 'on' : '', onclick: () => { cat = c.id; draw(); } }, c.name)));
      const list = photos.filter((p) => p.tab_id === tab && (!cat || p.category_id === cat));
      $('#grid').replaceChildren(...(list.length ? list.map((p, i) => el('figure', { onclick: () => openLightbox(p.image_url) },
        el('img', { src: p.image_url, alt: p.title || 'Тату', loading: 'lazy' }),
        el('figcaption', {}, [p.title || catName[p.category_id] || '', ' [' + String(i + 1).padStart(2, '0') + '.]'].join('')))) :
        [el('p', { class: 'empty' }, 'Скоро здесь появятся работы')]));
    };
    draw();
  }

  function openLightbox(src) { const lb = $('#lightbox'); $('img', lb).src = src; lb.classList.add('open'); }
  $('#lightbox').addEventListener('click', () => $('#lightbox').classList.remove('open'));

  function renderPrices(rows) {
    $('#priceList').replaceChildren(...rows.map((r) => el('div', { class: 'price' },
      el('b', {}, r.title), el('em', {}, r.price || ''), r.note ? el('small', {}, r.note) : null)));
  }

  function renderSales(rows) {
    $('#sales').hidden = !rows.length;
    $$('[data-sales-link]').forEach((a) => { a.hidden = !rows.length; });
    $('#salesList').replaceChildren(...rows.map((r, i) => el('div', { class: 'sale' },
      el('span', { class: 'small' }, '(' + String(i + 1).padStart(2, '0') + '.)'),
      el('h3', {}, r.title),
      (r.discount || r.until) ? el('span', { class: 'serif', style: 'font-size:24px' }, [r.discount, r.until ? 'до ' + r.until : ''].filter(Boolean).join(' ')) : null,
      r.terms ? el('p', {}, r.terms) : null)));
  }

  function renderInfo(rows) {
    $('#info').replaceChildren(...rows.map((r, i) => el('div', {},
      el('span', {}, '(' + String(i + 1).padStart(2, '0') + '.)'),
      el('article', {}, el('h3', {}, r.title), el('p', {}, r.body || '')))));
  }

  const modal = $('#salesModal');
  $('#openSales').addEventListener('click', () => modal.classList.add('open'));
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) modal.classList.remove('open'); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { modal.classList.remove('open'); $('#lightbox').classList.remove('open'); } });

  load().catch((e) => console.error('Не удалось загрузить данные', e));
})();
