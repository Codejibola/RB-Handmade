import { api, esc, setTitle } from './common.js';
import { formatDate, renderBody } from './format.js';

const app = document.getElementById('app');
const slug = new URLSearchParams(location.search).get('slug');

try {
  if (!slug) throw Object.assign(new Error(''), { status: 404 });
  const { post } = await api(`/journal/${encodeURIComponent(slug)}`);
  setTitle(post.title);
  app.innerHTML = `<article class="article">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/journal.html">Journal</a></nav>
    <h1 class="page-title">${esc(post.title)}</h1>
    <p class="page-sub">${post.publishedAt ? formatDate(post.publishedAt) : 'Draft, only you can see this'}</p>
    ${post.coverUrl ? `<div class="article-cover"><img src="${esc(post.coverUrl)}" alt=""></div>` : ''}
    <div class="prose">${renderBody(post.body)}</div>
    <p style="margin-top:36px"><a class="btn btn-outline" href="/journal.html">More stories</a></p>
  </article>`;
} catch (err) {
  app.innerHTML = `<div class="empty"><h2>We couldn’t find that story</h2><p>${err.status === 404 ? 'It may have been removed.' : esc(err.message)}</p><a class="btn btn-primary" href="/journal.html">Back to the journal</a></div>`;
}
