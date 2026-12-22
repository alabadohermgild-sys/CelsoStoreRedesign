const { redis, hgetallJson } = require('./_lib/store');
const store = require('../src/data/store.json');
const U = require('./_lib/util');

const publicView = ({ key, ...r }) => r;

module.exports = U.handler({
  async GET({ req, query }) {
    if (query.proof) {
      U.requireAdmin(req);
      return { proof: await redis(['GET', `proof:${query.proof}`]) };
    }
    if (query.mine !== undefined) {
      const pairs = String(query.mine).split(',').filter(Boolean).slice(-10);
      const found = await Promise.all(pairs.map(async pair => {
        const [id, key] = pair.split(':');
        const raw = await redis(['HGET', 'gcash', id]);
        const r = raw && JSON.parse(raw);
        return r && U.same(r.key, key) ? publicView(r) : null;
      }));
      return { requests: found.filter(Boolean).sort((a, b) => b.timestamp.localeCompare(a.timestamp)) };
    }
    U.requireAdmin(req);
    const all = await hgetallJson('gcash');
    return { requests: all.map(publicView).sort((a, b) => b.timestamp.localeCompare(a.timestamp)) };
  },

  async POST({ req, body }) {
    await U.limit(req, 'gcash', 10, 3600);
    return U.once(body.requestId, async () => {
      if (!['cashin', 'cashout'].includes(body.service)) throw U.fail(400, 'Choose cash in or cash out.');
      const amount = Number(body.amount);
      if (!(amount >= store.gcashServiceMin && amount <= 100000)) throw U.fail(400, `Enter an amount of at least ₱${store.gcashServiceMin}.`);
      const fee = Math.ceil(amount * store.gcashServiceFee);
      const proof = body.service === 'cashout' ? U.image(body.proof) : null;
      if (body.service === 'cashout' && !proof) throw U.fail(400, 'Attach a screenshot of the money you sent.');
      const r = {
        id: U.newId('GC'), key: U.newKey(), service: body.service, amount, fee, total: amount + fee,
        name: U.text(body.name, 'Your name', 80), number: U.phone(body.number, 'GCash number'),
        hasProof: Boolean(proof), status: 'pending', timestamp: new Date().toISOString(),
      };
      if (proof) await redis(['SET', `proof:${r.id}`, proof]);
      await redis(['HSET', 'gcash', r.id, JSON.stringify(r)]);
      return { request: publicView(r), key: r.key };
    });
  },

  async PATCH({ req, body }) {
    U.requireAdmin(req);
    if (!['pending', 'done'].includes(body.status)) throw U.fail(400, 'Unknown status.');
    const raw = await redis(['HGET', 'gcash', body.id]);
    if (!raw) throw U.fail(404, 'Request not found.');
    const r = { ...JSON.parse(raw), status: body.status };
    await redis(['HSET', 'gcash', r.id, JSON.stringify(r)]);
    return { request: publicView(r) };
  },
});
