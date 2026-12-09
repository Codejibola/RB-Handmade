// `npm run db:seed`: fills an empty store with demo categories, products, hero slides and stories
// so you can see the site working. Delete or edit them in Admin before going live.
// Skips itself if products already exist. Use `npm run db:seed -- --force` to add them anyway.
import { pathToFileURL } from 'node:url';
import { checkEnv } from '../config/env.js';
import { pool, query } from '../config/db.js';
import { setupDatabase } from './migrate.js';
import { slugify } from '../utils/slug.js';

export async function seedDemo() {
  const img = (n) => `/img/demo/${n}.svg`;

  const categories = [
    ['Clothing', 'cat-clothing'], ['Pillow Cases', 'cat-pillow-cases'], ['Chair Covers', 'cat-chair-covers'],
    ['Throws', 'cat-throws'], ['Bags', 'cat-bags'], ['Home Decor', 'cat-home-decor'],
  ];
  const catId = {};
  for (const [i, [name, art]] of categories.entries()) {
    const { rows } = await query(
      `INSERT INTO categories (name, slug, image_url, sort_order) VALUES ($1,$2,$3,$4)
       ON CONFLICT (slug) DO UPDATE SET image_url = EXCLUDED.image_url RETURNING id`,
      [name, slugify(name), img(art), i]
    );
    catId[name] = rows[0].id;
  }

  // name, category, price, was, stock, badge, bestseller, variants, art, description
  const products = [
    ['Cream cable cardigan', 'Clothing', 28000, null, 6, 'New', false, ['S', 'M', 'L'], 'demo-1',
      'A soft, relaxed cardigan crocheted in cotton-blend yarn. Warm enough for harmattan mornings, light enough for air-conditioned offices.\n\nMade to order in 5 to 7 days if your size is out of stock.'],
    ['Sage crochet cardigan', 'Clothing', 32500, null, 3, 'Handmade', true, ['S', 'M', 'L'], 'demo-2',
      'Open-weave stitches in a quiet sage green. Wear it over a plain dress or a white tee.'],
    ['Chunky oat throw', 'Throws', 45000, 52000, 4, 'New', true, [], 'demo-3',
      'A heavy, generous throw for the sofa or the foot of the bed. Roughly 130 x 170 cm. Machine washable on a gentle cycle.'],
    ['Teal stripe blanket', 'Throws', 38000, null, 2, '', false, [], 'demo-4',
      'Narrow teal and cream stripes worked in a repeating wave stitch. Only a few made each month.'],
    ['Pillow case set, cream', 'Pillow Cases', 12000, null, 12, 'Handmade', true, ['40 x 40 cm', '50 x 50 cm'], 'demo-5',
      'A pair of textured pillow cases with a hidden zip. Inserts are not included.'],
    ['Teal pillow case', 'Pillow Cases', 9500, null, 9, 'New', false, ['40 x 40 cm', '50 x 50 cm'], 'demo-6',
      'Deep teal, tight stitch, and a durable zip. Sold singly so you can mix and match.'],
    ['Chair cover set of 4', 'Chair Covers', 18000, null, 5, '', false, [], 'demo-7',
      'Stretch-fit crochet covers for dining chairs. Fit most standard backs. Custom sizes available through a custom order.'],
    ['Sage chair back cover', 'Chair Covers', 7500, null, 8, '', false, [], 'demo-8',
      'A single chair back cover to give an old chair a new life.'],
    ['Market tote bag', 'Bags', 15000, null, 7, 'Handmade', true, ['Natural', 'Sand'], 'demo-9',
      'A roomy tote with reinforced handles. Holds a laptop, a lunch box and a bottle of water.'],
    ['Mini shoulder bag', 'Bags', 22000, null, 2, '', false, [], 'demo-10',
      'A small structured bag with a lined interior and a magnetic closure.'],
    ['Woven wall hanging', 'Home Decor', 26000, null, 3, 'New', false, [], 'demo-11',
      'A round woven hanging in natural tones. Arrives ready to hang.'],
    ['Table runner', 'Home Decor', 14500, null, 10, '', false, [], 'demo-12',
      'A fringed runner for dining tables and consoles. About 35 x 180 cm.'],
  ];
  for (const [name, cat, price, was, stock, badge, best, variants, art, description] of products) {
    await query(
      `INSERT INTO products (name, slug, description, price, compare_at_price, category_id, stock, badge,
                             variant_label, variants, images, is_best_seller)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT (slug) DO NOTHING`,
      [name, slugify(name), description, price, was, catId[cat], stock, badge,
       variants.length ? (cat === 'Clothing' || cat === 'Pillow Cases' ? 'Size' : 'Colour') : '',
       variants, [img(art)], best]
    );
  }

  await query('DELETE FROM hero_slides');
  const slides = [
    ['hero-1', 'Made by hand, made for home.', 'Throws, pillow cases and everyday pieces, crocheted stitch by stitch in Nigeria.', 'Shop the collection', '/shop.html'],
    ['hero-2', 'Soft layers for every season.', 'Cardigans and wraps, made in the colours you like.', 'Shop clothing', '/shop.html?category=clothing'],
    ['hero-3', 'Something made just for you.', 'Tell us the colour, the size and the design. We will make it.', 'Request a custom piece', '/custom-order.html'],
  ];
  for (const [i, [art, h, s, b, l]] of slides.entries()) {
    await query(
      'INSERT INTO hero_slides (image_url, headline, subtext, button_text, button_link, sort_order) VALUES ($1,$2,$3,$4,$5,$6)',
      [img(art), h, s, b, l, i]
    );
  }

  const posts = [
    ['How a throw gets made', 'journal-1',
      'From choosing the yarn to the last stitch, here is what goes into one blanket.',
      'Every throw starts with the yarn. We pick cotton blends that stay soft after many washes, and we test a small square before committing to a colour.\n\n## Counting rows\nA full-size throw is about 9,000 stitches. We work in rows of 120, and we count every row twice. It is slow, and it is the reason the edges stay straight.\n\n## The finish\nEnds are woven in by hand, the throw is blocked flat to set the shape, and then it is washed once before it reaches you.'],
    ['Choosing colours for a small room', 'journal-2',
      'Three simple ideas for pulling cushions, throws and chair covers into one calm scheme.',
      'You do not need many colours. Pick one you love, one that sits quietly beside it, and one neutral.\n\n## Start with what you already own\nLook at the sofa, the curtains and the floor. Your new pieces should echo one of them, not compete with all three.\n\n## Repeat, then vary\nIf your cushions are teal, bring that teal back once more, in a small way, on a table runner or a bag hanging by the door.'],
    ['Caring for crochet', 'journal-3',
      'Wash it gently, dry it flat, and it will last for years.',
      'Crochet is tougher than it looks, but it likes patience.\n\n## Washing\nUse cool water and a mild soap. Press the water out with your hands; do not wring.\n\n## Drying\nLay the piece flat on a clean towel, reshape it, and leave it in the shade. Hanging a wet throw stretches it.'],
  ];
  for (const [title, art, excerpt, body] of posts) {
    await query(
      `INSERT INTO journal_posts (title, slug, excerpt, body, cover_url, is_published, published_at)
       VALUES ($1,$2,$3,$4,$5,true, now()) ON CONFLICT (slug) DO NOTHING`,
      [title, slugify(title), excerpt, body, img(art)]
    );
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  checkEnv();
  await setupDatabase();
  const { rows } = await query('SELECT COUNT(*)::int AS n FROM products');
  if (rows[0].n > 0 && !process.argv.includes('--force')) {
    console.log('Products already exist, so nothing was added. Use "npm run db:seed -- --force" to add the demo items anyway.');
  } else {
    await seedDemo();
    console.log('Demo products, hero slides and stories added.');
  }
  await pool.end();
}
