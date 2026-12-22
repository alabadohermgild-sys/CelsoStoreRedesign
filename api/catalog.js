const { redis } = require('./_lib/store');
const { readCatalog, ensureSeeded } = require('./_lib/catalog');
const { fail, handler, requireAdmin, text, image } = require('./_lib/util');

const product = async (id) => {
  const raw = await redis(['HGET', 'products', id]);
  if (!raw) throw fail(404, 'Product not found.');
  return JSON.parse(raw);
};

function count(value, label) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 100000) throw fail(400, `${label} must be a whole number.`);
  return n;
}

module.exports = handler({
  async GET({ res, query }) {
    if (query.image) {
      const data = await redis(['GET', `image:${Number(query.image)}`]);
      if (!data) throw fail(404, 'No image.');
      const [head, base64] = data.split(',');
      res.setHeader('Content-Type', head.slice(5, head.indexOf(';')));
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.status(200).end(Buffer.from(base64, 'base64'));
      return undefined;
    }
    return readCatalog();
  },

  async POST({ req, body }) {
    requireAdmin(req);
    await ensureSeeded();

    if (body.category) {
      const name = text(body.category.name, 'Category name', 40);
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      const list = JSON.parse(await redis(['GET', 'categories']));
      if (id === 'all' || list.some(c => c.id === id)) throw fail(409, 'That category already exists.');
      list.push({ id, name });
      await redis(['SET', 'categories', JSON.stringify(list)]);
      return readCatalog();
    }

    const input = body.product || {};
    const existing = input.id ? await product(Number(input.id)) : null;
    const price = Number(input.price);
    if (!(price > 0 && price < 1000000)) throw fail(400, 'Price must be more than zero.');
    const id = existing ? existing.id : Date.now();
    const next = {
      ...existing,
      id,
      name: text(input.name, 'Product name', 80),
      category: text(input.category, 'Category', 40),
      price,
      unit: text(input.unit, 'Unit', 30, false) || 'per piece',
      description: text(input.description, 'Description', 240, false),
      tags: (input.tags || []).filter(t => t === 'bestseller' || t === 'popular'),
    };
    const photo = image(input.photo, 500000);
    if (photo) {
      await redis(['SET', `image:${id}`, photo]);
      next.imageVersion = Date.now();
    }
    await redis(['HSET', 'products', id, JSON.stringify(next)]);
    if (!existing || input.stock !== undefined) await redis(['HSET', 'stock', id, count(input.stock, 'Stock')]);
    return readCatalog();
  },

  async PATCH({ req, body }) {
    requireAdmin(req);
    const id = Number(body.id);
    await product(id);
    if (body.delta !== undefined) {
      const delta = Number(body.delta) > 0 ? 1 : -1;
      if ((await redis(['HINCRBY', 'stock', id, delta])) < 0) await redis(['HSET', 'stock', id, 0]);
    } else {
      await redis(['HSET', 'stock', id, count(body.stock, 'Stock')]);
    }
    return readCatalog();
  },

  async DELETE({ req, query }) {
    requireAdmin(req);
    const id = Number(query.id);
    await redis(['HDEL', 'products', id]);
    await redis(['HDEL', 'stock', id]);
    await redis(['DEL', `image:${id}`]);
    return readCatalog();
  },
});
