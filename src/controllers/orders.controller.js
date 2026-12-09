import { env } from '../config/env.js';
import * as Orders from '../models/orders.model.js';
import * as Products from '../models/products.model.js';
import * as Settings from '../models/settings.model.js';
import { deliveryFee } from '../utils/delivery.js';
import { sendOrderStatus } from '../utils/mailer.js';
import { initializeTransaction } from '../utils/paystack.js';
import {
  HttpError, NIGERIAN_STATES, asyncHandler, clean, emailField, int, need, phoneField,
} from '../utils/http.js';

export const STATUSES = ['paid', 'processing', 'shipped', 'delivered', 'cancelled'];

// Public shape: no internal ids, no payment reference.
const publicOrder = (o) => ({
  orderNumber: o.orderNumber,
  status: o.status,
  createdAt: o.createdAt,
  paidAt: o.paidAt,
  city: o.city,
  state: o.state,
  subtotal: o.subtotal,
  deliveryFee: o.deliveryFee,
  total: o.total,
  items: o.items.map((i) => ({ name: i.name, variant: i.variant, quantity: i.quantity, price: i.price, imageUrl: i.imageUrl })),
});

/**
 * Creates the order on OUR side first (prices come from the database, never from the browser),
 * then asks Paystack for a payment link. The order only becomes "paid" after Paystack confirms.
 */
export const checkout = asyncHandler(async (req, res) => {
  const c = req.body.customer || {};
  const customer = {
    name: need(c.name, 'Full name', 100),
    email: emailField(c.email),
    phone: phoneField(c.phone),
    address: need(c.address, 'Address', 250),
    city: need(c.city, 'City', 80),
    state: clean(c.state, 40),
    note: clean(c.note, 500),
  };
  if (!NIGERIAN_STATES.includes(customer.state)) throw new HttpError(400, 'Choose a delivery state');

  const lines = Array.isArray(req.body.items) ? req.body.items.slice(0, 50) : [];
  if (!lines.length) throw new HttpError(400, 'Your bag is empty');

  const parsed = lines.map((l) => ({
    productId: int(l.productId, 'Product', { min: 1 }),
    quantity: int(l.quantity, 'Quantity', { min: 1, max: 20 }),
    variant: clean(l.variant, 40),
  }));

  const products = await Products.findActiveByIds([...new Set(parsed.map((l) => l.productId))]);
  const byId = new Map(products.map((p) => [p.id, p]));

  const wanted = new Map(); // total quantity per product, across variants
  const items = parsed.map((l) => {
    const p = byId.get(l.productId);
    if (!p) throw new HttpError(400, 'One of the items in your bag is no longer available');
    if (p.variants.length && !p.variants.includes(l.variant)) {
      throw new HttpError(400, `Choose a ${p.variantLabel.toLowerCase() || 'option'} for ${p.name}`);
    }
    wanted.set(p.id, (wanted.get(p.id) || 0) + l.quantity);
    return {
      productId: p.id,
      name: p.name,
      variant: p.variants.length ? l.variant : '',
      price: p.price,
      quantity: l.quantity,
      imageUrl: p.images[0] || '',
    };
  });
  for (const [id, qty] of wanted) {
    const p = byId.get(id);
    if (qty > p.stock) {
      throw new HttpError(409, p.stock === 0 ? `${p.name} is sold out` : `Only ${p.stock} left of ${p.name}`);
    }
  }

  const settings = await Settings.getAll();
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const fee = deliveryFee(subtotal, customer.state, settings);
  const total = subtotal + fee;

  const reference = Orders.makeReference();
  const order = await Orders.create({ customer, items, subtotal, deliveryFee: fee, total, reference });

  try {
    const tx = await initializeTransaction({
      email: customer.email,
      amountKobo: total * 100,
      reference,
      callbackUrl: `${env.baseUrl}/order-complete.html`,
      metadata: { orderNumber: order.orderNumber, customer: customer.name },
    });
    res.status(201).json({ orderNumber: order.orderNumber, authorizationUrl: tx.authorization_url });
  } catch (err) {
    await Orders.removeById(order.id); // nothing was charged, so don't leave a ghost order
    throw err;
  }
});

// Customer tracking: order number + the email used at checkout.
export const track = asyncHandler(async (req, res) => {
  const order = await Orders.findForTracking(clean(req.body.orderNumber, 20), clean(req.body.email, 160));
  if (!order) throw new HttpError(404, 'We couldn’t find an order with those details. Check the order number and email.');
  res.json({ order: publicOrder(order) });
});

// ---- owner ----
export const list = asyncHandler(async (req, res) => {
  const status = clean(req.query.status, 30);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);
  const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
  res.json(await Orders.list({ status: status || undefined, q: clean(req.query.q, 80), limit, offset }));
});

export const getOne = asyncHandler(async (req, res) => {
  const order = await Orders.findById(int(req.params.id, 'Id', { min: 1 }));
  if (!order) throw new HttpError(404, 'Order not found');
  res.json({ order });
});

export const update = asyncHandler(async (req, res) => {
  const id = int(req.params.id, 'Id', { min: 1 });
  const order = await Orders.findById(id);
  if (!order) throw new HttpError(404, 'Order not found');

  if (req.body.adminNote !== undefined) await Orders.setAdminNote(id, clean(req.body.adminNote, 1000));

  const next = req.body.status;
  if (next !== undefined && next !== order.status) {
    if (!STATUSES.includes(next)) throw new HttpError(400, 'Unknown status');
    if (order.status === 'cancelled') throw new HttpError(400, 'A cancelled order can’t be reopened');
    if (order.status === 'awaiting_payment' && next !== 'cancelled') {
      throw new HttpError(400, 'This order hasn’t been paid yet');
    }
    if (next === 'cancelled' && order.status !== 'awaiting_payment') await Orders.cancelAndRestock(id);
    else await Orders.setStatus(id, next);
    sendOrderStatus(order, next); // fire and forget; the mailer never throws
  }
  res.json({ order: await Orders.findById(id) });
});
