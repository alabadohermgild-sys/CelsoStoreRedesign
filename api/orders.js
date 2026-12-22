const { redis, hgetallJson } = require('./_lib/store');
const { readCatalog } = require('./_lib/catalog');
const store = require('../src/data/store.json');
const U = require('./_lib/util');

const STATUSES = ['pending', 'preparing', 'ready', 'delivered', 'cancelled'];
const publicView = ({ key, ...order }) => order;

async function load(id) {
  const raw = await redis(['HGET', 'orders', id]);
  if (!raw) throw U.fail(404, 'Order not found.');
  return JSON.parse(raw);
}

async function restock(lines) {
  for (const l of lines) {
    if (await redis(['HGET', 'products', l.id])) await redis(['HINCRBY', 'stock', l.id, l.qty]);
  }
}

// Prices, fees and totals are computed here; the browser's numbers are never trusted.
async function create(body) {
  const pickup = body.orderType === 'pickup';
  if (!pickup && body.orderType !== 'deliver') throw U.fail(400, 'Choose pickup or delivery.');
  const zone = pickup ? null : store.deliveryZones[body.zone];
  if (!pickup && !zone) throw U.fail(400, 'Choose how far you are.');
  const allowed = pickup ? ['gcash', 'cash'] : ['gcash', 'cod'];
  if (!allowed.includes(body.payMethod)) throw U.fail(400, 'Choose a payment method.');
  const gcash = body.payMethod === 'gcash';

  const name = U.text(body.name, 'Full name', 80);
  const phone = U.phone(body.phone, 'Phone number');
  const address = pickup ? '' : U.text(body.address, 'Delivery address', 200);
  const note = U.text(body.note, 'Note', 300, false);
  const gcashRef = gcash ? U.text(body.gcashRef, 'GCash reference number', 40) : '';
  const proof = gcash ? U.image(body.proof) : null;
  if (gcash && !proof) throw U.fail(400, 'Attach a screenshot of your GCash payment.');

  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length || items.length > 60) throw U.fail(400, 'Your cart is empty.');
  const { products } = await readCatalog();
  const lines = items.map(({ id, qty }) => {
    const p = products.find(x => x.id === id);
    if (!p) throw U.fail(409, 'An item in your cart is no longer sold. Remove it and try again.');
    if (!Number.isInteger(qty) || qty < 1) throw U.fail(400, 'Invalid quantity.');
    return { id: p.id, name: p.name, price: p.price, unit: p.unit || 'per piece', qty };
  });
  if (new Set(lines.map(l => l.id)).size !== lines.length) throw U.fail(400, 'Duplicate items in cart.');

  const taken = [];
  for (const line of lines) {
    const left = await redis(['HINCRBY', 'stock', line.id, -line.qty]);
    if (left < 0) {
      await redis(['HINCRBY', 'stock', line.id, line.qty]);
      await restock(taken);
      throw U.fail(409, `Only ${left + line.qty} of ${line.name} left. Please lower the quantity.`);
    }
    taken.push(line);
  }

  try {
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const deliveryFee = zone ? zone.fee : 0;
    const gcashFee = gcash ? Math.round(subtotal * store.gcashOrderFee) : 0;
    const order = {
      id: U.newId('ORD'), key: U.newKey(), timestamp: new Date().toISOString(), status: 'pending',
      orderType: body.orderType, zone: zone?.label || '', payMethod: body.payMethod,
      name, phone, address, note, gcashRef, hasProof: Boolean(proof),
      cart: lines, subtotal, deliveryFee, gcashFee, total: subtotal + deliveryFee + gcashFee,
    };
    if (proof) await redis(['SET', `proof:${order.id}`, proof]);
    await redis(['HSET', 'orders', order.id, JSON.stringify(order)]);
    return { order: publicView(order), key: order.key };
  } catch (e) {
    await restock(taken);
    throw e;
  }
}

module.exports = U.handler({
  async GET({ req, query }) {
    if (query.proof) {
      U.requireAdmin(req);
      return { proof: await redis(['GET', `proof:${query.proof}`]) };
    }
    if (query.mine !== undefined) {
      // "id:key,id:key" — customers can only read orders they placed.
      const pairs = String(query.mine).split(',').filter(Boolean).slice(-30);
      const found = await Promise.all(pairs.map(async pair => {
        const [id, key] = pair.split(':');
        const raw = await redis(['HGET', 'orders', id]);
        const order = raw && JSON.parse(raw);
        return order && U.same(order.key, key) ? publicView(order) : null;
      }));
      return { orders: found.filter(Boolean).sort((a, b) => b.timestamp.localeCompare(a.timestamp)) };
    }
    U.requireAdmin(req);
    const all = await hgetallJson('orders');
    return { orders: all.map(publicView).sort((a, b) => b.timestamp.localeCompare(a.timestamp)) };
  },

  async POST({ req, body }) {
    await U.limit(req, 'order', 20, 3600);
    return U.once(body.requestId, () => create(body));
  },

  async PATCH({ req, body }) {
    U.requireAdmin(req);
    if (!STATUSES.includes(body.status)) throw U.fail(400, 'Unknown status.');
    const order = await load(body.id);
    if (order.status === 'cancelled') throw U.fail(409, 'Cancelled orders cannot be reopened.');
    if (body.status === 'cancelled') await restock(order.cart);
    order.status = body.status;
    await redis(['HSET', 'orders', order.id, JSON.stringify(order)]);
    return { order: publicView(order) };
  },
});
