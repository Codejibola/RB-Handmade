import { query } from '../config/db.js';
import { env } from '../config/env.js';

// Every setting the owner can edit, with first-run defaults.
export const DEFAULTS = {
  announcement: 'Free delivery in Lagos and Abuja on orders over ₦50,000',
  delivery_fee: '3500',
  free_delivery_threshold: '50000',
  free_delivery_states: 'Lagos,Abuja',
  whatsapp_number: env.whatsappNumber,
  instagram_handle: env.instagramHandle,
  contact_email: env.ownerEmail,
};

export async function getAll() {
  const { rows } = await query('SELECT key, value FROM settings');
  const out = { ...DEFAULTS };
  for (const r of rows) if (r.key in DEFAULTS) out[r.key] = r.value;
  return out;
}

export async function setMany(values) {
  for (const [key, value] of Object.entries(values)) {
    await query(
      `INSERT INTO settings (key, value) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [key, String(value)]
    );
  }
}

export async function ensureDefaults() {
  for (const [key, value] of Object.entries(DEFAULTS)) {
    await query('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING', [key, value]);
  }
}
