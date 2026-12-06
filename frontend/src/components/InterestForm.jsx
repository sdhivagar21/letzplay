import React, { useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { usePicks, goTo } from '../context/PicksContext.jsx';
import { useStock, setStockLocal } from '../context/useStock.js';
import { imgFallback, imgSmall } from '../img.js';
import { FORM_NAME, UPI } from '../data/site.js';
import { rupees, HERO_DESIGNS } from '../data/railProducts.js';
import { deliveryFor, inHand, READY, MADE } from '../data/stock.js';
import { track } from '../track.js';

const EMPTY = { name: '', phone: '', email: '', address: '', landmark: '', city: '', pincode: '', state: '' };
const STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand',
  'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

// Cashfree test mode is only for the owner: open the site with ?cftest=1 (?cftest=0 turns it off).
if (typeof window !== 'undefined') {
  const q = new URLSearchParams(window.location.search);
  if (q.has('cftest')) { try { if (q.get('cftest') === '0') sessionStorage.removeItem('aw-cftest'); else sessionStorage.setItem('aw-cftest', '1'); } catch { /* ignore */ } }
}
const wantsTest = () => { try { return sessionStorage.getItem('aw-cftest') === '1'; } catch { return false; } };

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

// The order being paid for survives a trip to the UPI app and back (or a reload).
const PENDING = 'aw-pending';
export const readPending = () => { try { return JSON.parse(sessionStorage.getItem(PENDING) || 'null'); } catch { return null; } };
const savePending = (v) => { try { if (v) sessionStorage.setItem(PENDING, JSON.stringify(v)); else sessionStorage.removeItem(PENDING); } catch { /* private mode */ } };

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

const isPhone = () => typeof window !== 'undefined' && !!window.matchMedia?.('(hover: none) and (pointer: coarse)').matches;

// upi:// link for the exact amount; GPay, PhonePe, Paytm and bank apps all open it.
const upiLink = (amount, note) => `upi://pay?${new URLSearchParams({ pa: UPI.id, pn: UPI.name, am: amount.toFixed(2), cu: 'INR', tn: note }).toString()}`;

function UpiQr({ text }) {
  const svg = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }, [text]);
  // eslint-disable-next-line react/no-danger
  return <span className="pay__qr" role="img" aria-label="UPI payment QR code" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/* Checkout. Step 1: details. Step 2: pay the exact total by UPI
   (QR code, or the UPI app button on phones) and enter the 12-digit
   transaction ID. The order is saved on the server, which takes the
   pieces from stock; an email copy is sent through Netlify Forms. */
// Recommended next: Doom first, then Thalapathy Vijay, then Virat Kohli,
// skipping what is already in the cart. A tap goes to that tee's card to pick a size.
function Suggest({ inCart }) {
  const items = HERO_DESIGNS.filter((d) => !inCart.includes(d.sku)).slice(0, 2);
  if (!items.length) return null;
  return (
    <div className="lead__suggest">
      <p className="lead__suggest-title">{inCart.length ? 'Add to your order' : 'Start with the bestsellers'}</p>
      <ul>
        {items.map((d) => (
          <li key={d.sku}>
            <button type="button" onClick={() => goTo(`card-${d.sku}`)}>
              <img src={imgSmall(d.images[1])} onError={imgFallback(d.images[1])} alt="" width="56" height="56" loading="lazy" decoding="async" />
              <span><b>{d.name}</b>{d.flagship ? <em>Flagship</em> : null}<i>{rupees(d.price)} · choose size</i></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function InterestForm() {
  const { list, count, unpick, clear } = usePicks();
  const stock = useStock();
  const pending = useMemo(readPending, []);
  const [f, setF] = useState(() => pending?.f || EMPTY);
  const [errors, setErrors] = useState({});
  const [order, setOrder] = useState(() => pending?.order || null);     // saved before paying, so its number goes in the UPI note
  const [step, setStep] = useState(() => (pending?.order ? 'pay' : 'details'));   // details | pay
  const [gateway, setGateway] = useState(() => pending?.gateway || { name: 'upi' });   // upi (QR) | cashfree
  const [state, setState] = useState('idle');     // idle | sending | done | failed
  const [failMsg, setFailMsg] = useState('');
  const [sent, setSent] = useState(null);
  const formRef = useRef(null);
  const cartTotal = list.reduce((n, p) => n + p.design.price, 0);
  const total = order?.total ?? cartTotal;
  const payNote = order ? `WTFS ${order.id}` : 'WTFS order';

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
      let gw = { name: 'upi' };
      if (import.meta.env.DEV) {
        await new Promise((r) => setTimeout(r, 300));
        saved = { id: 'WT-DEV-TEST', items: list.map(({ design, size }) => ({ sku: design.sku, name: design.name, size, price: design.price })), total: cartTotal };
      } else {
        const res = await fetch('/.netlify/functions/order', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'create', test: wantsTest(), items: list.map((p) => ({ sku: p.design.sku, size: p.size })), ...f }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { setFailMsg(data.message || 'Something went wrong. Try again.'); setState('failed'); return; }
        saved = data.order;
        gw = data.gateway || { name: 'upi' };
      }
      setOrder(saved);
      setGateway(gw);
      savePending({ order: saved, f, gateway: gw });
      setState('idle');
      track('pay');
      setStep('pay');
      setTimeout(() => formRef.current?.closest('.ckout__panel')?.scrollTo({ top: 0, behavior: 'smooth' }), 30);
    } catch {
      setFailMsg('That didn’t go through. Check your connection and try again.');
      setState('failed');
    }
  };

  const finish = (done, newStock, mailed) => {
    if (newStock) setStockLocal(newStock);
    setSent({ name: f.name.trim().split(/\s+/)[0], email: f.email.trim(), mailed, order: done });
    setState('done');
    setF(EMPTY); setStep('details'); setOrder(null); setGateway({ name: 'upi' }); savePending(null);
    clear();
  };

  const orderCall = async (body) => {
    const res = await fetch('/.netlify/functions/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Something went wrong. Try again.');
    return data;
  };

  // Cashfree: open its payment screen; it comes back to /?cf_order=<id>.
  const payCashfree = async () => {
    if (!order) return;
    setFailMsg(''); setState('sending');
    try {
      const d = await orderCall({ action: 'cf-session', id: order.id });
      if (d.paid) { finish(d.order, d.stock, d.mailed); return; }
      const Cashfree = await loadCashfree();
      await Cashfree({ mode: d.mode === 'production' ? 'production' : 'sandbox' }).checkout({ paymentSessionId: d.session, redirectTarget: '_self' });
    } catch (err) {
      setFailMsg(err.message || 'Payment could not start. Try again.'); setState('failed');
    }
  };

  // Back from Cashfree: check the payment once.
  const checked = useRef(false);
  useEffect(() => {
    if (checked.current || !order || gateway.name !== 'cashfree') return;
    const q = new URLSearchParams(window.location.search);
    if (q.get('cf_order') !== order.id) return;
    checked.current = true;
    q.delete('cf_order');
    window.history.replaceState(null, '', `${window.location.pathname}${q.toString() ? `?${q}` : ''}${window.location.hash}`);
    setState('sending');
    orderCall({ action: 'cf-verify', id: order.id })
      .then((d) => {
        if (d.paid) finish(d.order, d.stock, d.mailed);
        else { setFailMsg('The payment was not completed. You can try again.'); setState('failed'); }
      })
      .catch((err) => { setFailMsg(err.message); setState('failed'); });
  }, [order, gateway]); // eslint-disable-line react-hooks/exhaustive-deps

  const placeOrder = async (e) => {
    e.preventDefault();
    if (!order) { setStep('details'); return; }
    setFailMsg('');
    setState('sending');
    try {
      let done;
      let newStock;
      let mailed = false;
      if (import.meta.env.DEV) {
        // The dev server has no functions: act out the order locally.
        await new Promise((r) => setTimeout(r, 500));
        newStock = JSON.parse(JSON.stringify(stock));
        const items = list.map(({ design, size }) => {
          const ready = inHand(newStock, design.sku, size);
          if (ready) newStock[design.sku][size] -= 1;
          return { sku: design.sku, name: design.name, size, price: design.price, ready, delivery: ready ? READY : MADE };
        });
        done = { ...order, items };
      } else {
        const res = await fetch('/.netlify/functions/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'confirm', id: order.id }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { setFailMsg(data.message || 'The order could not be placed. Try again.'); setState('failed'); return; }
        done = data.order;
        newStock = data.stock;
        mailed = Boolean(data.mailed);
      }
      finish(done, newStock, mailed);
    } catch {
      setFailMsg('That didn’t go through. Check your connection and try again.');
      setState('failed');
    }
  };

  if (state === 'done' && sent) {
    return (
      <section className="lead lead--done" id="preorder" aria-live="polite">
        <div className="lead__thanks">
          <h2 className="lead__title">Thanks, <span>{sent.name}</span></h2>
          <p>Your order <b>{sent.order.id}</b> is in. We’ll check your payment and keep you posted{sent.mailed ? <> by email at <b>{sent.email}</b></> : ' on your number'}.</p>
          <ul className="lead__sent">
            {sent.order.items.map((i) => (
              <li key={`${i.sku}-${i.size}`}>{i.name}<span>Size {i.size} · Delivery in {i.delivery}</span></li>
            ))}
          </ul>
          <button type="button" className="rail-pill" onClick={() => { setState('idle'); setSent(null); goTo('designs'); }}>Shop more</button>
        </div>
      </section>
    );
  }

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
          {state === 'failed' && <p className="alert" role="alert">{failMsg}</p>}
          <button type="submit" className="rail-pill rail-pill--solid lead__send" disabled={state === 'sending'}>{state === 'sending' ? 'Please wait…' : `Continue to payment${count ? ` · ${rupees(cartTotal)}` : ''}`}</button>
          <p className="lead__fine">Free shipping. Pay securely by GPay or any UPI app on the next step.</p>
        </form>
      ) : (
        <form className="lead__form pay" onSubmit={placeOrder} noValidate>
          <p className="pay__steps"><span>1</span> Your details <i /> <b>2</b> Pay</p>
          <p className="pay__amount"><span>Pay</span><b>{rupees(total)}</b></p>
          {order && <p className="pay__order">Order number <b>{order.id}</b> · it’s in the payment note</p>}
          {gateway.name === 'cashfree' ? (
            <>
              {gateway.mode === 'sandbox' && <p className="pay__test">Test mode · no real money</p>}
              {state === 'failed' && <p className="alert" role="alert">{failMsg}</p>}
              <button type="button" className="rail-pill rail-pill--solid lead__send" onClick={payCashfree} disabled={state === 'sending'}>
                {state === 'sending' ? 'Please wait…' : `Pay ${rupees(total)} securely`}
              </button>
              <p className="pay__cf">UPI, cards, net banking and wallets, through Cashfree Payments. Your order is confirmed as soon as the payment goes through.</p>
              <p className="pay__policy">You can cancel before we ship for a full refund. Once delivered, orders can’t be returned, exchanged or refunded. <a href="/policies/" target="_blank" rel="noopener">Policies</a></p>
            </>
          ) : UPI.id ? (
            <>
              {isPhone() ? (
                <a className="rail-pill rail-pill--solid pay__app" href={upiLink(total, payNote)}>Pay {rupees(total)} with GPay / UPI app</a>
              ) : null}
              <div className="pay__qrbox">
                <UpiQr text={upiLink(total, payNote)} />
                <p>Scan with GPay, PhonePe, Paytm or any UPI app. The amount fills in by itself.</p>
                <p className="pay__to">To <b>{UPI.name}</b> · {UPI.id}</p>
              </div>
            </>
          ) : (
            <p className="alert" role="alert">Payment details are being set up. Please check back soon.</p>
          )}
          {gateway.name !== 'cashfree' && (
            <>
              <p className="pay__after">After paying in your app, come back here and tap the button below.</p>
              <p className="pay__policy">You can cancel before we ship for a full refund. Once delivered, orders can’t be returned, exchanged or refunded. <a href="/policies/" target="_blank" rel="noopener">Policies</a></p>
              {state === 'failed' && <p className="alert" role="alert">{failMsg}</p>}
              <button type="submit" className="rail-pill rail-pill--solid lead__send" disabled={state === 'sending' || !UPI.id}>
                {state === 'sending' ? 'Placing order…' : 'I’ve paid · Place order'}
              </button>
            </>
          )}
          <button type="button" className="pay__back" onClick={() => { setStep('details'); setState('idle'); setOrder(null); setGateway({ name: 'upi' }); savePending(null); }}>Back to details</button>
        </form>
      )}
    </section>
  );
}
