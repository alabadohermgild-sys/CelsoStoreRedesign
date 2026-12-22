import { useEffect, useId, useRef, useState } from 'react';
import { Minus, Plus, X, Upload, Copy, Check } from 'lucide-react';
import { compressImage } from '../lib/api';

// Native <dialog>: focus is trapped, Escape closes, and focus returns to the opener.
export function Dialog({ title, onClose, children, footer, kind = 'modal', locked = false }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    const opener = document.activeElement;
    if (!el.open) el.showModal();
    return () => { el.close(); opener?.focus?.(); };
  }, []);
  return (
    <dialog
      ref={ref}
      className={'dialog dialog-' + kind}
      aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); if (!locked) onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current && !locked) onClose(); }}
    >
      <div className="dialog-panel">
        <header className="dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} disabled={locked} aria-label="Close"><X size={20} /></button>
        </header>
        <div className="dialog-body">{children}</div>
        {footer && <footer className="dialog-foot">{footer}</footer>}
      </div>
    </dialog>
  );
}

export function Field({ label, hint, error, as: Tag = 'input', children, ...props }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={error ? true : undefined} aria-describedby={note ? id + '-note' : undefined} {...props}>{children}</Tag>
      {note && <p id={id + '-note'} className={error ? 'field-error' : 'field-hint'}>{note}</p>}
    </div>
  );
}

export function Choices({ legend, name, value, onChange, options, columns = 1 }) {
  return (
    <fieldset className="choices" style={{ '--cols': columns }}>
      <legend>{legend}</legend>
      {options.map(o => (
        <label key={o.value} className="choice">
          <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
          {o.icon}
          <span><strong>{o.label}</strong>{o.note && <small>{o.note}</small>}</span>
          {o.aside && <b>{o.aside}</b>}
        </label>
      ))}
    </fieldset>
  );
}

export function Stepper({ qty, max, onChange, label }) {
  return (
    <div className="stepper" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" onClick={() => onChange(qty - 1)} aria-label={`Remove one ${label}`}><Minus size={18} /></button>
      <output aria-live="polite">{qty}</output>
      <button type="button" onClick={() => onChange(qty + 1)} disabled={qty >= max} aria-label={`Add one ${label}`}><Plus size={18} /></button>
    </div>
  );
}

export function ProofInput({ label, value, onChange, maxSide }) {
  const id = useId();
  const [error, setError] = useState('');
  const pick = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setError('');
    try { onChange(await compressImage(file, maxSide)); } catch (err) { setError(err.message); }
  };
  return (
    <div className="field">
      <span className="field-label" id={id + '-label'}>{label}</span>
      <label className="drop">
        <input type="file" accept="image/*" onChange={pick} aria-labelledby={id + '-label'} />
        {value ? <img src={value} alt="Selected screenshot" /> : <><Upload size={24} aria-hidden="true" /><span>Choose a screenshot</span></>}
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}

export function CopyButton({ text }) {
  const [state, setState] = useState('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState('Copied'); }
    catch { setState('Press and hold the number to copy'); }
    setTimeout(() => setState(''), 2500);
  };
  return (
    <button type="button" className="btn btn-quiet btn-sm" onClick={copy}>
      {state === 'Copied' ? <Check size={16} /> : <Copy size={16} />}<span role="status">{state || 'Copy number'}</span>
    </button>
  );
}

export function Empty({ icon, title, children }) {
  return (
    <div className="empty">
      {icon}
      <h2>{title}</h2>
      {children}
    </div>
  );
}
