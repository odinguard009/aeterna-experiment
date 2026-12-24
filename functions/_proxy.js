/* ONLINE PROXY (Cloudflare Pages Function, 2026-12-24). The game stays on this site; /api/* and /ws go to the match server named by the Pages variable
   AETERNA_SERVER (for example https://aeterna-server.onrender.com). One address for the player means the login cookie is first-party and saved decks
   stay where they are. Without the variable, online play answers "not open". A WebSocket upgrade passes through fetch() like any other request. */
export async function toServer({ request, env }) {
  if (!env.AETERNA_SERVER) return new Response(JSON.stringify({ ok: false, error: 'online play is not open yet' }), { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  const from = new URL(request.url), to = new URL(from.pathname + from.search, env.AETERNA_SERVER);
  const req = new Request(to, request);
  req.headers.set('x-aeterna-ip', request.headers.get('CF-Connecting-IP') || '');      // the server limits rooms per person; always overwritten, so a browser cannot choose it
  return fetch(req, { redirect: 'manual' });      // manual: the sign-in redirects belong to the browser
}
