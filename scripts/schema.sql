-- POS (Point of Sale) ADA CELL schema for Neon Postgres.
-- Run once on a fresh database, then `npm run seed` to create the demo users and products.

CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner', 'employee')),
  active boolean DEFAULT true NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token text PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id serial PRIMARY KEY,
  name text NOT NULL,
  category text DEFAULT 'Lainnya' NOT NULL,
  provider text DEFAULT '' NOT NULL,
  cost_price bigint DEFAULT 0 NOT NULL,
  sell_price bigint DEFAULT 0 NOT NULL,
  stock integer DEFAULT 0 NOT NULL,
  min_stock integer DEFAULT 3 NOT NULL,
  active boolean DEFAULT true NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS sales (
  id serial PRIMARY KEY,
  product_id integer REFERENCES products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  qty integer NOT NULL CHECK (qty > 0),
  unit_cost bigint DEFAULT 0 NOT NULL,
  unit_price bigint DEFAULT 0 NOT NULL,
  total bigint DEFAULT 0 NOT NULL,
  note text DEFAULT '' NOT NULL,
  created_by integer REFERENCES users(id),
  created_by_name text DEFAULT '' NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  edited_at timestamptz,
  edited_by integer REFERENCES users(id),
  edited_by_name text,
  correction_note text,
  correction_qty integer,
  correction_unit_price bigint,
  correction_sale_date date,
  correction_new_note text,
  correction_requested_by_name text,
  correction_requested_at timestamptz,
  is_pulsa boolean DEFAULT false NOT NULL,
  pulsa_saldo_used bigint CHECK (pulsa_saldo_used >= 0)
);

CREATE TABLE IF NOT EXISTS pulsa_settings (
  id integer PRIMARY KEY CHECK (id = 1),
  saldo bigint DEFAULT 0 NOT NULL CHECK (saldo >= 0),
  laba_percent numeric(5,2) DEFAULT 0 NOT NULL CHECK (laba_percent >= 0 AND laba_percent <= 100),
  updated_at timestamptz DEFAULT now() NOT NULL,
  correction_saldo bigint CHECK (correction_saldo >= 0),
  correction_laba_percent numeric(5,2) CHECK (correction_laba_percent >= 0 AND correction_laba_percent <= 100),
  correction_note text,
  correction_base_updated_at timestamptz,
  correction_requested_by_name text,
  correction_requested_at timestamptz
);

INSERT INTO pulsa_settings (id, saldo, laba_percent) VALUES (1, 0, 0) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS stock_movements (
  id serial PRIMARY KEY,
  product_id integer REFERENCES products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('in', 'out', 'return', 'sale', 'sale_edit', 'sale_void', 'sale_restore', 'create', 'adjust')),
  qty integer NOT NULL,
  stock_before integer,
  stock_after integer,
  note text DEFAULT '' NOT NULL,
  actor_id integer REFERENCES users(id),
  actor_name text DEFAULT '' NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS activity_log (
  id serial PRIMARY KEY,
  actor_id integer REFERENCES users(id),
  actor_name text DEFAULT '' NOT NULL,
  action text NOT NULL,
  detail text DEFAULT '' NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sales_created_at ON sales (created_at);
CREATE INDEX IF NOT EXISTS idx_stock_movements_created_at ON stock_movements (created_at);
CREATE INDEX IF NOT EXISTS idx_activity_log_created_at ON activity_log (created_at);
