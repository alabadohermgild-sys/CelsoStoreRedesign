import { useCallback, useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, CircleCheck } from 'lucide-react';
import { Field, Choices, ProofInput, CopyButton } from './ui';
import { api, saved, peso, when, requestId, STORE } from '../lib/api';

const blank = { amount: '', name: '', number: '', proof: null };

export default function Gcash() {
  const [service, setService] = useState('cashin');
  const [form, setForm] = useState(blank);
  const [id, setId] = useState(requestId);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(null);
  const [history, setHistory] = useState([]);

  const loadHistory = useCallback(() => {
    const keys = saved.get('gcashKeys', []);
    if (keys.length) api('gcash?mine=' + keys.join(',')).then(d => setHistory(d.requests)).catch(() => {});
  }, []);
  useEffect(loadHistory, [loadHistory]);

  const set = (key) => (v) => setForm(f => ({ ...f, [key]: v?.target ? v.target.value : v }));
  const amount = Number(form.amount) || 0;
  const valid = amount >= STORE.gcashServiceMin;
  const fee = valid ? Math.ceil(amount * STORE.gcashServiceFee) : 0;
  const cashin = service === 'cashin';

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError('');
    try {
      const res = await api('gcash', { method: 'POST', body: { ...form, service, requestId: id } });
      saved.set('gcashKeys', [...saved.get('gcashKeys', []), `${res.request.id}:${res.key}`].slice(-10));
      setSent(res.request);
      setForm(blank);
      setId(requestId());
      loadHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page">
      <h1>GCash cash in and cash out</h1>
      <p className="lede">{STORE.gcashServiceFee * 100}% service fee · {peso(STORE.gcashServiceMin)} minimum</p>

      {sent ? (
        <div className="panel success" role="status">
          <CircleCheck size={48} aria-hidden="true" />
          <p className="big">Request {sent.id} received</p>
          <p>{sent.service === 'cashin' ? `Bring ${peso(sent.total)} cash to ${STORE.name}.` : `Collect ${peso(sent.amount)} cash at ${STORE.name} once we confirm your payment.`}</p>
          <button type="button" className="btn btn-primary" onClick={() => setSent(null)}>Make another request</button>
        </div>
      ) : (
        <form className="panel" onSubmit={submit}>
          <Choices legend="Service" name="service" columns={2} value={service} onChange={setService} options={[
            { value: 'cashin', label: 'Cash in', note: 'Cash to GCash', icon: <ArrowDownToLine aria-hidden="true" /> },
            { value: 'cashout', label: 'Cash out', note: 'GCash to cash', icon: <ArrowUpFromLine aria-hidden="true" /> },
          ]} />
          <Field label={cashin ? 'Amount to receive in GCash (₱)' : 'Cash you want to receive (₱)'} type="number" inputMode="numeric" min={STORE.gcashServiceMin} max="100000" required value={form.amount} onChange={set('amount')}
            error={form.amount && !valid ? `The minimum is ${peso(STORE.gcashServiceMin)}.` : ''} />
          {valid && (
            <dl className="receipt">
              <div><dt>Service fee</dt><dd>{peso(fee)}</dd></div>
              <div className="grand"><dt>{cashin ? 'You pay in cash' : 'You send by GCash'}</dt><dd>{peso(amount + fee)}</dd></div>
            </dl>
          )}
          {!cashin && (
            <div className="paybox">
              <p>Send the money to</p>
              <p className="big">{STORE.gcashNumber}</p>
              <p>{STORE.gcashName}</p>
              <CopyButton text={STORE.gcashNumber.replace(/\s/g, '')} />
            </div>
          )}
          <Field label="Your name" autoComplete="name" required value={form.name} onChange={set('name')} />
          <Field label="Your GCash number" type="tel" inputMode="tel" placeholder="09XX XXX XXXX" required value={form.number} onChange={set('number')} />
          {!cashin && <ProofInput label="Payment screenshot" value={form.proof} onChange={set('proof')} />}
          {error && <p className="alert" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary btn-lg" disabled={sending || !valid}>{sending ? 'Sending…' : 'Submit request'}</button>
        </form>
      )}

      {history.length > 0 && (
        <section className="panel" aria-labelledby="recent">
          <h2 id="recent">Your recent requests</h2>
          <ul className="history">
            {history.map(r => (
              <li key={r.id}>
                <span><strong>{r.service === 'cashin' ? 'Cash in' : 'Cash out'} {peso(r.amount)}</strong><small>{r.id} · {when(r.timestamp)}</small></span>
                <span className={'status status-' + r.status}>{r.status}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
