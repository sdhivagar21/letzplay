/* Cashfree Payment Gateway (PG API 2023-08-01).
   Netlify environment variables:
     CASHFREE_APP_ID       App ID   (Developers → API Keys)
     CASHFREE_SECRET_KEY   Secret Key
     CASHFREE_ENV          sandbox (test, no real money) | production
   While CASHFREE_ENV is sandbox, only someone who opened the site with
   ?cftest=1 sees the Cashfree payment step; everyone else keeps paying by
   UPI QR. In production every customer gets Cashfree. */
export const cfMode = () => (process.env.CASHFREE_ENV === 'production' ? 'production' : 'sandbox');
export const cfReady = () => Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY);
// Who should pay through Cashfree: everyone in production, only testers in sandbox.
export const cfFor = (wantsTest) => cfReady() && (cfMode() === 'production' || Boolean(wantsTest));

const base = () => (cfMode() === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg');
const headers = () => ({
  'Content-Type': 'application/json', Accept: 'application/json', 'x-api-version': '2023-08-01',
  'x-client-id': process.env.CASHFREE_APP_ID, 'x-client-secret': process.env.CASHFREE_SECRET_KEY,
});

const call = async (path, init = {}) => {
  const r = await fetch(base() + path, { ...init, headers: headers(), signal: AbortSignal.timeout(10000) });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
};

// Starts (or reuses) the Cashfree order for one of our orders; returns its payment_session_id.
export const cfSession = async (order, site) => {
  const existing = await call(`/orders/${encodeURIComponent(order.id)}`);
  if (existing.ok && existing.data?.payment_session_id && existing.data.order_status === 'ACTIVE') return { session: existing.data.payment_session_id };
  if (existing.ok && existing.data?.order_status === 'PAID') return { paid: true };
  const made = await call('/orders', {
    method: 'POST',
    body: JSON.stringify({
      order_id: order.id,
      order_amount: order.total,
      order_currency: 'INR',
      order_note: `WTFS ${order.id}`,
      customer_details: { customer_id: `c${order.phone}`, customer_name: order.name, customer_email: order.email, customer_phone: order.phone },
      order_meta: {
        return_url: `${site}/?cf_order=${encodeURIComponent(order.id)}`,
        notify_url: `${site}/.netlify/functions/cf-webhook`,
      },
    }),
  });
  if (!made.ok || !made.data?.payment_session_id) {
    console.error('cashfree_create_failed', made.status, made.data?.message);
    return { error: made.data?.message || `Cashfree error ${made.status}` };
  }
  return { session: made.data.payment_session_id };
};

// True only when Cashfree says the order is fully paid for the right amount.
export const cfIsPaid = async (order) => {
  const r = await call(`/orders/${encodeURIComponent(order.id)}`);
  if (!r.ok) return false;
  return r.data?.order_status === 'PAID' && Number(r.data.order_amount) === Number(order.total);
};
