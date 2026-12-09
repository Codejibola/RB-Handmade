import { esc, getSettings, money, setTitle, waLink } from './common.js';

const app = document.getElementById('app');
setTitle('Delivery and returns');
const { settings } = await getSettings().catch(() => ({ settings: null }));
const free = settings?.freeDeliveryStates?.split(',').map((s) => s.trim()).join(' and ');

app.innerHTML = `<article class="article">
  <h1 class="page-title">Delivery and returns</h1>
  <div class="prose" style="margin-top:24px">
    <h2>Delivery</h2>
    <p>We deliver to all 36 states and the FCT. ${settings ? `Delivery is a flat ${esc(money(settings.deliveryFee))} per order, whatever you buy.` : ''}${settings?.freeDeliveryThreshold ? ` Orders over ${esc(money(settings.freeDeliveryThreshold))} going to ${esc(free)} are delivered free.` : ''}</p>
    <p>Pieces in stock are usually dispatched within a few days. Custom pieces take longer, and we’ll tell you the timeline before you pay.</p>
    <h2>Payment</h2>
    <p>You pay on Paystack, by card, bank transfer or USSD. We never see or store your card details. Your order is confirmed the moment Paystack confirms your payment.</p>
    <h2>Returns</h2>
    <p>If something isn’t right, message us within 7 days of delivery with your order number and a photo. Items should be unused and in their original condition. Custom pieces made to your specification can’t be returned unless there’s a fault.</p>
    <h2>Need help?</h2>
    <p>${settings?.whatsappNumber ? `Message us on <a href="${waLink(settings.whatsappNumber, 'Hello RB Handmade')}" rel="noopener">WhatsApp</a>` : 'Message us'}${settings?.contactEmail ? ` or email <a href="mailto:${esc(settings.contactEmail)}">${esc(settings.contactEmail)}</a>` : ''}. We usually reply within the hour.</p>
  </div>
</article>`;
