/* UymaUy MVP — portal: qidiruv, e'lon sahifasi, agentliklar, uy narxi, kabinet. */
(function () {
  'use strict';
  const app = U.$('#app');
  const S = U.session('portal');
  const PER_PAGE = 12;

  const me = () => { const s = S.get(); return s ? U.get('portalUsers', s.userId) : null; };
  const favIds = () => { const u = me(); return u ? U.all('favorites').filter((f) => f.portalUserId === u.id).map((f) => f.listingId) : []; };
  const render = (html) => { app.innerHTML = html; U.bindPhoneMasks(app); header(); };
  const loginLink = () => '#/kirish?next=' + encodeURIComponent(location.hash || '#/');
  const isPrivate = (l) => { const a = U.agencyOf(l.agencyId); return a && a.isPlatform; };

  U.$('#logo-mark').innerHTML = U.icon('home');
  U.$('#logo-mark-2').innerHTML = U.icon('home');
  U.$('#reset-demo').onclick = async (e) => {
    e.preventDefault();
    if (await U.confirm("Barcha o'zgarishlar o'chib, demo ma'lumotlar qayta yaratiladi. Davom etasizmi?", 'Tiklash')) {
      U.resetDemo(); S.clear(); U.toast("Demo ma'lumotlar tiklandi"); U.go('#/');
    }
  };

  function header() {
    const u = me();
    const favs = favIds().length;
    U.$('#header-right').innerHTML = `
      <a class="icon-btn fav-link" href="${u ? '#/kabinet' : loginLink()}" title="Sevimlilar">${U.icon('heart')}${favs ? `<span class="fav-count">${favs}</span>` : ''}</a>
      <a class="btn btn-soft btn-post" href="#/kabinet/elon/yangi">${U.icon('plus')}<span>E'lon berish</span></a>
      ${u ? `<a class="btn btn-ghost" href="#/kabinet">${U.icon('user')}<span>${U.esc(u.name.split(' ')[0] || 'Kabinet')}</span></a>`
    : `<a class="btn btn-primary" href="${loginLink()}">Kirish</a>`}
      <button class="icon-btn burger" id="burger" aria-label="Menyu">${U.icon('menu')}</button>`;
    U.$('#burger').onclick = () => U.$('#nav').classList.toggle('open');
    const h = location.hash;
    U.$$('#nav a').forEach((a) => {
      const k = a.dataset.nav;
      a.classList.toggle('active', (k === 'sale' && /deal=sale/.test(h)) || (k === 'rent' && /deal=rent/.test(h)) || (k === 'map' && /view=map/.test(h)) || h.startsWith('#/' + k));
    });
    U.$('#nav').classList.remove('open');
  }

  /* Sevimlilar: kartadagi va e'lon sahifasidagi yurakcha */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fav]');
    if (!b) return;
    e.preventDefault();
    const u = me();
    if (!u) { U.toast("Sevimlilarga qo'shish uchun kiring"); U.go(loginLink()); return; }
    const id = Number(b.dataset.fav);
    const f = U.all('favorites').find((x) => x.portalUserId === u.id && x.listingId === id);
    if (f) { U.remove('favorites', f.id); b.classList.remove('on'); U.toast('Sevimlilardan olindi'); }
    else { U.insert('favorites', { portalUserId: u.id, listingId: id }); b.classList.add('on'); U.toast("Sevimlilarga qo'shildi"); }
    header();
  });

  function card(l, favs) {
    const on = (favs || favIds()).includes(l.id);
    const perM = l.deal === 'sale' && l.type !== 'land' && l.area ? `<small> · $${Math.round(l.price / l.area)}/m²</small>` : '';
    return `<article class="lcard">
      <a class="cover" href="#/e/${l.id}"><img src="${U.esc(U.cover(l))}" alt="${U.esc(U.listingTitle(l))}" loading="lazy">
        <div class="tags">${U.isTop(l) ? '<span class="badge badge-top">TOP</span>' : ''}<span class="badge">${U.DEALS[l.deal]}</span></div></a>
      <button class="fav ${on ? 'on' : ''}" data-fav="${l.id}" aria-label="Sevimlilar">${U.icon('heart')}</button>
      <div class="body">
        <div class="price">${U.priceLabel(l)}${perM}</div>
        <a class="title" href="#/e/${l.id}">${U.esc(U.listingTitle(l))}</a>
        <div class="meta">
          ${l.rooms ? `<span>${U.icon('bed')}${l.rooms} xona</span>` : ''}
          <span>${U.icon('area')}${l.type === 'land' ? Math.round(l.area / 100) + ' sotix' : l.area + ' m²'}</span>
          ${l.type === 'apartment' ? `<span>${U.icon('floor')}${l.floor}/${l.floors}</span>` : ''}
        </div>
        <div class="addr">${U.icon('pin')}${U.esc(U.district(l.district).name)}, ${U.esc(l.address)}</div>
      </div></article>`;
  }
  const cards = (rows) => { const f = favIds(); return rows.length ? `<div class="grid-cards">${rows.map((l) => card(l, f)).join('')}</div>` : `<div class="empty card">${U.icon('search')}Hech narsa topilmadi. Filtrlarni o'zgartirib ko'ring.</div>`; };

  /* ---------------- Bosh sahifa ---------------- */
  function home() {
    const pub = U.publicListings();
    const top = pub.filter(U.isTop).slice(0, 4);
    const latest = pub.filter((l) => !U.isTop(l)).slice(0, 8);
    const agencies = U.all('agencies').filter((a) => a.isActive && !a.isPlatform);
    const byDistrict = U.DISTRICTS.map((d) => [d, pub.filter((l) => l.district === d.slug).length]).filter(([, n]) => n);
    render(`
      <section class="hero"><div class="container">
        <h1>Buxorodagi uyingizni <em>bir joydan</em> toping</h1>
        <p class="lead">Agentliklar va uy egalaridan ${pub.length} ta faol e'lon: kvartira, hovli, tijorat va yer uchastkalari.</p>
        <form class="search-box" id="hero-search">
          <div class="search-tabs"><button type="button" class="active" data-deal="sale">Sotib olish</button><button type="button" data-deal="rent">Ijaraga olish</button></div>
          <input type="hidden" name="deal" value="sale">
          <div class="search-row">
            <select class="select" name="type">${U.options(U.TYPES, '', 'Barcha turlar')}</select>
            <select class="select" name="district">${U.districtOptions('', 'Barcha tumanlar')}</select>
            <select class="select" name="rooms"><option value="">Xonalar</option><option value="1">1 xona</option><option value="2">2 xona</option><option value="3">3 xona</option><option value="4">4+ xona</option></select>
            <input class="input" name="pmax" type="number" min="0" placeholder="Narx gacha, $">
            <button class="btn btn-primary" type="submit">${U.icon('search')} Qidirish</button>
          </div>
        </form>
        <div class="hero-stats">
          <div><b>${pub.length}</b><span>faol e'lon</span></div>
          <div><b>${agencies.length}</b><span>agentlik</span></div>
          <div><b>${byDistrict.length}</b><span>shahar va tuman</span></div>
          <div><b>${pub.filter((l) => l.deal === 'rent').length}</b><span>ijara e'loni</span></div>
        </div>
      </div></section>
      <div class="container">
        ${top.length ? `<section class="section"><div class="section-head"><h2>TOP e'lonlar</h2><a href="#/qidiruv">Barchasi →</a></div>${cards(top)}</section>` : ''}
        <section class="section"><div class="section-head"><h2>Yangi e'lonlar</h2><a href="#/qidiruv?sort=new">Barchasi →</a></div>${cards(latest)}</section>
        <section class="section"><div class="section-head"><h2>Shahar va tumanlar</h2></div>
          <div class="chips">${byDistrict.map(([d, n]) => `<a class="chip" href="#/qidiruv?district=${d.slug}">${U.icon('pin')}${U.esc(d.name)} <small>${n}</small></a>`).join('')}</div></section>
        <section class="section"><div class="section-head"><h2>Agentliklar</h2><a href="#/agentliklar">Barchasi →</a></div>
          <div class="grid-cards">${agencies.map(agencyCard).join('')}</div></section>
        <div class="cta"><div><h2>Agentligingiz bormi?</h2><p>E'lonlar, mijozlar, bitimlar va xodimlarni bitta CRM'da yuriting. E'lonlar portalga avtomatik chiqadi.</p></div>
          <a class="btn btn-lg" href="crm.html">CRM'ni ochish</a></div>
      </div>`);
    const f = U.$('#hero-search');
    U.$$('[data-deal]', f).forEach((b) => { b.onclick = () => { U.$$('[data-deal]', f).forEach((x) => x.classList.toggle('active', x === b)); f.deal.value = b.dataset.deal; }; });
    f.onsubmit = (e) => { e.preventDefault(); U.go('#/qidiruv?' + U.toQuery(U.formData(f))); };
  }

  function agencyCard(a) {
    const n = U.publicListings().filter((l) => l.agencyId === a.id).length;
    return `<a class="card agency-card" href="#/agentlik/${U.esc(a.slug)}" style="text-decoration:none;color:inherit">
      <div class="avatar" style="background:${U.esc(a.color || '')}">${U.esc(a.name[0])}</div>
      <div><h3>${U.esc(a.name)}</h3><div class="muted small">${U.esc(a.address)}</div><div class="small mt-0" style="margin-top:6px"><b>${n}</b> ta faol e'lon</div></div></a>`;
  }

  /* ---------------- Qidiruv ---------------- */
  function filterListings(q) {
    let rows = U.publicListings();
    if (q.deal) rows = rows.filter((l) => l.deal === q.deal);
    if (q.type) rows = rows.filter((l) => l.type === q.type);
    if (q.district) rows = rows.filter((l) => l.district === q.district);
    if (q.rooms) rows = rows.filter((l) => (q.rooms === '4' ? l.rooms >= 4 : l.rooms === Number(q.rooms)));
    if (q.pmin) rows = rows.filter((l) => l.price >= Number(q.pmin));
    if (q.pmax) rows = rows.filter((l) => l.price <= Number(q.pmax));
    if (q.amin) rows = rows.filter((l) => l.area >= Number(q.amin));
    if (q.q) { const s = q.q.toLowerCase(); rows = rows.filter((l) => (U.listingTitle(l) + ' ' + l.address + ' ' + l.description + ' ' + (l.landmark || '')).toLowerCase().includes(s)); }
    const sorts = {
      cheap: (a, b) => a.price - b.price, expensive: (a, b) => b.price - a.price,
      area: (a, b) => b.area - a.area, new: (a, b) => new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt),
    };
    if (q.sort && sorts[q.sort]) rows = rows.slice().sort(sorts[q.sort]);
    return rows;
  }
  function search(p, q) {
    const rows = filterListings(q);
    const view = q.view === 'map' ? 'map' : 'list';
    const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
    const page = Math.min(pages, Math.max(1, Number(q.page) || 1));
    const shown = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);
    const link = (patch) => '#/qidiruv?' + U.toQuery(Object.assign({}, q, patch));
    const title = [q.deal ? U.DEALS[q.deal] : '', q.type ? U.TYPES[q.type] : "E'lonlar", q.district ? U.district(q.district).name : 'Buxoro viloyati'].filter(Boolean).join(' · ');
    const radio = (name, val, label) => `<label><input type="radio" name="${name}" value="${val}" ${String(q[name] || '') === val ? 'checked' : ''}><span>${label}</span></label>`;
    render(`<div class="container page">
      <div class="crumbs"><a href="#/">Bosh sahifa</a>›<span>Qidiruv</span></div>
      <h1>${U.esc(title)}</h1>
      <div class="search-layout">
        <aside class="filters" id="filters"><form class="card" id="filter-form">
          <div class="field"><span>Bitim</span><div class="seg">${radio('deal', '', 'Barchasi')}${radio('deal', 'sale', 'Sotuv')}${radio('deal', 'rent', 'Ijara')}</div></div>
          <label class="field"><span>Turi</span><select class="select" name="type">${U.options(U.TYPES, q.type, 'Barcha turlar')}</select></label>
          <label class="field"><span>Shahar / tuman</span><select class="select" name="district">${U.districtOptions(q.district, 'Barchasi')}</select></label>
          <div class="field"><span>Xonalar</span><div class="seg">${radio('rooms', '', 'Har')}${radio('rooms', '1', '1')}${radio('rooms', '2', '2')}${radio('rooms', '3', '3')}${radio('rooms', '4', '4+')}</div></div>
          <div class="field"><span>Narx, $</span><div class="grid-2"><input class="input" type="number" min="0" name="pmin" placeholder="dan" value="${U.esc(q.pmin || '')}"><input class="input" type="number" min="0" name="pmax" placeholder="gacha" value="${U.esc(q.pmax || '')}"></div></div>
          <label class="field"><span>Maydon, m² dan</span><input class="input" type="number" min="0" name="amin" value="${U.esc(q.amin || '')}"></label>
          <label class="field"><span>Kalit so'z</span><input class="input" name="q" placeholder="ko'cha, mo'ljal..." value="${U.esc(q.q || '')}"></label>
          <input type="hidden" name="sort" value="${U.esc(q.sort || '')}"><input type="hidden" name="view" value="${view === 'map' ? 'map' : ''}">
          <button class="btn btn-primary btn-block" type="submit">Ko'rsatish</button>
          <a class="btn btn-ghost btn-block mt" href="#/qidiruv${view === 'map' ? '?view=map' : ''}">Tozalash</a>
        </form></aside>
        <section>
          <div class="results-bar">
            <div class="row"><button class="btn btn-ghost btn-sm filters-toggle" id="ft">${U.icon('filter')} Filtrlar</button><b>${rows.length}</b> <span class="muted">ta e'lon</span></div>
            <div class="row">
              <select class="select" id="sort"><option value="">Avval TOP</option>${U.options({ new: 'Yangilari', cheap: 'Arzonlari', expensive: 'Qimmatlari', area: 'Kattaroq' }, q.sort)}</select>
              <div class="seg" style="width:180px">
                <label><input type="radio" name="v" ${view === 'list' ? 'checked' : ''} data-view=""><span>Ro'yxat</span></label>
                <label><input type="radio" name="v" ${view === 'map' ? 'checked' : ''} data-view="map"><span>Xarita</span></label></div>
            </div>
          </div>
          ${view === 'map' ? '<div class="map map-big" id="map"></div>' : cards(shown)}
          ${view === 'list' && pages > 1 ? `<nav class="pager">${Array.from({ length: pages }, (_, i) => `<a class="${i + 1 === page ? 'active' : ''}" href="${link({ page: i + 1 })}">${i + 1}</a>`).join('')}</nav>` : ''}
        </section>
      </div></div>`);
    const f = U.$('#filter-form');
    f.onsubmit = (e) => { e.preventDefault(); U.go('#/qidiruv?' + U.toQuery(U.formData(f))); };
    U.$$('input[type=radio], select', f).forEach((el) => { el.onchange = () => f.requestSubmit(); });
    U.$('#sort').onchange = (e) => U.go(link({ sort: e.target.value, page: '' }));
    U.$$('[data-view]').forEach((el) => { el.onchange = () => U.go(link({ view: el.dataset.view, page: '' })); });
    U.$('#ft').onclick = () => U.$('#filters').classList.toggle('open');
    if (view === 'map') {
      U.map(U.$('#map'), rows.map((l) => ({ lat: l.lat, lng: l.lng, label: U.shortPrice(l),
        popup: `<a href="#/e/${l.id}" style="display:block;width:200px;color:inherit;text-decoration:none"><img src="${U.esc(U.cover(l))}" style="width:100%;height:110px;object-fit:cover;border-radius:8px"><b>${U.esc(U.priceLabel(l))}</b><br>${U.esc(U.listingTitle(l))}</a>` })));
    }
  }

  /* ---------------- E'lon sahifasi ---------------- */
  function listing(p) {
    const l = U.get('listings', p.id);
    const u = me();
    const ownPrivate = l && u && l.portalOwnerId === u.id;
    if (!l || (!U.publicListings().includes(l) && !ownPrivate)) return notFound("E'lon topilmadi yoki hozir faol emas.");
    const seenKey = 'uymauy_seen_' + l.id;
    if (l.status === 'published' && !sessionStorage.getItem(seenKey)) { sessionStorage.setItem(seenKey, '1'); l.views = (l.views || 0) + 1; U.save(); }
    const a = U.agencyOf(l.agencyId);
    const agent = l.agentId ? U.get('users', l.agentId) : null;
    const owner = l.portalOwnerId ? U.get('portalUsers', l.portalOwnerId) : null;
    const contactPhone = isPrivate(l) ? (owner && owner.phone) : (agent && agent.phone) || a.phone;
    const similar = U.publicListings().filter((x) => x.id !== l.id && x.deal === l.deal && x.type === l.type)
      .sort((x, y) => (y.district === l.district) - (x.district === l.district) || Math.abs(x.price - l.price) - Math.abs(y.price - l.price)).slice(0, 4);
    const fav = favIds().includes(l.id);
    const spec = (k, v) => `<div class="spec"><span>${k}</span><b>${v}</b></div>`;
    const rate = U.db().settings.usdRate;
    render(`<div class="container page">
      <div class="crumbs"><a href="#/">Bosh sahifa</a>›<a href="#/qidiruv?deal=${l.deal}">${U.DEALS[l.deal]}</a>›<a href="#/qidiruv?deal=${l.deal}&district=${l.district}">${U.esc(U.district(l.district).name)}</a>›<span>#${l.id}</span></div>
      ${l.status !== 'published' ? `<div class="alert alert-warn">Bu e'lon hozir portalda ko'rinmaydi: ${U.LISTING_STATUS[l.status][0].toLowerCase()}. Faqat siz ko'ryapsiz.</div>` : ''}
      <div class="listing-layout">
        <div>
          <div class="gallery">
            <div class="main"><img id="g-main" src="${U.esc(l.photos[0] || U.cover(l))}" alt="${U.esc(U.listingTitle(l))}">
              ${l.photos.length > 1 ? `<button class="nav-btn prev" data-g="-1" aria-label="Oldingi">${U.icon('back')}</button><button class="nav-btn next" data-g="1" aria-label="Keyingi">${U.icon('back')}</button>` : ''}
              <span class="counter" id="g-count">1 / ${l.photos.length || 1}</span></div>
            ${l.photos.length > 1 ? `<div class="thumbs">${l.photos.map((ph, i) => `<img src="${U.esc(ph)}" data-i="${i}" class="${i ? '' : 'active'}" alt="">`).join('')}</div>` : ''}
          </div>
          <div class="l-head">
            <div><h1>${U.esc(U.listingTitle(l))}</h1>
              <div class="row muted small">${U.icon('pin')}${U.esc(U.district(l.district).name)}, ${U.esc(l.address)}${l.landmark ? ' · ' + U.esc(l.landmark) : ''}</div>
              <div class="row muted small" style="margin-top:4px">${U.icon('eye')} ${l.views || 0} marta ko'rildi · ${U.icon('clock')} ${U.ago(l.publishedAt || l.createdAt)}
                ${U.isTop(l) ? '<span class="badge badge-top">TOP</span>' : ''}</div></div>
            <div class="l-price">${U.priceLabel(l)}<small>≈ ${U.som(l.price * rate)}${l.deal === 'sale' && l.area && l.type !== 'land' ? ' · $' + Math.round(l.price / l.area) + '/m²' : ''}</small></div>
          </div>
          <div class="row">
            <button class="btn btn-ghost ${fav ? 'on' : ''}" data-fav="${l.id}" id="fav-btn">${U.icon('heart')} ${fav ? 'Sevimlilarda' : 'Sevimlilarga'}</button>
            <button class="btn btn-ghost" id="share">${U.icon('send')} Ulashish</button>
          </div>
          <div class="specs">
            ${spec('Bitim', U.DEALS[l.deal])}${spec('Turi', U.TYPES[l.type])}
            ${l.rooms ? spec('Xonalar', l.rooms) : ''}
            ${spec('Maydon', l.type === 'land' ? Math.round(l.area / 100) + ' sotix' : l.area + ' m²')}
            ${l.type === 'apartment' ? spec('Qavat', l.floor + ' / ' + l.floors) : l.floors && l.type !== 'land' ? spec('Qavatlar', l.floors) : ''}
            ${l.repair && l.type !== 'land' ? spec("Ta'mir", U.esc(l.repair)) : ''}
          </div>
          <h2>Tavsif</h2><p class="desc">${U.esc(l.description)}</p>
          <h2 class="mt">Joylashuv</h2><div class="map" id="lmap"></div>
          ${l.deal === 'sale' ? `<h2 class="mt" style="margin-top:28px">Ipoteka kalkulyatori</h2>
          <form class="card" id="calc"><div class="grid-3">
            <label class="field"><span>Boshlang'ich to'lov, %</span><input class="input" type="number" name="down" value="30" min="0" max="90"></label>
            <label class="field"><span>Muddat, yil</span><input class="input" type="number" name="years" value="15" min="1" max="30"></label>
            <label class="field"><span>Yillik foiz, %</span><input class="input" type="number" name="rate" value="18" min="0" max="60" step="0.1"></label>
          </div><div class="calc-out" id="calc-out"></div></form>` : ''}
        </div>
        <aside class="side-card">
          <div class="card">
            ${isPrivate(l) ? `<div class="agency-mini"><div class="avatar">${U.icon('user')}</div><div><b>${U.esc(owner ? owner.name : 'Uy egasi')}</b><div class="muted small">Xususiy sotuvchi</div></div></div>`
    : `<a class="agency-mini" href="#/agentlik/${U.esc(a.slug)}" style="color:inherit;text-decoration:none"><div class="avatar" style="background:${U.esc(a.color || '')}">${U.esc(a.name[0])}</div><div><b>${U.esc(a.name)}</b><div class="muted small">${agent ? 'Agent: ' + U.esc(agent.name) : 'Agentlik'}</div></div></a>`}
            <div id="phone-box"><button class="btn btn-primary btn-block btn-lg" id="show-phone">${U.icon('phone')} Telefonni ko'rsatish</button></div>
            <hr style="border:0;border-top:1px solid var(--line-soft);margin:18px 0">
            <h3>Xabar yuborish</h3>
            <form id="lead-form">
              <label class="field"><span>Ismingiz</span><input class="input" name="name" value="${U.esc(u ? u.name : '')}" required maxlength="60"></label>
              <label class="field"><span>Telefon</span><div class="phone-input"><span class="prefix">+998</span><input class="input" name="phone" data-phone inputmode="tel" value="${U.esc(u ? u.phone : '')}" placeholder="(90) 123-45-67"></div></label>
              <label class="field"><span>Xabar</span><textarea class="input" name="message" maxlength="500" placeholder="Ko'rishga qachon borsa bo'ladi?"></textarea></label>
              <button class="btn btn-soft btn-block" type="submit">${U.icon('send')} Yuborish</button>
            </form>
          </div>
        </aside>
      </div>
      ${similar.length ? `<section class="section"><div class="section-head"><h2>O'xshash e'lonlar</h2></div>${cards(similar)}</section>` : ''}
    </div>`);
    // galereya
    let idx = 0;
    const show = (i) => {
      idx = (i + l.photos.length) % l.photos.length;
      U.$('#g-main').src = l.photos[idx];
      U.$('#g-count').textContent = `${idx + 1} / ${l.photos.length}`;
      U.$$('.thumbs img').forEach((t) => t.classList.toggle('active', Number(t.dataset.i) === idx));
    };
    U.$$('[data-g]').forEach((b) => { b.onclick = () => show(idx + Number(b.dataset.g)); });
    U.$$('.thumbs img').forEach((t) => { t.onclick = () => show(Number(t.dataset.i)); });
    U.$('#fav-btn').addEventListener('click', () => setTimeout(() => {
      const on = favIds().includes(l.id);
      U.$('#fav-btn').innerHTML = `${U.icon('heart')} ${on ? 'Sevimlilarda' : 'Sevimlilarga'}`;
    }));
    U.$('#share').onclick = () => {
      const url = location.href;
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => U.toast('Havola nusxalandi'), () => U.toast(url, 'info'));
    };
    U.$('#show-phone').onclick = () => {
      U.$('#phone-box').innerHTML = `<a class="btn btn-ghost btn-block btn-lg phone-reveal" href="tel:+998${U.esc(U.phoneDigits(contactPhone))}">${U.icon('phone')} ${U.esc(U.phone(contactPhone))}</a>
        <p class="muted small" style="margin-top:8px">Qo'ng'iroq qilganda "UymaUy'da ko'rdim" deng.</p>`;
      l.phoneViews = (l.phoneViews || 0) + 1; U.save();
    };
    U.map(U.$('#lmap'), [{ lat: l.lat, lng: l.lng, label: U.shortPrice(l) }], { center: [l.lat, l.lng], zoom: 15 });
    const lf = U.$('#lead-form');
    lf.onsubmit = (e) => {
      e.preventDefault();
      const d = U.formData(lf);
      const err = {};
      if (d.name.length < 2) err.name = 'Ismingizni yozing';
      if (!U.phoneValid(d.phone)) err.phone = "Telefon raqam to'liq emas";
      if (!U.showErrors(lf, err)) return;
      U.insert('leads', { agencyId: l.agencyId, listingId: l.id, agentId: l.agentId, portalUserId: u ? u.id : null, name: d.name, phone: U.phoneDigits(d.phone), message: d.message, status: 'new' });
      lf.innerHTML = `<div class="alert alert-ok">So'rovingiz yuborildi. ${isPrivate(l) ? 'Uy egasi' : 'Agent'} tez orada siz bilan bog'lanadi.</div>`;
    };
    const calc = U.$('#calc');
    if (calc) {
      const run = () => {
        const d = U.formData(calc);
        const price = l.price * rate;
        const loan = price * (1 - Math.min(90, Math.max(0, Number(d.down) || 0)) / 100);
        const n = Math.max(1, Number(d.years) || 1) * 12;
        const r = (Number(d.rate) || 0) / 1200;
        const pay = r ? loan * r / (1 - Math.pow(1 + r, -n)) : loan / n;
        U.$('#calc-out').innerHTML = `Oylik to'lov: <b>${U.som(pay)}</b><div class="muted small">Kredit: ${U.som(loan)} · Jami to'lov: ${U.som(pay * n)} · Kurs: 1$ = ${U.som(rate)}</div>`;
      };
      calc.oninput = run; calc.onsubmit = (e) => e.preventDefault(); run();
    }
  }

  /* ---------------- Agentliklar ---------------- */
  function agencies() {
    const rows = U.all('agencies').filter((a) => a.isActive && !a.isPlatform);
    render(`<div class="container page"><div class="crumbs"><a href="#/">Bosh sahifa</a>›<span>Agentliklar</span></div>
      <h1>Agentliklar</h1><p class="muted">Buxoroda UymaUy CRM bilan ishlaydigan ko'chmas mulk agentliklari.</p>
      <div class="grid-cards mt">${rows.map(agencyCard).join('')}</div></div>`);
  }
  function agency(p) {
    const a = U.all('agencies').find((x) => x.slug === p.slug && x.isActive && !x.isPlatform);
    if (!a) return notFound('Agentlik topilmadi.');
    const rows = U.publicListings().filter((l) => l.agencyId === a.id);
    const staff = U.all('users').filter((u) => u.agencyId === a.id && u.active && (u.role === 'agent' || u.role === 'owner'));
    render(`<div class="container page"><div class="crumbs"><a href="#/">Bosh sahifa</a>›<a href="#/agentliklar">Agentliklar</a>›<span>${U.esc(a.name)}</span></div>
      <div class="card agency-hero"><div class="avatar" style="background:${U.esc(a.color || '')}">${U.esc(a.name[0])}</div>
        <div class="grow"><h1 style="margin-bottom:4px">${U.esc(a.name)}</h1><div class="muted">${U.esc(a.about || '')}</div>
          <div class="row small" style="margin-top:8px"><span class="row" style="gap:5px">${U.icon('pin')}${U.esc(a.address)}</span><a class="row" style="gap:5px" href="tel:+998${U.esc(a.phone)}">${U.icon('phone')}${U.esc(U.phone(a.phone))}</a><span class="muted">${staff.length} ta agent</span></div></div></div>
      <section class="section"><div class="section-head"><h2>E'lonlar (${rows.length})</h2></div>${cards(rows)}</section></div>`);
  }

  /* ---------------- Uy narxini baholash ---------------- */
  function valuation(p, q) {
    render(`<div class="container page"><div class="crumbs"><a href="#/">Bosh sahifa</a>›<span>Uy narxi</span></div>
      <h1>Uyingiz qancha turadi?</h1><p class="muted">Baho portaldagi o'xshash faol sotuv e'lonlari asosida hisoblanadi (eng arzon va eng qimmatlari hisobga olinmaydi).</p>
      <div class="listing-layout mt"><form class="card" id="val">
        <div class="grid-2">
          <label class="field"><span>Turi</span><select class="select" name="type">${U.options({ apartment: 'Kvartira', house: 'Hovli / uy', commercial: 'Tijorat' }, q.type || 'apartment')}</select></label>
          <label class="field"><span>Shahar / tuman</span><select class="select" name="district">${U.districtOptions(q.district || 'buxoro-shahri')}</select></label>
          <label class="field"><span>Xonalar</span><input class="input" type="number" name="rooms" min="1" max="10" value="${U.esc(q.rooms || 2)}"></label>
          <label class="field"><span>Maydon, m²</span><input class="input" type="number" name="area" min="10" max="2000" value="${U.esc(q.area || 60)}" required></label>
        </div>
        <button class="btn btn-primary" type="submit">${U.icon('calc')} Hisoblash</button>
        <div id="val-out" class="mt"></div></form>
        <aside class="card"><h3>Qanday hisoblanadi?</h3><ol class="muted small" style="padding-left:18px;margin:0">
          <li>Shu turdagi faol sotuv e'lonlari olinadi, avval shu tumandagilari.</li><li>1 m² narxlari tartiblanib, chetki qiymatlar (IQR) tashlab yuboriladi.</li>
          <li>Qolganlarning medianasi maydoningizga ko'paytiriladi.</li><li>Natija ±8% oraliqda ko'rsatiladi.</li></ol>
          <p class="small mt">Uyingizni sotmoqchimisiz? <a href="#/kabinet/elon/yangi">E'lon bering</a> yoki <a href="#/agentliklar">agentlikka murojaat qiling</a>.</p></aside></div></div>`);
    const f = U.$('#val');
    const run = () => {
      const d = U.formData(f);
      const area = Number(d.area);
      if (!area) return;
      let comps = U.publicListings().filter((l) => l.deal === 'sale' && l.type === d.type && l.area);
      const local = comps.filter((l) => l.district === d.district);
      if (local.length >= 3) comps = local;
      const per = comps.map((l) => l.price / l.area).sort((x, y) => x - y);
      if (per.length < 2) { U.$('#val-out').innerHTML = '<div class="alert alert-warn">Bu tur uchun yetarli e\'lon yo\'q.</div>'; return; }
      const qn = (arr, k) => arr[Math.min(arr.length - 1, Math.floor(k * (arr.length - 1)))];
      const q1 = qn(per, 0.25), q3 = qn(per, 0.75), iqr = q3 - q1;
      const kept = per.filter((x) => x >= q1 - 1.5 * iqr && x <= q3 + 1.5 * iqr);
      const med = qn(kept, 0.5);
      const est = med * area;
      const rate = U.db().settings.usdRate;
      U.$('#val-out').innerHTML = `<div class="calc-out"><div class="muted small">Taxminiy narx</div><b>${U.money(est * 0.92)} — ${U.money(est * 1.08)}</b>
        <div class="muted small">O'rtacha: ${U.money(est)} (≈ ${U.som(est * rate)}) · 1 m² ≈ $${Math.round(med)} · ${kept.length} ta e'lon asosida${local.length >= 3 ? ', shu tumandan' : ', butun viloyatdan'}</div></div>
        <h3 class="mt">O'xshash e'lonlar</h3>${cards(comps.sort((x, y) => Math.abs(x.area - area) - Math.abs(y.area - area)).slice(0, 3))}`;
    };
    f.onsubmit = (e) => { e.preventDefault(); run(); };
    run();
  }

  /* ---------------- Kirish (SMS kod) ---------------- */
  function login(p, q) {
    if (me()) return U.go(q.next || '#/kabinet');
    const pending = JSON.parse(sessionStorage.getItem('uymauy_otp') || 'null');
    const step2 = pending && pending.exp > Date.now();
    render(`<div class="container page"><div class="card auth-box">
      <h1>${step2 ? 'Kodni kiriting' : 'Kirish'}</h1>
      ${step2 ? `<p class="muted">${U.esc(U.phone(pending.phone))} raqamiga 4 xonali kod yuborildi.</p>
        <form id="otp-form">
          <label class="field"><span>SMS kod</span><input class="input code-input" name="code" inputmode="numeric" maxlength="4" autocomplete="one-time-code" required></label>
          ${U.all('portalUsers').some((x) => x.phone === pending.phone) ? '' : '<label class="field"><span>Ismingiz</span><input class="input" name="name" maxlength="60" placeholder="Ism va familiya" required></label>'}
          <button class="btn btn-primary btn-block btn-lg" type="submit">Tasdiqlash</button>
          <button class="btn btn-ghost btn-block mt" type="button" id="back">Boshqa raqam</button></form>`
    : `<p class="muted">Telefon raqamingizni kiriting, SMS orqali kod yuboramiz. Parol shart emas.</p>
        <form id="phone-form">
          <label class="field"><span>Telefon raqam</span><div class="phone-input"><span class="prefix">+998</span><input class="input" name="phone" data-phone inputmode="tel" placeholder="(90) 123-45-67" required></div></label>
          <button class="btn btn-primary btn-block btn-lg" type="submit">Kod olish</button></form>
        <p class="muted small mt">Demo: istalgan raqam ishlaydi, masalan <b>(90) 111-22-33</b> — bu hisobda sevimlilar va xususiy e'lon bor.</p>`}
    </div></div>`);
    if (step2) {
      const f = U.$('#otp-form');
      U.$('#back').onclick = () => { sessionStorage.removeItem('uymauy_otp'); login(p, q); };
      f.onsubmit = (e) => {
        e.preventDefault();
        const d = U.formData(f);
        if (d.code !== pending.code) { pending.tries = (pending.tries || 0) + 1; sessionStorage.setItem('uymauy_otp', JSON.stringify(pending));
          if (pending.tries >= 5) { sessionStorage.removeItem('uymauy_otp'); U.toast("Urinishlar tugadi, kodni qayta oling", 'error'); return login(p, q); }
          return U.showErrors(f, { code: "Kod noto'g'ri" }); }
        let u = U.all('portalUsers').find((x) => x.phone === pending.phone);
        if (!u) {
          if (!d.name || d.name.length < 2) return U.showErrors(f, { name: 'Ismingizni yozing' });
          u = U.insert('portalUsers', { phone: pending.phone, name: d.name });
        }
        sessionStorage.removeItem('uymauy_otp');
        S.set({ userId: u.id });
        U.toast('Xush kelibsiz, ' + u.name + '!');
        U.go(q.next && q.next.startsWith('#/') && !q.next.startsWith('#/kirish') ? q.next : '#/kabinet');
      };
    } else {
      const f = U.$('#phone-form');
      f.onsubmit = (e) => {
        e.preventDefault();
        const phone = U.phoneDigits(U.formData(f).phone);
        if (phone.length !== 9) return U.showErrors(f, { phone: 'Raqamni to\'liq kiriting' });
        const code = String(Math.floor(1000 + Math.random() * 9000));
        sessionStorage.setItem('uymauy_otp', JSON.stringify({ phone, code, exp: Date.now() + 5 * 60000 }));
        U.toast(`[SMS demo] UymaUy kodi: ${code}`, 'info');
        login(p, q);
      };
    }
  }

  /* ---------------- Kabinet ---------------- */
  function cabinet(tab) {
    const u = me();
    if (!u) return U.go(loginLink());
    const nav = [['', 'heart', 'Sevimlilar'], ['sorovlar', 'inbox', "So'rovlar"], ['elonlar', 'home', "E'lonlarim"], ['profil', 'user', 'Profil']];
    let body = '';
    if (!tab) {
      const ids = favIds();
      const rows = U.all('listings').filter((l) => ids.includes(l.id) && U.publicListings().includes(l));
      body = `<h2>Sevimlilar</h2>${rows.length ? cards(rows) : `<div class="empty card">${U.icon('heart')}Hali sevimli e'lon yo'q. <a href="#/qidiruv">Qidiruvga o'tish</a></div>`}`;
    } else if (tab === 'sorovlar') {
      const mine = U.all('listings').filter((l) => l.portalOwnerId === u.id).map((l) => l.id);
      const sent = U.all('leads').filter((x) => x.portalUserId === u.id);
      const got = U.all('leads').filter((x) => mine.includes(x.listingId));
      const row = (x, incoming) => { const l = U.get('listings', x.listingId);
        return `<div class="my-row"><img src="${U.esc(l ? U.cover(l) : '')}" alt=""><div class="grow"><a href="#/e/${x.listingId}"><b>${U.esc(l ? U.listingTitle(l) : "E'lon")}</b></a>
          <div class="small">${incoming ? `${U.esc(x.name)} · <a href="tel:+998${U.esc(x.phone)}">${U.esc(U.phone(x.phone))}</a>` : ''} ${x.message ? '“' + U.esc(x.message) + '”' : ''}</div>
          <div class="muted small">${U.date(x.createdAt, true)}</div></div>${x.status === 'new' ? '<span class="badge badge-blue">Yangi</span>' : '<span class="badge badge-green">Ko\'rildi</span>'}</div>`; };
      body = `<h2>So'rovlar</h2><div class="card"><h3>Men yuborganlar</h3>${sent.length ? sent.map((x) => row(x, false)).join('') : '<p class="muted">Hali so\'rov yubormagansiz.</p>'}</div>
        <div class="card"><h3>E'lonlarimga kelganlar</h3>${got.length ? got.map((x) => row(x, true)).join('') : '<p class="muted">Hozircha yo\'q.</p>'}</div>`;
    } else if (tab === 'elonlar') {
      const rows = U.all('listings').filter((l) => l.portalOwnerId === u.id && l.status !== 'archived');
      const st = U.db().settings;
      body = `<div class="row-between"><h2 style="margin:0">E'lonlarim</h2><a class="btn btn-primary" href="#/kabinet/elon/yangi">${U.icon('plus')} Yangi e'lon</a></div>
        <p class="muted small">Har bir e'lon moderatsiyadan o'tadi. Faol e'lonni ${st.topDays} kunga TOPga chiqarish: ${U.som(st.topPrice)}.</p>
        <div class="card">${rows.length ? rows.map((l) => `<div class="my-row"><img src="${U.esc(U.cover(l))}" alt=""><div class="grow">
          <a href="#/e/${l.id}"><b>${U.esc(U.listingTitle(l))}</b></a> ${U.badge(U.LISTING_STATUS, l.status)} ${U.isTop(l) ? '<span class="badge badge-top">TOP</span>' : ''}
          <div class="small">${U.priceLabel(l)} · ${U.esc(U.district(l.district).name)} · ${U.icon('eye')} ${l.views || 0}</div>
          ${l.status === 'rejected' && l.rejectNote ? `<div class="small" style="color:var(--red)">Sabab: ${U.esc(l.rejectNote)}</div>` : ''}</div>
          <div class="row">${l.status === 'published' && !U.isTop(l) ? `<button class="btn btn-sm btn-soft" data-top="${l.id}">${U.icon('star')} TOP</button>` : ''}
          <a class="btn btn-sm btn-ghost" href="#/kabinet/elon/${l.id}">${U.icon('edit')}</a><button class="btn btn-sm btn-ghost" data-arch="${l.id}" aria-label="O'chirish">${U.icon('trash')}</button></div></div>`).join('')
    : `<div class="empty">${U.icon('home')}Hali e'lon bermagansiz.</div>`}</div>`;
    } else {
      body = `<h2>Profil</h2><form class="card" id="profile" style="max-width:480px">
        <label class="field"><span>Ism</span><input class="input" name="name" value="${U.esc(u.name)}" required maxlength="60"></label>
        <label class="field"><span>Telefon</span><input class="input" value="${U.esc(U.phone(u.phone))}" disabled></label>
        <div class="row"><button class="btn btn-primary" type="submit">Saqlash</button><button class="btn btn-ghost" type="button" id="logout">${U.icon('logout')} Chiqish</button></div></form>`;
    }
    render(`<div class="container page"><div class="crumbs"><a href="#/">Bosh sahifa</a>›<span>Kabinet</span></div>
      <div class="cabinet"><nav class="card cabinet-nav" style="padding:10px">${nav.map(([k, ic, t]) => `<a href="#/kabinet${k ? '/' + k : ''}" class="${(tab || '') === k ? 'active' : ''}">${U.icon(ic)}${t}</a>`).join('')}</nav>
      <div>${body}</div></div></div>`);
    U.$$('[data-arch]').forEach((b) => { b.onclick = async () => { if (await U.confirm("E'lon o'chirilsinmi? U portaldan olib tashlanadi.", "O'chirish")) { U.update('listings', b.dataset.arch, { status: 'archived' }); cabinet(tab); } }; });
    U.$$('[data-top]').forEach((b) => { b.onclick = () => buyTop(U.get('listings', b.dataset.top), () => cabinet(tab)); });
    const pf = U.$('#profile');
    if (pf) {
      pf.onsubmit = (e) => { e.preventDefault(); const d = U.formData(pf); if (d.name.length < 2) return U.showErrors(pf, { name: 'Ism juda qisqa' }); U.update('portalUsers', u.id, { name: d.name }); U.toast('Saqlandi'); cabinet(tab); };
      U.$('#logout').onclick = () => { S.clear(); U.toast('Hisobdan chiqdingiz'); U.go('#/'); };
    }
  }

  function buyTop(l, done) {
    const st = U.db().settings;
    U.modal({
      title: "E'lonni TOPga chiqarish",
      body: `<p>${U.esc(U.listingTitle(l))} — ${st.topDays} kun davomida qidiruvda birinchi o'rinda va bosh sahifada turadi.</p>
        <div class="calc-out"><div class="muted small">To'lov</div><b>${U.som(st.topPrice)}</b></div>
        <div class="field mt"><span>To'lov usuli</span><div class="seg"><label><input type="radio" name="gw" value="Payme" checked><span>Payme</span></label><label><input type="radio" name="gw" value="Click"><span>Click</span></label></div></div>
        <p class="muted small">Demo: to'lov tizimi taqlid qilinadi, haqiqiy pul yechilmaydi.</p>`,
      actions: [{ label: 'Bekor qilish', cls: 'btn-ghost' }, { label: "To'lash", onClick: (w) => {
        const gw = U.$('input[name=gw]:checked', w).value;
        const P = U.all('agencies').find((a) => a.isPlatform);
        U.moveMoney(P.id, st.topPrice, 'top_payment', `${gw}: e'lon #${l.id} TOP ${st.topDays} kun`);
        const from = U.isTop(l) ? new Date(l.topUntil) : new Date();
        from.setDate(from.getDate() + st.topDays);
        U.update('listings', l.id, { topUntil: from.toISOString() });
        U.toast(`${gw} orqali to'landi. E'lon TOPda!`);
        done();
      } }],
    });
  }

  /* ---------------- Xususiy e'lon formasi ---------------- */
  function listingForm(p) {
    const u = me();
    if (!u) { U.toast("E'lon berish uchun kiring"); return U.go(loginLink()); }
    const st = U.db().settings;
    const existing = p.id ? U.get('listings', p.id) : null;
    if (p.id && (!existing || existing.portalOwnerId !== u.id)) return notFound("E'lon topilmadi.");
    const active = U.all('listings').filter((l) => l.portalOwnerId === u.id && !['archived', 'sold'].includes(l.status));
    if (!existing && !st.privateListings) return render(`<div class="container page"><div class="card auth-box"><h1>E'lon berish vaqtincha yopiq</h1><p class="muted">Agentlik orqali joylashtirishingiz mumkin.</p><a class="btn btn-primary" href="#/agentliklar">Agentliklar</a></div></div>`);
    if (!existing && active.length >= st.privateLimit) return render(`<div class="container page"><div class="card auth-box"><h1>Limit tugadi</h1><p class="muted">Bitta foydalanuvchi bir vaqtda ${st.privateLimit} tagacha e'lon bera oladi. Eskisini o'chiring yoki sotilgan deb belgilang.</p><a class="btn btn-primary" href="#/kabinet/elonlar">E'lonlarim</a></div></div>`);
    const l = existing || { deal: 'sale', type: 'apartment', rooms: 2, area: '', floor: '', floors: '', price: '', district: 'buxoro-shahri', address: '', landmark: '', repair: "O'rtacha", description: '', photos: [] };
    const photos = l.photos.slice();
    const point = { lat: l.lat || U.district(l.district).lat, lng: l.lng || U.district(l.district).lng };
    render(`<div class="container page" style="max-width:860px"><div class="crumbs"><a href="#/kabinet/elonlar">E'lonlarim</a>›<span>${existing ? 'Tahrirlash' : "Yangi e'lon"}</span></div>
      <h1>${existing ? "E'lonni tahrirlash" : "E'lon berish"}</h1>
      <p class="muted">E'lon moderator tekshiruvidan so'ng portalda chiqadi. Aniq manzilingiz faqat siz belgilagan darajada ko'rinadi.</p>
      <form class="card" id="lf" novalidate>
        <div class="grid-3">
          <label class="field"><span>Bitim</span><select class="select" name="deal">${U.options(U.DEALS, l.deal)}</select></label>
          <label class="field"><span>Turi</span><select class="select" name="type">${U.options(U.TYPES, l.type)}</select></label>
          <label class="field"><span>Narx, $</span><input class="input" type="number" min="1" name="price" value="${U.esc(l.price)}"></label>
          <label class="field"><span>Xonalar</span><input class="input" type="number" min="0" max="20" name="rooms" value="${U.esc(l.rooms)}"></label>
          <label class="field"><span>Maydon, m²</span><input class="input" type="number" min="1" name="area" value="${U.esc(l.area)}"></label>
          <label class="field"><span>Ta'mir</span><select class="select" name="repair">${U.options({ Evroremont: 'Evroremont', "O'rtacha": "O'rtacha", "Ta'mirsiz": "Ta'mirsiz", Dizaynerlik: 'Dizaynerlik' }, l.repair)}</select></label>
          <label class="field"><span>Qavat</span><input class="input" type="number" min="0" name="floor" value="${U.esc(l.floor)}"></label>
          <label class="field"><span>Qavatlar soni</span><input class="input" type="number" min="0" name="floors" value="${U.esc(l.floors)}"></label>
          <label class="field"><span>Shahar / tuman</span><select class="select" name="district">${U.districtOptions(l.district)}</select></label>
        </div>
        <div class="grid-2">
          <label class="field"><span>Ko'cha, uy</span><input class="input" name="address" maxlength="120" value="${U.esc(l.address)}"></label>
          <label class="field"><span>Mo'ljal</span><input class="input" name="landmark" maxlength="120" value="${U.esc(l.landmark)}"></label>
        </div>
        <label class="field"><span>Tavsif</span><textarea class="input" name="description" maxlength="3000" rows="5">${U.esc(l.description)}</textarea></label>
        <div class="field"><span>Rasmlar</span><div id="up"></div></div>
        <div class="field"><span>Xaritadagi joyi (bosib belgilang)</span><div class="map" id="pick" style="height:280px"></div></div>
        <div class="row"><button class="btn btn-primary btn-lg" type="submit">${existing ? 'Saqlash va yuborish' : 'Moderatsiyaga yuborish'}</button><a class="btn btn-ghost btn-lg" href="#/kabinet/elonlar">Bekor qilish</a></div>
      </form></div>`);
    U.uploader(U.$('#up'), photos, 10);
    const picker = U.pickPoint(U.$('#pick'), point, (pt) => Object.assign(point, pt));
    const f = U.$('#lf');
    f.district.onchange = () => { const d = U.district(f.district.value); point.lat = d.lat; point.lng = d.lng; if (picker) picker.move(point); };
    f.onsubmit = (e) => {
      e.preventDefault();
      const d = U.formData(f);
      const err = {};
      if (!(Number(d.price) > 0)) err.price = 'Narxni kiriting';
      if (!(Number(d.area) > 0)) err.area = 'Maydonni kiriting';
      if (d.address.length < 3) err.address = 'Manzilni kiriting';
      if (d.description.length < 20) err.description = "Kamida 20 belgi yozing";
      if (d.type === 'apartment' && Number(d.floor) > Number(d.floors)) err.floor = "Qavat qavatlar sonidan katta bo'lmasin";
      if (!U.showErrors(f, err)) return;
      if (!photos.length) return U.toast('Kamida bitta rasm yuklang', 'error');
      const P = U.all('agencies').find((a) => a.isPlatform);
      const row = { deal: d.deal, type: d.type, price: Number(d.price), rooms: Number(d.rooms) || 0, area: Number(d.area), floor: Number(d.floor) || 0, floors: Number(d.floors) || 0,
        repair: d.repair, district: d.district, address: d.address, landmark: d.landmark, description: d.description, photos, lat: point.lat, lng: point.lng, status: 'pending', rejectNote: '' };
      if (existing) U.update('listings', existing.id, row);
      else U.insert('listings', Object.assign(row, { agencyId: P.id, agentId: null, portalOwnerId: u.id, ownerName: u.name, ownerPhone: u.phone, currency: 'USD', views: 0 }));
      U.toast("E'lon moderatsiyaga yuborildi");
      U.go('#/kabinet/elonlar');
    };
  }

  function notFound(msg) {
    render(`<div class="container page"><div class="card empty">${U.icon('search')}<h2>Sahifa topilmadi</h2><p>${U.esc(msg || "Bunday sahifa yo'q.")}</p><a class="btn btn-primary" href="#/">Bosh sahifaga</a></div></div>`);
  }

  U.router([
    ['/', home],
    ['/qidiruv', search],
    ['/e/:id', listing],
    ['/agentliklar', agencies],
    ['/agentlik/:slug', agency],
    ['/uy-narxi', valuation],
    ['/kirish', login],
    ['/kabinet', () => cabinet('')],
    ['/kabinet/sorovlar', () => cabinet('sorovlar')],
    ['/kabinet/elonlar', () => cabinet('elonlar')],
    ['/kabinet/profil', () => cabinet('profil')],
    ['/kabinet/elon/yangi', () => listingForm({})],
    ['/kabinet/elon/:id', listingForm],
  ], () => notFound());
})();
