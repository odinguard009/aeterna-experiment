/* ---------------------------------------------------------------------
   CARD IMAGE MIRROR (v0.112.0, official source v0.114.0)

   Serves official Battle Spirits card art from a local mirror directory, proxying the official
   battlespirits.com card database on demand (the first request for a card pays one upstream fetch).
   The mirror dir is a git-ignored build artifact; a card the official site lacks is a 404 and the
   client falls back to its text/colour placeholder.

   Route: GET /assets/card-images/<card-id>   (card-id = a card's `id`, e.g. BS76-001)

   Sources and their order: functions/_card-files.js, shared with the Cloudflare Pages Function.
   The offline single-file game never imports this module; it only runs inside the online server.
   --------------------------------------------------------------------- */
import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync, unlinkSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { KEY_RE, sourceUrls } from '../../../functions/_card-files.js';

const USER_AGENT = 'AeternaCardArtSync/1.0 (unofficial fan project; read-only)';
const PREFIX = '/assets/card-images/';
const md5 = s => createHash('md5').update(s).digest('hex');
const isWebp = (buf) => buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';

/**
 * @param {{ mirrorDir: string, fetchImpl?: typeof fetch, timeoutMs?: number }} deps
 * @returns an async `(req, res, pathname) => Promise<boolean>` HTTP handler (true when it handled the path).
 */
export function cardImageRoute({ mirrorDir, fetchImpl = globalThis.fetch, timeoutMs = 30_000 } = {}) {
  const dir = resolve(mirrorDir);
  try {                          // art cached by the old 10THX -> X mapping is another card: drop it once (marker file)
    const mark = join(dir, '.fixed-10thx');
    if (existsSync(dir) && !existsSync(mark)) {
      for (const f of readdirSync(dir)) if (/10THX/.test(f)) { try { unlinkSync(join(dir, f)); } catch (e) { /* gone */ } }
      writeFileSync(mark, '1');
    }
  } catch (e) { /* read-only mirror: the stale files stay */ }
  const inflight = new Map();   // card id -> Promise<Buffer|null>, dedupes concurrent first requests

  async function download(id) {
    for (const url of await sourceUrls(id, md5)) { const buf = await downloadOne(id, url).catch(() => null); if (buf) return buf; }      // a timeout on one source still tries the next
    return null;
  }

  async function downloadOne(id, url) {
    const res = await fetchImpl(url, { headers: { 'user-agent': USER_AGENT, accept: 'image/webp' }, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    // The official site answers a missing card with an HTTP 200 HTML page (its 404 page). Refuse any
    // non-image answer before it is cached as a .webp file; otherwise the browser gets HTML and shows
    // no art (the 2026-11-01 "some cards have no picture" report).
    const type = res.headers && typeof res.headers.get === 'function' ? (res.headers.get('content-type') || '') : '';
    if (type && !/^image\//i.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length || !isWebp(buf)) return null;
    mkdirSync(dir, { recursive: true, mode: 0o755 });
    const tmp = join(dir, `.${id}.webp.partial`);          // atomic write so a crash never leaves a half file
    writeFileSync(tmp, buf, { mode: 0o644 });
    renameSync(tmp, join(dir, `${id}.webp`));
    return buf;
  }

  async function getBytes(id) {
    const target = join(dir, `${id}.webp`);
    if (existsSync(target)) {
      const cached = readFileSync(target);
      if (isWebp(cached)) return cached;             // older builds cached the official HTML 200 page here
      try { unlinkSync(target); } catch (e) { /* a concurrent request may have removed it */ }
    }
    if (inflight.has(id)) return inflight.get(id);
    const p = download(id).catch(() => null);
    inflight.set(id, p);
    p.finally(() => { if (inflight.get(id) === p) inflight.delete(id); });
    return p;
  }

  return async function handler(req, res, pathname) {
    if (!pathname.startsWith(PREFIX)) return false;
    const m = (req.method || 'GET').toUpperCase();
    if (m !== 'GET') { res.writeHead(405, { Allow: 'GET' }); res.end(); return true; }
    let raw;
    try { raw = decodeURIComponent(pathname.slice(PREFIX.length)); }
    catch (e) { res.writeHead(400); res.end(); return true; }
    // Card ids are letters/digits/hyphens; anything else (separators, leading dot, an extension) is refused.
    if (!raw || !KEY_RE.test(raw)) {
      res.writeHead(404); res.end(); return true;
    }
    const bytes = await getBytes(raw);
    if (!bytes) { res.writeHead(404); res.end(); return true; }
    res.writeHead(200, {
      'Content-Type': 'image/webp',
      'Content-Length': bytes.length,
      'Cache-Control': 'public, max-age=86400',
    });
    res.end(bytes);
    return true;
  };
}
