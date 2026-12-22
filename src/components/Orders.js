import { useCallback, useEffect, useState } from 'react';
import { Receipt } from 'lucide-react';
import { api, saved, peso, when } from '../lib/api';
import { Empty } from './ui';

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    const keys = saved.get('orderKeys', []);
    if (!keys.length) { setOrders([]); return; }
    api('orders?mine=' + keys.join(','))
      .then(d => { setOrders(d.orders); setError(''); })
      .catch(e => setError(e.message));
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, 20000);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <div className="page">
      <h1>My orders</h1>
      <p className="lede">Orders placed on this device. Status updates on its own.</p>
      {error && <div className="alert" role="alert"><span>{error}</span><button type="button" className="btn btn-quiet btn-sm" onClick={load}>Try again</button></div>}
      {!orders && !error && <div className="panel skeleton" aria-label="Loading orders" />}
      {orders?.length === 0 && (
        <Empty icon={<Receipt size={40} aria-hidden="true" />} title="No orders yet">
          <p>Your orders will show up here after checkout.</p>
          <a className="btn btn-primary" href="#shop">Start shopping</a>
        </Empty>
      )}
      {orders?.map(o => {
        const delivery = o.orderType === 'deliver';
        const stages = ['pending', 'preparing', 'ready', 'delivered'];
        const names = ['Received', 'Preparing', delivery ? 'On the way' : 'Ready', delivery ? 'Delivered' : 'Picked up'];
        const at = stages.indexOf(o.status);
        return (
          <article key={o.id} className="panel order">
            <header>
              <div><h2>{o.id}</h2><p className="muted">{when(o.timestamp)}</p></div>
              <span className="price">{peso(o.total)}</span>
            </header>
            {o.status === 'cancelled'
              ? <p className="status status-cancelled">Cancelled</p>
              : <ol className="progress">{names.map((n, i) => <li key={n} className={i <= at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}>{n}</li>)}</ol>}
            <p>{o.cart.map(l => `${l.qty} × ${l.name}`).join(', ')}</p>
            <p className="muted">{delivery ? 'Delivery' : 'Pickup'} · {o.payMethod === 'gcash' ? 'GCash' : 'Cash'}</p>
          </article>
        );
      })}
    </div>
  );
}
