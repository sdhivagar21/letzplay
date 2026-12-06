/* ------------------------------------------------------------------
   Site details. Fill in any of these to show them in the footer;
   leave a line empty ('') to hide it.
   ------------------------------------------------------------------ */
export const CONTACT = {
  instagram: '',   // e.g. 'https://www.instagram.com/yourhandle'
  whatsapp: '916383174213', // for enquiries and help only, e.g. '919876543210' (country code + number, digits only)
  email: '',       // e.g. 'hello@example.com'
};

export const hasContact = Object.values(CONTACT).some(Boolean);

// Where customers pay (GPay / any UPI app). The checkout shows a QR code
// and a "pay with UPI app" button for the exact total.
// Leave id empty and checkout says payment is being set up.
export const UPI = {
  id: 'sdhivagar21-2@okaxis', // your UPI ID, e.g. 'wtfs@okaxis'
  name: 'WTFS',  // name shown in the customer's UPI app
};

// Name of the Netlify form that receives pre-order interest.
// It must match the hidden form in index.html.
export const FORM_NAME = 'preorder-interest';

// Static product pages made at build time (scripts/seo-pages.mjs), for search engines and AI assistants.
export const SEO_PAGES = [
  ['Doom oversized T-shirt', '/doom-oversized-t-shirt/'],
  ['Thalapathy Vijay oversized T-shirt', '/thalapathy-vijay-oversized-t-shirt/'],
  ['Virat Kohli oversized T-shirt', '/virat-kohli-oversized-t-shirt/'],
  ['Nothing Happened anime T-shirt', '/nothing-happened-anime-oversized-t-shirt/'],
  ['GTA oversized T-shirt', '/gta-oversized-t-shirt/'],
  ['All oversized T-shirts', '/oversized-t-shirts/'],
  ['Shipping, cancellation & refund policy', '/policies/'],
];
