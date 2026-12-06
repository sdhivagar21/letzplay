import { randomBytes } from 'node:crypto';
import { shop, readStock, BY_SKU, delivery, json } from '../lib/shop.mjs';
import { sameSite, limit, who, readBody } from '../lib/guard.mjs';
import { mailReady, emailCustomer, emailOwnerOrder } from '../lib/mail.mjs';
import { cfFor, cfMode, cfSession, cfIsPaid } from '../lib/cashfree.mjs';

/* Orders, in two steps so a paid order is never lost:
   1. { action: 'create', items: [{ sku, size }], name, phone, email,
        address, landmark, city, pincode, state }
      Saves the order as "awaiting-payment" before the customer pays, so its
      number can go in the UPI payment note. Stock is not touched yet.
   2. { action: 'confirm', id }   (the customer tapped "I've paid")
      Takes in-hand pieces from stock, sets "payment-check", and emails the
      owner and the customer.
   Prices come from the site's own product data, never from the browser.
   If a customer pays but never taps "I've paid", the owner still sees the
   order (with the same number as the UPI note) on the admin page. */
const bad = (message) => json({ message }, 400);
const rs = (n) => `Rs ${Number(n).toLocaleString('en-IN')}`;
const ID_RE = /^(AW|WT)-[0-9A-Z-]{4,24}$/;

export const STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand',
  'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

// WhatsApp message to the shop owner (CallMeBot, when CALLMEBOT_PHONE and CALLMEBOT_APIKEY are set).
const notifyOwner = async (o) => {
  const phone = process.env.CALLMEBOT_PHONE;
  const apikey = process.env.CALLMEBOT_APIKEY;
  if (!phone || !apikey) return;
  const text = [`NEW ORDER ${o.id}`, ...o.items.map((i) => `- ${i.name} | ${i.size} | ${rs(i.price)} | ${i.ready ? 'IN STOCK' : 'make'} ${i.delivery}`),
    `Total ${rs(o.total)} - check UPI payment`, `${o.name} | ${o.phone}`, `${o.address}, ${o.city} ${o.pincode}`].join('\n');
  try {
    await fetch(`https://api.callmebot.com/whatsapp.php?${new URLSearchParams({ phone, text, apikey })}`, { signal: AbortSignal.timeout(6000) });
  } catch (err) { console.error('whatsapp_notify_failed', err?.message); }
};

// Owner's copy through the site's Netlify form, used when Gmail sending is not set up.
const formCopy = async (o) => {
  const site = process.env.URL;
  if (!site) return;
  const lines = o.items.map((i) => `${i.name} (size ${i.size}, ${rs(i.price)}, ${i.ready ? 'in stock' : 'made to order'}, delivery ${i.delivery})`).join('; ');
  const body = new URLSearchParams({
    'form-name': 'preorder-interest', name: o.name, phone: o.phone, email: o.email,
    location: `${o.address}${o.landmark ? `, near ${o.landmark}` : ''}, ${o.city} - ${o.pincode}, ${o.state}`,
    tees: o.payment?.via === 'cashfree'
      ? `${o.test ? 'TEST ORDER (Cashfree test mode, no real money). ' : ''}Order ${o.id}. ${lines}. Total ${rs(o.total)} PAID through Cashfree. Free shipping. Pack it, then mark it Shipped on the admin page.`
      : `Order ${o.id}. ${lines}. Total ${rs(o.total)} by UPI (note "WTFS ${o.id}"). Free shipping. Check the payment in your UPI app, then mark it Paid on the admin page.`,
  });
  try {
    const r = await fetch(`${site}/`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString(), signal: AbortSignal.timeout(6000) });
    if (!r.ok) console.error('email_copy_status', r.status);
  } catch (err) { console.error('email_copy_failed', err?.message); }
};

// Plain text only: no control characters or markup.
const clean = (v, max) => String(v || '').replace(/[\x00-\x1f\x7f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

const newId = () => {
  const ist = new Date(Date.now() + 5.5 * 3600e3).toISOString();
  return `WT-${ist.slice(2, 4)}${ist.slice(5, 7)}${ist.slice(8, 10)}-${randomBytes(4).toString('hex').slice(0, 6).toUpperCase()}`;
};

const readDetails = (b) => {
  const d = {
    name: clean(b.name, 80), phone: String(b.phone || '').replace(/\D/g, '').slice(-10), email: clean(b.email, 120),
    address: clean(b.address, 200), landmark: clean(b.landmark, 80), city: clean(b.city ?? b.location, 60),
    pincode: String(b.pincode || '').replace(/\D/g, ''), state: clean(b.state, 60),
  };
  if (d.name.length < 2) return [null, 'Enter your name.'];
  if (d.phone.length !== 10) return [null, 'Enter a 10-digit mobile number.'];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return [null, 'Enter a valid email address.'];
  if (d.address.length < 6) return [null, 'Enter your house number, street and area.'];
  if (d.city.length < 2) return [null, 'Enter your city.'];
  if (!/^[1-9][0-9]{5}$/.test(d.pincode)) return [null, 'Enter a valid 6-digit pincode.'];
  if (!STATES.includes(d.state)) return [null, 'Choose your state.'];
  return [d, null];
};

const priced = (items, stock) => items.map(({ sku, size }) => {
  const d = BY_SKU[sku];
  const ready = (stock[sku]?.[size] || 0) > 0;
  return { sku, name: d.name, size, price: d.price, ready, delivery: delivery(ready) };
});

// Takes one in-hand piece per item; marks which items got one.
const takeStock = (order, stock) => {
  order.items = order.items.map((it) => {
    const have = stock[it.sku]?.[it.size] || 0;
    const ready = have > 0;
    if (ready) { stock[it.sku][it.size] = have - 1; if (!stock[it.sku][it.size]) delete stock[it.sku][it.size]; }
    return { ...it, ready, delivery: delivery(ready) };
  });
  order.stockTaken = true;
};

// Cashfree said it is paid: take stock, mark Paid, tell everyone. Safe to call twice.
export const confirmPaid = async (s, order) => {
  if (order.status !== 'awaiting-payment') return { order, stock: await readStock(s), already: true };
  const stock = await readStock(s);
  takeStock(order, stock);
  order.status = 'paid';
  order.payment = { via: 'cashfree', mode: cfMode(), at: new Date().toISOString() };
  order.confirmedAt = order.payment.at;
  await s.setJSON('stock', stock);
  await s.setJSON(`order/${order.id}`, order);
  await tellEveryone(order);
  return { order, stock };
};

const tellEveryone = async (order) => {
  const jobs = [notifyOwner(order), emailCustomer('placed', order)];
  jobs.push(mailReady() ? emailOwnerOrder(order).then((ok) => ok || formCopy(order)) : formCopy(order));
  await Promise.all(jobs);
};

export default async (req, context) => {
  if (req.method !== 'POST') return json({ message: 'Method not allowed' }, 405);
  if (!sameSite(req)) return json({ message: 'Not allowed' }, 403);
  let b;
  try { const t = await readBody(req, 8000); if (t === null) return bad('Bad request'); b = JSON.parse(t); } catch { return bad('Bad request'); }
  const action = b?.action || 'legacy';
  // Mobile networks put many people behind one address, so these are generous.
  if (!(await limit(`order-${action === 'confirm' ? 'confirm' : 'create'}`, who(req, context), 30, 3600))) {
    return json({ message: 'Too many tries from this connection. Wait a few minutes or message us on WhatsApp.' }, 429);
  }
  const s = shop();

  try {
    if (action === 'cf-session' || action === 'cf-verify') {
      const id = String(b.id || '');
      if (!ID_RE.test(id)) return bad('Order not found.');
      const order = await s.get(`order/${id}`, { type: 'json' });
      if (!order) return bad('Order not found.');
      if (!order.gateway || order.gateway.name !== 'cashfree') return bad('This order is paid by UPI QR.');
      if (action === 'cf-session') {
        if (order.status !== 'awaiting-payment') return json({ paid: true, order });
        const site = process.env.URL || new URL(req.url).origin;
        const r = await cfSession(order, site);
        if (r.paid) { const done = await confirmPaid(s, order); return json({ paid: true, ...done, mailed: mailReady() }); }
        if (r.error) return json({ message: 'Payment could not start. Try again in a minute.' }, 502);
        return json({ session: r.session, mode: cfMode() });
      }
      if (order.status !== 'awaiting-payment') return json({ paid: true, order, stock: await readStock(s), mailed: mailReady() });
      if (!(await cfIsPaid(order))) return json({ paid: false });
      const done = await confirmPaid(s, order);
      return json({ paid: true, ...done, mailed: mailReady() });
    }

    if (action === 'confirm') {
      const id = String(b.id || '');
      if (!ID_RE.test(id)) return bad('Order not found.');
      const order = await s.get(`order/${id}`, { type: 'json' });
      if (!order) return bad('Order not found.');
      if (order.status !== 'awaiting-payment') return json({ order, stock: await readStock(s) });   // already confirmed
      if (order.gateway?.name === 'cashfree') return bad('Finish the payment on the payment screen.');
      const stock = await readStock(s);
      takeStock(order, stock);
      order.status = 'payment-check';
      order.confirmedAt = new Date().toISOString();
      await s.setJSON('stock', stock);
      await s.setJSON(`order/${id}`, order);
      await tellEveryone(order);
      return json({ order, stock, mailed: mailReady() });
    }

    const items = Array.isArray(b?.items) ? b.items.slice(0, 10) : [];
    if (!items.length) return bad('Your cart is empty.');
    for (const it of items) {
      const d = BY_SKU[it?.sku];
      if (!d || !d.sizes.includes(it?.size)) return bad('A tee in your cart is not available. Remove it and try again.');
    }
    const [details, problem] = readDetails(b);
    if (problem) return bad(problem);
    const stock = await readStock(s);
    const lines = priced(items, stock);
    const order = {
      id: newId(), createdAt: new Date().toISOString(), status: 'awaiting-payment', ...details,
      items: lines, total: lines.reduce((n, l) => n + l.price, 0), shipping: 0, stockTaken: false,
      gateway: cfFor(b.test) ? { name: 'cashfree', mode: cfMode() } : { name: 'upi' },
    };
    if (order.gateway.mode === 'sandbox') order.test = true;   // Cashfree test payment: no real money
    if (action === 'legacy') {           // an older page that still pays first: confirm at once
      takeStock(order, stock); order.status = 'payment-check';
      await s.setJSON('stock', stock);
      await s.setJSON(`order/${order.id}`, order);
      await tellEveryone(order);
      return json({ order, stock });
    }
    await s.setJSON(`order/${order.id}`, order);
    return json({ order, gateway: order.gateway });
  } catch (err) {
    console.error('order_failed', err?.message);
    return json({ message: 'The order could not be saved. Try again in a minute.' }, 500);
  }
};
