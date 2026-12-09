import { query } from '../config/db.js';

const COLS = `id, image_url AS "imageUrl", headline, subtext, button_text AS "buttonText",
  button_link AS "buttonLink", sort_order AS "sortOrder"`;

export const list = async () =>
  (await query(`SELECT ${COLS} FROM hero_slides ORDER BY sort_order, id`)).rows;

export async function create(d) {
  const { rows } = await query(
    `INSERT INTO hero_slides (image_url, headline, subtext, button_text, button_link, sort_order)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${COLS}`,
    [d.imageUrl, d.headline, d.subtext, d.buttonText, d.buttonLink, d.sortOrder]
  );
  return rows[0];
}

export async function update(id, d) {
  const { rows } = await query(
    `UPDATE hero_slides SET image_url=$2, headline=$3, subtext=$4, button_text=$5, button_link=$6, sort_order=$7
      WHERE id=$1 RETURNING ${COLS}`,
    [id, d.imageUrl, d.headline, d.subtext, d.buttonText, d.buttonLink, d.sortOrder]
  );
  return rows[0];
}

export const remove = async (id) => (await query('DELETE FROM hero_slides WHERE id = $1', [id])).rowCount > 0;
