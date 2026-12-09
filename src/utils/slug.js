import { query } from '../config/db.js';

export const slugify = (s) =>
  String(s)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'item';

// `table` is always a constant from our own code, never user input.
export async function uniqueSlug(table, base, excludeId = null) {
  const root = slugify(base);
  let slug = root;
  let n = 1;
  for (;;) {
    const params = excludeId ? [slug, excludeId] : [slug];
    const { rows } = await query(
      `SELECT 1 FROM ${table} WHERE slug = $1 ${excludeId ? 'AND id <> $2' : ''} LIMIT 1`,
      params
    );
    if (!rows.length) return slug;
    n += 1;
    slug = `${root}-${n}`;
  }
}
