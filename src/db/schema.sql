-- RB Handmade schema. Safe to run more than once.

CREATE TABLE IF NOT EXISTS admin_users (
  id            SERIAL PRIMARY KEY,
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS categories (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  slug       TEXT UNIQUE NOT NULL,
  image_url  TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id               SERIAL PRIMARY KEY,
  name             TEXT NOT NULL,
  slug             TEXT UNIQUE NOT NULL,
  description      TEXT NOT NULL DEFAULT '',
  price            INTEGER NOT NULL CHECK (price >= 0),          -- naira
  compare_at_price INTEGER CHECK (compare_at_price >= 0),        -- naira, optional "was" price
  category_id      INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  stock            INTEGER NOT NULL DEFAULT 1 CHECK (stock >= 0),
  badge            TEXT NOT NULL DEFAULT '',                     -- e.g. New, Handmade
  variant_label    TEXT NOT NULL DEFAULT '',                     -- e.g. Colour
  variants         TEXT[] NOT NULL DEFAULT '{}',                 -- e.g. {Cream,Sage}
  images           TEXT[] NOT NULL DEFAULT '{}',
  is_best_seller   BOOLEAN NOT NULL DEFAULT false,
  is_active        BOOLEAN NOT NULL DEFAULT true,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_created ON products(created_at DESC);

CREATE TABLE IF NOT EXISTS orders (
  id                 SERIAL PRIMARY KEY,
  order_number       TEXT UNIQUE NOT NULL,
  customer_name      TEXT NOT NULL,
  email              TEXT NOT NULL,
  phone              TEXT NOT NULL,
  address            TEXT NOT NULL,
  city               TEXT NOT NULL,
  state              TEXT NOT NULL,
  note               TEXT NOT NULL DEFAULT '',                   -- customer's note
  subtotal           INTEGER NOT NULL,
  delivery_fee       INTEGER NOT NULL,
  total              INTEGER NOT NULL,
  -- awaiting_payment -> paid -> processing -> shipped -> delivered (or cancelled)
  status             TEXT NOT NULL DEFAULT 'awaiting_payment',
  paystack_reference TEXT UNIQUE NOT NULL,
  paid_at            TIMESTAMPTZ,
  admin_note         TEXT NOT NULL DEFAULT '',
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(lower(email));

CREATE TABLE IF NOT EXISTS order_items (
  id         SERIAL PRIMARY KEY,
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  name       TEXT NOT NULL,        -- copied at purchase time so history survives edits
  variant    TEXT NOT NULL DEFAULT '',
  price      INTEGER NOT NULL,
  quantity   INTEGER NOT NULL CHECK (quantity > 0),
  image_url  TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS custom_requests (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL DEFAULT '',
  phone       TEXT NOT NULL,
  description TEXT NOT NULL,
  budget      TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'new',   -- new, in_talks, accepted, done, declined
  admin_note  TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS journal_posts (
  id           SERIAL PRIMARY KEY,
  title        TEXT NOT NULL,
  slug         TEXT UNIQUE NOT NULL,
  excerpt      TEXT NOT NULL DEFAULT '',
  body         TEXT NOT NULL DEFAULT '',
  cover_url    TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hero_slides (
  id          SERIAL PRIMARY KEY,
  image_url   TEXT NOT NULL,
  headline    TEXT NOT NULL,
  subtext     TEXT NOT NULL DEFAULT '',
  button_text TEXT NOT NULL DEFAULT 'Shop the collection',
  button_link TEXT NOT NULL DEFAULT '/shop.html',
  sort_order  INTEGER NOT NULL DEFAULT 0
);
