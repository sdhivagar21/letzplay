import React, { useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { usePicks, goTo } from '../context/PicksContext.jsx';
import { useStock, setStockLocal } from '../context/useStock.js';
import { imgFallback, imgSmall } from '../img.js';
import { FORM_NAME, UPI } from '../data/site.js';
import { rupees, HERO_DESIGNS } from '../data/railProducts.js';
import { deliveryFor, inHand, READY, MADE } from '../data/stock.js';
import { track } from '../track.js';

const EMPTY = { name: '', phone: '', email: '', location: '' };

const check = (f, count) => {
  const e = {};
  if (!count) e.picks = 'Pick at least one tee and its size above.';
  if (f.name.trim().length < 2) e.name = 'Enter your name.';
  if (f.phone.replace(/\D/g, '').length < 10) e.phone = 'Enter a 10-digit mobile number.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Enter a valid email address.';
  if (f.location.trim().length < 2) e.location = 'Enter your city or area.';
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
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [step, setStep] = useState('details');   // details | pay
  const [state, setState] = useState('idle');     // idle | sending | done | failed
  const [failMsg, setFailMsg] = useState('');
  const [sent, setSent] = useState(null);
  const formRef = useRef(null);
  const total = list.reduce((n, p) => n + p.design.price, 0);
  const payNote = 'Aura Wears order';

  const set = (k) => (e) => {
    const v = e.target.value;
    setF((p) => ({ ...p, [k]: v }));
    if (errors[k]) setErrors((p) => ({ ...p, [k]: undefined }));
  };

  const toPay = (e) => {
    e.preventDefault();
    const found = check(f, count);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      if (first === 'picks') goTo('shop');
      else formRef.current?.querySelector(`[name="${first}"]`)?.focus();
      return;
    }
    track('pay');
    setStep('pay');
    setTimeout(() => formRef.current?.closest('.ckout__panel')?.scrollTo({ top: 0, behavior: 'smooth' }), 30);
  };

  const placeOrder = async (e) => {
    e.preventDefault();
    setFailMsg('');
    setState('sending');
    const payload = { items: list.map((p) => ({ sku: p.design.sku, size: p.size })), ...f };
    try {
      let order;
      let newStock;
      if (import.meta.env.DEV) {
        // The dev server has no functions: act out the order locally.
        await new Promise((r) => setTimeout(r, 500));
        newStock = JSON.parse(JSON.stringify(stock));
        const items = list.map(({ design, size }) => {
          const ready = inHand(newStock, design.sku, size);
          if (ready) newStock[design.sku][size] -= 1;
          return { sku: design.sku, name: design.name, size, price: design.price, ready, delivery: ready ? READY : MADE };
        });
        order = { id: 'AW-DEV-TEST', items, total };
      } else {
        const res = await fetch('/.netlify/functions/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { setFailMsg(data.message || 'The order could not be placed. Try again.'); setState('failed'); return; }
        order = data.order;
        newStock = data.stock;
        // The server emails the owner a copy of the order.
      }
      if (newStock) setStockLocal(newStock);
      setSent({ name: f.name.trim().split(/\s+/)[0], order });
      setState('done');
      setF(EMPTY); setStep('details');
      clear();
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
          <p>Your order <b>{sent.order.id}</b> is in. We’ll confirm your payment and contact you on your number.</p>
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
              const ready = inHand(stock, design.sku, size);
              return (
                <li key={design.sku}>
                  <img src={imgSmall(design.images[1])} onError={imgFallback(design.images[1])} alt="" width="64" height="64" loading="lazy" decoding="async" />
                  <span className="lead__item"><b>{design.name}</b><span>Size {size}</span>
                    <em className={`lead__eta ${ready ? 'is-fast' : ''}`}>{ready ? 'In stock · ' : ''}Delivery in {deliveryFor(stock, design.sku, size)}</em></span>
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
          {field('location', 'City', { type: 'text', autoComplete: 'address-level2', autoCapitalize: 'words', placeholder: 'Chennai', enterKeyHint: 'send' })}
          <button type="submit" className="rail-pill rail-pill--solid lead__send">Continue to payment{count ? ` · ${rupees(total)}` : ''}</button>
          <p className="lead__fine">Free shipping. Pay securely by GPay or any UPI app on the next step.</p>
        </form>
      ) : (
        <form className="lead__form pay" onSubmit={placeOrder} noValidate>
          <p className="pay__steps"><span>1</span> Your details <i /> <b>2</b> Pay</p>
          <p className="pay__amount"><span>Pay</span><b>{rupees(total)}</b></p>
          {UPI.id ? (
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
          <p className="pay__after">After paying in your app, come back here and tap the button below.</p>
          {state === 'failed' && <p className="alert" role="alert">{failMsg}</p>}
          <button type="submit" className="rail-pill rail-pill--solid lead__send" disabled={state === 'sending' || !UPI.id}>
            {state === 'sending' ? 'Placing order…' : 'I’ve paid · Place order'}
          </button>
          <button type="button" className="pay__back" onClick={() => { setStep('details'); setState('idle'); }}>Back to details</button>
        </form>
      )}
    </section>
  );
}
