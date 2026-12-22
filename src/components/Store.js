import { useCallback, useEffect, useState } from 'react';
import { ShoppingBasket, Store as StoreIcon, Wallet, Receipt } from 'lucide-react';
import { api, saved, peso, STORE } from '../lib/api';
import Shop from './Shop';
import Cart from './Cart';
import Checkout from './Checkout';
import Gcash from './Gcash';
import Orders from './Orders';
import Footer from './Footer';

const NAV = [
  { id: 'shop', label: 'Shop', Icon: StoreIcon },
  { id: 'gcash', label: 'GCash', Icon: Wallet },
  { id: 'orders', label: 'My orders', Icon: Receipt },
];

export default function Store({ view, go }) {
  const page = NAV.some(n => n.id === view) ? view : 'shop';
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  const [cart, setCart] = useState(() => {
    const old = saved.get('cart', []);
    return Array.isArray(old) ? Object.fromEntries(old.map(i => [i.id, i.qty])) : old;
  });
  const [overlay, setOverlay] = useState(null);

  const load = useCallback(() => {
    setError('');
    api('catalog').then(setCatalog).catch(e => setError(e.message));
  }, []);
  useEffect(load, [load]);
  useEffect(() => saved.set('cart', cart), [cart]);
  useEffect(() => { document.title = `${NAV.find(n => n.id === page).label} · ${STORE.name}`; }, [page]);

  const lines = (catalog?.products || [])
    .filter(p => cart[p.id] > 0 && p.stock > 0)
    .map(p => ({ ...p, qty: Math.min(cart[p.id], p.stock) }));
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0);

  const setQty = useCallback((id, qty) => {
    setCart(prev => {
      const next = { ...prev, [id]: Math.max(0, qty) };
      if (!next[id]) delete next[id];
      return next;
    });
  }, []);

  return (
    <div className={'app' + (count && page === 'shop' ? ' has-bar' : '')}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main').focus(); }}>Skip to content</a>
      <header className="topbar">
        <div className="wrap topbar-row">
          <a className="brand" href="#shop">
            <span className="brand-mark" aria-hidden="true">C</span>
            <span><strong>{STORE.name}</strong><small>{STORE.tagline}</small></span>
          </a>
          <nav className="nav" aria-label="Main">
            {NAV.map(({ id, label, Icon }) => (
              <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined}>
                <Icon size={20} aria-hidden="true" /><span>{label}</span>
              </a>
            ))}
          </nav>
          <button type="button" className="cart-btn" onClick={() => setOverlay('cart')} aria-label={`Open basket, ${count} items`}>
            <ShoppingBasket size={22} aria-hidden="true" />
            <span className="cart-btn-text" aria-hidden="true">{subtotal ? peso(subtotal) : 'Basket'}</span>
            {count > 0 && <b key={count} aria-hidden="true">{count}</b>}
          </button>
        </div>
        <div className="awning" aria-hidden="true" />
      </header>

      <main id="main" tabIndex={-1} className="wrap">
        {page === 'shop' && <Shop catalog={catalog} error={error} retry={load} cart={cart} setQty={setQty} />}
        {page === 'gcash' && <Gcash />}
        {page === 'orders' && <Orders />}
      </main>
      <Footer />

      {count > 0 && page === 'shop' && (
        <div className="cartbar">
          <button type="button" className="btn btn-primary btn-lg" onClick={() => setOverlay('cart')}>
            <span>View basket · {count} {count === 1 ? 'item' : 'items'}</span><strong>{peso(subtotal)}</strong>
          </button>
        </div>
      )}

      {overlay === 'cart' && <Cart lines={lines} subtotal={subtotal} setQty={setQty} onClose={() => setOverlay(null)} onCheckout={() => setOverlay('checkout')} />}
      {overlay === 'checkout' && (
        <Checkout
          lines={lines} subtotal={subtotal}
          onClose={() => { setOverlay(null); load(); }}
          onPlaced={() => { setCart({}); load(); }}
          onTrack={() => { setOverlay(null); go('orders'); }}
        />
      )}
    </div>
  );
}
