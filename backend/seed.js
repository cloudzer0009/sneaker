require('dotenv').config();
const pool = require('./db');
const initDb = require('./initDb');

const products = [
  ['jordan-air', 'Jordan Air', 'Jordan', 'Basketball', 1200, 'jordan-air.jpg', 'Classic Jordan basketball sneakers.', ['red'], 4.6, 'Sale'],
  ['jordan-2', 'Jordan 2', 'Jordan', 'Basketball', 3500, 'jordan-2.jpg', 'A standout court-inspired Jordan style.', ['pink'], 4.8, 'New'],
  ['nike-air', 'Nike Air', 'Nike', 'Running', 10500, 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=900&q=80', 'Comfortable Nike Air sneakers for everyday wear.', ['orange'], 4.9, null],
  ['nike-runner', 'Nike Runner Pro', 'Nike', 'Running', 4800, 'nike-runner.jpg', 'Lightweight running shoes for daily training.', ['red'], 4.5, 'New'],
  ['puma-suede', 'Puma Suede Classic', 'Puma', 'Lifestyle', 3800, 'puma-suede.jpg', 'A classic suede sneaker with a timeless profile.', ['black'], 4.5, 'New'],
  ['puma-speedcat', 'Puma Speedcat', 'Puma', 'Lifestyle', 2900, 'puma-speedcat-red.jpg', 'Low-profile motorsport-inspired Puma sneakers.', ['red', 'maroon'], 4.4, 'Sale'],
  ['adidas-samba', 'Adidas Samba', 'Adidas', 'Lifestyle', 3200, 'adidas-samba.jpg', 'An iconic Adidas indoor-training silhouette.', ['white'], 4.7, null],
  ['adidas-gazelle', 'Adidas Gazelle', 'Adidas', 'Lifestyle', 4500, 'adidas-gazelle.jpg', 'A versatile classic Adidas terrace sneaker.', ['green'], 4.6, null],
  ['nb-530', 'New Balance 530', 'New Balance', 'Lifestyle', 4200, 'nb-530.jpg', 'Retro-inspired cushioning for everyday comfort.', ['grey'], 4.6, 'New'],
  ['nb-runner', 'New Balance Runner', 'New Balance', 'Running', 6200, 'nb-runner.jpg', 'A dependable New Balance running shoe.', ['grey'], 4.5, null],
  ['converse-hi', 'Converse High', 'Converse', 'Lifestyle', 2500, 'converse-hi.jpg', 'A high-top canvas sneaker with classic styling.', ['black'], 4.7, null]
];

async function seed() {
  await initDb();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT COUNT(*)::int AS count FROM products');
    if (rows[0].count > 0) {
      await client.query('ROLLBACK');
      console.log('Products already exist; seed skipped.');
      return;
    }

    for (const [slug, name, brand, category, price, image, description, colors, rating, tag] of products) {
      const imageUrl = image.startsWith('http') ? image : `/images/${image}`;
      await client.query(
        `INSERT INTO products
          (slug, name, brand, category, price, stock, image_url, description, sizes, colors, rating, tag)
         VALUES ($1, $2, $3, $4, $5, 20, $6, $7, $8::jsonb, $9::jsonb, $10, $11)`,
        [slug, name, brand, category, price, imageUrl, description, JSON.stringify([6, 7, 8, 9, 10, 11, 12]), JSON.stringify(colors), rating, tag]
      );
    }
    await client.query('COMMIT');
    console.log(`Seeded ${products.length} products.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

seed()
  .catch((error) => {
    console.error('Database seed failed:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
