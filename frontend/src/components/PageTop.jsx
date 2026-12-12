import React from 'react';
import { Link } from 'react-router-dom';

// Simple top bar for the payment and order pages: logo back to the shop.
export default function PageTop() {
  return (
    <header className="ptop">
      <Link to="/" className="ptop__logo" aria-label="WTFS, back to the shop">
        <img src="/images/wtfs-logo.svg" alt="WTFS" width="1071" height="305" />
      </Link>
      <Link to="/" className="ptop__shop">Shop</Link>
    </header>
  );
}
