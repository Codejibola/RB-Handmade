import { formatDate } from './format.js';
import { api, esc, getCategories, getSettings, icon, productCard, railSection, setTitle, waLink } from './common.js';

const app = document.getElementById('app');
setTitle('');

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function heroHtml(slides) {
  const list = slides.length
    ? slides
    : [{ imageUrl: '', headline: 'Made by hand, made for home.', subtext: 'Throws, pillow cases and everyday pieces, crocheted stitch by stitch in Nigeria.', buttonText: 'Shop the collection', buttonLink: '/shop.html' }];
  return `<section class="hero" aria-roledescription="carousel" aria-label="Featured">
    ${list.map((s, i) => `
      <div class="slide ${s.imageUrl ? '' : 'plain'} ${i === 0 ? 'is-active' : ''}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${list.length}">
        ${s.imageUrl ? `<img src="${esc(s.imageUrl)}" alt="" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}>` : ''}
        <div class="hero-copy">
          ${i === 0 ? '<h1>' : '<h2 class="h1">'}${esc(s.headline)}${i === 0 ? '</h1>' : '</h2>'}
          ${s.subtext ? `<p>${esc(s.subtext)}</p>` : ''}
          <a class="btn btn-light" href="${esc(s.buttonLink)}">${esc(s.buttonText)}</a>
        </div>
      </div>`).join('')}
    ${list.length > 1 ? `<div class="dots">${list.map((_, i) => `<button class="dot ${i === 0 ? 'is-active' : ''}" type="button" aria-label="Show slide ${i + 1}"></button>`).join('')}</div>` : ''}
  </section>`;
}

// Hero timing. FADE must match the opacity transition on `.slide` in store.css (0.7s).
const INTERVAL = 4500; // how long each slide stays before the next one fades in
const FADE = 700;
const ZOOM = 1.10;     // 8% zoom: noticeable but gentle. Raise to 1.12 for a stronger effect.

// Slow zoom on a slide's photo. Slides alternate: one zooms in, the next zooms out.
// It keeps moving while the slide fades out, so the motion never stops mid-switch.
let zoomingIn = true;
function drift(slide) {
  const img = slide.querySelector('img');
  if (!img || reduceMotion) return;
  const [from, to] = zoomingIn ? [1, ZOOM] : [ZOOM, 1];
  zoomingIn = !zoomingIn;
  img.getAnimations().forEach((a) => a.cancel());
  img.animate(
    [{ transform: `scale(${from})` }, { transform: `scale(${to})` }],
    { duration: INTERVAL + FADE, easing: 'linear', fill: 'forwards' }
  );
}

function initHero(root) {
  const slides = [...root.querySelectorAll('.slide')];
  const dots = [...root.querySelectorAll('.dot')];
  if (slides.length < 2) {
    // A single slide has nothing to switch to, so it just breathes in and out.
    const img = slides[0]?.querySelector('img');
    if (img && !reduceMotion) {
      img.animate([{ transform: 'scale(1)' }, { transform: `scale(${ZOOM})` }], { duration: 14000, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });
    }
    return;
  }
  let current = 0;
  let timer;
  const show = (n) => {
    current = (n + slides.length) % slides.length;
    slides.forEach((s, k) => {
      s.classList.toggle('is-active', k === current);
      s.inert = k !== current;
    });
    dots.forEach((d, k) => {
      d.classList.toggle('is-active', k === current);
      d.toggleAttribute('aria-current', k === current);
    });
    drift(slides[current]);
  };
  const stop = () => clearInterval(timer);
  const play = () => {
    stop();
    if (!reduceMotion) timer = setInterval(() => show(current + 1), INTERVAL);
  };
  dots.forEach((d, k) => d.addEventListener('click', () => { show(k); play(); }));
  root.addEventListener('mouseenter', stop);
  root.addEventListener('mouseleave', play);
  root.addEventListener('focusin', stop);
  root.addEventListener('focusout', play);
  show(0);
  play();
}

const trust = (settings) => `<section class="trust" aria-label="Why shop with us">
  <div class="trust-item">${icon('yarn')}<div><b>Handmade in Nigeria</b><span>Every piece, by hand</span></div></div>
  <div class="trust-item">${icon('shield')}<div><b>Secure payment</b><span>Cards, transfer and USSD via Paystack</span></div></div>
  <div class="trust-item">${icon('truck')}<div><b>Nationwide delivery</b><span>All 36 states and the FCT</span></div></div>
  <div class="trust-item">${icon('returns')}<div><b>Easy returns</b><span>Within 7 days</span></div></div>
  <div class="trust-item">${icon('whatsapp')}<div><b>WhatsApp support</b><span>Reply within the hour</span></div></div>
</section>`;

function tiles(categories) {
  const top = categories.slice(0, 4);
  if (top.length < 2) return '';
  return `<section class="section" aria-labelledby="cat-h">
    <div class="section-head"><div><h2 id="cat-h">Shop by category</h2><p>Find the right piece for every corner of your home</p></div><a class="link-more" href="/shop.html">View all</a></div>
    <div class="tiles">${top.map((c) => `<a class="tile" href="/shop.html?category=${encodeURIComponent(c.slug)}"><img src="${esc(c.imageUrl || '/img/placeholder.svg')}" alt="" loading="lazy"><span><b>${esc(c.name)}</b><small>${c.productCount} ${c.productCount === 1 ? 'piece' : 'pieces'}</small></span></a>`).join('')}</div>
  </section>`;
}

// Live photos from Unsplash (free to use commercially under the Unsplash License, no people in either).
// If one ever fails to load, the page falls back to the local picture named in data-fallback.
// To use your own photos later, put them in public/img/site and point these two lines at them.
const PHOTO = {
  feature: 'https://images.unsplash.com/photo-1648005539099-709d5be525fb?auto=format&fit=crop&w=1200&q=75', // yarn and crochet hook on a blanket
  custom: 'https://images.unsplash.com/photo-1759722667490-e5fd31b8dbd5?auto=format&fit=crop&w=1400&q=75',  // armchair with a cream throw
};

const feature = `<section class="section feature" aria-labelledby="feat-h">
  <div class="feature-img"><img src="${PHOTO.feature}" data-fallback="/img/site/feature.svg" alt="" loading="lazy"></div>
  <div>
    <h2 id="feat-h">Crocheted, stitch by stitch</h2>
    <ul>
      <li>${icon('yarn')}<div><b>Yarn chosen for softness</b><span>Soft, durable yarns that keep their shape wash after wash.</span></div></li>
      <li>${icon('needle')}<div><b>Finished by hand</b><span>Ends are woven in and every piece is checked before it leaves us.</span></div></li>
      <li>${icon('sparkle')}<div><b>Made in small batches</b><span>So colours and sizes can be adjusted for you.</span></div></li>
    </ul>
  </div>
</section>`;

const banner = (settings) => `<section class="section banner" aria-labelledby="custom-h">
  <div class="banner-copy">
    <h2 id="custom-h">Want a specific colour, size or design? Tell RB.</h2>
    <p>Send us your idea and we will tell you what is possible, how long it takes and what it costs.</p>
    <div class="actions">
      <a class="btn btn-light" href="/custom-order.html">Request a custom piece</a>
      ${settings.whatsappNumber ? `<a class="btn btn-outline" href="${waLink(settings.whatsappNumber, 'Hello RB Handmade, I would like a custom piece.')}" rel="noopener">Chat on WhatsApp</a>` : ''}
    </div>
  </div>
  <div class="banner-img"><img src="${PHOTO.custom}" data-fallback="/img/site/custom.svg" alt="" loading="lazy"></div>
</section>`;

const stories = (posts) => posts.length ? `<section class="section" aria-labelledby="j-h">
  <div class="section-head"><div><h2 id="j-h">From the journal</h2><p>Care tips, colour ideas and how things are made</p></div><a class="link-more" href="/journal.html">View all</a></div>
  <div class="stories">${posts.map((p) => `<a class="story" href="/journal-post.html?slug=${encodeURIComponent(p.slug)}">
    <div class="story-img">${p.coverUrl ? `<img src="${esc(p.coverUrl)}" alt="" loading="lazy">` : ''}</div>
    <h3>${esc(p.title)}</h3><p>${esc(p.excerpt)}</p><time datetime="${esc(p.publishedAt)}">${formatDate(p.publishedAt)}</time></a>`).join('')}</div>
</section>` : '';

const insta = (products, handle) => products.length >= 3 && handle ? `<section class="section" aria-labelledby="ig-h">
  <div class="section-head"><div><h2 id="ig-h">@${esc(handle)}</h2><p>Follow along for new pieces and works in progress</p></div><a class="link-more" href="https://instagram.com/${encodeURIComponent(handle)}" rel="noopener">${icon('instagram')} Follow on Instagram</a></div>
  <div class="insta">${products.slice(0, 6).map((p) => `<a href="https://instagram.com/${encodeURIComponent(handle)}" rel="noopener" aria-label="Open Instagram"><img src="${esc(p.images?.[0] || '/img/placeholder.svg')}" alt="" loading="lazy"></a>`).join('')}</div>
</section>` : '';

try {
  const [{ settings }, categories, hero, fresh, best, journal] = await Promise.all([
    getSettings(), getCategories(),
    api('/hero'), api('/products?sort=newest&limit=10'),
    api('/products?bestSeller=1&limit=10'), api('/journal?limit=3'),
  ]);

  app.innerHTML = [
    heroHtml(hero.slides),
    trust(settings),
    fresh.products.length ? railSection({ id: 'new', title: 'New arrivals', sub: 'Fresh off the hook this week', products: fresh.products }) : `<div class="empty"><h2>The shelves are being restocked</h2><p>Add your first products from the admin panel at /admin.</p></div>`,
    tiles(categories),
    best.products.length ? railSection({ id: 'best', title: 'Best sellers', sub: 'The pieces people come back for', products: best.products }) : '',
    feature,
    banner(settings),
    stories(journal.posts),
    insta(fresh.products, settings.instagramHandle),
  ].join('');
  initHero(app.querySelector('.hero'));
  app.querySelectorAll('img[data-fallback]').forEach((img) =>
    img.addEventListener('error', () => { img.src = img.dataset.fallback; }, { once: true })
  );
} catch (err) {
  app.innerHTML = `<div class="empty"><h2>We couldn’t load the shop</h2><p>${esc(err.message)}</p><a class="btn btn-primary" href="/">Try again</a></div>`;
}