import { query } from '../config/db.js';

const COLS = `id, title, slug, excerpt, body, cover_url AS "coverUrl",
  is_published AS "isPublished", published_at AS "publishedAt", created_at AS "createdAt"`;

export async function list({ includeDrafts, limit }) {
  const { rows } = await query(
    `SELECT ${COLS} FROM journal_posts
      ${includeDrafts ? '' : 'WHERE is_published'}
      ORDER BY COALESCE(published_at, created_at) DESC
      LIMIT $1`,
    [limit]
  );
  return rows;
}

export const findBySlug = async (slug, includeDrafts = false) =>
  (await query(`SELECT ${COLS} FROM journal_posts WHERE slug = $1 ${includeDrafts ? '' : 'AND is_published'}`, [slug])).rows[0];

export const findById = async (id) =>
  (await query(`SELECT ${COLS} FROM journal_posts WHERE id = $1`, [id])).rows[0];

export async function create(d) {
  const { rows } = await query(
    `INSERT INTO journal_posts (title, slug, excerpt, body, cover_url, is_published, published_at)
     VALUES ($1,$2,$3,$4,$5,$6, CASE WHEN $6 THEN now() END) RETURNING ${COLS}`,
    [d.title, d.slug, d.excerpt, d.body, d.coverUrl, d.isPublished]
  );
  return rows[0];
}

export async function update(id, d) {
  const { rows } = await query(
    `UPDATE journal_posts SET
       title=$2, slug=$3, excerpt=$4, body=$5, cover_url=$6, is_published=$7,
       published_at = CASE WHEN $7 AND published_at IS NULL THEN now() ELSE published_at END,
       updated_at = now()
     WHERE id=$1 RETURNING ${COLS}`,
    [id, d.title, d.slug, d.excerpt, d.body, d.coverUrl, d.isPublished]
  );
  return rows[0];
}

export const remove = async (id) => (await query('DELETE FROM journal_posts WHERE id = $1', [id])).rowCount > 0;
