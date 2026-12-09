// End-to-end smoke test. Needs Postgres (DATABASE_URL in .env). Paystack is replaced by a tiny local mock,
// so no real key and no real money is involved. Run with: npm test
import crypto from 'node:crypto';
import http from 'node:http';

// Point the app at the mock BEFORE it loads its config.
process.env.PAYSTACK_BASE_URL = 'http://127.0.0.1:4010';
process.env.PAYSTACK_SECRET_KEY = 'sk_test_mock_secret';
process.env.NODE_ENV = 'development';

const { createApp } = await import('../server.js');
const { setupDatabase } = await import('../src/db/migrate.js');
const { seedDemo } = await import('../src/db/seed.js');
const { pool, query } = await import('../src/config/db.js');
const { env } = await import('../src/config/env.js');

// ---- mock Paystack ----
const txs = new Map();
const mock = http
  .createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');
      if (req.method === 'POST' && req.url === '/transaction/initialize') {
        const d = JSON.parse(body);
        txs.set(d.reference, { amount: d.amount, status: 'abandoned' });
        return res.end(JSON.stringify({ status: true, data: { authorization_url: `https://checkout.paystack.com/${d.reference}`, reference: d.reference } }));
      }
      const m = req.url.match(/^\/transaction\/verify\/(.+)$/);
      if (m && txs.has(m[1])) {
        const t = txs.get(m[1]);
        return res.end(JSON.stringify({ status: true, data: { status: t.status, amount: t.amount, currency: 'NGN', reference: m[1] } }));
      }
      res.statusCode = 404;
      res.end(JSON.stringify({ status: false, message: 'not found' }));
    });
  })
  .listen(4010);

await setupDatabase();
if ((await query('SELECT COUNT(*)::int AS n FROM products')).rows[0].n === 0) await seedDemo();

const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;

// ---- tiny helpers ----
let passed = 0;
const failures = [];
function check(name, condition, detail = '') {
  if (condition) passed++;
  else failures.push(`${name} ${detail}`);
}
let cookie = '';
async function api(method, path, body, { admin = false, raw, headers = {} } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), ...(admin ? { Cookie: cookie } : {}), ...headers },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, headers: res.headers };
}

const customer = (over = {}) => ({
  name: 'Test Buyer', email: 'buyer@test.invalid', phone: '08012345678',
  address: '12 Test Street', city: 'Ikeja', state: 'Lagos', ...over,
});

try {
  // --- catalogue ---
  const list = await api('GET', '/api/products');
  check('products list', list.status === 200 && list.json.products.length >= 12);
  const withVariant = list.json.products.find((p) => p.variants.length && p.stock > 3);
  const plain = list.json.products.find((p) => !p.variants.length && p.stock > 3);
  check('search works', (await api('GET', '/api/products?q=throw')).json.products.length > 0);
  check('category filter works', (await api('GET', '/api/products?category=bags')).json.products.every((p) => p.categorySlug === 'bags'));
  check('settings public', (await api('GET', '/api/settings')).json.states.length === 37);

  // --- checkout validation ---
  check('rejects empty bag', (await api('POST', '/api/orders/checkout', { customer: customer(), items: [] })).status === 400);
  check('rejects bad state', (await api('POST', '/api/orders/checkout', { customer: customer({ state: 'Narnia' }), items: [{ productId: plain.id, quantity: 1 }] })).status === 400);
  check('requires variant', (await api('POST', '/api/orders/checkout', { customer: customer(), items: [{ productId: withVariant.id, quantity: 1 }] })).status === 400);
  const over = await api('POST', '/api/orders/checkout', { customer: customer(), items: [{ productId: plain.id, quantity: 20 }] });
  check('rejects quantity above stock', over.status === 409, JSON.stringify(over.json));

  // --- real checkout: client cannot choose the price ---
  const co = await api('POST', '/api/orders/checkout', {
    customer: customer(),
    items: [{ productId: plain.id, quantity: 2, price: 1 }, { productId: withVariant.id, quantity: 1, variant: withVariant.variants[0] }],
  });
  check('checkout ok', co.status === 201 && co.json.authorizationUrl?.includes('checkout.paystack.com'), JSON.stringify(co.json));
  const ref = co.json.authorizationUrl.split('/').pop();
  const expectedSubtotal = plain.price * 2 + withVariant.price;
  const { rows: [o1] } = await query('SELECT * FROM orders WHERE paystack_reference = $1', [ref]);
  check('server computed subtotal', o1.subtotal === expectedSubtotal);
  check('flat delivery fee applied', o1.delivery_fee === 3500 || expectedSubtotal >= 50000, `fee=${o1.delivery_fee}`);
  check('paystack amount in kobo', txs.get(ref).amount === o1.total * 100);
  check('order starts unpaid', o1.status === 'awaiting_payment');
  check('unpaid order not trackable', (await api('POST', '/api/orders/track', { orderNumber: o1.order_number, email: 'buyer@test.invalid' })).status === 404);

  // --- customer comes back before paying ---
  check('verify before paying = abandoned', (await api('GET', `/api/payments/verify/${ref}`)).json.status === 'abandoned');
  const stockBefore = (await query('SELECT stock FROM products WHERE id = $1', [plain.id])).rows[0].stock;

  // --- paid: verify marks it paid, once ---
  txs.get(ref).status = 'success';
  const v1 = await api('GET', `/api/payments/verify/${ref}`);
  check('verify marks paid', v1.json.status === 'paid' && v1.json.orderNumber === o1.order_number, JSON.stringify(v1.json));
  await api('GET', `/api/payments/verify/${ref}`);
  const stockAfter = (await query('SELECT stock FROM products WHERE id = $1', [plain.id])).rows[0].stock;
  check('stock reduced exactly once', stockBefore - stockAfter === 2, `${stockBefore} -> ${stockAfter}`);
  check('verify unknown ref = 404', (await api('GET', '/api/payments/verify/nope')).status === 404);

  // --- webhook ---
  const sign = (raw) => crypto.createHmac('sha512', env.paystackSecret).update(raw).digest('hex');
  const co2 = await api('POST', '/api/orders/checkout', { customer: customer({ email: 'second@test.invalid', state: 'Kano' }), items: [{ productId: plain.id, quantity: 1 }] });
  const ref2 = co2.json.authorizationUrl.split('/').pop();
  const event = (amount) => JSON.stringify({ event: 'charge.success', data: { reference: ref2, amount, currency: 'NGN', status: 'success' } });
  const total2 = txs.get(ref2).amount;

  check('webhook rejects bad signature', (await api('POST', '/api/payments/webhook', null, { raw: event(total2), headers: { 'Content-Type': 'application/json', 'x-paystack-signature': 'bad' } })).status === 401);
  await api('POST', '/api/payments/webhook', null, { raw: event(100), headers: { 'Content-Type': 'application/json', 'x-paystack-signature': sign(event(100)) } });
  await new Promise((r) => setTimeout(r, 300));
  check('webhook underpayment ignored', (await query('SELECT status FROM orders WHERE paystack_reference = $1', [ref2])).rows[0].status === 'awaiting_payment');
  const good = event(total2);
  const w = await api('POST', '/api/payments/webhook', null, { raw: good, headers: { 'Content-Type': 'application/json', 'x-paystack-signature': sign(good) } });
  await new Promise((r) => setTimeout(r, 300));
  check('webhook accepted', w.status === 200);
  check('webhook marks paid', (await query('SELECT status FROM orders WHERE paystack_reference = $1', [ref2])).rows[0].status === 'paid');
  await api('POST', '/api/payments/webhook', null, { raw: good, headers: { 'Content-Type': 'application/json', 'x-paystack-signature': sign(good) } });
  await new Promise((r) => setTimeout(r, 300));
  const stock3 = (await query('SELECT stock FROM products WHERE id = $1', [plain.id])).rows[0].stock;
  check('webhook replay does not double-deduct', stockAfter - stock3 === 1, `${stockAfter} -> ${stock3}`);

  // --- tracking ---
  check('track works', (await api('POST', '/api/orders/track', { orderNumber: o1.order_number.toLowerCase(), email: 'BUYER@test.invalid' })).json.order?.total === o1.total);
  check('track wrong email = 404', (await api('POST', '/api/orders/track', { orderNumber: o1.order_number, email: 'x@test.invalid' })).status === 404);

  // --- admin auth ---
  check('admin routes locked', (await api('GET', '/api/orders')).status === 401);
  check('bad login rejected', (await api('POST', '/api/auth/login', { email: env.adminEmail, password: 'wrong' })).status === 401);
  const login = await api('POST', '/api/auth/login', { email: env.adminEmail, password: env.adminPassword });
  check('login ok', login.status === 200);
  cookie = login.headers.get('set-cookie').split(';')[0];
  check('me ok', (await api('GET', '/api/auth/me', null, { admin: true })).json.email === env.adminEmail);

  // --- admin orders ---
  const orders = await api('GET', '/api/orders', null, { admin: true });
  check('orders list hides unpaid by default', orders.json.orders.every((o) => o.status !== 'awaiting_payment'));
  const id1 = o1.id;
  const shipped = await api('PATCH', `/api/orders/${id1}`, { status: 'shipped', adminNote: 'Sent via GIG' }, { admin: true });
  check('status update', shipped.json.order?.status === 'shipped' && shipped.json.order.adminNote === 'Sent via GIG');
  const cancel = await api('PATCH', `/api/orders/${id1}`, { status: 'cancelled' }, { admin: true });
  const restocked = (await query('SELECT stock FROM products WHERE id = $1', [plain.id])).rows[0].stock;
  check('cancel restocks', cancel.json.order?.status === 'cancelled' && restocked === stock3 + 2, `${stock3} -> ${restocked}`);
  check('cancelled order stays cancelled', (await api('PATCH', `/api/orders/${id1}`, { status: 'paid' }, { admin: true })).status === 400);

  // --- admin: products, categories, uploads ---
  const cat = (await api('POST', '/api/categories', { name: 'Test Category' }, { admin: true })).json.category;
  check('category created', cat?.slug === 'test-category');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const form = new FormData();
  form.append('images', new Blob([png], { type: 'image/png' }), 'x.png');
  const up = await fetch(base + '/api/uploads', { method: 'POST', headers: { Cookie: cookie }, body: form });
  const upJson = await up.json();
  check('upload ok', up.status === 201 && upJson.urls[0].startsWith('/uploads/'), JSON.stringify(upJson));
  check('uploaded file is served', (await fetch(base + upJson.urls[0])).status === 200);
  const badForm = new FormData();
  badForm.append('images', new Blob(['<script>'], { type: 'text/html' }), 'x.html');
  check('upload rejects non-images', (await fetch(base + '/api/uploads', { method: 'POST', headers: { Cookie: cookie }, body: badForm })).status === 400);
  check('upload needs login', (await fetch(base + '/api/uploads', { method: 'POST', body: form })).status === 401);

  const created = await api('POST', '/api/products', { name: 'Test Product', price: 5000, stock: 4, categoryId: cat.id, images: upJson.urls, variants: 'Red, Blue', variantLabel: 'Colour', isActive: false }, { admin: true });
  check('product created', created.status === 201 && created.json.product.variants.length === 2, JSON.stringify(created.json));
  check('hidden product not public', (await api('GET', '/api/products/test-product')).status === 404);
  check('hidden product visible to owner', (await api('GET', '/api/products/test-product', null, { admin: true })).status === 200);
  const upd = await api('PUT', `/api/products/${created.json.product.id}`, { ...created.json.product, isActive: true, price: 5500 }, { admin: true });
  check('product published', upd.json.product?.isActive === true && upd.json.product.price === 5500, JSON.stringify(upd.json));
  check('bad image url rejected', (await api('POST', '/api/products', { name: 'X', price: 1, stock: 1, images: ['javascript:alert(1)'] }, { admin: true })).status === 400);
  check('product deleted', (await api('DELETE', `/api/products/${created.json.product.id}`, null, { admin: true })).status === 200);
  check('category deleted', (await api('DELETE', `/api/categories/${cat.id}`, null, { admin: true })).status === 200);

  // --- journal ---
  const post = (await api('POST', '/api/journal', { title: 'Draft story', body: 'Hello', isPublished: false }, { admin: true })).json.post;
  check('draft hidden from public', !(await api('GET', '/api/journal')).json.posts.some((p) => p.id === post.id));
  check('draft visible to owner', (await api('GET', '/api/journal?all=1', null, { admin: true })).json.posts.some((p) => p.id === post.id));
  await api('PUT', `/api/journal/${post.id}`, { ...post, isPublished: true }, { admin: true });
  check('published story is public', (await api('GET', `/api/journal/${post.slug}`)).json.post?.body === 'Hello');
  await api('DELETE', `/api/journal/${post.id}`, null, { admin: true });

  // --- custom requests ---
  check('custom request needs detail', (await api('POST', '/api/custom-requests', { name: 'A', phone: '0801234567', description: 'hi' })).status === 400);
  check('custom request created', (await api('POST', '/api/custom-requests', { name: 'Ada', phone: '08012345678', description: 'A cream throw, 150 x 200 cm' })).status === 201);
  const reqs = await api('GET', '/api/custom-requests', null, { admin: true });
  check('custom request listed', reqs.json.requests.some((r) => r.name === 'Ada'));
  const rid = reqs.json.requests.find((r) => r.name === 'Ada').id;
  check('custom request updated', (await api('PATCH', `/api/custom-requests/${rid}`, { status: 'in_talks' }, { admin: true })).json.request?.status === 'in_talks');
  await api('DELETE', `/api/custom-requests/${rid}`, null, { admin: true });

  // --- settings change flows into checkout ---
  const s = (await api('GET', '/api/settings')).json.settings;
  await api('PUT', '/api/settings', { ...s, deliveryFee: 4200, whatsappNumber: '0803 123 4567' }, { admin: true });
  check('settings saved', (await api('GET', '/api/settings')).json.settings.whatsappNumber === '2348031234567');
  const co3 = await api('POST', '/api/orders/checkout', { customer: customer({ state: 'Kano' }), items: [{ productId: plain.id, quantity: 1 }] });
  const { rows: [o3] } = await query('SELECT delivery_fee FROM orders WHERE paystack_reference = $1', [co3.json.authorizationUrl.split('/').pop()]);
  check('new delivery fee used', o3.delivery_fee === 4200);
  await api('PUT', '/api/settings', { ...s }, { admin: true });

  // --- dashboard + password ---
  const stats = await api('GET', '/api/stats', null, { admin: true });
  check('dashboard stats', typeof stats.json.revenueAllTime === 'number');
  check('short password rejected', (await api('POST', '/api/auth/change-password', { currentPassword: env.adminPassword, newPassword: 'short' }, { admin: true })).status === 400);

  // --- pages ---
  check('404 json for unknown api', (await api('GET', '/api/nope')).status === 404);
  const home = await fetch(base + '/');
  check('storefront served', home.status === 200 && (await home.text()).includes('RB Handmade'));
  check('admin served', (await fetch(base + '/admin/')).status === 200);
} catch (err) {
  failures.push('Unexpected error: ' + err.stack);
} finally {
  await query(`DELETE FROM orders WHERE email LIKE '%@test.invalid'`);
  server.close();
  mock.close();
  await pool.end();
}

console.log(`\n${passed} checks passed${failures.length ? `, ${failures.length} FAILED:` : '.'}`);
failures.forEach((f) => console.log(' ✗ ' + f));
process.exit(failures.length ? 1 : 0);
