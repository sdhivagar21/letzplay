import { shop, readStock, json } from '../lib/shop.mjs';

// Live stock for the page: { stock: { sku: { size: count } } }
export default async () => {
  try {
    return json({ stock: await readStock(shop()) });
  } catch (err) {
    console.error('stock_failed', err?.message);
    return json({ message: 'Could not read stock' }, 500);
  }
};
