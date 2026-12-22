// Storage: Upstash Redis over REST (atomic, safe for simultaneous orders).
// Without credentials, local development uses an in-memory store.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

const mem = global.__celsoMem || (global.__celsoMem = new Map());

function memory([cmd, key, ...a]) {
  const hash = () => { if (!mem.has(key)) mem.set(key, new Map()); return mem.get(key); };
  switch (cmd) {
    case 'GET': return mem.has(key) ? mem.get(key) : null;
    case 'SET': {
      if (a.includes('NX') && mem.has(key)) return null;
      mem.set(key, a[0]); return 'OK';
    }
    case 'DEL': return mem.delete(key) ? 1 : 0;
    case 'INCR': { const n = Number(mem.get(key) || 0) + 1; mem.set(key, String(n)); return n; }
    case 'EXPIRE': setTimeout(() => mem.delete(key), a[0] * 1000).unref?.(); return 1;
    case 'HGET': return hash().get(String(a[0])) ?? null;
    case 'HSET': hash().set(String(a[0]), String(a[1])); return 1;
    case 'HSETNX': if (hash().has(String(a[0]))) return 0; hash().set(String(a[0]), String(a[1])); return 1;
    case 'HDEL': return hash().delete(String(a[0])) ? 1 : 0;
    case 'HGETALL': return [...hash()].flat();
    case 'HINCRBY': { const n = Number(hash().get(String(a[0])) || 0) + a[1]; hash().set(String(a[0]), String(n)); return n; }
    default: throw new Error('Unsupported command ' + cmd);
  }
}

async function redis(command) {
  if (!URL_ || !TOKEN) {
    if (process.env.VERCEL) {
      const err = new Error('The store database is not set up yet.');
      err.status = 503;
      throw err;
    }
    return memory(command);
  }
  const res = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  const json = await res.json().catch(() => ({}));
  // Never treat a failed read as "empty": that is how data gets overwritten.
  if (!res.ok || json.error) throw new Error('Database error: ' + (json.error || res.status));
  return json.result;
}

async function hgetallJson(key) {
  const flat = await redis(['HGETALL', key]);
  const out = [];
  for (let i = 0; i < flat.length; i += 2) out.push(JSON.parse(flat[i + 1]));
  return out;
}

module.exports = { redis, hgetallJson };
