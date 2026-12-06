/* Anonymous site counts for the owner's 3-day report: which parts of the
   page people reach and which buying steps they take. No names, numbers
   or cookies; nothing is sent on the local dev server.
   Events are queued and sent together every few seconds and when the
   page is hidden. */
const URL_ = '/.netlify/functions/track';
const queue = [];
let timer = 0;
const once = new Set();

const flush = () => {
  clearTimeout(timer); timer = 0;
  if (!queue.length || import.meta.env.DEV) { queue.length = 0; return; }
  const body = JSON.stringify({ ev: queue.splice(0, 40), ...meta() });
  try {
    if (!navigator.sendBeacon?.(URL_, new Blob([body], { type: 'text/plain' }))) {
      fetch(URL_, { method: 'POST', body, keepalive: true }).catch(() => {});
    }
  } catch { /* never let counting break the shop */ }
};

let metaSent = false;
const meta = () => {
  if (metaSent) return {};
  metaSent = true;
  return { src: source(), dev: window.matchMedia?.('(pointer: coarse)').matches ? 'phone' : 'computer' };
};

// Where the visit came from: utm_source, else the referring site.
const source = () => {
  const p = new URLSearchParams(location.search);
  const ref = `${p.get('utm_source') || ''} ${document.referrer || ''}`.toLowerCase();
  if (!ref.trim() || ref.includes(location.hostname)) return 'direct';
  for (const k of ['instagram', 'google', 'whatsapp', 'facebook', 'youtube']) if (ref.includes(k)) return k;
  if (ref.includes('wa.me')) return 'whatsapp';
  if (ref.includes('fb.') || ref.includes('l.facebook')) return 'facebook';
  return 'other';
};

export const track = (e, extra = {}) => {
  queue.push({ e, ...extra });
  if (queue.length >= 20) flush();
  else if (!timer) timer = setTimeout(flush, 4000);
};

// Counted once per browser tab session (e.g. a section being reached).
export const trackOnce = (e, extra = {}) => {
  const k = `${e}|${extra.s || ''}`;
  if (once.has(k)) return;
  once.add(k);
  try {
    const seen = JSON.parse(sessionStorage.getItem('aw-seen') || '[]');
    if (seen.includes(k)) return;
    seen.push(k);
    sessionStorage.setItem('aw-seen', JSON.stringify(seen.slice(-80)));
  } catch { /* private mode: count per page load */ }
  track(e, extra);
};

// Watches the page sections and counts each one the first time it is reached.
export const watchSections = (ids) => {
  if (typeof IntersectionObserver === 'undefined') return () => {};
  const io = new IntersectionObserver((list) => {
    for (const x of list) if (x.isIntersecting) { trackOnce(`sec:${x.target.id}`); io.unobserve(x.target); }
  }, { threshold: 0.25 });
  const look = () => ids.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
  look();
  const t = setTimeout(look, 2500);   // sections that mount a little later
  return () => { clearTimeout(t); io.disconnect(); };
};

if (typeof window !== 'undefined') {
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
}
