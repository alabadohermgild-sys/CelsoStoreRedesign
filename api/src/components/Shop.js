import { useMemo, useState } from 'react';
import { Search, PackageSearch, Plus, Clock, Bike } from 'lucide-react';
import Art from './Art';
import { Dialog, Stepper, Empty } from './ui';
import { peso, STORE } from '../lib/api';

const TAG = { bestseller: 'Bestseller', popular: 'Popular' };

export default function Shop({ catalog, error, retry, cart, setQty }) {
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(null);

  const products = useMemo(() => (catalog?.products || []).filter(p =>
    (category === 'all' || p.category === category) && p.name.toLowerCase().includes(search.trim().toLowerCase())
  ), [catalog, category, search]);

  const categories = [{ id: 'all', name: 'Everything' }, ...(catalog?.categories || [])];
  const current = open && catalog.products.find(p => p.id === open);
  const heroPicks = [1, 15, 20].map(id => catalog?.products.find(p => p.id === id)).filter(Boolean);

  return (
    <>
      <section className="hero">
        <div>
          <h1>Your neighborhood store, now online.</h1>
          <ul>
            <li><Clock size={18} aria-hidden="true" />Pickup ready in 10–15 minutes</li>
            <li><Bike size={18} aria-hidden="true" />Delivery in about 30–45 minutes, from {peso(STORE.deliveryZones[0].fee)}</li>
          </ul>
        </div>
        <div className="hero-shelf" aria-hidden="true">{heroPicks.map(p => <Art key={p.id} product={p} />)}</div>
      </section>

      <div className="shop">
        <div className="shop-side">
          <div className="search">
            <Search size={18} aria-hidden="true" />
            <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products" aria-label="Search products" />
          </div>
          <div className="cats" role="group" aria-label="Categories">
            {categories.map(c => (
              <button type="button" key={c.id} aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>{c.name}</button>
            ))}
          </div>
        </div>

        <section className="shelf" aria-labelledby="shelf-title">
          <div className="section-head">
            <h2 id="shelf-title">{categories.find(c => c.id === category)?.name}</h2>
            <p role="status">{catalog ? `${products.length} ${products.length === 1 ? 'item' : 'items'}` : ''}</p>
          </div>

          {error && (
            <div className="alert" role="alert">
              <span>{error}</span>
              <button type="button" className="btn btn-quiet btn-sm" onClick={retry}>Try again</button>
            </div>
          )}
          {!catalog && !error && <ul className="grid" aria-label="Loading products">{Array.from({ length: 8 }, (_, i) => <li key={i} className="card skeleton" />)}</ul>}
          {catalog && !products.length && (
            <Empty icon={<PackageSearch size={40} aria-hidden="true" />} title="Nothing matches that">
              <p>Try another word or look through every category.</p>
              <button type="button" className="btn btn-primary" onClick={() => { setSearch(''); setCategory('all'); }}>Clear search</button>
            </Empty>
          )}

          <ul className="grid">
            {products.map(p => {
              const qty = cart[p.id] || 0;
              const tag = p.tags?.find(t => TAG[t]);
              return (
                <li key={p.id} className={'card' + (p.stock ? '' : ' is-out')}>
                  <button type="button" className="card-main" onClick={() => setOpen(p.id)}>
                    <span className="card-art"><Art product={p} />{tag && <em>{TAG[tag]}</em>}</span>
                    <span className="price">{peso(p.price)}</span>
                    <span className="card-name">{p.name}</span>
                    <span className="card-stock">{p.stock === 0 ? 'Sold out' : p.stock <= 5 ? `Only ${p.stock} left` : p.unit || 'per piece'}</span>
                  </button>
                  {qty > 0 && p.stock > 0
                    ? <Stepper qty={qty} max={p.stock} label={p.name} onChange={n => setQty(p.id, n)} />
                    : <button type="button" className="btn btn-add" disabled={!p.stock} onClick={() => setQty(p.id, 1)} aria-label={`Add ${p.name} to basket`}><Plus size={18} aria-hidden="true" />Add</button>}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {current && (
        <Dialog title={current.name} onClose={() => setOpen(null)}>
          <div className="detail">
            <div className="card-art"><Art product={current} /></div>
            <p>{current.description}</p>
            <p className="muted">{current.stock ? `${current.stock} in stock` : 'Sold out'} · {current.unit || 'per piece'}</p>
            <div className="detail-buy">
              <span className="price">{peso(current.price)}</span>
              {(cart[current.id] || 0) > 0
                ? <Stepper qty={cart[current.id]} max={current.stock} label={current.name} onChange={n => setQty(current.id, n)} />
                : <button type="button" className="btn btn-primary" disabled={!current.stock} onClick={() => setQty(current.id, 1)}>Add to basket</button>}
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
