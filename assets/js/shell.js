/* UymaUy MVP — CRM va superadmin uchun umumiy qobiq: yon menyu, yuqori panel, kirish sahifasi. */
(function () {
  'use strict';

  /* o = { brand, sub, mark, nav: () => [...], user: () => ({name, sub}), right: () => html, onLogout } */
  U.appRender = (o, title, content) => {
    const root = U.$('#root');
    const path = (location.hash.replace(/^#/, '') || '/').split('?')[0];
    const items = o.nav().map((it) => {
      if (it.group) return `<div class="group">${U.esc(it.group)}</div>`;
      const href = it.href.replace(/^#/, '');
      const active = href === '/' ? path === '/' : path === href || path.startsWith(href + '/');
      return `<a href="${it.href}" class="${active ? 'active' : ''}">${U.icon(it.icon)}<span>${U.esc(it.label)}</span>${it.count ? `<span class="count">${it.count}</span>` : ''}</a>`;
    }).join('');
    const u = o.user();
    root.innerHTML = `<div class="shell">
      <aside class="sidebar" id="sb">
        <a class="brand" href="#/"><span class="mark" style="${o.color ? 'background:' + U.esc(o.color) : ''}">${U.esc(o.mark)}</span><span><b>${U.esc(o.brand)}</b><small>${U.esc(o.sub)}</small></span></a>
        <nav class="side-nav">${items}</nav>
        <div class="side-foot"><div class="me"><span class="av">${U.esc((u.name || '?')[0])}</span><span style="min-width:0"><b>${U.esc(u.name)}</b><small>${U.esc(u.sub)}</small></span>
          <button class="icon-btn" id="logout" title="Chiqish" aria-label="Chiqish">${U.icon('logout')}</button></div></div>
      </aside>
      <div class="main">
        <header class="topbar"><button class="icon-btn menu-btn" id="mb" aria-label="Menyu">${U.icon('menu')}</button><h1>${U.esc(title)}</h1><div class="right">${o.right ? o.right() : ''}</div></header>
        <div class="content">${content}</div>
      </div></div>`;
    document.title = title + ' — ' + o.brand;
    U.$('#mb').onclick = () => U.$('#sb').classList.toggle('open');
    U.$('#logout').onclick = o.onLogout;
    U.bindPhoneMasks(root);
    return U.$('.content', root);
  };

  /* Kirish sahifasi: o = { title, lead, bullets, accounts: [[login, parol, izoh]], onSubmit(login, parol, form) } */
  U.loginPage = (o) => {
    const root = U.$('#root');
    root.innerHTML = `<div class="login-page">
      <div class="login-side"><a href="index.html" style="color:#fff;font-family:var(--font-head);font-weight:800;font-size:20px">UymaUy</a>
        <div><h1>${U.esc(o.title)}</h1><p>${U.esc(o.lead)}</p><ul>${o.bullets.map((b) => `<li>${U.esc(b)}</li>`).join('')}</ul></div>
        <div class="small" style="color:#8592B0">© 2026 UymaUy · <a href="index.html" style="color:#9DBBFF">Portalga o'tish</a></div></div>
      <div class="login-form"><form class="card" id="login" novalidate>
        <h2 style="font-family:var(--font)">Kirish</h2>
        <div id="login-msg"></div>
        <label class="field"><span>Login</span><input class="input" name="username" autocomplete="username" required></label>
        <label class="field"><span>Parol</span><input class="input" type="password" name="password" autocomplete="current-password" required></label>
        <button class="btn btn-primary btn-block btn-lg" type="submit">Kirish</button>
        <div class="demo-accounts"><div class="muted" style="margin:14px 0 6px">Demo hisoblar (bosing — to'ldiriladi):</div>
          ${o.accounts.map(([l, p, t]) => `<button type="button" data-l="${U.esc(l)}" data-p="${U.esc(p)}">${U.esc(l)} <span class="muted">· ${U.esc(t)}</span></button>`).join('')}</div>
      </form></div></div>`;
    const f = U.$('#login');
    U.$$('[data-l]', f).forEach((b) => { b.onclick = () => { f.username.value = b.dataset.l; f.password.value = b.dataset.p; f.password.focus(); }; });
    f.onsubmit = (e) => {
      e.preventDefault();
      const msg = U.$('#login-msg');
      const wait = U.loginGuard.blocked();
      if (wait) { msg.innerHTML = `<div class="alert alert-error">Juda ko'p urinish. ${wait} daqiqadan keyin qayta urining.</div>`; return; }
      const err = o.onSubmit(f.username.value, f.password.value);
      if (err) {
        const left = U.loginGuard.fail();
        msg.innerHTML = `<div class="alert alert-error">${U.esc(err)}${left > 0 && left < 5 ? ` (yana ${left} ta urinish)` : ''}</div>`;
      } else U.loginGuard.ok();
    };
    U.$('input', f).focus();
  };
})();
