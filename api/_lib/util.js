const crypto = require('crypto');
const { redis } = require('./store');

function fail(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const secret = () => process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD;
const sign = (value) => crypto.createHmac('sha256', secret()).update(value).digest('base64url');
const same = (a, b) => {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};

function issueToken() {
  const exp = String(Date.now() + 8 * 3600 * 1000);
  return `${exp}.${sign(exp)}`;
}

function isAdmin(req) {
  if (!secret()) return false;
  const [exp, mac] = String(req.headers.authorization || '').replace('Bearer ', '').split('.');
  return Boolean(exp && mac && Number(exp) > Date.now() && same(mac, sign(exp)));
}

function requireAdmin(req) {
  if (!isAdmin(req)) throw fail(401, 'Please sign in again.');
}

async function limit(req, name, max, seconds) {
  const ip = String(req.headers['x-forwarded-for'] || 'local').split(',')[0].trim();
  const key = `rl:${name}:${ip}`;
  const n = await redis(['INCR', key]);
  if (n === 1) await redis(['EXPIRE', key, seconds]);
  if (n > max) throw fail(429, 'Too many attempts. Please wait a few minutes and try again.');
}

function text(value, label, max = 120, required = true) {
  const s = String(value ?? '').trim();
  if (required && !s) throw fail(400, `${label} is required.`);
  if (s.length > max) throw fail(400, `${label} is too long.`);
  return s;
}

function phone(value, label) {
  const s = String(value ?? '').replace(/[\s-]/g, '');
  if (!/^(\+?63|0)9\d{9}$/.test(s)) throw fail(400, `${label} should look like 09XX XXX XXXX.`);
  return s;
}

function image(value, maxChars = 700000) {
  if (!value) return null;
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) throw fail(400, 'That file is not a supported image.');
  if (value.length > maxChars) throw fail(413, 'That image is too large. Try a smaller screenshot.');
  return value;
}

const newId = (prefix) => `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
const newKey = () => crypto.randomBytes(16).toString('base64url');

// A repeated submit with the same requestId returns the first result instead of a duplicate.
async function once(requestId, run) {
  if (!/^[\w-]{8,64}$/.test(requestId || '')) throw fail(400, 'Missing request id.');
  const key = `once:${requestId}`;
  const claimed = await redis(['SET', key, '', 'NX', 'EX', 3600]);
  if (!claimed) {
    const prior = await redis(['GET', key]);
    if (prior) return JSON.parse(prior);
    throw fail(409, 'This request is still being processed.');
  }
  try {
    const result = await run();
    await redis(['SET', key, JSON.stringify(result), 'EX', 3600]);
    return result;
  } catch (e) {
    await redis(['DEL', key]);
    throw e;
  }
}

function handler(methods) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const fn = methods[req.method];
      if (!fn) throw fail(405, 'Method not allowed.');
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      const out = await fn({ req, res, body, query: req.query || {} });
      if (out !== undefined) res.status(200).json(out);
    } catch (e) {
      if (!e.status) console.error(e);
      res.status(e.status || 500).json({ error: e.status ? e.message : 'Something went wrong on our side. Please try again.' });
    }
  };
}

module.exports = { fail, handler, issueToken, isAdmin, requireAdmin, limit, text, phone, image, newId, newKey, once, same };
