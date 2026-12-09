import { query } from '../config/db.js';

const COLS = `c.id, c.name, c.slug, c.image_url AS "imageUrl", c.sort_order AS "sortOrder"`;

export async function list() {
  const { rows } = await query(
    `SELECT ${COLS},
            (SELECT COUNT(*)::int FROM products p WHERE p.category_id = c.id AND p.is_active) AS "productCount"
       FROM categories c
      ORDER BY c.sort_order, c.name`
  );
  return rows;
}

export const findById = async (id) =>
  (await query(`SELECT ${COLS} FROM categories c WHERE c.id = $1`, [id])).rows[0];

export async function create({ name, slug, imageUrl, sortOrder }) {
  const { rows } = await query(
    `INSERT INTO categories (name, slug, image_url, sort_order) VALUES ($1,$2,$3,$4)
     RETURNING id, name, slug, image_url AS "imageUrl", sort_order AS "sortOrder"`,
    [name, slug, imageUrl, sortOrder]
  );
  return rows[0];
}

export async function update(id, { name, slug, imageUrl, sortOrder }) {
  const { rows } = await query(
    `UPDATE categories SET name=$2, slug=$3, image_url=$4, sort_order=$5 WHERE id=$1
     RETURNING id, name, slug, image_url AS "imageUrl", sort_order AS "sortOrder"`,
    [id, name, slug, imageUrl, sortOrder]
  );
  return rows[0];
}

export const remove = async (id) => (await query('DELETE FROM categories WHERE id = $1', [id])).rowCount > 0;
