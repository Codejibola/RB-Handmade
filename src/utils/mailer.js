import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter;
function getTransporter() {
  if (!env.smtpHost) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
    });
  }
  return transporter;
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const naira = (n) => '₦' + Number(n).toLocaleString('en-NG');

// Never throws: a failed email must not break an order.
async function send(to, subject, html) {
  const t = getTransporter();
  if (!t || !to) {
    console.log(`[mail skipped] "${subject}" -> ${to || '(no recipient)'}`);
    return;
  }
  try {
    await t.sendMail({ from: env.mailFrom, to, subject, html });
  } catch (err) {
    console.error('[mail failed]', subject, err.message);
  }
}

const itemsTable = (items) =>
  `<table cellpadding="6" style="border-collapse:collapse;width:100%">${items
    .map(
      (i) =>
        `<tr><td>${esc(i.name)}${i.variant ? ` (${esc(i.variant)})` : ''} × ${i.quantity}</td><td align="right">${naira(i.price * i.quantity)}</td></tr>`
    )
    .join('')}</table>`;

export async function sendOrderPaid(order) {
  const body = `
    <p>Hi ${esc(order.customerName)}, thank you for your order.</p>
    <p>Your order number is <strong>${esc(order.orderNumber)}</strong>. We have received your payment and will start preparing your pieces.</p>
    ${itemsTable(order.items)}
    <p>Delivery: ${naira(order.deliveryFee)}<br><strong>Total paid: ${naira(order.total)}</strong></p>
    <p>Delivering to: ${esc(order.address)}, ${esc(order.city)}, ${esc(order.state)}</p>
    <p>You can track this order any time with your order number and this email address.</p>
    <p>${esc(env.storeName)}</p>`;
  await send(order.email, `Your ${env.storeName} order ${order.orderNumber}`, body);
  await send(
    env.ownerEmail,
    `New order ${order.orderNumber} (${naira(order.total)})`,
    `<p>${esc(order.customerName)} (${esc(order.phone)}, ${esc(order.email)}) paid ${naira(order.total)}.</p>${itemsTable(order.items)}<p>${esc(order.address)}, ${esc(order.city)}, ${esc(order.state)}</p>`
  );
}

export async function sendOrderStatus(order, status) {
  const lines = {
    processing: 'We have started making your order.',
    shipped: 'Your order is on its way.',
    delivered: 'Your order has been delivered. We hope you love it.',
  };
  if (!lines[status]) return;
  await send(
    order.email,
    `Update on your order ${order.orderNumber}`,
    `<p>Hi ${esc(order.customerName)},</p><p>${lines[status]}</p><p>Order number: <strong>${esc(order.orderNumber)}</strong></p><p>${esc(env.storeName)}</p>`
  );
}

export async function sendCustomRequestAlert(r) {
  await send(
    env.ownerEmail,
    `New custom order request from ${r.name}`,
    `<p><strong>${esc(r.name)}</strong><br>Phone: ${esc(r.phone)}<br>Email: ${esc(r.email || 'not given')}<br>Budget: ${esc(r.budget || 'not given')}</p><p>${esc(r.description).replace(/\n/g, '<br>')}</p>`
  );
}
