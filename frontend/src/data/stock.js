/* ------------------------------------------------------------------
   Stock and delivery.
   START_STOCK is what the shop starts with (pieces in hand). After
   that the live counts are kept on the server: an order lowers them,
   and the admin page can change them.
   A size with pieces in hand ships in READY days; any other size
   (or one that has sold out) is made to order and ships in MADE days.
   Nothing is ever shown as out of stock.
   ------------------------------------------------------------------ */
export const START_STOCK = {
  thalapathy: { S: 1, M: 1, L: 1, XL: 1 },
  doom: { S: 1, M: 1, L: 1, XL: 1 },
  'virat-18': { M: 1, L: 1 },
};

export const READY = '1–3 days';
export const MADE = '1–3 days';   // owner, 2026-12-13: one promise for every size

export const inHand = (stock, sku, size) => (stock?.[sku]?.[size] || 0) > 0;
export const deliveryFor = (stock, sku, size) => (inHand(stock, sku, size) ? READY : MADE);
