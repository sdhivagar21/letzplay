import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { track } from '../track.js';

/* Extra photos for a tee (design.gallery): a row of thumbnails under the
   card picture; a tap opens them full screen. Swipe, arrow keys or the
   buttons move between photos; Esc, the Close button or a tap outside
   closes. Images: /images/gallery/<name>.webp (+ -480.webp thumbnail). */
export function GalleryStrip({ design }) {
  const [open, setOpen] = useState(-1);
  const photos = design.gallery || [];
  if (!photos.length) return null;
  return (
    <>
      <div className="pgal" role="group" aria-label={`More photos of the ${design.name} tee`}>
        {photos.map((p, i) => (
          <button key={p.src} type="button" className="pgal__thumb" aria-label={`Open photo ${i + 1}: ${p.alt}`}
                  onClick={() => { track('view', { s: design.sku }); setOpen(i); }}>
            <img src={`${p.src}-480.webp`} alt="" width="96" height="120" loading="lazy" decoding="async" />
          </button>
        ))}
      </div>
      {open >= 0 && createPortal(<Viewer photos={photos} start={open} name={design.name} onClose={() => setOpen(-1)} />, document.body)}
    </>
  );
}

function Viewer({ photos, start, name, onClose }) {
  const [i, setI] = useState(start);
  const touch = useRef(null);
  const closeRef = useRef(null);
  const go = (d) => setI((n) => (n + d + photos.length) % photos.length);

  useEffect(() => {
    const prev = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    const html = document.documentElement;
    const was = html.style.overflow;
    html.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); html.style.overflow = was; prev?.focus?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const p = photos[i];
  return (
    <div className="pview" role="dialog" aria-modal="true" aria-label={`${name} photos`}
         onTouchStart={(e) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; }}
         onTouchEnd={(e) => {
           const s = touch.current; touch.current = null; if (!s) return;
           const t = e.changedTouches[0]; const dx = t.clientX - s.x;
           if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(t.clientY - s.y) * 1.4) go(dx < 0 ? 1 : -1);
         }}>
      <div className="pview__veil" onClick={onClose} />
      <button type="button" className="pview__close" onClick={onClose} ref={closeRef}>Close</button>
      <img key={p.src} className="pview__img" src={`${p.src}.webp`} alt={p.alt} decoding="async" />
      {photos.length > 1 && (
        <>
          <button type="button" className="pview__nav pview__nav--prev" aria-label="Previous photo" onClick={() => go(-1)}>‹</button>
          <button type="button" className="pview__nav pview__nav--next" aria-label="Next photo" onClick={() => go(1)}>›</button>
          <p className="pview__count" aria-live="polite">{i + 1} / {photos.length}</p>
        </>
      )}
    </div>
  );
}
