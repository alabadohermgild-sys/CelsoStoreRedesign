import store from '../data/store.json';

export const STORE = store;

export async function api(path, { method = 'GET', body, token } = {}) {
  let res;
  try {
    res = await fetch('/api/' + path, {
      method,
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('No connection. Check your internet and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const err = new Error(data?.error || 'The store could not be reached. Please try again.');
    err.status = res.status;
    throw err;
  }
  return data;
}

export const saved = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem('celso_' + key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('celso_' + key, JSON.stringify(value)); } catch { /* private mode */ }
  },
};

export const peso = (n) => '₱' + Number(n || 0).toLocaleString('en-PH');
export const when = (iso) => new Date(iso).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const requestId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);

// Shrinks a photo before upload so screenshots from any phone fit the server limit.
export function compressImage(file, maxSide = 1100, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file could not be read as an image.')); };
    img.src = url;
  });
}
