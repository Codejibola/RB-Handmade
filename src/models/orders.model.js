import crypto from 'node:crypto';
import { pool, query } from '../config/db.js';

const COLS = `
  o.id, o.order_number AS "orderNumber", o.customer_name AS "customerName", o.email, o.phone,
  o.address, o.city, o.state, o.note AS "customerNote",
  o.subtotal, o.delivery_fee AS "deliveryFee", o.total, o.status,
  o.paystack_reference AS "paystackReference", o.paid_at AS "paidAt",
  o.admin_note AS "adminNote", o.created_at AS "createdAt"`;

// No 0/O/1/I so numbers are easy to read out over WhatsApp.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeOrderNumber = () =>
  'RB-' + Array.from(crypto.randomBytes(6), (b) => ALPHABET[b % ALPHABET.length]).join('');
export const makeReference = () => 'rb_' + crypto.randomBytes(12).toString('hex');

export async function create({ customer, items, subtotal, deliveryFee, total, reference }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let order;
    for (let attempt = 0; attempt < 5 && !order; attempt++) {
      await client.query('SAVEPOINT try_insert');
      try {
        const r = await client.query(
          `INSERT INTO orders
             (order_number, customer_name, email, phone, address, city, state, note,
              subtotal, delivery_fee, total, paystack_reference)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
           RETURNING id, order_number AS "orderNumber"`,
          [makeOrderNumber(), customer.name, customer.email, customer.phone, customer.address,
           customer.city, customer.state, customer.note, subtotal, deliveryFee, total, reference]
        );
        order = r.rows[0];
      } catch (err) {
        if (err.code !== '23505') throw err;
        await client.query('ROLLBACK TO SAVEPOINT try_insert');
      }
    }
    if (!order) throw new Error('Could not generate an order number');

    for (const it of items) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, name, variant, price, quantity, image_url)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [order.id, it.productId, it.name, it.variant, it.price, it.quantity, it.imageUrl]
      );
    }
    await client.query('COMMIT');
    return order;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export const removeById = (id) => query('DELETE FROM orders WHERE id = $1', [id]);

async function attachItems(order) {
  if (!order) return order;
  const { rows } = await query(
    `SELECT id, product_id AS "productId", name, variant, price, quantity, image_url AS "imageUrl"
       FROM order_items WHERE order_id = $1 ORDER BY id`,
    [order.id]
  );
  return { ...order, items: rows };
}

export const findById = async (id) =>
  attachItems((await query(`SELECT ${COLS} FROM orders o WHERE o.id = $1`, [id])).rows[0]);

export const findByReference = async (reference) =>
  attachItems((await query(`SELECT ${COLS} FROM orders o WHERE o.paystack_reference = $1`, [reference])).rows[0]);

export const findForTracking = async (orderNumber, email) =>
  attachItems(
    (
      await query(
        `SELECT ${COLS} FROM orders o
          WHERE upper(o.order_number) = upper($1) AND lower(o.email) = lower($2)
            AND o.status <> 'awaiting_payment'`,
        [orderNumber, email]
      )
    ).rows[0]
  );

export async function list({ status, q, limit, offset }) {
  const where = [];
  const params = [];
  if (status && status !== 'all') {
    params.push(status);
    where.push(`o.status = $${params.length}`);
  } else if (!status) {
    where.push(`o.status <> 'awaiting_payment'`); // default view hides abandoned checkouts
  }
  if (q) {
    params.push(`%${q}%`);
    const n = params.length;
    where.push(`(o.order_number ILIKE $${n} OR o.customer_name ILIKE $${n} OR o.email ILIKE $${n} OR o.phone ILIKE $${n})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (await query(`SELECT COUNT(*)::int AS n FROM orders o ${whereSql}`, params)).rows[0].n;
  params.push(limit, offset);
  const { rows } = await query(
    `SELECT ${COLS},
            (SELECT COALESCE(SUM(quantity),0)::int FROM order_items i WHERE i.order_id = o.id) AS "itemCount"
       FROM orders o ${whereSql}
      ORDER BY o.created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return { orders: rows, total };
}

/**
 * Marks an order paid exactly once, even if the callback and the webhook arrive together.
 * Returns { result: 'paid' | 'already_paid' | 'not_found' | 'amount_mismatch', orderId }.
 */
export async function markPaid(reference, paidKobo) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT id, status, total FROM orders WHERE paystack_reference = $1 FOR UPDATE',
      [reference]
    );
    const order = rows[0];
    if (!order) {
      await client.query('ROLLBACK');
      return { result: 'not_found' };
    }
    if (order.status !== 'awaiting_payment') {
      await client.query('COMMIT');
      return { result: 'already_paid', orderId: order.id };
    }
    if (Number(paidKobo) < order.total * 100) {
      await client.query('ROLLBACK');
      return { result: 'amount_mismatch', orderId: order.id };
    }
    await client.query(`UPDATE orders SET status = 'paid', paid_at = now() WHERE id = $1`, [order.id]);
    await client.query(
      `UPDATE products p SET stock = GREATEST(p.stock - s.qty, 0), updated_at = now()
         FROM (SELECT product_id, SUM(quantity)::int AS qty FROM order_items
                WHERE order_id = $1 AND product_id IS NOT NULL GROUP BY product_id) s
        WHERE p.id = s.product_id`,
      [order.id]
    );
    await client.query('COMMIT');
    return { result: 'paid', orderId: order.id };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export const setStatus = (id, status) => query('UPDATE orders SET status = $2 WHERE id = $1', [id, status]);
export const setAdminNote = (id, note) => query('UPDATE orders SET admin_note = $2 WHERE id = $1', [id, note]);

// Cancelling a paid order puts its items back in stock.
export async function cancelAndRestock(id) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`UPDATE orders SET status = 'cancelled' WHERE id = $1`, [id]);
    await client.query(
      `UPDATE products p SET stock = p.stock + s.qty, updated_at = now()
         FROM (SELECT product_id, SUM(quantity)::int AS qty FROM order_items
                WHERE order_id = $1 AND product_id IS NOT NULL GROUP BY product_id) s
        WHERE p.id = s.product_id`,
      [id]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
