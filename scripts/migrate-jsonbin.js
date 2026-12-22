// One-time copy of past orders and GCash requests from JSONBin into the new database.
//   JSONBIN_ID=... JSONBIN_KEY=... KV_REST_API_URL=... KV_REST_API_TOKEN=... node scripts/migrate-jsonbin.js
const { redis } = require('../api/_lib/store');
const { newKey } = require('../api/_lib/util');
const { ensureSeeded } = require('../api/_lib/catalog');

(async () => {
  const { JSONBIN_ID, JSONBIN_KEY, KV_REST_API_URL, UPSTASH_REDIS_REST_URL } = process.env;
  if (!JSONBIN_ID || !JSONBIN_KEY || !(KV_REST_API_URL || UPSTASH_REDIS_REST_URL)) throw new Error('Set JSONBIN_ID, JSONBIN_KEY and the Redis variables first.');
  const res = await fetch(`https://api.jsonbin.io/v3/b/${JSONBIN_ID}/latest`, { headers: { 'X-Master-Key': JSONBIN_KEY } });
  if (!res.ok) throw new Error('JSONBin read failed: ' + res.status);
  const { record } = await res.json();
  for (const [hash, list] of [['orders', record.orders || []], ['gcash', record.gcashRequests || []]]) {
    let added = 0;
    for (const { proofPreview, youPay, youReceive, ...item } of list) {
      const row = { ...item, key: newKey(), hasProof: false, total: item.total ?? youPay };
      added += await redis(['HSETNX', hash, item.id, JSON.stringify(row)]);
    }
    console.log(`${hash}: ${added} of ${list.length} copied`);
  }
  // Your current catalog replaces the starter one, once. Photos were never saved online, so re-upload them in admin.
  await ensureSeeded();
  if (record.products?.length && await redis(['SET', 'migrated:products', '1', 'NX'])) {
    await redis(['DEL', 'products']);
    await redis(['DEL', 'stock']);
    const categories = JSON.parse(await redis(['GET', 'categories']));
    for (const { stock, image, ...product } of record.products) {
      await redis(['HSET', 'products', product.id, JSON.stringify(product)]);
      await redis(['HSET', 'stock', product.id, Math.max(0, Math.trunc(stock) || 0)]);
      if (!categories.some(c => c.id === product.category)) categories.push({ id: product.category, name: product.category.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) });
    }
    await redis(['SET', 'categories', JSON.stringify(categories)]);
    console.log(`products: ${record.products.length} copied`);
  }
})().catch(e => { console.error(e.message); process.exit(1); });
