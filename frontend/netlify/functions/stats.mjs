import { getStore } from '@netlify/blobs';
import { checkAdmin } from '../lib/guard.mjs';

// Visitor numbers for the admin page. Needs the passcode stored in the
// ADMIN_KEY environment variable of the Netlify site.
const dayAt = (offset) => new Date(Date.now() + 5.5 * 3600e3 - offset * 864e5).toISOString().slice(0, 10);

export default async (req, context) => {
  const denied = await checkAdmin(req, context);
  if (denied) return denied;
  try {
    const store = getStore({ name: 'stats', consistency: 'strong' });
    const data = (await store.get('visits', { type: 'json' })) || { total: 0, days: {} };
    const days = Array.from({ length: 14 }, (_, i) => ({ date: dayAt(i), count: data.days?.[dayAt(i)] || 0 }));
    // Live AI try-ons (written by tryon-token.mjs); each one is billed by Decart.
    let tryon = { days: {} };
    try { tryon = (await getStore({ name: 'tryon', consistency: 'strong' }).get('usage', { type: 'json' })) || tryon; } catch { /* none yet */ }
    const tryOns = (i) => tryon.days?.[dayAt(i)]?.total || 0;
    return Response.json({
      total: data.total || 0,
      today: days[0].count,
      week: days.slice(0, 7).reduce((n, d) => n + d.count, 0),
      days,
      tryonToday: tryOns(0),
      tryonWeek: Array.from({ length: 7 }, (_, i) => tryOns(i)).reduce((n, c) => n + c, 0),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('stats_failed', err?.message);
    return Response.json({ message: 'Could not read the count' }, { status: 500 });
  }
};
