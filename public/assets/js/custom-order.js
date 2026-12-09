import { api, esc, getSettings, icon, setTitle, waLink } from './common.js';

const app = document.getElementById('app');
setTitle('Custom orders');
const { settings } = await getSettings().catch(() => ({ settings: {} }));

app.innerHTML = `
  <h1 class="page-title">Request a custom piece</h1>
  <p class="page-sub" style="max-width:56ch">Tell us what you have in mind: the piece, colours, size and when you need it. We’ll reply with what’s possible, the price and how long it takes.</p>
  <div class="two-col">
    <form class="panel form" id="form" novalidate>
      <div class="form-row">
        <label>Your name<input name="name" autocomplete="name" required maxlength="100"></label>
        <label>Phone number<input name="phone" type="tel" autocomplete="tel" required maxlength="30"></label>
      </div>
      <label>Email <small>Optional</small><input name="email" type="email" autocomplete="email" maxlength="160"></label>
      <label>What would you like us to make?<textarea name="description" required minlength="10" maxlength="2000" placeholder="For example: a cream and sage throw, about 150 x 200 cm, needed by the end of next month."></textarea></label>
      <label>Budget <small>Optional</small><input name="budget" maxlength="60" placeholder="For example: ₦40,000 to ₦60,000"></label>
      <div class="error" id="err" role="alert" hidden></div>
      <button class="btn btn-primary" type="submit">Send request</button>
    </form>
    <aside class="panel">
      <h2 style="font:600 16px var(--sans);margin-bottom:10px">Prefer to chat?</h2>
      <p class="muted" style="margin:0 0 14px">Send photos or reference pictures straight to us on WhatsApp.</p>
      ${settings.whatsappNumber ? `<a class="btn btn-outline btn-block" href="${waLink(settings.whatsappNumber, 'Hello RB Handmade, I would like a custom piece.')}" rel="noopener">${icon('whatsapp')} Chat on WhatsApp</a>` : ''}
    </aside>
  </div>`;

const form = document.getElementById('form');
const err = document.getElementById('err');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  err.hidden = true;
  if (!form.reportValidity()) return;
  const btn = form.querySelector('button');
  btn.disabled = true;
  try {
    await api('/custom-requests', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
    form.outerHTML = `<div class="panel"><div class="success"><strong>Request sent.</strong> Thank you. We’ll get back to you on the phone number you gave us, usually within a day.</div><p style="margin-top:16px"><a class="btn btn-outline" href="/shop.html">Browse the shop while you wait</a></p></div>`;
  } catch (error) {
    err.textContent = error.message;
    err.hidden = false;
    btn.disabled = false;
  }
});
