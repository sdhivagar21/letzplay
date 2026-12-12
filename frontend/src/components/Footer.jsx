// frontend/src/components/Footer.jsx
import React from 'react';
import { CONTACT, hasContact, SEO_PAGES } from '../data/site.js';
import { track } from '../track.js';

// One compact band: logo and brand line, help links, copyright.
export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer site-footer--dark sfoot" id="contact">
      <div className="sfoot__row">
        <div className="sfoot__brand" id="about">
          <img src="/images/wtfs-logo.webp" alt="WTFS – What Their Fashions" width="900" height="261" loading="lazy" decoding="async" />
          <p>Original designs. Oversized comfort. Wear your identity.</p>
        </div>
        {hasContact && (
          <nav className="sfoot__links" aria-label="Help">
            {CONTACT.instagram && <a href={CONTACT.instagram} target="_blank" rel="noreferrer">Instagram</a>}
            {/* WhatsApp is for questions and help only; orders are placed on the site */}
            {CONTACT.whatsapp && (
              <a className="sfoot__wa" onClick={() => track('whatsapp')} href={`https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent('Hi WTFS, I have a question')}`} target="_blank" rel="noreferrer">
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.500a8.500 8.500 0 0 0-7.300 12.850L3.500 20.500l4.250-1.150A8.500 8.500 0 1 0 12 3.500Z" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinejoin="round" /><path d="M9.300 8.300c.200-.400.500-.400.700-.400h.500c.200 0 .400.100.500.400l.600 1.400c.100.200 0 .500-.100.600l-.400.500c-.100.100-.100.300 0 .500.500.900 1.300 1.700 2.300 2.200.200.100.400.100.500-.100l.500-.500c.200-.200.400-.200.600-.100l1.400.700c.200.100.300.300.300.500 0 .700-.600 1.500-1.500 1.600-1 .100-2.600-.300-4.300-2-1.700-1.700-2.100-3.300-2-4.200 0-.400.200-.900.400-1.100Z" fill="currentColor" /></svg>
                WhatsApp · enquiries &amp; help
              </a>
            )}
            {CONTACT.email && <a href={`mailto:${CONTACT.email}`}>Email</a>}
          </nav>
        )}
      </div>
      <nav className="sfoot__shop" aria-label="Designs">
        {SEO_PAGES.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
      </nav>
      <p className="sfoot__copy">© {year} WTFS · What Their Fashions</p>
    </footer>
  );
}
