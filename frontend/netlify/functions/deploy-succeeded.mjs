/* Runs on its own after every successful deploy (Netlify event function).
   Tells Bing and the other IndexNow search engines (Yandex, Seznam, Naver)
   which pages exist, so new or changed pages are crawled within days instead
   of weeks. The key file /e7da38e167d1dfc350d0398277325070.txt proves the request comes from this site.
   Only the live site (production) is announced, never previews. */
const KEY = 'e7da38e167d1dfc350d0398277325070';

export default async (req) => {
  let context = '';
  try { context = (await req.json())?.payload?.context || ''; } catch { /* no body */ }
  const site = (process.env.URL || 'https://wtfs.in').replace(/\/$/, '');
  if (context && context !== 'production') return new Response('skipped: ' + context);
  try {
    const xml = await (await fetch(`${site}/sitemap.xml`, { signal: AbortSignal.timeout(8000) })).text();
    const urlList = [...xml.matchAll(/<url><loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    if (!urlList.length) return new Response('no urls');
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: new URL(site).host, key: KEY, keyLocation: `${site}/${KEY}.txt`, urlList }),
      signal: AbortSignal.timeout(8000),
    });
    console.log('indexnow', r.status, urlList.length);
    return new Response(`indexnow ${r.status}`);
  } catch (err) {
    console.error('indexnow_failed', err?.message);
    return new Response('failed');
  }
};
