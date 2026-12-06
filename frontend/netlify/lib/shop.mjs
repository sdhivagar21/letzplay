import { getStore } from '@netlify/blobs';
import { DESIGNS } from '../../src/data/railProducts.js';
import { START_STOCK, READY, MADE } from '../../src/data/stock.js';

/* Shared by the stock, order and shop-admin functions.
   Storage (Netlify Blobs, store "shop"):
     stock           { sku: { size: count } }
     order/<id>      one order
     utr/<number>    marks a UPI transaction id as used */
export const shop = () => getStore({ name: 'shop', consistency: 'strong' });

export const BY_SKU = Object.fromEntries(DESIGNS.map((d) => [d.sku, d]));

export const readStock = async (s) => {
  const v = await s.get('stock', { type: 'json' });
  return v && typeof v === 'object' ? v : JSON.parse(JSON.stringify(START_STOCK));
};

// Only known designs and sizes, whole numbers 0-999.
export const cleanStock = (input) => {
  const out = {};
  for (const d of DESIGNS) {
    const row = input?.[d.sku];
    if (!row || typeof row !== 'object') continue;
    for (const size of d.sizes) {
      const n = Math.floor(Number(row[size]));
      if (Number.isFinite(n) && n > 0) (out[d.sku] ||= {})[size] = Math.min(999, n);
    }
  }
  return out;
};

export const delivery = (ready) => (ready ? READY : MADE);

export const isAdmin = (req) => !!process.env.ADMIN_KEY && req.headers.get('x-admin-key') === process.env.ADMIN_KEY;

export const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
