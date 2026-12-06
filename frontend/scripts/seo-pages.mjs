/* ------------------------------------------------------------------
   Search pages, built after `vite build`:
     dist/<slug>/index.html        one page per design
     dist/oversized-t-shirts/      the collection page
     dist/sitemap.xml, dist/robots.txt
   They are plain HTML (no JavaScript needed), so search engines read
   them straight away. Buy buttons link into the shop on the home page.
   Change SITE when the shop moves to its own domain.
   ------------------------------------------------------------------ */
import { mkdirSync, writeFileSync } from 'node:fs';
import { DESIGNS, rupees } from '../src/data/railProducts.js';
import { READY, MADE, START_STOCK } from '../src/data/stock.js';

const SITE = (process.env.SITE_URL || 'https://letzplay2.netlify.app').replace(/\/$/, '');
const OUT = new URL('../dist/', import.meta.url);
const TODAY = new Date().toISOString().slice(0, 10);
const HERO = new Set(['doom', 'thalapathy', 'virat-18']);

// Words people search with, and an honest description of each print.
const SEO = {
  doom: {
    slug: 'doom-oversized-t-shirt',
    title: 'Doom Oversized T-Shirt | Bottle Green Graphic Tee',
    h1: 'Doom oversized T-shirt',
    lede: 'Our flagship tee. A bottle-green oversized T-shirt with a large back print of a hooded, armoured figure walking through green storm clouds over water, with "HELL ANSWERS TO ME" and big metal DOOM lettering, plus a glowing cyan reactor emblem on the chest.',
    keys: 'Doom t-shirt, Doom oversized tee, villain graphic t-shirt, green oversized t-shirt, bottle green oversized t-shirt',
  },
  thalapathy: {
    slug: 'thalapathy-vijay-oversized-t-shirt',
    title: 'Thalapathy Vijay T-Shirt | Oversized Graphic Tee',
    h1: 'Thalapathy Vijay oversized T-shirt',
    lede: 'A washed-black oversized T-shirt for Thalapathy fans: a large black-and-white portrait print inside a red brush-stroke circle on the back, and a cream "Thalapathy" script logo on the chest.',
    keys: 'Thalapathy t-shirt, Vijay t-shirt, Thalapathy Vijay oversized tee, Tamil cinema t-shirt',
  },
  'virat-18': {
    slug: 'virat-kohli-oversized-t-shirt',
    title: 'Virat Kohli 18 T-Shirt | Oversized Cricket Tee',
    h1: 'Virat Kohli 18 oversized T-shirt',
    lede: 'A navy oversized T-shirt with a large back print of a cricketer in a white jersey raising two fingers, under "VIRAT" and a big gold-outlined 18, plus a small VIRAT 18 print on the chest.',
    keys: 'Virat Kohli t-shirt, Virat 18 t-shirt, cricket oversized t-shirt, King Kohli tee',
  },
  'nothing-happened': {
    slug: 'nothing-happened-anime-oversized-t-shirt',
    title: 'Nothing Happened Anime T-Shirt | Oversized Cream Tee',
    h1: 'Nothing Happened anime oversized T-shirt',
    lede: 'A cream oversized T-shirt with a large black ink sketch of a scarred swordsman with crossed arms under typewriter text "nothing happened.", and three thin swords on the chest.',
    keys: 'anime t-shirt, anime oversized t-shirt, swordsman anime tee, nothing happened t-shirt',
  },
  'grand-theft-auto': {
    slug: 'gta-oversized-t-shirt',
    title: 'GTA Oversized T-Shirt | Retro Sunset Gaming Tee',
    h1: 'Grand Theft Auto oversized T-shirt',
    lede: 'A washed-black oversized T-shirt with a large retro sunset back print of palm trees, a purple muscle car and a couple, with a small stacked logo on the chest.',
    keys: 'GTA t-shirt, gaming oversized t-shirt, GTA 6 tee, retro sunset t-shirt',
  },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const img = (d, i, small) => d.images[i].replace('.png', small ? '-480.webp' : '.webp');
const buyHref = (d) => (HERO.has(d.sku) ? `/#card-${d.sku}` : '/#shop-all');
const inHand = (d) => d.sizes.filter((z) => (START_STOCK[d.sku]?.[z] || 0) > 0);

const CSS = `*{box-sizing:border-box;margin:0}body{background:#0b0b0c;color:#fff;font:16px/1.6 Inter,system-ui,sans-serif}a{color:inherit}
.top{display:flex;justify-content:space-between;align-items:center;padding:14px 20px;border-bottom:1px solid #222}.top img{height:34px}.top nav a{margin-left:18px;font-size:13px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;text-decoration:none}
.offer{background:#c8102e;text-align:center;font-size:12px;font-weight:800;letter-spacing:.2em;padding:8px;text-transform:uppercase}
main{max-width:1120px;margin:0 auto;padding:28px 20px 60px}.crumbs{font-size:13px;color:#999;margin-bottom:18px}.crumbs a{color:#ccc}
.prod{display:grid;grid-template-columns:1.1fr 1fr;gap:36px;align-items:start}@media(max-width:820px){.prod{grid-template-columns:1fr}}
.pics{display:grid;gap:12px}.pics img{width:100%;height:auto;border-radius:8px;background:radial-gradient(70% 70% at 50% 45%,#2a2b30,#141518)}
h1{font:900 italic clamp(32px,5vw,56px)/1 Archivo,Arial Black,sans-serif;text-transform:uppercase;letter-spacing:-.01em}
.flag{display:inline-block;background:#c8102e;border-radius:99px;padding:4px 12px;font-size:12px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;margin-bottom:12px}
.price{margin:16px 0;font-size:30px;font-weight:800}.price s{font-size:18px;color:#888;margin-left:10px;font-weight:500}.price span{font-size:13px;color:#7ddc9a;margin-left:10px;font-weight:700}
.lede{color:#cfcfcf}.facts{margin:20px 0;padding:0;list-style:none;display:grid;gap:8px}.facts li{padding:10px 14px;border:1px solid #262626;border-radius:8px;font-size:15px}
.buy{display:inline-block;margin-top:8px;padding:16px 34px;border-radius:99px;background:#c8102e;color:#fff;font-weight:800;letter-spacing:.16em;text-transform:uppercase;text-decoration:none}
h2{font:900 italic 28px/1.1 Archivo,Arial Black,sans-serif;text-transform:uppercase;margin:48px 0 16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px}.card{display:block;text-decoration:none;border:1px solid #222;border-radius:8px;overflow:hidden;background:#141518}.card img{width:100%;height:auto;display:block}.card b{display:block;padding:10px 12px 0}.card span{display:block;padding:0 12px 12px;color:#aaa;font-size:14px}
.faq dt{font-weight:700;margin-top:14px}.faq dd{color:#bbb}footer{border-top:1px solid #222;padding:24px 20px;text-align:center;color:#888;font-size:13px}`;

const head = ({ title, desc, url, image, ld }) => `<!doctype html>
<html lang="en-IN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="product"><meta property="og:site_name" content="WTFS – What The Fashions">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b0b0c"><link rel="icon" type="image/png" href="/favicon.png">
<style>${CSS}</style>
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n')}
</head><body>
<p class="offer">Opening offer ₹599 · Free shipping across India</p>
<header class="top"><a href="/" aria-label="WTFS – What The Fashions, home"><img src="/images/wtfs-logo.webp" alt="WTFS – What The Fashions" width="90" height="37"></a>
<nav><a href="/${SEO.doom.slug}/">Doom</a><a href="/oversized-t-shirts/">Shop all</a></nav></header>`;

const foot = `<footer>© ${new Date().getFullYear()} WTFS – What The Fashions · Original oversized graphic tees · <a href="/oversized-t-shirts/">All designs</a> · <a href="/policies/">Policies</a></footer></body></html>`;

const card = (d) => `<a class="card" href="/${SEO[d.sku].slug}/"><img src="${img(d, 1, true)}" alt="${esc(d.name)} oversized T-shirt, back print" width="480" height="600" loading="lazy"><b>${esc(d.name)}${d.flagship ? ' · Flagship' : ''}</b><span>${rupees(d.price)} <s>${rupees(d.mrp)}</s> · free shipping</span></a>`;

const faq = (d) => {
  const ready = inHand(d);
  const items = [
    ['What does it cost?', `${rupees(d.price)} (was ${rupees(d.mrp)}), with free shipping across India.`],
    ['How fast is delivery?', ready.length ? `Sizes ${ready.join(', ')} are in stock and arrive in ${READY}. Other sizes are made to order and arrive in ${MADE}.` : `Made to order, delivered in ${MADE}.`],
    ['Which sizes are there?', `${d.sizes.join(', ')}, in an oversized fit with dropped shoulders.`],
    ['How do I pay?', 'Pay online at checkout through Cashfree Payments: UPI (GPay, PhonePe, Paytm), debit or credit card, net banking or wallets.'],
  ];
  return { items, ld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) } };
};

const productLd = (d, url) => ({
  '@context': 'https://schema.org', '@type': 'Product',
  name: `${d.name} oversized T-shirt`, description: SEO[d.sku].lede, brand: { '@type': 'Brand', name: 'WTFS', alternateName: 'What The Fashions' },
  color: d.color, category: 'Apparel > Shirts & Tops > T-Shirts', size: d.sizes,
  image: [SITE + img(d, 1), SITE + img(d, 0)], url,
  offers: {
    '@type': 'Offer', url, price: String(d.price), priceCurrency: 'INR', availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition',
    shippingDetails: { '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: '0', currency: 'INR' }, shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' } },
  },
});
const crumbsLd = (list) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })) });

const write = (dir, html) => { const d = new URL(`${dir}/`, OUT); mkdirSync(d, { recursive: true }); writeFileSync(new URL('index.html', d), html); };

// one page per design
for (const d of DESIGNS) {
  const s = SEO[d.sku];
  const url = `${SITE}/${s.slug}/`;
  const desc = `${d.name} oversized T-shirt by WTFS. ${rupees(d.price)} (was ${rupees(d.mrp)}), free shipping across India, sizes ${d.sizes[0]}–${d.sizes[d.sizes.length - 1]}. Pay by UPI.`;
  const f = faq(d);
  const others = DESIGNS.filter((x) => x.sku !== d.sku);
  const off = Math.round((1 - d.price / d.mrp) * 100);
  write(s.slug, `${head({ title: `${s.title} | WTFS`, desc, url, image: SITE + img(d, 1), ld: [productLd(d, url), crumbsLd([['Home', `${SITE}/`], ['Oversized T-shirts', `${SITE}/oversized-t-shirts/`], [d.name, url]]), f.ld] })}
<main>
<p class="crumbs"><a href="/">Home</a> / <a href="/oversized-t-shirts/">Oversized T-shirts</a> / ${esc(d.name)}</p>
<article class="prod">
<div class="pics"><img src="${img(d, 1)}" alt="${esc(d.name)} oversized T-shirt, back print" width="760" height="950" fetchpriority="high"><img src="${img(d, 0, true)}" alt="${esc(d.name)} oversized T-shirt, front" width="480" height="600" loading="lazy"></div>
<div>
${d.flagship ? '<span class="flag">Flagship</span>' : ''}
<h1>${esc(s.h1)}</h1>
<p class="price">${rupees(d.price)}<s>${rupees(d.mrp)}</s><span>${off}% off</span></p>
<p class="lede">${esc(s.lede)}</p>
<ul class="facts">
<li><b>Free shipping</b> across India</li>
<li><b>Sizes:</b> ${d.sizes.join(', ')} · oversized fit${inHand(d).length ? ` · ${inHand(d).join(', ')} in stock (${READY})` : ''}</li>
<li><b>Colour:</b> ${esc(d.color)}</li>
<li><b>Pay online:</b> UPI, cards, net banking, wallets (Cashfree)</li>
</ul>
<a class="buy" href="${buyHref(d)}">Choose size &amp; buy</a>
</div>
</article>
<h2>Questions</h2>
<dl class="faq">${f.items.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>
<h2>More oversized tees</h2>
<div class="grid">${others.map(card).join('')}</div>
<p style="margin-top:28px;color:#777;font-size:13px">Also searched as: ${esc(s.keys)}.</p>
</main>
${foot}`);
}

// collection page
{
  const url = `${SITE}/oversized-t-shirts/`;
  const list = { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: DESIGNS.map((d, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/${SEO[d.sku].slug}/`, name: `${d.name} oversized T-shirt` })) };
  write('oversized-t-shirts', `${head({ title: 'Oversized Graphic T-Shirts in India | Doom, Thalapathy, Virat Kohli | WTFS', desc: 'Oversized graphic T-shirts by WTFS: Doom, Thalapathy Vijay, Virat Kohli, anime and GTA designs. ₹599 opening offer, free shipping across India, pay by UPI.', url, image: SITE + img(DESIGNS[0], 1), ld: [list, crumbsLd([['Home', `${SITE}/`], ['Oversized T-shirts', url]])] })}
<main>
<p class="crumbs"><a href="/">Home</a> / Oversized T-shirts</p>
<h1>Oversized graphic T-shirts</h1>
<p class="lede" style="margin:14px 0 26px;max-width:720px">Original oversized tees with loud back prints, led by our flagship Doom tee. Opening offer ₹599 (₹666 for anime and GTA designs), free shipping across India, sizes S to XXL, pay by UPI.</p>
<div class="grid">${DESIGNS.map(card).join('')}</div>
</main>
${foot}`);
}

// policies: shipping, payment, cancellation, refunds, privacy
{
  const url = `${SITE}/policies/`;
  const sec = (h, ps) => `<h2>${h}</h2>${ps.map((x) => `<p class="lede" style="margin:0 0 12px;max-width:760px">${x}</p>`).join('')}`;
  write('policies', `${head({ title: 'Shipping, Cancellation & Refund Policy | WTFS – What The Fashions', desc: 'WTFS policies: free shipping across India, delivery times, UPI payment, cancellation before dispatch with full refund, and no returns or exchanges after delivery.', url, image: SITE + img(DESIGNS[0], 1), ld: [crumbsLd([['Home', `${SITE}/`], ['Policies', url]])] })}
<main>
<p class="crumbs"><a href="/">Home</a> / Policies</p>
<h1>Our policies</h1>
<p class="lede" style="margin:14px 0 0;max-width:760px">Simple and clear. Last updated ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
${sec('Shipping', [
    'Shipping is free to every pincode in India.',
    `Sizes we have in hand are dispatched quickly and usually arrive in ${READY}. Other sizes are printed for you and usually arrive in ${MADE}. The checkout shows the expected time for each size before you pay.`,
    'Once your order ships, we email you the courier and tracking details.',
    'Please give a complete address with the right pincode and a mobile number that is reachable. If a parcel comes back because the address was wrong or nobody accepted it, we will contact you to arrange a re-delivery.',
  ])}
${sec('Payment', [
    'We take payment online at checkout through Cashfree Payments, a secure payment gateway: UPI (Google Pay, PhonePe, Paytm), debit and credit cards, net banking and wallets.',
    'Your order is confirmed as soon as the payment goes through. Orders that are not paid are not processed.',
    'We never see or store your bank or card details; they are handled by Cashfree.',
  ])}
${sec('Cancellation and refunds', [
    'You can cancel your order any time <b>before it ships</b>. Message us on WhatsApp with your order number and we refund the full amount to the same payment method within 5–7 working days.',
    'If we have to cancel an order (for example, a size we cannot make), we refund you in full in the same way.',
  ])}
${sec('No returns or exchanges after delivery', [
    '<b>Once an order has been delivered, it cannot be returned, exchanged or refunded.</b> Please check the size before you order; every design is an oversized fit.',
    'Damaged or wrong item: if your parcel arrives damaged or with the wrong tee, message us on WhatsApp within 48 hours of delivery with photos (an unboxing video helps) and we will make it right.',
  ])}
${sec('Privacy', [
    'At checkout we collect your name, mobile number, email and delivery address. We use them only to deliver your order and to contact you about it. We never sell or share them, except with the courier who delivers your parcel.',
    'We count visits and the steps people take on the site anonymously, without cookies and without storing who you are.',
  ])}
${sec('Contact', [
    `WhatsApp: <a href="https://wa.me/916383174213">+91 63831 74213</a> (questions, help, cancellations).`,
  ])}
</main>
${foot}`);
}

// sitemap and robots
const urls = ['/', '/oversized-t-shirts/', ...DESIGNS.map((d) => `/${SEO[d.sku].slug}/`), '/policies/'];
writeFileSync(new URL('sitemap.xml', OUT), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map((u, i) => {
  const d = i > 1 && DESIGNS[i - 2] ? DESIGNS[i - 2] : DESIGNS[0];
  return `  <url><loc>${SITE}${u}</loc><lastmod>${TODAY}</lastmod><priority>${i === 0 ? '1.0' : i === 2 ? '0.9' : '0.8'}</priority><image:image><image:loc>${SITE + img(d, 1)}</image:loc></image:image></url>`;
}).join('\n')}
</urlset>
`);
// Search engines and AI assistants (ChatGPT, Claude, Perplexity, Gemini) are all welcome.
const bots = ['Googlebot', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Google-Extended', 'Applebot'];
writeFileSync(new URL('robots.txt', OUT), `${bots.map((b) => `User-agent: ${b}\nAllow: /\nDisallow: /admin
Disallow: /payment-success`).join('\n\n')}\n\nUser-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /payment-success\nDisallow: /.netlify/\n\nSitemap: ${SITE}/sitemap.xml\n`);

// llms.txt: a plain summary of the shop for AI assistants (llmstxt.org).
writeFileSync(new URL('llms.txt', OUT), `# WTFS – What The Fashions

> WTFS (What The Fashions) is an Indian streetwear brand selling original oversized graphic T-shirts online. Flagship design: the Doom oversized tee. Opening offer ₹599 (₹666 for anime and GTA designs, was ₹750), free shipping across India, sizes S to XXL, online payment by UPI, cards or net banking. Sizes in stock arrive in ${READY}; other sizes are made to order and arrive in ${MADE}.

## Designs (in order of popularity)

${DESIGNS.map((d) => `- [${SEO[d.sku].h1}](${SITE}/${SEO[d.sku].slug}/): ${rupees(d.price)}, ${d.color.toLowerCase()}. ${SEO[d.sku].lede}`).join('\n')}

## Shop

- [All oversized T-shirts](${SITE}/oversized-t-shirts/)
- [Shop home and checkout](${SITE}/)
- [Shipping, cancellation and refund policy](${SITE}/policies/)
`);
console.log(`seo: ${urls.length} pages, sitemap.xml, robots.txt, llms.txt for ${SITE}`);

export { SEO };
