import { api, cart, deliveryFor, esc, getSettings, imgOf, loadCartLines, money, setTitle } from './common.js';

const app = document.getElementById('app');
setTitle('Checkout');

try {
  const [{ lines, notices, subtotal }, { settings, states }] = await Promise.all([loadCartLines(), getSettings()]);

  if (!lines.length) {
    app.innerHTML = `<div class="empty"><h2>Your bag is empty</h2><p>Add something you love, then come back to check out.</p><a class="btn btn-primary" href="/shop.html">Browse the shop</a></div>`;
  } else {
    app.innerHTML = `
      <h1 class="page-title">Checkout</h1>
      <p class="page-sub">No account needed. You’ll pay securely on Paystack in the next step.</p>
      <form class="two-col" id="form" novalidate>
        <div class="panel form">
          ${notices.map((n) => `<div class="notice" role="status">${esc(n)}</div>`).join('')}
          <h2>Your details</h2>
          <div class="form-row">
            <label>Full name<input name="name" autocomplete="name" required maxlength="100"></label>
            <label>Phone number<input name="phone" type="tel" autocomplete="tel" required inputmode="tel" maxlength="30"></label>
          </div>
          <label>Email<small>We send your receipt and updates here</small><input name="email" type="email" autocomplete="email" required maxlength="160"></label>
          <h2 style="margin-top:8px">Delivery address</h2>
          <label>Street address<input name="address" autocomplete="street-address" required maxlength="250"></label>
          <div class="form-row">
            <label>City or area<input name="city" autocomplete="address-level2" required maxlength="80"></label>
            <label>State<select name="state" autocomplete="address-level1" required><option value="">Choose a state</option>${states.map((s) => `<option>${esc(s)}</option>`).join('')}</select></label>
          </div>
          <label>Note for us <small>Optional. Colour questions, gate codes, best time to call.</small><textarea name="note" maxlength="500" style="min-height:80px"></textarea></label>
          <div class="error" id="err" role="alert" hidden></div>
        </div>
        <aside class="panel summary" aria-label="Order summary">
          <h2>Order summary</h2>
          ${lines.map((l) => `<div class="mini"><div class="line-img"><img src="${esc(imgOf(l.product))}" alt=""></div><div>${esc(l.product.name)}<small>${l.variant ? esc(l.variant) + ', ' : ''}Qty ${l.quantity}</small></div><span>${money(l.total)}</span></div>`).join('')}
          <div style="margin-top:10px">
            <div class="sum-row"><span>Subtotal</span><span>${money(subtotal)}</span></div>
            <div class="sum-row"><span>Delivery</span><span id="fee">Choose a state</span></div>
            <div class="sum-row total"><span>Total</span><span id="total">${money(subtotal)}</span></div>
          </div>
          <button class="btn btn-primary btn-block" id="pay" type="submit" style="margin-top:16px">Pay with Paystack</button>
          <p class="fine">You’ll be taken to Paystack to pay by card, bank transfer or USSD. Your card details never touch our site.</p>
        </aside>
      </form>`;

    const form = document.getElementById('form');
    const err = document.getElementById('err');
    const pay = document.getElementById('pay');
    const feeEl = document.getElementById('fee');
    const totalEl = document.getElementById('total');
    const showErr = (m) => { err.textContent = m; err.hidden = !m; if (m) err.scrollIntoView({ block: 'center', behavior: 'smooth' }); };

    form.state.addEventListener('change', () => {
      if (!form.state.value) {
        feeEl.textContent = 'Choose a state';
        totalEl.textContent = money(subtotal);
        pay.textContent = 'Pay with Paystack';
        return;
      }
      const fee = deliveryFor(subtotal, form.state.value, settings);
      feeEl.textContent = fee === 0 ? 'Free' : money(fee);
      totalEl.textContent = money(subtotal + fee);
      pay.textContent = `Pay ${money(subtotal + fee)} with Paystack`;
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      showErr('');
      if (!form.reportValidity()) return;
      pay.disabled = true;
      pay.textContent = 'Taking you to Paystack...';
      const f = new FormData(form);
      try {
        const { authorizationUrl } = await api('/orders/checkout', {
          method: 'POST',
          body: {
            customer: Object.fromEntries(['name', 'email', 'phone', 'address', 'city', 'state', 'note'].map((k) => [k, f.get(k)])),
            items: cart.items().map((i) => ({ productId: i.productId, quantity: i.quantity, variant: i.variant })),
          },
        });
        location.href = authorizationUrl;
      } catch (error) {
        showErr(error.message);
        pay.disabled = false;
        form.state.dispatchEvent(new Event('change'));
      }
    });
  }
} catch (err) {
  app.innerHTML = `<div class="error" role="alert">${esc(err.message)}</div>`;
}
