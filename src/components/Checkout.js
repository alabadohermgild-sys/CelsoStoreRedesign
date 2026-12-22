import { useEffect, useRef, useState } from 'react';
import { Bike, Store, Wallet, Banknote, CircleCheck } from 'lucide-react';
import { Dialog, Field, Choices, ProofInput, CopyButton } from './ui';
import { api, saved, peso, requestId, STORE } from '../lib/api';

const PHONE = /^(\+?63|0)9\d{9}$/;

export default function Checkout({ lines, subtotal, onClose, onPlaced, onTrack }) {
  const [form, setForm] = useState(() => {
    const c = saved.get('customer', {});
    return { orderType: '', zone: null, payMethod: '', name: c.name || '', phone: c.phone || '', address: '', note: '', gcashRef: '', proof: null };
  });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState('');
  const [done, setDone] = useState(null);
  const [id] = useState(requestId);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, [step, done]);

  const set = (key) => (value) => {
    setForm(f => ({ ...f, [key]: value?.target ? value.target.value : value }));
    setErrors(e => ({ ...e, [key]: undefined }));
  };

  const pickup = form.orderType === 'pickup';
  const gcash = form.payMethod === 'gcash';
  const zone = !pickup && form.zone !== null ? STORE.deliveryZones[form.zone] : null;
  const deliveryFee = zone?.fee || 0;
  const gcashFee = gcash ? Math.round(subtotal * STORE.gcashOrderFee) : 0;
  const total = subtotal + deliveryFee + gcashFee;
  const steps = ['Order', 'Your details', ...(gcash ? ['GCash'] : []), 'Review'];
  const current = steps[Math.min(step, steps.length - 1)];

  const check = () => {
    const e = {};
    if (current === 'Order') {
      if (!form.orderType) e.orderType = 'Choose pickup or delivery.';
      else if (!pickup && form.zone === null) e.zone = 'Choose how far you are.';
      else if (!form.payMethod) e.payMethod = 'Choose how you will pay.';
    }
    if (current === 'Your details') {
      if (!form.name.trim()) e.name = 'Enter your full name.';
      if (!PHONE.test(form.phone.replace(/[\s-]/g, ''))) e.phone = 'Enter a mobile number like 09XX XXX XXXX.';
      if (!pickup && !form.address.trim()) e.address = 'Enter your delivery address.';
    }
    if (current === 'GCash') {
      if (!form.gcashRef.trim()) e.gcashRef = 'Enter the reference number from your GCash receipt.';
      if (!form.proof) e.proof = 'Attach the screenshot of your payment.';
    }
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (sending || !check()) return;
    if (current !== 'Review') { setStep(step + 1); return; }
    setSending(true);
    setFailure('');
    try {
      const res = await api('orders', { method: 'POST', body: { ...form, requestId: id, items: lines.map(l => ({ id: l.id, qty: l.qty })) } });
      saved.set('customer', { name: form.name, phone: form.phone });
      saved.set('orderKeys', [...saved.get('orderKeys', []), `${res.order.id}:${res.key}`].slice(-30));
      setDone(res.order);
      onPlaced();
    } catch (e) {
      setFailure(e.message);
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <Dialog title="Order placed" onClose={onClose} footer={<button type="button" className="btn btn-primary btn-lg" onClick={onTrack}>Track my order</button>}>
        <div className="success" ref={heading} tabIndex={-1}>
          <CircleCheck size={56} aria-hidden="true" />
          <p className="big">Salamat sa inyong order!</p>
          <p>Order <strong>{done.id}</strong> · {peso(done.total)}</p>
          <p className="muted">{done.orderType === 'deliver' ? 'Estimated delivery in 30–45 minutes.' : 'Ready for pickup in 10–15 minutes.'}</p>
        </div>
      </Dialog>
    );
  }

  if (!lines.length) {
    return <Dialog title="Checkout" onClose={onClose}><p>Your basket is empty. Add something first.</p></Dialog>;
  }

  return (
    <Dialog
      title="Checkout" onClose={onClose} locked={sending}
      footer={
        <>
          {failure && <p className="alert" role="alert">{failure}</p>}
          <div className="row">
            <button type="button" className="btn btn-quiet btn-lg" disabled={sending} onClick={() => (step ? setStep(step - 1) : onClose())}>Back</button>
            <button type="submit" form="checkout" className="btn btn-primary btn-lg grow" disabled={sending}>
              {sending ? 'Placing order…' : current === 'Review' ? `Place order · ${peso(total)}` : 'Continue'}
            </button>
          </div>
        </>
      }
    >
      <ol className="progress">
        {steps.map((s, i) => <li key={s} aria-current={i === step ? 'step' : undefined} className={i <= step ? 'on' : ''}>{s}</li>)}
      </ol>

      <form id="checkout" onSubmit={submit} noValidate>
        <h3 ref={heading} tabIndex={-1} className="sr-only">{current}</h3>

        {current === 'Order' && (
          <>
            <Choices legend="How do you want your order?" name="orderType" columns={2} value={form.orderType}
              onChange={v => { setForm(f => ({ ...f, orderType: v, payMethod: f.payMethod === 'gcash' ? 'gcash' : '' })); setErrors({}); }}
              options={[
                { value: 'pickup', label: 'Pick up', note: 'No delivery fee', icon: <Store aria-hidden="true" /> },
                { value: 'deliver', label: 'Delivery', note: 'Fee by distance', icon: <Bike aria-hidden="true" /> },
              ]} />
            {errors.orderType && <p className="field-error" role="alert">{errors.orderType}</p>}
            {form.orderType === 'deliver' && (
              <Choices legend="How far are you?" name="zone" value={form.zone} onChange={set('zone')}
                options={STORE.deliveryZones.map((z, i) => ({ value: i, label: z.label, aside: peso(z.fee) }))} />
            )}
            {errors.zone && <p className="field-error" role="alert">{errors.zone}</p>}
            {form.orderType && (
              <Choices legend="How will you pay?" name="pay" value={form.payMethod} onChange={set('payMethod')}
                options={[
                  { value: 'gcash', label: 'GCash', note: `Adds a ${STORE.gcashOrderFee * 100}% fee`, icon: <Wallet aria-hidden="true" /> },
                  pickup
                    ? { value: 'cash', label: 'Cash on pickup', note: 'Pay at the store', icon: <Banknote aria-hidden="true" /> }
                    : { value: 'cod', label: 'Cash on delivery', note: 'Pay when it arrives', icon: <Banknote aria-hidden="true" /> },
                ]} />
            )}
            {errors.payMethod && <p className="field-error" role="alert">{errors.payMethod}</p>}
          </>
        )}

        {current === 'Your details' && (
          <>
            <Field label="Full name" autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} hint="Use your real name so we can verify your order." />
            <Field label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" placeholder="09XX XXX XXXX" value={form.phone} onChange={set('phone')} error={errors.phone} />
            {!pickup && <Field label="Delivery address" autoComplete="street-address" placeholder="House no., street, barangay" value={form.address} onChange={set('address')} error={errors.address} />}
            <Field label="Note (optional)" as="textarea" rows={3} maxLength={300} value={form.note} onChange={set('note')} />
          </>
        )}

        {current === 'GCash' && (
          <>
            <div className="paybox">
              <p>Send exactly <strong className="price">{peso(total)}</strong> to</p>
              <p className="big">{STORE.gcashNumber}</p>
              <p>{STORE.gcashName}</p>
              <CopyButton text={STORE.gcashNumber.replace(/\s/g, '')} />
            </div>
            <Field label="GCash reference number" inputMode="numeric" value={form.gcashRef} onChange={set('gcashRef')} error={errors.gcashRef} />
            <ProofInput label="Payment screenshot" value={form.proof} onChange={set('proof')} />
            {errors.proof && <p className="field-error" role="alert">{errors.proof}</p>}
          </>
        )}

        {current === 'Review' && (
          <>
            <dl className="receipt">
              {lines.map(l => <div key={l.id}><dt>{l.qty} × {l.name}</dt><dd>{peso(l.qty * l.price)}</dd></div>)}
              <div className="rule"><dt>Subtotal</dt><dd>{peso(subtotal)}</dd></div>
              {deliveryFee > 0 && <div><dt>Delivery</dt><dd>{peso(deliveryFee)}</dd></div>}
              {gcashFee > 0 && <div><dt>GCash fee</dt><dd>{peso(gcashFee)}</dd></div>}
              <div className="grand"><dt>Total</dt><dd>{peso(total)}</dd></div>
            </dl>
            <p className="muted">{pickup ? 'Pickup' : `Delivery to ${form.address}`} · {gcash ? 'GCash' : 'Cash'} · {form.name}, {form.phone}</p>
          </>
        )}
      </form>
    </Dialog>
  );
}
