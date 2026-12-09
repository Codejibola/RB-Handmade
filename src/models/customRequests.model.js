import { query } from '../config/db.js';

const COLS = `id, name, email, phone, description, budget, status, admin_note AS "adminNote", created_at AS "createdAt"`;

export async function create({ name, email, phone, description, budget }) {
  const { rows } = await query(
    `INSERT INTO custom_requests (name, email, phone, description, budget)
     VALUES ($1,$2,$3,$4,$5) RETURNING ${COLS}`,
    [name, email, phone, description, budget]
  );
  return rows[0];
}

export async function list({ status }) {
  const params = [];
  let where = '';
  if (status) {
    params.push(status);
    where = 'WHERE status = $1';
  }
  return (await query(`SELECT ${COLS} FROM custom_requests ${where} ORDER BY created_at DESC LIMIT 200`, params)).rows;
}

export async function update(id, { status, adminNote }) {
  const { rows } = await query(
    `UPDATE custom_requests SET status = $2, admin_note = $3 WHERE id = $1 RETURNING ${COLS}`,
    [id, status, adminNote]
  );
  return rows[0];
}

export const findById = async (id) =>
  (await query(`SELECT ${COLS} FROM custom_requests WHERE id = $1`, [id])).rows[0];

export const remove = async (id) => (await query('DELETE FROM custom_requests WHERE id = $1', [id])).rowCount > 0;
