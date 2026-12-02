require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('./db');
const initDb = require('./initDb');

if (!process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.length < 32)) {
  throw new Error('Set JWT_SECRET before starting; production secrets must be at least 32 characters.');
}

const app = express();
const port = Number(process.env.PORT) || 5000;
const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5500',
  'https://sneaker.up.railway.app',
  ...[process.env.CLIENT_URL, process.env.FRONTEND_URL, process.env.RAILWAY_STATIC_URL]
    .filter(Boolean)
    .flatMap((value) => value.split(',').map((origin) => origin.trim().replace(/\/$/, '')))
]);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin.replace(/\/$/, ''))) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS.'));
  }
}));
app.use(express.json({ limit: '100kb' }));
app.use((req, res, next) => {
  if (req.body !== undefined && (req.body === null || typeof req.body !== 'object' || Array.isArray(req.body))) {
    return res.status(400).json({ error: 'Request body must be a JSON object.' });
  }
  return next();
});

const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const authRequired = (req, res, next) => {
  const match = req.get('authorization')?.match(/^Bearer (.+)$/);
  if (!match) return res.status(401).json({ error: 'Authentication required.' });
  try {
    req.user = jwt.verify(match[1], process.env.JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
};
const adminRequired = asyncRoute(async (req, res, next) => {
  const { rows } = await pool.query('SELECT role FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0] || rows[0].role !== 'admin') return res.status(403).json({ error: 'Admin access required.' });
  req.user.role = rows[0].role;
  return next();
});
const validProductValues = ({ price, stock, sizes, colors, rating }) =>
  Number.isFinite(Number(price)) && Number(price) >= 0 &&
  Number.isInteger(Number(stock)) && Number(stock) >= 0 &&
  (sizes === undefined || (Array.isArray(sizes) && sizes.length > 0)) &&
  (colors === undefined || (Array.isArray(colors) && colors.length > 0)) &&
  (rating === undefined || (Number.isFinite(Number(rating)) && Number(rating) >= 0 && Number(rating) <= 5));
const publicProduct = (row) => ({
  id: row.slug,
  dbId: row.id,
  name: row.name,
  brand: row.brand,
  cat: row.category,
  price: Number(row.price),
  stock: row.stock,
  image: row.image_url,
  description: row.description,
  sizes: row.sizes,
  colors: row.colors,
  rating: Number(row.rating),
  tag: row.tag
});

app.get('/api/health', asyncRoute(async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok' });
}));

app.get('/api/products', asyncRoute(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM products ORDER BY id');
  res.json(rows.map(publicProduct));
}));

app.get('/api/products/:slug', asyncRoute(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM products WHERE slug = $1', [req.params.slug]);
  if (!rows[0]) return res.status(404).json({ error: 'Product not found.' });
  return res.json(publicProduct(rows[0]));
}));

app.post('/api/products', authRequired, adminRequired, asyncRoute(async (req, res) => {
  const { slug, name, brand, category, price, stock, image_url, description, sizes, colors, rating, tag } = req.body;
  if (typeof slug !== 'string' || typeof name !== 'string' || name.trim().length < 1 ||
      typeof brand !== 'string' || brand.trim().length < 1 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || typeof category !== 'string' ||
      !validProductValues({ price, stock, sizes, colors, rating })) {
    return res.status(400).json({ error: 'Product slug, name, brand, category, price, and stock are required.' });
  }
  const { rows } = await pool.query(
    `INSERT INTO products (slug, name, brand, category, price, stock, image_url, description, sizes, colors, rating, tag)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12)
     RETURNING *`,
    [slug, name.trim(), brand.trim(), category.trim(), Number(price), Number(stock), image_url || null,
      description || '', JSON.stringify(sizes || [6, 7, 8, 9, 10, 11, 12]), JSON.stringify(colors || ['white']),
      Number(rating) || 4.5, tag || null]
  );
  return res.status(201).json(publicProduct(rows[0]));
}));

app.put('/api/products/:slug', authRequired, adminRequired, asyncRoute(async (req, res) => {
  const { name, brand, category, price, stock, image_url, description, sizes, colors, rating, tag } = req.body;
  if (typeof name !== 'string' || name.trim().length < 1 || typeof brand !== 'string' || brand.trim().length < 1 ||
      typeof category !== 'string' ||
      !validProductValues({ price, stock, sizes, colors, rating })) {
    return res.status(400).json({ error: 'Product name, brand, category, price, and stock are required.' });
  }
  const { rows } = await pool.query(
    `UPDATE products SET name = $1, brand = $2, category = $3, price = $4, stock = $5,
       image_url = $6, description = $7, sizes = $8::jsonb, colors = $9::jsonb, rating = $10, tag = $11
     WHERE slug = $12 RETURNING *`,
    [name.trim(), brand.trim(), category.trim(), Number(price), Number(stock), image_url || null,
      description || '', JSON.stringify(sizes || [6, 7, 8, 9, 10, 11, 12]), JSON.stringify(colors || ['white']),
      Number(rating) || 4.5, tag || null, req.params.slug]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Product not found.' });
  return res.json(publicProduct(rows[0]));
}));

app.delete('/api/products/:slug', authRequired, adminRequired, asyncRoute(async (req, res) => {
  const result = await pool.query('DELETE FROM products WHERE slug = $1', [req.params.slug]);
  if (!result.rowCount) return res.status(404).json({ error: 'Product not found.' });
  return res.status(204).end();
}));

app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const { name, email, password } = req.body;
  if (typeof name !== 'string' || name.trim().length < 2 ||
      typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Enter a valid name, email, and password with at least 8 characters.' });
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     RETURNING id, name, email, role`,
    [name.trim(), email.trim().toLowerCase(), passwordHash]
  );
  const user = rows[0];
  const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
  return res.status(201).json({ token, user });
}));

app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const { rows } = await pool.query('SELECT id, name, email, password_hash, role FROM users WHERE email = $1', [email]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }
  const publicUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  const token = jwt.sign(publicUser, process.env.JWT_SECRET, { expiresIn: '7d' });
  return res.json({ token, user: publicUser });
}));

app.get('/api/auth/me', authRequired, asyncRoute(async (req, res) => {
  const { rows } = await pool.query('SELECT id, name, email, role FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) return res.status(401).json({ error: 'Account no longer exists.' });
  return res.json(rows[0]);
}));

app.patch('/api/auth/me', authRequired, asyncRoute(async (req, res) => {
  const { name, email } = req.body;
  if (typeof name !== 'string' || name.trim().length < 2 ||
      typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter a valid name and email address.' });
  }
  const { rows } = await pool.query(
    'UPDATE users SET name = $1, email = $2 WHERE id = $3 RETURNING id, name, email, role',
    [name.trim(), email.trim().toLowerCase(), req.user.id]
  );
  const updatedUser = rows[0];
  const token = jwt.sign(updatedUser, process.env.JWT_SECRET, { expiresIn: '7d' });
  return res.json({ user: updatedUser, token });
}));

app.get('/api/cart', authRequired, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ci.id, ci.size, ci.color, ci.quantity AS qty, p.slug AS product_id,
            p.name, p.brand, p.price, p.stock, p.image_url, p.colors
     FROM cart_items ci JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = $1 ORDER BY ci.id`,
    [req.user.id]
  );
  res.json(rows.map((item) => ({
    id: item.id,
    key: `${item.product_id}|${item.size}|${item.color}`,
    idProduct: item.product_id,
    size: item.size,
    qty: item.qty,
    color: item.color,
    product: { id: item.product_id, name: item.name, brand: item.brand, price: Number(item.price), stock: item.stock, image: item.image_url }
  })));
}));

app.post('/api/cart', authRequired, asyncRoute(async (req, res) => {
  const { productId, size } = req.body;
  const color = typeof req.body.color === 'string' ? req.body.color : '';
  const quantity = Number(req.body.quantity ?? 1);
  if (typeof productId !== 'string' || typeof size !== 'string' || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
    return res.status(400).json({ error: 'A valid product, size, and quantity are required.' });
  }
  const product = await pool.query('SELECT id, sizes FROM products WHERE slug = $1', [productId]);
  if (!product.rows[0]) return res.status(404).json({ error: 'Product not found.' });
  if (!product.rows[0].sizes.map(String).includes(size)) return res.status(400).json({ error: 'That size is not available.' });
  const { rows } = await pool.query(
    `INSERT INTO cart_items (user_id, product_id, size, quantity, color)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id, product_id, size, color)
     DO UPDATE SET quantity = LEAST(cart_items.quantity + EXCLUDED.quantity, 99)
     RETURNING id, quantity`,
    [req.user.id, product.rows[0].id, size, quantity, color]
  );
  return res.status(201).json(rows[0]);
}));

app.patch('/api/cart/:id', authRequired, asyncRoute(async (req, res) => {
  const quantity = Number(req.body.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
    return res.status(400).json({ error: 'Quantity must be between 1 and 99.' });
  }
  const { rows } = await pool.query(
    'UPDATE cart_items SET quantity = $1 WHERE id = $2 AND user_id = $3 RETURNING id, quantity',
    [quantity, req.params.id, req.user.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Cart item not found.' });
  return res.json(rows[0]);
}));

app.delete('/api/cart/:id', authRequired, asyncRoute(async (req, res) => {
  const result = await pool.query('DELETE FROM cart_items WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
  if (!result.rowCount) return res.status(404).json({ error: 'Cart item not found.' });
  return res.status(204).end();
}));

app.delete('/api/cart', authRequired, asyncRoute(async (req, res) => {
  await pool.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);
  return res.status(204).end();
}));

app.post('/api/orders', authRequired, asyncRoute(async (req, res) => {
  const { name, phone, address, pay } = req.body;
  if (typeof name !== 'string' || name.trim().length < 2 ||
      typeof phone !== 'string' || !/^[0-9+\s-]{10,15}$/.test(phone.trim()) ||
      typeof address !== 'string' || address.trim().length < 8 ||
      typeof pay !== 'string' || !['Cash on delivery', 'GCash', 'Bank transfer'].includes(pay)) {
    return res.status(400).json({ error: 'Valid delivery and payment details are required.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: items } = await client.query(
      `SELECT ci.id AS cart_id, ci.size, ci.quantity, p.id AS product_id, p.slug, p.name,
              p.price, p.stock
       FROM cart_items ci JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = $1 FOR UPDATE OF ci, p`,
      [req.user.id]
    );
    if (!items.length) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Your cart is empty.' });
    }
    for (const item of items) {
      if (item.stock < item.quantity) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: `${item.name} does not have enough stock.` });
      }
    }
    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
    const total = subtotal + (subtotal > 0 && subtotal < 5000 ? 150 : 0);
    const { rows: userRows } = await client.query('SELECT email FROM users WHERE id = $1', [req.user.id]);
    if (!userRows[0]) {
      await client.query('ROLLBACK');
      return res.status(401).json({ error: 'Account no longer exists.' });
    }
    const customerEmail = userRows[0].email;
    const { rows: orderRows } = await client.query(
      `INSERT INTO orders (user_id, customer_name, customer_email, shipping_address, phone, payment_method, total_amount)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, created_at, total_amount, status`,
      [req.user.id, name.trim(), customerEmail, address.trim(), phone.trim(), pay, total]
    );
    const order = orderRows[0];
    for (const item of items) {
      await client.query(
        'INSERT INTO order_items (order_id, product_id, size, quantity, price_at_purchase) VALUES ($1, $2, $3, $4, $5)',
        [order.id, item.product_id, item.size, item.quantity, item.price]
      );
      await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [item.quantity, item.product_id]);
    }
    await client.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);
    await client.query('COMMIT');
    return res.status(201).json({
      id: order.id,
      date: order.created_at,
      total: Number(order.total_amount),
      status: order.status,
      name: name.trim(),
      customerEmail,
      phone: phone.trim(),
      address: address.trim(),
      pay,
      items: items.map((item) => ({ id: item.slug, size: item.size, qty: item.quantity, price: Number(item.price) }))
    });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}));

app.get('/api/orders', authRequired, adminRequired, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT o.id, o.user_id, o.customer_name AS name, o.customer_email AS "customerEmail",
            o.shipping_address AS address, o.phone, o.payment_method AS pay,
            o.total_amount AS total, o.status, o.created_at AS date,
            COALESCE(json_agg(json_build_object('id', p.slug, 'name', p.name, 'size', oi.size,
              'qty', oi.quantity, 'price', oi.price_at_purchase)) FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
     FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
     LEFT JOIN products p ON p.id = oi.product_id
     GROUP BY o.id ORDER BY o.created_at DESC`
  );
  res.json(rows.map((order) => ({ ...order, total: Number(order.total) })));
}));

app.get('/api/orders/mine', authRequired, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT o.id, o.customer_name AS name, o.customer_email AS "customerEmail",
            o.total_amount AS total, o.status, o.created_at AS date,
            COALESCE(json_agg(json_build_object('id', p.slug, 'name', p.name, 'size', oi.size,
              'qty', oi.quantity, 'price', oi.price_at_purchase)) FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
     FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
     LEFT JOIN products p ON p.id = oi.product_id
     WHERE o.user_id = $1 GROUP BY o.id ORDER BY o.created_at DESC`,
    [req.user.id]
  );
  res.json(rows.map((order) => ({ ...order, total: Number(order.total) })));
}));

app.post('/api/contact', asyncRoute(async (req, res) => {
  const { name, email, message } = req.body;
  if (typeof name !== 'string' || name.trim().length < 2 ||
      typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof message !== 'string' || message.trim().length < 5) {
    return res.status(400).json({ error: 'Enter a valid name, email, and message.' });
  }
  const { rows } = await pool.query(
    'INSERT INTO contact_messages (name, email, message) VALUES ($1, $2, $3) RETURNING id, created_at',
    [name.trim(), email.trim().toLowerCase(), message.trim()]
  );
  return res.status(201).json(rows[0]);
}));

app.get('/api/contact', authRequired, adminRequired, asyncRoute(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, name, email, message, created_at AS date FROM contact_messages ORDER BY created_at DESC'
  );
  res.json(rows);
}));

app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.use((req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
app.use((error, req, res, next) => {
  if (error.code === '23505') return res.status(409).json({ error: 'A record with the same unique value already exists.' });
  if (error.code === '23503') return res.status(409).json({ error: 'This record is referenced by existing data and cannot be deleted.' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body must be valid JSON.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large.' });
  if (error.message === 'Origin is not allowed by CORS.') return res.status(403).json({ error: error.message });
  console.error('Request failed:', error);
  return res.status(500).json({ error: 'An unexpected server error occurred.' });
});

async function start() {
  await initDb();
  await pool.query('SELECT 1');
  console.log('PostgreSQL connected successfully.');
  const server = app.listen(port, () => console.log(`SNEAKERS API listening on port ${port}.`));
  const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((error) => {
  console.error('Backend startup failed:', error);
  process.exit(1);
});
