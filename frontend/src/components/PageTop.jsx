import React from 'react';
import { Link } from 'react-router-dom';

// Simple top bar for the payment and order pages: logo back to the shop.
export default function PageTop() {
  return (
    <header className="ptop">
      <Link to="/" className="ptop__logo" aria-label="WTFS, back to the shop">
        <img src="/images/wtfs-logo.webp" alt="WTFS" width="900" height="368" />
      </Link>
      <Link to="/" className="ptop__shop">Shop</Link>
    </header>
  );
}
