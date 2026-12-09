import { api, esc, getCategories, productCard, setTitle } from './common.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const state = { category: params.get('category') || '', q: params.get('q') || '', sort: params.get('sort') || 'newest', offset: 0 };
const PAGE = 24;

const url = (over = {}) => {
  const p = new URLSearchParams();
  const s = { ...state, ...over };
  if (s.category) p.set('category', s.category);
  if (s.q) p.set('q', s.q);
  if (s.sort && s.sort !== 'newest') p.set('sort', s.sort);
  const qs = p.toString();
  return '/shop.html' + (qs ? '?' + qs : '');
};

const categories = await getCategories().catch(() => []);
const current = categories.find((c) => c.slug === state.category);
const title = state.q ? `Results for “${state.q}”` : current ? current.name : 'All products';
setTitle(title);

app.innerHTML = `
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <span>Shop</span></nav>
  <h1 class="page-title">${esc(title)}</h1>
  <p class="page-sub" id="count" aria-live="polite"></p>
  <div class="toolbar">
    <div class="chips">
      <a class="chip ${state.category ? '' : 'is-active'}" href="${url({ category: '' })}">All</a>
      ${categories.map((c) => `<a class="chip ${c.slug === state.category ? 'is-active' : ''}" href="${url({ category: c.slug })}">${esc(c.name)}</a>`).join('')}
    </div>
    <label class="sr-only" for="sort">Sort by</label>
    <select class="select" id="sort">
      <option value="newest">Newest first</option>
      <option value="price_asc">Price, low to high</option>
      <option value="price_desc">Price, high to low</option>
      <option value="name">Name, A to Z</option>
    </select>
  </div>
  <div class="grid" id="grid"></div>
  <p class="more" id="more" hidden><button class="btn btn-outline" type="button" id="more-btn">Show more</button></p>`;

const grid = document.getElementById('grid');
const count = document.getElementById('count');
const more = document.getElementById('more');
const sort = document.getElementById('sort');
sort.value = state.sort;
sort.addEventListener('change', () => (location.href = url({ sort: sort.value })));

async function load() {
  try {
    const qs = new URLSearchParams({ sort: state.sort, limit: PAGE, offset: state.offset });
    if (state.category) qs.set('category', state.category);
    if (state.q) qs.set('q', state.q);
    const { products, total } = await api('/products?' + qs);
    if (state.offset === 0 && !products.length) {
      grid.outerHTML = `<div class="empty"><h2>Nothing here yet</h2><p>${state.q ? 'Try a different word, or browse everything.' : 'New pieces are on the way.'}</p><a class="btn btn-primary" href="/shop.html">Browse all products</a></div>`;
      count.textContent = '';
      return;
    }
    grid.insertAdjacentHTML('beforeend', products.map(productCard).join(''));
    state.offset += products.length;
    count.textContent = `${total} ${total === 1 ? 'piece' : 'pieces'}`;
    more.hidden = state.offset >= total;
  } catch (err) {
    grid.innerHTML = `<div class="error" role="alert">${esc(err.message)}</div>`;
  }
}
document.getElementById('more-btn').addEventListener('click', load);
load();
