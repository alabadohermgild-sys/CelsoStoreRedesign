const { redis, hgetallJson } = require('./store');
const seed = require('../../src/data/catalog.json');

async function ensureSeeded() {
  if (await redis(['GET', 'seeded'])) return;
  for (const p of seed.products) {
    const { stock, ...rest } = p;
    await redis(['HSETNX', 'products', p.id, JSON.stringify(rest)]);
    await redis(['HSETNX', 'stock', p.id, stock]);
  }
  await redis(['SET', 'categories', JSON.stringify(seed.categories), 'NX']);
  await redis(['SET', 'seeded', '1']);
}

async function readCatalog() {
  await ensureSeeded();
  const [products, flat, categories] = await Promise.all([
    hgetallJson('products'), redis(['HGETALL', 'stock']), redis(['GET', 'categories']),
  ]);
  const stock = {};
  for (let i = 0; i < flat.length; i += 2) stock[flat[i]] = Number(flat[i + 1]);
  return {
    categories: JSON.parse(categories),
    products: products.map(p => ({ ...p, stock: stock[p.id] || 0 })).sort((a, b) => a.id - b.id),
  };
}

module.exports = { readCatalog, ensureSeeded };
