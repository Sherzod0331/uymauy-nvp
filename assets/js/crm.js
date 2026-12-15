/* UymaUy MVP — agentlik CRM. Har bir so'rov faqat o'z agentligi (tenant) yozuvlarini ko'radi;
   boshqa agentlikning yozuvi "topilmadi" bo'ladi. Ruxsatsiz xodim faqat o'z yozuvlarini ko'radi. */
(function () {
  'use strict';
  const S = U.session('crm');
  let user = null;
  let run = () => {};
  const can = (code) => U.can(user, code);
  const T = () => user.agencyId;
  const agency = () => U.agencyOf(T());

  function current() {
    const s = S.get();
    if (!s) return null;
    const u = U.get('users', s.userId);
    if (!u || !u.active || u.role === 'superadmin') return null;
    const a = U.agencyOf(u.agencyId);
    if (!a || !a.isActive || a.isPlatform) return null;
    return u;
  }
  /* Tenant + ko'rinish doirasi */
  function scoped(table, perm, field) {
    const rows = U.all(table).filter((r) => r.agencyId === T());
    return can(perm) ? rows : rows.filter((r) => r[field || 'agentId'] === user.id);
  }
  const one = (table, id, perm, field) => scoped(table, perm, field).find((r) => r.id === Number(id)) || null;
  const L = () => scoped('listings', 'listing.view_agency').filter((l) => l.status !== 'archived');
  const C = () => scoped('clients', 'client.view_agency');
  const D = () => scoped('deals', 'deal.view_agency');
  const TK = () => scoped('tasks', 'task.view_agency', 'assigneeId');
  const LD = () => scoped('leads', 'lead.view');
  const staff = () => U.all('users').filter((u) => u.agencyId === T());
  const staffOptions = (sel) => U.options(Object.fromEntries(staff().filter((u) => u.active).map((u) => [u.id, u.name + ' — ' + U.ROLES[u.role].name])), sel);
  const log = (action, details) => U.audit(user.name, action, details, T());
  const clientPhone = (c) => (can('client.view_phone') ? U.phone(c.phone) : U.phoneMasked(c.phone));
  const canOwner = (l) => can('listing.view_owner') || !l || l.agentId === user.id;
  const canEditListing = (l) => can('listing.edit') && (can('listing.view_agency') || l.agentId === user.id);
  const tariff = () => U.db().settings.tariffs.find((t) => t.code === agency().tariff) || U.db().settings.tariffs[0];
  const scoreCls = (s) => (s >= 80 ? 'hi' : s >= 50 ? 'mid' : 'lo');
  const today = U.today();

  function opts() {
    const a = agency();
    const newLeads = LD().filter((x) => x.status === 'new').length;
    const due = TK().filter((t) => !t.done && t.assigneeId === user.id && t.due <= today).length;
    const nav = [
      { href: '#/', icon: 'chart', label: 'Bosh sahifa' },
      { group: 'Ish' },
      { href: '#/listings', icon: 'home', label: "E'lonlar" },
      { href: '#/clients', icon: 'users', label: 'Mijozlar' },
      { href: '#/leads', icon: 'inbox', label: "So'rovlar", count: newLeads },
      { href: '#/deals', icon: 'deal', label: 'Bitimlar' },
      { href: '#/tasks', icon: 'task', label: 'Vazifalar', count: due },
    ];
    const mgmt = [
      can('reports.view') && { href: '#/reports', icon: 'chart', label: 'Hisobot' },
      can('staff.manage') && { href: '#/staff', icon: 'shield', label: 'Xodimlar' },
      can('billing.manage') && { href: '#/billing', icon: 'wallet', label: 'Balans' },
      can('settings.manage') && { href: '#/settings', icon: 'settings', label: 'Sozlamalar' },
    ].filter(Boolean);
    if (mgmt.length) nav.push({ group: 'Boshqaruv' }, ...mgmt);
    nav.push({ href: '#/profile', icon: 'user', label: 'Profil' });
    return {
      brand: a.name, sub: 'CRM · ' + tariff().name + ' tarif', mark: a.name[0], color: a.color,
      nav: () => nav,
      user: () => ({ name: user.name, sub: U.ROLES[user.role].name }),
      right: () => `${can('billing.manage') ? `<a class="pill ${a.balance < 100000 ? 'low' : ''}" href="#/billing">${U.icon('wallet')}${U.som(a.balance)}</a>` : ''}
        <a class="pill" href="index.html#/agentlik/${U.esc(a.slug)}" target="_blank" rel="noopener">${U.icon('eye')}Portal sahifasi</a>`,
      onLogout: () => { log('Chiqdi', 'CRM'); S.clear(); run(); },
    };
  }
  const page = (title, html) => U.appRender(opts(), title, html);
  const notFound = (msg) => page('Topilmadi', `<div class="card empty">${U.icon('search')}<h2>Topilmadi</h2><p>${U.esc(msg || "Bunday yozuv yo'q yoki sizga ochiq emas.")}</p><a class="btn btn-primary" href="#/">Bosh sahifa</a></div>`);
  const forbidden = () => page("Ruxsat yo'q", `<div class="card empty">${U.icon('shield')}<h2>Ruxsat yo'q</h2><p>Bu bo'lim uchun rolingizda ruxsat yo'q. Agentlik egasiga murojaat qiling.</p></div>`);

  /* ---------------- Bosh sahifa ---------------- */
  function dashboard() {
    const ls = L(), cs = C(), ds = D(), tk = TK();
    const month = new Date(); month.setDate(month.getDate() - 30);
    const open = ds.filter((d) => !['won', 'lost'].includes(d.stage));
    const won = ds.filter((d) => d.stage === 'won' && new Date(d.closedAt) > month);
    const myTasks = tk.filter((t) => !t.done && t.assigneeId === user.id).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 6);
    const leads = LD().filter((x) => x.status === 'new').slice(-5).reverse();
    const c = page('Bosh sahifa', `
      <div class="page-head"><h2>Xush kelibsiz, ${U.esc(user.name.split(' ')[0])}!</h2>
        <div class="row">${can('listing.edit') ? `<a class="btn btn-primary" href="#/listings/new">${U.icon('plus')} E'lon</a>` : ''}${can('client.edit') ? `<button class="btn btn-ghost" id="new-client">${U.icon('plus')} Mijoz</button>` : ''}</div></div>
      <div class="stats">
        <a class="stat" href="#/listings?status=published"><span>${U.icon('home')}Faol e'lonlar</span><b>${ls.filter((l) => l.status === 'published').length}</b><small>${ls.filter((l) => l.status === 'pending').length} ta moderatsiyada</small></a>
        <a class="stat" href="#/clients"><span>${U.icon('users')}Mijozlar</span><b>${cs.length}</b><small>${cs.filter((x) => new Date(x.createdAt) > month).length} ta oxirgi 30 kunda</small></a>
        <a class="stat" href="#/deals"><span>${U.icon('deal')}Ochiq bitimlar</span><b>${open.length}</b><small>${U.money(open.reduce((s, d) => s + d.amount, 0))} summada</small></a>
        <a class="stat" href="#/deals"><span>${U.icon('wallet')}Komissiya (30 kun)</span><b>${U.money(won.reduce((s, d) => s + d.commission, 0))}</b><small>${won.length} ta yutilgan bitim</small></a>
      </div>
      <div class="two-col">
        <div class="card"><div class="card-title"><h3>Mening vazifalarim</h3><a href="#/tasks">Barchasi</a></div>
          ${myTasks.length ? myTasks.map(taskRow).join('') : '<p class="muted">Ochiq vazifa yo\'q.</p>'}</div>
        <div class="card"><div class="card-title"><h3>Yangi so'rovlar (portal)</h3><a href="#/leads">Barchasi</a></div>
          ${leads.length ? leads.map((x) => { const l = U.get('listings', x.listingId); return `<div class="list-row"><span class="badge badge-blue">Yangi</span><div class="grow"><div class="t">${U.esc(x.name)} — ${U.esc(l ? U.listingTitle(l) : '')}</div><div class="muted small">${U.ago(x.createdAt)}</div></div></div>`; }).join('') : '<p class="muted">Yangi so\'rov yo\'q.</p>'}</div>
      </div>
      <div class="two-col mt">
        <div class="card"><h3>Bitimlar voronkasi</h3>${U.bars(U.DEAL_STAGES.map(([k, n]) => [n, ds.filter((d) => d.stage === k).length]))}</div>
        <div class="card"><h3>Mijozlar manbasi</h3>${U.bars(Object.entries(U.SOURCES).map(([k, n]) => [n, cs.filter((x) => x.source === k).length]))}</div>
      </div>`);
    bindTaskRows(c, dashboard);
    const nc = U.$('#new-client', c);
    if (nc) nc.onclick = () => clientModal(null);
  }

  /* ---------------- E'lonlar ---------------- */
  function listings(p, q) {
    let rows = L();
    if (q.status) rows = rows.filter((l) => l.status === q.status);
    if (q.deal) rows = rows.filter((l) => l.deal === q.deal);
    if (q.agent) rows = rows.filter((l) => l.agentId === Number(q.agent));
    if (q.s) { const s = q.s.toLowerCase(); rows = rows.filter((l) => (l.id + ' ' + U.listingTitle(l) + ' ' + l.address + ' ' + (l.ownerName || '')).toLowerCase().includes(s)); }
    rows = rows.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const st = Object.fromEntries(Object.entries(U.LISTING_STATUS).filter(([k]) => k !== 'archived').map(([k, v]) => [k, v[0]]));
    const c = page("E'lonlar", `
      <div class="page-head"><h2>E'lonlar <span class="muted" style="font-size:15px">${rows.length}</span></h2>
        ${can('listing.edit') ? `<a class="btn btn-primary" href="#/listings/new">${U.icon('plus')} Yangi e'lon</a>` : ''}</div>
      <form class="toolbar" id="tb">
        <input class="input" type="search" name="s" placeholder="Qidirish: ID, manzil, egasi" value="${U.esc(q.s || '')}">
        <select class="select" name="status">${U.options(st, q.status, 'Barcha holatlar')}</select>
        <select class="select" name="deal">${U.options(U.DEALS, q.deal, 'Sotuv va ijara')}</select>
        ${can('listing.view_agency') ? `<select class="select" name="agent"><option value="">Barcha agentlar</option>${staffOptions(q.agent)}</select>` : ''}
      </form>
      ${rows.length ? `<div class="table-wrap"><table class="table"><thead><tr><th></th><th>E'lon</th><th>Narx</th><th>Holat</th><th>Agent</th><th>Ko'rishlar</th><th>Qo'shilgan</th></tr></thead><tbody>
        ${rows.map((l) => `<tr class="clickable" data-href="#/listings/${l.id}"><td><img class="thumb" src="${U.esc(U.cover(l))}" alt=""></td>
          <td><b>#${l.id} ${U.esc(U.listingTitle(l))}</b><div class="muted small">${U.esc(U.district(l.district).name)}, ${U.esc(l.address)}</div></td>
          <td class="nowrap"><b>${U.priceLabel(l)}</b><div class="muted small">${U.DEALS[l.deal]}</div></td>
          <td>${U.badge(U.LISTING_STATUS, l.status)} ${U.isTop(l) ? '<span class="badge badge-top">TOP</span>' : ''}</td>
          <td class="small">${U.esc(U.userName(l.agentId))}</td><td>${l.views || 0}</td><td class="small muted">${U.date(l.createdAt)}</td></tr>`).join('')}
      </tbody></table></div>` : `<div class="card empty">${U.icon('home')}E'lon topilmadi.</div>`}`);
    toolbar(c, '#/listings');
    rowLinks(c);
  }

  function listingForm(p) {
    if (!can('listing.edit')) return forbidden();
    const existing = p.id ? one('listings', p.id, 'listing.view_agency') : null;
    if (p.id && (!existing || existing.status === 'archived')) return notFound();
    if (existing && !canEditListing(existing)) return forbidden();
    if (!existing) {
      const activeCount = U.all('listings').filter((l) => l.agencyId === T() && !['archived', 'sold'].includes(l.status)).length;
      if (activeCount >= tariff().listings) return page("Yangi e'lon", `<div class="card empty">${U.icon('wallet')}<h2>Tarif limiti tugadi</h2><p>${tariff().name} tarifida ${tariff().listings} tagacha faol e'lon. Tarifni oshiring yoki eski e'lonlarni arxivlang.</p>${can('billing.manage') ? '<a class="btn btn-primary" href="#/billing">Tarifni oshirish</a>' : ''}</div>`);
    }
    const l = existing || { deal: 'sale', type: 'apartment', rooms: 2, area: '', floor: '', floors: '', price: '', district: agency().defaultDistrict || 'buxoro-shahri', address: '', landmark: '', repair: 'Evroremont', description: '', photos: [], ownerName: '', ownerPhone: '', ownerPrice: '', agentId: user.id };
    const photos = l.photos.slice();
    const point = { lat: l.lat || U.district(l.district).lat, lng: l.lng || U.district(l.district).lng };
    const showOwner = canOwner(existing);
    const c = page(existing ? `E'lon #${l.id} — tahrirlash` : "Yangi e'lon", `
      <form class="card" id="lf" novalidate style="max-width:980px">
        <h3>Asosiy ma'lumot</h3>
        <div class="grid-4">
          <label class="field"><span>Bitim</span><select class="select" name="deal">${U.options(U.DEALS, l.deal)}</select></label>
          <label class="field"><span>Turi</span><select class="select" name="type">${U.options(U.TYPES, l.type)}</select></label>
          <label class="field"><span>Narx, $</span><input class="input" type="number" min="1" name="price" value="${U.esc(l.price)}"></label>
          <label class="field"><span>Xonalar</span><input class="input" type="number" min="0" max="30" name="rooms" value="${U.esc(l.rooms)}"></label>
          <label class="field"><span>Maydon, m²</span><input class="input" type="number" min="1" name="area" value="${U.esc(l.area)}"></label>
          <label class="field"><span>Qavat</span><input class="input" type="number" min="0" name="floor" value="${U.esc(l.floor)}"></label>
          <label class="field"><span>Qavatlar soni</span><input class="input" type="number" min="0" name="floors" value="${U.esc(l.floors)}"></label>
          <label class="field"><span>Ta'mir</span><select class="select" name="repair">${U.options({ Evroremont: 'Evroremont', "O'rtacha": "O'rtacha", "Ta'mirsiz": "Ta'mirsiz", Dizaynerlik: 'Dizaynerlik' }, l.repair)}</select></label>
        </div>
        <div class="grid-3">
          <label class="field"><span>Shahar / tuman</span><select class="select" name="district">${U.districtOptions(l.district)}</select></label>
          <label class="field"><span>Ko'cha, uy</span><input class="input" name="address" maxlength="120" value="${U.esc(l.address)}"></label>
          <label class="field"><span>Mo'ljal</span><input class="input" name="landmark" maxlength="120" value="${U.esc(l.landmark || '')}"></label>
        </div>
        <label class="field"><span>Tavsif (portalda ko'rinadi)</span><textarea class="input" name="description" rows="5" maxlength="3000">${U.esc(l.description)}</textarea>
          <button type="button" class="btn btn-ghost btn-sm" id="gen" style="align-self:flex-start">${U.icon('note')} Tavsifni avtomatik yozish</button></label>
        <div class="field"><span>Rasmlar</span><div id="up"></div></div>
        <div class="field"><span>Xaritadagi joyi (bosib yoki sudrab belgilang)</span><div class="map" id="pick" style="height:300px"></div></div>
        <h3 class="mt">Ichki ma'lumot <span class="muted small">(portalga chiqmaydi)</span></h3>
        <div class="grid-4">
          ${showOwner ? `<label class="field"><span>Uy egasi</span><input class="input" name="ownerName" maxlength="60" value="${U.esc(l.ownerName || '')}"></label>
          <label class="field"><span>Egasining telefoni</span><div class="phone-input"><span class="prefix">+998</span><input class="input" name="ownerPhone" data-phone value="${U.esc(l.ownerPhone || '')}"></div></label>
          <label class="field"><span>Egasining narxi, $</span><input class="input" type="number" name="ownerPrice" value="${U.esc(l.ownerPrice || '')}"></label>` : '<p class="muted small">Uy egasi ma\'lumotlari sizga yopiq.</p>'}
          ${can('listing.view_agency') ? `<label class="field"><span>Mas'ul agent</span><select class="select" name="agentId">${staffOptions(l.agentId)}</select></label>` : ''}
        </div>
        <div class="row mt">
          <button class="btn btn-ghost btn-lg" type="submit" data-mode="save">Saqlash</button>
          ${can('listing.publish') ? `<button class="btn btn-primary btn-lg" type="submit" data-mode="publish">Saqlash va portalga yuborish</button>` : ''}
          <a class="btn btn-ghost btn-lg" href="${existing ? '#/listings/' + l.id : '#/listings'}">Bekor qilish</a>
        </div>
      </form>`);
    U.uploader(U.$('#up', c), photos, 12);
    const picker = U.pickPoint(U.$('#pick', c), point, (pt) => Object.assign(point, pt));
    const f = U.$('#lf', c);
    f.district.onchange = () => { const d = U.district(f.district.value); Object.assign(point, { lat: d.lat, lng: d.lng }); if (picker) picker.move(point); };
    U.$('#gen', c).onclick = () => {
      const d = U.formData(f);
      const t = { apartment: 'kvartira', house: 'hovli', commercial: 'tijorat binosi', land: 'yer uchastka' }[d.type];
      f.description.value = `${d.deal === 'sale' ? 'Sotiladi' : 'Ijaraga beriladi'}: ${d.rooms && d.type !== 'land' ? d.rooms + ' xonali ' : ''}${t}, ${d.area || '…'} m². ${U.district(d.district).name}, ${d.address}${d.landmark ? ' (' + d.landmark + ')' : ''}.`
        + (d.type === 'apartment' ? ` ${d.floor}-qavat, jami ${d.floors} qavat.` : '') + (d.type !== 'land' ? ` Ta'mir: ${d.repair.toLowerCase()}.` : '')
        + ` Narxi: $${Number(d.price || 0).toLocaleString('ru-RU')}${d.deal === 'rent' ? ' oyiga' : ''}. Batafsil ma'lumot uchun qo'ng'iroq qiling.`;
    };
    let mode = 'save';
    U.$$('[data-mode]', f).forEach((b) => b.addEventListener('click', () => { mode = b.dataset.mode; }));
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = U.formData(f);
      const err = {};
      if (!(Number(d.price) > 0)) err.price = 'Narxni kiriting';
      if (!(Number(d.area) > 0)) err.area = 'Maydonni kiriting';
      if (d.address.length < 3) err.address = 'Manzilni kiriting';
      if (d.type === 'apartment' && Number(d.floors) && Number(d.floor) > Number(d.floors)) err.floor = 'Qavat qavatlar sonidan katta';
      if (showOwner && d.ownerPhone && !U.phoneValid(d.ownerPhone)) err.ownerPhone = "Raqam to'liq emas";
      if (!U.showErrors(f, err)) return;
      const row = {
        deal: d.deal, type: d.type, price: Number(d.price), rooms: Number(d.rooms) || 0, area: Number(d.area), floor: Number(d.floor) || 0, floors: Number(d.floors) || 0,
        repair: d.repair, district: d.district, address: d.address, landmark: d.landmark, description: d.description, photos, lat: point.lat, lng: point.lng,
      };
      if (showOwner) Object.assign(row, { ownerName: d.ownerName, ownerPhone: U.phoneDigits(d.ownerPhone), ownerPrice: Number(d.ownerPrice) || 0 });
      if (can('listing.view_agency') && d.agentId) row.agentId = Number(d.agentId);
      let rec;
      if (existing) {
        rec = U.update('listings', existing.id, row);
        log("E'lon tahrirlandi", '#' + rec.id);
      } else {
        rec = U.insert('listings', Object.assign(row, { agencyId: T(), agentId: row.agentId || user.id, status: 'draft', views: 0, currency: 'USD' }));
        log("E'lon qo'shildi", '#' + rec.id);
      }
      if (mode === 'publish') {
        const r = U.submitForPublish(rec);
        if (!r.ok) { U.toast("Saqlandi, lekin portalga chiqmadi: " + r.errors.join(', '), 'error'); return U.go('#/listings/' + rec.id); }
        U.toast(r.status === 'pending' ? "Saqlandi va moderatsiyaga yuborildi" : 'Saqlandi va portalda chiqdi');
      } else U.toast('Saqlandi');
      U.go('#/listings/' + rec.id);
    };
  }

  function listingDetail(p) {
    const l = one('listings', p.id, 'listing.view_agency');
    if (!l || l.status === 'archived') return notFound();
    const edit = canEditListing(l);
    const pub = can('listing.publish') && edit;
    const owner = canOwner(l);
    const leads = U.all('leads').filter((x) => x.agencyId === T() && x.listingId === l.id);
    const matches = C().filter((x) => !['won', 'lost'].includes(x.status)).map((x) => [x, U.matchScore(x, l)]).filter(([, m]) => m.score >= 50).sort((a, b) => b[1].score - a[1].score).slice(0, 8);
    const st = U.db().settings;
    const c = page(`E'lon #${l.id}`, `
      <div class="page-head"><div><h2>${U.esc(U.listingTitle(l))} ${U.badge(U.LISTING_STATUS, l.status)} ${U.isTop(l) ? '<span class="badge badge-top">TOP</span>' : ''}</h2>
        <div class="muted">${U.esc(U.district(l.district).name)}, ${U.esc(l.address)}</div></div>
        <div class="row">
          ${l.status === 'published' ? `<a class="btn btn-ghost" href="index.html#/e/${l.id}" target="_blank" rel="noopener">${U.icon('eye')} Portalda</a>` : ''}
          ${edit ? `<a class="btn btn-ghost" href="#/listings/${l.id}/edit">${U.icon('edit')} Tahrirlash</a>` : ''}
          ${pub && ['draft', 'rejected'].includes(l.status) ? '<button class="btn btn-primary" data-act="publish">Portalga yuborish</button>' : ''}
          ${pub && l.status === 'published' && !U.isTop(l) ? `<button class="btn btn-soft" data-act="top">${U.icon('star')} TOP — ${U.som(st.topPrice)}</button>` : ''}
          ${pub && ['published', 'pending'].includes(l.status) ? '<button class="btn btn-ghost" data-act="unpublish">Portaldan olish</button>' : ''}
          ${edit && l.status === 'published' ? '<button class="btn btn-success" data-act="sold">Sotildi</button>' : ''}
          ${edit ? `<button class="btn btn-ghost" data-act="archive" aria-label="Arxivlash">${U.icon('trash')}</button>` : ''}
        </div></div>
      ${l.status === 'rejected' && l.rejectNote ? `<div class="alert alert-error"><b>Moderator rad etdi:</b> ${U.esc(l.rejectNote)}</div>` : ''}
      ${l.status === 'pending' ? '<div class="alert alert-warn">E\'lon moderatsiyada. Superadmin tasdiqlagach portalda chiqadi.</div>' : ''}
      <div class="detail">
        <div>
          <div class="card"><div class="row" style="align-items:flex-start;gap:16px">
            <img src="${U.esc(U.cover(l))}" alt="" style="width:340px;max-width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px">
            <dl class="kv grow">
              <dt>Narx</dt><dd><b>${U.priceLabel(l)}</b></dd>
              <dt>Bitim / turi</dt><dd>${U.DEALS[l.deal]} · ${U.TYPES[l.type]}</dd>
              ${l.rooms ? `<dt>Xonalar</dt><dd>${l.rooms}</dd>` : ''}
              <dt>Maydon</dt><dd>${l.area} m²</dd>
              ${l.type === 'apartment' ? `<dt>Qavat</dt><dd>${l.floor} / ${l.floors}</dd>` : ''}
              <dt>Ta'mir</dt><dd>${U.esc(l.repair || '—')}</dd>
              <dt>Mo'ljal</dt><dd>${U.esc(l.landmark || '—')}</dd>
              <dt>Agent</dt><dd>${U.esc(U.userName(l.agentId))}</dd>
              <dt>Qo'shilgan</dt><dd>${U.date(l.createdAt, true)}</dd>
            </dl></div>
            ${l.photos.length > 1 ? `<div class="row mt">${l.photos.slice(1).map((ph) => `<img src="${U.esc(ph)}" alt="" style="width:110px;height:80px;object-fit:cover;border-radius:10px">`).join('')}</div>` : ''}
            <p class="desc mt" style="white-space:pre-line">${U.esc(l.description)}</p></div>
          <div class="card"><div class="card-title"><h3>Mos mijozlar</h3><span class="muted small">Ball: turi, tuman, xonalar, byudjet</span></div>
            ${matches.length ? matches.map(([x, m]) => `<div class="list-row"><span class="score ${scoreCls(m.score)}">${m.score}</span>
              <div class="grow"><a class="t" href="#/clients/${x.id}">${U.esc(x.name)}</a><div class="muted small">${U.esc(m.reasons.join(' · '))} · byudjet ${U.money(x.budget)}</div></div>
              ${can('deal.edit') ? `<button class="btn btn-sm btn-soft" data-deal="${x.id}">Bitim ochish</button>` : ''}</div>`).join('') : '<p class="muted">Mos mijoz topilmadi.</p>'}</div>
        </div>
        <div>
          <div class="card"><h3>Uy egasi</h3>
            ${owner ? `<dl class="kv"><dt>Ism</dt><dd>${U.esc(l.ownerName || '—')}</dd><dt>Telefon</dt><dd>${l.ownerPhone ? `<a href="tel:+998${U.esc(l.ownerPhone)}">${U.esc(U.phone(l.ownerPhone))}</a>` : '—'}</dd><dt>Egasining narxi</dt><dd>${U.money(l.ownerPrice)}</dd>
              ${l.ownerPrice ? `<dt>Ustama</dt><dd>${U.money(l.price - l.ownerPrice)}</dd>` : ''}</dl>`
    : `<p class="muted">Yopiq: ${U.esc(U.phoneMasked(l.ownerPhone))}. Ko'rish uchun ruxsat kerak.</p>`}</div>
          <div class="card"><h3>Statistika</h3><dl class="kv"><dt>Ko'rishlar</dt><dd>${l.views || 0}</dd><dt>Telefon ochildi</dt><dd>${l.phoneViews || 0}</dd><dt>So'rovlar</dt><dd>${leads.length}</dd>
            ${l.publishedAt ? `<dt>Chiqqan</dt><dd>${U.date(l.publishedAt)}</dd>` : ''}${U.isTop(l) ? `<dt>TOP gacha</dt><dd>${U.date(l.topUntil)}</dd>` : ''}</dl></div>
          <div class="card"><h3>Xarita</h3><div class="map" id="lmap" style="height:220px"></div></div>
        </div>
      </div>`);
    U.map(U.$('#lmap', c), [{ lat: l.lat, lng: l.lng }], { center: [l.lat, l.lng], zoom: 15 });
    U.$$('[data-deal]', c).forEach((b) => { b.onclick = () => dealModal(null, { clientId: Number(b.dataset.deal), listingId: l.id }); });
    U.$$('[data-act]', c).forEach((b) => {
      b.onclick = async () => {
        const act = b.dataset.act;
        if (act === 'publish') {
          const r = U.submitForPublish(l);
          if (!r.ok) return U.modal({ title: "Portalga chiqarib bo'lmaydi", body: `<ul>${r.errors.map((x) => `<li>${U.esc(x)}</li>`).join('')}</ul>` });
          log("E'lon portalga yuborildi", '#' + l.id);
          U.toast(r.status === 'pending' ? 'Moderatsiyaga yuborildi' : 'Portalda chiqdi');
        } else if (act === 'unpublish') { U.update('listings', l.id, { status: 'draft' }); log("E'lon portaldan olindi", '#' + l.id); U.toast('Portaldan olindi'); }
        else if (act === 'sold') { if (!(await U.confirm("E'lon sotilgan deb belgilansinmi? U portaldan olinadi.", 'Sotildi'))) return; U.update('listings', l.id, { status: 'sold' }); log("E'lon sotildi", '#' + l.id); }
        else if (act === 'archive') { if (!(await U.confirm("E'lon arxivlansinmi?", 'Arxivlash'))) return; U.update('listings', l.id, { status: 'archived' }); log("E'lon arxivlandi", '#' + l.id); return U.go('#/listings'); }
        else if (act === 'top') {
          if (!(await U.confirm(`Balansdan ${U.som(st.topPrice)} yechiladi va e'lon ${st.topDays} kun TOPda turadi.`, "To'lash"))) return;
          if (!U.moveMoney(T(), -st.topPrice, 'top', `E'lon #${l.id} TOP ${st.topDays} kun`)) return U.toast("Balans yetarli emas. Balansni to'ldiring.", 'error');
          const until = new Date(); until.setDate(until.getDate() + st.topDays);
          U.update('listings', l.id, { topUntil: until.toISOString() });
          log("E'lon TOPga chiqarildi", '#' + l.id);
          U.toast("E'lon TOPda!");
        }
        run();
      };
    });
  }

  /* ---------------- Mijozlar ---------------- */
  function clients(p, q) {
    let rows = C();
    if (q.status) rows = rows.filter((x) => x.status === q.status);
    if (q.source) rows = rows.filter((x) => x.source === q.source);
    if (q.agent) rows = rows.filter((x) => x.agentId === Number(q.agent));
    if (q.s) { const s = q.s.toLowerCase(); const dg = q.s.replace(/\D/g, ''); rows = rows.filter((x) => x.name.toLowerCase().includes(s) || (dg && can('client.view_phone') && x.phone.includes(dg))); }
    rows = rows.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const need = (x) => { const n = x.need || {}; return [n.deal && U.DEALS[n.deal], n.type && U.TYPES[n.type], n.rooms && n.rooms + ' xona', n.district && U.district(n.district).name].filter(Boolean).join(', '); };
    const c = page('Mijozlar', `
      <div class="page-head"><h2>Mijozlar <span class="muted" style="font-size:15px">${rows.length}</span></h2>
        ${can('client.edit') ? `<button class="btn btn-primary" id="add">${U.icon('plus')} Yangi mijoz</button>` : ''}</div>
      <form class="toolbar" id="tb">
        <input class="input" type="search" name="s" placeholder="Ism yoki telefon" value="${U.esc(q.s || '')}">
        <select class="select" name="status">${U.options(Object.fromEntries(Object.entries(U.CLIENT_STATUS).map(([k, v]) => [k, v[0]])), q.status, 'Barcha holatlar')}</select>
        <select class="select" name="source">${U.options(U.SOURCES, q.source, 'Barcha manbalar')}</select>
        ${can('client.view_agency') ? `<select class="select" name="agent"><option value="">Barcha agentlar</option>${staffOptions(q.agent)}</select>` : ''}
      </form>
      ${rows.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Mijoz</th><th>Telefon</th><th>Talab</th><th>Byudjet</th><th>Holat</th><th>Agent</th><th>Qo'shilgan</th></tr></thead><tbody>
        ${rows.map((x) => `<tr class="clickable" data-href="#/clients/${x.id}"><td><b>${U.esc(x.name)}</b><div class="muted small">${U.esc(U.SOURCES[x.source] || '')}</div></td>
          <td class="nowrap">${U.esc(clientPhone(x))}</td><td class="small">${U.esc(need(x))}</td><td class="nowrap">${U.money(x.budget)}</td>
          <td>${U.badge(U.CLIENT_STATUS, x.status)}</td><td class="small">${U.esc(U.userName(x.agentId))}</td><td class="small muted">${U.date(x.createdAt)}</td></tr>`).join('')}
      </tbody></table></div>` : `<div class="card empty">${U.icon('users')}Mijoz topilmadi.</div>`}`);
    toolbar(c, '#/clients');
    rowLinks(c);
    const add = U.$('#add', c);
    if (add) add.onclick = () => clientModal(null);
  }

  function clientModal(x, prefill) {
    if (!can('client.edit')) return;
    const v = x || Object.assign({ name: '', phone: '', source: 'phone', status: 'new', agentId: user.id, need: { deal: 'sale', type: 'apartment', rooms: '', district: '' }, budget: '', note: '' }, prefill || {});
    const n = v.need || {};
    U.modal({
      title: x ? 'Mijozni tahrirlash' : 'Yangi mijoz', wide: true,
      body: `<form id="cf" novalidate>
        <div class="grid-3">
          <label class="field"><span>Ism</span><input class="input" name="name" maxlength="80" value="${U.esc(v.name)}"></label>
          <label class="field"><span>Telefon</span><div class="phone-input"><span class="prefix">+998</span><input class="input" name="phone" data-phone value="${U.esc(x && !can('client.view_phone') ? '' : v.phone)}" ${x && !can('client.view_phone') ? 'placeholder="yopiq — o\'zgartirmaslik uchun bo\'sh qoldiring"' : ''}></div></label>
          <label class="field"><span>Manba</span><select class="select" name="source">${U.options(U.SOURCES, v.source)}</select></label>
          <label class="field"><span>Holat</span><select class="select" name="status">${U.options(Object.fromEntries(Object.entries(U.CLIENT_STATUS).map(([k, s]) => [k, s[0]])), v.status)}</select></label>
          ${can('client.view_agency') ? `<label class="field"><span>Mas'ul</span><select class="select" name="agentId">${staffOptions(v.agentId)}</select></label>` : ''}
          <label class="field"><span>Byudjet, $</span><input class="input" type="number" min="0" name="budget" value="${U.esc(v.budget)}"></label>
        </div>
        <h4>Talab</h4>
        <div class="grid-4">
          <label class="field"><span>Bitim</span><select class="select" name="deal">${U.options(U.DEALS, n.deal, 'Farqi yo\'q')}</select></label>
          <label class="field"><span>Turi</span><select class="select" name="type">${U.options(U.TYPES, n.type, 'Farqi yo\'q')}</select></label>
          <label class="field"><span>Xonalar</span><input class="input" type="number" min="0" name="rooms" value="${U.esc(n.rooms || '')}"></label>
          <label class="field"><span>Tuman</span><select class="select" name="district">${U.districtOptions(n.district, 'Farqi yo\'q')}</select></label>
        </div>
        <label class="field"><span>Izoh</span><textarea class="input" name="note" rows="2" maxlength="1000">${U.esc(v.note || '')}</textarea></label></form>`,
      actions: [{ label: 'Bekor qilish', cls: 'btn-ghost' }, { label: 'Saqlash', onClick: (w) => {
        const f = U.$('#cf', w);
        const d = U.formData(f);
        const err = {};
        if (d.name.length < 2) err.name = 'Ismni kiriting';
        const keepPhone = x && !can('client.view_phone') && !d.phone;
        if (!keepPhone && !U.phoneValid(d.phone)) err.phone = "Telefon to'liq emas";
        const phone = keepPhone ? x.phone : U.phoneDigits(d.phone);
        const dup = U.all('clients').find((o) => o.agencyId === T() && o.phone === phone && (!x || o.id !== x.id));
        if (dup && !err.phone) err.phone = 'Bu raqamli mijoz bor: ' + dup.name;
        if (!U.showErrors(f, err)) return false;
        const row = { name: d.name, phone, source: d.source, status: d.status, budget: Number(d.budget) || 0, note: d.note,
          need: { deal: d.deal, type: d.type, rooms: d.rooms ? Number(d.rooms) : '', district: d.district } };
        if (can('client.view_agency') && d.agentId) row.agentId = Number(d.agentId);
        if (x) { U.update('clients', x.id, row); log('Mijoz tahrirlandi', row.name); U.toast('Saqlandi'); run(); }
        else {
          const rec = U.insert('clients', Object.assign(row, { agencyId: T(), agentId: row.agentId || user.id }));
          log("Mijoz qo'shildi", rec.name);
          if (prefill && prefill._lead) U.update('leads', prefill._lead, { status: 'processed', clientId: rec.id });
          U.toast("Mijoz qo'shildi");
          U.go('#/clients/' + rec.id);
        }
      } }],
    });
  }

  function clientDetail(p) {
    const x = one('clients', p.id, 'client.view_agency');
    if (!x) return notFound();
    const n = x.need || {};
    const notes = U.all('notes').filter((o) => o.agencyId === T() && o.clientId === x.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const tasks = U.all('tasks').filter((t) => t.agencyId === T() && t.clientId === x.id);
    const deals = U.all('deals').filter((d) => d.agencyId === T() && d.clientId === x.id);
    const matches = U.all('listings').filter((l) => l.agencyId === T() && l.status === 'published').map((l) => [l, U.matchScore(x, l)]).filter(([, m]) => m.score >= 50).sort((a, b) => b[1].score - a[1].score).slice(0, 8);
    const c = page(x.name, `
      <div class="page-head"><div><h2>${U.esc(x.name)} ${U.badge(U.CLIENT_STATUS, x.status)}</h2><div class="muted">${U.esc(U.SOURCES[x.source] || '')} · ${U.date(x.createdAt)} da qo'shilgan</div></div>
        <div class="row">${can('client.view_phone') ? `<a class="btn btn-ghost" href="tel:+998${U.esc(x.phone)}">${U.icon('phone')} ${U.esc(U.phone(x.phone))}</a>` : ''}
          ${can('client.edit') ? `<button class="btn btn-ghost" id="edit">${U.icon('edit')} Tahrirlash</button>` : ''}
          <button class="btn btn-ghost" id="task">${U.icon('task')} Vazifa</button>
          ${can('deal.edit') ? `<button class="btn btn-primary" id="deal">${U.icon('deal')} Bitim ochish</button>` : ''}</div></div>
      <div class="detail"><div>
        <div class="card"><h3>Mos e'lonlar</h3>
          ${matches.length ? matches.map(([l, m]) => `<div class="list-row"><span class="score ${scoreCls(m.score)}">${m.score}</span><img class="thumb" src="${U.esc(U.cover(l))}" alt="" style="width:64px;height:48px;object-fit:cover;border-radius:8px">
            <div class="grow"><a class="t" href="#/listings/${l.id}">#${l.id} ${U.esc(U.listingTitle(l))} — ${U.priceLabel(l)}</a><div class="muted small">${U.esc(m.reasons.join(' · '))}</div></div>
            ${can('deal.edit') ? `<button class="btn btn-sm btn-soft" data-deal-l="${l.id}">Bitim</button>` : ''}</div>`).join('') : '<p class="muted">Talabga mos faol e\'lon yo\'q.</p>'}</div>
        <div class="card"><h3>Izohlar va tarix</h3>
          <form id="nf" class="row" style="margin-bottom:12px"><input class="input grow" name="text" maxlength="1000" placeholder="Qo'ng'iroq natijasi, kelishuv..."><button class="btn btn-primary" type="submit">Qo'shish</button></form>
          <div class="timeline">${notes.map((o) => `<div class="note">${U.esc(o.text)}<small>${U.esc(U.userName(o.authorId))} · ${U.date(o.createdAt, true)}</small></div>`).join('') || '<p class="muted">Hali izoh yo\'q.</p>'}</div></div>
      </div><div>
        <div class="card"><h3>Talab</h3><dl class="kv">
          <dt>Bitim</dt><dd>${U.esc(U.DEALS[n.deal] || "Farqi yo'q")}</dd><dt>Turi</dt><dd>${U.esc(U.TYPES[n.type] || "Farqi yo'q")}</dd>
          <dt>Xonalar</dt><dd>${U.esc(n.rooms || "Farqi yo'q")}</dd><dt>Tuman</dt><dd>${U.esc(n.district ? U.district(n.district).name : "Farqi yo'q")}</dd>
          <dt>Byudjet</dt><dd>${U.money(x.budget)}</dd><dt>Mas'ul</dt><dd>${U.esc(U.userName(x.agentId))}</dd><dt>Telefon</dt><dd>${U.esc(clientPhone(x))}</dd>
          ${x.note ? `<dt>Izoh</dt><dd>${U.esc(x.note)}</dd>` : ''}</dl></div>
        <div class="card"><h3>Bitimlar</h3>${deals.length ? deals.map((d) => { const l = U.get('listings', d.listingId); return `<div class="list-row"><div class="grow"><div class="t">${U.esc(l ? U.listingTitle(l) : '—')}</div><div class="muted small">${U.money(d.amount)}</div></div>${U.badge(Object.fromEntries(U.DEAL_STAGES.map(([k, v]) => [k, [v, k === 'won' ? 'green' : k === 'lost' ? 'red' : 'blue']])), d.stage)}</div>`; }).join('') : '<p class="muted">Bitim yo\'q.</p>'}</div>
        <div class="card"><h3>Vazifalar</h3>${tasks.length ? tasks.map(taskRow).join('') : '<p class="muted">Vazifa yo\'q.</p>'}</div>
      </div></div>`);
    bindTaskRows(c, () => clientDetail(p));
    const nf = U.$('#nf', c);
    nf.onsubmit = (e) => { e.preventDefault(); const t = nf.text.value.trim(); if (!t) return; U.insert('notes', { agencyId: T(), clientId: x.id, authorId: user.id, text: t }); clientDetail(p); };
    const ed = U.$('#edit', c); if (ed) ed.onclick = () => clientModal(x);
    U.$('#task', c).onclick = () => taskModal(null, { clientId: x.id });
    const dl = U.$('#deal', c); if (dl) dl.onclick = () => dealModal(null, { clientId: x.id });
    U.$$('[data-deal-l]', c).forEach((b) => { b.onclick = () => dealModal(null, { clientId: x.id, listingId: Number(b.dataset.dealL) }); });
  }

  /* ---------------- Portal so'rovlari ---------------- */
  function leads(p, q) {
    let rows = LD();
    if (q.status) rows = rows.filter((x) => x.status === q.status);
    rows = rows.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const c = page("So'rovlar", `
      <div class="page-head"><h2>Portaldan kelgan so'rovlar</h2></div>
      <div class="tabs">${[['', 'Barchasi'], ['new', 'Yangi'], ['processed', 'Ishlangan']].map(([k, t]) => `<a href="#/leads${k ? '?status=' + k : ''}" class="${(q.status || '') === k ? 'active' : ''}">${t}</a>`).join('')}</div>
      ${rows.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Vaqt</th><th>Kimdan</th><th>E'lon</th><th>Xabar</th><th>Holat</th><th></th></tr></thead><tbody>
        ${rows.map((x) => { const l = U.get('listings', x.listingId); return `<tr><td class="small nowrap">${U.date(x.createdAt, true)}</td>
          <td><b>${U.esc(x.name)}</b><div class="small">${U.esc(can('client.view_phone') ? U.phone(x.phone) : U.phoneMasked(x.phone))}</div></td>
          <td class="small">${l ? `<a href="#/listings/${l.id}">#${l.id} ${U.esc(U.listingTitle(l))}</a>` : '—'}</td>
          <td class="small" style="max-width:280px">${U.esc(x.message || '—')}</td>
          <td>${x.status === 'new' ? '<span class="badge badge-blue">Yangi</span>' : '<span class="badge badge-green">Ishlangan</span>'}</td>
          <td><div class="actions">${x.clientId ? `<a class="btn btn-sm btn-ghost" href="#/clients/${x.clientId}">Mijoz</a>` : can('client.edit') ? `<button class="btn btn-sm btn-primary" data-conv="${x.id}">Mijozga aylantirish</button>` : ''}
            ${x.status === 'new' ? `<button class="btn btn-sm btn-ghost" data-done="${x.id}" title="Ishlangan deb belgilash">${U.icon('check')}</button>` : ''}</div></td></tr>`; }).join('')}
      </tbody></table></div>` : `<div class="card empty">${U.icon('inbox')}So'rov yo'q. Portalda e'lon sahifasidan xabar yuborib ko'ring.</div>`}`);
    U.$$('[data-done]', c).forEach((b) => { b.onclick = () => { U.update('leads', b.dataset.done, { status: 'processed' }); run(); }; });
    U.$$('[data-conv]', c).forEach((b) => {
      b.onclick = () => {
        const x = U.get('leads', b.dataset.conv);
        const l = U.get('listings', x.listingId);
        const dup = U.all('clients').find((o) => o.agencyId === T() && o.phone === x.phone);
        if (dup) {
          U.update('leads', x.id, { status: 'processed', clientId: dup.id });
          U.insert('notes', { agencyId: T(), clientId: dup.id, authorId: user.id, text: `Portaldan yangi so'rov: #${x.listingId}. ${x.message || ''}` });
          U.toast('Mijoz allaqachon bor — so\'rov unga biriktirildi');
          return U.go('#/clients/' + dup.id);
        }
        clientModal(null, { name: x.name, phone: x.phone, source: 'portal', agentId: x.agentId || user.id, budget: l ? l.price : '', note: x.message,
          need: l ? { deal: l.deal, type: l.type, rooms: l.rooms || '', district: l.district } : {}, _lead: x.id });
      };
    });
  }

  /* ---------------- Bitimlar (kanban) ---------------- */
  function deals() {
    const ds = D();
    const open = ds.filter((d) => !['won', 'lost'].includes(d.stage));
    const c = page('Bitimlar', `
      <div class="page-head"><h2>Bitimlar</h2><div class="row"><span class="muted small">Kartani boshqa ustunga sudrab o'tkazing</span>
        ${can('deal.edit') ? `<button class="btn btn-primary" id="add">${U.icon('plus')} Yangi bitim</button>` : ''}</div></div>
      <div class="stats"><div class="stat"><span>Ochiq bitimlar</span><b>${open.length}</b><small>${U.money(open.reduce((s, d) => s + d.amount, 0))}</small></div>
        <div class="stat"><span>Kutilayotgan komissiya</span><b>${U.money(open.reduce((s, d) => s + d.commission, 0))}</b></div>
        <div class="stat"><span>Yutilgan komissiya</span><b>${U.money(ds.filter((d) => d.stage === 'won').reduce((s, d) => s + d.commission, 0))}</b></div></div>
      <div class="kanban">${U.DEAL_STAGES.map(([k, name]) => { const col = ds.filter((d) => d.stage === k);
        return `<div class="kcol" data-stage="${k}"><h4>${name} <small>${col.length} · ${U.money(col.reduce((s, d) => s + d.amount, 0))}</small></h4>
          ${col.map((d) => { const cl = U.get('clients', d.clientId), l = U.get('listings', d.listingId);
            return `<div class="kcard" draggable="${can('deal.edit')}" data-id="${d.id}"><b>${U.esc(cl ? cl.name : '—')}</b><div class="muted">${U.esc(l ? '#' + l.id + ' ' + U.listingTitle(l) : '—')}</div>
              <div class="sum"><span>${U.money(d.amount)}</span><span class="muted">${U.esc(U.userName(d.agentId).split(' ')[0])}</span></div></div>`; }).join('')}</div>`; }).join('')}</div>`);
    const add = U.$('#add', c); if (add) add.onclick = () => dealModal(null, {});
    let dragId = null;
    U.$$('.kcard', c).forEach((el) => {
      el.onclick = () => dealModal(U.get('deals', el.dataset.id));
      el.ondragstart = (e) => { dragId = el.dataset.id; el.classList.add('dragging'); e.dataTransfer.setData('text/plain', dragId); };
      el.ondragend = () => el.classList.remove('dragging');
    });
    U.$$('.kcol', c).forEach((col) => {
      col.ondragover = (e) => { if (!dragId) return; e.preventDefault(); col.classList.add('drop'); };
      col.ondragleave = () => col.classList.remove('drop');
      col.ondrop = (e) => { e.preventDefault(); col.classList.remove('drop'); const d = one('deals', dragId, 'deal.view_agency'); dragId = null; if (d) setStage(d, col.dataset.stage); };
    });
  }

  /* Bitim yopilishining oqibatlari: e'lon sotildi va portaldan olindi, mijoz "bitim tuzildi" */
  async function setStage(d, stage) {
    if (d.stage === stage) return;
    if (stage === 'won' && !(await U.confirm('Bitim yutildi deb belgilansinmi? E\'lon sotilgan bo\'ladi va portaldan olinadi, mijoz holati "Bitim tuzildi" bo\'ladi.', 'Yutildi'))) return run();
    U.update('deals', d.id, { stage, closedAt: ['won', 'lost'].includes(stage) ? U.now() : null });
    if (stage === 'won') {
      const l = U.get('listings', d.listingId);
      if (l && l.agencyId === T()) U.update('listings', l.id, { status: l.deal === 'sale' ? 'sold' : 'archived' });
      const cl = U.get('clients', d.clientId);
      if (cl && cl.agencyId === T()) U.update('clients', cl.id, { status: 'won' });
      U.toast(`Tabriklaymiz! Komissiya: ${U.money(d.commission)}`);
    }
    log('Bitim bosqichi', `#${d.id} → ${U.DEAL_STAGES.find(([k]) => k === stage)[1]}`);
    run();
  }

  function dealModal(d, prefill) {
    if (!can('deal.edit')) return;
    const v = d || Object.assign({ stage: 'new', amount: '', commission: '', agentId: user.id }, prefill);
    const cl = C().filter((x) => x.status !== 'lost' || x.id === v.clientId);
    const ls = U.all('listings').filter((l) => l.agencyId === T() && (['published', 'pending'].includes(l.status) || l.id === v.listingId));
    const calc = (l) => (l ? { amount: l.price, commission: Math.round(l.deal === 'sale' ? l.price * 0.02 : l.price * 0.5) } : {});
    if (!d && v.listingId && !v.amount) Object.assign(v, calc(U.get('listings', v.listingId)));
    U.modal({
      title: d ? `Bitim #${d.id}` : 'Yangi bitim',
      body: `<form id="df" novalidate>
        <label class="field"><span>Mijoz</span><select class="select" name="clientId">${U.options(Object.fromEntries(cl.map((x) => [x.id, x.name])), v.clientId, 'Tanlang')}</select></label>
        <label class="field"><span>E'lon</span><select class="select" name="listingId">${U.options(Object.fromEntries(ls.map((l) => [l.id, `#${l.id} ${U.listingTitle(l)} — ${U.priceLabel(l)}`])), v.listingId, 'Tanlang')}</select></label>
        <div class="grid-3">
          <label class="field"><span>Bosqich</span><select class="select" name="stage">${U.options(Object.fromEntries(U.DEAL_STAGES), v.stage)}</select></label>
          <label class="field"><span>Summa, $</span><input class="input" type="number" min="0" name="amount" value="${U.esc(v.amount)}"></label>
          <label class="field"><span>Komissiya, $</span><input class="input" type="number" min="0" name="commission" value="${U.esc(v.commission)}"></label>
        </div>
        ${can('deal.view_agency') ? `<label class="field"><span>Mas'ul</span><select class="select" name="agentId">${staffOptions(v.agentId)}</select></label>` : ''}</form>`,
      onOpen: (w) => { const f = U.$('#df', w); f.listingId.onchange = () => { const c = calc(U.get('listings', f.listingId.value)); if (c.amount) { f.amount.value = c.amount; f.commission.value = c.commission; } }; },
      actions: [
        ...(d ? [{ label: "O'chirish", cls: 'btn-ghost', onClick: () => { U.remove('deals', d.id); log("Bitim o'chirildi", '#' + d.id); run(); } }] : []),
        { label: 'Bekor qilish', cls: 'btn-ghost' },
        { label: 'Saqlash', onClick: (w) => {
          const f = U.$('#df', w);
          const x = U.formData(f);
          const err = {};
          if (!x.clientId) err.clientId = 'Mijozni tanlang';
          if (!x.listingId) err.listingId = "E'lonni tanlang";
          if (!U.showErrors(f, err)) return false;
          const row = { clientId: Number(x.clientId), listingId: Number(x.listingId), amount: Number(x.amount) || 0, commission: Number(x.commission) || 0 };
          if (can('deal.view_agency') && x.agentId) row.agentId = Number(x.agentId);
          if (d) { U.update('deals', d.id, row); if (x.stage !== d.stage) setStage(U.get('deals', d.id), x.stage); else run(); }
          else {
            const rec = U.insert('deals', Object.assign(row, { agencyId: T(), stage: 'new', agentId: row.agentId || user.id }));
            const client = U.get('clients', row.clientId);
            if (client.status === 'new') U.update('clients', client.id, { status: 'in_progress' });
            log('Bitim ochildi', '#' + rec.id);
            if (x.stage !== 'new') setStage(rec, x.stage);
            else if (location.hash.startsWith('#/deals')) run(); else U.go('#/deals');
          }
        } },
      ],
    });
  }

  /* ---------------- Vazifalar ---------------- */
  function taskRow(t) {
    const cl = t.clientId ? U.get('clients', t.clientId) : null;
    const late = !t.done && t.due < today;
    return `<div class="list-row"><input type="checkbox" data-task="${t.id}" ${t.done ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--blue)" aria-label="Bajarildi">
      <div class="grow"><div class="t ${t.done ? 'task-done' : ''}">${U.esc(t.title)}</div>
      <div class="small muted">${cl ? `<a href="#/clients/${cl.id}">${U.esc(cl.name)}</a> · ` : ''}<span class="${late ? 'overdue' : ''}">${t.due === today ? 'Bugun' : U.date(t.due)}${late ? ' (kechikkan)' : ''}</span> · ${U.esc(U.userName(t.assigneeId))}</div></div>
      <button class="icon-btn" data-task-del="${t.id}" aria-label="O'chirish">${U.icon('trash')}</button></div>`;
  }
  function bindTaskRows(root, again) {
    U.$$('[data-task]', root).forEach((b) => { b.onchange = () => { const t = one('tasks', b.dataset.task, 'task.view_agency', 'assigneeId'); if (t) { U.update('tasks', t.id, { done: b.checked }); if (b.checked) U.toast('Bajarildi'); again(); } }; });
    U.$$('[data-task-del]', root).forEach((b) => { b.onclick = async () => { const t = one('tasks', b.dataset.taskDel, 'task.view_agency', 'assigneeId'); if (t && await U.confirm("Vazifa o'chirilsinmi?", "O'chirish")) { U.remove('tasks', t.id); again(); } }; });
  }
  function tasks(p, q) {
    let rows = TK();
    const mine = q.all !== '1' || !can('task.view_agency');
    if (mine) rows = rows.filter((t) => t.assigneeId === user.id);
    const groups = [
      ['Kechikkan', rows.filter((t) => !t.done && t.due < today)],
      ['Bugun', rows.filter((t) => !t.done && t.due === today)],
      ['Keyingi', rows.filter((t) => !t.done && t.due > today).sort((a, b) => a.due.localeCompare(b.due))],
      ['Bajarilgan', rows.filter((t) => t.done)],
    ];
    const c = page('Vazifalar', `
      <div class="page-head"><h2>Vazifalar</h2><button class="btn btn-primary" id="add">${U.icon('plus')} Yangi vazifa</button></div>
      ${can('task.view_agency') ? `<div class="tabs"><a href="#/tasks" class="${mine ? 'active' : ''}">Meniki</a><a href="#/tasks?all=1" class="${mine ? '' : 'active'}">Butun agentlik</a></div>` : ''}
      ${groups.map(([name, list]) => list.length ? `<div class="card"><h3>${name} <span class="muted small">${list.length}</span></h3>${list.map(taskRow).join('')}</div>` : '').join('') || `<div class="card empty">${U.icon('task')}Vazifa yo'q.</div>`}`);
    bindTaskRows(c, run);
    U.$('#add', c).onclick = () => taskModal(null, {});
  }
  function taskModal(t, prefill) {
    const v = t || Object.assign({ title: '', due: today, assigneeId: user.id, clientId: '' }, prefill);
    U.modal({
      title: 'Yangi vazifa',
      body: `<form id="tf" novalidate><label class="field"><span>Vazifa</span><input class="input" name="title" maxlength="140" value="${U.esc(v.title)}" placeholder="Masalan: mijozga qo'ng'iroq qilish"></label>
        <div class="grid-2"><label class="field"><span>Muddat</span><input class="input" type="date" name="due" value="${U.esc(v.due)}"></label>
        <label class="field"><span>Kimga</span><select class="select" name="assigneeId">${can('task.view_agency') ? staffOptions(v.assigneeId) : `<option value="${user.id}">${U.esc(user.name)}</option>`}</select></label></div>
        <label class="field"><span>Mijoz</span><select class="select" name="clientId">${U.options(Object.fromEntries(C().map((x) => [x.id, x.name])), v.clientId, 'Mijozsiz')}</select></label></form>`,
      actions: [{ label: 'Bekor qilish', cls: 'btn-ghost' }, { label: 'Saqlash', onClick: (w) => {
        const f = U.$('#tf', w); const d = U.formData(f);
        if (!U.showErrors(f, Object.assign({}, d.title.length < 3 ? { title: 'Vazifani yozing' } : {}, d.due ? {} : { due: 'Sanani tanlang' }))) return false;
        U.insert('tasks', { agencyId: T(), title: d.title, due: d.due, assigneeId: Number(d.assigneeId) || user.id, clientId: d.clientId ? Number(d.clientId) : null, done: false, createdBy: user.id });
        U.toast("Vazifa qo'shildi");
        run();
      } }],
    });
  }

  /* ---------------- Hisobot ---------------- */
  function reports() {
    if (!can('reports.view')) return forbidden();
    const ds = U.all('deals').filter((d) => d.agencyId === T());
    const ls = U.all('listings').filter((l) => l.agencyId === T());
    const cs = U.all('clients').filter((x) => x.agencyId === T());
    const months = [];
    for (let i = 5; i >= 0; i--) { const m = new Date(); m.setDate(1); m.setMonth(m.getMonth() - i); months.push(m); }
    const mName = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun', 'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
    const byMonth = months.map((m) => [mName[m.getMonth()], ds.filter((d) => d.stage === 'won' && d.closedAt && new Date(d.closedAt).getMonth() === m.getMonth() && new Date(d.closedAt).getFullYear() === m.getFullYear()).reduce((s, d) => s + d.commission, 0)]);
    const people = staff().filter((u) => u.role !== 'operator');
    page('Hisobot', `
      <div class="page-head"><h2>Hisobot</h2></div>
      <div class="two-col"><div class="card"><h3>Yutilgan komissiya, oylar bo'yicha</h3>${U.bars(byMonth, (v) => U.money(v))}</div>
        <div class="card"><h3>E'lonlar holati</h3>${U.bars(Object.entries(U.LISTING_STATUS).map(([k, v]) => [v[0], ls.filter((l) => l.status === k).length]))}</div></div>
      <div class="card mt"><h3>Xodimlar samaradorligi</h3><div class="table-wrap"><table class="table"><thead><tr><th>Xodim</th><th>Faol e'lonlar</th><th>Mijozlar</th><th>Ochiq bitimlar</th><th>Yutilgan</th><th>Komissiya</th><th>Konversiya</th></tr></thead><tbody>
        ${people.map((u) => { const my = ds.filter((d) => d.agentId === u.id); const w = my.filter((d) => d.stage === 'won'); const closed = my.filter((d) => ['won', 'lost'].includes(d.stage));
          return `<tr><td><b>${U.esc(u.name)}</b><div class="muted small">${U.ROLES[u.role].name}</div></td><td>${ls.filter((l) => l.agentId === u.id && l.status === 'published').length}</td><td>${cs.filter((x) => x.agentId === u.id).length}</td>
          <td>${my.filter((d) => !['won', 'lost'].includes(d.stage)).length}</td><td>${w.length}</td><td><b>${U.money(w.reduce((s, d) => s + d.commission, 0))}</b></td><td>${closed.length ? Math.round(w.length / closed.length * 100) + '%' : '—'}</td></tr>`; }).join('')}
      </tbody></table></div></div>
      <div class="card"><h3>Eng ko'p ko'rilgan e'lonlar</h3>${ls.filter((l) => l.status === 'published').sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5).map((l) => `<div class="list-row"><div class="grow"><a class="t" href="#/listings/${l.id}">#${l.id} ${U.esc(U.listingTitle(l))}</a></div><span>${U.icon('eye')} ${l.views || 0}</span></div>`).join('')}</div>`);
  }

  /* ---------------- Xodimlar ---------------- */
  /* Foydalanuvchi faqat o'zida bor ruxsatlardan iborat rolni bera oladi */
  const grantable = () => Object.entries(U.ROLES).filter(([, r]) => r.perms.every((p) => can(p))).map(([k]) => k);
  function staffPage() {
    if (!can('staff.manage')) return forbidden();
    const rows = staff();
    const c = page('Xodimlar', `
      <div class="page-head"><h2>Xodimlar <span class="muted" style="font-size:15px">${rows.length}</span></h2><button class="btn btn-primary" id="add">${U.icon('plus')} Xodim qo'shish</button></div>
      <div class="table-wrap"><table class="table"><thead><tr><th>Xodim</th><th>Login</th><th>Telefon</th><th>Rol</th><th>Holat</th><th></th></tr></thead><tbody>
        ${rows.map((u) => `<tr><td><b>${U.esc(u.name)}</b>${u.id === user.id ? ' <span class="badge badge-blue">Siz</span>' : ''}</td><td>${U.esc(u.username)}</td><td class="nowrap">${U.esc(U.phone(u.phone))}</td>
          <td>${U.esc(U.ROLES[u.role].name)}</td><td>${u.active ? '<span class="badge badge-green">Faol</span>' : '<span class="badge badge-gray">O\'chirilgan</span>'}</td>
          <td><div class="actions">${u.id !== user.id && grantable().includes(u.role) ? `<button class="btn btn-sm btn-ghost" data-edit="${u.id}">${U.icon('edit')}</button>` : ''}</div></td></tr>`).join('')}
      </tbody></table></div>
      <div class="card mt"><h3>Rollar va ruxsatlar</h3><div class="table-wrap"><table class="table"><thead><tr><th>Ruxsat</th>${Object.values(U.ROLES).map((r) => `<th>${r.name}</th>`).join('')}</tr></thead><tbody>
        ${Object.entries(U.PERMISSIONS).map(([k, v]) => `<tr><td>${U.esc(v)} <span class="muted small">${k}</span></td>${Object.values(U.ROLES).map((r) => `<td>${r.perms.includes(k) ? U.icon('check') : ''}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div></div>`);
    U.$('#add', c).onclick = () => staffModal(null);
    U.$$('[data-edit]', c).forEach((b) => { b.onclick = () => staffModal(U.get('users', b.dataset.edit)); });
  }
  function staffModal(u) {
    const v = u || { name: '', username: '', phone: '', role: 'agent', active: true };
    const roles = Object.fromEntries(grantable().map((k) => [k, U.ROLES[k].name]));
    U.modal({
      title: u ? 'Xodimni tahrirlash' : "Xodim qo'shish",
      body: `<form id="sf" novalidate><label class="field"><span>F.I.Sh.</span><input class="input" name="name" maxlength="80" value="${U.esc(v.name)}"></label>
        <div class="grid-2"><label class="field"><span>Login</span><input class="input" name="username" maxlength="30" value="${U.esc(v.username)}" ${u ? 'disabled' : ''}></label>
        <label class="field"><span>${u ? 'Yangi parol (ixtiyoriy)' : 'Parol'}</span><input class="input" type="password" name="password" autocomplete="new-password"></label></div>
        <div class="grid-2"><label class="field"><span>Telefon</span><div class="phone-input"><span class="prefix">+998</span><input class="input" name="phone" data-phone value="${U.esc(v.phone)}"></div></label>
        <label class="field"><span>Rol</span><select class="select" name="role">${U.options(roles, v.role)}</select></label></div>
        <label class="check"><input type="checkbox" name="active" ${v.active ? 'checked' : ''}> Faol (tizimga kira oladi)</label></form>`,
      actions: [{ label: 'Bekor qilish', cls: 'btn-ghost' }, { label: 'Saqlash', onClick: (w) => {
        const f = U.$('#sf', w); const d = U.formData(f); const err = {};
        if (d.name.length < 3) err.name = 'Ismni kiriting';
        if (!u) {
          d.username = (d.username || '').toLowerCase();
          if (!/^[a-z0-9_]{3,30}$/.test(d.username)) err.username = 'Lotin harflari, raqam va _ (3–30)';
          else if (U.all('users').some((x) => x.username === d.username)) err.username = 'Bu login band';
          if ((d.password || '').length < 8) err.password = 'Kamida 8 belgi';
        } else if (d.password && d.password.length < 8) err.password = 'Kamida 8 belgi';
        if (!U.phoneValid(d.phone)) err.phone = "Telefon to'liq emas";
        if (!roles[d.role]) err.role = 'Bu rolni bera olmaysiz';
        if (!U.showErrors(f, err)) return false;
        const row = { name: d.name, phone: U.phoneDigits(d.phone), role: d.role, active: d.active };
        if (d.password) row.password = d.password;
        if (u) { U.update('users', u.id, row); log('Xodim tahrirlandi', d.name); }
        else { U.insert('users', Object.assign(row, { username: d.username, agencyId: T() })); log("Xodim qo'shildi", d.username + ' (' + U.ROLES[d.role].name + ')'); }
        U.toast('Saqlandi');
        run();
      } }],
    });
  }

  /* ---------------- Balans va tarif ---------------- */
  function billing() {
    if (!can('billing.manage')) return forbidden();
    const a = agency();
    const tx = U.all('transactions').filter((t) => t.agencyId === T());
    const st = U.db().settings;
    const active = U.all('listings').filter((l) => l.agencyId === T() && !['archived', 'sold'].includes(l.status)).length;
    const c = page('Balans', `
      <div class="stats"><div class="stat"><span>${U.icon('wallet')}Balans</span><b>${U.som(a.balance)}</b><button class="btn btn-primary btn-sm mt" id="topup">To'ldirish</button></div>
        <div class="stat"><span>Tarif</span><b>${U.esc(tariff().name)}</b><small>${a.tariffUntil ? U.date(a.tariffUntil) + ' gacha' : 'Bepul'} · ${active}/${tariff().listings} e'lon</small></div>
        <div class="stat"><span>TOP narxi</span><b>${U.som(st.topPrice)}</b><small>${st.topDays} kunga</small></div></div>
      <h3>Tariflar</h3>
      <div class="stats">${st.tariffs.map((t) => `<div class="stat"><span>${U.esc(t.name)}</span><b>${t.price ? U.som(t.price) : 'Bepul'}</b><small>oyiga · ${t.listings} tagacha faol e'lon</small>
        <div class="mt">${t.code === a.tariff ? '<span class="badge badge-green">Joriy tarif</span>' : `<button class="btn btn-sm btn-ghost" data-tariff="${t.code}">Shu tarifga o'tish</button>`}</div></div>`).join('')}</div>
      <div class="card"><h3>Tranzaksiyalar</h3>${tx.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Sana</th><th>Izoh</th><th>Summa</th></tr></thead><tbody>
        ${tx.map((t) => `<tr><td class="small">${U.date(t.createdAt, true)}</td><td>${U.esc(t.note)}</td><td class="nowrap" style="color:${t.amount > 0 ? 'var(--green)' : 'var(--red)'};font-weight:700">${t.amount > 0 ? '+' : ''}${U.som(t.amount)}</td></tr>`).join('')}
      </tbody></table></div>` : '<p class="muted">Tranzaksiya yo\'q.</p>'}</div>`);
    U.$('#topup', c).onclick = () => U.modal({
      title: "Balansni to'ldirish",
      body: `<form id="pf"><label class="field"><span>Summa, so'm</span><input class="input" type="number" name="amount" min="10000" step="1000" value="500000"></label>
        <div class="field"><span>To'lov tizimi</span><div class="seg" style="display:flex;gap:6px"><label class="check"><input type="radio" name="gw" value="Payme" checked> Payme</label><label class="check"><input type="radio" name="gw" value="Click"> Click</label></div></div>
        <p class="muted small">Demo: to'lov taqlid qilinadi, haqiqiy pul yechilmaydi.</p></form>`,
      actions: [{ label: 'Bekor qilish', cls: 'btn-ghost' }, { label: "To'lash", onClick: (w) => {
        const f = U.$('#pf', w); const d = U.formData(f); const amt = Math.round(Number(d.amount));
        if (!(amt >= 10000)) return U.showErrors(f, { amount: "Kamida 10 000 so'm" }) && false;
        const gw = U.$('input[name=gw]:checked', w).value;
        U.moveMoney(T(), amt, 'topup', `${gw} orqali to'ldirish`);
        log("Balans to'ldirildi", U.som(amt));
        U.toast("Balans to'ldirildi");
        run();
      } }],
    });
    U.$$('[data-tariff]', c).forEach((b) => {
      b.onclick = async () => {
        const t = st.tariffs.find((x) => x.code === b.dataset.tariff);
        if (t.listings < active) return U.toast(`Bu tarifda ${t.listings} tagacha e'lon. Sizda ${active} ta faol e'lon bor.`, 'error');
        if (!(await U.confirm(`${t.name} tarifiga o'tilsinmi? ${t.price ? 'Balansdan ' + U.som(t.price) + ' yechiladi (30 kun).' : ''}`, "O'tish"))) return;
        if (t.price && !U.moveMoney(T(), -t.price, 'tariff', `${t.name} tarif — oylik to'lov`)) return U.toast('Balans yetarli emas', 'error');
        const until = new Date(); until.setDate(until.getDate() + 30);
        U.update('agencies', T(), { tariff: t.code, tariffUntil: t.price ? until.toISOString() : null });
        log('Tarif almashtirildi', t.name);
        U.toast('Tarif almashtirildi');
        run();
      };
    });
  }

  /* ---------------- Sozlamalar, profil ---------------- */
  function settings() {
    if (!can('settings.manage')) return forbidden();
    const a = agency();
    const c = page('Sozlamalar', `<form class="card" id="af" novalidate style="max-width:720px"><h3>Agentlik profili (portalda ko'rinadi)</h3>
      <div class="grid-2"><label class="field"><span>Nomi</span><input class="input" name="name" maxlength="60" value="${U.esc(a.name)}"></label>
        <label class="field"><span>Telefon</span><div class="phone-input"><span class="prefix">+998</span><input class="input" name="phone" data-phone value="${U.esc(a.phone)}"></div></label></div>
      <label class="field"><span>Manzil</span><input class="input" name="address" maxlength="120" value="${U.esc(a.address)}"></label>
      <label class="field"><span>Agentlik haqida</span><textarea class="input" name="about" rows="3" maxlength="600">${U.esc(a.about || '')}</textarea></label>
      <div class="grid-2"><label class="field"><span>Yangi e'lonlar uchun tuman</span><select class="select" name="defaultDistrict">${U.districtOptions(a.defaultDistrict || 'buxoro-shahri')}</select></label>
        <label class="field"><span>Brend rangi</span><input class="input" type="color" name="color" value="${U.esc(a.color || '#155DFC')}" style="padding:4px"></label></div>
      <div class="muted small mb">Portal manzili: <a href="index.html#/agentlik/${U.esc(a.slug)}" target="_blank" rel="noopener">uymauy.uz/agentlik/${U.esc(a.slug)}</a> · CRM: ${U.esc(a.slug)}.uymauy.uz</div>
      <button class="btn btn-primary" type="submit">Saqlash</button></form>`);
    const f = U.$('#af', c);
    f.onsubmit = (e) => {
      e.preventDefault(); const d = U.formData(f); const err = {};
      if (d.name.length < 2) err.name = 'Nomini kiriting';
      if (!U.phoneValid(d.phone)) err.phone = "Telefon to'liq emas";
      if (!U.showErrors(f, err)) return;
      U.update('agencies', T(), { name: d.name, phone: U.phoneDigits(d.phone), address: d.address, about: d.about, defaultDistrict: d.defaultDistrict, color: d.color });
      log('Sozlamalar saqlandi', d.name); U.toast('Saqlandi'); run();
    };
  }
  function profile() {
    const c = page('Profil', `<div class="two-col"><form class="card" id="pf" novalidate><h3>Ma'lumotlarim</h3>
      <label class="field"><span>F.I.Sh.</span><input class="input" name="name" value="${U.esc(user.name)}" maxlength="80"></label>
      <label class="field"><span>Telefon</span><div class="phone-input"><span class="prefix">+998</span><input class="input" name="phone" data-phone value="${U.esc(user.phone)}"></div></label>
      <dl class="kv mb"><dt>Login</dt><dd>${U.esc(user.username)}</dd><dt>Rol</dt><dd>${U.esc(U.ROLES[user.role].name)}</dd><dt>Agentlik</dt><dd>${U.esc(agency().name)}</dd></dl>
      <button class="btn btn-primary" type="submit">Saqlash</button></form>
      <form class="card" id="pw" novalidate><h3>Parolni o'zgartirish</h3>
      <label class="field"><span>Joriy parol</span><input class="input" type="password" name="old" autocomplete="current-password"></label>
      <label class="field"><span>Yangi parol</span><input class="input" type="password" name="new1" autocomplete="new-password"></label>
      <label class="field"><span>Yangi parol (takror)</span><input class="input" type="password" name="new2" autocomplete="new-password"></label>
      <button class="btn btn-primary" type="submit">O'zgartirish</button></form></div>
      <div class="card mt"><h3>Ruxsatlarim</h3><div class="perm-grid">${Object.entries(U.PERMISSIONS).map(([k, v]) => `<div class="small" style="color:${can(k) ? 'var(--ink)' : 'var(--ink-4)'}">${can(k) ? '✓' : '—'} ${U.esc(v)}</div>`).join('')}</div></div>`);
    const f = U.$('#pf', c);
    f.onsubmit = (e) => { e.preventDefault(); const d = U.formData(f); const err = {}; if (d.name.length < 3) err.name = 'Ismni kiriting'; if (!U.phoneValid(d.phone)) err.phone = "Telefon to'liq emas";
      if (!U.showErrors(f, err)) return; U.update('users', user.id, { name: d.name, phone: U.phoneDigits(d.phone) }); U.toast('Saqlandi'); run(); };
    const pw = U.$('#pw', c);
    pw.onsubmit = (e) => { e.preventDefault(); const d = U.formData(pw); const err = {};
      if (d.old !== user.password) err.old = "Joriy parol noto'g'ri";
      if (d.new1.length < 8) err.new1 = 'Kamida 8 belgi'; else if (d.new1 !== d.new2) err.new2 = 'Parollar mos emas';
      if (!U.showErrors(pw, err)) return; U.update('users', user.id, { password: d.new1 }); log("Parol o'zgartirildi", ''); U.toast("Parol o'zgartirildi"); pw.reset(); };
  }

  /* ---------------- Yordamchilar ---------------- */
  function toolbar(c, base) {
    const f = U.$('#tb', c);
    if (!f) return;
    const go = () => U.go(base + '?' + U.toQuery(U.formData(f)));
    U.$$('select', f).forEach((s) => { s.onchange = go; });
    const s = U.$('input[type=search]', f);
    if (s) { s.oninput = U.debounce(go, 450); const pos = s.value.length; if (s.value) { s.focus(); s.setSelectionRange(pos, pos); } }
    f.onsubmit = (e) => { e.preventDefault(); go(); };
  }
  function rowLinks(c) { U.$$('tr[data-href]', c).forEach((tr) => { tr.onclick = (e) => { if (!e.target.closest('a,button,input')) U.go(tr.dataset.href); }; }); }

  function showLogin() {
    U.loginPage({
      title: 'Agentligingiz uchun CRM', lead: "E'lonlar, mijozlar, bitimlar va jamoa — bitta joyda. E'lonlar UymaUy portaliga avtomatik chiqadi.",
      bullets: ["E'lon → moderatsiya → portal", 'Mijoz talabiga mos e\'lonlar (0–100 ball)', 'Bitimlar kanbani va komissiya', "Rollar: egasi, direktor, operator, agent"],
      accounts: [['demo', 'demo12345', 'Buxoro Uy-Joy, egasi'], ['demo_dir', 'demo12345', 'direktor'], ['demo_op', 'demo12345', 'operator'], ['demo_ag', 'demo12345', 'agent'], ['rival', 'demo12345', 'Ark Realty, egasi'], ['kogon', 'demo12345', 'Kogon Invest']],
      onSubmit: (l, p) => {
        const u = U.checkLogin(l, p);
        if (!u) return "Login yoki parol noto'g'ri";
        if (u.role === 'superadmin') return 'Superadmin admin.html sahifasidan kiradi';
        if (!u.active) return "Hisobingiz o'chirilgan. Agentlik egasiga murojaat qiling";
        const a = U.agencyOf(u.agencyId);
        if (!a || !a.isActive) return "Agentlik vaqtincha o'chirilgan. Superadmin bilan bog'laning";
        S.set({ userId: u.id });
        user = u;
        log('Tizimga kirdi', 'CRM');
        if (location.hash && location.hash !== '#/') run(); else U.go('#/');
        return null;
      },
    });
  }

  const guard = (fn) => (p, q) => { user = current(); if (!user) return showLogin(); fn(p, q); };
  run = U.router([
    ['/', guard(dashboard)],
    ['/listings', guard(listings)],
    ['/listings/new', guard(() => listingForm({}))],
    ['/listings/:id', guard(listingDetail)],
    ['/listings/:id/edit', guard(listingForm)],
    ['/clients', guard(clients)],
    ['/clients/:id', guard(clientDetail)],
    ['/leads', guard(leads)],
    ['/deals', guard(deals)],
    ['/tasks', guard(tasks)],
    ['/reports', guard(reports)],
    ['/staff', guard(staffPage)],
    ['/billing', guard(billing)],
    ['/settings', guard(settings)],
    ['/profile', guard(profile)],
  ], guard(() => notFound('Sahifa topilmadi.')));
})();
