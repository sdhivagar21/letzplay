import { record } from '../lib/analytics.mjs';
import { sameSite, limit, who, readBody } from '../lib/guard.mjs';

// Anonymous page events: { ev: [{ e, s?, q? }], src?, dev? }. Sent with sendBeacon.
export default async (req, context) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  if (!sameSite(req)) return new Response(null, { status: 403 });
  if (!(await limit('track', who(req, context), 1500, 600))) return new Response(null, { status: 429 });
  try {
    const t = await readBody(req, 32000);
    if (t === null) return new Response(null, { status: 413 });
    const b = JSON.parse(t);
    const n = await record(Array.isArray(b?.ev) ? b.ev : [], { src: b?.src, dev: b?.dev });
    return Response.json({ ok: true, n });
  } catch (err) {
    console.error('track_failed', err?.message);
    return Response.json({ ok: false }, { status: 400 });
  }
};
