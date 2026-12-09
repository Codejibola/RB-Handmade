import * as Journal from '../models/journal.model.js';
import { HttpError, asyncHandler, bool, clean, imageUrl, int, need } from '../utils/http.js';
import { uniqueSlug } from '../utils/slug.js';

async function parse(body, id = null) {
  const title = need(body.title, 'Title', 150);
  return {
    title,
    slug: await uniqueSlug('journal_posts', title, id),
    excerpt: clean(body.excerpt, 300),
    body: clean(body.body, 20000),
    coverUrl: imageUrl(body.coverUrl, 'Cover image'),
    isPublished: bool(body.isPublished),
  };
}

// Visitors only get published posts. The owner can pass ?all=1 to see drafts too.
export const list = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);
  const posts = await Journal.list({ includeDrafts: req.isAdmin && req.query.all === '1', limit });
  // The list view doesn't need the full text.
  res.json({ posts: posts.map(({ body, ...rest }) => (req.isAdmin ? { ...rest, body } : rest)) });
});

export const getOne = asyncHandler(async (req, res) => {
  const post = await Journal.findBySlug(clean(req.params.slug, 160), req.isAdmin);
  if (!post) throw new HttpError(404, 'We couldn’t find that story');
  res.json({ post });
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ post: await Journal.create(await parse(req.body)) });
});

export const update = asyncHandler(async (req, res) => {
  const id = int(req.params.id, 'Id', { min: 1 });
  const post = await Journal.update(id, await parse(req.body, id));
  if (!post) throw new HttpError(404, 'Story not found');
  res.json({ post });
});

export const remove = asyncHandler(async (req, res) => {
  const ok = await Journal.remove(int(req.params.id, 'Id', { min: 1 }));
  if (!ok) throw new HttpError(404, 'Story not found');
  res.json({ ok: true });
});
