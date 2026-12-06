import { record } from '../lib/analytics.mjs';

// Anonymous page events: { ev: [{ e, s?, q? }], src?, dev? }. Sent with sendBeacon.
export default async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  try {
    const b = JSON.parse(await req.text());
    const n = await record(Array.isArray(b?.ev) ? b.ev : [], { src: b?.src, dev: b?.dev });
    return Response.json({ ok: true, n });
  } catch (err) {
    console.error('track_failed', err?.message);
    return Response.json({ ok: false }, { status: 400 });
  }
};
