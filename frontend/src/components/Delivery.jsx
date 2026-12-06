import React from 'react';
import { useStock } from '../context/useStock.js';
import { deliveryFor, inHand, READY, MADE } from '../data/stock.js';

/* One line under a size picker: when the chosen size will arrive.
   Before a size is chosen it says which sizes ship fast. */
export function DeliveryNote({ design, size, className = '' }) {
  const stock = useStock();
  const ready = design.sizes.filter((s) => inHand(stock, design.sku, s));
  let text;
  let fast = false;
  if (size) {
    fast = inHand(stock, design.sku, size);
    text = fast ? `In stock · Delivery in ${READY}` : `Delivery in ${MADE}`;
  } else if (ready.length) {
    text = `${ready.join(', ')} in stock · ${READY}. Other sizes ${MADE}`;
    fast = true;
  } else {
    text = `Delivery in ${MADE}`;
  }
  return <p className={`dnote ${fast ? 'dnote--fast' : ''} ${className}`} aria-live="polite"><i aria-hidden="true" />{text}</p>;
}

// Small dot on a size button that is in hand.
export const useInHand = () => {
  const stock = useStock();
  return (sku, size) => inHand(stock, sku, size);
};

export { deliveryFor };
