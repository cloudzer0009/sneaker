const pool = require('./db');
const bcrypt = require('bcryptjs');

async function ensureAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) return;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address.');
  }
  if (!/^\d+$/.test(password) || password.length < 8) {
    throw new Error('ADMIN_PASSWORD must contain at least 8 digits.');
  }

  const existing = await pool.query(
    'SELECT id, role FROM users WHERE email = $1',
    [email]
  );

  if (existing.rows[0]) {
    const passwordHash = await bcrypt.hash(password, 12);
    await pool.query(
      'UPDATE users SET role = $1, password_hash = $2 WHERE id = $3',
      ['admin', passwordHash, existing.rows[0].id]
    );
    console.log(`Admin account ensured for ${email}.`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'admin')`,
    ['Admin', email, passwordHash]
  );
  console.log(`Admin account created for ${email}.`);
}

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
      stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
      image_url TEXT,
      description TEXT NOT NULL DEFAULT '',
      sizes JSONB NOT NULL DEFAULT '[6,7,8,9,10,11,12]'::jsonb,
      colors JSONB NOT NULL DEFAULT '["white"]'::jsonb,
      rating NUMERIC(2, 1) NOT NULL DEFAULT 4.5,
      tag TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id SERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      size TEXT NOT NULL,
      quantity INT NOT NULL CHECK (quantity > 0),
      color TEXT NOT NULL DEFAULT '',
      UNIQUE (user_id, product_id, size, color)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id),
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      payment_method TEXT NOT NULL DEFAULT '',
      total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INT NOT NULL REFERENCES products(id),
      size TEXT NOT NULL,
      quantity INT NOT NULL CHECK (quantity > 0),
      price_at_purchase NUMERIC(10, 2) NOT NULL CHECK (price_at_purchase >= 0)
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS cart_items_user_id_idx ON cart_items(user_id);
    CREATE INDEX IF NOT EXISTS orders_user_id_created_at_idx ON orders(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON order_items(order_id);
  `);

  await ensureAdmin();
}

module.exports = initDb;
