import { ShoppingBasket } from 'lucide-react';
import Art from './Art';
import { Dialog, Stepper, Empty } from './ui';
import { peso } from '../lib/api';

export default function Cart({ lines, subtotal, setQty, onClose, onCheckout }) {
  return (
    <Dialog
      title="Your basket" kind="drawer" onClose={onClose}
      footer={lines.length > 0 && (
        <>
          <p className="total"><span>Subtotal</span><strong>{peso(subtotal)}</strong></p>
          <button type="button" className="btn btn-primary btn-lg" onClick={onCheckout}>Check out</button>
        </>
      )}
    >
      {!lines.length ? (
        <Empty icon={<ShoppingBasket size={40} aria-hidden="true" />} title="Your basket is empty">
          <button type="button" className="btn btn-primary" onClick={onClose}>Browse products</button>
        </Empty>
      ) : (
        <ul className="lines">
          {lines.map(l => (
            <li key={l.id}>
              <div className="card-art"><Art product={l} /></div>
              <div>
                <p className="line-name">{l.name}</p>
                <p className="muted">{peso(l.price)} each</p>
                <Stepper qty={l.qty} max={l.stock} label={l.name} onChange={n => setQty(l.id, n)} />
              </div>
              <strong>{peso(l.price * l.qty)}</strong>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
