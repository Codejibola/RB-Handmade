import { api, esc, setTitle } from './common.js';
import { formatDate } from './format.js';

const app = document.getElementById('app');
setTitle('Journal');

try {
  const { posts } = await api('/journal?limit=50');
  app.innerHTML = `<h1 class="page-title">Journal</h1><p class="page-sub">Care tips, colour ideas and how things are made.</p>` +
    (posts.length
      ? `<div class="stories" style="margin-top:28px">${posts.map((p) => `<a class="story" href="/journal-post.html?slug=${encodeURIComponent(p.slug)}">
          <div class="story-img">${p.coverUrl ? `<img src="${esc(p.coverUrl)}" alt="" loading="lazy">` : ''}</div>
          <h3>${esc(p.title)}</h3><p>${esc(p.excerpt)}</p><time datetime="${esc(p.publishedAt)}">${formatDate(p.publishedAt)}</time></a>`).join('')}</div>`
      : `<div class="empty"><h2>No stories yet</h2><p>Check back soon.</p></div>`);
} catch (err) {
  app.innerHTML = `<div class="error" role="alert">${esc(err.message)}</div>`;
}
