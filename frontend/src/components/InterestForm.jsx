import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePicks, goTo, closeCheckout } from '../context/PicksContext.jsx';
import { useStock } from '../context/useStock.js';
import { imgFallback, imgSmall } from '../img.js';
import { FORM_NAME } from '../data/site.js';
import { rupees, HERO_DESIGNS } from '../data/railProducts.js';
import { deliveryFor } from '../data/stock.js';
import { track } from '../track.js';
import { setStockLocal } from '../context/useStock.js';

export const COD_FEE = 50;   // must match the server (netlify/functions/order.mjs)
const EMPTY = { name: '', phone: '', email: '', address: '', landmark: '', city: '', pincode: '', state: '' };
const STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand',
  'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

// Cashfree's checkout script, loaded only when someone pays through Cashfree.
let cfScript;
const loadCashfree = () => (cfScript ||= new Promise((resolve, reject) => {
  if (window.Cashfree) { resolve(window.Cashfree); return; }
  const s = document.createElement('script');
  s.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
  s.onload = () => (window.Cashfree ? resolve(window.Cashfree) : reject(new Error('no Cashfree')));
  s.onerror = () => { cfScript = null; reject(new Error('Cashfree did not load')); };
  document.head.appendChild(s);
}));

// The order being paid for survives the trip to Cashfree and back (or a reload).
const PENDING = 'aw-pending';
export const readPending = () => { try { return JSON.parse(sessionStorage.getItem(PENDING) || 'null'); } catch { return null; } };
export const savePending = (v) => { try { if (v) sessionStorage.setItem(PENDING, JSON.stringify(v)); else sessionStorage.removeItem(PENDING); } catch { /* private mode */ } };

const check = (f, count) => {
  const e = {};
  if (!count) e.picks = 'Pick at least one tee and its size above.';
  if (f.name.trim().length < 2) e.name = 'Enter your name.';
  if (f.phone.replace(/\D/g, '').length < 10) e.phone = 'Enter a 10-digit mobile number.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Enter a valid email address.';
  if (f.address.trim().length < 6) e.address = 'Enter your house number, street and area.';
  if (f.city.trim().length < 2) e.city = 'Enter your city.';
  if (!/^[1-9][0-9]{5}$/.test(f.pincode.replace(/\s/g, ''))) e.pincode = 'Enter a valid 6-digit pincode.';
  if (!STATES.includes(f.state)) e.state = 'Choose your state.';
  return e;
};

/* Checkout. Step 1: details (the order is saved). Step 2: pay through
   Cashfree (UPI, cards, net banking, wallets); the order is confirmed by
   the server once Cashfree says it is paid. */
// Recommended next: Virat Kohli first, then Thalapathy Vijay (Doom is sold out),
// skipping what is already in the cart. A tap goes to that tee's card to pick a size.
function Suggest({ inCart }) {
  const items = HERO_DESIGNS.filter((d) => !d.soldOut && !inCart.includes(d.sku)).slice(0, 2);
  if (!items.length) return null;
  return (
    <div className="lead__suggest">
      <p className="lead__suggest-title">{inCart.length ? 'Add to your order' : 'Start with the bestsellers'}</p>
      <ul>
        {items.map((d) => (
          <li key={d.sku}>
            <button type="button" onClick={() => goTo(`card-${d.sku}`)}>
              <img src={imgSmall(d.images[1])} onError={imgFallback(d.images[1])} alt="" width="56" height="56" loading="lazy" decoding="async" />
              <span><b>{d.name}</b>{d.flagship ? <em>Black Sheep</em> : null}<i>{rupees(d.price)} · choose size</i></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function InterestForm() {
  const { list, count, unpick } = usePicks();
  const navigate = useNavigate();
  const stock = useStock();
  const pending = useMemo(readPending, []);
  const [f, setF] = useState(() => pending?.f || EMPTY);
  const [errors, setErrors] = useState({});
  const [order, setOrder] = useState(() => pending?.order || null);     // saved before paying
  const [step, setStep] = useState(() => (pending?.order ? 'pay' : 'details'));   // details | pay
  const [mode, setMode] = useState(() => pending?.gateway?.mode || 'sandbox');   // sandbox = test, no real money
  const [state, setState] = useState('idle');     // idle | sending | done | failed
  const [failMsg, setFailMsg] = useState('');
  const [pay, setPay] = useState('online');   // online | cod
  const formRef = useRef(null);
  const cartTotal = list.reduce((n, p) => n + p.design.price, 0);
  const isCod = step === 'details' && pay === 'cod';
  const total = order?.total ?? cartTotal + (isCod ? COD_FEE : 0);

  // a changed cart needs a new order
  const cartKey = list.map((p) => `${p.design.sku}:${p.size}`).join(',');
  useEffect(() => {
    if (order && cartKey !== order.items.map((i) => `${i.sku}:${i.size}`).join(',')) { setOrder(null); setStep('details'); savePending(null); }
  }, [cartKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => {
    const v = e.target.value;
    setF((p) => ({ ...p, [k]: v }));
    if (errors[k]) setErrors((p) => ({ ...p, [k]: undefined }));
  };

  const toPay = async (e) => {
    e.preventDefault();
    const found = check(f, count);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      if (first === 'picks') goTo('shop');
      else formRef.current?.querySelector(`[name="${first}"]`)?.focus();
      return;
    }
    setFailMsg('');
    setState('sending');
    try {
      let saved;
      let gw = { name: 'cashfree', mode: 'sandbox' };
      if (import.meta.env.DEV) {
        await new Promise((r) => setTimeout(r, 300));
        saved = { id: 'WT-DEV-TEST', items: list.map(({ design, size }) => ({ sku: design.sku, name: design.name, size, price: design.price })), total: cartTotal };
      } else {
        const res = await fetch('/.netlify/functions/order', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'create', pay, items: list.map((p) => ({ sku: p.design.sku, size: p.size })), ...f }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { setFailMsg(data.message || 'Something went wrong. Try again.'); setState('failed'); return; }
        if (data.cod) {   // cash on delivery: confirmed already, no payment step
          if (data.stock) setStockLocal(data.stock);
          track('cod');
          savePending({ order: data.order, f, gateway: { name: 'cod' } });
          done(data.order.id);
          return;
        }
        saved = data.order;
        gw = data.gateway || gw;
      }
      setOrder(saved);
      setMode(gw.mode);
      savePending({ order: saved, f, gateway: gw });
      track('pay');
      setStep('pay');
      // Straight on to Cashfree's payment page; the pay step stays behind as a retry screen.
      if (import.meta.env.DEV) setState('idle'); else payCashfree(saved);
    } catch {
      setFailMsg('That didn’t go through. Check your connection and try again.');
      setState('failed');
    }
  };

  // Paid (or maybe paid): the success page checks with Cashfree, then clears the cart.
  const done = (id) => { closeCheckout(); navigate(`/payment-success?order=${encodeURIComponent(id)}`); };

  const orderCall = async (body) => {
    const res = await fetch('/.netlify/functions/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Something went wrong. Try again.');
    return data;
  };

  // Cashfree's payment window opens over this page (no new tab). Some banks need
  // their own page; those come back to /payment-success?order=<id> afterwards.
  const payCashfree = async (o = order) => {
    if (!o?.id) return;
    setFailMsg(''); setState('sending');
    try {
      const d = await orderCall({ action: 'cf-session', id: o.id });
      if (d.paid) { done(o.id); return; }
      const Cashfree = await loadCashfree();
      const r = await Cashfree({ mode: d.mode === 'production' ? 'production' : 'sandbox' })
        .checkout({ paymentSessionId: d.session, redirectTarget: '_modal' });
      if (r?.redirect) return;                       // the page is moving to the bank; it comes back on its own
      if (r?.error) {                                // closed or failed: make sure it really was not paid
        const v = await orderCall({ action: 'cf-verify', id: o.id }).catch(() => ({}));
        if (v.paid) { done(o.id); return; }
        setFailMsg('The payment was not completed. You can try again.'); setState('failed');
        return;
      }
      done(o.id);
    } catch (err) {
      setFailMsg(err.message || 'Payment could not start. Try again.'); setState('failed');
    }
  };

  const field = (name, label, props) => (
    <label className={`lead__field ${errors[name] ? 'has-error' : ''}`}>
      <span>{label}</span>
      <input className="input" name={name} value={f[name]} onChange={set(name)} aria-invalid={!!errors[name]}
             aria-describedby={errors[name] ? `lead-${name}-err` : undefined} {...props} />
      {errors[name] && <em id={`lead-${name}-err`} role="alert">{errors[name]}</em>}
    </label>
  );

  return (
    <section className="lead" id="preorder">
      <div className="lead__picks">
        <h2 className="lead__title">Make it <span>yours</span></h2>
        {count ? (
          <ul className="lead__list">
            {list.map(({ design, size }) => {
              return (
                <li key={design.sku}>
                  <img src={imgSmall(design.images[1])} onError={imgFallback(design.images[1])} alt="" width="64" height="64" loading="lazy" decoding="async" />
                  <span className="lead__item"><b>{design.name}</b><span>Size {size}</span>
                    <em className="lead__eta">Delivery in {deliveryFor(stock, design.sku, size)}</em></span>
                  <span className="lead__each">{rupees(design.price)}</span>
                  {step === 'details' && <button type="button" className="lead__remove" onClick={() => unpick(design.sku)} aria-label={`Remove ${design.name}`}>Remove</button>}
                </li>
              );
            })}
            <li className="lead__total"><span>Shipping</span><b>Free</b></li>
            {(isCod || order?.cod) && <li className="lead__total"><span>Cash on delivery charge</span><b>{rupees(COD_FEE)}</b></li>}
            <li className="lead__total lead__total--sum"><span>Total</span><b>{rupees(total)}</b></li>
          </ul>
        ) : null}
        {step === 'details' && <Suggest inCart={list.map((p) => p.design.sku)} />}
        {count ? null : (
          <p className={`lead__empty ${errors.picks ? 'has-error' : ''}`} role={errors.picks ? 'alert' : undefined}>
            <button type="button" className="rail-pill" onClick={() => goTo('shop')}>{errors.picks ? 'Pick a tee first' : 'Pick your tees'}</button>
          </p>
        )}
      </div>

      {step === 'details' ? (
        <form className="lead__form" ref={formRef} name={FORM_NAME} method="POST" data-netlify="true" netlify-honeypot="bot-field" onSubmit={toPay} noValidate>
          <input type="hidden" name="form-name" value={FORM_NAME} />
          <p className="lead__trap" aria-hidden="true"><label>Leave this empty <input name="bot-field" tabIndex={-1} autoComplete="off" /></label></p>
          <p className="pay__steps"><b>1</b> Your details <i /> <span>2</span> Pay</p>
          {field('name', 'Name', { type: 'text', autoComplete: 'name', autoCapitalize: 'words', placeholder: 'Your name', enterKeyHint: 'next' })}
          {field('phone', 'Mobile number', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '98765 43210', enterKeyHint: 'next' })}
          {field('email', 'Email', { type: 'email', inputMode: 'email', autoComplete: 'email', autoCapitalize: 'off', placeholder: 'you@example.com', enterKeyHint: 'next' })}
          <p className="lead__group">Delivery address</p>
          {field('address', 'House no., street, area', { type: 'text', autoComplete: 'street-address', autoCapitalize: 'words', placeholder: '12, Gandhi Street, Anna Nagar', enterKeyHint: 'next' })}
          {field('landmark', 'Landmark (optional)', { type: 'text', autoCapitalize: 'words', placeholder: 'Near the bus stand', enterKeyHint: 'next' })}
          <div className="lead__pair">
            {field('city', 'City', { type: 'text', autoComplete: 'address-level2', autoCapitalize: 'words', placeholder: 'Chennai', enterKeyHint: 'next' })}
            {field('pincode', 'Pincode', { type: 'text', inputMode: 'numeric', autoComplete: 'postal-code', maxLength: 6, placeholder: '600040', enterKeyHint: 'next' })}
          </div>
          <label className={`lead__field ${errors.state ? 'has-error' : ''}`}>
            <span>State</span>
            <select className="input" name="state" value={f.state} onChange={set('state')} aria-invalid={!!errors.state} autoComplete="address-level1"
                    aria-describedby={errors.state ? 'lead-state-err' : undefined}>
              <option value="">Choose your state</option>
              {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {errors.state && <em id="lead-state-err" role="alert">{errors.state}</em>}
          </label>
          <fieldset className="lead__paywith">
            <legend className="lead__group">Payment</legend>
            <label className={`lead__opt ${pay === 'online' ? 'is-on' : ''}`}>
              <input type="radio" name="pay" value="online" checked={pay === 'online'} onChange={() => setPay('online')} />
              <span><b>Pay online</b><i>UPI, card, net banking · free shipping</i></span>
            </label>
            <label className={`lead__opt ${pay === 'cod' ? 'is-on' : ''}`}>
              <input type="radio" name="pay" value="cod" checked={pay === 'cod'} onChange={() => setPay('cod')} />
              <span><b>Cash on delivery</b><i>Pay in cash at your door · +{rupees(COD_FEE)} COD charge</i></span>
            </label>
          </fieldset>
          {state === 'failed' && <p className="alert" role="alert">{failMsg}</p>}
          <button type="submit" className="rail-pill rail-pill--solid lead__send" disabled={state === 'sending'}>{state === 'sending' ? 'Please wait…' : pay === 'cod' ? `Place order · ${rupees(total)} on delivery` : `Continue to payment${count ? ` · ${rupees(cartTotal)}` : ''}`}</button>
          <p className="lead__fine">{pay === 'cod' ? 'Your order is confirmed right away. Keep the cash ready when it arrives.' : 'Free shipping. Pay securely by UPI, card or net banking on the next step.'}</p>
        </form>
      ) : (
        <form className="lead__form pay" onSubmit={(e) => { e.preventDefault(); payCashfree(); }} noValidate>
          <p className="pay__steps"><span>1</span> Your details <i /> <b>2</b> Pay</p>
          <p className="pay__amount"><span>Pay</span><b>{rupees(total)}</b></p>
          {order && <p className="pay__order">Order number <b>{order.id}</b></p>}
          {mode === 'sandbox' && <p className="pay__test">Test mode · no real money</p>}
          {state === 'failed' && <p className="alert" role="alert">{failMsg}</p>}
          <button type="submit" className="rail-pill rail-pill--solid lead__send" disabled={state === 'sending'}>
            {state === 'sending' ? 'Opening secure payment…' : `Pay ${rupees(total)} securely`}
          </button>
          <p className="pay__cf">UPI, cards, net banking and wallets, through Cashfree Payments. Your order is confirmed as soon as the payment goes through.</p>
          <p className="pay__policy">You can cancel before we ship for a full refund. Once delivered, orders can’t be returned, exchanged or refunded. <a href="/policies/" target="_blank" rel="noopener">Policies</a></p>
          <button type="button" className="pay__back" onClick={() => { setStep('details'); setState('idle'); setOrder(null); savePending(null); }}>Back to details</button>
        </form>
      )}
    </section>
  );
}
