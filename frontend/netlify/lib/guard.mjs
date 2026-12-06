import { createHash, timingSafeEqual } from 'node:crypto';
import { getStore } from '@netlify/blobs';

/* Shared protections for the site's functions:
   - sameSite:   only this site's own pages may call (blocks other sites posting in a visitor's name)
   - who:        an anonymous id for the caller (hashed IP, never stored raw)
   - limit:      at most `max` calls per `windowSec` for one caller
   - checkAdmin: constant-time passcode check with a lockout after repeated wrong tries */
const store = () => getStore({ name: 'guard', consistency: 'strong' });
const hash = (t) => createHash('sha256').update(t).digest('hex');

export const ipOf = (req, context) => context?.ip || req.headers.get('x-nf-client-connection-ip') || 'unknown';
export const who = (req, context) => hash(`aw:${ipOf(req, context)}`).slice(0, 24);

// The request must come from this site (Origin, or Referer when Origin is missing).
export const sameSite = (req) => {
  const site = new URL(req.url).origin;
  const origin = req.headers.get('origin');
  if (origin) return origin === site;
  const ref = req.headers.get('referer');
  if (ref) { try { return new URL(ref).origin === site; } catch { return false; } }
  return false;
};

// Fixed-window counter per caller. Returns true when the call is allowed.
// If storage fails the call is allowed, so a storage hiccup never blocks a real order.
export const limit = async (bucket, id, max, windowSec) => {
  const slot = Math.floor(Date.now() / 1000 / windowSec);
  const key = `rl/${bucket}/${id}`;
  try {
    const s = store();
    const cur = (await s.get(key, { type: 'json' })) || {};
    const n = cur.slot === slot ? cur.n + 1 : 1;
    if (n > max) return false;
    await s.setJSON(key, { slot, n });
    return true;
  } catch (err) {
    console.error('rate_limit_store_failed', err?.message);
    return true;
  }
};

// Request body as text, refused when larger than `max` bytes.
export const readBody = async (req, max) => {
  const len = Number(req.headers.get('content-length') || 0);
  if (len > max) return null;
  const t = await req.text();
  return t.length > max ? null : t;
};

const same = (a, b) => {
  const x = Buffer.from(hash(String(a)));
  const y = Buffer.from(hash(String(b)));
  return timingSafeEqual(x, y);
};

const MAX_TRIES = 5;          // wrong passcodes allowed ...
const LOCK_MIN = 30;          // ... before this many minutes of lockout

/* Admin passcode check. Returns null when allowed, otherwise a Response.
   After 5 wrong passcodes from one place, every try from there is refused
   for 30 minutes, even with the right passcode, so guessing is hopeless. */
export const checkAdmin = async (req, context) => {
  const expected = process.env.ADMIN_KEY;
  const deny = (message, status, extra = {}) => Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store', ...extra } });
  if (!expected) return deny('ADMIN_KEY is not set on the site', 503);
  const id = who(req, context);
  const key = `admin-fail/${id}`;
  let fails = { n: 0, until: 0 };
  let s;
  try { s = store(); fails = (await s.get(key, { type: 'json' })) || fails; } catch { /* storage down: still check the passcode */ }
  const now = Date.now();
  if (fails.until > now) {
    const mins = Math.ceil((fails.until - now) / 60000);
    return deny(`Too many wrong passcodes. Try again in ${mins} min.`, 429, { 'Retry-After': String(mins * 60) });
  }
  const given = req.headers.get('x-admin-key') || '';
  if (given && same(given, expected)) {
    if (fails.n && s) await s.delete(key).catch(() => {});
    return null;
  }
  const n = (fails.until && fails.until <= now ? 0 : fails.n) + 1;
  const next = n >= MAX_TRIES ? { n: 0, until: now + LOCK_MIN * 60000 } : { n, until: 0 };
  if (s) await s.setJSON(key, next).catch(() => {});
  console.warn('admin_wrong_passcode', id.slice(0, 8), n);
  await new Promise((r) => setTimeout(r, 600));   // slow down guessing
  return deny('Unauthorized', 401);
};
