import * as Products from '../models/products.model.js';
import { HttpError, asyncHandler, bool, clean, imageUrl, int, need } from '../utils/http.js';
import { uniqueSlug } from '../utils/slug.js';

const toList = (v, max, limit) => {
  const arr = Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : [];
  return arr.map((x) => clean(x, max)).filter(Boolean).slice(0, limit);
};

async function parse(body, id = null) {
  const name = need(body.name, 'Name', 120);
  const variants = toList(body.variants, 40, 20);
  const images = toList(body.images, 500, 10).map((u) => imageUrl(u, 'Product image'));
  const price = int(body.price, 'Price', { max: 100_000_000 });
  const compareAtPrice = int(body.compareAtPrice, 'Original price', { required: false, max: 100_000_000 });
  if (compareAtPrice !== null && compareAtPrice <= price) {
    throw new HttpError(400, 'Original price must be higher than the price');
  }
  return {
    name,
    slug: await uniqueSlug('products', name, id),
    description: clean(body.description, 5000),
    price,
    compareAtPrice,
    categoryId: int(body.categoryId, 'Category', { required: false, min: 1 }),
    stock: int(body.stock, 'Stock', { max: 100_000 }),
    badge: clean(body.badge, 20),
    variantLabel: variants.length ? clean(body.variantLabel, 30) || 'Option' : '',
    variants,
    images,
    isBestSeller: bool(body.isBestSeller),
    isActive: body.isActive === undefined ? true : bool(body.isActive),
  };
}

export const list = asyncHandler(async (req, res) => {
  const q = req.query;
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || 48, 1), 100);
  const offset = Math.max(parseInt(q.offset, 10) || 0, 0);
  const ids = typeof q.ids === 'string'
    ? q.ids.split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 100)
    : null;
  if (typeof q.ids === 'string' && !ids.length) return res.json({ products: [], total: 0 });

  res.json(
    await Products.list({
      category: clean(q.category, 80),
      q: clean(q.q, 80),
      sort: clean(q.sort, 20),
      bestSeller: q.bestSeller === '1',
      ids,
      includeInactive: req.isAdmin && q.all === '1',
      limit,
      offset,
    })
  );
});

export const getOne = asyncHandler(async (req, res) => {
  const product = await Products.findBySlug(clean(req.params.slug, 120), req.isAdmin);
  if (!product) throw new HttpError(404, 'We couldn’t find that product');
  res.json({ product });
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ product: await Products.create(await parse(req.body)) });
});

export const update = asyncHandler(async (req, res) => {
  const id = int(req.params.id, 'Id', { min: 1 });
  const product = await Products.update(id, await parse(req.body, id));
  if (!product) throw new HttpError(404, 'Product not found');
  res.json({ product });
});

export const remove = asyncHandler(async (req, res) => {
  const ok = await Products.remove(int(req.params.id, 'Id', { min: 1 }));
  if (!ok) throw new HttpError(404, 'Product not found');
  res.json({ ok: true });
});
