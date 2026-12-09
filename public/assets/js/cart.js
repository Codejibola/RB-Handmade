import { cart, esc, getSettings, icon, imgOf, loadCartLines, money, productUrl, setTitle } from './common.js';

const app = document.getElementById('app');
setTitle('Your bag');

async function render() {
  const { lines, notices, subtotal } = await loadCartLines();
  const { settings } = await getSettings();

  if (!lines.length) {
    app.innerHTML = `${notices.map((n) => `<div class="notice">${esc(n)}</div>`).join('')}
      <div class="empty"><h2>Your bag is empty</h2><p>When you add a piece, it will wait for you here.</p><a class="btn btn-primary" href="/shop.html">Browse the shop</a></div>`;
    return;
  }

  const freeLine = settings.freeDeliveryThreshold
    ? `Free delivery to ${settings.freeDeliveryStates.split(',').map((s) => s.trim()).join(' and ')} on orders over ${money(settings.freeDeliveryThreshold)}.`
    : '';

  app.innerHTML = `
    <h1 class="page-title">Your bag</h1>
    <div class="two-col">
      <div>
        ${notices.map((n) => `<div class="notice" role="status">${esc(n)}</div>`).join('')}
        <div class="panel">
          ${lines.map((l) => `
            <div class="line">
              <a class="line-img" href="${productUrl(l.product)}"><img src="${esc(imgOf(l.product))}" alt=""></a>
              <div>
                <h3><a href="${productUrl(l.product)}">${esc(l.product.name)}</a></h3>
                ${l.variant ? `<small>${esc(l.product.variantLabel)}: ${esc(l.variant)}</small>` : ''}
                <small>${money(l.product.price)} each</small>
                <div class="controls">
                  <div class="stepper" role="group" aria-label="Quantity for ${esc(l.product.name)}">
                    <button type="button" data-act="dec" data-id="${l.product.id}" data-v="${esc(l.variant)}" aria-label="Fewer">${icon('minus')}</button>
                    <output>${l.quantity}</output>
                    <button type="button" data-act="inc" data-id="${l.product.id}" data-v="${esc(l.variant)}" aria-label="More" ${l.quantity >= l.product.stock ? 'disabled' : ''}>${icon('plus')}</button>
                  </div>
                  <button class="link-btn" type="button" data-act="remove" data-id="${l.product.id}" data-v="${esc(l.variant)}">Remove</button>
                </div>
              </div>
              <div class="line-total">${money(l.total)}</div>
            </div>`).join('')}
        </div>
      </div>
      <aside class="panel summary" aria-label="Order summary">
        <h2>Summary</h2>
        <div class="sum-row"><span>Subtotal</span><span>${money(subtotal)}</span></div>
        <div class="sum-row"><span class="muted">Delivery</span><span class="muted">${money(settings.deliveryFee)} flat, set at checkout</span></div>
        ${freeLine ? `<p class="fine">${esc(freeLine)}</p>` : ''}
        <a class="btn btn-primary btn-block" style="margin-top:16px" href="/checkout.html">Go to checkout</a>
        <a class="btn btn-outline btn-block" style="margin-top:10px" href="/shop.html">Keep shopping</a>
      </aside>
    </div>`;
}

app.addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const id = Number(b.dataset.id);
  const v = b.dataset.v;
  const item = cart.items().find((i) => i.productId === id && i.variant === v);
  if (!item) return;
  if (b.dataset.act === 'remove') cart.remove(id, v);
  if (b.dataset.act === 'inc') cart.setQty(id, v, item.quantity + 1);
  if (b.dataset.act === 'dec') cart.setQty(id, v, item.quantity - 1);
  await render();
});

try {
  await render();
} catch (err) {
  app.innerHTML = `<div class="error" role="alert">${esc(err.message)}</div>`;
}
