/* ------------------------------------------------------------------
   The drop — the only tees on the site.
   Edit names, colours and sizes right here.

   Images live in public/images/rail/ as transparent PNGs (each has a
   small .webp twin that is served first).
   ------------------------------------------------------------------ */
const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

// Opening offer, used everywhere a price is shown (hero cards, rail, showcase, order form).
export const MRP = 750;     // shown crossed out
export const PRICE = 599;   // what the customer pays; shipping is free
export const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

const design = (sku, name, color, slug, accent, price = PRICE) => ({
  sku, name, color, accent,              // accent: colour of the picked size and "In your picks"
  sizes: SIZES,
  price,                                 // the price paid (defaults to the opening offer)
  mrp: MRP,
  images: [`/images/rail/${slug}-front.v2.png`, `/images/rail/${slug}-back.v2.png`],
});

export const RAIL_DESIGNS = {
  thalapathy: design('thalapathy', 'Thalapathy Vijay', 'Washed black', 'thalapathy', '#c8102e'),
  doom: design('doom', 'Doom', 'Washed black', 'doom', '#c8102e'),
  nothing: design('nothing-happened', 'Nothing Happened', 'Cream', 'nothing', '#c8102e', 666),
  gta: design('grand-theft-auto', 'Grand Theft Auto', 'Washed black', 'gta', '#c8102e', 666),
  virat: design('virat-18', 'Virat Kohli', 'Navy', 'virat', '#c8102e'),
};

// The five designs, in the order they are listed under the rail.
export const DESIGNS = Object.values(RAIL_DESIGNS);

// The three designs on the hero cards at the top of the page.
export const HERO_DESIGNS = [RAIL_DESIGNS.thalapathy, RAIL_DESIGNS.doom, RAIL_DESIGNS.virat];

// One hanger on the rail.
//   front: the picture shown when the tee faces you (transparent PNG)
//   side:  optional side-view picture. When it is set the rail crossfades
//          from it to `front`; when it is missing the side view is faked
//          by turning `front` in 3D.
const hanger = (key, view, side = null) => {
  const product = RAIL_DESIGNS[key];
  return {
    id: `${product.sku}-${view.toLowerCase()}`,
    product,
    view,                                   // "Front" or "Back"
    name: product.name,
    sizes: product.sizes,
    front: product.images[view === 'Back' ? 1 : 0],
    side,
  };
};

// Left to right along the rail. Reorder, remove or add lines freely.
export const RAIL_ITEMS = [
  hanger('thalapathy', 'Back'),
  hanger('doom', 'Front'),
  hanger('nothing', 'Back'),
  hanger('gta', 'Front'),
  hanger('virat', 'Back'),
  hanger('thalapathy', 'Front'),
  hanger('doom', 'Back'),
  hanger('nothing', 'Front'),
  hanger('gta', 'Back'),
  hanger('virat', 'Front'),
];
