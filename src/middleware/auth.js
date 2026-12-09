import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const ADMIN_COOKIE = 'rb_admin';

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.isProd,
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export const signAdminToken = (adminId) =>
  jwt.sign({ sub: adminId }, env.jwtSecret, { expiresIn: '7d' });

function readAdminId(req) {
  const token = req.cookies?.[ADMIN_COOKIE];
  if (!token) return null;
  try {
    return jwt.verify(token, env.jwtSecret).sub;
  } catch {
    return null;
  }
}

// Sets req.isAdmin without blocking the request (used on public routes that show extra data to the owner).
export function optionalAdmin(req, _res, next) {
  req.adminId = readAdminId(req);
  req.isAdmin = Boolean(req.adminId);
  next();
}

export function requireAdmin(req, res, next) {
  optionalAdmin(req, res, () => {
    if (!req.isAdmin) return res.status(401).json({ error: 'Please sign in to continue' });
    next();
  });
}
