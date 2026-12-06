import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import InterestForm, { readPending } from './InterestForm.jsx';
import { closeCheckout } from '../context/PicksContext.jsx';
import { track } from '../track.js';

/* The checkout slides in as a panel when a visitor taps Buy now, the
   cart icon or Checkout, so it never sits empty on the page. Esc, the
   Close button or tapping outside closes it; the cart is kept. */
export default function Checkout() {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const panelRef = useRef(null);
  const backTo = useRef(null);

  useEffect(() => {
    const onOpen = () => { track('checkout'); backTo.current = document.activeElement; setOpen(true); };
    const onClose = () => setShown(false);
    window.addEventListener('aw-checkout-open', onOpen);
    window.addEventListener('aw-checkout-close', onClose);
    // back from the UPI app (or a reload) with an order waiting to be confirmed: reopen it
    if (readPending()?.order) onOpen();
    return () => { window.removeEventListener('aw-checkout-open', onOpen); window.removeEventListener('aw-checkout-close', onClose); };
  }, []);

  // After the slide-out finishes, unmount and give focus back.
  useEffect(() => {
    if (shown || !open) return undefined;
    const t = setTimeout(() => { setOpen(false); backTo.current?.focus?.({ preventScroll: true }); }, 380);
    return () => clearTimeout(t);
  }, [shown, open]);

  useEffect(() => {
    if (!open) return undefined;
    const body = document.body;
    const was = body.style.overflow;
    body.style.overflow = 'hidden';
    const raf = requestAnimationFrame(() => { setShown(true); panelRef.current?.focus({ preventScroll: true }); });
    const onKey = (e) => { if (e.key === 'Escape') closeCheckout(); };
    document.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(raf); body.style.overflow = was; document.removeEventListener('keydown', onKey); };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className={`ckout ${shown ? 'is-shown' : ''}`}>
      <div className="ckout__veil" onClick={closeCheckout} aria-hidden="true" />
      <div className="ckout__panel" role="dialog" aria-modal="true" aria-label="Checkout" tabIndex={-1} ref={panelRef}>
        <div className="ckout__top">
          <span>Checkout</span>
          <button type="button" className="ckout__close" onClick={closeCheckout}>Close</button>
        </div>
        <InterestForm />
      </div>
    </div>,
    document.body,
  );
}
