import * as Categories from '../models/categories.model.js';
import { HttpError, asyncHandler, imageUrl, int, need } from '../utils/http.js';
import { uniqueSlug } from '../utils/slug.js';

async function parse(body, id = null) {
  const name = need(body.name, 'Name', 60);
  return {
    name,
    slug: await uniqueSlug('categories', name, id),
    imageUrl: imageUrl(body.imageUrl, 'Category image'),
    sortOrder: int(body.sortOrder ?? 0, 'Order', { min: 0, max: 1000 }),
  };
}

export const list = asyncHandler(async (_req, res) => {
  res.json({ categories: await Categories.list() });
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ category: await Categories.create(await parse(req.body)) });
});

export const update = asyncHandler(async (req, res) => {
  const id = int(req.params.id, 'Id', { min: 1 });
  const category = await Categories.update(id, await parse(req.body, id));
  if (!category) throw new HttpError(404, 'Category not found');
  res.json({ category });
});

export const remove = asyncHandler(async (req, res) => {
  const ok = await Categories.remove(int(req.params.id, 'Id', { min: 1 }));
  if (!ok) throw new HttpError(404, 'Category not found');
  res.json({ ok: true }); // its products stay, just without a category
});
