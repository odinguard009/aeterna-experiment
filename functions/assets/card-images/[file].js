/* ---------------------------------------------------------------------
   CARD PICTURES (Cloudflare Pages Function): GET /assets/card-images/<key>, key = card id, Rebirth back or other version (see functions/_card-files.js).
   Tries our own picture site first, then the original source; answers are kept a day in the Cloudflare cache. A miss is a 404: the page shows its text face.
   --------------------------------------------------------------------- */
import { KEY_RE, sourceUrls } from '../../_card-files.js';

const USER_AGENT = 'AeternaCardArtSync/1.0 (unofficial fan project; read-only)';
const md5 = async t => [...new Uint8Array(await crypto.subtle.digest('MD5', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');

export async function onRequestGet({ request, params, waitUntil }) {
  const key = params.file;
  if (!key || !KEY_RE.test(key)) return new Response(null, { status: 404 });
  const cache = caches.default, cacheKey = new URL(request.url);
  cacheKey.search = '?cv=4';                   // bump to drop entries cached by older versions
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  for (const url of await sourceUrls(key, md5)) {
    let buf;
    try {
      const res = await fetch(url, { headers: { 'user-agent': USER_AGENT, accept: 'image/webp' } });
      if (!res.ok) continue;
      buf = await res.arrayBuffer();
    } catch (e) { continue; }                  // a timeout on one source still tries the next
    const head = String.fromCharCode(...new Uint8Array(buf, 0, Math.min(12, buf.byteLength)));
    if (!head.startsWith('RIFF') || head.slice(8) !== 'WEBP') continue;      // a missing card can be an HTML page with status 200: never pass that on as art
    const out = new Response(buf, { headers: { 'Content-Type': 'image/webp', 'Content-Length': String(buf.byteLength), 'Cache-Control': 'public, max-age=86400' } });
    waitUntil(cache.put(cacheKey, out.clone()));
    return out;
  }
  return new Response(null, { status: 404 });
}
