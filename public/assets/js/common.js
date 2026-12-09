import { esc, money } from './format.js';
export { esc, money };

/* ---------------- API ---------------- */
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch('/api' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Please try again.'), { status: res.status });
  return data;
}

let settingsPromise;
export const getSettings = () => (settingsPromise ??= api('/settings'));
let categoriesPromise;
export const getCategories = () => (categoriesPromise ??= api('/categories').then((d) => d.categories));

/* ---------------- icons ---------------- */
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  heart: '<path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.8 4.5 7 4.5c2 0 3.7 1.1 5 3 1.3-1.9 3-3 5-3 3.2 0 5.4 3.1 4.2 6.6-1.7 4.8-9.2 9.4-9.2 9.4z"/>',
  bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z"/>',
  yarn: '<circle cx="12" cy="12" r="8"/><path d="M5 9c4 1 9 1 14 0M4.5 13c5 1.5 10 1.5 15 0M8 19c1-4 1-9 0-14"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3z"/><path d="m9 12 2 2 4-4"/>',
  truck: '<path d="M2 6h11v10H2z"/><path d="M13 9h4l4 4v3h-8"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  returns: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
  whatsapp: '<path d="M3 21l1.6-5A8.5 8.5 0 1 1 8 19.4L3 21z"/><path d="M9 9c0 3 3 6 6 6l1-2-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2-1.5.5z"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  needle: '<path d="M4 20 18 6a2.5 2.5 0 0 0-3.5-3.5L3 14"/><path d="M3 14l-1 7 7-1"/>',
  package: '<path d="M3 8l9-5 9 5v8l-9 5-9-5V8z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
};
export const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;

/* ---------------- cart + wishlist (browser storage, with in-memory fallback) ---------------- */
const memory = {};
const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return memory[key] || [];
  }
};
const write = (key, value) => {
  memory[key] = value;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* private mode: keep the in-memory copy */ }
  window.dispatchEvent(new Event('rb:store'));
};

export const cart = {
  items: () => read('rb_cart'),
  count: () => read('rb_cart').reduce((n, i) => n + i.quantity, 0),
  add(productId, variant = '', quantity = 1) {
    const items = read('rb_cart');
    const found = items.find((i) => i.productId === productId && i.variant === variant);
    if (found) found.quantity = Math.min(found.quantity + quantity, 20);
    else items.push({ productId, variant, quantity });
    write('rb_cart', items);
  },
  setQty(productId, variant, quantity) {
    const items = read('rb_cart').map((i) => (i.productId === productId && i.variant === variant ? { ...i, quantity } : i));
    write('rb_cart', items.filter((i) => i.quantity > 0));
  },
  remove: (productId, variant) => write('rb_cart', read('rb_cart').filter((i) => !(i.productId === productId && i.variant === variant))),
  clear: () => write('rb_cart', []),
};

export const wishlist = {
  ids: () => read('rb_wishlist'),
  has: (id) => read('rb_wishlist').includes(id),
  toggle(id) {
    const ids = read('rb_wishlist');
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    write('rb_wishlist', next);
    return next.includes(id);
  },
};

/** Fresh product data for the bag. Drops items that are gone and trims quantities to stock. */
export async function loadCartLines() {
  const items = cart.items();
  const notices = [];
  if (!items.length) return { lines: [], notices, subtotal: 0 };
  const { products } = await api(`/products?ids=${[...new Set(items.map((i) => i.productId))].join(',')}`);
  const byId = new Map(products.map((p) => [p.id, p]));
  const lines = [];
  for (const item of items) {
    const p = byId.get(item.productId);
    if (!p || p.stock === 0) {
      cart.remove(item.productId, item.variant);
      notices.push(`${p ? p.name : 'An item'} is no longer available and was removed from your bag.`);
      continue;
    }
    let quantity = item.quantity;
    if (quantity > p.stock) {
      quantity = p.stock;
      cart.setQty(item.productId, item.variant, quantity);
      notices.push(`Only ${p.stock} left of ${p.name}, so we updated your quantity.`);
    }
    lines.push({ product: p, variant: item.variant, quantity, total: p.price * quantity });
  }
  return { lines, notices, subtotal: lines.reduce((n, l) => n + l.total, 0) };
}

/** Same rule the server applies. The server always recalculates; this is only for display. */
export function deliveryFor(subtotal, state, s) {
  const free = String(s.freeDeliveryStates || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  const inFree = free.some((f) => String(state).toLowerCase().includes(f));
  return s.freeDeliveryThreshold > 0 && subtotal >= s.freeDeliveryThreshold && inFree ? 0 : s.deliveryFee;
}

/* ---------------- shared bits ---------------- */
export const imgOf = (p) => p.images?.[0] || '/img/placeholder.svg';
export const productUrl = (p) => `/product.html?slug=${encodeURIComponent(p.slug)}`;
export const waLink = (number, text = '') =>
  `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
export const setTitle = (t) => (document.title = t ? `${t} | RB Handmade` : 'RB Handmade');

export function productCard(p) {
  const tag = p.stock === 0 ? ['out', 'Sold out'] : p.stock <= 3 ? ['low', `Only ${p.stock} left`] : p.badge ? ['', p.badge] : null;
  return `<article class="card">
    <div class="card-media">
      <a href="${productUrl(p)}" tabindex="-1" aria-hidden="true"><img src="${esc(imgOf(p))}" alt="" loading="lazy" width="400" height="500"></a>
      ${tag ? `<span class="tag ${tag[0]}">${esc(tag[1])}</span>` : ''}
      <button class="wish" type="button" data-id="${p.id}" aria-pressed="${wishlist.has(p.id)}" aria-label="Save ${esc(p.name)} to your wishlist">${icon('heart')}</button>
    </div>
    <div class="card-body">
      <h3><a href="${productUrl(p)}">${esc(p.name)}</a></h3>
      <div class="price">${money(p.price)}${p.compareAtPrice ? `<s>${money(p.compareAtPrice)}</s>` : ''}</div>
    </div>
  </article>`;
}

export function railSection({ id, title, sub, products, href }) {
  return `<section class="section" aria-labelledby="${id}-h">
    <div class="section-head">
      <div><h2 id="${id}-h">${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>
      <div class="arrows">
        <button class="arrow" type="button" data-rail="${id}" data-dir="-1" aria-label="Previous">${icon('left')}</button>
        <button class="arrow" type="button" data-rail="${id}" data-dir="1" aria-label="Next">${icon('right')}</button>
      </div>
    </div>
    <div class="rail" id="${id}" tabindex="-1">${products.map(productCard).join('')}</div>
    ${href ? `<p class="more"><a class="btn btn-outline" href="${href}">See everything</a></p>` : ''}
  </section>`;
}

let toastTimer;
export function toast(message, link) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.innerHTML = `<span>${esc(message)}</span>${link ? `<a href="${link.href}">${esc(link.label)}</a>` : ''}`;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
}

/* ---------------- header + footer ---------------- */
const STRIP_CUSTOM = `<a class="strip-item" href="/custom-order.html"><span class="thumb dashed">${icon('sparkle')}</span>Custom Orders</a>`;

function renderHeader() {
  const host = document.getElementById('site-header');
  if (!host) return;
  host.innerHTML = `
    <div class="announce" id="announce">Free delivery in Lagos and Abuja on orders over ₦50,000</div>
    <header class="site-header">
      <div class="wrap header-row">
        <a class="logo" href="/" aria-label="RB Handmade home"><span class="logo-mark">RB</span><span class="logo-word">RB Handmade</span></a>
        <form class="search" action="/shop.html" role="search">
          <label class="search-cat"><span class="sr-only">Category</span><select name="category" id="search-cat"><option value="">All categories</option></select>${icon('down')}</label>
          <input type="search" name="q" placeholder="Search throws, cardigans, pillow cases..." aria-label="Search products" autocomplete="off">
          <button type="submit" aria-label="Search">${icon('search')}</button>
        </form>
        <nav class="header-actions" aria-label="Account and bag">
          <a class="icon-link" href="/track.html" aria-label="Track your order">${icon('user')}</a>
          <a class="icon-link" href="/wishlist.html" aria-label="Wishlist">${icon('heart')}<span class="badge" data-wish-count></span></a>
          <a class="icon-link" href="/cart.html" aria-label="Shopping bag">${icon('bag')}<span class="badge" data-cart-count></span></a>
        </nav>
      </div>
    </header>
    ${document.body.hasAttribute('data-strip') ? '<div class="strip"><nav class="wrap strip-row" id="strip" aria-label="Shop by category"></nav></div>' : ''}`;
}

function renderFooter() {
  const host = document.getElementById('site-footer');
  if (!host) return;
  host.innerHTML = `
    <footer class="footer"><div class="wrap">
      <div class="footer-grid">
        <div>
          <a class="logo" href="/"><span class="logo-mark">RB</span><span class="logo-word">RB Handmade</span></a>
          <p>Throws, pillow cases, cardigans and everyday pieces, crocheted by hand in Nigeria.</p>
        </div>
        <div><h3>Shop</h3><ul id="foot-cats"><li><a href="/shop.html">All products</a></li></ul></div>
        <div><h3>Help</h3><ul>
          <li><a href="/track.html">Track your order</a></li>
          <li><a href="/custom-order.html">Custom orders</a></li>
          <li><a href="/help.html">Delivery and returns</a></li>
          <li><a href="/journal.html">Journal</a></li>
        </ul></div>
        <div><h3>Talk to us</h3><ul id="foot-contact"></ul></div>
      </div>
      <div class="footer-base"><span>© ${new Date().getFullYear()} RB Handmade</span><span>Payments are processed securely by Paystack</span></div>
    </div></footer>`;
}

function updateBadges() {
  document.querySelectorAll('[data-cart-count]').forEach((el) => (el.textContent = cart.count() || ''));
  document.querySelectorAll('[data-wish-count]').forEach((el) => (el.textContent = wishlist.ids().length || ''));
}

async function hydrateChrome() {
  try {
    const [{ settings }, categories] = await Promise.all([getSettings(), getCategories()]);
    const announce = document.getElementById('announce');
    if (announce) {
      if (settings.announcement) announce.textContent = settings.announcement;
      else announce.hidden = true;
    }
    const select = document.getElementById('search-cat');
    if (select) {
      select.insertAdjacentHTML('beforeend', categories.map((c) => `<option value="${esc(c.slug)}">${esc(c.name)}</option>`).join(''));
      select.value = new URLSearchParams(location.search).get('category') || '';
    }
    const strip = document.getElementById('strip');
    if (strip) {
      strip.innerHTML =
        categories
          .map((c) => `<a class="strip-item" href="/shop.html?category=${encodeURIComponent(c.slug)}"><span class="thumb"><img src="${esc(c.imageUrl || '/img/placeholder.svg')}" alt="" width="60" height="60" loading="lazy"></span>${esc(c.name)}</a>`)
          .join('') + STRIP_CUSTOM;
    }
    const footCats = document.getElementById('foot-cats');
    if (footCats) footCats.insertAdjacentHTML('beforeend', categories.map((c) => `<li><a href="/shop.html?category=${encodeURIComponent(c.slug)}">${esc(c.name)}</a></li>`).join(''));
    const contact = document.getElementById('foot-contact');
    if (contact) {
      contact.innerHTML = [
        settings.whatsappNumber && `<li><a href="${waLink(settings.whatsappNumber, 'Hello RB Handmade')}" rel="noopener">WhatsApp us</a></li>`,
        settings.contactEmail && `<li><a href="mailto:${esc(settings.contactEmail)}">${esc(settings.contactEmail)}</a></li>`,
        settings.instagramHandle && `<li><a href="https://instagram.com/${encodeURIComponent(settings.instagramHandle)}" rel="noopener">@${esc(settings.instagramHandle)}</a></li>`,
      ].filter(Boolean).join('');
    }
  } catch { /* the page itself shows its own error if the API is down */ }
}

renderHeader();
renderFooter();
updateBadges();
hydrateChrome();
window.addEventListener('rb:store', updateBadges);
window.addEventListener('storage', updateBadges);

// One delegated handler for every wishlist heart and every carousel arrow on the page.
document.addEventListener('click', (e) => {
  const wish = e.target.closest('.wish[data-id]');
  if (wish) {
    e.preventDefault();
    const on = wishlist.toggle(Number(wish.dataset.id));
    document.querySelectorAll(`.wish[data-id="${wish.dataset.id}"]`).forEach((b) => b.setAttribute('aria-pressed', on));
    toast(on ? 'Saved to your wishlist' : 'Removed from your wishlist', on ? { href: '/wishlist.html', label: 'View' } : null);
    return;
  }
  const arrow = e.target.closest('.arrow[data-rail]');
  if (arrow) {
    const rail = document.getElementById(arrow.dataset.rail);
    rail?.scrollBy({ left: Number(arrow.dataset.dir) * rail.clientWidth * 0.9, behavior: 'smooth' });
  }
});
