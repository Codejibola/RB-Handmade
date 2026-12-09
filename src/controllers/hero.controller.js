import * as Hero from '../models/hero.model.js';
import { HttpError, asyncHandler, clean, imageUrl, int, need } from '../utils/http.js';

function parse(b) {
  const link = clean(b.buttonLink, 200) || '/shop.html';
  if (!link.startsWith('/')) throw new HttpError(400, 'Button link must start with /');
  const image = imageUrl(b.imageUrl, 'Slide image');
  if (!image) throw new HttpError(400, 'Slide image is required');
  return {
    imageUrl: image,
    headline: need(b.headline, 'Headline', 120),
    subtext: clean(b.subtext, 220),
    buttonText: clean(b.buttonText, 30) || 'Shop the collection',
    buttonLink: link,
    sortOrder: int(b.sortOrder ?? 0, 'Order', { min: 0, max: 1000 }),
  };
}

export const list = asyncHandler(async (_req, res) => {
  res.json({ slides: await Hero.list() });
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ slide: await Hero.create(parse(req.body)) });
});

export const update = asyncHandler(async (req, res) => {
  const slide = await Hero.update(int(req.params.id, 'Id', { min: 1 }), parse(req.body));
  if (!slide) throw new HttpError(404, 'Slide not found');
  res.json({ slide });
});

export const remove = asyncHandler(async (req, res) => {
  const ok = await Hero.remove(int(req.params.id, 'Id', { min: 1 }));
  if (!ok) throw new HttpError(404, 'Slide not found');
  res.json({ ok: true });
});
