import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { HttpError } from './http.js';

async function call(path, options = {}) {
  if (!env.paystackSecret || /REPLACE/i.test(env.paystackSecret)) {
    throw new HttpError(503, 'Payments are not set up yet. Please try again later.');
  }
  const res = await fetch(`${env.paystackBaseUrl}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${env.paystackSecret}`,
      'Content-Type': 'application/json',
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.status === false) {
    console.error('[paystack]', path, res.status, json.message);
    throw new HttpError(502, 'We could not reach the payment provider. Please try again.');
  }
  return json.data;
}

export const initializeTransaction = ({ email, amountKobo, reference, callbackUrl, metadata }) =>
  call('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email,
      amount: amountKobo,
      currency: 'NGN',
      reference,
      callback_url: callbackUrl,
      metadata,
    }),
  });

export const verifyTransaction = (reference) =>
  call(`/transaction/verify/${encodeURIComponent(reference)}`);

// Paystack signs the raw request body with your secret key (HMAC SHA512).
export function isValidWebhookSignature(rawBody, signature) {
  if (!env.paystackSecret || !signature || !Buffer.isBuffer(rawBody)) return false;
  const expected = crypto.createHmac('sha512', env.paystackSecret).update(rawBody).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
