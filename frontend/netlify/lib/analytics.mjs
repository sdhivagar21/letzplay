import { getStore } from '@netlify/blobs';
import { DESIGNS } from '../../src/data/railProducts.js';

/* Site analytics: anonymous counts only (no names, numbers or IPs).
   Store "analytics", one key per India-time day: day/YYYY-MM-DD ->
   { e: { event: n }, p: { sku: { event: n } }, src: {}, dev: {}, q: { term: n } } */
export const analytics = () => getStore({ name: 'analytics', consistency: 'strong' });
export const dayKey = (offset = 0, from = Date.now()) => new Date(from + 5.5 * 3600e3 - offset * 864e5).toISOString().slice(0, 10);

// Events the page may send. Anything else is ignored.
export const EVENTS = {
  session: 'Visits (sessions)',
  'sec:shop': 'Saw the top product cards',
  'sec:reels': 'Reached the drop film',
  'sec:rail': 'Reached the clothing rail',
  'sec:designs': 'Reached the designs showcase',
  'sec:shop-all': 'Reached Shop all',
  'sec:contact': 'Reached the footer',
  view: 'Looked at a tee (flip / open detail)',
  size: 'Picked a size',
  add: 'Added to cart',
  buy: 'Pressed Buy now',
  checkout: 'Opened checkout',
  pay: 'Reached the payment step',
  sound: 'Turned on film sound',
  search: 'Searched',
  filter: 'Used a category filter',
  whatsapp: 'Tapped WhatsApp',
};
const PER_TEE = new Set(['view', 'size', 'add', 'buy']);
const SKUS = new Set(DESIGNS.map((d) => d.sku));
const SOURCES = new Set(['instagram', 'google', 'whatsapp', 'facebook', 'youtube', 'direct', 'other']);

// Adds one batch of events to today's counts.
export const record = async (batch, info = {}) => {
  const s = analytics();
  const key = `day/${dayKey()}`;
  const d = (await s.get(key, { type: 'json' })) || { e: {}, p: {}, src: {}, dev: {}, q: {} };
  let n = 0;
  for (const ev of batch.slice(0, 40)) {
    const name = String(ev?.e || '');
    if (!EVENTS[name]) continue;
    d.e[name] = (d.e[name] || 0) + 1;
    n += 1;
    if (PER_TEE.has(name) && SKUS.has(ev.s)) { const t = (d.p[ev.s] ||= {}); t[name] = (t[name] || 0) + 1; }
    if (name === 'search') {
      const q = String(ev.q || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().slice(0, 30);
      if (q.length >= 2 && (d.q[q] || Object.keys(d.q).length < 200)) d.q[q] = (d.q[q] || 0) + 1;
    }
    if (name === 'session') {
      const src = SOURCES.has(info.src) ? info.src : 'other';
      d.src[src] = (d.src[src] || 0) + 1;
      const dev = info.dev === 'phone' ? 'phone' : 'computer';
      d.dev[dev] = (d.dev[dev] || 0) + 1;
    }
  }
  if (n) await s.setJSON(key, d);
  return n;
};

const add = (a, b) => { for (const [k, v] of Object.entries(b || {})) a[k] = (a[k] || 0) + v; return a; };
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '-');
const rs = (n) => `Rs ${Number(n).toLocaleString('en-IN')}`;
const top = (o, n = 8) => Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, n);

// Builds the plain-text report for the days [fromDay .. toDay] (India time).
export const buildReport = async ({ days, orders, stock, visits }) => {
  const s = analytics();
  const tot = { e: {}, p: {}, src: {}, dev: {}, q: {} };
  for (const day of days) {
    const d = await s.get(`day/${day}`, { type: 'json' });
    if (!d) continue;
    add(tot.e, d.e); add(tot.src, d.src); add(tot.dev, d.dev); add(tot.q, d.q);
    for (const [sku, ev] of Object.entries(d.p || {})) add((tot.p[sku] ||= {}), ev);
  }
  const E = (k) => tot.e[k] || 0;
  const daySet = new Set(days);
  const inRange = orders.filter((o) => !o.test && daySet.has(dayKey(0, Date.parse(o.createdAt))));   // Cashfree test orders are left out
  const live = inRange.filter((o) => o.status !== 'cancelled' && o.status !== 'awaiting-payment');
  const unconfirmed = inRange.filter((o) => o.status === 'awaiting-payment').length;
  const paid = live.filter((o) => o.status === 'paid' || o.status === 'shipped');
  const cod = live.filter((o) => o.cod).length;
  const revenue = live.reduce((n, o) => n + o.total, 0);
  const waiting = orders.filter((o) => !o.test && o.status === 'payment-check').length;
  const sold = {};
  const sizes = {};
  for (const o of live) for (const i of o.items) { sold[i.name] = (sold[i.name] || 0) + 1; sizes[i.size] = (sizes[i.size] || 0) + 1; }
  const visitCount = days.reduce((n, day) => n + (visits?.days?.[day] || 0), 0);
  const sessions = E('session');

  const L = [];
  L.push(`WTFS (WHAT THEIR FASHIONS) - DAILY SITE REPORT`);
  L.push(days.length === 1 ? `${days[0]} (full day, India time)` : `${days[0]} to ${days[days.length - 1]} (${days.length} days)`);
  L.push('');
  L.push('VISITORS');
  L.push(`- Visitors (one per browser per day): ${visitCount}`);
  L.push(`- Visits (sessions): ${sessions}`);
  L.push(`- Phone ${tot.dev.phone || 0} | Computer ${tot.dev.computer || 0}`);
  L.push(`- Came from: ${top(tot.src).map(([k, v]) => `${k} ${v}`).join(', ') || '-'}`);
  L.push('');
  L.push('HOW FAR PEOPLE GOT (share of visits)');
  for (const k of ['sec:shop', 'sec:reels', 'sec:rail', 'sec:designs', 'sec:shop-all', 'sec:contact']) L.push(`- ${EVENTS[k]}: ${E(k)} (${pct(E(k), sessions)})`);
  L.push('');
  L.push('BUYING STEPS');
  L.push(`- Picked a size: ${E('size')}`);
  L.push(`- Added to cart: ${E('add')}`);
  L.push(`- Pressed Buy now: ${E('buy')}`);
  L.push(`- Opened checkout: ${E('checkout')} (${pct(E('checkout'), sessions)} of visits)`);
  L.push(`- Reached payment: ${E('pay')} (${pct(E('pay'), E('checkout'))} of checkouts)`);
  L.push(`- Orders placed: ${live.length} (${pct(live.length, E('pay'))} of payment steps)`);
  L.push('');
  L.push('PER TEE (looked / size / cart / buy now / sold)');
  for (const d of DESIGNS) {
    const p = tot.p[d.sku] || {};
    L.push(`- ${d.name}${d.flagship ? ' (flagship)' : ''}: ${p.view || 0} / ${p.size || 0} / ${p.add || 0} / ${p.buy || 0} / ${sold[d.name] || 0}`);
  }
  L.push('');
  L.push('SALES');
  L.push(`- Orders: ${live.length} (paid online or shipped ${paid.length}, cash on delivery ${cod}, cancelled ${inRange.length - live.length})`);
  L.push(`- Order value: ${rs(revenue)}`);
  L.push(`- Best sellers: ${top(sold, 5).map(([k, v]) => `${k} ${v}`).join(', ') || '-'}`);
  L.push(`- Sizes sold: ${top(sizes).map(([k, v]) => `${k} ${v}`).join(', ') || '-'}`);
  L.push(`- Orders still waiting for a payment check (all time): ${waiting}`);
  L.push(`- Checkouts started but not paid: ${unconfirmed}`);
  L.push('');
  L.push('STOCK IN HAND NOW');
  for (const d of DESIGNS) {
    const row = stock?.[d.sku] || {};
    const have = d.sizes.filter((z) => row[z] > 0).map((z) => `${z} ${row[z]}`);
    L.push(`- ${d.name}: ${have.join(', ') || 'none (made to order)'}`);
  }
  L.push('');
  L.push('OTHER');
  L.push(`- Searches: ${E('search')}. Top: ${top(tot.q, 6).map(([k, v]) => `"${k}" ${v}`).join(', ') || '-'}`);
  L.push(`- Category filters used: ${E('filter')}`);
  L.push(`- Film sound turned on: ${E('sound')}`);
  L.push(`- WhatsApp taps: ${E('whatsapp')}`);
  L.push('');
  L.push('Counts are anonymous. Admin page: /admin');
  return L.join('\n');
};

/* Builds the report for the last 3 full days and emails it to the owner
   through the site's "site-report" form (the site's form email alert). */
export const sendReport = async ({ force = false } = {}) => {
  const site = process.env.URL;
  if (!site) return { sent: false, why: 'no URL' };
  const { getStore: gs } = await import('@netlify/blobs');
  const a = analytics();
  const last = await a.get('report/last', { type: 'json' });
  const today = dayKey();
  const sinceDays = last?.day ? Math.round((Date.parse(today) - Date.parse(last.day)) / 864e5) : 99;
  if (!force && sinceDays < 1) return { sent: false, why: `last report ${sinceDays} days ago` };
  // the report covers yesterday (a full day, India time)
  const days = [dayKey(1)];
  const shopStore = gs({ name: 'shop', consistency: 'strong' });
  const { blobs } = await shopStore.list({ prefix: 'order/' });
  const orders = (await Promise.all(blobs.map((b) => shopStore.get(b.key, { type: 'json' })))).filter(Boolean);
  const stock = await shopStore.get('stock', { type: 'json' });
  const visits = await gs({ name: 'stats', consistency: 'strong' }).get('visits', { type: 'json' });
  const report = await buildReport({ days, orders, stock, visits });
  const nice = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const period = `WTFS daily report – ${nice(days[0])}`;
  // Gmail when it is set up (lands in the inbox); otherwise the "site-report" form's email alert.
  const { mailReady, sendMail, OWNER } = await import('./mail.mjs');
  let ok = false;
  if (mailReady()) ok = await sendMail({ to: OWNER(), subject: period, lines: report.split(String.fromCharCode(10)) });
  if (!ok) {
    const body = new URLSearchParams({ 'form-name': 'site-report', period, report });
    const r = await fetch(`${site}/`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() });
    if (!r.ok) return { sent: false, why: `form ${r.status}` };
  }
  if (!force) await a.setJSON('report/last', { day: today });
  return { sent: true, days, report };
};
