import { shop, readStock, cleanStock, delivery, json } from '../lib/shop.mjs';
import { checkAdmin } from '../lib/guard.mjs';
import { emailCustomer, mailReady } from '../lib/mail.mjs';
import { sendReport } from '../lib/analytics.mjs';

/* Admin only (x-admin-key header = ADMIN_KEY).
   GET                                   -> { stock, orders }
   POST { action: 'stock', stock }       -> sets the counts in hand
   POST { action: 'status', id, status } -> paid | shipped | cancelled
   Cancelling puts back the pieces the order took from stock. */
const STATUSES = ['awaiting-payment', 'payment-check', 'paid', 'cod', 'shipped', 'cancelled'];
// Orders made before stockTaken existed always took their stock.
const took = (o) => (o.stockTaken === undefined ? o.status !== 'awaiting-payment' : o.stockTaken);

const listOrders = async (s) => {
  const { blobs } = await s.list({ prefix: 'order/' });
  const keys = blobs.map((x) => x.key).sort().reverse().slice(0, 300);
  const orders = await Promise.all(keys.map((k) => s.get(k, { type: 'json' })));
  return orders.filter(Boolean).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
};

export default async (req, context) => {
  const denied = await checkAdmin(req, context);
  if (denied) return denied;
  const s = shop();
  try {
    if (req.method === 'GET') return json({ stock: await readStock(s), orders: await listOrders(s) });
    if (req.method !== 'POST') return json({ message: 'Method not allowed' }, 405);

    const b = await req.json().catch(() => ({}));
    if (b.action === 'stock') {
      const stock = cleanStock(b.stock);
      await s.setJSON('stock', stock);
      return json({ stock });
    }
    if (b.action === 'status') {
      if (!STATUSES.includes(b.status)) return json({ message: 'Unknown status' }, 400);
      if (!/^(AW|WT)-[0-9A-Z-]{4,24}$/.test(String(b.id || ''))) return json({ message: 'Order not found' }, 404);
      const key = `order/${b.id}`;
      const order = await s.get(key, { type: 'json' });
      if (!order) return json({ message: 'Order not found' }, 404);
      const stock = await readStock(s);
      const before = order.status;
      const holds = took(order);
      const shouldHold = !['cancelled', 'awaiting-payment'].includes(b.status);
      if (holds && !shouldHold) {
        // cancelling gives back the pieces the order took
        for (const it of order.items) if (it.ready) (stock[it.sku] ||= {})[it.size] = (stock[it.sku]?.[it.size] || 0) + 1;
        order.stockTaken = false;
      } else if (!holds && shouldHold) {
        // paid without the customer confirming, or restored: take pieces that are still in hand
        order.items = order.items.map((it) => {
          const have = stock[it.sku]?.[it.size] || 0;
          if (have > 0) { stock[it.sku][it.size] = have - 1; if (!stock[it.sku][it.size]) delete stock[it.sku][it.size]; }
          return { ...it, ready: have > 0, delivery: delivery(have > 0) };
        });
        order.stockTaken = true;
      }
      if (holds !== order.stockTaken) await s.setJSON('stock', stock);
      order.status = b.status;
      if (b.status === 'shipped' && typeof b.tracking === 'string') order.tracking = b.tracking.replace(/[\x00-\x1f\x7f<>]/g, ' ').trim().slice(0, 160);
      order.updatedAt = new Date().toISOString();
      await s.setJSON(key, order);
      // tell the customer about real changes (not for orders they never confirmed)
      let emailed = false;
      if (before !== b.status && ['paid', 'shipped', 'cancelled'].includes(b.status) && !(b.status === 'cancelled' && before === 'awaiting-payment')) {
        emailed = await emailCustomer(b.status, order);
      }
      return json({ order, stock, emailed, mail: mailReady() });
    }
    if (b.action === 'reset') {
      // Launch reset (owner, 2026-12-14): wipes every order, stock count and
      // visitor stat so all numbers start from the official launch. Needs RESET typed.
      if (b.confirm !== 'RESET') return json({ message: 'Type RESET to confirm.' }, 400);
      const { getStore } = await import('@netlify/blobs');
      let gone = 0;
      for (const name of ['shop', 'analytics', 'stats']) {
        const st = getStore({ name, consistency: 'strong' });
        const { blobs } = await st.list();
        for (const x of blobs) { await st.delete(x.key); gone += 1; }
      }
      return json({ message: `Everything cleared (${gone} items). Counting starts now.`, stock: await readStock(s), orders: [] });
    }
    if (b.action === 'report') {
      // send the report now (a test copy; the 3-day schedule is not moved)
      const r = await sendReport({ force: true });
      return json({ sent: r.sent, message: r.sent ? 'Report sent to your email.' : `Not sent: ${r.why}`, report: r.report });
    }
    return json({ message: 'Unknown action' }, 400);
  } catch (err) {
    console.error('shop_admin_failed', err?.message);
    return json({ message: 'Something went wrong' }, 500);
  }
};
