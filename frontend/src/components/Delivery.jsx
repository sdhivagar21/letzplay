import React from 'react';
import { useStock } from '../context/useStock.js';
import { deliveryFor, inHand, READY, MADE } from '../data/stock.js';

/* One quiet line under a size picker: just information, never pushy.
   Before a size is chosen: free delivery. After: when that size arrives. */
export function DeliveryNote({ design, size, className = '' }) {
  const stock = useStock();
  const text = size ? `Delivery in ${inHand(stock, design.sku, size) ? READY : MADE}` : 'Free delivery across India';
  return <p className={`dnote ${className}`} aria-live="polite">{text}</p>;
}

// Whether a size is in hand (kept for callers; sizes no longer show a mark).
export const useInHand = () => {
  const stock = useStock();
  return (sku, size) => inHand(stock, sku, size);
};

export { deliveryFor };
