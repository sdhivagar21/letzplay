/* ------------------------------------------------------------------
   Search pages, built after `vite build`:
     dist/<slug>/index.html        one page per design
     dist/oversized-t-shirts/      the collection page
     dist/sitemap.xml, dist/robots.txt
     dist/llms.txt, dist/llms-full.txt   plain summaries for AI assistants
     dist/products.xml                  Google Merchant Center feed (free Shopping listings)
     dist/site.webmanifest
   They are plain HTML (no JavaScript needed), so search engines read
   them straight away. Buy buttons link into the shop on the home page.
   Change SITE when the shop moves to its own domain.
   ------------------------------------------------------------------ */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DESIGNS, FABRIC, rupees } from '../src/data/railProducts.js';
import { READY, MADE, START_STOCK } from '../src/data/stock.js';

const SITE = (process.env.SITE_URL || 'https://wtfs.in').replace(/\/$/, '');
const OUT = new URL('../dist/', import.meta.url);
const TODAY = new Date().toISOString().slice(0, 10);
const HERO = new Set(['doom', 'thalapathy', 'virat-18']);
const COD_FEE = 50;   // keep in step with netlify/functions/order.mjs
const WA = '+91 63831 74213';
const PAY = `Pay online (UPI, cards, net banking, wallets through Cashfree) or cash on delivery (+₹${COD_FEE})`;
const ORG = {
  '@context': 'https://schema.org', '@type': 'OnlineStore', '@id': `${SITE}/#store`, name: 'WTFS – What Their Fashions', alternateName: ['WTFS', 'What Their Fashions'],
  url: `${SITE}/`, logo: `${SITE}/images/wtfs-logo.png`, description: 'Indian streetwear brand selling original oversized graphic T-shirts online, with free shipping across India.',
  areaServed: { '@type': 'Country', name: 'India' }, currenciesAccepted: 'INR', paymentAccepted: 'UPI, Credit Card, Debit Card, Net Banking, Wallet, Cash on Delivery',
  contactPoint: { '@type': 'ContactPoint', telephone: '+91-63831-74213', contactType: 'customer service', areaServed: 'IN', availableLanguage: ['en', 'ta'] },
  hasMerchantReturnPolicy: { '@type': 'MerchantReturnPolicy', applicableCountry: 'IN', returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted', merchantReturnLink: `${SITE}/policies/` },
};

// Words people search with, and an honest description of each print.
const SEO = {
  doom: {
    slug: 'doom-oversized-t-shirt',
    title: 'Doom Oversized T-Shirt | Bottle Green Graphic Tee',
    h1: 'Doom oversized T-shirt',
    lede: 'A bottle-green oversized T-shirt with a large back print of a hooded, armoured figure walking through green storm clouds over water, with "HELL ANSWERS TO ME" and big metal DOOM lettering, plus a glowing cyan reactor emblem on the chest.',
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
<meta property="og:type" content="product"><meta property="og:site_name" content="WTFS – What Their Fashions">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b0b0c"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="icon" type="image/png" href="/favicon.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>${CSS}</style>
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n')}
</head><body>
<p class="offer">Opening offer ₹499 · Free shipping across India</p>
<header class="top"><a href="/" aria-label="WTFS – What Their Fashions, home"><img src="/images/wtfs-logo.svg" alt="WTFS – What Their Fashions" width="130" height="37"></a>
<nav><a href="/${SEO['virat-18'].slug}/">Virat Kohli</a><a href="/oversized-t-shirts/">Shop all</a></nav></header>`;

const foot = `<footer>© ${new Date().getFullYear()} WTFS – What Their Fashions · Original oversized graphic tees · <a href="/oversized-t-shirts/">All designs</a> · <a href="/policies/">Policies</a></footer></body></html>`;

const card = (d) => `<a class="card" href="/${SEO[d.sku].slug}/"><img src="${img(d, 1, true)}" alt="${esc(d.name)} oversized T-shirt, back print" width="480" height="600" loading="lazy"><b>${esc(d.name)}${d.flagship ? ' · Black Sheep' : ''}</b><span>${rupees(d.price)} <s>${rupees(d.mrp)}</s> · free shipping</span></a>`;

const faq = (d) => {
  const ready = inHand(d);
  const items = [
    ['What does it cost?', `${rupees(d.price)} (was ${rupees(d.mrp)}), with free shipping across India.`],
    ['How fast is delivery?', READY === MADE ? `Every size arrives in ${READY}, with free shipping.` : ready.length ? `Sizes ${ready.join(', ')} are in stock and arrive in ${READY}. Other sizes are made to order and arrive in ${MADE}.` : `Made to order, delivered in ${MADE}.`],
    ['What is it made of?', `${FABRIC.join(', ')}.`],
    ['Which sizes are there?', `${d.sizes.join(', ')}, in an oversized fit with dropped shoulders.`],
    ['How do I pay?', `Pay online at checkout through Cashfree Payments: UPI (GPay, PhonePe, Paytm), debit or credit card, net banking or wallets. Cash on delivery is also available for ₹${COD_FEE} extra.`],
    ['Can I return or exchange it?', 'You can cancel any time before it ships for a full refund. Once delivered, orders cannot be returned or exchanged; a damaged or wrong item is replaced if you message us within 48 hours.'],
  ];
  return { items, ld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) } };
};

const productLd = (d, url) => ({
  '@context': 'https://schema.org', '@type': 'Product',
  name: `${d.name} oversized T-shirt`, description: SEO[d.sku].lede, brand: { '@type': 'Brand', name: 'WTFS', alternateName: 'What Their Fashions' },
  color: d.color, material: '100% cotton', category: 'Apparel > Shirts & Tops > T-Shirts', size: d.sizes,
  image: [SITE + img(d, 1), SITE + img(d, 0), ...(d.gallery || []).map((g) => `${SITE}${g.src}.webp`)], url,
  offers: {
    '@type': 'Offer', url, price: String(d.price), priceCurrency: 'INR', availability: d.soldOut ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition',
    seller: { '@id': `${SITE}/#store` }, hasMerchantReturnPolicy: ORG.hasMerchantReturnPolicy,
    shippingDetails: { '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: '0', currency: 'INR' }, shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' },
      deliveryTime: { '@type': 'ShippingDeliveryTime', handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 1, unitCode: 'DAY' }, transitTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 2, unitCode: 'DAY' } } },
  },
});
const crumbsLd = (list) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })) });

const write = (dir, html) => { const d = new URL(`${dir}/`, OUT); mkdirSync(d, { recursive: true }); writeFileSync(new URL('index.html', d), html); };

// one page per design
for (const d of DESIGNS) {
  const s = SEO[d.sku];
  const url = `${SITE}/${s.slug}/`;
  const desc = `${d.name} oversized T-shirt by WTFS. ${rupees(d.price)} (was ${rupees(d.mrp)}), free shipping across India, sizes ${d.sizes[0]}–${d.sizes[d.sizes.length - 1]}. Pay by UPI or cash on delivery.`;
  const f = faq(d);
  const others = DESIGNS.filter((x) => x.sku !== d.sku);
  const off = Math.round((1 - d.price / d.mrp) * 100);
  write(s.slug, `${head({ title: `${s.title} | WTFS`, desc, url, image: SITE + img(d, 1), ld: [productLd(d, url), crumbsLd([['Home', `${SITE}/`], ['Oversized T-shirts', `${SITE}/oversized-t-shirts/`], [d.name, url]]), f.ld] })}
<main>
<p class="crumbs"><a href="/">Home</a> / <a href="/oversized-t-shirts/">Oversized T-shirts</a> / ${esc(d.name)}</p>
<article class="prod">
<div class="pics"><img src="${img(d, 1)}" alt="${esc(d.name)} oversized T-shirt, back print" width="760" height="950" fetchpriority="high"><img src="${img(d, 0, true)}" alt="${esc(d.name)} oversized T-shirt, front" width="480" height="600" loading="lazy">${(d.gallery || []).map((g) => `<img src="${g.src}.webp" alt="${esc(g.alt)}" width="1080" height="1350" loading="lazy">`).join('')}</div>
<div>
${d.flagship ? '<span class="flag">Black Sheep</span>' : ''}
<h1>${esc(s.h1)}</h1>
<p class="price">${rupees(d.price)}<s>${rupees(d.mrp)}</s><span>${off}% off</span></p>
<p class="lede">${esc(s.lede)}</p>
<ul class="facts">
<li><b>Free shipping</b> across India</li>
<li><b>Sizes:</b> ${d.sizes.join(', ')} · oversized fit · delivery in ${READY}</li>
<li><b>Colour:</b> ${esc(d.color)}</li>
<li><b>Fabric:</b> ${FABRIC.join(' · ')}</li>
<li><b>Pay online:</b> UPI, cards, net banking, wallets (Cashfree) · or <b>cash on delivery</b> (+₹${COD_FEE})</li>
</ul>
${d.soldOut ? `<p class="buy" style="background:#333;cursor:default">Sold out · back soon</p> <a href="https://wa.me/916383174213?text=${encodeURIComponent(`Hi WTFS, please tell me when the ${d.name} tee is back in stock.`)}" style="display:inline-block;margin-left:12px">Notify me on WhatsApp</a>` : `<a class="buy" href="${buyHref(d)}">Choose size &amp; buy</a>`}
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
  write('oversized-t-shirts', `${head({ title: 'Oversized Graphic T-Shirts in India | Virat Kohli, Thalapathy, Anime | WTFS', desc: 'Oversized graphic T-shirts by WTFS: Virat Kohli, Thalapathy Vijay, anime, GTA and Doom designs. ₹499 opening offer, free shipping across India, pay by UPI or cash on delivery.', url, image: SITE + img(DESIGNS[0], 1), ld: [ORG, list, crumbsLd([['Home', `${SITE}/`], ['Oversized T-shirts', url]])] })}
<main>
<p class="crumbs"><a href="/">Home</a> / Oversized T-shirts</p>
<h1>Oversized graphic T-shirts</h1>
<p class="lede" style="margin:14px 0 26px;max-width:720px">Original oversized tees with loud back prints, led by our Virat Kohli 18 tee, the black sheep of the drop. Opening offer ₹499 on every tee, free shipping across India, sizes S to XXL, pay by UPI or cash on delivery.</p>
<div class="grid">${DESIGNS.map(card).join('')}</div>
</main>
${foot}`);
}

// policies: shipping, payment, cancellation, refunds, privacy
{
  const url = `${SITE}/policies/`;
  const sec = (h, ps) => `<h2>${h}</h2>${ps.map((x) => `<p class="lede" style="margin:0 0 12px;max-width:760px">${x}</p>`).join('')}`;
  write('policies', `${head({ title: 'Shipping, Cancellation & Refund Policy | WTFS – What Their Fashions', desc: 'WTFS policies: free shipping across India, delivery times, online payment or cash on delivery, cancellation before dispatch with full refund, and no returns or exchanges after delivery.', url, image: SITE + img(DESIGNS[0], 1), ld: [crumbsLd([['Home', `${SITE}/`], ['Policies', url]])] })}
<main>
<p class="crumbs"><a href="/">Home</a> / Policies</p>
<h1>Our policies</h1>
<p class="lede" style="margin:14px 0 0;max-width:760px">Simple and clear. Last updated ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
${sec('Shipping', [
    'Shipping is free to every pincode in India.',
    `Orders are dispatched quickly and usually arrive in ${READY}. The checkout shows the expected time for each size before you pay.`,
    'Once your order ships, we email you the courier and tracking details.',
    'Please give a complete address with the right pincode and a mobile number that is reachable. If a parcel comes back because the address was wrong or nobody accepted it, we will contact you to arrange a re-delivery.',
  ])}
${sec('Payment', [
    'We take payment online at checkout through Cashfree Payments, a secure payment gateway: UPI (Google Pay, PhonePe, Paytm), debit and credit cards, net banking and wallets.',
    'Your order is confirmed as soon as the payment goes through.',
    `Cash on delivery is also available for a ₹${COD_FEE} charge, added to your total at checkout. Your order is confirmed straight away and you pay the courier in cash when it arrives. We may call or WhatsApp you to confirm a cash on delivery order before we ship it.`,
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
const bots = ['Googlebot', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Google-Extended', 'Applebot', 'Applebot-Extended', 'Meta-ExternalAgent', 'Amazonbot', 'DuckAssistBot', 'MistralAI-User'];
writeFileSync(new URL('robots.txt', OUT), `${bots.map((b) => `User-agent: ${b}\nAllow: /\nDisallow: /admin
Disallow: /payment-success`).join('\n\n')}\n\nUser-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /payment-success\nDisallow: /.netlify/\n\nSitemap: ${SITE}/sitemap.xml\n`);

// llms.txt: a plain summary of the shop for AI assistants (llmstxt.org).
writeFileSync(new URL('llms.txt', OUT), `# WTFS – What Their Fashions

> WTFS (What Their Fashions) is an Indian streetwear brand selling original oversized graphic T-shirts online. Lead design ("the Black Sheep"): the Virat Kohli 18 oversized tee. Opening offer ₹499 on every tee (was ₹750), free shipping across India, sizes S to XXL, online payment by UPI, cards or net banking, or cash on delivery (+₹${COD_FEE}). Delivery in ${READY}.

## Designs (in order of popularity)

${DESIGNS.map((d) => `- [${SEO[d.sku].h1}](${SITE}/${SEO[d.sku].slug}/): ${d.soldOut ? 'SOLD OUT for now, ' : ''}${rupees(d.price)}, ${d.color.toLowerCase()}. ${SEO[d.sku].lede}`).join('\n')}

## Shop

- [All oversized T-shirts](${SITE}/oversized-t-shirts/)
- [Shop home and checkout](${SITE}/)
- [Shipping, cancellation and refund policy](${SITE}/policies/)
- [Full details for AI assistants](${SITE}/llms-full.txt)

## Contact

- WhatsApp ${WA} (orders, tracking, help)
`);
// llms-full.txt: everything an AI assistant needs to answer questions about the shop, in one file.
writeFileSync(new URL('llms-full.txt', OUT), `# WTFS – What Their Fashions (full details)

> Indian streetwear brand selling original oversized graphic T-shirts online at ${SITE}. Free shipping across India. ${PAY}.

## Quick facts

- Brand: WTFS (What Their Fashions), based in Tamil Nadu, India. Ships to every pincode in India.
- Fabric: ${FABRIC.join(', ')}.
- Products: oversized graphic T-shirts, dropped shoulders, sizes ${DESIGNS[0].sizes.join(', ')}.
- Price: opening offer ₹499 for every tee (MRP ₹750).
- Shipping: free. Delivery in ${READY} for every size.
- Payment: ${PAY}.
- Cancellation: free, any time before the order ships (full refund in 5–7 working days).
- Returns: no returns or exchanges after delivery. Damaged or wrong items are replaced if reported on WhatsApp within 48 hours with photos.
- Order tracking and help: WhatsApp ${WA} with the order number (orders look like WT-YYMMDD-XXXXXX).
- How to buy: open ${SITE}/, choose a design and size, tap Buy, enter the delivery address, then pay online or pick cash on delivery.

## Designs

${DESIGNS.map((d) => { const s = SEO[d.sku]; const r = inHand(d); return `### ${s.h1}

- Link: ${SITE}/${s.slug}/
- Price: ${rupees(d.price)} (MRP ${rupees(d.mrp)})${d.flagship ? ' · lead design ("Black Sheep")' : ''}${d.soldOut ? '\n- Availability: SOLD OUT for now (customers can ask on WhatsApp to be told when it is back)' : ''}
- Colour: ${d.color}
- Sizes: ${d.sizes.join(', ')}${r.length ? ` (in stock: ${r.join(', ')})` : ''}
- Print: ${s.lede}
- Also searched as: ${s.keys}
`; }).join('\n')}
## Pages

- [Home and checkout](${SITE}/)
- [All oversized T-shirts](${SITE}/oversized-t-shirts/)
- [Shipping, payment, cancellation, refund and privacy policies](${SITE}/policies/)
- [Short summary (llms.txt)](${SITE}/llms.txt)
`);

// products.xml: Google Merchant Center feed, one entry per design and size.
const x = (s) => esc(s).replace(/'/g, '&apos;');
writeFileSync(new URL('products.xml', OUT), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>WTFS – What Their Fashions</title>
<link>${SITE}/</link>
<description>Oversized graphic T-shirts with free shipping across India</description>
${DESIGNS.flatMap((d) => d.sizes.map((z) => `<item>
<g:id>${x(`${d.sku}-${z}`)}</g:id>
<g:item_group_id>${x(d.sku)}</g:item_group_id>
<g:title>${x(`${d.name} Oversized T-Shirt – ${d.color} – Size ${z}`)}</g:title>
<g:description>${x(SEO[d.sku].lede)}</g:description>
<g:link>${SITE}/${SEO[d.sku].slug}/</g:link>
<g:image_link>${SITE + img(d, 1)}</g:image_link>
<g:additional_image_link>${SITE + img(d, 0)}</g:additional_image_link>${(d.gallery || []).map((g) => `\n<g:additional_image_link>${SITE}${g.src}.webp</g:additional_image_link>`).join('')}
<g:availability>${d.soldOut ? 'out_of_stock' : 'in_stock'}</g:availability>
<g:price>${d.mrp}.00 INR</g:price>
<g:sale_price>${d.price}.00 INR</g:sale_price>
<g:condition>new</g:condition>
<g:brand>WTFS</g:brand>
<g:identifier_exists>no</g:identifier_exists>
<g:google_product_category>212</g:google_product_category>
<g:product_type>Apparel &gt; T-Shirts &gt; Oversized</g:product_type>
<g:gender>unisex</g:gender>
<g:age_group>adult</g:age_group>
<g:color>${x(d.color)}</g:color>
<g:material>100% Cotton</g:material>
<g:size>${x(z)}</g:size>
<g:size_system>IN</g:size_system>
<g:shipping><g:country>IN</g:country><g:price>0.00 INR</g:price></g:shipping>
</item>`)).join('\n')}
</channel>
</rss>
`);

// site.webmanifest: name and icon when the shop is added to a phone's home screen.
writeFileSync(new URL('site.webmanifest', OUT), JSON.stringify({
  name: 'WTFS – What Their Fashions', short_name: 'WTFS', start_url: '/', display: 'standalone',
  background_color: '#0b0b0c', theme_color: '#0b0b0c', icons: [{ src: '/favicon.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
}, null, 2));

// Organisation details for search engines and AI assistants, added to the home page.
{
  const home = new URL('index.html', OUT);
  const site = { '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${SITE}/#website`, name: 'WTFS – What Their Fashions', url: `${SITE}/`, publisher: { '@id': `${SITE}/#store` } };
  const tags = `<script type="application/ld+json">${JSON.stringify(ORG)}</script>\n<script type="application/ld+json">${JSON.stringify(site)}</script>\n<link rel="manifest" href="/site.webmanifest">\n<link rel="alternate" type="text/plain" title="llms.txt" href="/llms.txt">\n</head>`;
  const h = readFileSync(home, 'utf8');
  if (!h.includes('#store')) writeFileSync(home, h.replace('</head>', tags));
}

console.log(`seo: ${urls.length} pages, sitemap.xml, robots.txt, llms.txt, llms-full.txt, products.xml, site.webmanifest for ${SITE}`);

export { SEO };
