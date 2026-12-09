import { query } from '../config/db.js';

export const countAdmins = async () =>
  (await query('SELECT COUNT(*)::int AS n FROM admin_users')).rows[0].n;

export const findByEmail = async (email) =>
  (await query('SELECT * FROM admin_users WHERE lower(email) = lower($1)', [email])).rows[0];

export const findById = async (id) =>
  (await query('SELECT id, email, password_hash FROM admin_users WHERE id = $1', [id])).rows[0];

export const createAdmin = (email, passwordHash) =>
  query('INSERT INTO admin_users (email, password_hash) VALUES ($1, $2)', [email, passwordHash]);

export const updatePassword = (id, passwordHash) =>
  query('UPDATE admin_users SET password_hash = $2 WHERE id = $1', [id, passwordHash]);

// Used by `npm run admin:reset`: replaces the single owner account.
export const replaceAdmin = async (email, passwordHash) => {
  await query('DELETE FROM admin_users');
  await createAdmin(email, passwordHash);
};
