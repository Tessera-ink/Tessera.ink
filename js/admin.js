(function () {
  const cfg = window.TESSERA_CONFIG || {};
  const db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'value') n.value = v; else n.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach((k) => k != null && n.append(k));
    return n;
  };
  const toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = 'none'), 2500); };
  const fail = (e) => { console.error(e); toast('Ошибка: ' + (e.message || e)); };

  // ---------- вход ----------
  async function boot() {
    const { data } = await db.auth.getSession();
    if (data.session) showApp(data.session.user); else $('#login').hidden = false;
  }
  $('#login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const { data, error } = await db.auth.signInWithPassword({ email: f.get('email'), password: f.get('password') });
    if (error) { $('#loginMsg').textContent = 'Неверная почта или пароль'; return; }
    $('#login').hidden = true; showApp(data.user);
  });
  $('#forgot').addEventListener('click', async () => {
    const email = $('#login [name=email]').value;
    if (!email) { $('#loginMsg').textContent = 'Впишите почту, и мы пришлём ссылку для смены пароля'; return; }
    await db.auth.resetPasswordForEmail(email, { redirectTo: location.href });
    $('#loginMsg').textContent = 'Если такая почта есть, письмо со ссылкой уже отправлено';
  });
  $('#logout').addEventListener('click', async () => { await db.auth.signOut(); location.reload(); });
  async function askNewPassword(title) {
    const p = prompt(title + '\nНовый пароль (не короче 8 символов):');
    if (!p) return;
    if (p.length < 8) { toast('Пароль слишком короткий'); return; }
    const { error } = await db.auth.updateUser({ password: p });
    toast(error ? 'Не удалось сменить пароль: ' + error.message : 'Пароль изменён');
  }
  $('#changePass').addEventListener('click', () => askNewPassword('Смена пароля.'));
  // Ссылка из письма-приглашения или «забыли пароль»: сразу предложить задать пароль
  const fromEmailLink = /type=(invite|recovery)/.test(location.hash);
  let asked = false;
  db.auth.onAuthStateChange((event) => {
    if (!asked && (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && fromEmailLink))) {
      asked = true;
      setTimeout(() => askNewPassword('Придумайте свой пароль для входа в админку.'), 300);
    }
  });

  // ---------- разделы ----------
  const SECTIONS = [
    { id: 'main', name: 'Основное', render: renderMain },
    { id: 'photos', name: 'Фото', render: renderPhotos },
    { id: 'tabs', name: 'Вкладки галереи', render: () => listEditor({
      table: 'tabs', title: 'Вкладки галереи', hint: 'Например «Эскизы», «Готовые работы». Удаление вкладки удаляет и её фото.',
      fields: [{ k: 'name', label: 'Название' }, { k: 'sort', label: 'Порядок', type: 'number' }] }) },
    { id: 'cats', name: 'Категории', render: () => listEditor({
      table: 'categories', title: 'Категории тату', hint: 'Стили: графика, минимализм, реализм… Категории без фото на сайте не показываются.',
      fields: [{ k: 'name', label: 'Название' }, { k: 'sort', label: 'Порядок', type: 'number' }] }) },
    { id: 'prices', name: 'Цены', render: () => listEditor({
      table: 'prices', title: 'Прайс', hint: 'Цена пишется как текст: «от 15 000 ₸», «договорная».',
      fields: [{ k: 'title', label: 'Позиция' }, { k: 'price', label: 'Цена' }, { k: 'note', label: 'Комментарий' }, { k: 'sort', label: 'Порядок', type: 'number' }] }) },
    { id: 'sales', name: 'Акции', render: () => listEditor({
      table: 'sales', title: 'Акции', hint: 'Если нет ни одной активной акции, конверт на сайте скрывается.',
      fields: [{ k: 'title', label: 'Название' }, { k: 'discount', label: 'Скидка (например −20%)' }, { k: 'until', label: 'До какого числа' },
        { k: 'terms', label: 'Условия', type: 'textarea' }, { k: 'active', label: 'Показывать на сайте', type: 'checkbox' }, { k: 'sort', label: 'Порядок', type: 'number' }] }) },
    { id: 'info', name: 'Важно знать', render: () => listEditor({
      table: 'info', title: 'Важно знать', hint: 'Заживление, противопоказания, уход, предоплата. Можно добавить свои блоки.',
      fields: [{ k: 'title', label: 'Заголовок' }, { k: 'body', label: 'Текст', type: 'textarea' }, { k: 'sort', label: 'Порядок', type: 'number' }] }) }
  ];
  let current = 'main';
  function showApp(user) {
    $('#app').hidden = false; $('#who').textContent = 'Вы вошли как ' + user.email;
    drawNav(); open(current);
  }
  function drawNav() {
    $('#nav').replaceChildren(...SECTIONS.map((s) => el('button', { class: s.id === current ? 'on' : null, onclick: () => open(s.id) }, s.name)));
  }
  async function open(id) {
    current = id; drawNav();
    $('#panel').replaceChildren(el('p', { class: 'hint' }, 'Загрузка…'));
    try { $('#panel').replaceChildren(await SECTIONS.find((s) => s.id === id).render()); } catch (e) { fail(e); }
  }

  // ---------- поле формы ----------
  function field(f, value) {
    if (f.type === 'textarea') return el('label', {}, f.label, el('textarea', { name: f.k }, value || ''));
    if (f.type === 'checkbox') return el('label', { style: 'display:flex;gap:8px;align-items:center' }, el('input', { type: 'checkbox', name: f.k, checked: value !== false, style: 'width:auto' }), f.label);
    return el('label', {}, f.label, el('input', { name: f.k, type: f.type || 'text', value: value ?? '' }));
  }
  function readForm(form, fields) {
    const o = {};
    fields.forEach((f) => {
      const n = form.elements[f.k];
      o[f.k] = f.type === 'checkbox' ? n.checked : f.type === 'number' ? Number(n.value || 0) : n.value.trim() || null;
    });
    return o;
  }

  // ---------- универсальный список ----------
  async function listEditor({ table, title, hint, fields }) {
    const { data, error } = await db.from(table).select('*').order('sort');
    if (error) throw error;
    const wrap = el('div', {}, el('h2', {}, title), el('p', { class: 'hint' }, hint));
    const card = (row) => {
      const form = el('form', { class: 'card' }, fields.map((f) => field(f, row ? row[f.k] : (f.k === 'sort' ? (data.length + 1) : undefined))),
        el('div', { class: 'actions' }, el('button', { class: 'btn' }, row ? 'Сохранить' : 'Добавить'),
          row ? el('button', { type: 'button', class: 'btn danger', onclick: async () => {
            if (!confirm('Удалить?')) return;
            const { error } = await db.from(table).delete().eq('id', row.id); if (error) return fail(error); toast('Удалено'); open(current);
          } }, 'Удалить') : null));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = readForm(form, fields);
        const res = row ? await db.from(table).update(v).eq('id', row.id) : await db.from(table).insert(v);
        if (res.error) return fail(res.error);
        toast('Сохранено'); if (!row) open(current);
      });
      return form;
    };
    data.forEach((r) => wrap.append(card(r)));
    wrap.append(el('h2', { style: 'margin-top:24px' }, '+ Новая запись'), card(null));
    return wrap;
  }

  // ---------- загрузка фото ----------
  async function shrink(file, max = 1800) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    const img = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise((r) => c.toBlob((b) => r(b || file), 'image/jpeg', 0.85));
  }
  async function upload(file) {
    const blob = await shrink(file);
    const path = Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
    const { error } = await db.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
    return db.storage.from('photos').getPublicUrl(path).data.publicUrl;
  }
  const storagePath = (url) => (url || '').split('/storage/v1/object/public/photos/')[1];

  // ---------- Основное ----------
  async function renderMain() {
    const { data, error } = await db.from('settings').select('*').eq('id', 1).single();
    if (error) throw error;
    const fields = [
      { k: 'alias', label: 'Псевдоним (крупно на главной)' }, { k: 'tagline', label: 'Подзаголовок на главной' },
      { k: 'artist_name', label: 'Имя' }, { k: 'city', label: 'Город' }, { k: 'address', label: 'Адрес студии (для карты)' },
      { k: 'hours', label: 'Часы работы', type: 'textarea' }, { k: 'telegram', label: 'Telegram: ник или ссылка (для записи)' },
      { k: 'instagram', label: 'Instagram: ник или ссылка' }, { k: 'price_note', label: 'Комментарий к ценам', type: 'textarea' }
    ];
    const heroInput = el('input', { type: 'file', accept: 'image/*' });
    const form = el('form', { class: 'card' }, el('h2', {}, 'Основное'), fields.map((f) => field(f, data[f.k])),
      el('label', {}, 'Главное фото (лучше чёрно-белое, горизонтальное)', heroInput),
      data.hero_image ? el('img', { src: data.hero_image, style: 'max-width:240px' }) : null,
      el('div', { class: 'actions' }, el('button', { class: 'btn' }, 'Сохранить')));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const v = readForm(form, fields);
        if (heroInput.files[0]) v.hero_image = await upload(heroInput.files[0]);
        const { error } = await db.from('settings').update(v).eq('id', 1);
        if (error) throw error; toast('Сохранено'); open('main');
      } catch (err) { fail(err); }
    });
    return form;
  }

  // ---------- Фото ----------
  async function renderPhotos() {
    const [t, c, p] = await Promise.all([db.from('tabs').select('*').order('sort'), db.from('categories').select('*').order('sort'), db.from('photos').select('*').order('sort')]);
    if (t.error || c.error || p.error) throw (t.error || c.error || p.error);
    const tabs = t.data, cats = c.data;
    if (!tabs.length) return el('p', { class: 'hint' }, 'Сначала создайте хотя бы одну вкладку в разделе «Вкладки галереи».');
    const tabSel = (v) => el('select', { name: 'tab_id' }, tabs.map((x) => el('option', { value: x.id, selected: x.id === v }, x.name)));
    const catSel = (v) => el('select', { name: 'category_id' }, el('option', { value: '' }, '— без категории —'), cats.map((x) => el('option', { value: x.id, selected: x.id === v }, x.name)));
    const files = el('input', { type: 'file', accept: 'image/*', multiple: true, required: true });
    const up = el('form', { class: 'card' }, el('h2', {}, 'Загрузить фото'), el('p', { class: 'hint' }, 'Можно выбрать сразу несколько фото с телефона.'),
      el('div', { class: 'row2' }, el('label', {}, 'Вкладка', tabSel()), el('label', {}, 'Категория', catSel())),
      el('label', {}, 'Подпись (необязательно)', el('input', { name: 'title' })), el('label', {}, 'Файлы', files),
      el('div', { class: 'actions' }, el('button', { class: 'btn' }, 'Загрузить')));
    up.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('button', up); btn.disabled = true;
      try {
        const base = { tab_id: up.elements.tab_id.value, category_id: up.elements.category_id.value || null, title: up.elements.title.value.trim() || null };
        let n = p.data.length;
        for (const f of files.files) {
          btn.textContent = 'Загружаю ' + (n - p.data.length + 1) + ' из ' + files.files.length + '…';
          const image_url = await upload(f);
          const { error } = await db.from('photos').insert({ ...base, image_url, sort: ++n });
          if (error) throw error;
        }
        toast('Фото загружены'); open('photos');
      } catch (err) { fail(err); btn.disabled = false; btn.textContent = 'Загрузить'; }
    });
    const wrap = el('div', {}, up);
    tabs.forEach((tab) => {
      const mine = p.data.filter((x) => x.tab_id === tab.id);
      wrap.append(el('h2', { style: 'margin-top:24px' }, tab.name + ' (' + mine.length + ')'));
      wrap.append(el('div', { class: 'photos' }, mine.map((ph) => {
        const f = el('form', { class: 'card' }, el('img', { src: ph.image_url, alt: '' }),
          el('input', { name: 'title', value: ph.title || '', placeholder: 'Подпись' }), tabSel(ph.tab_id), catSel(ph.category_id),
          el('input', { name: 'sort', type: 'number', value: ph.sort, title: 'Порядок' }),
          el('div', { class: 'actions' }, el('button', { class: 'btn' }, 'OK'), el('button', { type: 'button', class: 'btn danger', onclick: async () => {
            if (!confirm('Удалить фото?')) return;
            const { error } = await db.from('photos').delete().eq('id', ph.id); if (error) return fail(error);
            const sp = storagePath(ph.image_url); if (sp) await db.storage.from('photos').remove([sp]);
            toast('Удалено'); open('photos');
          } }, 'Удалить')));
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const { error } = await db.from('photos').update({ title: f.elements.title.value.trim() || null, tab_id: f.elements.tab_id.value,
            category_id: f.elements.category_id.value || null, sort: Number(f.elements.sort.value || 0) }).eq('id', ph.id);
          if (error) return fail(error); toast('Сохранено');
        });
        return f;
      })));
    });
    return wrap;
  }

  boot().catch(fail);
})();
