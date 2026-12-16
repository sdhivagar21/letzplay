/* ------------------------------------------------------------------
   The drop — the only tees on the site.
   Edit names, colours and sizes right here.

   Images live in public/images/rail/ as transparent PNGs (each has a
   small .webp twin that is served first).
   ------------------------------------------------------------------ */
const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

// Opening offer, used everywhere a price is shown (hero cards, rail, showcase, order form).
export const MRP = 750;     // shown crossed out
export const PRICE = 499;   // what the customer pays; shipping is free
// What every tee is made of (owner, 2026-12-15). Shown on the cards, product pages and Google data.
export const FABRIC = ['100% cotton', '240 GSM heavyweight', 'Triple-stitched seams', 'Made in India'];
export const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// tryOn: what the live AI try-on is told to draw, with the front or the back
// print showing (20–30 words, starting "Substitute the current top with").
// soldOut: true shows the tee everywhere but it cannot be picked, carted or ordered
// (the server refuses it too). Remove it to sell the tee again.
const design = (sku, name, color, slug, accent, tryOn, price = PRICE, shop = {}) => ({
  ...shop,                               // flagship, soldOut, category, gallery (extra photos), words (for search)
  sku, name, color, accent,              // accent: colour of the picked size and "In your picks"
  sizes: SIZES,
  price,                                 // the price paid (defaults to the opening offer)
  mrp: MRP,
  images: [`/images/rail/${slug}-front.${shop.v || 'v2'}.png`, `/images/rail/${slug}-back.${shop.v || 'v2'}.png`],
  tryOn,
});

const tee = (colour) => `Substitute the current top with an oversized ${colour} heavyweight cotton t-shirt with dropped shoulders and a boxy fit`;

export const RAIL_DESIGNS = {
  doom: design('doom', 'Doom', 'Bottle green', 'doom', '#c8102e', {
    front: `${tee('bottle-green')}, a glowing cyan circular reactor emblem with a bright triangle in the middle on the chest`,
    back: `${tee('bottle-green')}, a large print of a hooded armoured figure in green storm clouds over water, "HELL ANSWERS TO ME" and big metal "DOOM" letters`,
  }, PRICE, { soldOut: true, category: 'Comics', v: 'v3', words: 'doom doctor villain marvel green bottle green mask hooded reactor arc glow' }),
  thalapathy: design('thalapathy', 'Thalapathy Vijay', 'Washed black', 'thalapathy', '#c8102e', {
    front: `${tee('washed-black')}, a cream "Thalapathy" brush-script logo with a thin red underline across the chest`,
    back: `${tee('washed-black')}, a large black-and-white portrait print of a smiling man in a suit inside a red brush-stroke circle`,
  }, PRICE, { category: 'Cinema', words: 'thalapathy vijay tamil cinema actor portrait' }),
  virat: design('virat-18', 'Virat Kohli', 'Navy', 'virat', '#c8102e', {
    front: `${tee('navy')}, a small white "VIRAT" and "18" print on the left chest`,
    back: `${tee('navy')}, a large print of a cricketer in a white number 18 jersey raising two fingers, under "VIRAT" and a big gold-outlined 18`,
  }, PRICE, { flagship: true, category: 'Cricket', gallery: [
    { src: '/images/gallery/virat-model-back', alt: 'Model wearing the navy Virat Kohli 18 oversized tee, back print' },
    { src: '/images/gallery/virat-model-both', alt: 'Model wearing the Virat Kohli tee, front and back side by side' },
    { src: '/images/gallery/virat-hanger-back', alt: 'Virat Kohli tee on a hanger, back print' },
    { src: '/images/gallery/virat-hanger-front', alt: 'Virat Kohli tee on a hanger, front with VIRAT 18 on the chest' },
  ], words: 'black sheep virat kohli 18 cricket india king' }),
  nothing: design('nothing-happened', 'Nothing Happened', 'Cream', 'nothing', '#c8102e', {
    front: `${tee('cream')}, small black typewriter text "nothing happened." above three thin swords on the left chest`,
    back: `${tee('cream')}, a large black ink sketch of a scarred swordsman with crossed arms under typewriter text "nothing happened."`,
  }, PRICE, { category: 'Anime', words: 'nothing happened anime swordsman zoro one piece cream' }),
  gta: design('grand-theft-auto', 'Grand Theft Auto', 'Washed black', 'gta', '#c8102e', {
    front: `${tee('washed-black')}, a small white stacked "grand theft auto" logo with a pink and purple stripe on the left chest`,
    back: `${tee('washed-black')}, a large retro sunset print with palm trees, a purple muscle car, a couple and the "grand theft auto" logo`,
  }, PRICE, { category: 'Gaming', words: 'grand theft auto gta vice city gaming sunset' }),
};

// Every list on the site follows this order: Virat Kohli (the lead tee,
// badged "Black Sheep"), Thalapathy Vijay, the other designs, Doom last.
export const DESIGNS = [RAIL_DESIGNS.virat, RAIL_DESIGNS.thalapathy, RAIL_DESIGNS.nothing, RAIL_DESIGNS.gta, RAIL_DESIGNS.doom];

// The three designs on the hero cards at the top of the page.
export const HERO_DESIGNS = [RAIL_DESIGNS.virat, RAIL_DESIGNS.thalapathy, RAIL_DESIGNS.doom];

// Categories for the Shop all filters, in DESIGNS order.
export const CATEGORIES = [...new Set(DESIGNS.map((d) => d.category))];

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
  hanger('virat', 'Back'),
  hanger('thalapathy', 'Back'),
  hanger('nothing', 'Back'),
  hanger('gta', 'Back'),
  hanger('doom', 'Back'),
  hanger('virat', 'Front'),
  hanger('thalapathy', 'Front'),
  hanger('nothing', 'Front'),
  hanger('gta', 'Front'),
  hanger('doom', 'Front'),
];
