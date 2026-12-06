import React, { useEffect, useRef, useState } from 'react';
import { usePicks, goTo, closeCheckout } from '../context/PicksContext.jsx';
import { imgSrc, imgFallback, teeSrcSet } from '../img.js';
import { HERO_DESIGNS, PRICE, MRP, rupees } from '../data/railProducts.js';
import { hasContact } from '../data/site.js';
import { DeliveryNote, useInHand } from './Delivery.jsx';
import { track, trackOnce } from '../track.js';

// Discount shown on each card, from that tee's own price (599 -> 20%, 666 -> 11%).
const offFor = (d) => Math.round((1 - d.price / d.mrp) * 100);
const CARD_SIZES = '(max-width: 720px) 92vw, (max-width: 1100px) 31vw, 400px';
const FLAG_SIZES = '(max-width: 720px) 92vw, (max-width: 1100px) 46vw, 600px';

// Links scroll inside the page (the header stays on screen while they do).
const jump = (id) => (e) => { e.preventDefault(); goTo(id); };

/* ------------------------------------------------------------------
   Header logo that draws itself when the page opens, in place:
   the dot grows into a ball, the ball becomes the hanger hook, the
   hanger and the A appear, the red slash cuts in, U-R-A and WEARS
   follow. It uses the same layers as the old full-screen intro
   (/images/logo-anim/, all cut from one 1276 x 522 box).
   Reduced motion: the finished logo shows straight away.
   ------------------------------------------------------------------ */
const LOGO_LAYERS = ['arms', 'a', 'red', 'u', 'r', 'a2', 'wears', 'hook'];
const LOGO_RUN = 3600;   // ms until the animation has finished

function HeaderLogo() {
  const [phase, setPhase] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'done' : 'load'
  ));
  const boxRef = useRef(null);

  useEffect(() => {
    if (phase !== 'load') return undefined;
    let live = true;
    let timer = 0;
    // Start only once every layer is decoded, so no part pops in late.
    const giveUp = setTimeout(() => { if (live) setPhase('done'); }, 2500);
    const imgs = [...(boxRef.current?.querySelectorAll('img.intro__layer') || [])];
    Promise.all(imgs.map((img) => (img.decode ? img.decode() : Promise.resolve())))
      .then(() => {
        if (!live) return;
        clearTimeout(giveUp);
        setPhase('go');
        timer = setTimeout(() => { if (live) setPhase('done'); }, LOGO_RUN);
      })
      .catch(() => { if (live) setPhase('done'); });
    return () => { live = false; clearTimeout(giveUp); clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <span className={`hlogo is-${phase}`} ref={boxRef}>
      <img className="hlogo__final" src="/images/aura-wears-logo.webp" alt="" width="900" height="368"
           onError={(e) => { if (!e.currentTarget.dataset.f) { e.currentTarget.dataset.f = 1; e.currentTarget.src = '/images/aura-wears-logo.png'; } }} />
      {phase !== 'done' && (
        <span className="hlogo__box" aria-hidden="true">
          <span className="intro__ball" />
          {LOGO_LAYERS.map((k) => (
            <img key={k} className={`intro__layer intro__layer--${k}`} src={`/images/logo-anim/${k}.webp`}
                 alt="" width="1276" height="522" draggable="false" />
          ))}
        </span>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------
   Announcement bar + header. The header sticks to the top of the
   page so the cart count is always in reach. The cart is the same
   list as "your picks"; it opens the order form.
   ------------------------------------------------------------------ */
// "Doom" brings the flagship card into view: the hero row swipes back to
// it and the page scrolls so it sits just under the sticky header.
const toDoom = (e) => {
  e.preventDefault();
  closeCheckout();
  const card = document.getElementById('card-doom');
  if (!card) return;
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const behavior = calm ? 'auto' : 'smooth';
  card.parentElement?.scrollTo({ left: 0, behavior });
  const head = document.querySelector('.shead')?.offsetHeight || 0;
  window.scrollTo({ top: card.getBoundingClientRect().top + window.scrollY - head - 8, behavior });
};

// Search jumps to Shop all and puts the cursor in its search box.
const openSearch = (e) => {
  e.preventDefault();
  goTo('shop-all');
  setTimeout(() => document.getElementById('shop-search')?.focus({ preventScroll: true }), 450);
};

export function ShopTop() {
  const { count } = usePicks();
  const contact = hasContact ? 'contact' : 'preorder';

  return (
    <>
      <p className="announce">
        <span>Opening offer</span><i aria-hidden="true" /><span>{rupees(PRICE)}</span><i aria-hidden="true" /><span>Free shipping</span>
      </p>
      <header className="shead">
        <a className="shead__logo" href="#shop" onClick={jump('shop')} aria-label="Aura Wears, back to the top">
          <HeaderLogo />
        </a>
        <nav className="shead__nav" aria-label="Main">
          <a href="#card-doom" onClick={toDoom}>Doom</a>
          <a href="#shop-all" onClick={jump('shop-all')}>Shop all</a>
          <a href={`#${contact}`} onClick={jump(contact)}>Contact</a>
        </nav>
        <a className="shead__search" href="#shop-all" onClick={openSearch} aria-label="Search all designs">
          <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6" fill="none" stroke="currentColor" strokeWidth="1.700" /><path d="m15 15 5 5" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" /></svg>
        </a>
        <a className="shead__cart" href="#preorder" onClick={jump('preorder')}
           aria-label={count ? `Cart, ${count} ${count === 1 ? 'item' : 'items'}. Go to checkout` : 'Cart is empty'}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M5 8h14l-1.200 12.200a1 1 0 0 1-1 .800H7.200a1 1 0 0 1-1-.800L5 8Z" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinejoin="round" />
            <path d="M9 8V6.500a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" />
          </svg>
          <span key={count} className={`shead__count ${count ? 'is-on' : ''}`} aria-hidden="true">{count}</span>
        </a>
      </header>
    </>
  );
}

/* ------------------------------------------------------------------
   One product card: picture (back print first, front on tap),
   name, prices, sizes, Buy now and Add to cart.
   ------------------------------------------------------------------ */
export function HeroCard({ design, index, anchor = true, eager = true }) {
  const { picks, pick } = usePicks();
  const inCart = picks[design.sku] || '';
  const [size, setSize] = useState(inCart);
  const [needSize, setNeedSize] = useState(false);
  const [added, setAdded] = useState(false);
  const [front, setFront] = useState(false);   // starts on the back print
  const timer = useRef(0);
  const errId = `size-err-${design.sku}`;
  const has = useInHand();

  // Stay in step when the size is changed from somewhere else on the page.
  useEffect(() => { if (inCart) setSize(inCart); }, [inCart]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const choose = (s) => { track('size', { s: design.sku }); setSize(s); setNeedSize(false); setAdded(false); };
  const put = () => {
    if (!size) { setNeedSize(true); return false; }
    pick(design.sku, size);
    return true;
  };
  const addToCart = () => {
    if (!put()) return;
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1800);
  };
  const buyNow = () => { track('buy', { s: design.sku }); if (put()) goTo('preorder'); };

  const label = added ? 'Added' : inCart && inCart === size ? 'In cart' : 'Add to cart';

  return (
    <article className={`pcard ${inCart ? 'is-in' : ''} ${design.flagship ? 'pcard--flagship' : ''}`} style={{ '--i': index }} id={anchor ? `card-${design.sku}` : undefined}>
      <div className="pcard__media">
        {design.flagship
          ? <span className="pcard__badge pcard__badge--flag">Flagship</span>
          : <span className="pcard__badge">Free shipping</span>}
        {/* tap the tee to flip it over: back print first, then the front */}
        <button type="button" className={`pcard__flip ${front ? '' : 'is-back'}`} onClick={() => { trackOnce('view', { s: design.sku }); setFront((v) => !v); }}
                aria-label={`${design.name} oversized tee, showing the ${front ? 'front' : 'back'}. Tap to see the ${front ? 'back' : 'front'}`}>
          {[0, 1].map((i) => (
            <img key={i} className={`pcard__img pcard__img--${i ? 'back' : 'front'}`}
                 src={imgSrc(design.images[i])} srcSet={teeSrcSet(design.images[i])} sizes={design.flagship ? FLAG_SIZES : CARD_SIZES}
                 onError={imgFallback(design.images[i])} alt=""
                 loading={eager ? 'eager' : 'lazy'} fetchpriority={eager && i === 1 && index === 0 ? 'high' : undefined}
                 decoding="async" width="760" height="950" draggable="false" />
          ))}
        </button>
        <div className="pcard__views" role="group" aria-label={`${design.name}: show`}>
          <button type="button" className={front ? 'is-on' : ''} aria-pressed={front} onClick={() => { trackOnce('view', { s: design.sku }); setFront(true); }}>Front</button>
          <button type="button" className={front ? '' : 'is-on'} aria-pressed={!front} onClick={() => setFront(false)}>Back</button>
        </div>
      </div>

      <div className="pcard__body">
        {design.flagship && <p className="pcard__kicker">The flagship drop</p>}
        <h3 className="pcard__name">{design.name}</h3>
        <p className="pcard__price">
          <b>{rupees(design.price)}</b>
          <s><span className="sr-only">Original price </span>{rupees(design.mrp)}</s>
          <span className="pcard__off">{offFor(design)}% off</span>
        </p>

        <fieldset className={`pcard__sizes ${needSize ? 'is-missing' : ''}`} aria-describedby={needSize ? errId : undefined}>
          <legend>Size{size ? `: ${size}` : ''}</legend>
          <div className="pcard__size-row">
            {design.sizes.map((s) => (
              <button key={s} type="button" className={`pcard__size ${s === size ? 'is-active' : ''} ${has(design.sku, s) ? 'has-stock' : ''}`} aria-pressed={s === size} onClick={() => choose(s)}>{s}</button>
            ))}
          </div>
          {needSize && <p className="pcard__error" id={errId} role="alert">Select a size first.</p>}
          <DeliveryNote design={design} size={size} />
        </fieldset>

        <div className="pcard__actions">
          <button type="button" className="pcard__buy" onClick={buyNow}>Buy now</button>
          <button type="button" className={`pcard__add ${added ? 'is-added' : ''}`} onClick={addToCart} aria-live="polite">
            {added && <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7.500" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            {label}
          </button>
        </div>
      </div>
    </article>
  );
}

// The top of the home page: headline and the three designs on sale.
// On phones the three cards sit in a swipeable row (the next one peeks in)
// with dots underneath; on wider screens they stand side by side.
export default function ShopHero() {
  const gridRef = useRef(null);
  const frame = useRef(0);
  const [at, setAt] = useState(0);

  const onScroll = () => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const g = gridRef.current;
      const first = g?.children[0];
      if (!g || !first) return;
      const step = (g.children[1]?.offsetLeft ?? first.offsetLeft + first.offsetWidth) - first.offsetLeft;
      setAt(Math.max(0, Math.min(HERO_DESIGNS.length - 1, Math.round(g.scrollLeft / (step || 1)))));
    });
  };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const show = (i) => {
    const g = gridRef.current;
    const card = g?.children[i];
    if (!g || !card) return;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    g.scrollTo({ left: card.offsetLeft - g.children[0].offsetLeft, behavior: calm ? 'auto' : 'smooth' });
  };

  return (
    <section className="shero" id="shop" aria-labelledby="shero-title">
      <div className="shero__head">
        <h1 className="shero__title" id="shero-title">Not made to <span>blend in.</span></h1>
        <p className="shero__lede">Led by <b>Doom</b>, our flagship tee. Original designs, oversized comfort.</p>
      </div>
      <div className="shero__grid" ref={gridRef} onScroll={onScroll}>
        {HERO_DESIGNS.map((d, i) => <HeroCard key={d.sku} design={d} index={i} />)}
      </div>
      <div className="shero__dots" role="group" aria-label="Choose a tee">
        {HERO_DESIGNS.map((d, i) => (
          <button key={d.sku} type="button" className={i === at ? 'is-on' : ''} aria-current={i === at || undefined}
                  aria-label={`Show ${d.name}`} onClick={() => show(i)}><span>{d.name}</span></button>
        ))}
      </div>
    </section>
  );
}
