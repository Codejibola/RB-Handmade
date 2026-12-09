import { api, cart, esc, getSettings, icon, imgOf, money, productCard, setTitle, toast, waLink, wishlist } from './common.js';

const app = document.getElementById('app');
const slug = new URLSearchParams(location.search).get('slug');

function notFound(message = 'We couldn’t find that piece') {
  app.innerHTML = `<div class="empty"><h2>${esc(message)}</h2><p>It may have sold out or moved. Have a look at what’s available.</p><a class="btn btn-primary" href="/shop.html">Browse the shop</a></div>`;
}

if (!slug) notFound();
else {
  try {
    const [{ product: p }, { settings }] = await Promise.all([api(`/products/${encodeURIComponent(slug)}`), getSettings()]);
    setTitle(p.name);
    document.querySelector('meta[name="description"]')?.setAttribute('content', p.description.slice(0, 150));

    const images = p.images.length ? p.images : ['/img/placeholder.svg'];
    let variant = p.variants.length === 1 ? p.variants[0] : '';
    let qty = 1;
    const soldOut = p.stock === 0;

    app.innerHTML = `
      <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/shop.html">Shop</a>${p.categoryName ? ` / <a href="/shop.html?category=${encodeURIComponent(p.categorySlug)}">${esc(p.categoryName)}</a>` : ''}</nav>
      <div class="pdp">
        <div>
          <div class="gallery-main"><img id="main-img" src="${esc(images[0])}" alt="${esc(p.name)}"></div>
          ${images.length > 1 ? `<div class="thumbs">${images.map((src, i) => `<button type="button" data-i="${i}" aria-label="Show photo ${i + 1}" aria-current="${i === 0}"><img src="${esc(src)}" alt=""></button>`).join('')}</div>` : ''}
        </div>
        <div>
          <h1>${esc(p.name)}</h1>
          <div class="price">${money(p.price)}${p.compareAtPrice ? `<s>${money(p.compareAtPrice)}</s>` : ''}</div>
          <p class="lede">${esc(p.description)}</p>
          ${p.variants.length ? `<div class="field"><span class="label" id="v-label">${esc(p.variantLabel || 'Option')}</span><div class="options" role="group" aria-labelledby="v-label">${p.variants.map((v) => `<button class="option" type="button" data-v="${esc(v)}" aria-pressed="${v === variant}">${esc(v)}</button>`).join('')}</div></div>` : ''}
          ${soldOut ? '' : `<div class="field"><span class="label" id="q-label">Quantity</span>
            <div class="stepper" role="group" aria-labelledby="q-label"><button type="button" id="q-minus" aria-label="Fewer">${icon('minus')}</button><output id="q-val" aria-live="polite">1</output><button type="button" id="q-plus" aria-label="More">${icon('plus')}</button></div></div>`}
          <div class="error" id="err" role="alert" hidden style="margin-top:16px"></div>
          ${p.stock > 0 && p.stock <= 3 ? `<p class="stock-note">Only ${p.stock} left.</p>` : ''}
          <div class="buy-row">
            <button class="btn btn-primary" type="button" id="add" ${soldOut ? 'disabled' : ''}>${soldOut ? 'Sold out' : 'Add to bag'}</button>
            <button class="btn btn-outline btn-icon" type="button" id="wish" aria-pressed="${wishlist.has(p.id)}" aria-label="Save to wishlist">${icon('heart')}</button>
          </div>
          <ul class="meta-list">
            <li>${icon('truck')}<span>Flat delivery of ${money(settings.deliveryFee)} nationwide.${settings.freeDeliveryThreshold ? ` Free on orders over ${money(settings.freeDeliveryThreshold)} to ${esc(settings.freeDeliveryStates.split(',').map((s) => s.trim()).join(' and '))}.` : ''}</span></li>
            <li>${icon('returns')}<span>Returns within 7 days. <a href="/help.html">How returns work</a></span></li>
            ${settings.whatsappNumber ? `<li>${icon('whatsapp')}<span>Questions about this piece? <a href="${waLink(settings.whatsappNumber, `Hello RB Handmade, I have a question about "${p.name}".`)}" rel="noopener">Ask on WhatsApp</a></span></li>` : ''}
          </ul>
        </div>
      </div>
      <div id="related"></div>`;

    const err = document.getElementById('err');
    const showErr = (m) => { err.textContent = m; err.hidden = !m; };

    app.querySelectorAll('.thumbs button').forEach((b) =>
      b.addEventListener('click', () => {
        document.getElementById('main-img').src = images[b.dataset.i];
        app.querySelectorAll('.thumbs button').forEach((x) => x.setAttribute('aria-current', x === b));
      })
    );
    app.querySelectorAll('.option').forEach((b) =>
      b.addEventListener('click', () => {
        variant = b.dataset.v;
        app.querySelectorAll('.option').forEach((x) => x.setAttribute('aria-pressed', x === b));
        showErr('');
      })
    );
    const qVal = document.getElementById('q-val');
    document.getElementById('q-minus')?.addEventListener('click', () => { qty = Math.max(1, qty - 1); qVal.textContent = qty; });
    document.getElementById('q-plus')?.addEventListener('click', () => { qty = Math.min(p.stock, 20, qty + 1); qVal.textContent = qty; });

    document.getElementById('add').addEventListener('click', () => {
      if (p.variants.length && !variant) return showErr(`Choose a ${(p.variantLabel || 'option').toLowerCase()} first.`);
      cart.add(p.id, variant, qty);
      showErr('');
      toast(`${p.name} added to your bag`, { href: '/cart.html', label: 'View bag' });
    });
    const wishBtn = document.getElementById('wish');
    wishBtn.addEventListener('click', () => {
      const on = wishlist.toggle(p.id);
      wishBtn.setAttribute('aria-pressed', on);
      toast(on ? 'Saved to your wishlist' : 'Removed from your wishlist');
    });

    if (p.categorySlug) {
      const { products } = await api(`/products?category=${encodeURIComponent(p.categorySlug)}&limit=5`);
      const related = products.filter((x) => x.id !== p.id).slice(0, 4);
      if (related.length) {
        document.getElementById('related').innerHTML = `<section class="section"><div class="section-head"><h2>You may also like</h2></div><div class="grid">${related.map(productCard).join('')}</div></section>`;
      }
    }
  } catch (e) {
    notFound(e.status === 404 ? undefined : e.message);
  }
}
