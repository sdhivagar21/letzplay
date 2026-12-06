import { shop, readStock, cleanStock, json } from '../lib/shop.mjs';
import { checkAdmin } from '../lib/guard.mjs';
import { sendReport } from '../lib/analytics.mjs';

/* Admin only (x-admin-key header = ADMIN_KEY).
   GET                                   -> { stock, orders }
   POST { action: 'stock', stock }       -> sets the counts in hand
   POST { action: 'status', id, status } -> paid | shipped | cancelled
   Cancelling puts back the pieces the order took from stock. */
const STATUSES = ['payment-check', 'paid', 'shipped', 'cancelled'];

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
      if (!/^AW-[0-9A-Z-]{4,24}$/.test(String(b.id || ''))) return json({ message: 'Order not found' }, 404);
      const key = `order/${b.id}`;
      const order = await s.get(key, { type: 'json' });
      if (!order) return json({ message: 'Order not found' }, 404);
      const stock = await readStock(s);
      const wasCancelled = order.status === 'cancelled';
      const nowCancelled = b.status === 'cancelled';
      if (wasCancelled !== nowCancelled) {
        // cancelling returns the pieces it took; un-cancelling takes them again if still there
        for (const it of order.items) {
          if (!it.ready) continue;
          const have = stock[it.sku]?.[it.size] || 0;
          if (nowCancelled) (stock[it.sku] ||= {})[it.size] = have + 1;
          else if (have > 0) { stock[it.sku][it.size] = have - 1; if (!stock[it.sku][it.size]) delete stock[it.sku][it.size]; }
        }
        await s.setJSON('stock', stock);
      }
      order.status = b.status;
      order.updatedAt = new Date().toISOString();
      await s.setJSON(key, order);
      return json({ order, stock });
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
