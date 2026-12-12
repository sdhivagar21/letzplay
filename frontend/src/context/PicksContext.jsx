import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DESIGNS } from '../data/railProducts.js';
import { track } from '../track.js';

// The visitor's picks: one size per design, e.g. { doom: 'L', 'virat-18': 'M' }.
// Kept for the browser tab so a refresh does not lose them.
const KEY = 'lp-picks';
const SOLD_OUT = new Set(DESIGNS.filter((d) => d.soldOut).map((d) => d.sku));
const PicksCtx = createContext(null);
export const usePicks = () => useContext(PicksCtx);

const read = () => {
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) || '{}');
    const out = {};
    for (const d of DESIGNS) if (!d.soldOut && d.sizes.includes(raw[d.sku])) out[d.sku] = raw[d.sku];
    return out;
  } catch { return {}; }
};

export function PicksProvider({ children }) {
  const [picks, setPicks] = useState(read);

  useEffect(() => {
    try { sessionStorage.setItem(KEY, JSON.stringify(picks)); } catch { /* private mode: picks last until refresh */ }
  }, [picks]);

  const pick = useCallback((sku, size) => { if (SOLD_OUT.has(sku)) return; track('add', { s: sku }); setPicks((p) => ({ ...p, [sku]: size })); }, []);
  const unpick = useCallback((sku) => setPicks((p) => { const n = { ...p }; delete n[sku]; return n; }), []);
  const clear = useCallback(() => setPicks({}), []);

  const value = useMemo(() => {
    const list = DESIGNS.filter((d) => picks[d.sku] && !d.soldOut).map((d) => ({ design: d, size: picks[d.sku] }));
    return { picks, list, count: list.length, pick, unpick, clear };
  }, [picks, pick, unpick, clear]);

  return <PicksCtx.Provider value={value}>{children}</PicksCtx.Provider>;
}

// Smooth scroll to a section by id (instant when motion is reduced).
// The checkout is a panel, not a place on the page: "preorder" opens it,
// and going anywhere else on the page closes it first.
export const openCheckout = () => window.dispatchEvent(new Event('aw-checkout-open'));
export const closeCheckout = () => window.dispatchEvent(new Event('aw-checkout-close'));

export const goTo = (id) => {
  if (id === 'preorder') { openCheckout(); return; }
  closeCheckout();
  const el = document.getElementById(id);
  if (!el) return;
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
};
