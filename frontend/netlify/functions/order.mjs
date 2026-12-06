import { shop, readStock, BY_SKU, delivery, json } from '../lib/shop.mjs';

/* Places a paid order.
   Body: { items: [{ sku, size }], name, phone, email, location }
   Prices come from the site's own product data, never from the browser.
   Each size in hand takes one piece from stock and ships fast; any other
   size is made to order. The order waits for the owner to check the
   UPI payment on the admin page. The owner gets a WhatsApp message
   (CallMeBot, when CALLMEBOT_PHONE and CALLMEBOT_APIKEY are set). */
const bad = (message) => json({ message }, 400);
const rs = (n) => `Rs ${Number(n).toLocaleString('en-IN')}`;

// WhatsApp message to the shop owner. Never blocks or fails the order.
const notifyOwner = async (o) => {
  const phone = process.env.CALLMEBOT_PHONE;
  const apikey = process.env.CALLMEBOT_APIKEY;
  if (!phone || !apikey) return;
  const text = [
    `NEW ORDER ${o.id}`,
    ...o.items.map((i) => `- ${i.name} | ${i.size} | ${rs(i.price)} | ${i.ready ? 'IN STOCK' : 'make'} ${i.delivery}`),
    `Total ${rs(o.total)} (free shipping) - check UPI payment`,
    `${o.name} | ${o.phone}`,
    `${o.email} | ${o.location}`,
  ].join('\n');
  const url = `https://api.callmebot.com/whatsapp.php?${new URLSearchParams({ phone, text, apikey })}`;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    await fetch(url, { signal: ctrl.signal });
    clearTimeout(t);
  } catch (err) { console.error('whatsapp_notify_failed', err?.message); }
};

// Email copy for the owner, sent from the server through the site's
// Netlify form (its email notification goes to the owner). Never fails the order.
const emailOwner = async (o) => {
  const site = process.env.URL;
  if (!site) return;
  const lines = o.items.map((i) => `${i.name} (size ${i.size}, ${rs(i.price)}, ${i.ready ? 'in stock' : 'made to order'}, delivery ${i.delivery})`).join('; ');
  const body = new URLSearchParams({
    'form-name': 'preorder-interest',
    name: o.name, phone: o.phone, email: o.email, location: o.location,
    tees: `Order ${o.id}. ${lines}. Total ${rs(o.total)} by UPI. Free shipping. Check the payment in your UPI app, then mark it Paid on the admin page.`,
  });
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    const r = await fetch(`${site}/`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString(), signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) console.error('email_copy_status', r.status);
  } catch (err) { console.error('email_copy_failed', err?.message); }
};

export default async (req) => {
  if (req.method !== 'POST') return json({ message: 'Method not allowed' }, 405);
  let b;
  try { b = await req.json(); } catch { return bad('Bad request'); }

  const items = Array.isArray(b?.items) ? b.items.slice(0, 10) : [];
  if (!items.length) return bad('Your cart is empty.');
  for (const it of items) {
    const d = BY_SKU[it?.sku];
    if (!d || !d.sizes.includes(it?.size)) return bad('A tee in your cart is not available. Remove it and try again.');
  }
  const name = String(b.name || '').trim().slice(0, 80);
  const phone = String(b.phone || '').replace(/\D/g, '').slice(-10);
  const email = String(b.email || '').trim().slice(0, 120);
  const location = String(b.location || '').trim().slice(0, 120);
  if (name.length < 2) return bad('Enter your name.');
  if (phone.length !== 10) return bad('Enter a 10-digit mobile number.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Enter a valid email address.');
  if (location.length < 2) return bad('Enter your city or area.');

  try {
    const s = shop();

    const stock = await readStock(s);
    const lines = items.map(({ sku, size }) => {
      const d = BY_SKU[sku];
      const have = stock[sku]?.[size] || 0;
      const ready = have > 0;
      if (ready) {
        stock[sku][size] = have - 1;
        if (!stock[sku][size]) delete stock[sku][size];
      }
      return { sku, name: d.name, size, price: d.price, ready, delivery: delivery(ready) };
    });
    const total = lines.reduce((n, l) => n + l.price, 0);
    const now = new Date();
    const ist = new Date(now.getTime() + 5.5 * 3600e3).toISOString();
    const id = `AW-${ist.slice(2, 4)}${ist.slice(5, 7)}${ist.slice(8, 10)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const order = { id, createdAt: now.toISOString(), status: 'payment-check', name, phone, email, location, items: lines, total, shipping: 0 };

    await s.setJSON('stock', stock);
    await s.setJSON(`order/${id}`, order);
    await Promise.all([emailOwner(order), notifyOwner(order)]);
    return json({ order, stock });
  } catch (err) {
    console.error('order_failed', err?.message);
    return json({ message: 'The order could not be saved. Try again in a minute.' }, 500);
  }
};
