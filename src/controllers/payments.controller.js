import * as Orders from '../models/orders.model.js';
import { sendOrderPaid } from '../utils/mailer.js';
import { isValidWebhookSignature, verifyTransaction } from '../utils/paystack.js';
import { HttpError, asyncHandler, clean } from '../utils/http.js';

/**
 * The single place an order turns "paid". Both the customer's return trip (verify)
 * and Paystack's webhook call this, so whichever arrives first wins and the other is a no-op.
 */
async function settle(reference, amountKobo) {
  const outcome = await Orders.markPaid(reference, amountKobo);
  if (outcome.result === 'paid') {
    const order = await Orders.findById(outcome.orderId);
    sendOrderPaid(order); // fire and forget
  }
  if (outcome.result === 'amount_mismatch') {
    console.error(`[payments] amount mismatch for ${reference}: paid ${amountKobo} kobo. Order left unpaid.`);
  }
  return outcome;
}

// Called by order-complete.html after Paystack sends the customer back.
export const verify = asyncHandler(async (req, res) => {
  const reference = clean(req.params.reference, 80);
  const order = await Orders.findByReference(reference);
  if (!order) throw new HttpError(404, 'We couldn’t find that payment');

  if (order.status === 'awaiting_payment') {
    const tx = await verifyTransaction(reference);
    if (tx.status === 'success' && tx.currency === 'NGN') {
      await settle(reference, tx.amount);
    } else {
      return res.json({ status: tx.status === 'abandoned' ? 'abandoned' : 'failed' });
    }
  }

  const fresh = await Orders.findByReference(reference);
  if (fresh.status === 'awaiting_payment') return res.json({ status: 'failed' });
  res.json({ status: 'paid', orderNumber: fresh.orderNumber, total: fresh.total, email: fresh.email });
});

// Paystack -> us. Must be configured in the Paystack dashboard (see README).
export const webhook = (req, res) => {
  if (!isValidWebhookSignature(req.body, req.get('x-paystack-signature'))) {
    return res.status(401).end();
  }
  let event;
  try {
    event = JSON.parse(req.body.toString('utf8'));
  } catch {
    return res.status(400).end();
  }
  // Answer straight away; Paystack retries if it doesn't get a quick 200.
  res.status(200).end();

  if (event.event === 'charge.success' && event.data?.reference && event.data.currency === 'NGN') {
    settle(event.data.reference, event.data.amount).catch((err) => console.error('[webhook]', err));
  }
};
