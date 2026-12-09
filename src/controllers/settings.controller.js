import * as Settings from '../models/settings.model.js';
import { NIGERIAN_STATES, asyncHandler, clean, int } from '../utils/http.js';

// "0803 123 4567" -> "2348031234567"
function whatsappNumber(v) {
  const digits = String(v ?? '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) return '234' + digits.slice(1);
  return digits.slice(0, 15);
}

export const getPublic = asyncHandler(async (_req, res) => {
  const s = await Settings.getAll();
  res.json({
    settings: {
      announcement: s.announcement,
      deliveryFee: Number(s.delivery_fee),
      freeDeliveryThreshold: Number(s.free_delivery_threshold),
      freeDeliveryStates: s.free_delivery_states,
      whatsappNumber: s.whatsapp_number,
      instagramHandle: s.instagram_handle,
      contactEmail: s.contact_email,
    },
    states: NIGERIAN_STATES,
  });
});

export const update = asyncHandler(async (req, res) => {
  const b = req.body;
  await Settings.setMany({
    announcement: clean(b.announcement, 200),
    delivery_fee: int(b.deliveryFee, 'Delivery fee', { max: 1_000_000 }),
    free_delivery_threshold: int(b.freeDeliveryThreshold, 'Free delivery threshold', { max: 100_000_000 }),
    free_delivery_states: clean(b.freeDeliveryStates, 200),
    whatsapp_number: whatsappNumber(b.whatsappNumber),
    instagram_handle: clean(b.instagramHandle, 60).replace(/^@/, ''),
    contact_email: clean(b.contactEmail, 160),
  });
  return getPublic(req, res);
});
