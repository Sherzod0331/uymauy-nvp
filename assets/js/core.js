/* UymaUy MVP — umumiy yadro: ma'lumotlar bazasi (localStorage), demo ma'lumotlar,
   ruxsatlar, router, formatlash va UI yordamchilari. Uchala sayt (portal, CRM,
   superadmin) shu faylni ishlatadi. Server yo'q: hamma narsa brauzerda saqlanadi. */
(function () {
  'use strict';
  const U = (window.U = {});
  const DB_KEY = 'uymauy_mvp_db_v1';

  /* ---------------- Ma'lumotnomalar ---------------- */
  U.DISTRICTS = [
    { slug: 'buxoro-shahri', name: 'Buxoro shahri', lat: 39.7747, lng: 64.4286, w: 10, s: 0.022 },
    { slug: 'kogon-shahri', name: 'Kogon shahri', lat: 39.7228, lng: 64.5517, w: 2, s: 0.010 },
    { slug: 'buxoro-tumani', name: 'Buxoro tumani', lat: 39.858, lng: 64.45, w: 2, s: 0.012 },
    { slug: 'gijduvon', name: "G'ijduvon", lat: 40.1, lng: 64.6833, w: 1, s: 0.009 },
    { slug: 'vobkent', name: 'Vobkent', lat: 40.03, lng: 64.52, w: 1, s: 0.008 },
    { slug: 'romitan', name: 'Romitan', lat: 39.93, lng: 64.38, w: 1, s: 0.008 },
  ];
  U.CENTER = [39.7747, 64.4286];
  U.TYPES = { apartment: 'Kvartira', house: 'Hovli / uy', commercial: 'Tijorat', land: 'Yer uchastka' };
  U.DEALS = { sale: 'Sotuv', rent: 'Ijara' };
  U.LISTING_STATUS = {
    draft: ['Qoralama', 'gray'], pending: ['Moderatsiyada', 'amber'], published: ['Faol', 'green'],
    rejected: ['Rad etilgan', 'red'], sold: ['Sotilgan', 'violet'], archived: ['Arxiv', 'gray'],
  };
  U.CLIENT_STATUS = {
    new: ['Yangi', 'blue'], in_progress: ['Jarayonda', 'amber'], won: ['Bitim tuzildi', 'green'], lost: ["Yo'qotilgan", 'red'],
  };
  U.DEAL_STAGES = [
    ['new', 'Yangi'], ['showing', "Ko'rsatuv"], ['negotiation', 'Kelishuv'], ['won', 'Yutildi'], ['lost', "Yo'qotildi"],
  ];
  U.SOURCES = { portal: 'Portal', phone: "Qo'ng'iroq", telegram: 'Telegram', instagram: 'Instagram', referral: 'Tavsiya', walkin: 'Ofisga kelgan' };
  U.STREETS = ['Mustaqillik', 'Bahouddin Naqshband', 'Muhammad Iqbol', 'Alpomish', 'Ibn Sino', 'Imom Buxoriy',
    'Alisher Navoiy', 'Piridastgir', 'Haqiqat', 'Jubar', 'Sitorai Mohi Xosa', "Do'stlik", "G'ijduvon"];
  U.LANDMARKS = ['Labi hovuz yaqinida', "Ark qal'asi tomonda", 'Markaziy dehqon bozori yaqinida', "Maktab ro'parasida",
    'Korzinka yonida', "Samoniylar bog'i yonida", 'Buxoro davlat universiteti yaqinida', 'Avtobus bekati yonida'];
  U.district = (slug) => U.DISTRICTS.find((d) => d.slug === slug) || { name: slug || '—', lat: U.CENTER[0], lng: U.CENTER[1] };

  /* ---------------- Ruxsatlar (rol = ruxsat kodlari ro'yxati) ---------------- */
  U.PERMISSIONS = {
    'listing.view_agency': "Agentlikning barcha e'lonlarini ko'rish",
    'listing.edit': "E'lon qo'shish va tahrirlash",
    'listing.publish': "E'lonni portalga chiqarish",
    'listing.view_owner': "Uy egasining telefoni va narxini ko'rish",
    'client.view_agency': "Barcha mijozlarni ko'rish",
    'client.edit': "Mijoz qo'shish va tahrirlash",
    'client.view_phone': "Mijoz telefonini ko'rish",
    'lead.view': "Portal so'rovlarini ko'rish",
    'deal.view_agency': "Barcha bitimlarni ko'rish",
    'deal.edit': 'Bitimlarni yuritish',
    'task.view_agency': "Barcha vazifalarni ko'rish",
    'reports.view': "Hisobotlarni ko'rish",
    'staff.manage': 'Xodimlarni boshqarish',
    'billing.manage': "Balans va to'lovlar",
    'settings.manage': 'Agentlik sozlamalari',
  };
  const ALL = Object.keys(U.PERMISSIONS);
  U.ROLES = {
    owner: { name: 'Egasi', perms: ALL },
    director: { name: 'Direktor', perms: ALL.filter((p) => p !== 'billing.manage') },
    operator: { name: 'Operator', perms: ['listing.view_agency', 'client.view_agency', 'client.edit', 'client.view_phone', 'lead.view', 'task.view_agency', 'deal.edit'] },
    agent: { name: 'Agent', perms: ['listing.edit', 'listing.publish', 'client.edit', 'client.view_phone', 'deal.edit'] },
  };
  U.can = (user, code) => !!user && (user.role === 'superadmin' || (U.ROLES[user.role] || { perms: [] }).perms.includes(code));

  /* ---------------- Yordamchi funksiyalar ---------------- */
  U.esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.money = (n, cur) => {
    if (n == null || n === '' || isNaN(n)) return '—';
    const s = Math.round(Number(n)).toLocaleString('ru-RU').replace(/ | /g, ' ');
    return cur === 'UZS' ? s + " so'm" : '$' + s;
  };
  U.som = (n) => U.money(n, 'UZS');
  U.date = (iso, withTime) => {
    if (!iso) return '—';
    const d = new Date(iso);
    const p = (x) => String(x).padStart(2, '0');
    const s = `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
    return withTime ? `${s} ${p(d.getHours())}:${p(d.getMinutes())}` : s;
  };
  U.ago = (iso) => {
    const m = Math.round((Date.now() - new Date(iso)) / 60000);
    if (m < 1) return 'hozirgina';
    if (m < 60) return m + ' daqiqa oldin';
    if (m < 1440) return Math.round(m / 60) + ' soat oldin';
    if (m < 43200) return Math.round(m / 1440) + ' kun oldin';
    return U.date(iso);
  };
  U.now = () => new Date().toISOString();
  U.today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  U.daysAgo = (n, h) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(h == null ? 10 : h, 0, 0, 0); return d.toISOString(); };
  U.parseQuery = (q) => Object.fromEntries(new URLSearchParams(q || ''));
  U.toQuery = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null)).toString();
  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* Telefon: O'zbekiston raqami 9 xonada saqlanadi (901234567), +998 (90) 123-45-67 ko'rinishida chiqadi. */
  U.phoneDigits = (v) => { let d = String(v || '').replace(/\D/g, ''); if (d.startsWith('998') && d.length > 9) d = d.slice(3); return d.slice(0, 9); };
  U.phone = (v) => {
    const d = U.phoneDigits(v);
    if (d.length !== 9) return d ? '+998 ' + d : '—';
    return `+998 (${d.slice(0, 2)}) ${d.slice(2, 5)}-${d.slice(5, 7)}-${d.slice(7)}`;
  };
  U.phoneMasked = (v) => { const d = U.phoneDigits(v); return d.length === 9 ? `+998 (${d.slice(0, 2)}) ***-**-${d.slice(7)}` : '—'; };
  U.phoneValid = (v) => U.phoneDigits(v).length === 9;
  /* Telefon maydoniga maska: <input data-phone> */
  U.bindPhoneMasks = (root) => U.$$('input[data-phone]', root).forEach((el) => {
    if (el.dataset.masked) return;
    el.dataset.masked = '1';
    const fmt = () => {
      const d = U.phoneDigits(el.value);
      let out = '';
      if (d.length) out = '(' + d.slice(0, 2);
      if (d.length >= 2) out += ') ' + d.slice(2, 5);
      if (d.length >= 5) out += '-' + d.slice(5, 7);
      if (d.length >= 7) out += '-' + d.slice(7, 9);
      el.value = out;
    };
    el.addEventListener('input', fmt);
    fmt();
  });

  /* Tasodifiy, lekin har safar bir xil demo ma'lumot */
  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------------- Ma'lumotlar bazasi ---------------- */
  let db = null;
  const listeners = [];
  U.onChange = (fn) => listeners.push(fn);

  function load() {
    try { db = JSON.parse(localStorage.getItem(DB_KEY)); } catch (e) { db = null; }
    if (!db || db.version !== 1) { db = seed(); persist(); }
  }
  function persist() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); return true; }
    catch (e) { U.toast("Brauzer xotirasi to'ldi: kamroq yoki kichikroq rasm yuklang.", 'error'); return false; }
  }
  U.db = () => db;
  U.all = (t) => db[t];
  U.get = (t, id) => db[t].find((r) => r.id === Number(id));
  U.insert = (t, row) => {
    db.seq[t] = (db.seq[t] || 0) + 1;
    const rec = Object.assign({ id: db.seq[t], createdAt: U.now() }, row);
    db[t].push(rec);
    persist();
    return rec;
  };
  U.update = (t, id, patch) => {
    const rec = U.get(t, id);
    if (!rec) return null;
    Object.assign(rec, patch, { updatedAt: U.now() });
    persist();
    return rec;
  };
  U.remove = (t, id) => { db[t] = db[t].filter((r) => r.id !== Number(id)); persist(); };
  U.save = persist;
  U.resetDemo = () => { db = seed(); persist(); };
  U.storageUsed = () => Math.round((localStorage.getItem(DB_KEY) || '').length / 1024);

  /* Boshqa tabda (masalan, superadmin moderatsiyasi) o'zgarsa — shu sahifa ham yangilanadi */
  window.addEventListener('storage', (e) => {
    if (e.key === DB_KEY) {
      const typing = document.activeElement && document.activeElement.closest && document.activeElement.closest('form');
      if (document.querySelector('.modal-wrap') || typing) { load(); return; } // ochiq formani buzmaymiz
      load(); listeners.forEach((fn) => fn());
    }
  });

  U.audit = (actor, action, details, agencyId) => {
    db.seq.audit = (db.seq.audit || 0) + 1;
    db.audit.unshift({ id: db.seq.audit, at: U.now(), actor: actor || 'tizim', action, details: details || '', agencyId: agencyId || null });
    if (db.audit.length > 400) db.audit.length = 400;
    persist();
  };

  /* ---------------- Biznes qoidalari ---------------- */
  U.agencyOf = (id) => U.get('agencies', id);
  U.userName = (id) => { const u = U.get('users', id); return u ? u.name : '—'; };
  U.isTop = (l) => !!(l.topUntil && new Date(l.topUntil) > new Date());

  /* Portal faqat shu e'lonlarni ko'radi: faol, agentligi yoqilgan. TOP e'lonlar birinchi. */
  U.publicListings = () => db.listings.filter((l) => {
    if (l.status !== 'published') return false;
    const a = U.agencyOf(l.agencyId);
    return a && a.isActive;
  }).sort((a, b) => (U.isTop(b) - U.isTop(a)) || (new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt)));
  U.listingTitle = (l) => {
    if (l.type === 'land') return `${Math.round(l.area / 100)} sotix yer uchastka`;
    const rooms = l.rooms ? l.rooms + ' xonali ' : '';
    if (l.type === 'commercial') return 'Tijorat binosi, ' + l.area + ' m²';
    return rooms + (l.type === 'house' ? 'hovli' : 'kvartira');
  };
  U.cover = (l) => (l.photos && l.photos[0]) || 'assets/img/photos/living-01.jpg';
  U.priceLabel = (l) => U.money(l.price) + (l.deal === 'rent' ? ' / oy' : '');

  /* Mijoz talabi va e'lon mosligi: 0–100 ball va sabablar */
  U.matchScore = (client, l) => {
    const n = client.need || {};
    const reasons = [];
    if (n.deal && n.deal !== l.deal) return { score: 0, reasons: ['Bitim turi mos emas'] };
    let s = 0;
    if (!n.type || n.type === l.type) { s += 30; if (n.type) reasons.push(U.TYPES[l.type]); }
    if (!n.district || n.district === l.district) { s += 20; if (n.district) reasons.push(U.district(l.district).name); }
    if (!n.rooms) s += 20;
    else if (Number(n.rooms) === Number(l.rooms)) { s += 20; reasons.push(l.rooms + ' xona'); }
    else if (Math.abs(Number(n.rooms) - Number(l.rooms)) === 1) { s += 10; reasons.push('Xona soni yaqin'); }
    const budget = Number(client.budget) || 0;
    if (!budget) s += 30;
    else if (l.price <= budget) { s += 30; reasons.push("Byudjetga sig'adi"); }
    else if (l.price <= budget * 1.1) { s += 15; reasons.push('Byudjetdan 10% gacha qimmat'); }
    return { score: s, reasons };
  };

  /* Pul faqat shu yerda harakatlanadi: balans — kesh, tranzaksiyalar — haqiqat manbai */
  U.moveMoney = (agencyId, amount, kind, note) => {
    const a = U.agencyOf(agencyId);
    if (!a) return false;
    amount = Math.round(Number(amount));
    if (!amount) return false;
    if (amount < 0 && a.balance + amount < 0) return false;
    a.balance += amount;
    db.seq.transactions = (db.seq.transactions || 0) + 1;
    db.transactions.unshift({ id: db.seq.transactions, agencyId, amount, kind, note: note || '', createdAt: U.now() });
    persist();
    return true;
  };

  /* E'lonni portalga chiqarish: tekshiruv → moderatsiya (yoqilgan bo'lsa) → faol */
  U.publishErrors = (l) => {
    const e = [];
    if (!l.price || l.price <= 0) e.push('Narx kiritilmagan');
    if (!l.district) e.push('Tuman tanlanmagan');
    if (!l.area) e.push('Maydon kiritilmagan');
    if (!l.photos || l.photos.length < 1) e.push('Kamida 1 ta rasm kerak');
    if (!l.description || l.description.length < 20) e.push("Tavsif kamida 20 belgi bo'lsin");
    return e;
  };
  U.submitForPublish = (l) => {
    const errors = U.publishErrors(l);
    if (errors.length) return { ok: false, errors };
    if (db.settings.moderation) { l.status = 'pending'; l.rejectNote = ''; }
    else { l.status = 'published'; l.publishedAt = U.now(); }
    persist();
    return { ok: true, status: l.status };
  };

  /* ---------------- Demo ma'lumotlar (Buxoro) ---------------- */
  function seed() {
    const r = rng(20261215);
    const pick = (arr) => arr[Math.floor(r() * arr.length)];
    const between = (a, b) => a + Math.floor(r() * (b - a + 1));
    const wpick = (rows) => { const tot = rows.reduce((s, x) => s + x.w, 0); let x = r() * tot; for (const row of rows) { x -= row.w; if (x <= 0) return row; } return rows[0]; };
    const phoneNo = () => pick(['90', '91', '93', '94', '97', '99', '88', '33']) + String(between(1000000, 9999999));
    const PH = (n) => `assets/img/photos/${n}.jpg`;
    const living = Array.from({ length: 10 }, (_, i) => 'living-' + String(i + 1).padStart(2, '0'));
    const kitchen = ['kitchen-01', 'kitchen-02', 'kitchen-03', 'kitchen-04'];
    const bedroom = ['bedroom-01', 'bedroom-02', 'bedroom-03', 'bedroom-04'];
    const bath = ['bath-01', 'bath-02'];
    const house = ['house-01', 'house-02', 'house-03', 'house-04', 'house-05'];
    const block = ['block-01', 'block-02'];

    const d = {
      version: 1,
      seq: {},
      settings: {
        moderation: true, privateListings: true, privateLimit: 3, topPrice: 30000, topDays: 7, usdRate: 12850,
        tariffs: [
          { code: 'start', name: 'Start', price: 0, listings: 15 },
          { code: 'pro', name: 'Pro', price: 290000, listings: 200 },
          { code: 'biznes', name: 'Biznes', price: 690000, listings: 1000 },
        ],
      },
      agencies: [], users: [], listings: [], clients: [], leads: [], deals: [], tasks: [],
      notes: [], portalUsers: [], favorites: [], transactions: [], audit: [],
    };
    const add = (t, row) => { d.seq[t] = (d.seq[t] || 0) + 1; const rec = Object.assign({ id: d.seq[t], createdAt: U.daysAgo(40) }, row); d[t].push(rec); return rec; };

    const A = [
      add('agencies', { slug: 'demo', name: 'Buxoro Uy-Joy', phone: '905551122', address: "Buxoro sh., Mustaqillik ko'chasi 12", about: "Buxoro shahri va viloyatidagi kvartira, hovli va tijorat ko'chmas mulki. 2015-yildan beri.", balance: 0, tariff: 'pro', isActive: true, color: '#155DFC' }),
      add('agencies', { slug: 'rival', name: 'Ark Realty', phone: '917003344', address: "Buxoro sh., Ibn Sino ko'chasi 41", about: "Eski shahar va markazdagi uylar bo'yicha mutaxassislar.", balance: 0, tariff: 'start', isActive: true, color: '#8B5CF6' }),
      add('agencies', { slug: 'kogon', name: 'Kogon Invest', phone: '937778899', address: "Kogon sh., Do'stlik ko'chasi 5", about: 'Kogon va Buxoro tumanidagi hovli va yer uchastkalari.', balance: 0, tariff: 'start', isActive: true, color: '#1E9E5A' }),
    ];
    const P = add('agencies', { slug: 'xususiy', name: 'Xususiy sotuvchilar', phone: '', address: '', about: '', balance: 0, tariff: 'start', isActive: true, isPlatform: true });

    add('users', { username: 'admin', password: 'admin12345', name: 'Platforma administratori', role: 'superadmin', agencyId: null, phone: '900000000', active: true });
    const staff = [
      [A[0], 'demo', 'owner', 'Sardor Rahimov', '901234567'],
      [A[0], 'demo_dir', 'director', 'Malika Qodirova', '901112244'],
      [A[0], 'demo_op', 'operator', 'Dilnoza Karimova', '903334455'],
      [A[0], 'demo_ag', 'agent', 'Jasur Toshev', '935556677'],
      [A[0], 'demo_ag2', 'agent', 'Nodira Hamroyeva', '937776655'],
      [A[1], 'rival', 'owner', 'Bekzod Ergashev', '917001122'],
      [A[1], 'rival_ag', 'agent', 'Shahzod Nurov', '917002233'],
      [A[2], 'kogon', 'owner', 'Otabek Sobirov', '937770011'],
    ];
    staff.forEach(([a, username, role, name, phone]) => add('users', { username, password: 'demo12345', name, role, agencyId: a.id, phone, active: true }));
    const agentsOf = (a) => d.users.filter((u) => u.agencyId === a.id && (u.role === 'agent' || u.role === 'owner'));

    A.forEach((a, i) => {
      const amt = [1500000, 400000, 250000][i];
      a.balance = amt;
      add('transactions', { agencyId: a.id, amount: amt, kind: 'topup', note: "Payme orqali to'ldirish", createdAt: U.daysAgo(30 - i) });
    });
    A[0].balance -= 290000;
    add('transactions', { agencyId: A[0].id, amount: -290000, kind: 'tariff', note: "Pro tarif — oylik to'lov", createdAt: U.daysAgo(20) });
    A[0].tariffUntil = U.daysAgo(-10);

    const descs = [
      "Uy to'liq ta'mirlangan, mebel va maishiy texnika bilan. Hujjatlari tayyor, tez rasmiylashtirish mumkin.",
      "Yorug' va keng xonalar, oynalar ikki tomonga qaragan. Yaqinida maktab, bog'cha va do'konlar bor.",
      'Yangi qurilgan uy, avtonom isitish tizimi. Hovlida avtomashina uchun joy mavjud. Qo\'shnilar tinch.',
      'Shahar markaziga yaqin, transport qatnovi qulay. Evroremont, konditsioner va internet o\'rnatilgan.',
      "Ko'rkam hovli, mevali daraxtlar va ayvon. Gaz, suv, svet uzluksiz. Kelishuv asosida narx tushadi.",
    ];
    for (let i = 0; i < 34; i++) {
      const a = i < 18 ? A[0] : i < 27 ? A[1] : A[2];
      const dist = a === A[2] ? pick([U.DISTRICTS[1], U.DISTRICTS[2], U.DISTRICTS[0]]) : wpick(U.DISTRICTS);
      const type = pick(['apartment', 'apartment', 'apartment', 'house', 'house', 'commercial', 'land']);
      const deal = type === 'land' ? 'sale' : r() < 0.72 ? 'sale' : 'rent';
      const rooms = type === 'apartment' ? between(1, 4) : type === 'house' ? between(3, 7) : type === 'commercial' ? between(1, 5) : 0;
      const area = type === 'apartment' ? 30 + rooms * between(14, 20) : type === 'house' ? between(90, 260) : type === 'commercial' ? between(40, 300) : between(4, 12) * 100;
      let price;
      if (deal === 'sale') price = type === 'land' ? between(8, 60) * 1000 : Math.round(area * between(420, 780) / 500) * 500;
      else price = type === 'commercial' ? between(4, 20) * 100 : between(2, 8) * 50 + rooms * 50;
      const photos = type === 'house' ? [pick(house), pick(living), pick(kitchen), pick(bedroom)]
        : type === 'commercial' ? [pick(block), 'office-01', pick(living)]
          : type === 'land' ? [pick(house)]
            : [pick(living), pick(kitchen), pick(bedroom), pick(bath)];
      const floors = type === 'apartment' ? between(4, 12) : type === 'house' ? between(1, 2) : type === 'land' ? 0 : between(1, 3);
      const ag = pick(agentsOf(a));
      const created = between(1, 35);
      const status = i === 3 || i === 20 ? 'pending' : i === 5 ? 'draft' : i === 9 ? 'sold' : i === 14 ? 'rejected' : 'published';
      add('listings', {
        agencyId: a.id, agentId: ag.id, deal, type, rooms, area, floors,
        floor: type === 'apartment' ? between(1, floors) : 0,
        price, currency: 'USD', district: dist.slug,
        address: pick(U.STREETS) + " ko'chasi" + (type === 'land' ? '' : ' ' + between(1, 99)), landmark: pick(U.LANDMARKS),
        lat: +(dist.lat + (r() - 0.5) * 2 * dist.s).toFixed(6), lng: +(dist.lng + (r() - 0.5) * 2.5 * dist.s).toFixed(6),
        description: pick(descs) + ' ' + pick(descs),
        photos: Array.from(new Set(photos)).map(PH),
        status, rejectNote: status === 'rejected' ? 'Rasmlar sifatsiz, iltimos yangi rasm yuklang.' : '',
        ownerName: pick(['Akmal aka', 'Gulnora opa', 'Rustam', 'Zarina', 'Behruz', 'Sanobar opa']),
        ownerPhone: phoneNo(), ownerPrice: Math.round(price * 0.95),
        views: between(12, 640), createdAt: U.daysAgo(created, between(8, 19)),
        publishedAt: status === 'published' || status === 'sold' ? U.daysAgo(Math.max(0, created - 1)) : null,
        topUntil: i === 0 || i === 7 || i === 19 ? U.daysAgo(-5) : null,
        repair: pick(['Evroremont', "O'rtacha", "Ta'mirsiz", 'Dizaynerlik']),
      });
    }
    // xususiy sotuvchi e'loni (portal foydalanuvchisi) — superadmin moderatsiyasini kutmoqda
    const pu = add('portalUsers', { phone: '901112233', name: 'Aziz Murodov', createdAt: U.daysAgo(12) });
    add('portalUsers', { phone: '933334455', name: 'Feruza Sharipova', createdAt: U.daysAgo(4) });
    add('listings', {
      agencyId: P.id, agentId: null, portalOwnerId: pu.id, deal: 'sale', type: 'apartment', rooms: 2, area: 58, floors: 5, floor: 3, price: 39000,
      currency: 'USD', district: 'buxoro-shahri', address: "Alpomish ko'chasi 17", landmark: 'Korzinka yonida', lat: 39.7712, lng: 64.4391,
      description: "Egasidan. 2 xonali kvartira, o'rtacha ta'mir, balkon yopilgan. Hujjatlar tayyor.", photos: [PH('living-04'), PH('kitchen-02'), PH('bedroom-03')],
      status: 'pending', ownerName: 'Aziz Murodov', ownerPhone: '901112233', views: 0, repair: "O'rtacha", createdAt: U.daysAgo(1),
    });
    add('favorites', { portalUserId: pu.id, listingId: 1 });
    add('favorites', { portalUserId: pu.id, listingId: 8 });

    const first = ['Anvar', 'Kamola', 'Shoxrux', 'Madina', "Ulug'bek", 'Sevara', 'Farrux', 'Lola', 'Temur', 'Dildora', 'Javohir', 'Mohira', 'Islom', 'Nilufar', 'Bobur', 'Gulchehra', 'Sherzod', 'Zilola'];
    const last = ['Xolov', 'Ahmedova', 'Rajabov', 'Sharipova', 'Haydarov', 'Nazarova', "Jo'rayev", 'Ismoilova', 'Sodiqov', 'Yusupova'];
    A.forEach((a, ai) => {
      const ags = d.users.filter((u) => u.agencyId === a.id && u.role !== 'operator');
      for (let i = 0; i < [16, 7, 4][ai]; i++) {
        const deal = r() < 0.7 ? 'sale' : 'rent';
        const type = pick(['apartment', 'apartment', 'house', 'commercial']);
        add('clients', {
          agencyId: a.id, agentId: pick(ags).id, name: pick(first) + ' ' + pick(last), phone: phoneNo(),
          source: pick(Object.keys(U.SOURCES)), status: pick(['new', 'new', 'in_progress', 'in_progress', 'won', 'lost']),
          need: { deal, type, rooms: type === 'commercial' ? '' : between(1, 4), district: r() < 0.6 ? 'buxoro-shahri' : pick(U.DISTRICTS).slug },
          budget: deal === 'sale' ? between(25, 120) * 1000 : between(3, 10) * 50, note: '', createdAt: U.daysAgo(between(0, 30), between(9, 18)),
        });
      }
    });
    const cl = (aid) => d.clients.filter((c) => c.agencyId === aid);
    const ls = (aid) => d.listings.filter((l) => l.agencyId === aid && l.status === 'published');
    A.forEach((a, ai) => {
      const stages = ['new', 'showing', 'showing', 'negotiation', 'negotiation', 'won', 'new', 'lost', 'showing'];
      stages.slice(0, [9, 4, 2][ai]).forEach((stage, i) => {
        const c = cl(a.id)[i % cl(a.id).length];
        const l = ls(a.id)[i % ls(a.id).length];
        add('deals', {
          agencyId: a.id, clientId: c.id, listingId: l.id, agentId: c.agentId, stage, amount: l.price,
          commission: Math.round(l.deal === 'sale' ? l.price * 0.02 : l.price * 0.5), createdAt: U.daysAgo(between(1, 25)),
          closedAt: stage === 'won' || stage === 'lost' ? U.daysAgo(1) : null,
        });
      });
    });
    const taskTitles = ["Mijozga qo'ng'iroq qilish", "Uyni ko'rsatish", 'Shartnoma tayyorlash', 'Uy egasi bilan narxni kelishish', 'Yangi rasmlar olish', 'Notariusga yozilish', 'Depozitni qabul qilish'];
    A.forEach((a, ai) => {
      const people = d.users.filter((u) => u.agencyId === a.id);
      for (let i = 0; i < [10, 4, 2][ai]; i++) {
        const c = cl(a.id)[between(0, cl(a.id).length - 1)];
        add('tasks', { agencyId: a.id, title: pick(taskTitles), clientId: c.id, assigneeId: pick(people).id, due: U.daysAgo(between(-5, 2)).slice(0, 10), done: r() < 0.3, createdAt: U.daysAgo(between(1, 8)) });
      }
    });
    [[0, "Assalomu alaykum, uy hali sotuvdami? Ko'rishga borsak bo'ladimi?"], [7, "Narxi kelishiladimi? Ipoteka bilan olsa bo'ladimi?"], [2, "Shu hafta ko'rish mumkinmi?"], [11, '']].forEach(([li, msg], i) => {
      const l = d.listings[li];
      add('leads', { agencyId: l.agencyId, listingId: l.id, name: pick(first), phone: phoneNo(), message: msg, status: i === 3 ? 'processed' : 'new', agentId: l.agentId, createdAt: U.daysAgo(i, 9 + i * 2) });
    });
    add('notes', { clientId: 1, agencyId: A[0].id, authorId: 5, text: "Mijoz 3-qavatdan yuqori bo'lmasin dedi.", createdAt: U.daysAgo(2) });
    add('audit', { at: U.daysAgo(0, 9), actor: 'tizim', action: "Demo ma'lumotlar yaratildi", details: 'Buxoro', agencyId: null });
    return d;
  }

  /* ---------------- Sessiya (har sayt alohida) ---------------- */
  U.session = (app) => ({
    get: () => { try { return JSON.parse(localStorage.getItem('uymauy_session_' + app)); } catch (e) { return null; } },
    set: (v) => localStorage.setItem('uymauy_session_' + app, JSON.stringify(v)),
    clear: () => localStorage.removeItem('uymauy_session_' + app),
  });
  /* 5 ta noto'g'ri urinishdan keyin 5 daqiqaga bloklash */
  U.loginGuard = {
    key: 'uymauy_login_fail',
    read() { try { return JSON.parse(localStorage.getItem(this.key)) || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } },
    blocked() { const s = this.read(); return s.until > Date.now() ? Math.ceil((s.until - Date.now()) / 60000) : 0; },
    fail() { const s = this.read(); s.n += 1; if (s.n >= 5) { s.until = Date.now() + 5 * 60000; s.n = 0; } localStorage.setItem(this.key, JSON.stringify(s)); return 5 - s.n; },
    ok() { localStorage.removeItem(this.key); },
  };
  U.checkLogin = (username, password) => {
    const u = db.users.find((x) => x.username === String(username).trim().toLowerCase());
    if (!u || u.password !== password) return null;
    return u;
  };

  /* ---------------- Router (hash: #/qidiruv?deal=sale) ---------------- */
  U.router = (routes, notFound) => {
    function match(pattern, path) {
      const a = pattern.split('/').filter(Boolean), b = path.split('/').filter(Boolean);
      if (a.length !== b.length) return null;
      const params = {};
      for (let i = 0; i < a.length; i++) {
        if (a[i].startsWith(':')) params[a[i].slice(1)] = decodeURIComponent(b[i]);
        else if (a[i] !== b[i]) return null;
      }
      return params;
    }
    function run() {
      const h = location.hash.replace(/^#/, '') || '/';
      const [path, q] = h.split('?');
      for (const [pat, fn] of routes) {
        const p = match(pat, path);
        if (p) { fn(p, U.parseQuery(q)); return; }
      }
      notFound();
    }
    window.addEventListener('hashchange', () => { run(); window.scrollTo(0, 0); });
    U.onChange(run);
    run();
    return run;
  };
  U.go = (hash) => { if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };

  /* ---------------- UI ---------------- */
  U.toast = (msg, type) => {
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
    const el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'ok');
    el.textContent = msg;
    box.appendChild(el);
    const life = type === 'info' ? 12000 : 3500;
    setTimeout(() => el.classList.add('out'), life);
    setTimeout(() => el.remove(), life + 400);
  };
  U.modal = ({ title, body, actions, wide, onOpen }) => {
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true">
      <div class="modal-head"><h3>${U.esc(title)}</h3><button type="button" class="icon-btn" data-close aria-label="Yopish">${U.icon('x')}</button></div>
      <div class="modal-body">${body}</div>
      <div class="modal-foot"></div></div>`;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); if (wrap._onClose) wrap._onClose(); };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
    U.$('[data-close]', wrap).onclick = close;
    const foot = U.$('.modal-foot', wrap);
    (actions || [{ label: 'Yopish', cls: 'btn-ghost' }]).forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ' + (a.cls || 'btn-primary');
      b.textContent = a.label;
      b.onclick = () => { const res = a.onClick ? a.onClick(wrap) : true; if (res !== false) close(); };
      foot.appendChild(b);
    });
    // Enter bosilganda formadagi asosiy tugma ishlaydi
    U.$$('form', wrap).forEach((f) => f.addEventListener('submit', (e) => { e.preventDefault(); const main = foot.querySelector('.btn-primary'); if (main) main.click(); }));
    document.body.appendChild(wrap);
    U.bindPhoneMasks(wrap);
    const f = U.$('input:not([type=hidden]):not([type=file]),select,textarea', wrap);
    if (f) f.focus();
    if (onOpen) onOpen(wrap);
    return { el: wrap, close };
  };
  U.confirm = (msg, okLabel) => new Promise((res) => {
    let answered = false;
    const m = U.modal({
      title: 'Tasdiqlang', body: `<p>${U.esc(msg)}</p>`, actions: [
        { label: 'Bekor qilish', cls: 'btn-ghost' },
        { label: okLabel || 'Ha', cls: 'btn-danger', onClick: () => { answered = true; res(true); } },
      ],
    });
    m.el._onClose = () => { if (!answered) res(false); };
  });
  U.formData = (form) => {
    const o = {};
    new FormData(form).forEach((v, k) => { if (typeof v === 'string') o[k] = v.trim(); });
    U.$$('input[type=checkbox]', form).forEach((c) => { if (c.name) o[c.name] = c.checked; });
    return o;
  };
  U.showErrors = (form, errors) => {
    U.$$('.field-error', form).forEach((e) => e.remove());
    U.$$('.invalid', form).forEach((e) => e.classList.remove('invalid'));
    Object.entries(errors).forEach(([k, msg]) => {
      const el = form.querySelector(`[name="${k}"]`);
      if (!el) return;
      el.classList.add('invalid');
      const p = document.createElement('div');
      p.className = 'field-error';
      p.textContent = msg;
      (el.closest('.field') || el.parentNode).appendChild(p);
    });
    const firstBad = U.$('.invalid', form);
    if (firstBad) firstBad.focus();
    return Object.keys(errors).length === 0;
  };
  U.badge = (map, key) => { const v = map[key] || [key, 'gray']; return `<span class="badge badge-${v[1]}">${U.esc(v[0])}</span>`; };
  U.options = (obj, selected, empty) => (empty != null ? `<option value="">${U.esc(empty)}</option>` : '') +
    Object.entries(obj).map(([k, v]) => `<option value="${U.esc(k)}" ${String(selected) === String(k) ? 'selected' : ''}>${U.esc(v)}</option>`).join('');
  U.districtOptions = (selected, empty) => U.options(Object.fromEntries(U.DISTRICTS.map((x) => [x.slug, x.name])), selected, empty);

  /* Rasmni kichraytirib (1280px, JPEG) data-URL qilib saqlash; EXIF tushib qoladi */
  U.readImage = (file, max) => new Promise((resolve, reject) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(new Error('Faqat JPG, PNG yoki WEBP rasm'));
    if (file.size > 10 * 1024 * 1024) return reject(new Error('Rasm 10 MB dan oshmasin'));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, (max || 1280) / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Rasmni o'qib bo'lmadi")); };
    img.src = url;
  });

  /* Xarita (Leaflet internetdan yuklanadi; internet bo'lmasa xabar chiqadi) */
  U.map = (el, points, opts) => {
    if (!el) return null;
    if (!window.L) { el.innerHTML = '<div class="map-off">Xaritani ko\'rish uchun internet kerak</div>'; return null; }
    const m = L.map(el, { scrollWheelZoom: false }).setView((opts && opts.center) || U.CENTER, (opts && opts.zoom) || 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(m);
    const markers = points.map((p) => {
      const mk = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: 'pin', html: `<span>${U.esc(p.label || '')}</span>`, iconSize: null }) }).addTo(m);
      if (p.popup) mk.bindPopup(p.popup);
      return mk;
    });
    if (markers.length > 1 && !(opts && opts.center)) m.fitBounds(L.featureGroup(markers).getBounds().pad(0.15));
    setTimeout(() => m.invalidateSize(), 60);
    return m;
  };
  /* Xaritada nuqta tanlash: bosish yoki markerni sudrash */
  U.pickPoint = (el, point, onPick) => {
    const m = U.map(el, [], { center: [point.lat, point.lng], zoom: 14 });
    if (!m) return null;
    const icon = L.divIcon({ className: 'pin', html: '<span></span>', iconSize: null });
    const mk = L.marker([point.lat, point.lng], { draggable: true, icon }).addTo(m);
    const set = (ll) => { mk.setLatLng(ll); onPick({ lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) }); };
    m.on('click', (e) => set(e.latlng));
    mk.on('dragend', () => set(mk.getLatLng()));
    return { map: m, move: (p) => { mk.setLatLng([p.lat, p.lng]); m.setView([p.lat, p.lng], 14); } };
  };

  /* Rasm yuklagich: photos massivini joyida o'zgartiradi; birinchi rasm — muqova */
  U.uploader = (el, photos, max) => {
    max = max || 10;
    function draw() {
      el.innerHTML = `<div class="uploader">${photos.map((p, i) => `<div class="ph"><img src="${U.esc(p)}" alt="" ${i ? `data-cover="${i}" title="Muqova qilish" style="cursor:pointer"` : ''}>
        ${i === 0 ? '<span class="first">Muqova</span>' : ''}<button type="button" data-rm="${i}" aria-label="Rasmni o'chirish">${U.icon('x')}</button></div>`).join('')}
        ${photos.length < max ? `<label class="add">${U.icon('image')}Rasm qo'shish<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden></label>` : ''}</div>
        <div class="muted small" style="margin-top:6px">${photos.length}/${max} ta rasm. Rasm ustiga bossangiz muqova bo'ladi.</div>`;
      U.$$('[data-rm]', el).forEach((b) => { b.onclick = () => { photos.splice(+b.dataset.rm, 1); draw(); }; });
      U.$$('[data-cover]', el).forEach((img) => { img.onclick = () => { const [p] = photos.splice(+img.dataset.cover, 1); photos.unshift(p); draw(); }; });
      const inp = U.$('input[type=file]', el);
      if (inp) inp.onchange = async () => {
        for (const f of Array.from(inp.files).slice(0, max - photos.length)) {
          try { photos.push(await U.readImage(f)); } catch (e) { U.toast(e.message, 'error'); }
        }
        draw();
      };
    }
    draw();
    return photos;
  };

  U.shortPrice = (l) => (l.price >= 1000 ? '$' + String(Math.round(l.price / 100) / 10).replace(/\.0$/, '') + 'k' : '$' + l.price);

  /* Oddiy ustunli grafik (div'lar bilan) */
  U.bars = (rows, fmt) => {
    const max = Math.max(1, ...rows.map((x) => x[1]));
    return `<div class="bars">${rows.map(([label, v]) => `<div class="bar-col" title="${U.esc(label)}: ${U.esc(fmt ? fmt(v) : v)}">
      <div class="bar-val">${U.esc(fmt ? fmt(v) : v)}</div><div class="bar" style="height:${Math.max(3, Math.round((v / max) * 100))}%"></div><div class="bar-label">${U.esc(label)}</div></div>`).join('')}</div>`;
  };

  /* ---------------- Ikonkalar (inline SVG) ---------------- */
  const I = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    bed: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
    area: '<path d="M3 3h18v18H3zM3 9h18M9 21V9"/>',
    floor: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/>',
    home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    building: '<rect x="4" y="2" width="16" height="20" rx="1"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    deal: '<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    chart: '<path d="M3 3v18h18M7 16v-5M12 16V8M17 16v-8"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
    task: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 1v3M12 20v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M1 12h3M20 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    wallet: '<rect x="2" y="5" width="20" height="15" rx="2"/><path d="M16 12h2M2 9h20"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
    map: '<path d="m1 6 7-4 8 4 7-4v16l-7 4-8-4-7 4z"/><path d="M8 2v16M16 6v16"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
    refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>',
    calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h4"/>',
    note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  };
  U.icon = (name, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${I[name] || ''}</svg>`;

  load();
})();
