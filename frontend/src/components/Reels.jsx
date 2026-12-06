import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePicks, goTo } from '../context/PicksContext.jsx';
import { RAIL_DESIGNS, rupees } from '../data/railProducts.js';
import { DeliveryNote, useInHand } from './Delivery.jsx';
import { track, trackOnce } from '../track.js';

/* ------------------------------------------------------------------
   The drop film: the five launch videos play one after another as
   one continuous film, the full size of the screen.
   On wide screens the video stands sharp in the middle at full
   height and a blurred copy of it fills the sides; on phones it
   fills the screen. Videos cross-fade into each other.

   Files in public/videos/reels/:
     <slug>-1080.mp4     1080 x 1920 with sound (the film)
     <slug>-preview.mp4  360p silent (only for the blurred sides)
     <slug>-poster.webp  still shown before the film loads
   The price cards at the end of the original videos were cut out,
   so the only price a visitor sees is the site's own.
   ------------------------------------------------------------------ */
const chapter = (key, slug, line) => ({
  key, design: RAIL_DESIGNS[key], line,
  src: `/videos/reels/${slug}-1080.mp4`,
  blur: `/videos/reels/${slug}-preview.mp4`,
  poster: `/videos/reels/${slug}-poster.webp`,
});

export const CHAPTERS = [
  chapter('doom', 'doom', 'Wear the Doom'),
  chapter('thalapathy', 'thalapathy', 'Portrait back print'),
  chapter('virat', 'virat', 'The King Tee'),
  chapter('nothing', 'nothing-happened', 'Ink swordsman print'),
  chapter('gta', 'gta', 'Sunset back print'),
];

const FADE = 0.7;           // seconds of cross-fade between two videos
const pad2 = (n) => String(n).padStart(2, '0');
const calm = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const saveData = () => typeof navigator !== 'undefined' && navigator.connection?.saveData === true;

const Icon = {
  play: <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 5.500v13l10.500-6.500L8 5.500Z" fill="currentColor" /></svg>,
  pause: <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7.500 5.500h3v13h-3zM13.500 5.500h3v13h-3z" fill="currentColor" /></svg>,
  on: <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9.500h3.500L12 5.500v13L7.500 14.500H4v-5Z" fill="currentColor" /><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" /></svg>,
  off: <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9.500h3.500L12 5.500v13L7.500 14.500H4v-5Z" fill="currentColor" /><path d="m16 9.500 5 5m0-5-5 5" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" /></svg>,
};

export default function Reels() {
  const { picks, pick } = usePicks();
  const has = useInHand();
  const [cur, setCur] = useState(0);             // chapter on screen
  const [layer, setLayer] = useState(0);         // which of the two video elements shows it
  const [near, setNear] = useState(false);       // close to the screen: start loading
  const [inView, setInView] = useState(false);   // on screen: plays
  const [playing, setPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [muted, setMuted] = useState(true);      // browsers only autoplay without sound
  const [shop, setShop] = useState(false);
  const [size, setSize] = useState('');
  const [needSize, setNeedSize] = useState(false);
  const [added, setAdded] = useState(false);
  const vids = useRef([null, null]);
  const blurRef = useRef(null);
  const barRefs = useRef([]);
  const sectionRef = useRef(null);
  const st = useRef({ cur: 0, layer: 0, switching: false, preloaded: -1 });
  const addTimer = useRef(0);
  const auto = useRef(true);

  useEffect(() => { auto.current = !calm() && !saveData(); if (!auto.current) setUserPaused(true); }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setNear(true); setInView(true); return undefined; }
    const a = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); a.disconnect(); } }, { rootMargin: '600px 0px' });
    const b = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.3 });
    a.observe(el); b.observe(el);
    return () => { a.disconnect(); b.disconnect(); };
  }, []);

  const active = () => vids.current[st.current.layer];

  // Bring chapter n in on the hidden layer and cross-fade to it.
  const show = useCallback((n) => {
    const s = st.current;
    if (n === s.cur && !s.switching) { const v = active(); if (v) { v.currentTime = 0; v.play().catch(() => {}); } return; }
    const nextLayer = 1 - s.layer;
    const v = vids.current[nextLayer];
    if (!v) return;
    s.switching = true;
    if (s.preloaded !== n || !v.getAttribute('src')) { v.src = CHAPTERS[n].src; v.load(); }
    v.currentTime = 0;
    v.muted = vids.current[s.layer]?.muted ?? true;
    const p = v.play();
    if (p?.catch) p.catch(() => {});
    const old = vids.current[s.layer];
    s.layer = nextLayer; s.cur = n; s.preloaded = -1;
    setLayer(nextLayer); setCur(n);
    setTimeout(() => { if (old && old !== active()) old.pause(); s.switching = false; }, FADE * 1000 + 120);
  }, []);

  const next = useCallback(() => show((st.current.cur + 1) % CHAPTERS.length), [show]);

  // Progress bars, preloading the next chapter, and starting the cross-fade.
  useEffect(() => {
    if (!near) return undefined;
    let raf = 0;
    const tick = () => {
      const s = st.current;
      const v = active();
      if (v && v.duration) {
        const t = v.currentTime / v.duration;
        barRefs.current.forEach((b, n) => { if (b) b.style.transform = `scaleX(${n < s.cur ? 1 : n === s.cur ? Math.min(1, t) : 0})`; });
        const n = (s.cur + 1) % CHAPTERS.length;
        if (t > 0.45 && s.preloaded !== n && !s.switching) {
          const o = vids.current[1 - s.layer];
          if (o) { o.src = CHAPTERS[n].src; o.preload = 'auto'; o.load(); s.preloaded = n; }
        }
        if (!s.switching && !v.paused && v.duration - v.currentTime < FADE) next();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [near, next]);

  // Play only while on screen (and not paused by the visitor).
  useEffect(() => {
    const v = active();
    const b = blurRef.current;
    if (!v || !near) return;
    if (inView && !userPaused) { v.play().catch(() => setPlaying(false)); b?.play().catch(() => {}); }
    else { v.pause(); b?.pause(); }
  }, [inView, near, userPaused, layer]);

  // The blurred sides follow the chapter.
  useEffect(() => {
    const b = blurRef.current;
    if (!b || !near) return;
    b.src = CHAPTERS[cur].blur;
    if (inView && !userPaused) b.play().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, near]);

  // New chapter: the size picker shows what is in the cart for that tee.
  useEffect(() => { setSize(picks[CHAPTERS[cur].design.sku] || ''); setNeedSize(false); setAdded(false); }, [cur]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(addTimer.current), []);

  const togglePlay = () => {
    const v = active();
    if (!v) return;
    if (v.paused) { setUserPaused(false); v.play().catch(() => {}); blurRef.current?.play().catch(() => {}); }
    else { setUserPaused(true); v.pause(); blurRef.current?.pause(); }
  };
  const toggleSound = () => {
    if (muted) track('sound');
    const m = !muted;
    vids.current.forEach((v) => { if (v) v.muted = m; });
    setMuted(m);
    if (!m) { setUserPaused(false); active()?.play().catch(() => {}); }
  };

  const c = CHAPTERS[cur];
  const sku = c.design.sku;
  const inCart = picks[sku];
  const put = () => { if (!size) { setNeedSize(true); return false; } pick(sku, size); return true; };
  const addToCart = () => { if (!put()) return; setAdded(true); clearTimeout(addTimer.current); addTimer.current = setTimeout(() => setAdded(false), 1800); };
  const buyNow = () => { track('buy', { s: sku }); if (put()) goTo('preorder'); };

  return (
    <section className={`film ${shop ? 'is-shop' : ''}`} id="reels" ref={sectionRef} aria-label="The drop film">
      <video ref={blurRef} className="film__blur" muted playsInline loop preload="none" aria-hidden="true" tabIndex={-1} poster={c.poster} />
      <div className="film__frame">
        {[0, 1].map((n) => (
          <video key={n} ref={(el) => { vids.current[n] = el; }} className={`film__v ${n === layer ? 'is-on' : ''}`}
                 src={n === 0 && near ? CHAPTERS[0].src : undefined} poster={n === 0 ? CHAPTERS[0].poster : undefined}
                 muted playsInline preload={n === 0 ? 'auto' : 'none'} aria-hidden="true" tabIndex={-1}
                 onPlay={() => { if (n === st.current.layer) setPlaying(true); }}
                 onPause={() => { if (n === st.current.layer) setPlaying(false); }}
                 onEnded={() => { if (n === st.current.layer && !st.current.switching) next(); }} />
        ))}
      </div>
      <div className="film__shade" aria-hidden="true" />

      <p className="film__kicker"><span aria-hidden="true" />The drop film</p>

      <div className="film__info" key={c.key}>
        <p className="film__count">{pad2(cur + 1)} / {pad2(CHAPTERS.length)}</p>
        <h2 className="film__name">{c.design.name}</h2>
        <p className="film__line">{c.line}</p>
        <p className="film__price"><b>{rupees(c.design.price)}</b> <s><span className="sr-only">Original price </span>{rupees(c.design.mrp)}</s> <i>Free shipping</i></p>
        <button type="button" className="film__shopbtn" onClick={() => { if (!shop) trackOnce('view', { s: sku }); setShop((v) => !v); }} aria-expanded={shop}>{shop ? 'Close' : 'Shop this tee'}</button>
        {shop && (
          <div className="film__shop">
            <div className={`film__sizes ${needSize ? 'is-missing' : ''}`} role="group" aria-label={`Size for ${c.design.name}`}>
              {c.design.sizes.map((s) => (
                <button key={s} type="button" className={`${s === size ? 'is-active' : ''} ${has(c.design.sku, s) ? 'has-stock' : ''}`} aria-pressed={s === size}
                        onClick={() => { track('size', { s: sku }); setSize(s); setNeedSize(false); setAdded(false); }}>{s}</button>
              ))}
            </div>
            {needSize && <p className="film__error" role="alert">Select a size first.</p>}
            <DeliveryNote design={c.design} size={size} />
            <div className="film__actions">
              <button type="button" className="film__buy" onClick={buyNow}>Buy now</button>
              <button type="button" className={`film__add ${added ? 'is-added' : ''}`} onClick={addToCart} aria-live="polite">
                {added ? 'Added' : inCart && inCart === size ? 'In cart' : 'Add to cart'}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="film__tools">
        <button type="button" className="film__tool" onClick={toggleSound} aria-label={muted ? 'Turn sound on' : 'Mute'} aria-pressed={!muted}>
          {muted ? Icon.off : Icon.on}<span>{muted ? 'Sound on' : 'Mute'}</span>
        </button>
        <button type="button" className="film__tool film__tool--round" onClick={togglePlay} aria-label={playing ? 'Pause film' : 'Play film'}>{playing ? Icon.pause : Icon.play}</button>
      </div>

      <div className="film__chapters" role="group" aria-label="Chapters">
        {CHAPTERS.map((x, n) => (
          <button key={x.key} type="button" className={`film__ch ${n === cur ? 'is-on' : ''}`} onClick={() => { setUserPaused(false); show(n); }}
                  aria-current={n === cur || undefined}>
            <span className="film__track"><b ref={(el) => { barRefs.current[n] = el; }} /></span>
            <span className="film__chname">{x.design.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
