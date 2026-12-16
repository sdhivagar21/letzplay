import React, { useEffect, useMemo, useState } from 'react';
import { HeroCard } from './ShopHero.jsx';
import { DESIGNS, CATEGORIES } from '../data/railProducts.js';
import { track } from '../track.js';

/* Shop all: every design, always in the site order (Virat Kohli,
   Thalapathy Vijay, the rest, Doom last), with a search box and category
   filters. Uses the same product card as the top of the page, so sizes,
   cart and Buy now behave the same everywhere. */
const norm = (t) => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

export default function ShopAll() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');

  const shown = useMemo(() => {
    const words = norm(q).split(' ').filter(Boolean);
    return DESIGNS.filter((d) => {
      if (cat !== 'All' && d.category !== cat) return false;
      if (!words.length) return true;
      const hay = norm(`${d.name} ${d.category} ${d.color} ${d.words || ''}`);
      return words.every((w) => hay.includes(w));
    });
  }, [q, cat]);

  const reset = () => { setQ(''); setCat('All'); };

  // count a search once the visitor stops typing
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return undefined;
    const t = setTimeout(() => track('search', { q: term }), 1200);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <section className="sall" id="shop-all" aria-labelledby="sall-title">
      <div className="sall__head">
        <h2 className="sall__title" id="sall-title">Shop <span>all</span></h2>
        <p className="sall__lede">Every design in the drop. Opening offer from ₹499 with free shipping.</p>
      </div>

      <div className="sall__tools">
        <label className="sall__search">
          <span className="sr-only">Search designs</span>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6" fill="none" stroke="currentColor" strokeWidth="1.700" /><path d="m15 15 5 5" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" /></svg>
          <input id="shop-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Virat, Vijay, anime…"
                 autoComplete="off" enterKeyHint="search" aria-controls="sall-grid" />
          {q && <button type="button" className="sall__clear" onClick={() => setQ('')} aria-label="Clear search">×</button>}
        </label>
        <div className="sall__cats" role="group" aria-label="Filter by category">
          {['All', ...CATEGORIES].map((c) => (
            <button key={c} type="button" className={c === cat ? 'is-on' : ''} aria-pressed={c === cat} onClick={() => { if (c !== 'All') track('filter'); setCat(c); }}>{c}</button>
          ))}
        </div>
      </div>

      <p className="sall__count" role="status">{shown.length} {shown.length === 1 ? 'design' : 'designs'}</p>
      {shown.length ? (
        <div className="sall__grid" id="sall-grid">
          {shown.map((d, i) => <HeroCard key={d.sku} design={d} index={i} anchor={false} eager={false} />)}
        </div>
      ) : (
        <div className="sall__empty">
          <p>No design matches “{q}”.</p>
          <button type="button" className="rail-pill" onClick={reset}>Show all designs</button>
        </div>
      )}
    </section>
  );
}
