import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, LogOut, RefreshCw, Plus, Pencil, Trash2, Image as ImageIcon } from 'lucide-react';
import Art from './Art';
import { Dialog, Field, Empty } from './ui';
import { api, peso, when, compressImage, STORE } from '../lib/api';

const STATUSES = ['pending', 'preparing', 'ready', 'delivered', 'cancelled'];
const TOKEN = 'celso_admin';
const readToken = () => { try { return sessionStorage.getItem(TOKEN) || ''; } catch { return ''; } };
const keepToken = (t) => { try { t ? sessionStorage.setItem(TOKEN, t) : sessionStorage.removeItem(TOKEN); } catch { /* ignore */ } };

export default function Admin({ onExit }) {
  const [token, setToken] = useState(readToken);
  useEffect(() => { document.title = `Admin · ${STORE.name}`; }, []);
  const change = useCallback((t) => { keepToken(t); setToken(t); }, []);
  return token ? <Dashboard token={token} signOut={() => change('')} onExit={onExit} /> : <Login onAuth={change} onExit={onExit} />;
}

function Login({ onAuth, onExit }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { onAuth((await api('login', { method: 'POST', body: { password } })).token); }
    catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <main className="login">
      <button type="button" className="btn btn-quiet btn-sm" onClick={onExit}><ArrowLeft size={16} />Back to store</button>
      <form className="panel" onSubmit={submit}>
        <h1>Store admin</h1>
        <Field label="Password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} error={error} />
        <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}

function Dashboard({ token, signOut, onExit }) {
  const [tab, setTab] = useState('orders');
  const [data, setData] = useState({ orders: null, requests: null, catalog: null });
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [proof, setProof] = useState(null);

  const call = useCallback(async (path, options) => {
    try {
      const res = await api(path, { ...options, token });
      setError('');
      return res;
    } catch (e) {
      if (e.status === 401) signOut();
      setError(e.message);
      throw e;
    }
  }, [token, signOut]);

  const refresh = useCallback(async () => {
    try {
      const [o, g, catalog] = await Promise.all([call('orders'), call('gcash'), call('catalog')]);
      setData({ orders: o.orders, requests: g.requests, catalog });
    } catch { /* message already shown */ }
  }, [call]);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, 15000);
    return () => clearInterval(timer);
  }, [refresh]);

  // Every change goes to the server first; the screen only shows what was saved.
  const save = async (path, options) => {
    try {
      const res = await call(path, options);
      if (res.products) setData(d => ({ ...d, catalog: res }));
      else await refresh();
      return true;
    } catch { return false; }
  };

  const viewProof = async (kind, record) => {
    try {
      const res = await call(`${kind}?proof=${record.id}`);
      if (res.proof) setProof({ src: res.proof, record });
      else setError('No screenshot is stored for this record.');
    } catch { /* shown */ }
  };

  const { orders, requests, catalog } = data;
  const live = (orders || []).filter(o => o.status !== 'cancelled');
  const today = live.filter(o => new Date(o.timestamp).toDateString() === new Date().toDateString());
  const shown = (orders || []).filter(o => filter === 'all' || o.status === filter);
  const pendingGcash = (requests || []).filter(r => r.status === 'pending').length;

  return (
    <div className="admin">
      <header className="topbar">
        <div className="wrap topbar-row">
          <button type="button" className="brand" onClick={onExit}>
            <span className="brand-mark" aria-hidden="true">C</span>
            <span><strong>Store admin</strong><small>Back to {STORE.name}</small></span>
          </button>
          <div className="row">
            <button type="button" className="icon-btn on-dark" onClick={refresh} aria-label="Refresh"><RefreshCw size={20} /></button>
            <button type="button" className="icon-btn on-dark" onClick={signOut} aria-label="Sign out"><LogOut size={20} /></button>
          </div>
        </div>
        <div className="awning" aria-hidden="true" />
      </header>

      <main className="wrap">
        <h1 className="sr-only">Store admin dashboard</h1>
        <dl className="stats">
          <div><dt>Waiting orders</dt><dd>{live.filter(o => o.status === 'pending').length}</dd></div>
          <div><dt>Today’s sales</dt><dd>{peso(today.reduce((s, o) => s + o.total, 0))}</dd></div>
          <div><dt>All-time sales</dt><dd>{peso(live.reduce((s, o) => s + (o.total || 0), 0))}</dd></div>
          <div><dt>GCash waiting</dt><dd>{pendingGcash}</dd></div>
        </dl>

        <div className="cats tabs" role="group" aria-label="Section">
          {[['orders', 'Orders'], ['gcash', 'GCash requests'], ['products', 'Products']].map(([id, label]) => (
            <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>

        {error && <p className="alert" role="alert">{error}</p>}
        {!orders && !error && <div className="panel skeleton" aria-label="Loading" />}

        {tab === 'orders' && orders && (
          <>
            <div className="field inline">
              <label htmlFor="filter">Show</label>
              <select id="filter" value={filter} onChange={e => setFilter(e.target.value)}>
                <option value="all">all orders</option>
                {STATUSES.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            {!shown.length && <Empty title="No orders here yet" />}
            <div className="cards">
              {shown.map(o => (
                <article key={o.id} className="panel order">
                  <header>
                    <div><h2>{o.id}</h2><p className="muted">{when(o.timestamp)}</p></div>
                    <span className="price">{peso(o.total)}</span>
                  </header>
                  <p><strong>{o.name}</strong> · <a href={'tel:' + o.phone}>{o.phone}</a></p>
                  <p>{o.orderType === 'deliver' ? `Deliver to ${o.address}` : 'Pickup'} · {o.payMethod === 'gcash' ? `GCash, ref ${o.gcashRef || 'none'}` : 'Cash'}</p>
                  {o.note && <p className="muted">Note: {o.note}</p>}
                  <p>{(o.cart || []).map(l => `${l.qty} × ${l.name}`).join(', ')}</p>
                  {o.hasProof && <button type="button" className="btn btn-quiet btn-sm" onClick={() => viewProof('orders', o)}><ImageIcon size={16} />View screenshot</button>}
                  <div className="field inline">
                    <label htmlFor={'st-' + o.id}>Status</label>
                    <select id={'st-' + o.id} className={'status status-' + o.status} value={o.status} disabled={o.status === 'cancelled'}
                      onChange={e => {
                        const status = e.target.value;
                        if (status !== 'cancelled' || window.confirm(`Cancel ${o.id}? Its items go back into stock. This cannot be undone.`)) save('orders', { method: 'PATCH', body: { id: o.id, status } });
                      }}>
                      {STATUSES.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {tab === 'gcash' && requests && (
          <>
            {!requests.length && <Empty title="No GCash requests yet" />}
            <div className="cards">
              {requests.map(r => (
                <article key={r.id} className="panel order">
                  <header>
                    <div><h2>{r.service === 'cashin' ? 'Cash in' : 'Cash out'}</h2><p className="muted">{r.id} · {when(r.timestamp)}</p></div>
                    <span className="price">{peso(r.amount)}</span>
                  </header>
                  <p><strong>{r.name}</strong> · <a href={'tel:' + r.number}>{r.number}</a></p>
                  <p>Fee {peso(r.fee)} · Customer {r.service === 'cashin' ? 'pays' : 'sends'} {peso(r.total)}</p>
                  {r.hasProof && <button type="button" className="btn btn-quiet btn-sm" onClick={() => viewProof('gcash', r)}><ImageIcon size={16} />View screenshot</button>}
                  <button type="button" className={'btn btn-sm ' + (r.status === 'done' ? 'btn-quiet' : 'btn-primary')}
                    onClick={() => save('gcash', { method: 'PATCH', body: { id: r.id, status: r.status === 'done' ? 'pending' : 'done' } })}>
                    {r.status === 'done' ? 'Done. Mark as pending' : 'Mark as done'}
                  </button>
                </article>
              ))}
            </div>
          </>
        )}

        {tab === 'products' && catalog && (
          <>
            <div className="row">
              <button type="button" className="btn btn-primary" onClick={() => setEditing({})}><Plus size={18} />Add product</button>
              <button type="button" className="btn btn-quiet" onClick={() => setAddingCategory(true)}>Add category</button>
            </div>
            <ul className="panel inventory">
              {catalog.products.map(p => (
                <li key={p.id}>
                  <div className="card-art"><Art product={p} /></div>
                  <div className="inv-name"><strong>{p.name}</strong><small>{peso(p.price)} · {p.stock ? `${p.stock} in stock` : 'Sold out'}</small></div>
                  <div className="stepper" role="group" aria-label={`Stock of ${p.name}`}>
                    <button type="button" onClick={() => save('catalog', { method: 'PATCH', body: { id: p.id, delta: -1 } })} disabled={!p.stock} aria-label={`Lower stock of ${p.name}`}>−</button>
                    <output>{p.stock}</output>
                    <button type="button" onClick={() => save('catalog', { method: 'PATCH', body: { id: p.id, delta: 1 } })} aria-label={`Raise stock of ${p.name}`}>+</button>
                  </div>
                  <button type="button" className="icon-btn" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}><Pencil size={18} /></button>
                  <button type="button" className="icon-btn danger" aria-label={`Delete ${p.name}`}
                    onClick={() => window.confirm(`Delete ${p.name}?`) && save('catalog?id=' + p.id, { method: 'DELETE' })}><Trash2 size={18} /></button>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>

      {editing && <ProductForm product={editing} categories={catalog.categories} onClose={() => setEditing(null)}
        onSave={async (product) => (await save('catalog', { method: 'POST', body: { product } })) && setEditing(null)} />}
      {addingCategory && <CategoryForm onClose={() => setAddingCategory(false)}
        onSave={async (name) => (await save('catalog', { method: 'POST', body: { category: { name } } })) && setAddingCategory(false)} />}
      {proof && (
        <Dialog title={`Screenshot for ${proof.record.id}`} onClose={() => setProof(null)}>
          <img className="proof" src={proof.src} alt={`GCash screenshot from ${proof.record.name}`} />
        </Dialog>
      )}
    </div>
  );
}

function ProductForm({ product, categories, onClose, onSave }) {
  const [form, setForm] = useState({
    id: product.id, name: product.name || '', price: product.price ?? '', stock: product.id ? undefined : '',
    category: product.category || categories[0]?.id, unit: product.unit || 'per piece', description: product.description || '', tags: product.tags || [], photo: null,
  });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));
  const pick = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try { const photo = await compressImage(file, 700); setForm(f => ({ ...f, photo })); setError(''); }
    catch (err) { setError(err.message); }
  };
  return (
    <Dialog title={product.id ? 'Edit product' : 'Add product'} onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); onSave(form); }}>
        <Field label="Product name" required value={form.name} onChange={set('name')} />
        <div className="row two">
          <Field label="Price (₱)" type="number" min="0.01" step="0.01" required value={form.price} onChange={set('price')} />
          {!product.id && <Field label="Stock" type="number" min="0" step="1" required value={form.stock} onChange={set('stock')} />}
        </div>
        <div className="row two">
          <Field label="Category" as="select" value={form.category} onChange={set('category')}>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Field>
          <Field label="Sold as" list="units" value={form.unit} onChange={set('unit')} />
          <datalist id="units">
            {['piece', 'pack', 'sachet', 'bottle', 'can', 'box', 'bag', 'tray', 'dozen', 'bundle', 'kilo', 'liter'].map(u => <option key={u} value={'per ' + u} />)}
          </datalist>
        </div>
        <Field label="Description" as="textarea" rows={2} maxLength={240} value={form.description} onChange={set('description')} />
        <fieldset className="checks">
          <legend>Labels</legend>
          {['bestseller', 'popular'].map(t => (
            <label key={t}><input type="checkbox" checked={form.tags.includes(t)}
              onChange={() => setForm(f => ({ ...f, tags: f.tags.includes(t) ? f.tags.filter(x => x !== t) : [...f.tags, t] }))} />{t}</label>
          ))}
        </fieldset>
        <Field label="Photo (optional)" type="file" accept="image/*" onChange={pick} error={error} />
        {form.photo && <img className="proof small" src={form.photo} alt="New product" />}
        <button type="submit" className="btn btn-primary btn-lg">Save product</button>
      </form>
    </Dialog>
  );
}

function CategoryForm({ onClose, onSave }) {
  const [name, setName] = useState('');
  return (
    <Dialog title="Add category" onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); onSave(name); }}>
        <Field label="Category name" required maxLength={40} value={name} onChange={e => setName(e.target.value)} />
        <button type="submit" className="btn btn-primary btn-lg">Add category</button>
      </form>
    </Dialog>
  );
}
