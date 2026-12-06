import { useEffect, useState } from 'react';
import { START_STOCK } from '../data/stock.js';

/* Live stock, shared by every part of the page. Loaded once from the
   server and again when the visitor comes back to the tab or places
   an order. Until it arrives (and on the local dev server, which has
   no functions) the starting stock is used. */
const store = { stock: START_STOCK, live: false, pending: null };
const listeners = new Set();
const publish = () => listeners.forEach((fn) => fn());

export const loadStock = () => {
  if (store.pending) return store.pending;
  store.pending = fetch('/.netlify/functions/stock', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((d) => { if (d && typeof d.stock === 'object') { store.stock = d.stock; store.live = true; publish(); } })
    .catch(() => {})
    .finally(() => { store.pending = null; });
  return store.pending;
};

export const setStockLocal = (stock) => { store.stock = stock; publish(); };

export function useStock() {
  const [, tick] = useState(0);
  useEffect(() => {
    const fn = () => tick((n) => n + 1);
    listeners.add(fn);
    if (!store.live) loadStock();
    const onShow = () => { if (document.visibilityState === 'visible') loadStock(); };
    document.addEventListener('visibilitychange', onShow);
    return () => { listeners.delete(fn); document.removeEventListener('visibilitychange', onShow); };
  }, []);
  return store.stock;
}
