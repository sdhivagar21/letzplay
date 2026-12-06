import { shop, json } from '../lib/shop.mjs';
import { limit, who, readBody } from '../lib/guard.mjs';
import { cfReady, cfIsPaid } from '../lib/cashfree.mjs';
import { confirmPaid } from './order.mjs';

/* Cashfree calls this after a payment (notify_url), so an order is confirmed
   even if the customer closes the page right after paying. The message body
   is never trusted: it only says which order to check, and the order is
   confirmed only if Cashfree's own API says it is PAID for the right amount. */
export default async (req, context) => {
  if (req.method !== 'POST' || !cfReady()) return new Response(null, { status: 404 });
  if (!(await limit('cf-webhook', who(req, context), 120, 600))) return new Response(null, { status: 429 });
  try {
    const text = await readBody(req, 20000);
    const id = String(JSON.parse(text || '{}')?.data?.order?.order_id || '');
    if (!/^(AW|WT)-[0-9A-Z-]{4,24}$/.test(id)) return json({ ok: true });
    const s = shop();
    const order = await s.get(`order/${id}`, { type: 'json' });
    if (order && order.status === 'awaiting-payment' && order.gateway?.name === 'cashfree' && (await cfIsPaid(order))) await confirmPaid(s, order);
    return json({ ok: true });
  } catch (err) {
    console.error('cf_webhook_failed', err?.message);
    return json({ ok: true });
  }
};
