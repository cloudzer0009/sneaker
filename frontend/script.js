/* SNEAKERS Shop – products, cart, checkout, forms */
(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const peso = (n) => '\u20B1' + n.toLocaleString('en-PH');
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };
  const API_BASE = (window.SNEAKERS_API_URL ||
    (['localhost', '127.0.0.1'].includes(location.hostname)
      ? `${location.protocol}//${location.hostname}:5000/api`
      : `${location.origin}/api`)).replace(/\/+$/, '');
  const apiRequest = async (path, options = {}) => {
    const token = sessionStorage.getItem('sneakers-token-v1');
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
      }
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || `Request failed (${response.status}).`);
    }
    return response.status === 204 ? null : response.json();
  };
  const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const SESSION_KEY = 'sneakers-session-v1';
  const readSession = () => {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch (error) { return null; }
  };

  /* ================= Product data (edit me) =================
     Add a real photo with  image: 'images/your-file.png'  */
  const COLORS = {
    white: ['#f1f1f1', '#1d5bd6'], black: ['#1a1a1a', '#b9f23c'], red: ['#d62828', '#ffffff'],
    blue: ['#1d5bd6', '#ffffff'], maroon: ['#7a2b3d', '#ffffff'], green: ['#1f7a4a', '#ffffff'], orange: ['#e8590c', '#111111'], lime: ['#b9f23c', '#111111'], grey: ['#9aa0a6', '#e8590c'], pink: ['#f06fa8', '#ffffff']
  };
  const BRANDS = ['Nike', 'Adidas', 'Jordan', 'New Balance', 'Puma', 'Converse'];
  const SIZES = [6, 7, 8, 9, 10, 11, 12];
  const DEFAULT_PRODUCTS = [
    { id: 'jordan-air', name: 'Jordan Air', brand: 'Jordan', cat: 'Basketball', price: 1200, rating: 4.6, tag: 'Sale', colors: ['red'] },
    { id: 'jordan-2', name: 'Jordan 2', brand: 'Jordan', cat: 'Basketball', price: 3500, rating: 4.8, tag: 'New', colors: ['pink'] },
    { id: 'nike-air', name: 'Nike Air', brand: 'Nike', cat: 'Running', price: 10500, rating: 4.9, colors: ['orange'], image: 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=900&q=80' },
    { id: 'nike-runner', name: 'Nike Runner Pro', brand: 'Nike', cat: 'Running', price: 4800, rating: 4.5, tag: 'New', colors: ['red'] },
    { id: 'puma-suede', name: 'Puma Suede Classic', brand: 'Puma', cat: 'Lifestyle', price: 3800, rating: 4.5, tag: 'New', colors: ['black'] },
    { id: 'puma-speedcat', name: 'Puma Speedcat', brand: 'Puma', cat: 'Lifestyle', price: 2900, rating: 4.4, tag: 'Sale', colors: ['red', 'maroon'],
      images: { red: 'images/puma-speedcat-red.jpg', maroon: 'images/puma-speedcat-maroon.jpg' } },
    { id: 'adidas-samba', name: 'Adidas Samba', brand: 'Adidas', cat: 'Lifestyle', price: 3200, rating: 4.7, colors: ['white'] },
    { id: 'adidas-gazelle', name: 'Adidas Gazelle', brand: 'Adidas', cat: 'Lifestyle', price: 4500, rating: 4.6, colors: ['green'] },
    { id: 'nb-530', name: 'New Balance 530', brand: 'New Balance', cat: 'Lifestyle', price: 4200, rating: 4.6, tag: 'New', colors: ['grey'] },
    { id: 'nb-runner', name: 'New Balance Runner', brand: 'New Balance', cat: 'Running', price: 6200, rating: 4.5, colors: ['grey'] },
    { id: 'converse-hi', name: 'Converse High', brand: 'Converse', cat: 'Lifestyle', price: 2500, rating: 4.7, colors: ['black'] }
  ];
  let PRODUCTS = [];
  let productLoadError = false;
  const productRenderers = [];
  const adaptProduct = (product) => ({
    ...product,
    colors: product.colors || ['white'],
    images: product.id === 'puma-speedcat'
      ? { red: '/images/puma-speedcat-red.jpg', maroon: '/images/puma-speedcat-maroon.jpg' }
      : undefined
  });
  const PRODUCTS_READY = apiRequest('/products')
    .then((products) => {
      PRODUCTS = products.map(adaptProduct);
      productRenderers.forEach((render) => render());
    })
    .catch((error) => {
      productLoadError = true;
      console.error('Could not load products from the backend:', error);
      productRenderers.forEach((render) => render());
    });
  const find = (id) => PRODUCTS.find((p) => p.id === id);

  /* Placeholder sneaker drawing (used when a product has no photo) */
  const shoe = (c = 'white') => {
    const [a, b] = COLORS[c] || COLORS.white;
    return `<svg viewBox="0 0 400 240" role="img" aria-label="${c} sneaker">
<path d="M28 192c0-16 12-24 32-24h290c26 3 38 14 34 30-3 12-14 16-30 16H62c-22 0-34-8-34-22z" fill="#fff" stroke="#111" stroke-width="4"/>
<path d="M40 172l8-52c2-16 16-24 34-26l46-6c14-26 40-38 68-34l22 6c18 44 54 56 96 66 28 8 44 22 46 46z" fill="${a}" stroke="#111" stroke-width="4" stroke-linejoin="round"/>
<path d="M304 126c36 10 54 22 56 46h-78c10-14 16-28 22-46z" fill="${b}"/>
<path d="M128 88c14-26 40-38 68-34l14 4c-24 6-38 18-44 38z" fill="${b}"/>
<path d="M100 150c70 6 130-4 170-40" fill="none" stroke="${b}" stroke-width="12" stroke-linecap="round"/>
<path d="M200 84l30 20M184 98l30 20M168 112l30 20" stroke="#111" stroke-width="5" stroke-linecap="round"/>
<rect x="34" y="192" width="334" height="9" fill="${b}" opacity=".9"/></svg>`;
  };
  /* Photo for a product. Order of preference:
     1) images:{red:'images/x-red.jpg'}  2) image:'images/x.jpg'  3) images/<id>.jpg (.png, .webp, .jpeg also tried) */
  const EXTS = ['jpg', 'png', 'webp', 'jpeg'];
  const pic = (p, c) => {
    const explicit = (p.images && p.images[c]) || p.image;
    const src = explicit || `images/${p.id}.${EXTS[0]}`;
    return `<img src="${escapeHTML(src)}" alt="${escapeHTML(p.name)} in ${escapeHTML(c)}" data-fb="${escapeHTML(c)}"${explicit ? '' : ` data-base="images/${escapeHTML(p.id)}" data-n="0"`}>`;
  };
  /* Missing photo? Try the next file type, then show the drawn sneaker */
  document.addEventListener('error', (e) => {
    const im = e.target;
    if (im.tagName !== 'IMG' || !im.dataset.fb) return;
    if (im.dataset.base && Number(im.dataset.n) < EXTS.length - 1) {
      im.dataset.n = Number(im.dataset.n) + 1;
      im.src = `${im.dataset.base}.${EXTS[im.dataset.n]}`;
      return;
    }
    console.info('Photo not found, showing drawing instead:', im.getAttribute('src'));
    const d = document.createElement('div'); d.innerHTML = shoe(im.dataset.fb);
    im.replaceWith(d.firstElementChild);
  }, true);

  /* ================= Cart state ================= */
  const KEY = 'sneakers-cart-v2';
  let cart = store.get(KEY, []).filter((i) => i && i.qty > 0);
  const count = () => cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = () => cart.reduce((s, i) => s + i.qty * find(i.id).price, 0);
  const shipping = () => (subtotal() === 0 || subtotal() >= 5000 ? 0 : 150);
  const saveCart = () => { store.set(KEY, cart); updateBadge(); };
  const isAuthenticated = () => Boolean(sessionStorage.getItem('sneakers-token-v1'));
  const loadServerCart = async () => {
    const items = await apiRequest('/cart');
    cart = items.map((item) => ({
      key: item.key,
      id: item.idProduct,
      size: item.size,
      color: item.color,
      qty: item.qty,
      cartId: item.id
    }));
    saveCart();
  };
  const syncGuestCart = async () => {
    const guestCart = cart.slice();
    for (const item of guestCart) {
      await apiRequest('/cart', {
        method: 'POST',
        body: JSON.stringify({ productId: item.id, size: String(item.size), color: item.color, quantity: item.qty })
      });
      cart = cart.filter((current) => current !== item);
      saveCart();
    }
    cart = [];
    saveCart();
    await loadServerCart();
  };
  function updateBadge() {
    $$('.badge').forEach((b) => { b.textContent = count(); b.hidden = !count(); });
  }

  /* ================= Toast ================= */
  let toastEl, toastT;
  function toast(msg) {
    if (!toastEl) { toastEl = Object.assign(document.createElement('div'), { className: 'toast' }); toastEl.setAttribute('role', 'status'); document.body.append(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  /* ================= Shared header / footer ================= */
  const page = document.body.dataset.page;
  const navSession = readSession();
  const accountNav = navSession?.role === 'admin' ? ['admin', 'Admin'] : navSession?.role === 'user' ? ['profile', 'Profile'] : ['login', 'Log in'];
  const NAV = [['index', 'Home'], ['product', 'Products'], ['cart', 'Cart'], ['contact', 'Contact'], ['about', 'About'], accountNav];
  $('#site-header').innerHTML = `
<div class="ticker" aria-hidden="true"><div>${'<span>Easy returns</span><span>24/7 support</span><span>Nationwide shipping</span><span>Fair prices</span>'.repeat(8)}</div></div>
<div class="site-top"><div class="wrap top">
  <a class="logo" href="index.html">Sneakers</a>
  <button class="burger" aria-label="Menu" aria-expanded="false">&#9776;</button>
  <nav class="nav" aria-label="Main">${NAV.map(([k, t]) =>
    `<a href="${k}.html"${k === page ? ' aria-current="page"' : ''}>${t}${k === 'cart' ? ' <span class="badge" hidden></span>' : ''}</a>`).join('')}${navSession ? '<button type="button" class="nav-logout" id="logout-btn">Log out</button>' : ''}</nav>
</div></div>`;
  $('#site-footer').innerHTML = `
<footer><div class="wrap fgrid">
  <div><h4>Shop by brand</h4>${BRANDS.map((b) => `<a href="product.html?brand=${encodeURIComponent(b)}">${b}</a>`).join('')}</div>
  <div><h4>Customer service</h4><a href="cart.html">Cart</a><a href="contact.html">Contact us</a><a href="about.html">About us</a></div>
  <div><h4>Call or text</h4><a href="tel:0915141044">0915141044</a></div>
  <div><h4>SNEAKERS Shop</h4><p>Quality sneakers at fair prices, for everyone.</p></div>
</div><div class="wrap copy">&copy; 2026 SNEAKERS Shop. All rights reserved.</div></footer>`;
  const burger = $('.burger');
  burger.addEventListener('click', () => {
    const open = $('.nav').classList.toggle('open');
    burger.setAttribute('aria-expanded', open);
  });
  const logoutBtn = $('#logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', () => {
    try { sessionStorage.removeItem(SESSION_KEY); sessionStorage.removeItem('sneakers-token-v1'); } catch (error) { /* ignore */ }
    cart = []; saveCart();
    location.href = 'login.html';
  });
  updateBadge();

  /* ================= Product cards ================= */
  const stars = (r) => `<div class="stars" aria-label="Rated ${r} out of 5">${'\u2605'.repeat(Math.round(r))}${'\u2606'.repeat(5 - Math.round(r))}<span>${r.toFixed(1)}</span></div>`;
  const card = (p) => `
<article class="card" data-id="${escapeHTML(p.id)}" data-color="${escapeHTML(p.colors[0])}">
  ${p.tag ? `<span class="tag ${escapeHTML(p.tag.toLowerCase())}">${escapeHTML(p.tag)}</span>` : ''}
  <div class="pic">${pic(p, p.colors[0])}</div>
  <span class="brand">${escapeHTML(p.brand)} &middot; ${escapeHTML(p.cat)}</span>
  <h3>${escapeHTML(p.name)}</h3>
  ${stars(p.rating)}
  <div class="price">${peso(p.price)}</div>
  <span class="stock-note">${p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}</span>
  <div class="sws" role="group" aria-label="Colors">${p.colors.map((c, i) =>
    `<button type="button" class="sw${i ? '' : ' on'}" data-c="${escapeHTML(c)}" aria-label="${escapeHTML(c)}" style="background:${(COLORS[c] || COLORS.white)[0]}"></button>`).join('')}</div>
  <div class="buy">
    <select aria-label="Size for ${escapeHTML(p.name)}"><option value="">Size (US)</option>${SIZES.map((s) => `<option>${s}</option>`).join('')}</select>
    <button type="button" class="btn lime add">Add</button>
  </div>
</article>`;

  document.addEventListener('click', async (e) => {
    const sw = e.target.closest('.sw');
    if (sw) {
      const c = sw.closest('.card'); const p = find(c.dataset.id);
      c.dataset.color = sw.dataset.c;
      $$('.sw', c).forEach((s) => s.classList.toggle('on', s === sw));
      $('.pic', c).innerHTML = pic(p, sw.dataset.c);
      return;
    }
    const add = e.target.closest('.add');
    if (add) {
      const c = add.closest('.card'); const sel = $('select', c);
      if (!sel.value) { sel.classList.add('err'); sel.focus(); toast('Please choose a size first'); return; }
      const p = find(c.dataset.id); const color = c.dataset.color; const size = sel.value;
      const key = [p.id, size, color].join('|');
      const ex = cart.find((i) => i.key === key);
      if (p.stock < 1 || (ex ? ex.qty : 0) >= p.stock) { toast('This product is out of stock'); return; }
      if (isAuthenticated()) {
        try {
          await apiRequest('/cart', {
            method: 'POST',
            body: JSON.stringify({ productId: p.id, size: String(size), color, quantity: 1 })
          });
          await loadServerCart();
          toast(`${p.name} (US ${size}) added to cart`);
        } catch (error) {
          console.error('Could not update the server cart:', error);
          toast(error.message);
        }
      } else {
        if (ex) ex.qty = Math.min(ex.qty + 1, 99); else cart.push({ key, id: p.id, size, color, qty: 1 });
        saveCart(); toast(`${p.name} (US ${size}) added to cart`);
      }
    }
  });
  document.addEventListener('change', (e) => { if (e.target.matches('.buy select')) e.target.classList.remove('err'); });

  /* ================= Home page ================= */
  $$('[data-shoe]').forEach((n) => {
    n.innerHTML = n.dataset.img ? `<img src="${n.dataset.img}" alt="" data-fb="${n.dataset.shoe}">` : shoe(n.dataset.shoe);
  });
  const brandsEl = $('#brands');
  if (brandsEl) brandsEl.innerHTML = BRANDS.map((b) => `<a href="product.html?brand=${encodeURIComponent(b)}">${b}</a>`).join('');
  const rail = $('#rail');
  if (rail) {
    const sets = {
      new: () => PRODUCTS.filter((p) => p.tag === 'New'),
      top: () => [...PRODUCTS].sort((a, b) => b.rating - a.rating).slice(0, 8),
      sale: () => PRODUCTS.filter((p) => p.tag === 'Sale')
    };
    let activeRail = 'new';
    const showRail = (t) => {
      activeRail = t;
      $$('#rail-tabs .chip').forEach((c) => { c.classList.toggle('on', c.dataset.t === t); c.setAttribute('aria-pressed', c.dataset.t === t); });
      rail.innerHTML = PRODUCTS.length
        ? sets[t]().map(card).join('')
        : `<p class="meta">${productLoadError ? 'Products could not be loaded. Please refresh to try again.' : 'Loading products...'}</p>`;
      rail.scrollTo({ left: 0 });
    };
    productRenderers.push(() => showRail(activeRail));
    $('#rail-tabs').addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) showRail(c.dataset.t); });
    showRail('new');
    $$('[data-rail]').forEach((b) => b.addEventListener('click', () => rail.scrollBy({ left: b.dataset.rail * 300, behavior: 'smooth' })));
  }

  /* ================= Products page ================= */
  const grid = $('#grid');
  if (grid) {
    const qs = new URLSearchParams(location.search);
    const st = { q: qs.get('q') || '', brand: qs.get('brand') || '', cat: qs.get('cat') || '', sort: 'featured' };
    const chips = $('#chips');
    chips.innerHTML = ['All', ...BRANDS].map((b) => `<button type="button" class="chip" data-b="${b === 'All' ? '' : b}">${b}</button>`).join('');
    $('#q').value = st.q; $('#cat').value = st.cat;
    const draw = () => {
      $$('.chip', chips).forEach((c) => { const on = c.dataset.b === st.brand; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
      if (!PRODUCTS.length) {
        grid.innerHTML = `<div class="empty" style="grid-column:1/-1">${productLoadError ? 'Products could not be loaded. Please refresh to try again.' : 'Loading products...'}</div>`;
        $('#count').textContent = '0 pairs';
        return;
      }
      let list = PRODUCTS.filter((p) => (!st.brand || p.brand === st.brand) && (!st.cat || p.cat === st.cat) &&
        `${p.name} ${p.brand} ${p.cat}`.toLowerCase().includes(st.q.trim().toLowerCase()));
      if (st.sort === 'low') list.sort((a, b) => a.price - b.price);
      if (st.sort === 'high') list.sort((a, b) => b.price - a.price);
      if (st.sort === 'rating') list.sort((a, b) => b.rating - a.rating);
      grid.innerHTML = list.map(card).join('') || '<div class="empty" style="grid-column:1/-1">No sneakers match your search.</div>';
      $('#count').textContent = `${list.length} pair${list.length === 1 ? '' : 's'}`;
    };
    productRenderers.push(draw);
    chips.addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) { st.brand = c.dataset.b; draw(); } });
    $('#q').addEventListener('input', (e) => { st.q = e.target.value; draw(); });
    $('#cat').addEventListener('change', (e) => { st.cat = e.target.value; draw(); });
    $('#sort').addEventListener('change', (e) => { st.sort = e.target.value; draw(); });
    draw();
  }

  /* ================= Form validation ================= */
  function check(form, rules) {
    let ok = true;
    for (const [name, fn] of Object.entries(rules)) {
      const f = form.elements[name]; const r = fn(f.value.trim()); const bad = r !== true;
      f.classList.toggle('bad', bad); $('.msg', f.closest('.field')).textContent = bad ? r : '';
      if (bad && ok) { f.focus(); ok = false; }
    }
    return ok;
  }
  const rules = {
    name: (v) => v.length >= 2 || 'Please enter your name.',
    phone: (v) => /^[0-9+\s-]{10,15}$/.test(v) || 'Enter a valid mobile number.',
    address: (v) => v.length >= 8 || 'Please enter your full delivery address.',
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || 'Enter a valid email address.',
    message: (v) => v.length >= 5 || 'Please write a short message.',
    pay: () => true
  };
  const pick = (...keys) => Object.fromEntries(keys.map((k) => [k, rules[k]]));

  /* ================= Database-backed account access ================= */
  const accountDestination = () => new URLSearchParams(location.search).get('return') === 'checkout' ? 'cart.html?checkout' : 'index.html';
  const establishSession = async (payload) => {
    sessionStorage.setItem('sneakers-token-v1', payload.token);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      id: payload.user.id,
      role: payload.user.role === 'admin' ? 'admin' : 'user',
      name: payload.user.name,
      email: payload.user.email
    }));
    await syncGuestCart();
  };
  const accountForm = $('#account-login');
  if (accountForm) {
    const signupForm = $('#account-signup');
    const notice = $('#account-notice');
    const showNotice = (message, isError = false) => {
      notice.textContent = message;
      notice.classList.toggle('error', isError);
      notice.hidden = false;
    };
    const tabs = $$('.account-tab');
    const passwordInputs = [accountForm.elements.password, signupForm.elements.password, signupForm.elements.confirm];
    passwordInputs.forEach((input) => input.addEventListener('input', () => {
      input.value = input.value.replace(/\D/g, '');
    }));
    tabs.forEach((tab) => tab.addEventListener('click', () => {
      const signup = tab.dataset.mode === 'signup';
      tabs.forEach((item) => {
        const selected = item === tab;
        item.classList.toggle('on', selected);
        item.setAttribute('aria-selected', selected);
      });
      accountForm.hidden = signup;
      signupForm.hidden = !signup;
      notice.hidden = true;
    }));
    accountForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const identifier = accountForm.elements.identifier.value.trim().toLowerCase();
      const password = accountForm.elements.password.value;
      if (!/^\d+$/.test(password)) { showNotice('Use numbers only for the password.', true); return; }
      try {
        const payload = await apiRequest('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: identifier, password })
        });
        await establishSession(payload);
        if (payload.user.role === 'admin') {
          location.href = 'admin.html';
          return;
        }
        location.href = accountDestination();
      } catch (error) {
        showNotice(error.message, true);
      }
    });
    signupForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const name = signupForm.elements.name.value.trim();
      const email = signupForm.elements.email.value.trim().toLowerCase();
      const password = signupForm.elements.password.value;
      if (!/^\d+$/.test(password)) { showNotice('Use numbers only for the password.', true); return; }
      if (password.length < 8) { showNotice('Use a password with at least 8 digits.', true); return; }
      if (password !== signupForm.elements.confirm.value) { showNotice('Those passwords do not match.', true); return; }
      try {
        const payload = await apiRequest('/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password })
        });
        await establishSession(payload);
        location.href = accountDestination();
      } catch (error) {
        showNotice(error.message, true);
      }
    });
    if (new URLSearchParams(location.search).has('admin')) showNotice('Sign in with your admin account email to open the dashboard.');
  }

  /* ================= Admin dashboard ================= */
  const adminRoot = $('#admin-dashboard');
  if (adminRoot) {
    const session = readSession();
    if (!session || session.role !== 'admin') location.replace('login.html?admin');
    else {
      const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
      let profile = { name: session.name || 'Admin', email: session.email || '' };
      const panels = $$('.admin-panel', adminRoot);
      const tabs = $$('.admin-nav-item', adminRoot);
      const DELETED_PRODUCTS_KEY = 'sneakers-deleted-products-v1';
      let deletedProducts = store.get(DELETED_PRODUCTS_KEY, []);
      let orders = [];
      let messages = [];
      const saveDeletedProducts = () => store.set(DELETED_PRODUCTS_KEY, deletedProducts);
      const activateTab = (name) => {
        const active = panels.some((panel) => panel.dataset.adminPanel === name) ? name : 'overview';
        panels.forEach((panel) => { panel.hidden = panel.dataset.adminPanel !== active; });
        tabs.forEach((tab) => {
          const selected = tab.dataset.adminTab === active;
          tab.classList.toggle('on', selected);
          tab.setAttribute('aria-current', selected ? 'page' : 'false');
        });
        history.replaceState(null, '', `#${active}`);
      };
      const renderProducts = () => {
        $('#admin-products-count').textContent = PRODUCTS.length;
        $('#admin-inventory').innerHTML = PRODUCTS.length ? PRODUCTS.map((product) => `<tr><td><strong>${escapeHTML(product.name)}</strong></td><td>${escapeHTML(product.brand)}<br><span class="meta">${escapeHTML(product.cat)}</span></td><td>${escapeHTML(peso(product.price))}</td><td>${escapeHTML(product.stock)}</td><td>${escapeHTML(product.tag || '-')}</td><td><div class="admin-row-actions"><button type="button" data-action="edit" data-id="${escapeHTML(product.id)}">Edit</button><button type="button" class="restore" data-action="restore" data-id="${escapeHTML(product.id)}">Restore</button><button type="button" class="delete" data-action="delete" data-id="${escapeHTML(product.id)}">Delete</button></div></td></tr>`).join('') : '<tr><td class="admin-empty" colspan="6">No products in inventory.</td></tr>';
      };
      const renderDeletedProducts = () => {
        $('#admin-deleted-products').innerHTML = deletedProducts.length
          ? deletedProducts.map((product) => `<tr><td><strong>${escapeHTML(product.name)}</strong></td><td>${escapeHTML(product.brand)}<br><span class="meta">${escapeHTML(product.cat)}</span></td><td>${escapeHTML(peso(product.price))}</td><td>${escapeHTML(product.stock)}</td><td><div class="admin-row-actions"><button type="button" class="restore" data-deleted-action="restore" data-id="${escapeHTML(product.id)}">Restore</button><button type="button" class="delete" data-deleted-action="remove" data-id="${escapeHTML(product.id)}">Delete permanently</button></div></td></tr>`).join('')
          : '<tr><td class="admin-empty" colspan="5">No deleted products.</td></tr>';
      };
      const recentRow = (order) => `<tr><td>${escapeHTML(order.id)}</td><td>${escapeHTML(order.name)}</td><td>${escapeHTML((order.items || []).map((item) => `${item.name || find(item.id)?.name || item.id} x${item.qty}`).join(', '))}</td><td>${escapeHTML(peso(Number(order.total)))}</td><td>${escapeHTML(new Date(order.date).toLocaleDateString())}</td></tr>`;
      const renderOrders = () => {
        $('#admin-orders-count').textContent = orders.length;
        $('#admin-orders').innerHTML = orders.length ? orders.map((order) => `<tr><td>${escapeHTML(order.id)}</td><td>${escapeHTML(order.name)}<br><span class="meta">${escapeHTML(order.customerEmail || '')}</span></td><td>${escapeHTML(order.phone)}</td><td>${escapeHTML((order.items || []).map((item) => `${item.name || item.id} x${item.qty}`).join(', '))}</td><td>${escapeHTML(peso(Number(order.total)))}</td><td>${escapeHTML(new Date(order.date).toLocaleDateString())}</td></tr>`).join('') : '<tr><td class="admin-empty" colspan="6">No orders yet.</td></tr>';
        $('#admin-recent-orders').innerHTML = orders.length ? orders.slice(0, 5).map(recentRow).join('') : '<tr><td class="admin-empty" colspan="5">No orders yet.</td></tr>';
      };
      const renderMessages = () => {
        $('#admin-messages-count').textContent = messages.length;
        $('#admin-messages').innerHTML = messages.length ? messages.map((message) => `<article class="admin-message"><strong>${escapeHTML(message.name)}</strong><a href="mailto:${escapeHTML(message.email)}">${escapeHTML(message.email)}</a><p>${escapeHTML(message.message)}</p><small>${escapeHTML(new Date(message.date).toLocaleString())}</small></article>`).join('') : '<p class="admin-empty">No messages yet.</p>';
      };
      const subscribers = [...store.get('sneakers-subscribers', [])].reverse();
      $('#admin-greeting').textContent = profile.name || 'Admin';
      $('#admin-today').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
      $('#admin-subscribers-count').textContent = subscribers.length;
      renderMessages();
      $('#admin-subscribers').innerHTML = subscribers.length ? subscribers.map((email) => `<li>${escapeHTML(email)}</li>`).join('') : '<li class="admin-empty">No subscribers yet.</li>';
      $('#admin-profile-name').value = profile.name || 'Admin';
      $('#admin-profile-email').value = profile.email || '';
      renderProducts(); renderDeletedProducts(); renderOrders();
      productRenderers.push(renderProducts);
      Promise.all([apiRequest('/orders'), apiRequest('/contact'), apiRequest('/auth/me')])
        .then(([serverOrders, serverMessages, serverProfile]) => {
          orders = serverOrders;
          messages = serverMessages;
          profile = serverProfile;
          $('#admin-greeting').textContent = profile.name;
          $('#admin-profile-name').value = profile.name;
          $('#admin-profile-email').value = profile.email;
          renderOrders();
          renderMessages();
        })
        .catch((error) => {
          console.error('Could not load admin data:', error);
          toast(error.message);
        });
      tabs.forEach((tab) => tab.addEventListener('click', () => activateTab(tab.dataset.adminTab)));
      $$('[data-open-tab]', adminRoot).forEach((button) => button.addEventListener('click', () => activateTab(button.dataset.openTab)));
      activateTab(location.hash.slice(1) || 'overview');
      const inventoryForm = $('#inventory-form');
      const closeInventoryForm = () => { inventoryForm.reset(); inventoryForm.elements.namedItem('id').value = ''; inventoryForm.hidden = true; $('#inventory-form-title').textContent = 'Add product'; };
      $('#inventory-add').addEventListener('click', () => { closeInventoryForm(); inventoryForm.hidden = false; inventoryForm.scrollIntoView({ behavior: 'smooth' }); });
      $('#inventory-cancel').addEventListener('click', closeInventoryForm);
      $('#admin-inventory').addEventListener('click', async (event) => {
        const button = event.target.closest('[data-action]');
        if (!button) return;
        const product = PRODUCTS.find((item) => item.id === button.dataset.id);
        if (!product) return;
        if (button.dataset.action === 'restore') {
          if (!confirm(`Restore ${product.name} to its original inventory settings?`)) return;
          const original = DEFAULT_PRODUCTS.find((item) => item.id === product.id);
          const restored = original
            ? { ...original, stock: 20, colors: [...original.colors] }
            : { ...product, stock: 20, rating: 4.5 };
          try {
            const saved = await apiRequest(`/products/${encodeURIComponent(product.id)}`, {
              method: 'PUT',
              body: JSON.stringify({
                name: restored.name, brand: restored.brand, category: restored.cat,
                price: restored.price, stock: restored.stock, image_url: restored.image || null,
                description: restored.description || '', colors: restored.colors,
                sizes: restored.sizes || SIZES, rating: restored.rating, tag: restored.tag || null
              })
            });
            PRODUCTS = PRODUCTS.map((item) => item.id === product.id ? adaptProduct(saved) : item);
            renderProducts();
          } catch (error) { toast(error.message); }
          return;
        }
        if (button.dataset.action === 'delete') {
          if (!confirm(`Delete ${product.name} from inventory?`)) return;
          try {
            await apiRequest(`/products/${encodeURIComponent(product.id)}`, { method: 'DELETE' });
            PRODUCTS = PRODUCTS.filter((item) => item.id !== product.id);
            if (!deletedProducts.some((item) => item.id === product.id)) deletedProducts = [...deletedProducts, product];
            cart = cart.filter((item) => item.id !== product.id); saveCart(); saveDeletedProducts(); renderProducts(); renderDeletedProducts();
          } catch (error) { toast(error.message); }
          return;
        }
        for (const key of ['id', 'name', 'brand', 'cat', 'price', 'stock', 'tag', 'image']) inventoryForm.elements.namedItem(key).value = product[key] ?? '';
        inventoryForm.elements.namedItem('color').value = product.colors[0] || 'white';
        $('#inventory-form-title').textContent = `Edit ${product.name}`;
        inventoryForm.hidden = false; inventoryForm.scrollIntoView({ behavior: 'smooth' });
      });
      $('#admin-deleted-products').addEventListener('click', async (event) => {
        const button = event.target.closest('[data-deleted-action]');
        if (!button) return;
        const product = deletedProducts.find((item) => item.id === button.dataset.id);
        if (!product) return;
        if (button.dataset.deletedAction === 'restore') {
          try {
            const restored = await apiRequest('/products', {
              method: 'POST',
              body: JSON.stringify({
                slug: product.id, name: product.name, brand: product.brand, category: product.cat,
                price: product.price, stock: product.stock, image_url: product.image || null,
                description: product.description || '', colors: product.colors || ['white'],
                sizes: product.sizes || SIZES, rating: product.rating || 4.5, tag: product.tag || null
              })
            });
            PRODUCTS = [...PRODUCTS, adaptProduct(restored)];
            deletedProducts = deletedProducts.filter((item) => item.id !== product.id);
            saveDeletedProducts(); renderProducts(); renderDeletedProducts();
          } catch (error) { toast(error.message); }
          return;
        }
        if (button.dataset.deletedAction === 'remove') {
          if (!confirm(`Permanently delete ${product.name}?`)) return;
          deletedProducts = deletedProducts.filter((item) => item.id !== product.id);
          saveDeletedProducts(); renderDeletedProducts();
        }
      });
      inventoryForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!inventoryForm.reportValidity()) return;
        const value = (key) => inventoryForm.elements.namedItem(key).value;
        const currentId = value('id');
        const slug = value('name').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sneaker';
        const id = currentId || (PRODUCTS.some((product) => product.id === slug) ? `${slug}-${Date.now().toString(36)}` : slug);
        const current = PRODUCTS.find((product) => product.id === currentId);
        const product = {
          slug: id, name: value('name').trim(), brand: value('brand').trim(), category: value('cat'),
          price: Number(value('price')), stock: Number(value('stock')), rating: current?.rating || 4.5,
          tag: value('tag') || null, colors: [value('color')], image_url: value('image').trim() || null,
          description: current?.description || '', sizes: current?.sizes || SIZES
        };
        try {
          const saved = await apiRequest(current ? `/products/${encodeURIComponent(id)}` : '/products', {
            method: current ? 'PUT' : 'POST',
            body: JSON.stringify(product)
          });
          PRODUCTS = current ? PRODUCTS.map((item) => item.id === id ? adaptProduct(saved) : item) : [...PRODUCTS, adaptProduct(saved)];
          renderProducts(); closeInventoryForm();
        } catch (error) { toast(error.message); }
      });
      $('#admin-profile-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        if (!form.reportValidity()) return;
        const updated = { name: form.elements.namedItem('name').value.trim(), email: form.elements.namedItem('email').value.trim() };
        try {
          const result = await apiRequest('/auth/me', { method: 'PATCH', body: JSON.stringify(updated) });
          sessionStorage.setItem('sneakers-token-v1', result.token);
          sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ...result.user, role: 'admin' }));
          $('#admin-greeting').textContent = result.user.name;
          $('#admin-profile-status').textContent = 'Profile saved.';
          $('#admin-profile-status').hidden = false;
        } catch (error) {
          $('#admin-profile-status').textContent = error.message;
          $('#admin-profile-status').hidden = false;
        }
      });
      $('#admin-logout').addEventListener('click', () => {
        sessionStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem('sneakers-token-v1');
        cart = []; saveCart();
        location.href = 'login.html';
      });
    }
  }

  /* ================= Customer profile ================= */
  const profileRoot = $('#user-profile');
  if (profileRoot) {
    const session = readSession();
    if (!session || session.role !== 'user') location.replace('login.html');
    else {
      const form = $('#user-profile-form');
      const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
      const showProfile = async () => {
        try {
          const [user, orders] = await Promise.all([apiRequest('/auth/me'), apiRequest('/orders/mine')]);
          form.elements.namedItem('name').value = user.name;
          form.elements.namedItem('email').value = user.email;
          $('#profile-welcome').textContent = `Welcome back, ${user.name}.`;
          $('#profile-orders').innerHTML = orders.length
            ? orders.map((order) => `<tr><td>${escapeHTML(order.id)}</td><td>${escapeHTML((order.items || []).map((item) => `${item.name || item.id} x${item.qty}`).join(', '))}</td><td>${escapeHTML(peso(Number(order.total)))}</td><td>${escapeHTML(new Date(order.date).toLocaleDateString())}</td></tr>`).join('')
            : '<tr><td class="admin-empty" colspan="4">No orders yet.</td></tr>';
        } catch (error) {
          if (error.message.includes('Authentication')) location.replace('login.html');
          else {
            $('#profile-status').textContent = error.message;
            $('#profile-status').hidden = false;
          }
        }
      };
      showProfile();
      form.addEventListener('submit', async (event) => {
          event.preventDefault();
          if (!form.reportValidity()) return;
          const name = form.elements.namedItem('name').value.trim();
          const email = form.elements.namedItem('email').value.trim().toLowerCase();
          try {
            const result = await apiRequest('/auth/me', {
              method: 'PATCH',
              body: JSON.stringify({ name, email })
            });
            sessionStorage.setItem('sneakers-token-v1', result.token);
            sessionStorage.setItem(SESSION_KEY, JSON.stringify({
              id: result.user.id, role: result.user.role === 'admin' ? 'admin' : 'user',
              name: result.user.name, email: result.user.email
            }));
            $('#profile-welcome').textContent = `Welcome back, ${name}.`;
            $('#profile-status').textContent = 'Profile saved.';
            $('#profile-status').hidden = false;
          } catch (error) {
            $('#profile-status').textContent = error.message;
            $('#profile-status').hidden = false;
          }
      });
    }
  }

  /* ================= Cart page ================= */
  const box = $('#cart-content');
  if (box) {
    let form = null;
    const showCheckout = () => {
      const session = readSession();
      if (!session) { location.href = 'login.html?return=checkout'; return; }
      const area = $('#checkout-area', box);
      area.innerHTML = `<form id="checkout" class="form summary-form" novalidate>
<h2>Delivery details</h2>
<div class="field"><label for="checkout-name">Full name</label><input id="checkout-name" name="name" autocomplete="name" required><span class="msg"></span></div>
<div class="field"><label for="checkout-phone">Phone number</label><input id="checkout-phone" name="phone" type="tel" autocomplete="tel" required><span class="msg"></span></div>
<div class="field"><label for="checkout-address">Delivery address</label><textarea id="checkout-address" name="address" rows="3" autocomplete="street-address" required></textarea><span class="msg"></span></div>
<div class="field"><label for="checkout-pay">Payment method</label><select id="checkout-pay" name="pay" required><option value="">Choose a payment method</option><option>Cash on delivery</option><option>GCash</option><option>Bank transfer</option></select><span class="msg"></span></div>
<button class="btn lime" type="submit">Place order</button>
</form>`;
      form = $('#checkout', area);
      form.elements.namedItem('name').value = session.name || '';
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!check(form, pick('name', 'phone', 'address', 'pay'))) return;
        if (cart.some((item) => !find(item.id) || find(item.id).stock < item.qty)) { toast('Some items are no longer available in the requested quantity'); return; }
        try {
          const order = await apiRequest('/orders', {
            method: 'POST',
            body: JSON.stringify({
              name: form.elements.namedItem('name').value.trim(),
              phone: form.elements.namedItem('phone').value.trim(),
              address: form.elements.namedItem('address').value.trim(),
              pay: form.elements.namedItem('pay').value
            })
          });
          PRODUCTS = PRODUCTS.map((product) => {
            const bought = cart.filter((item) => item.id === product.id).reduce((sum, item) => sum + item.qty, 0);
            return bought ? { ...product, stock: product.stock - bought } : product;
          });
          cart = []; saveCart(); form.reset(); form.hidden = true; box.innerHTML = '';
          const done = $('#order-done'); done.hidden = false;
          done.innerHTML = '<h2>Thank you!</h2><p></p><a class="btn lime" href="product.html">Continue shopping</a>';
          $('p', done).textContent = `Order ${order.id} is placed, ${order.name}. Total: ${peso(order.total)} (${order.pay}). We will contact you at ${order.phone} to confirm delivery.`;
          done.scrollIntoView({ behavior: 'smooth' });
        } catch (error) {
          toast(error.message);
        }
      });
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const render = () => {
      if (!PRODUCTS.length) {
        box.innerHTML = `<div class="empty"><p>${productLoadError ? 'Products could not be loaded. Please refresh to try again.' : 'Loading your cart...'}</p></div>`;
        return;
      }
      if (!cart.length) {
        box.innerHTML = '<div class="empty"><p>Your cart is currently empty.</p><a class="btn lime" href="product.html">Browse products</a></div>';
        form = null; return;
      }
      box.innerHTML = `<div class="cart-wrap"><div>${cart.map((i) => {
        const p = find(i.id);
        return `<div class="ci" data-key="${i.key}"><div class="thumb">${pic(p, i.color)}</div>
<div><h3>${p.name}</h3><p class="meta">${p.brand} &middot; ${i.color} &middot; US ${i.size}</p><p class="meta">${peso(p.price)} each</p>
<div class="qty"><button data-d="-1" aria-label="Decrease quantity">&minus;</button><output>${i.qty}</output><button data-d="1" aria-label="Increase quantity">+</button></div></div>
<div class="end"><strong>${peso(p.price * i.qty)}</strong><br><button class="link rm">Remove</button></div></div>`;
      }).join('')}</div>
<aside class="sum"><h3>Order summary</h3>
<div class="summary-items">${cart.map((i) => {
        const p = find(i.id);
        return `<div class="summary-item"><span>${p.name}</span><span>${i.qty}x</span></div>`;
      }).join('')}</div>
<div class="row"><span>Subtotal</span><span>${peso(subtotal())}</span></div>
<div class="row"><span>Shipping</span><span>${shipping() ? peso(shipping()) : 'Free'}</span></div>
<div class="row total"><span>Total</span><span>${peso(subtotal() + shipping())}</span></div>
<p class="meta">Free shipping on orders of &#8369;5,000 and up.</p>
<div class="sum-actions">
  <button class="btn lime" id="go">Checkout</button>
  <button class="link" id="clr">Clear cart</button>
</div>
</aside></div><div id="checkout-area"></div>`;
      form = null;
      if (new URLSearchParams(location.search).has('checkout')) showCheckout();
    };
    const refreshCart = async () => {
      if (!PRODUCTS.length && productLoadError) {
        render();
        return;
      }
      if (isAuthenticated()) {
        try {
          await loadServerCart();
        } catch (error) {
          console.error('Could not load the server cart:', error);
          box.innerHTML = `<div class="empty"><p>${escapeHTML(error.message)}</p></div>`;
          return;
        }
      } else {
        cart = cart.filter((item) => find(item.id));
        saveCart();
      }
      render();
    };
    productRenderers.push(refreshCart);
    box.addEventListener('click', async (e) => {
      const row = e.target.closest('.ci'); const item = row && cart.find((i) => i.key === row.dataset.key);
      if (e.target.dataset.d && item) {
        const quantity = Math.min(item.qty + Number(e.target.dataset.d), 99);
        try {
          if (isAuthenticated()) {
            if (quantity <= 0) await apiRequest(`/cart/${item.cartId}`, { method: 'DELETE' });
            else await apiRequest(`/cart/${item.cartId}`, { method: 'PATCH', body: JSON.stringify({ quantity }) });
            await loadServerCart();
          } else {
            item.qty = quantity;
            if (item.qty <= 0) cart = cart.filter((i) => i !== item);
            saveCart();
          }
          render();
        } catch (error) { toast(error.message); }
      }
      else if (e.target.matches('.rm') && item) {
        try {
          if (isAuthenticated()) await apiRequest(`/cart/${item.cartId}`, { method: 'DELETE' });
          cart = cart.filter((i) => i !== item); saveCart(); render();
        } catch (error) { toast(error.message); }
      }
      else if (e.target.id === 'clr' && confirm('Remove all items from your cart?')) {
        try {
          if (isAuthenticated()) await apiRequest('/cart', { method: 'DELETE' });
          cart = []; saveCart(); render();
        } catch (error) { toast(error.message); }
      }
      else if (e.target.closest('#go')) showCheckout();
    });
    render();
  }

  /* ================= Contact page ================= */
  const cform = $('#contact-form');
  if (cform) {
    cform.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!check(cform, pick('name', 'email', 'message'))) return;
      try {
        await apiRequest('/contact', {
          method: 'POST',
          body: JSON.stringify({ name: cform.name.value.trim(), email: cform.email.value.trim(), message: cform.message.value.trim() })
        });
        cform.hidden = true; const d = $('#contact-done'); d.hidden = false;
        d.innerHTML = '<h2>Message sent</h2><p>Thanks for reaching out. We will get back to you soon.</p>';
      } catch (error) {
        toast(error.message);
      }
    });
  }

  /* ================= Size finder (home page) ================= */
  const sizeForm = $('#size-form');
  if (sizeForm) {
    sizeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const cm = parseFloat(sizeForm.foot.value); const msg = $('.msg', sizeForm); const out = $('#size-result');
      if (!(cm >= 20 && cm <= 34)) { msg.textContent = 'Enter a length between 20 and 34 cm.'; return; }
      msg.textContent = '';
      const half = (n) => Math.round(n * 2) / 2;
      const m = half(6 + (cm - 24) / 0.846);           /* approximate US men's size */
      const box = (label, val) => `<div class="sz"><span>${label}</span><b>${val}</b></div>`;
      const pickSize = Math.ceil(m);
      out.innerHTML = `<div class="sz-grid">${box('US men', m)}${box('US women', m + 1.5)}${box('UK', m - 1)}${box('EU', half(40 + (m - 7) * 1.33))}</div>
<p class="meta">${pickSize >= 6 && pickSize <= 12 ? `In our shop, choose <strong>US ${pickSize}</strong> in the size menu.` : 'This is outside the US 6\u201312 range we stock. Contact us and we will help.'} Sizes are approximate and vary by brand.</p>`;
    });
  }

  /* ================= Newsletter (home page) ================= */
  const news = $('#news-form');
  if (news) {
    news.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!check(news, pick('email'))) return;
      store.set('sneakers-subscribers', [...store.get('sneakers-subscribers', []), news.email.value.trim()]);
      news.hidden = true; $('#news-done').hidden = false;
    });
  }

  /* ================= Scroll reveal + counters ================= */
  const io = 'IntersectionObserver' in window && new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: .12 });
  $$('.reveal').forEach((n) => (io ? io.observe(n) : n.classList.add('in')));

  const animateCounter = (node) => {
    const target = Number(node.dataset.target || 0);
    const decimals = Number(node.dataset.decimals || 0);
    const suffix = node.dataset.suffix || '';
    const duration = 900;
    const startTime = performance.now();

    const tick = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const current = target * progress;
      node.textContent = `${Number(current).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;
      if (progress < 1) requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  };

  const counters = document.querySelectorAll('.stat-number');
  if (counters.length) {
    const counterObserver = 'IntersectionObserver' in window ? new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: .4 }) : null;

    counters.forEach((node) => {
      node.textContent = '0';
      if (counterObserver) counterObserver.observe(node); else animateCounter(node);
    });
  }

  window.addEventListener('storage', (e) => { if (e.key === KEY) { cart = store.get(KEY, []); updateBadge(); } });
})();