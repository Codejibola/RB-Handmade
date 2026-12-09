import { api, esc, productCard, setTitle, wishlist } from './common.js';

const app = document.getElementById('app');
setTitle('Wishlist');

async function render() {
  const ids = wishlist.ids();
  if (!ids.length) {
    app.innerHTML = `<h1 class="page-title">Wishlist</h1><div class="empty"><h2>Nothing saved yet</h2><p>Tap the heart on any piece to keep it here.</p><a class="btn btn-primary" href="/shop.html">Browse the shop</a></div>`;
    return;
  }
  const { products } = await api(`/products?ids=${ids.join(',')}`);
  app.innerHTML = `<h1 class="page-title">Wishlist</h1><p class="page-sub">Saved on this device.</p><div class="grid" style="margin-top:24px">${products.map(productCard).join('')}</div>`;
}

try {
  await render();
} catch (err) {
  app.innerHTML = `<div class="error" role="alert">${esc(err.message)}</div>`;
}
