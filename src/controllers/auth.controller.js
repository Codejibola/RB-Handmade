import bcrypt from 'bcryptjs';
import * as Auth from '../models/auth.model.js';
import { ADMIN_COOKIE, cookieOptions, signAdminToken } from '../middleware/auth.js';
import { HttpError, asyncHandler, clean } from '../utils/http.js';

// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

export const login = asyncHandler(async (req, res) => {
  const email = clean(req.body.email, 160);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const admin = email ? await Auth.findByEmail(email) : null;
  const ok = await bcrypt.compare(password, admin?.password_hash || DUMMY_HASH);
  if (!admin || !ok) throw new HttpError(401, 'Email or password is incorrect');

  res.cookie(ADMIN_COOKIE, signAdminToken(admin.id), cookieOptions);
  res.json({ email: admin.email });
});

export const logout = (_req, res) => {
  res.clearCookie(ADMIN_COOKIE, { ...cookieOptions, maxAge: undefined });
  res.json({ ok: true });
};

export const me = asyncHandler(async (req, res) => {
  const admin = await Auth.findById(req.adminId);
  if (!admin) throw new HttpError(401, 'Please sign in to continue');
  res.json({ email: admin.email });
});

export const changePassword = asyncHandler(async (req, res) => {
  const current = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
  const next = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';
  if (next.length < 8) throw new HttpError(400, 'New password must be at least 8 characters');

  const admin = await Auth.findById(req.adminId);
  if (!admin || !(await bcrypt.compare(current, admin.password_hash))) {
    throw new HttpError(400, 'Current password is incorrect');
  }
  await Auth.updatePassword(admin.id, await bcrypt.hash(next, 12));
  res.json({ ok: true });
});
