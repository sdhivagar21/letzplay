import React, { useCallback, useEffect, useState } from 'react';
import { DESIGNS, rupees } from '../data/railProducts.js';
import { READY, MADE } from '../data/stock.js';

const STATUS = {
  'awaiting-payment': 'Not confirmed',
  'payment-check': 'Check payment',
  paid: 'Paid',
  cod: 'Cash on delivery',
  shipped: 'Shipped',
  cancelled: 'Cancelled',
};
const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/* Admin: stock in hand (editable) and orders (paid through Cashfree,
   then mark Paid / Shipped, or Cancel, which puts the stock back). */
export default function AdminShop({ adminKey }) {
  const [stock, setStock] = useState(null);
  const [draft, setDraft] = useState({});
  const [orders, setOrders] = useState([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');

  const call = useCallback(async (method, body) => {
    const res = await fetch('/.netlify/functions/shop-admin', {
      method, headers: { 'x-admin-key': adminKey, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Request failed');
    return data;
  }, [adminKey]);

  const load = useCallback(async () => {
    setBusy('load'); setMsg('');
    try {
      const d = await call('GET');
      setStock(d.stock); setDraft(JSON.parse(JSON.stringify(d.stock))); setOrders(d.orders || []);
    } catch (e) { setMsg(e.message === 'Request failed' ? 'Shop data only loads on the live site.' : e.message); }
    finally { setBusy(''); }
  }, [call]);

  useEffect(() => { load(); }, [load]);

  const setCount = (sku, size, v) => {
    const n = Math.max(0, Math.min(999, Math.floor(Number(v) || 0)));
    setDraft((d) => ({ ...d, [sku]: { ...(d[sku] || {}), [size]: n } }));
  };
  const saveStock = async () => {
    setBusy('stock'); setMsg('');
    try { const d = await call('POST', { action: 'stock', stock: draft }); setStock(d.stock); setDraft(JSON.parse(JSON.stringify(d.stock))); setMsg('Stock saved. The site shows it straight away.'); }
    catch (e) { setMsg(e.message); } finally { setBusy(''); }
  };
  const setStatus = async (id, status) => {
    if (status === 'cancelled' && !window.confirm(`Cancel order ${id}? Pieces it took from stock go back, and the customer is emailed that it's cancelled (refund within 5–7 days if they paid).`)) return;
    let tracking;
    if (status === 'shipped') {
      tracking = window.prompt("Courier and tracking number for the customer's email (for example: DTDC 1234567890). Leave empty if you don't have it.", '');
      if (tracking === null) return;
    }
    setBusy(id); setMsg('');
    try {
      const d = await call('POST', { action: 'status', id, status, tracking });
      setOrders((list) => list.map((o) => (o.id === id ? d.order : o)));
      setStock(d.stock); setDraft(JSON.parse(JSON.stringify(d.stock)));
      if (d.emailed) setMsg(`${id}: customer emailed.`);
      else if (['paid', 'shipped', 'cancelled'].includes(status) && !d.mail) setMsg(`${id} updated. Customer emails start once Gmail sending is set up (GMAIL_USER and GMAIL_APP_PASSWORD in Netlify).`);
    } catch (e) { setMsg(e.message); } finally { setBusy(''); }
  };

  const sendReport = async () => {
    setBusy('report'); setMsg('');
    try { const d = await call('POST', { action: 'report' }); setMsg(d.message); }
    catch (e) { setMsg(e.message); } finally { setBusy(''); }
  };

  const resetAll = async () => {
    const t = window.prompt('This deletes ALL orders, stock counts and visitor stats, and cannot be undone. Type RESET to continue.');
    if (t !== 'RESET') return;
    setBusy('reset'); setMsg('');
    try { const d = await call('POST', { action: 'reset', confirm: 'RESET' }); setMsg(d.message); setOrders([]); setStock(d.stock); setDraft(JSON.parse(JSON.stringify(d.stock))); }
    catch (e) { setMsg(e.message); } finally { setBusy(''); }
  };

  const dirty = stock && JSON.stringify(draft) !== JSON.stringify(stock);
  const waiting = orders.filter((o) => o.status === 'payment-check').length;
  // checkouts where the customer never tapped "I've paid": keep the last 7 days, apart from the rest
  const weekAgo = Date.now() - 7 * 864e5;
  const unconfirmed = orders.filter((o) => o.status === 'awaiting-payment' && Date.parse(o.createdAt) > weekAgo);
  const real = orders.filter((o) => o.status !== 'awaiting-payment');

  return (
    <div className="ashop">
      <h2 className="h-display h-2 admin__sub">Stock in hand</h2>
      <p className="tiny muted">Sizes with 1 or more ship in {READY}. Sizes at 0 are made to order: {MADE}. Orders lower these numbers by themselves.</p>
      {stock ? (
        <>
          <div className="ashop__table" role="table" aria-label="Stock in hand">
            <div className="ashop__row ashop__row--head" role="row"><span role="columnheader">Design</span>{DESIGNS[0].sizes.map((s) => <span key={s} role="columnheader">{s}</span>)}</div>
            {DESIGNS.map((d) => (
              <div className="ashop__row" role="row" key={d.sku}>
                <span role="rowheader">{d.name}</span>
                {d.sizes.map((s) => (
                  <span role="cell" key={s}>
                    <input type="number" min="0" max="999" inputMode="numeric" aria-label={`${d.name} ${s}`} className={(draft[d.sku]?.[s] || 0) > 0 ? 'is-in' : ''}
                           value={draft[d.sku]?.[s] || 0} onChange={(e) => setCount(d.sku, s, e.target.value)} />
                  </span>
                ))}
              </div>
            ))}
          </div>
          <div className="row-actions">
            <button type="button" className="btn btn--solid" onClick={saveStock} disabled={!dirty || busy === 'stock'}>{busy === 'stock' ? 'Saving…' : 'Save stock'}</button>
            {dirty && <button type="button" className="btn btn--text" onClick={() => setDraft(JSON.parse(JSON.stringify(stock)))}>Undo changes</button>}
          </div>
        </>
      ) : busy === 'load' ? <p className="muted">Loading…</p> : null}

      <h2 className="h-display h-2 admin__sub">Orders {waiting ? <span className="ashop__badge">{waiting} to check</span> : null}</h2>
      <p className="tiny muted">Orders are paid through Cashfree and marked Paid automatically. Pack them, then mark them Shipped. Orders with a TEST label were paid in Cashfree test mode (no real money).</p>
      {msg && <p className="note" role="status">{msg}</p>}
      {real.length ? (
        <ul className="ashop__orders">
          {real.map((o) => (
            <li key={o.id} className={`ashop__order is-${o.status}`}>
              <div className="ashop__ohead">
                <b>{o.id}</b>{o.test ? <span className="ashop__badge">TEST · no real money</span> : null}<span className="ashop__status">{STATUS[o.status] || o.status}</span><span className="muted">{when(o.createdAt)}</span>
              </div>
              <p><b>{o.name}</b> · <a href={`tel:${o.phone}`}>{o.phone}</a> · <a href={`mailto:${o.email}`}>{o.email}</a></p>
              <p className="ashop__addr">{o.address ? [o.address, o.landmark && `near ${o.landmark.replace(/^near\s+/i, '')}`, `${o.city} – ${o.pincode}`, o.state].filter(Boolean).join(', ') : o.location}</p>
              {o.tracking ? <p className="tiny muted">Tracking: {o.tracking}</p> : null}
              <ul className="ashop__items">
                {o.items.map((i, n) => <li key={n}>{i.name} · {i.size} · {rupees(i.price)} · <span className={i.ready ? 'is-fast' : ''}>{i.ready ? 'in stock' : 'made to order'}, {i.delivery}</span></li>)}
              </ul>
              <p className="ashop__pay">Total <b>{rupees(o.total)}</b> · {o.cod ? `CASH ON DELIVERY · collect ${rupees(o.total)} (incl. ${rupees(o.codFee)} COD charge)` : o.payment?.via === 'cashfree' ? 'paid through Cashfree (confirmed automatically)' : 'paid by UPI'}{o.utr ? <> · UTR <b className="ashop__utr">{o.utr}</b></> : null}</p>
              <div className="row-actions">
                {o.status === 'payment-check' && <button type="button" className="btn btn--solid" disabled={busy === o.id} onClick={() => setStatus(o.id, 'paid')}>Payment received · Mark paid</button>}
                {(o.status === 'paid' || o.status === 'cod') && <button type="button" className="btn btn--solid" disabled={busy === o.id} onClick={() => setStatus(o.id, 'shipped')}>Mark shipped</button>}
                {o.status !== 'cancelled' && o.status !== 'shipped' && <button type="button" className="btn btn--text" disabled={busy === o.id} onClick={() => setStatus(o.id, 'cancelled')}>Cancel order</button>}
                {o.status === 'cancelled' && <button type="button" className="btn btn--text" disabled={busy === o.id} onClick={() => setStatus(o.id, o.cod ? 'cod' : 'payment-check')}>Restore order</button>}
              </div>
            </li>
          ))}
        </ul>
      ) : stock ? <p className="muted">No orders yet.</p> : null}

      {unconfirmed.length ? (
        <details className="ashop__unconf">
          <summary>Checkouts not paid ({unconfirmed.length}) · the customer reached payment but didn't finish it</summary>
          <p className="tiny muted">Usually they changed their mind. If Cashfree shows a successful payment for one of these order numbers, mark it Paid and it becomes a normal order.</p>
          <ul className="ashop__orders">
            {unconfirmed.map((o) => (
              <li key={o.id} className="ashop__order">
                <div className="ashop__ohead"><b>{o.id}</b><span className="muted">{when(o.createdAt)}</span><span>{rupees(o.total)}</span></div>
                <p><b>{o.name}</b> · <a href={`tel:${o.phone}`}>{o.phone}</a> · {o.items.map((i) => `${i.name} ${i.size}`).join(', ')}</p>
                <div className="row-actions"><button type="button" className="btn btn--solid" disabled={busy === o.id} onClick={() => setStatus(o.id, 'paid')}>Payment received · Mark paid</button></div>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <div className="row-actions"><button type="button" className="btn btn--line" onClick={load} disabled={busy === 'load'}>{busy === 'load' ? 'Loading…' : 'Refresh orders'}</button></div>

      <h2 className="h-display h-2 admin__sub">Site report</h2>
      <p className="tiny muted">A report of visits, sections reached, buying steps, sales and stock is emailed to you every day at 12 noon (India time) for the day before. This button sends yesterday's report now.</p>
      <div className="row-actions"><button type="button" className="btn btn--line" onClick={sendReport} disabled={busy === 'report'}>{busy === 'report' ? 'Sending…' : 'Send report now'}</button></div>

      <h2 className="h-display h-2 admin__sub">Start fresh</h2>
      <p className="tiny muted">Deletes every order, stock count and visitor stat, so all numbers count from now. Cannot be undone.</p>
      <div className="row-actions"><button type="button" className="btn btn--line" onClick={resetAll} disabled={busy === 'reset'}>{busy === 'reset' ? 'Clearing…' : 'Reset all data'}</button></div>
    </div>
  );
}
