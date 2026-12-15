/* UymaUy MVP — superadmin paneli: moderatsiya, agentliklar, portal foydalanuvchilari, sozlamalar, audit. */
(function () {
  'use strict';
  const S = U.session('admin');
  let user = null;
  let run = () => {};

  function current() {
    const s = S.get();
    const u = s && U.get('users', s.userId);
    return u && u.role === 'superadmin' && u.active ? u : null;
  }
  const realAgencies = () => U.all('agencies').filter((a) => !a.isPlatform);
  const log = (action, details, agencyId) => U.audit(user.name, action, details, agencyId);

  function opts() {
    const pending = U.all('listings').filter((l) => l.status === 'pending').length;
    return {
      brand: 'UymaUy', sub: 'Superadmin paneli', mark: 'U',
      nav: () => [
        { href: '#/', icon: 'chart', label: 'Bosh sahifa' },
        { href: '#/moderation', icon: 'shield', label: 'Moderatsiya', count: pending },
        { href: '#/listings', icon: 'home', label: "Barcha e'lonlar" },
        { href: '#/agencies', icon: 'building', label: 'Agentliklar' },
        { href: '#/users', icon: 'users', label: 'Portal foydalanuvchilari' },
        { group: 'Platforma' },
        { href: '#/finance', icon: 'wallet', label: 'Moliya' },
        { href: '#/settings', icon: 'settings', label: 'Sozlamalar' },
        { href: '#/audit', icon: 'list', label: 'Audit jurnali' },
        { href: '#/data', icon: 'refresh', label: "Ma'lumotlar" },
      ],
      user: () => ({ name: user.name, sub: 'superadmin' }),
      right: () => '<a class="pill" href="index.html" target="_blank" rel="noopener">' + U.icon('eye') + 'Portal</a><a class="pill" href="crm.html" target="_blank" rel="noopener">' + U.icon('building') + 'CRM</a>',
      onLogout: () => { log('Chiqdi', 'Superadmin'); S.clear(); run(); },
    };
  }
  const page = (title, html) => U.appRender(opts(), title, html);
  const agencyName = (id) => { const a = U.agencyOf(id); return a ? a.name : '—'; };

  /* ---------------- Bosh sahifa ---------------- */
  function dashboard() {
    const ls = U.all('listings');
    const month = new Date(); month.setDate(month.getDate() - 30);
    const tx = U.all('transactions');
    const revenue = tx.filter((t) => (t.kind === 'tariff' || t.kind === 'top') && new Date(t.createdAt) > month).reduce((s, t) => s - t.amount, 0)
      + tx.filter((t) => t.kind === 'top_payment' && new Date(t.createdAt) > month).reduce((s, t) => s + t.amount, 0);
    const pub = U.publicListings();
    const c = page('Bosh sahifa', `
      <div class="stats">
        <a class="stat" href="#/agencies"><span>${U.icon('building')}Agentliklar</span><b>${realAgencies().filter((a) => a.isActive).length}</b><small>${realAgencies().filter((a) => !a.isActive).length} ta o'chirilgan</small></a>
        <a class="stat" href="#/listings?status=published"><span>${U.icon('home')}Portaldagi e'lonlar</span><b>${pub.length}</b><small>${ls.length} ta jami</small></a>
        <a class="stat" href="#/moderation"><span>${U.icon('shield')}Moderatsiyada</span><b>${ls.filter((l) => l.status === 'pending').length}</b><small>tekshiruv kutmoqda</small></a>
        <a class="stat" href="#/users"><span>${U.icon('users')}Portal foydalanuvchilari</span><b>${U.all('portalUsers').length}</b><small>${U.all('leads').filter((x) => new Date(x.createdAt) > month).length} ta so'rov (30 kun)</small></a>
        <a class="stat" href="#/finance"><span>${U.icon('wallet')}Daromad (30 kun)</span><b>${U.som(revenue)}</b><small>tarif + TOP</small></a>
      </div>
      <div class="two-col">
        <div class="card"><h3>Portaldagi e'lonlar — tumanlar bo'yicha</h3>${U.bars(U.DISTRICTS.map((d) => [d.name, pub.filter((l) => l.district === d.slug).length]))}</div>
        <div class="card"><div class="card-title"><h3>So'nggi harakatlar</h3><a href="#/audit">Barchasi</a></div>
          ${U.all('audit').slice(0, 8).map((x) => `<div class="list-row"><div class="grow"><div class="t">${U.esc(x.action)} <span class="muted">${U.esc(x.details)}</span></div><div class="muted small">${U.esc(x.actor)}${x.agencyId ? ' · ' + U.esc(agencyName(x.agencyId)) : ''} · ${U.ago(x.at)}</div></div></div>`).join('')}</div>
      </div>
      <div class="card mt"><h3>Agentliklar reytingi</h3>${U.bars(realAgencies().map((a) => [a.name, pub.filter((l) => l.agencyId === a.id).length]))}</div>`);
    return c;
  }

  /* ---------------- Moderatsiya ---------------- */
  function moderation() {
    const rows = U.all('listings').filter((l) => l.status === 'pending').sort((a, b) => new Date(a.updatedAt || a.createdAt) - new Date(b.updatedAt || b.createdAt));
    const c = page('Moderatsiya', `
      <div class="page-head"><h2>Moderatsiya navbati <span class="muted" style="font-size:15px">${rows.length}</span></h2>
        <span class="muted small">Moderatsiya: ${U.db().settings.moderation ? 'yoqilgan' : "o'chirilgan (agentlik e'lonlari darhol chiqadi)"} · <a href="#/settings">sozlash</a></span></div>
      ${rows.length ? rows.map((l) => { const a = U.agencyOf(l.agencyId); const owner = l.portalOwnerId ? U.get('portalUsers', l.portalOwnerId) : null; const errors = U.publishErrors(l);
        return `<div class="card"><div class="row" style="align-items:flex-start;gap:18px">
          <div style="display:flex;gap:6px;flex-wrap:wrap;max-width:360px">${l.photos.slice(0, 4).map((ph, i) => `<img src="${U.esc(ph)}" alt="" style="width:${i ? 110 : 340}px;height:${i ? 80 : 230}px;object-fit:cover;border-radius:10px">`).join('')}</div>
          <div class="grow" style="min-width:260px"><h3>#${l.id} ${U.esc(U.listingTitle(l))} — ${U.priceLabel(l)}</h3>
            <div class="muted small mb">${a.isPlatform ? `Xususiy sotuvchi: ${U.esc(owner ? owner.name + ', ' + U.phone(owner.phone) : '—')}` : `Agentlik: <b>${U.esc(a.name)}</b> · agent ${U.esc(U.userName(l.agentId))}`} · ${U.ago(l.updatedAt || l.createdAt)}</div>
            <dl class="kv"><dt>Manzil</dt><dd>${U.esc(U.district(l.district).name)}, ${U.esc(l.address)}${l.landmark ? ' (' + U.esc(l.landmark) + ')' : ''}</dd>
              <dt>Parametrlar</dt><dd>${U.DEALS[l.deal]} · ${U.TYPES[l.type]}${l.rooms ? ' · ' + l.rooms + ' xona' : ''} · ${l.area} m²${l.type === 'apartment' ? ` · ${l.floor}/${l.floors} qavat` : ''}</dd>
              <dt>Tavsif</dt><dd style="white-space:pre-line">${U.esc(l.description)}</dd></dl>
            ${errors.length ? `<div class="alert alert-warn mt">Avtomatik tekshiruv: ${U.esc(errors.join(', '))}</div>` : '<div class="alert alert-ok mt">Avtomatik tekshiruvdan o\'tdi</div>'}
            <div class="row"><button class="btn btn-success" data-ok="${l.id}">${U.icon('check')} Tasdiqlash</button><button class="btn btn-danger" data-no="${l.id}">${U.icon('x')} Rad etish</button></div>
          </div></div></div>`; }).join('') : `<div class="card empty">${U.icon('check')}Navbat bo'sh. Barcha e'lonlar ko'rib chiqilgan.</div>`}`);
    U.$$('[data-ok]', c).forEach((b) => { b.onclick = () => { const l = U.get('listings', b.dataset.ok); U.update('listings', l.id, { status: 'published', publishedAt: U.now(), rejectNote: '' }); log("E'lon tasdiqlandi", '#' + l.id, l.agencyId); U.toast("E'lon portalda chiqdi"); run(); }; });
    U.$$('[data-no]', c).forEach((b) => { b.onclick = () => reject(U.get('listings', b.dataset.no)); });
  }
  function reject(l) {
    const reasons = ['Rasmlar sifatsiz yoki boshqa uyga tegishli', "Narx noto'g'ri ko'rsatilgan", "Tavsif to'liq emas", 'Takroriy e\'lon', "Manzil noto'g'ri"];
    U.modal({
      title: `E'lon #${l.id} ni rad etish`,
      body: `<form id="rf"><div class="chips mb" style="display:flex;flex-wrap:wrap;gap:6px">${reasons.map((r) => `<button type="button" class="btn btn-sm btn-ghost" data-r="${U.esc(r)}">${U.esc(r)}</button>`).join('')}</div>
        <label class="field"><span>Sabab (e'lon egasiga ko'rinadi)</span><textarea class="input" name="note" rows="3" maxlength="500"></textarea></label></form>`,
      onOpen: (w) => U.$$('[data-r]', w).forEach((b) => { b.onclick = () => { U.$('textarea', w).value = b.dataset.r; }; }),
      actions: [{ label: 'Bekor qilish', cls: 'btn-ghost' }, { label: 'Rad etish', cls: 'btn-danger', onClick: (w) => {
        const f = U.$('#rf', w); const note = f.note.value.trim();
        if (note.length < 5) return U.showErrors(f, { note: 'Sababni yozing' }) && false;
        U.update('listings', l.id, { status: 'rejected', rejectNote: note });
        log("E'lon rad etildi", `#${l.id}: ${note}`, l.agencyId);
        U.toast('Rad etildi');
        run();
      } }],
    });
  }

  /* ---------------- Barcha e'lonlar ---------------- */
  function listings(p, q) {
    let rows = U.all('listings').slice();
    if (q.status) rows = rows.filter((l) => l.status === q.status);
    if (q.agency) rows = rows.filter((l) => l.agencyId === Number(q.agency));
    if (q.s) { const s = q.s.toLowerCase(); rows = rows.filter((l) => (l.id + ' ' + U.listingTitle(l) + ' ' + l.address).toLowerCase().includes(s)); }
    rows.sort((a, b) => b.id - a.id);
    const c = page("Barcha e'lonlar", `
      <form class="toolbar" id="tb"><input class="input" type="search" name="s" placeholder="ID yoki manzil" value="${U.esc(q.s || '')}">
        <select class="select" name="status">${U.options(Object.fromEntries(Object.entries(U.LISTING_STATUS).map(([k, v]) => [k, v[0]])), q.status, 'Barcha holatlar')}</select>
        <select class="select" name="agency">${U.options(Object.fromEntries(U.all('agencies').map((a) => [a.id, a.name])), q.agency, 'Barcha agentliklar')}</select></form>
      <div class="table-wrap"><table class="table"><thead><tr><th></th><th>E'lon</th><th>Agentlik</th><th>Narx</th><th>Holat</th><th>Ko'rishlar</th><th></th></tr></thead><tbody>
        ${rows.map((l) => `<tr><td><img class="thumb" src="${U.esc(U.cover(l))}" alt=""></td><td><b>#${l.id} ${U.esc(U.listingTitle(l))}</b><div class="muted small">${U.esc(U.district(l.district).name)}, ${U.esc(l.address)}</div></td>
          <td class="small">${U.esc(agencyName(l.agencyId))}</td><td class="nowrap">${U.priceLabel(l)}</td><td>${U.badge(U.LISTING_STATUS, l.status)} ${U.isTop(l) ? '<span class="badge badge-top">TOP</span>' : ''}</td><td>${l.views || 0}</td>
          <td><div class="actions">${l.status === 'published' ? `<a class="btn btn-sm btn-ghost" href="index.html#/e/${l.id}" target="_blank" rel="noopener">${U.icon('eye')}</a><button class="btn btn-sm btn-ghost" data-block="${l.id}">Bloklash</button>` : ''}
            ${l.status === 'pending' ? '<a class="btn btn-sm btn-soft" href="#/moderation">Moderatsiya</a>' : ''}</div></td></tr>`).join('')}
      </tbody></table></div>`);
    const f = U.$('#tb', c);
    const go = () => U.go('#/listings?' + U.toQuery(U.formData(f)));
    U.$$('select', f).forEach((s) => { s.onchange = go; });
    const s = U.$('input[type=search]', f); s.oninput = U.debounce(go, 450); if (s.value) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
    f.onsubmit = (e) => { e.preventDefault(); go(); };
    U.$$('[data-block]', c).forEach((b) => { b.onclick = () => reject(U.get('listings', b.dataset.block)); });
  }

  /* ---------------- Agentliklar ---------------- */
  function agencies() {
    const rows = realAgencies();
    const c = page('Agentliklar', `
      <div class="page-head"><h2>Agentliklar <span class="muted" style="font-size:15px">${rows.length}</span></h2><button class="btn btn-primary" id="add">${U.icon('plus')} Agentlik qo'shish</button></div>
      <div class="table-wrap"><table class="table"><thead><tr><th>Agentlik</th><th>Subdomen</th><th>Egasi</th><th>E'lonlar</th><th>Xodimlar</th><th>Tarif</th><th>Balans</th><th>Holat</th><th></th></tr></thead><tbody>
        ${rows.map((a) => { const owner = U.all('users').find((u) => u.agencyId === a.id && u.role === 'owner');
          return `<tr class="clickable" data-href="#/agencies/${a.id}"><td><b>${U.esc(a.name)}</b><div class="muted small">${U.esc(U.phone(a.phone))}</div></td><td class="small">${U.esc(a.slug)}.uymauy.uz</td>
          <td class="small">${U.esc(owner ? owner.name + ' (' + owner.username + ')' : '—')}</td><td>${U.all('listings').filter((l) => l.agencyId === a.id && l.status === 'published').length}</td>
          <td>${U.all('users').filter((u) => u.agencyId === a.id).length}</td><td>${U.esc((U.db().settings.tariffs.find((t) => t.code === a.tariff) || {}).name || a.tariff)}</td>
          <td class="nowrap">${U.som(a.balance)}</td><td>${a.isActive ? '<span class="badge badge-green">Faol</span>' : '<span class="badge badge-red">O\'chirilgan</span>'}</td>
          <td><div class="actions"><button class="btn btn-sm btn-ghost" data-bal="${a.id}">Balans</button><button class="btn btn-sm ${a.isActive ? 'btn-ghost' : 'btn-soft'}" data-toggle="${a.id}">${a.isActive ? "O'chirish" : 'Tiklash'}</button></div></td></tr>`; }).join('')}
      </tbody></table></div>
      <p class="muted small mt">O'chirilgan agentlik o'chib ketmaydi: CRM'ga kira olmaydi va e'lonlari portaldan yashiriladi. "Tiklash" hammasini qaytaradi.</p>`);
    U.$$('tr[data-href]', c).forEach((tr) => { tr.onclick = (e) => { if (!e.target.closest('button,a')) U.go(tr.dataset.href); }; });
    U.$('#add', c).onclick = agencyModal;
    U.$$('[data-toggle]', c).forEach((b) => { b.onclick = () => toggleAgency(U.agencyOf(b.dataset.toggle)); });
    U.$$('[data-bal]', c).forEach((b) => { b.onclick = () => balanceModal(U.agencyOf(b.dataset.bal)); });
  }
  async function toggleAgency(a) {
    if (a.isActive && !(await U.confirm(`"${a.name}" o'chirilsinmi? Xodimlari CRM'ga kira olmaydi, e'lonlari portaldan yashiriladi. Ma'lumotlar saqlanadi.`, "O'chirish"))) return;
    U.update('agencies', a.id, { isActive: !a.isActive, deletedAt: a.isActive ? U.now() : null });
    log(a.isActive ? "Agentlik o'chirildi" : 'Agentlik tiklandi', a.name, a.id);
    U.toast(a.isActive ? "O'chirildi" : 'Tiklandi');
    run();
  }
  function balanceModal(a) {
    U.modal({
      title: `${a.name} — balans`,
      body: `<p>Joriy balans: <b>${U.som(a.balance)}</b></p><form id="bf"><label class="field"><span>Summa, so'm (manfiy — yechish)</span><input class="input" type="number" name="amount" step="1000" value="100000"></label>
        <label class="field"><span>Izoh</span><input class="input" name="note" maxlength="120" value="Bonus"></label></form>`,
      actions: [{ label: 'Bekor qilish', cls: 'btn-ghost' }, { label: 'Saqlash', onClick: (w) => {
        const f = U.$('#bf', w); const d = U.formData(f); const amt = Math.round(Number(d.amount));
        if (!amt) return U.showErrors(f, { amount: 'Summani kiriting' }) && false;
        if (!U.moveMoney(a.id, amt, amt > 0 ? 'bonus' : 'correction', 'Superadmin: ' + (d.note || ''))) return U.showErrors(f, { amount: "Balans manfiy bo'lib qoladi" }) && false;
        log('Balans o\'zgartirildi', `${a.name}: ${U.som(amt)}`, a.id);
        U.toast('Balans yangilandi');
        run();
      } }],
    });
  }
  function agencyModal() {
    U.modal({
      title: "Yangi agentlik", wide: true,
      body: `<form id="nf" novalidate><div class="grid-2">
        <label class="field"><span>Agentlik nomi</span><input class="input" name="name" maxlength="60"></label>
        <label class="field"><span>Subdomen</span><input class="input" name="slug" maxlength="30" placeholder="masalan: navoiy-uy"></label>
        <label class="field"><span>Telefon</span><div class="phone-input"><span class="prefix">+998</span><input class="input" name="phone" data-phone></div></label>
        <label class="field"><span>Tarif</span><select class="select" name="tariff">${U.options(Object.fromEntries(U.db().settings.tariffs.map((t) => [t.code, t.name])), 'start')}</select></label></div>
        <label class="field"><span>Manzil</span><input class="input" name="address" maxlength="120"></label>
        <h4>Egasi (CRM hisobi)</h4><div class="grid-3">
        <label class="field"><span>F.I.Sh.</span><input class="input" name="ownerName" maxlength="80"></label>
        <label class="field"><span>Login</span><input class="input" name="username" maxlength="30"></label>
        <label class="field"><span>Parol</span><input class="input" type="password" name="password" autocomplete="new-password"></label></div></form>`,
      actions: [{ label: 'Bekor qilish', cls: 'btn-ghost' }, { label: 'Yaratish', onClick: (w) => {
        const f = U.$('#nf', w); const d = U.formData(f); const err = {};
        d.slug = (d.slug || '').toLowerCase(); d.username = (d.username || '').toLowerCase();
        if (d.name.length < 2) err.name = 'Nomini kiriting';
        if (!/^[a-z0-9]([a-z0-9-]{1,28}[a-z0-9])$/.test(d.slug)) err.slug = 'Lotin harflari, raqam va "-" (3–30)';
        else if (['admin', 'mycoder', 'www', 'api', 'mail', 'xususiy'].includes(d.slug) || U.all('agencies').some((a) => a.slug === d.slug)) err.slug = 'Bu subdomen band';
        if (!U.phoneValid(d.phone)) err.phone = "Telefon to'liq emas";
        if (d.ownerName.length < 3) err.ownerName = 'Ismni kiriting';
        if (!/^[a-z0-9_]{3,30}$/.test(d.username)) err.username = 'Lotin harflari, raqam va _';
        else if (U.all('users').some((u) => u.username === d.username)) err.username = 'Bu login band';
        if ((d.password || '').length < 8) err.password = 'Kamida 8 belgi';
        if (!U.showErrors(f, err)) return false;
        const colors = ['#155DFC', '#8B5CF6', '#1E9E5A', '#E8590C', '#0891B2', '#C2255C'];
        const a = U.insert('agencies', { slug: d.slug, name: d.name, phone: U.phoneDigits(d.phone), address: d.address, about: '', balance: 0, tariff: d.tariff, isActive: true, color: colors[U.all('agencies').length % colors.length] });
        U.insert('users', { username: d.username, password: d.password, name: d.ownerName, role: 'owner', agencyId: a.id, phone: U.phoneDigits(d.phone), active: true });
        log('Agentlik yaratildi', `${a.name} (${a.slug})`, a.id);
        U.toast(`Agentlik yaratildi. CRM: ${d.username} / parol`);
        U.go('#/agencies/' + a.id);
      } }],
    });
  }
  function agencyDetail(p) {
    const a = U.agencyOf(p.id);
    if (!a || a.isPlatform) return page('Topilmadi', `<div class="card empty">Agentlik topilmadi. <a href="#/agencies">Ro'yxatga</a></div>`);
    const staff = U.all('users').filter((u) => u.agencyId === a.id);
    const ls = U.all('listings').filter((l) => l.agencyId === a.id);
    const tx = U.all('transactions').filter((t) => t.agencyId === a.id);
    const c = page(a.name, `
      <div class="page-head"><div><h2>${U.esc(a.name)} ${a.isActive ? '<span class="badge badge-green">Faol</span>' : '<span class="badge badge-red">O\'chirilgan</span>'}</h2>
        <div class="muted">${U.esc(a.slug)}.uymauy.uz · ${U.esc(U.phone(a.phone))} · ${U.esc(a.address || '')}</div></div>
        <div class="row"><a class="btn btn-ghost" href="index.html#/agentlik/${U.esc(a.slug)}" target="_blank" rel="noopener">${U.icon('eye')} Portal sahifasi</a>
          <button class="btn btn-ghost" id="bal">${U.icon('wallet')} Balans</button><button class="btn ${a.isActive ? 'btn-danger' : 'btn-primary'}" id="tg">${a.isActive ? "O'chirish" : 'Tiklash'}</button></div></div>
      <div class="stats">${Object.entries(U.LISTING_STATUS).map(([k, v]) => `<div class="stat"><span>${v[0]}</span><b>${ls.filter((l) => l.status === k).length}</b></div>`).join('')}
        <div class="stat"><span>Balans</span><b>${U.som(a.balance)}</b></div></div>
      <div class="two-col"><div class="card"><h3>Xodimlar</h3>${staff.map((u) => `<div class="list-row"><div class="grow"><div class="t">${U.esc(u.name)}</div><div class="muted small">${U.esc(u.username)} · ${U.ROLES[u.role].name} · ${U.esc(U.phone(u.phone))}</div></div>
          ${u.active ? '<span class="badge badge-green">Faol</span>' : '<span class="badge badge-gray">O\'chirilgan</span>'}<button class="btn btn-sm btn-ghost" data-pw="${u.id}">Parolni tiklash</button></div>`).join('')}</div>
        <div class="card"><h3>Tranzaksiyalar</h3>${tx.length ? tx.slice(0, 12).map((t) => `<div class="list-row"><div class="grow"><div class="t">${U.esc(t.note)}</div><div class="muted small">${U.date(t.createdAt, true)}</div></div><b style="color:${t.amount > 0 ? 'var(--green)' : 'var(--red)'}">${t.amount > 0 ? '+' : ''}${U.som(t.amount)}</b></div>`).join('') : '<p class="muted">Yo\'q</p>'}</div></div>`);
    U.$('#bal', c).onclick = () => balanceModal(a);
    U.$('#tg', c).onclick = () => toggleAgency(a);
    U.$$('[data-pw]', c).forEach((b) => {
      b.onclick = async () => {
        const u = U.get('users', b.dataset.pw);
        if (!(await U.confirm(`${u.name} uchun yangi vaqtinchalik parol yaratilsinmi?`, 'Yaratish'))) return;
        const pw = 'uy' + Math.random().toString(36).slice(2, 10);
        U.update('users', u.id, { password: pw });
        log('Parol tiklandi', u.username, a.id);
        U.modal({ title: 'Yangi parol', body: `<p>${U.esc(u.username)} uchun vaqtinchalik parol:</p><p style="font-size:22px;font-weight:800;font-family:monospace">${U.esc(pw)}</p><p class="muted small">Xodimga yetkazing va kirgach o'zgartirishni so'rang.</p>` });
      };
    });
  }

  /* ---------------- Portal foydalanuvchilari ---------------- */
  function users() {
    const rows = U.all('portalUsers').slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    page('Portal foydalanuvchilari', `<div class="table-wrap"><table class="table"><thead><tr><th>Ism</th><th>Telefon</th><th>E'lonlari</th><th>Sevimlilar</th><th>So'rovlar</th><th>Ro'yxatdan o'tgan</th></tr></thead><tbody>
      ${rows.map((u) => `<tr><td><b>${U.esc(u.name)}</b></td><td class="nowrap">${U.esc(U.phone(u.phone))}</td>
        <td>${U.all('listings').filter((l) => l.portalOwnerId === u.id && l.status !== 'archived').length}</td><td>${U.all('favorites').filter((f) => f.portalUserId === u.id).length}</td>
        <td>${U.all('leads').filter((x) => x.portalUserId === u.id).length}</td><td class="small muted">${U.date(u.createdAt)}</td></tr>`).join('')}</tbody></table></div>`);
  }

  /* ---------------- Moliya ---------------- */
  function finance() {
    const tx = U.all('transactions');
    const sum = (k) => tx.filter((t) => t.kind === k).reduce((s, t) => s + t.amount, 0);
    page('Moliya', `<div class="stats">
        <div class="stat"><span>Agentliklar to'ldirgan</span><b>${U.som(sum('topup'))}</b></div>
        <div class="stat"><span>Tarif to'lovlari</span><b>${U.som(-sum('tariff'))}</b></div>
        <div class="stat"><span>TOP (agentliklar)</span><b>${U.som(-sum('top'))}</b></div>
        <div class="stat"><span>TOP (xususiy, Payme/Click)</span><b>${U.som(sum('top_payment'))}</b></div>
        <div class="stat"><span>Agentliklar balansi jami</span><b>${U.som(realAgencies().reduce((s, a) => s + a.balance, 0))}</b></div></div>
      <div class="card"><h3>Barcha tranzaksiyalar</h3><div class="table-wrap"><table class="table"><thead><tr><th>Sana</th><th>Agentlik</th><th>Turi</th><th>Izoh</th><th>Summa</th></tr></thead><tbody>
        ${tx.map((t) => `<tr><td class="small">${U.date(t.createdAt, true)}</td><td>${U.esc(agencyName(t.agencyId))}</td><td class="small">${U.esc(t.kind)}</td><td>${U.esc(t.note)}</td>
          <td class="nowrap" style="font-weight:700;color:${t.amount > 0 ? 'var(--green)' : 'var(--red)'}">${t.amount > 0 ? '+' : ''}${U.som(t.amount)}</td></tr>`).join('')}</tbody></table></div></div>`);
  }

  /* ---------------- Sozlamalar ---------------- */
  function settings() {
    const st = U.db().settings;
    const c = page('Sozlamalar', `<form class="card" id="sf" novalidate style="max-width:820px">
      <h3>Moderatsiya va e'lonlar</h3>
      <label class="check mb"><input type="checkbox" name="moderation" ${st.moderation ? 'checked' : ''}> Agentlik e'lonlari moderatsiyadan o'tsin (xususiy e'lonlar doim tekshiriladi)</label>
      <label class="check mb"><input type="checkbox" name="privateListings" ${st.privateListings ? 'checked' : ''}> Portal foydalanuvchilari o'zi e'lon bera olsin</label>
      <div class="grid-4"><label class="field"><span>Xususiy e'lon limiti</span><input class="input" type="number" min="1" name="privateLimit" value="${st.privateLimit}"></label>
        <label class="field"><span>TOP narxi, so'm</span><input class="input" type="number" min="0" step="1000" name="topPrice" value="${st.topPrice}"></label>
        <label class="field"><span>TOP muddati, kun</span><input class="input" type="number" min="1" name="topDays" value="${st.topDays}"></label>
        <label class="field"><span>Dollar kursi, so'm</span><input class="input" type="number" min="1" name="usdRate" value="${st.usdRate}"></label></div>
      <h3 class="mt">Tariflar</h3>
      ${st.tariffs.map((t, i) => `<div class="grid-3"><label class="field"><span>Nomi</span><input class="input" name="t${i}_name" value="${U.esc(t.name)}"></label>
        <label class="field"><span>Oylik narx, so'm</span><input class="input" type="number" min="0" step="1000" name="t${i}_price" value="${t.price}"></label>
        <label class="field"><span>Faol e'lonlar limiti</span><input class="input" type="number" min="1" name="t${i}_listings" value="${t.listings}"></label></div>`).join('')}
      <button class="btn btn-primary" type="submit">Saqlash</button></form>`);
    const f = U.$('#sf', c);
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = U.formData(f);
      Object.assign(st, { moderation: d.moderation, privateListings: d.privateListings, privateLimit: Math.max(1, Number(d.privateLimit) || 1), topPrice: Math.max(0, Number(d.topPrice) || 0), topDays: Math.max(1, Number(d.topDays) || 1), usdRate: Math.max(1, Number(d.usdRate) || 1) });
      st.tariffs.forEach((t, i) => { t.name = d[`t${i}_name`] || t.name; t.price = Math.max(0, Number(d[`t${i}_price`]) || 0); t.listings = Math.max(1, Number(d[`t${i}_listings`]) || 1); });
      U.save();
      log('Platforma sozlamalari saqlandi', `moderatsiya: ${d.moderation ? 'ha' : "yo'q"}`);
      U.toast('Saqlandi');
      run();
    };
  }

  /* ---------------- Audit ---------------- */
  function audit(p, q) {
    let rows = U.all('audit');
    if (q.agency) rows = rows.filter((x) => x.agencyId === Number(q.agency));
    if (q.s) { const s = q.s.toLowerCase(); rows = rows.filter((x) => (x.action + ' ' + x.details + ' ' + x.actor).toLowerCase().includes(s)); }
    const c = page('Audit jurnali', `<form class="toolbar" id="tb"><input class="input" type="search" name="s" placeholder="Harakat, foydalanuvchi..." value="${U.esc(q.s || '')}">
      <select class="select" name="agency">${U.options(Object.fromEntries(realAgencies().map((a) => [a.id, a.name])), q.agency, 'Barcha agentliklar')}</select></form>
      <div class="table-wrap"><table class="table"><thead><tr><th>Vaqt</th><th>Kim</th><th>Agentlik</th><th>Harakat</th><th>Tafsilot</th></tr></thead><tbody>
      ${rows.slice(0, 300).map((x) => `<tr><td class="small nowrap">${U.date(x.at, true)}</td><td>${U.esc(x.actor)}</td><td class="small">${x.agencyId ? U.esc(agencyName(x.agencyId)) : '—'}</td><td>${U.esc(x.action)}</td><td class="small muted">${U.esc(x.details)}</td></tr>`).join('')}
      </tbody></table></div>`);
    const f = U.$('#tb', c);
    const go = () => U.go('#/audit?' + U.toQuery(U.formData(f)));
    U.$('select', f).onchange = go;
    const s = U.$('input', f); s.oninput = U.debounce(go, 450); if (s.value) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
    f.onsubmit = (e) => { e.preventDefault(); go(); };
  }

  /* ---------------- Ma'lumotlar: eksport, import, tiklash ---------------- */
  function data() {
    const c = page("Ma'lumotlar", `<div class="two-col"><div class="card"><h3>Zaxira nusxa</h3>
      <p class="muted">Barcha ma'lumotlar shu brauzerning localStorage xotirasida (${U.storageUsed()} KB). Boshqa kompyuterga ko'chirish uchun JSON faylga yuklab oling.</p>
      <div class="row"><button class="btn btn-primary" id="exp">${U.icon('note')} JSON yuklab olish</button>
        <label class="btn btn-ghost">JSON'dan tiklash<input type="file" id="imp" accept="application/json,.json" hidden></label></div></div>
      <div class="card"><h3>Demo holatga qaytarish</h3><p class="muted">Barcha o'zgarishlar o'chib, Buxoro demo ma'lumotlari qayta yaratiladi. Barcha sessiyalar yopiladi.</p>
        <button class="btn btn-danger" id="reset">${U.icon('refresh')} Demo ma'lumotlarni tiklash</button></div></div>`);
    U.$('#exp', c).onclick = () => {
      const blob = new Blob([JSON.stringify(U.db(), null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `uymauy-zaxira-${U.today()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    U.$('#imp', c).onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const obj = JSON.parse(await file.text());
        if (obj.version !== 1 || !Array.isArray(obj.listings) || !Array.isArray(obj.agencies) || !Array.isArray(obj.users)) throw new Error('format');
        if (!(await U.confirm("Joriy ma'lumotlar zaxira fayl bilan almashtiriladi. Davom etasizmi?", 'Tiklash'))) return;
        localStorage.setItem('uymauy_mvp_db_v1', JSON.stringify(obj));
        location.reload();
      } catch (err) { U.toast("Fayl noto'g'ri: UymaUy zaxira JSON kerak", 'error'); }
    };
    U.$('#reset', c).onclick = async () => {
      if (!(await U.confirm("Hammasi demo holatga qaytarilsinmi?", 'Tiklash'))) return;
      U.resetDemo();
      ['crm', 'portal'].forEach((k) => U.session(k).clear());
      U.toast('Tiklandi');
      U.go('#/');
    };
  }

  function showLogin() {
    U.loginPage({
      title: 'Superadmin paneli', lead: "Platformani boshqarish: moderatsiya, agentliklar, tariflar va to'lovlar.",
      bullets: ["E'lonlarni tasdiqlash yoki rad etish", "Agentlik yaratish, o'chirish va tiklash", 'Tariflar, TOP narxi, moderatsiya sozlamalari', 'Audit jurnali va zaxira nusxa'],
      accounts: [['admin', 'admin12345', 'superadmin']],
      onSubmit: (l, pw) => {
        const u = U.checkLogin(l, pw);
        if (!u || u.role !== 'superadmin') return "Login yoki parol noto'g'ri";
        S.set({ userId: u.id });
        user = u;
        log('Tizimga kirdi', 'Superadmin');
        run();
        return null;
      },
    });
  }
  const guard = (fn) => (p, q) => { user = current(); if (!user) return showLogin(); fn(p, q); };
  run = U.router([
    ['/', guard(dashboard)],
    ['/moderation', guard(moderation)],
    ['/listings', guard(listings)],
    ['/agencies', guard(agencies)],
    ['/agencies/:id', guard(agencyDetail)],
    ['/users', guard(users)],
    ['/finance', guard(finance)],
    ['/settings', guard(settings)],
    ['/audit', guard(audit)],
    ['/data', guard(data)],
  ], guard(() => page('Topilmadi', `<div class="card empty">Sahifa topilmadi. <a href="#/">Bosh sahifa</a></div>`)));
})();
