export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Gombe', 'Imo', 'Jigawa',
  'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger',
  'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe',
  'Zamfara', 'Abuja (FCT)',
];

// ---- small validators used by controllers ----
export const clean = (v, max = 200) =>
  typeof v === 'string' ? v.trim().slice(0, max) : '';

export function need(v, field, max = 200) {
  const s = clean(v, max);
  if (!s) throw new HttpError(400, `${field} is required`);
  return s;
}

export function int(v, field, { min = 0, max = 1_000_000_000, required = true } = {}) {
  if (v === undefined || v === null || v === '') {
    if (required) throw new HttpError(400, `${field} is required`);
    return null;
  }
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `${field} must be a whole number between ${min} and ${max}`);
  }
  return n;
}

export const bool = (v) => v === true || v === 'true' || v === 1 || v === '1';

export const isEmail = (v) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export function emailField(v, field = 'Email') {
  const s = clean(v, 160).toLowerCase();
  if (!isEmail(s)) throw new HttpError(400, `${field} doesn't look right`);
  return s;
}

export function phoneField(v, field = 'Phone number') {
  const s = clean(v, 30);
  const digits = s.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) throw new HttpError(400, `${field} doesn't look right`);
  return s;
}

// Image URLs may only point at our own uploads/demo images or an https URL.
export function imageUrl(v, field = 'Image') {
  const s = clean(v, 500);
  if (!s) return '';
  if (/^\/(uploads|img)\//.test(s) || /^https:\/\//.test(s)) return s;
  throw new HttpError(400, `${field} link isn't valid`);
}
