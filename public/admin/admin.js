import { esc, money, formatDate, STATUS_LABEL } from '/assets/js/format.js';

const root = document.getElementById('root');
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const waNumber = (phone) => {
  const d = String(phone).replace(/\D/g, '');
  return d.length === 11 && d.startsWith('0') ? '234' + d.slice(1) : d;
};

/* ---------------- API + feedback ---------------- */
async function api(path, { method = 'GET', body, form } = {}) {
  const res = await fetch('/api' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: form ?? (body ? JSON.stringify(body) : undefined),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith('/auth/login')) {
    showLogin();
    throw new Error('Please sign in again');
  }
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

let toastTimer;
function notify(message, isError = false) {
  $('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.setAttribute('role', 'status');
  el.textContent = message;
  document.body.append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 3200);
}

function drawer(title) {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `<aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button class="x" type="button" aria-label="Close">×</button></header><div class="drawer-body"></div></aside>`;
  document.body.append(overlay);
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => e.key === 'Escape' && close();
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('mousedown', (e) => e.target === overlay && close());
  $('.x', overlay).addEventListener('click', close);
  return { body: $('.drawer-body', overlay), close };
}

/** Wires a drawer form: shows errors inline, disables the button while saving, closes on success. */
function submitForm(form, close, action) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('.msg.error', form);
    const btn = $('button[type=submit]', form);
    err.hidden = true;
    btn.disabled = true;
    try {
      await action(new FormData(form));
      close();
    } catch (error) {
      err.textContent = error.message;
      err.hidden = false;
      err.scrollIntoView({ block: 'nearest' });
      btn.disabled = false;
    }
  });
}

/** Photo picker: uploads to the server and keeps an ordered list of image URLs. First one is the main photo. */
function imagePicker(host, initial, { multiple = true } = {}) {
  let urls = [...initial];
  const draw = () => {
    host.innerHTML = `<div class="pics">${urls.map((u, i) => `
      <div class="pic"><img src="${esc(u)}" alt=""> ${multiple && i === 0 ? '<span class="first">Main</span>' : ''}
        <div class="pic-actions">${multiple && i > 0 ? `<button type="button" data-main="${i}">Make main</button>` : '<span></span>'}<button type="button" data-del="${i}">Remove</button></div></div>`).join('')}
      ${multiple || !urls.length ? `<label class="add-pic" style="cursor:pointer"><span>+ Add photo${multiple ? 's' : ''}</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" ${multiple ? 'multiple' : ''} hidden></label>` : ''}</div>`;
    $$('[data-del]', host).forEach((b) => b.addEventListener('click', () => { urls.splice(+b.dataset.del, 1); draw(); }));
    $$('[data-main]', host).forEach((b) => b.addEventListener('click', () => { const [u] = urls.splice(+b.dataset.main, 1); urls.unshift(u); draw(); }));
    $('input[type=file]', host)?.addEventListener('change', async (e) => {
      const files = [...e.target.files];
      if (!files.length) return;
      const form = new FormData();
      files.forEach((f) => form.append('images', f));
      try {
        notify('Uploading...');
        const { urls: added } = await api('/uploads', { method: 'POST', form });
        urls = multiple ? [...urls, ...added] : [added[0]];
        draw();
        notify('Photo added');
      } catch (error) {
        notify(error.message, true);
      }
    });
  };
  draw();
  return { get: () => urls };
}

const header = (title, sub = '', actions = '') =>
  `<div class="view-head"><div><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div><div class="actions">${actions}</div></div>`;
const pill = (cls, text) => `<span class="pill ${esc(cls)}">${esc(text)}</span>`;
const empty = (title, text) => `<div class="empty"><b>${esc(title)}</b>${esc(text)}</div>`;
const thumb = (u) => `<img class="thumb" src="${esc(u || '/img/placeholder.svg')}" alt="">`;
const errBox = '<div class="msg error" role="alert" hidden></div>';

/* ---------------- login + shell ---------------- */
function showLogin() {
  document.title = 'Sign in | RB Handmade admin';
  root.innerHTML = `<div class="login"><form class="login-card" id="login">
      <div class="brand"><span class="mark">RB</span>RB Handmade</div>
      <h1>Sign in</h1><p>Owner access only.</p>
      ${errBox}
      <div class="field"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" required></div>
      <div class="field"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required></div>
      <button class="btn primary" style="width:100%" type="submit">Sign in</button></form></div>`;
  const form = $('#login');
  $('#email').focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('.msg', form);
    err.hidden = true;
    try {
      await api('/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
      showApp();
    } catch (error) {
      err.textContent = error.message;
      err.hidden = false;
    }
  });
}

const NAV = [
  ['dashboard', 'Dashboard'], ['orders', 'Orders'], ['products', 'Products'], ['categories', 'Categories'],
  ['requests', 'Custom requests'], ['journal', 'Journal'], ['homepage', 'Homepage'], ['settings', 'Settings'],
];

function showApp() {
  root.innerHTML = `<div class="topbar"><button type="button" id="menu" aria-expanded="false">Menu</button><b>RB Handmade</b></div>
    <div class="shell">
      <aside class="side" id="side">
        <div class="brand"><span class="mark">RB</span>RB Handmade</div>
        <nav aria-label="Admin">${NAV.map(([id, label]) => `<a href="#/${id}" data-nav="${id}">${label}${id === 'orders' ? '<span class="count" id="c-orders" hidden></span>' : ''}${id === 'requests' ? '<span class="count" id="c-requests" hidden></span>' : ''}</a>`).join('')}</nav>
        <div class="side-foot"><a href="/" target="_blank" rel="noopener">View store</a><button type="button" id="logout">Sign out</button></div>
      </aside>
      <main class="main" id="view" tabindex="-1"></main>
    </div>`;
  $('#menu').addEventListener('click', () => {
    const open = $('#side').classList.toggle('open');
    $('#menu').setAttribute('aria-expanded', open);
  });
  $('#logout').addEventListener('click', async () => { await api('/auth/logout', { method: 'POST' }); showLogin(); });
  route();
}

const VIEWS = { dashboard, orders, products, categories, requests, journal, homepage, settings };
async function route() {
  const view = $('#view');
  if (!view) return;
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const name = VIEWS[path] ? path : 'dashboard';
  $$('[data-nav]').forEach((a) => (a.getAttribute('data-nav') === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  $('#side').classList.remove('open');
  document.title = `${NAV.find(([id]) => id === name)[1]} | RB Handmade admin`;
  view.innerHTML = '<p class="muted">Loading...</p>';
  try {
    await VIEWS[name](view, new URLSearchParams(qs || ''));
  } catch (error) {
    if (error.message !== 'Please sign in again') view.innerHTML = `<div class="msg error" role="alert">${esc(error.message)}</div>`;
  }
  refreshCounts();
}
window.addEventListener('hashchange', route);

async function refreshCounts() {
  try {
    const s = await api('/stats');
    const set = (id, n) => { const el = $(id); if (el) { el.textContent = n; el.hidden = !n; } };
    set('#c-orders', s.ordersToProcess);
    set('#c-requests', s.newCustomRequests);
  } catch { /* ignore */ }
}

/* ---------------- dashboard ---------------- */
async function dashboard(view) {
  const [s, { orders }] = await Promise.all([api('/stats'), api('/orders?limit=6')]);
  view.innerHTML = `${header('Dashboard', 'What needs your attention today')}
    <div class="stats">
      <a class="stat" href="#/orders?status=paid"><span>Orders to make</span><b>${s.ordersToProcess}</b></a>
      <a class="stat" href="#/orders"><span>In progress</span><b>${s.ordersInProgress}</b></a>
      <a class="stat" href="#/requests"><span>New custom requests</span><b>${s.newCustomRequests}</b></a>
      <div class="stat"><span>Sales this month</span><b>${money(s.revenueThisMonth)}</b></div>
      <div class="stat"><span>Sales all time</span><b>${money(s.revenueAllTime)}</b></div>
    </div>
    <div class="cols">
      <div class="card"><h2>Latest orders</h2>${orders.length ? `<div class="table-wrap" style="border:0;border-radius:0"><table><tbody>${orders.map((o) => `<tr data-id="${o.id}"><td><b>${esc(o.orderNumber)}</b><br><small class="muted">${formatDate(o.createdAt)}</small></td><td>${esc(o.customerName)}</td><td class="num">${money(o.total)}</td><td>${pill(o.status, STATUS_LABEL[o.status])}</td></tr>`).join('')}</tbody></table></div>` : empty('No orders yet', 'Paid orders will show up here.')}</div>
      <div class="card"><h2>Running low</h2>${s.lowStock.length ? `<table><tbody>${s.lowStock.map((p) => `<tr><td>${esc(p.name)}</td><td class="num">${p.stock === 0 ? pill('low', 'Sold out') : pill('low', `${p.stock} left`)}</td></tr>`).join('')}</tbody></table>` : empty('All stocked up', 'Nothing is running low.')}</div>
    </div>`;
  $$('tr[data-id]', view).forEach((tr) => tr.addEventListener('click', () => (location.hash = '#/orders?open=' + tr.dataset.id)));
}

/* ---------------- orders ---------------- */
const ORDER_TABS = [['', 'Active'], ['paid', 'To make'], ['processing', 'Being made'], ['shipped', 'On its way'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled'], ['awaiting_payment', 'Unpaid checkouts']];

async function orders(view, params) {
  const state = { status: params.get('status') || '', q: '', offset: 0 };
  view.innerHTML = `${header('Orders', 'Only paid orders are shown by default', '<input class="search" id="q" type="search" placeholder="Search name, email, order number" aria-label="Search orders">')}
    <div class="tabs" role="group" aria-label="Filter orders">${ORDER_TABS.map(([v, l]) => `<button class="tab" type="button" data-status="${v}" aria-pressed="${v === state.status}">${l}</button>`).join('')}</div>
    <div id="results"></div>`;
  const results = $('#results');

  async function load() {
    const { orders: rows, total } = await api(`/orders?${new URLSearchParams({ status: state.status, q: state.q, limit: 30, offset: state.offset })}`);
    if (!rows.length && state.offset === 0) { results.innerHTML = `<div class="table-wrap">${empty('No orders here', 'Orders appear after the customer pays on Paystack.')}</div>`; return; }
    const body = rows.map((o) => `<tr data-id="${o.id}"><td><b>${esc(o.orderNumber)}</b></td><td>${formatDate(o.createdAt)}</td><td>${esc(o.customerName)}<br><small class="muted">${esc(o.state)}</small></td><td class="num">${o.itemCount}</td><td class="num">${money(o.total)}</td><td>${pill(o.status, STATUS_LABEL[o.status])}</td></tr>`).join('');
    if (state.offset === 0) {
      results.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th class="num">Items</th><th class="num">Total</th><th>Status</th></tr></thead><tbody>${body}</tbody></table></div><p class="muted" id="more-wrap"></p>`;
    } else {
      $('tbody', results).insertAdjacentHTML('beforeend', body);
    }
    state.offset += rows.length;
    $('#more-wrap').innerHTML = state.offset < total ? '<button class="btn" type="button" id="more">Show more</button>' : '';
    $('#more')?.addEventListener('click', load);
  }
  results.addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) openOrder(tr.dataset.id, reload); });
  const reload = () => { state.offset = 0; return load(); };
  $$('.tab', view).forEach((b) => b.addEventListener('click', () => { state.status = b.dataset.status; $$('.tab', view).forEach((x) => x.setAttribute('aria-pressed', x === b)); reload(); }));
  $('#q').addEventListener('input', debounce((e) => { state.q = e.target.value.trim(); reload(); }));
  await load();
  if (params.get('open')) openOrder(params.get('open'), reload);
}

async function openOrder(id, onChange) {
  const { order: o } = await api(`/orders/${id}`);
  const d = drawer(`Order ${o.orderNumber}`);
  const wa = waNumber(o.phone);
  const choices = o.status === 'awaiting_payment' ? ['awaiting_payment', 'cancelled'] : ['paid', 'processing', 'shipped', 'delivered', 'cancelled'];
  d.body.innerHTML = `<form>
    ${errBox}
    <div class="card"><dl class="kv">
      <dt>Status</dt><dd>${pill(o.status, STATUS_LABEL[o.status])}</dd>
      <dt>Placed</dt><dd>${formatDate(o.createdAt, true)}</dd>
      ${o.paidAt ? `<dt>Paid</dt><dd>${formatDate(o.paidAt, true)}</dd>` : ''}
      <dt>Customer</dt><dd>${esc(o.customerName)}</dd>
      <dt>Phone</dt><dd><a href="tel:${esc(o.phone)}">${esc(o.phone)}</a>${wa ? ` &nbsp; <a href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</dd>
      <dt>Email</dt><dd><a href="mailto:${esc(o.email)}">${esc(o.email)}</a></dd>
      <dt>Deliver to</dt><dd>${esc(o.address)}<br>${esc(o.city)}, ${esc(o.state)}</dd>
      ${o.customerNote ? `<dt>Their note</dt><dd>${esc(o.customerNote)}</dd>` : ''}
    </dl></div>
    <div class="card"><h2>Items</h2>
      ${o.items.map((i) => `<div class="mini-line">${thumb(i.imageUrl)}<div>${esc(i.name)}<br><small class="muted">${i.variant ? esc(i.variant) + ', ' : ''}Qty ${i.quantity}</small></div><span>${money(i.price * i.quantity)}</span></div>`).join('')}
      <div class="totals"><div><span class="muted">Subtotal</span><span>${money(o.subtotal)}</span></div><div><span class="muted">Delivery</span><span>${o.deliveryFee ? money(o.deliveryFee) : 'Free'}</span></div><div class="grand"><span>Total</span><span>${money(o.total)}</span></div></div></div>
    <div class="card"><h2>Update order</h2>
      <div class="field"><label for="st">Status</label><select id="st" name="status">${choices.map((s) => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${STATUS_LABEL[s]}</option>`).join('')}</select>
        <span class="hint">${o.status === 'awaiting_payment' ? 'The customer hasn’t paid yet.' : 'The customer is emailed when you move an order to Being made, On its way or Delivered (if email is set up).'}</span></div>
      <div class="field"><label for="note">Your private note</label><textarea id="note" name="adminNote" maxlength="1000" placeholder="Courier, waybill number, anything to remember">${esc(o.adminNote)}</textarea></div>
      <div class="drawer-foot"><button class="btn primary" type="submit">Save changes</button></div></div></form>`;
  submitForm($('form', d.body), d.close, async (f) => {
    const status = f.get('status');
    if (status === 'cancelled' && o.status !== 'cancelled' && !confirm(o.status === 'awaiting_payment' ? 'Cancel this unpaid checkout?' : 'Cancel this order? The items go back into stock. Refunds are done from your Paystack dashboard.')) throw new Error('Nothing was changed');
    await api(`/orders/${id}`, { method: 'PATCH', body: { status, adminNote: f.get('adminNote') } });
    notify('Order updated');
    onChange?.();
  });
}

/* ---------------- products ---------------- */
async function products(view) {
  const [{ products: list }, { categories: cats }] = await Promise.all([api('/products?all=1&limit=100'), api('/categories')]);
  const draw = (q = '') => {
    const rows = list.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
    $('#rows').innerHTML = rows.length ? `<table><thead><tr><th>Product</th><th>Category</th><th class="num">Price</th><th class="num">Stock</th><th>Status</th></tr></thead><tbody>${rows.map((p) => `<tr data-id="${p.id}"><td><div class="cell-main">${thumb(p.images[0])}<div><b>${esc(p.name)}</b>${p.isBestSeller ? '<small>Best seller</small>' : ''}</div></div></td><td>${esc(p.categoryName || 'None')}</td><td class="num">${money(p.price)}</td><td class="num">${p.stock <= 2 ? pill('low', p.stock === 0 ? 'Sold out' : `${p.stock} left`) : p.stock}</td><td>${p.isActive ? pill('live', 'Live') : pill('hidden', 'Hidden')}</td></tr>`).join('')}</tbody></table>` : empty(list.length ? 'No match' : 'No products yet', list.length ? 'Try another word.' : 'Add your first product to start selling.');
  };
  view.innerHTML = `${header('Products', `${list.length} in your shop`, '<input class="search" id="q" type="search" placeholder="Search products" aria-label="Search products"><button class="btn primary" type="button" id="add">Add product</button>')}<div class="table-wrap" id="rows"></div>`;
  draw();
  $('#q').addEventListener('input', debounce((e) => draw(e.target.value.trim())));
  $('#add').addEventListener('click', () => productForm(null, cats));
  $('#rows').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) productForm(list.find((p) => p.id === +tr.dataset.id), cats); });
}

function productForm(p, cats) {
  const d = drawer(p ? 'Edit product' : 'Add product');
  d.body.innerHTML = `<form>${errBox}
    <div class="field"><label for="name">Name</label><input id="name" name="name" type="text" required maxlength="120" value="${esc(p?.name)}"></div>
    <div class="field"><span class="label">Photos</span><div id="pics"></div><span class="hint">The first photo is the main one. JPG, PNG or WebP, up to 6 MB each.</span></div>
    <div class="field"><label for="description">Description</label><textarea id="description" name="description" maxlength="5000">${esc(p?.description)}</textarea></div>
    <div class="row">
      <div class="field"><label for="price">Price (₦)</label><input id="price" name="price" type="number" min="0" step="1" required value="${p?.price ?? ''}"></div>
      <div class="field"><label for="was">Old price (₦)</label><input id="was" name="compareAtPrice" type="number" min="0" step="1" value="${p?.compareAtPrice ?? ''}"><span class="hint">Optional. Shows crossed out.</span></div>
    </div>
    <div class="row">
      <div class="field"><label for="stock">In stock</label><input id="stock" name="stock" type="number" min="0" step="1" required value="${p?.stock ?? 1}"></div>
      <div class="field"><label for="cat">Category</label><select id="cat" name="categoryId"><option value="">None</option>${cats.map((c) => `<option value="${c.id}" ${p?.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
    </div>
    <div class="row">
      <div class="field"><label for="vl">Choice name</label><input id="vl" name="variantLabel" type="text" maxlength="30" placeholder="Size or Colour" value="${esc(p?.variantLabel)}"></div>
      <div class="field"><label for="vv">Choices</label><input id="vv" name="variants" type="text" placeholder="Small, Medium, Large" value="${esc(p?.variants?.join(', '))}"><span class="hint">Separate with commas. Leave empty if there’s only one version.</span></div>
    </div>
    <div class="field"><label for="badge">Label on photo</label><input id="badge" name="badge" type="text" maxlength="20" placeholder="New, Handmade..." value="${esc(p?.badge)}"><span class="hint">“Only 2 left” and “Sold out” appear automatically.</span></div>
    <label class="check"><input type="checkbox" name="isBestSeller" ${p?.isBestSeller ? 'checked' : ''}> Show in Best sellers</label>
    <label class="check"><input type="checkbox" name="isActive" ${!p || p.isActive ? 'checked' : ''}> Visible in the shop</label>
    <div class="drawer-foot"><button class="btn primary" type="submit">${p ? 'Save changes' : 'Add product'}</button>${p ? '<button class="btn danger" type="button" id="del">Delete</button>' : ''}</div></form>`;
  const pics = imagePicker($('#pics', d.body), p?.images || []);
  const form = $('form', d.body);
  submitForm(form, d.close, async (f) => {
    const body = {
      name: f.get('name'), description: f.get('description'), price: f.get('price'), compareAtPrice: f.get('compareAtPrice'),
      stock: f.get('stock'), categoryId: f.get('categoryId'), variantLabel: f.get('variantLabel'), variants: f.get('variants'),
      badge: f.get('badge'), isBestSeller: f.has('isBestSeller'), isActive: f.has('isActive'), images: pics.get(),
    };
    await api(p ? `/products/${p.id}` : '/products', { method: p ? 'PUT' : 'POST', body });
    notify(p ? 'Product saved' : 'Product added');
    route();
  });
  $('#del', d.body)?.addEventListener('click', async () => {
    if (!confirm(`Delete “${p.name}”? Past orders keep their details. To just hide it, untick “Visible in the shop” instead.`)) return;
    try { await api(`/products/${p.id}`, { method: 'DELETE' }); d.close(); notify('Product deleted'); route(); } catch (e) { notify(e.message, true); }
  });
}

/* ---------------- categories ---------------- */
async function categories(view) {
  const { categories: list } = await api('/categories');
  view.innerHTML = `${header('Categories', 'These appear in the menu and the round icons under the header', '<button class="btn primary" type="button" id="add">Add category</button>')}
    <div class="table-wrap">${list.length ? `<table><thead><tr><th>Category</th><th class="num">Products</th><th class="num">Order</th></tr></thead><tbody>${list.map((c) => `<tr data-id="${c.id}"><td><div class="cell-main">${thumb(c.imageUrl)}<b>${esc(c.name)}</b></div></td><td class="num">${c.productCount}</td><td class="num">${c.sortOrder}</td></tr>`).join('')}</tbody></table>` : empty('No categories yet', 'Add one to organise your shop.')}</div>`;
  $('#add').addEventListener('click', () => categoryForm(null));
  $$('tr[data-id]', view).forEach((tr) => tr.addEventListener('click', () => categoryForm(list.find((c) => c.id === +tr.dataset.id))));
}

function categoryForm(c) {
  const d = drawer(c ? 'Edit category' : 'Add category');
  d.body.innerHTML = `<form>${errBox}
    <div class="field"><label for="name">Name</label><input id="name" name="name" type="text" required maxlength="60" value="${esc(c?.name)}"></div>
    <div class="field"><span class="label">Round icon photo</span><div id="pic"></div></div>
    <div class="field"><label for="so">Position</label><input id="so" name="sortOrder" type="number" min="0" value="${c?.sortOrder ?? 0}"><span class="hint">Smaller numbers come first.</span></div>
    <div class="drawer-foot"><button class="btn primary" type="submit">${c ? 'Save changes' : 'Add category'}</button>${c ? '<button class="btn danger" type="button" id="del">Delete</button>' : ''}</div></form>`;
  const pic = imagePicker($('#pic', d.body), c?.imageUrl ? [c.imageUrl] : [], { multiple: false });
  submitForm($('form', d.body), d.close, async (f) => {
    await api(c ? `/categories/${c.id}` : '/categories', { method: c ? 'PUT' : 'POST', body: { name: f.get('name'), sortOrder: f.get('sortOrder'), imageUrl: pic.get()[0] || '' } });
    notify('Category saved');
    route();
  });
  $('#del', d.body)?.addEventListener('click', async () => {
    if (!confirm(`Delete “${c.name}”? Its products stay in the shop without a category.`)) return;
    try { await api(`/categories/${c.id}`, { method: 'DELETE' }); d.close(); notify('Category deleted'); route(); } catch (e) { notify(e.message, true); }
  });
}

/* ---------------- custom requests ---------------- */
const REQ_STATUS = { new: 'New', in_talks: 'In talks', accepted: 'Accepted', done: 'Done', declined: 'Declined' };
async function requests(view) {
  const { requests: list } = await api('/custom-requests');
  view.innerHTML = `${header('Custom requests', 'Ideas sent from the Custom Orders page')}
    <div class="list">${list.length ? list.map((r) => `<article class="item-card" data-id="${r.id}">
      <div class="item-head"><div><b>${esc(r.name)}</b><br><small class="muted">${formatDate(r.createdAt)}${r.budget ? ` · Budget: ${esc(r.budget)}` : ''}</small></div>${pill(r.status, REQ_STATUS[r.status])}</div>
      <p>${esc(r.description)}</p>
      <p class="muted"><a href="tel:${esc(r.phone)}">${esc(r.phone)}</a> · <a href="https://wa.me/${waNumber(r.phone)}" target="_blank" rel="noopener">WhatsApp</a>${r.email ? ` · <a href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : ''}</p>
      <div class="row" style="margin-top:10px">
        <div class="field"><label>Status</label><select data-f="status">${Object.entries(REQ_STATUS).map(([v, l]) => `<option value="${v}" ${v === r.status ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>Private note</label><input type="text" data-f="adminNote" maxlength="1000" value="${esc(r.adminNote)}" placeholder="Quote, deadline..."></div>
      </div>
      <div class="actions"><button class="btn small primary" type="button" data-save>Save</button><button class="btn small danger" type="button" data-del>Delete</button></div></article>`).join('') : `<div class="table-wrap">${empty('No requests yet', 'When a customer sends one, it appears here.')}</div>`}</div>`;
  $$('.item-card', view).forEach((card) => {
    const id = card.dataset.id;
    $('[data-save]', card).addEventListener('click', async () => {
      try { await api(`/custom-requests/${id}`, { method: 'PATCH', body: { status: $('[data-f=status]', card).value, adminNote: $('[data-f=adminNote]', card).value } }); notify('Saved'); route(); } catch (e) { notify(e.message, true); }
    });
    $('[data-del]', card).addEventListener('click', async () => {
      if (!confirm('Delete this request?')) return;
      try { await api(`/custom-requests/${id}`, { method: 'DELETE' }); notify('Deleted'); route(); } catch (e) { notify(e.message, true); }
    });
  });
}

/* ---------------- journal ---------------- */
async function journal(view) {
  const { posts: list } = await api('/journal?all=1&limit=100');
  view.innerHTML = `${header('Journal', 'Stories shown on the homepage and the Journal page', '<button class="btn primary" type="button" id="add">Write a story</button>')}
    <div class="table-wrap">${list.length ? `<table><thead><tr><th>Story</th><th>Status</th><th>Published</th></tr></thead><tbody>${list.map((p) => `<tr data-id="${p.id}"><td><div class="cell-main">${thumb(p.coverUrl)}<div><b>${esc(p.title)}</b><small>${esc(p.excerpt)}</small></div></div></td><td>${p.isPublished ? pill('live', 'Published') : pill('hidden', 'Draft')}</td><td>${p.publishedAt ? formatDate(p.publishedAt) : ''}</td></tr>`).join('')}</tbody></table>` : empty('No stories yet', 'Write your first one.')}</div>`;
  $('#add').addEventListener('click', () => journalForm(null));
  $$('tr[data-id]', view).forEach((tr) => tr.addEventListener('click', () => journalForm(list.find((p) => p.id === +tr.dataset.id))));
}

function journalForm(p) {
  const d = drawer(p ? 'Edit story' : 'Write a story');
  d.body.innerHTML = `<form>${errBox}
    <div class="field"><label for="title">Title</label><input id="title" name="title" type="text" required maxlength="150" value="${esc(p?.title)}"></div>
    <div class="field"><span class="label">Cover photo</span><div id="pic"></div></div>
    <div class="field"><label for="excerpt">Short summary</label><textarea id="excerpt" name="excerpt" style="min-height:64px" maxlength="300">${esc(p?.excerpt)}</textarea><span class="hint">Shown on the story cards.</span></div>
    <div class="field"><label for="body">Story</label><textarea id="body" name="body" style="min-height:260px" maxlength="20000">${esc(p?.body)}</textarea><span class="hint">Leave a blank line between paragraphs. Start a line with “## ” to make a heading.</span></div>
    <label class="check"><input type="checkbox" name="isPublished" ${p?.isPublished ? 'checked' : ''}> Published (visible to everyone)</label>
    <div class="drawer-foot"><button class="btn primary" type="submit">${p ? 'Save changes' : 'Save story'}</button>${p ? `<span class="actions"><a class="btn" href="/journal-post.html?slug=${encodeURIComponent(p.slug)}" target="_blank" rel="noopener">Preview</a><button class="btn danger" type="button" id="del">Delete</button></span>` : ''}</div></form>`;
  const pic = imagePicker($('#pic', d.body), p?.coverUrl ? [p.coverUrl] : [], { multiple: false });
  submitForm($('form', d.body), d.close, async (f) => {
    await api(p ? `/journal/${p.id}` : '/journal', { method: p ? 'PUT' : 'POST', body: { title: f.get('title'), excerpt: f.get('excerpt'), body: f.get('body'), coverUrl: pic.get()[0] || '', isPublished: f.has('isPublished') } });
    notify('Story saved');
    route();
  });
  $('#del', d.body)?.addEventListener('click', async () => {
    if (!confirm(`Delete “${p.title}”?`)) return;
    try { await api(`/journal/${p.id}`, { method: 'DELETE' }); d.close(); notify('Story deleted'); route(); } catch (e) { notify(e.message, true); }
  });
}

/* ---------------- homepage banner slides ---------------- */
async function homepage(view) {
  const { slides } = await api('/hero');
  view.innerHTML = `${header('Homepage', 'The big banner at the top of the store. Slides rotate automatically.', '<button class="btn primary" type="button" id="add">Add slide</button>')}
    <div class="table-wrap">${slides.length ? `<table><thead><tr><th>Slide</th><th>Button</th><th class="num">Order</th></tr></thead><tbody>${slides.map((s) => `<tr data-id="${s.id}"><td><div class="cell-main">${thumb(s.imageUrl)}<div><b>${esc(s.headline)}</b><small>${esc(s.subtext)}</small></div></div></td><td>${esc(s.buttonText)}</td><td class="num">${s.sortOrder}</td></tr>`).join('')}</tbody></table>` : empty('No slides yet', 'Add one, or the store shows a plain teal banner.')}</div>`;
  $('#add').addEventListener('click', () => slideForm(null));
  $$('tr[data-id]', view).forEach((tr) => tr.addEventListener('click', () => slideForm(slides.find((s) => s.id === +tr.dataset.id))));
}

function slideForm(s) {
  const d = drawer(s ? 'Edit slide' : 'Add slide');
  d.body.innerHTML = `<form>${errBox}
    <div class="field"><span class="label">Photo</span><div id="pic"></div><span class="hint">Wide photos work best (about 1600 x 700). Keep the left side calm, the text sits there.</span></div>
    <div class="field"><label for="h">Headline</label><input id="h" name="headline" type="text" required maxlength="120" value="${esc(s?.headline)}"></div>
    <div class="field"><label for="t">Sentence under it</label><textarea id="t" name="subtext" style="min-height:64px" maxlength="220">${esc(s?.subtext)}</textarea></div>
    <div class="row">
      <div class="field"><label for="bt">Button text</label><input id="bt" name="buttonText" type="text" maxlength="30" value="${esc(s?.buttonText || 'Shop the collection')}"></div>
      <div class="field"><label for="bl">Button goes to</label><input id="bl" name="buttonLink" type="text" value="${esc(s?.buttonLink || '/shop.html')}"><span class="hint">For example /shop.html or /custom-order.html</span></div>
    </div>
    <div class="field"><label for="so">Position</label><input id="so" name="sortOrder" type="number" min="0" value="${s?.sortOrder ?? 0}"></div>
    <div class="drawer-foot"><button class="btn primary" type="submit">${s ? 'Save changes' : 'Add slide'}</button>${s ? '<button class="btn danger" type="button" id="del">Delete</button>' : ''}</div></form>`;
  const pic = imagePicker($('#pic', d.body), s?.imageUrl ? [s.imageUrl] : [], { multiple: false });
  submitForm($('form', d.body), d.close, async (f) => {
    await api(s ? `/hero/${s.id}` : '/hero', { method: s ? 'PUT' : 'POST', body: { imageUrl: pic.get()[0] || '', headline: f.get('headline'), subtext: f.get('subtext'), buttonText: f.get('buttonText'), buttonLink: f.get('buttonLink'), sortOrder: f.get('sortOrder') } });
    notify('Slide saved');
    route();
  });
  $('#del', d.body)?.addEventListener('click', async () => {
    if (!confirm('Delete this slide?')) return;
    try { await api(`/hero/${s.id}`, { method: 'DELETE' }); d.close(); notify('Slide deleted'); route(); } catch (e) { notify(e.message, true); }
  });
}

/* ---------------- settings ---------------- */
async function settings(view) {
  const { settings: s } = await api('/settings');
  view.innerHTML = `${header('Settings')}
    <div class="cols">
      <form class="card" id="store">${errBox}
        <h2>Store</h2>
        <div class="field"><label for="a">Announcement bar</label><input id="a" name="announcement" type="text" maxlength="200" value="${esc(s.announcement)}"><span class="hint">The thin teal strip above the header. Leave empty to hide it.</span></div>
        <div class="row">
          <div class="field"><label for="df">Delivery fee (₦)</label><input id="df" name="deliveryFee" type="number" min="0" step="1" required value="${s.deliveryFee}"><span class="hint">One flat fee for every order.</span></div>
          <div class="field"><label for="ft">Free delivery over (₦)</label><input id="ft" name="freeDeliveryThreshold" type="number" min="0" step="1" required value="${s.freeDeliveryThreshold}"><span class="hint">Set 0 to turn free delivery off.</span></div>
        </div>
        <div class="field"><label for="fs">Free delivery states</label><input id="fs" name="freeDeliveryStates" type="text" value="${esc(s.freeDeliveryStates)}"><span class="hint">Separate with commas, for example Lagos, Abuja.</span></div>
        <div class="row">
          <div class="field"><label for="w">WhatsApp number</label><input id="w" name="whatsappNumber" type="tel" value="${esc(s.whatsappNumber)}"><span class="hint">With country code, for example 2348012345678.</span></div>
          <div class="field"><label for="ig">Instagram handle</label><input id="ig" name="instagramHandle" type="text" value="${esc(s.instagramHandle)}"></div>
        </div>
        <div class="field"><label for="ce">Contact email</label><input id="ce" name="contactEmail" type="email" value="${esc(s.contactEmail)}"><span class="hint">Shown in the store footer.</span></div>
        <button class="btn primary" type="submit">Save settings</button>
      </form>
      <form class="card" id="pw">${errBox}
        <h2>Change password</h2>
        <div class="field"><label for="cp">Current password</label><input id="cp" name="currentPassword" type="password" autocomplete="current-password" required></div>
        <div class="field"><label for="np">New password</label><input id="np" name="newPassword" type="password" autocomplete="new-password" minlength="8" required><span class="hint">At least 8 characters.</span></div>
        <button class="btn primary" type="submit">Change password</button>
      </form>
    </div>`;
  const wire = (form, action, message) => form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('.msg', form);
    err.hidden = true;
    try { await action(Object.fromEntries(new FormData(form))); notify(message); if (form.id === 'pw') form.reset(); } catch (error) { err.textContent = error.message; err.hidden = false; }
  });
  wire($('#store'), (body) => api('/settings', { method: 'PUT', body }), 'Settings saved');
  wire($('#pw'), (body) => api('/auth/change-password', { method: 'POST', body }), 'Password changed');
}

/* ---------------- start ---------------- */
try {
  await api('/auth/me');
  showApp();
} catch {
  showLogin();
}
