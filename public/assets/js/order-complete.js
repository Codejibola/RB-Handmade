import { api, cart, esc, getSettings, icon, money, setTitle, waLink } from './common.js';

const app = document.getElementById('app');
setTitle('Order status');

// Paystack sends the customer back with ?reference=...&trxref=...
const params = new URLSearchParams(location.search);
const reference = params.get('reference') || params.get('trxref');

const problem = (title, text) => {
  app.innerHTML = `<div class="empty"><h2>${esc(title)}</h2><p>${esc(text)}</p>
    <a class="btn btn-primary" href="/cart.html">Back to your bag</a></div>`;
};

if (!reference) {
  problem('We couldn’t find your payment', 'Open this page from the link Paystack sends you after paying.');
} else {
  app.innerHTML = '<div class="empty"><h2>Confirming your payment</h2><p>This takes a few seconds. Please don’t close this page.</p></div>';
  try {
    const [result, { settings }] = await Promise.all([api(`/payments/verify/${encodeURIComponent(reference)}`), getSettings()]);
    if (result.status === 'paid') {
      cart.clear();
      app.innerHTML = `<div class="empty">
          <div style="color:var(--ok);display:grid;place-items:center;margin-bottom:12px"><svg class="icon" style="width:44px;height:44px" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m8 12.5 3 3 5-6"/></svg></div>
          <h2>Thank you, your order is in</h2>
          <p>Your order number is <strong>${esc(result.orderNumber)}</strong>. We’ve sent a receipt to ${esc(result.email)}.</p>
          <p>Total paid: <strong>${money(result.total)}</strong></p>
          <p class="fine">Keep your order number. You can follow your order any time with it and your email.</p>
          <p style="margin-top:18px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
            <a class="btn btn-primary" href="/track.html?order=${encodeURIComponent(result.orderNumber)}">Track this order</a>
            <a class="btn btn-outline" href="/shop.html">Keep shopping</a>
            ${settings.whatsappNumber ? `<a class="btn btn-outline" href="${waLink(settings.whatsappNumber, `Hello RB Handmade, about my order ${result.orderNumber}.`)}" rel="noopener">${icon('whatsapp')} Message us</a>` : ''}
          </p></div>`;
    } else if (result.status === 'abandoned') {
      problem('Payment wasn’t completed', 'You left Paystack before paying, so you haven’t been charged. Your bag is still saved.');
    } else {
      problem('Payment didn’t go through', 'Nothing has been charged. Your bag is still saved, so you can try again.');
    }
  } catch (err) {
    problem('We couldn’t confirm your payment', `${err.message} If money left your account, message us with your Paystack receipt and we’ll sort it out.`);
  }
}
