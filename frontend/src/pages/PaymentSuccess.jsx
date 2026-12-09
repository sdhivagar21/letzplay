import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageTop from '../components/PageTop.jsx';
import { usePicks, openCheckout } from '../context/PicksContext.jsx';
import { setStockLocal } from '../context/useStock.js';
import { readPending, savePending } from '../components/InterestForm.jsx';
import { rupees } from '../data/railProducts.js';
import { CONTACT } from '../data/site.js';

const WHATSAPP = `https://wa.me/${CONTACT.whatsapp}`;

const waTrack = (id) => `${WHATSAPP}?text=${encodeURIComponent(`Hi WTFS, I want to track my order ${id}`)}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* After paying: checks with the server (which asks Cashfree) and shows
   "Payment successful", or "not completed" with a way to try again. */
export default function PaymentSuccess() {
  const id = new URLSearchParams(window.location.search).get('order') || '';
  const { clear } = usePicks();
  const navigate = useNavigate();
  const [view, setView] = useState({ st: 'checking' });

  useEffect(() => {
    let stop = false;
    const run = async () => {
      // Cashfree can take a few seconds to report a payment, so ask a few times.
      for (let i = 0; i < 6 && !stop; i += 1) {
        try {
          const r = await fetch('/.netlify/functions/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'cf-verify', id }) });
          const d = await r.json().catch(() => ({}));
          if (stop) return;
          if (r.ok && d.paid) {
            if (d.stock) setStockLocal(d.stock);
            if (readPending()?.order?.id === id) { clear(); savePending(null); }
            setView({ st: 'paid', order: d.order, mailed: d.mailed });
            return;
          }
          if (d.cancelled || r.status === 400) break;
        } catch { /* network: try again */ }
        await sleep(2000);
      }
      if (!stop) setView({ st: 'failed' });
    };
    if (/^(AW|WT)-[0-9A-Z-]{4,24}$/.test(id)) run(); else setView({ st: 'failed' });
    return () => { stop = true; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // After a successful payment, back to the shop on its own so they can see more tees.
  const [left, setLeft] = useState(8);
  const [stay, setStay] = useState(false);
  const toShop = () => navigate('/#designs');
  useEffect(() => {
    if (view.st !== 'paid' || stay) return undefined;
    if (left <= 0) { toShop(); return undefined; }
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [view.st, left, stay]); // eslint-disable-line react-hooks/exhaustive-deps

  const retry = () => { navigate('/'); setTimeout(openCheckout, 60); };
  const o = view.order;

  return (
    <main className="paid">
      <PageTop />
      <section className="paid__box" aria-live="polite">
        {view.st === 'checking' && (
          <>
            <span className="paid__spin" aria-hidden="true" />
            <h1 className="paid__title">Confirming your payment…</h1>
            <p className="paid__text">This takes a few seconds. Please don’t close this page.</p>
          </>
        )}
        {view.st === 'paid' && o && (
          <>
            <span className="paid__tick" aria-hidden="true"><svg viewBox="0 0 24 24" width="34" height="34"><path d="m5 12.500 4.500 4.500L19 7.500" fill="none" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
            <h1 className="paid__title">{o.cod ? 'Order placed' : 'Payment successful'}</h1>
            <p className="paid__text">Thanks{o.first ? `, ${o.first}` : ''}! Your order is confirmed.{view.mailed ? ' We’ve emailed you the details.' : ''}</p>
            {o.test && <p className="pay__test">Test mode · no real money</p>}
            <dl className="paid__meta">
              <div><dt>Order number</dt><dd>{o.id}</dd></div>
              <div><dt>{o.cod ? 'Pay on delivery' : 'Amount paid'}</dt><dd>{rupees(o.total)}</dd></div>
            </dl>
            {o.cod && <p className="paid__small">Cash on delivery: please keep {rupees(o.total)} ready (includes {rupees(o.codFee)} COD charge).</p>}
            <p className="paid__small">To track your order, message us on WhatsApp with your order number. We’ll reply with the status.</p>
            <ul className="paid__items">
              {o.items.map((i) => <li key={`${i.sku}-${i.size}`}><b>{i.name}</b><span>Size {i.size} · Delivery in {i.delivery}</span></li>)}
            </ul>
            <div className="paid__actions">
              <a href={waTrack(o.id)} target="_blank" rel="noopener noreferrer" className="rail-pill rail-pill--solid" onClick={() => setStay(true)}>Track on WhatsApp</a>
              <Link to="/#designs" className="rail-pill">Continue shopping</Link>
            </div>
            {!stay && <p className="paid__small paid__auto">Taking you back to the shop in {left}s… <button type="button" onClick={() => setStay(true)}>Stay here</button></p>}
          </>
        )}
        {view.st === 'failed' && (
          <>
            <h1 className="paid__title">Payment not completed</h1>
            <p className="paid__text">We couldn’t confirm a payment for this order. You can try again.</p>
            <p className="paid__small">If money left your account, don’t pay again: message us on <a href={WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp</a>{id ? <> with order number <b>{id}</b></> : null} and we’ll sort it out.</p>
            <div className="paid__actions">
              {readPending()?.order ? <button type="button" className="rail-pill rail-pill--solid" onClick={retry}>Try again</button> : null}
              <Link to="/" className="rail-pill">Back to shop</Link>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
