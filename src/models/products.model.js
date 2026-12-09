import { query } from '../config/db.js';

const SELECT = `
  SELECT p.id, p.name, p.slug, p.description, p.price,
         p.compare_at_price AS "compareAtPrice",
         p.category_id AS "categoryId", c.name AS "categoryName", c.slug AS "categorySlug",
         p.stock, p.badge, p.variant_label AS "variantLabel", p.variants, p.images,
         p.is_best_seller AS "isBestSeller", p.is_active AS "isActive",
         p.created_at AS "createdAt"
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id`;

const ORDER_BY = {
  newest: 'p.created_at DESC',
  price_asc: 'p.price ASC',
  price_desc: 'p.price DESC',
  name: 'p.name ASC',
};

export async function list({ category, q, sort, bestSeller, ids, includeInactive, limit, offset }) {
  const where = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replace('?', `$${params.length}`));
  };

  if (!includeInactive) where.push('p.is_active');
  if (category) add('c.slug = ?', category);
  if (q) {
    params.push(`%${q}%`);
    where.push(`(p.name ILIKE $${params.length} OR p.description ILIKE $${params.length})`);
  }
  if (bestSeller) where.push('p.is_best_seller');
  if (ids?.length) add('p.id = ANY(?::int[])', ids);

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderSql = ORDER_BY[sort] || ORDER_BY.newest;

  const total = (
    await query(
      `SELECT COUNT(*)::int AS n FROM products p LEFT JOIN categories c ON c.id = p.category_id ${whereSql}`,
      params
    )
  ).rows[0].n;

  params.push(limit, offset);
  const { rows } = await query(
    `${SELECT} ${whereSql} ORDER BY ${orderSql}, p.id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return { products: rows, total };
}

export const findBySlug = async (slug, includeInactive = false) =>
  (await query(`${SELECT} WHERE p.slug = $1 ${includeInactive ? '' : 'AND p.is_active'}`, [slug])).rows[0];

export const findById = async (id) => (await query(`${SELECT} WHERE p.id = $1`, [id])).rows[0];

export async function findActiveByIds(ids) {
  const { rows } = await query(`${SELECT} WHERE p.is_active AND p.id = ANY($1::int[])`, [ids]);
  return rows;
}

export async function create(d) {
  const { rows } = await query(
    `INSERT INTO products
       (name, slug, description, price, compare_at_price, category_id, stock, badge,
        variant_label, variants, images, is_best_seller, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
    [d.name, d.slug, d.description, d.price, d.compareAtPrice, d.categoryId, d.stock, d.badge,
     d.variantLabel, d.variants, d.images, d.isBestSeller, d.isActive]
  );
  return findById(rows[0].id);
}

export async function update(id, d) {
  const { rowCount } = await query(
    `UPDATE products SET
       name=$2, slug=$3, description=$4, price=$5, compare_at_price=$6, category_id=$7, stock=$8,
       badge=$9, variant_label=$10, variants=$11, images=$12, is_best_seller=$13, is_active=$14,
       updated_at=now()
     WHERE id=$1`,
    [id, d.name, d.slug, d.description, d.price, d.compareAtPrice, d.categoryId, d.stock, d.badge,
     d.variantLabel, d.variants, d.images, d.isBestSeller, d.isActive]
  );
  return rowCount ? findById(id) : null;
}

export const remove = async (id) => (await query('DELETE FROM products WHERE id = $1', [id])).rowCount > 0;
