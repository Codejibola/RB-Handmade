import { api, esc, getSettings, imgOf, money, setTitle } from './common.js';
import { STATUS_LABEL, formatDate } from './format.js';

const app = document.getElementById('app');
setTitle('Track your order');

const prefill = new URLSearchParams(location.search).get('order') || '';

app.innerHTML = `
  <h1 class="page-title">Track your order</h1>
  <p class="page-sub">Enter the order number from your receipt and the email you used at checkout.</p>
  <form class="panel form" id="form" style="max-width:520px;margin-top:22px">
    <label>Order number<input name="orderNumber" placeholder="RB-XXXXXX" value="${esc(prefill)}" required maxlength="20" autocapitalize="characters"></label>
    <label>Email<input name="email" type="email" autocomplete="email" required maxlength="160"></label>
    <div class="error" id="err" role="alert" hidden></div>
    <button class="btn btn-primary" type="submit">Find my order</button>
  </form>
  <div id="result" aria-live="polite"></div>`;

const form = document.getElementById('form');
const err = document.getElementById('err');
const result = document.getElementById('result');
const FLOW = ['paid', 'processing', 'shipped', 'delivered'];

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  err.hidden = true;
  result.innerHTML = '';
  const btn = form.querySelector('button');
  btn.disabled = true;
  try {
    const { order } = await api('/orders/track', { method: 'POST', body: { orderNumber: form.orderNumber.value, email: form.email.value } });
    const { settings } = await getSettings();
    const reached = FLOW.indexOf(order.status);
    result.innerHTML = `<div class="panel" style="margin-top:24px;max-width:720px">
      <h2 style="font:600 18px var(--sans)">Order ${esc(order.orderNumber)}</h2>
      <p class="muted" style="margin:4px 0 0">Placed ${formatDate(order.createdAt)}. Delivering to ${esc(order.city)}, ${esc(order.state)}.</p>
      ${order.status === 'cancelled'
        ? '<div class="notice" style="margin-top:16px">This order was cancelled. If you paid, message us and we’ll arrange your refund.</div>'
        : `<div class="steps" aria-label="Order progress">${FLOW.map((s, i) => `<div class="step ${i <= reached ? 'done' : ''}">${STATUS_LABEL[s].replace('Paid, to be made', 'Payment received')}</div>`).join('')}</div>`}
      ${order.items.map((i) => `<div class="mini"><div class="line-img"><img src="${esc(i.imageUrl || imgOf({ images: [] }))}" alt=""></div><div>${esc(i.name)}<small>${i.variant ? esc(i.variant) + ', ' : ''}Qty ${i.quantity}</small></div><span>${money(i.price * i.quantity)}</span></div>`).join('')}
      <div class="sum-row"><span class="muted">Delivery</span><span>${order.deliveryFee ? money(order.deliveryFee) : 'Free'}</span></div>
      <div class="sum-row total"><span>Total paid</span><span>${money(order.total)}</span></div>
      ${settings.whatsappNumber ? `<p class="fine">Questions? <a href="https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent('Hello RB Handmade, about my order ' + order.orderNumber)}" rel="noopener">Message us on WhatsApp</a>.</p>` : ''}
    </div>`;
  } catch (error) {
    err.textContent = error.message;
    err.hidden = false;
  } finally {
    btn.disabled = false;
  }
});

if (prefill) form.email.focus();
