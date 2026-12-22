import { useState } from 'react';
import { Dialog } from './ui';
import { STORE } from '../lib/api';

const PAGES = {
  terms: {
    title: 'Terms of Service',
    body: [
      ['Orders', 'All orders are subject to availability. We may cancel an order if items are out of stock.'],
      ['Payments', 'We accept GCash and cash. GCash payments need a reference number and a screenshot. A 2% processing fee applies to GCash orders.'],
      ['Delivery', 'Fees depend on distance. Estimated delivery time is 30–45 minutes. Weather and other outside factors can cause delays.'],
      ['GCash services', 'Cash-in and cash-out carry a 3% service fee. The minimum is ₱100. Transactions are processed during store hours only.'],
      ['Refunds', 'Refunds are given only for incorrect or defective items. Contact us within 24 hours of receiving your order.'],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    body: [
      ['What we collect', 'Your name, mobile number, delivery address, order details and any note you add. For GCash payments, also the reference number, your GCash number for cash-in or cash-out, and the screenshot you upload.'],
      ['Why', 'To prepare, deliver and verify your orders and GCash requests. We do not sell this information.'],
      ['Where it is kept', 'It is sent to the store’s online database, which runs on third-party hosting. Only store staff with the admin password can see all records.'],
      ['On your device', 'Your basket, name, number and order references are saved in your browser so you can check out faster and track orders. We use no tracking cookies.'],
      ['Your choices', 'To have your records corrected or deleted, email alabadohermgild@gmail.com.'],
    ],
  },
  contact: { title: 'Contact us', body: [] },
};

export default function Footer() {
  const [open, setOpen] = useState(null);
  return (
    <footer className="footer">
      <div className="wrap">
        <p className="footer-name">{STORE.name}</p>
        <p>Happy to serve you.</p>
        <div className="footer-links">
          {Object.entries(PAGES).map(([id, p]) => <button type="button" key={id} onClick={() => setOpen(id)}>{p.title}</button>)}
          <a href="#admin">Admin</a>
        </div>
        <p className="footer-fine">© 2026 {STORE.name}. All rights reserved. Made by <a href="https://hermzz.wuaze.com/" target="_blank" rel="noreferrer">Hermz</a>.</p>
      </div>
      {open && (
        <Dialog title={PAGES[open].title} onClose={() => setOpen(null)}>
          {open === 'contact' ? (
            <ul className="history">
              <li><a href="mailto:alabadohermgild@gmail.com">alabadohermgild@gmail.com</a></li>
              <li><a href="tel:09812693563">0981 269 3563</a></li>
              <li><a href="https://www.facebook.com/Slimshady477" target="_blank" rel="noreferrer">Facebook</a></li>
              <li><a href="https://hermzz.wuaze.com/" target="_blank" rel="noreferrer">Developer portfolio</a></li>
            </ul>
          ) : PAGES[open].body.map(([h, t]) => <section key={h} className="prose"><h3>{h}</h3><p>{t}</p></section>)}
        </Dialog>
      )}
    </footer>
  );
}
