#!/usr/bin/env node
/* ---------------------------------------------------------------------
   CARD PICTURES ON OUR OWN DISK (docs/ai/card-image-download-plan.md, steps 1-5). Everything goes to card-images/, which git ignores: this tool never uploads.
     node tools/card_images.mjs list                      what is wanted, how much is here
     node tools/card_images.mjs get main|alt [SET ...]    download originals (main: official site, else the wiki file of card-art-fallback.json; alt: other versions, wiki file server)
     node tools/card_images.mjs encode [SET ...]          430 px WebP copies (a picture that is wider than high: 600 px), always made from the original
     node tools/card_images.mjs check                     every card has a picture or is on the missing list; sizes, doubles, strays
     node tools/card_images.mjs sheet OUT.png [SET|random]  contact sheet: picture above its card id and name
   One request at a time per source, at most 3 a second. It goes on where it stopped and ends at the first sign that a site does not want it.
   --------------------------------------------------------------------- */
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, appendFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceUrls } from '../functions/_card-files.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), DIR = process.env.CARD_IMAGES || join(ROOT, 'card-images');
const ORIG = join(DIR, 'orig'), OUT = join(DIR, 'web'), LOG = join(DIR, 'log.jsonl');
const UA = 'AeternaCardArtSync/1.0 (unofficial fan project; read-only)', GAP_MS = 340, WIDTH = 430, QUALITY = .75;
const json = f => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms)), sha1 = b => createHash('sha1').update(b).digest('hex');
export const setOf = id => id.replace(/-.*$/, '');
const md5 = s => createHash('md5').update(s).digest('hex'), NO_HOST = { main: '', alt: '' };      // never download from our own copy
const isImage = b => b.length > 1000 && ((b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') || (b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[1] === 0x50) || b.toString('latin1', 0, 3) === 'GIF');

/** Every wanted picture: { key: '<id>' | '<id>_v<N>', id, set, kind, urls, label } */
async function jobs() {
  const { loadEngine } = await import('../packages/engine/headless.mjs');
  const C = loadEngine({ sim: false, format: 'eternal', pool: 'all' }).CARDS, alt = json('data/index/art-variants.json'), L = [], name = {};
  const add = (id, nm) => { name[id] = nm; L.push({ key: id, id, set: setOf(id), kind: 'main', label: undefined }); };
  for (const id of Object.keys(C)) if (!C[id].token && !/^TRAIN-/.test(id)) { add(id, C[id].name); const b = C[id].rebirthTo; if (b && !C[b]?.token && !name[b] && /\dB$/.test(b)) add(b, C[id].name + ' (back)'); }
  for (const [id, vs] of Object.entries(alt)) vs.forEach((v, i) => L.push({ key: `${id}_v${i + 1}`, id, set: setOf(id), kind: 'alt', label: v[1] }));
  for (const j of L) j.urls = (await sourceUrls(j.key, md5, NO_HOST)).map(u => u.replace('?format=webp', ''));
  return { L, name };
}
const origOf = j => join(ORIG, j.set, j.key), webOf = j => join(OUT, j.set, j.key + '.webp');
const save = (f, b) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f + '.part', b); renameSync(f + '.part', f); };
const missing = () => { const M = new Map(); if (existsSync(LOG)) for (const l of readFileSync(LOG, 'utf8').split('\n')) if (l) { const r = JSON.parse(l); if (r.miss) M.set(r.key, r.miss); else M.delete(r.key); } return M; };

async function get(L) {
  const todo = L.filter(j => !existsSync(origOf(j))), gone = missing(); let ok = 0, miss = 0, last = 0; const t0 = Date.now();
  mkdirSync(DIR, { recursive: true }); console.log(`${todo.length} of ${L.length} to download`);
  for (const [n, j] of todo.entries()) {
    if (gone.get(j.key) === 'not there') continue;
    let why = 'not there';
    urls: for (const url of j.urls) for (let t = 1; t <= 3; t++) {
      await sleep(Math.max(0, last + GAP_MS - Date.now())); last = Date.now();
      let r, b = null;
      try { r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) }); b = Buffer.from(await r.arrayBuffer()); } catch (e) { why = 'network: ' + e.message; await sleep(2000 * t); continue; }
      if ([401, 403, 429, 503].includes(r.status)) { console.log(`STOP: ${new URL(url).host} answered ${r.status} for ${j.key}`); process.exitCode = 2; return; }
      if (r.ok && isImage(b)) { save(origOf(j), b); appendFileSync(LOG, JSON.stringify({ key: j.key, url, sha1: sha1(b), bytes: b.length, label: j.label }) + '\n'); why = ''; break urls; }
      why = 'not there'; if (r.status < 500) break; await sleep(2000 * t);
    }
    if (why) { miss++; appendFileSync(LOG, JSON.stringify({ key: j.key, miss: why }) + '\n'); } else ok++;
    if ((n + 1) % 200 === 0) console.log(`${n + 1}/${todo.length} ok ${ok} missing ${miss} ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  console.log(`done: ok ${ok}, missing ${miss}, ${Math.round((Date.now() - t0) / 1000)} s`);
}
async function browser(fn) {
  const { getBrowser, closeBrowser } = await import('../tests/unit/lib/game.mjs');
  try { return await fn(await (await (await getBrowser()).newContext()).newPage()); } finally { await closeBrowser(); }
}
async function encode(L) {
  const todo = L.filter(j => existsSync(origOf(j)) && !existsSync(webOf(j))); console.log(`${todo.length} to encode`); let bytes = 0, bad = 0;
  await browser(async p => {
    for (let i = 0; i < todo.length; i += 8) {
      const part = todo.slice(i, i + 8), src = part.map(j => readFileSync(origOf(j)).toString('base64'));
      const res = await p.evaluate(([src, W, Q]) => Promise.all(src.map(async s => {
        try {
          const im = await createImageBitmap(await (await fetch('data:application/octet-stream;base64,' + s)).blob()), w = Math.min(im.width > im.height ? 600 : W, im.width), h = Math.round(im.height * w / im.width), c = new OffscreenCanvas(w, h), x = c.getContext('2d');
          x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h);
          const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: Q })).arrayBuffer()); let t = ''; for (let k = 0; k < b.length; k += 8192) t += String.fromCharCode(...b.subarray(k, k + 8192));
          return { d: btoa(t), ow: im.width, oh: im.height };
        } catch (e) { return { err: String(e) }; }
      })), [src, WIDTH, QUALITY]);
      res.forEach((r, k) => { if (r.err) { bad++; console.log(part[k].key, r.err); } else { const b = Buffer.from(r.d, 'base64'); save(webOf(part[k]), b); bytes += b.length; appendFileSync(LOG, JSON.stringify({ key: part[k].key, w: r.ow, h: r.oh, web: b.length }) + '\n'); } });
      if (i && i % 1600 === 0) console.log(`${i}/${todo.length}`);
    }
  });
  console.log(`encoded ${todo.length - bad}, unreadable ${bad}, ${(bytes / 1048576).toFixed(1)} MB`);
}
function check({ L, name }) {
  const gone = missing(), info = {}; for (const l of readFileSync(LOG, 'utf8').split('\n')) if (l) { const r = JSON.parse(l); Object.assign(info[r.key] || (info[r.key] = {}), r); }
  const err = [], want = new Set(L.map(j => join(j.set, j.key + '.webp'))), by = new Map(); let bytes = 0, n = 0;
  for (const j of L) {
    const i = info[j.key] || {};
    if (!existsSync(webOf(j))) { if (!gone.has(j.key)) err.push(`${j.key}: neither a picture nor on the missing list`); continue; }
    n++; bytes += statSync(webOf(j)).size;
    if (i.url && !j.urls.includes(i.url)) err.push(`${j.key}: the list now names another file than the one downloaded (${i.url})`);      // the number of a version must never change its meaning
    if (j.kind === 'main' && i.w && !(i.h > i.w * 1.2 && i.h < i.w * 1.65)) err.push(`${j.key}: ${i.w}x${i.h} is not a card shape`);
    if (i.sha1) by.set(i.sha1, [...(by.get(i.sha1) || []), j]);
  }
  for (const S of by.values()) if (new Set(S.map(j => name[j.id])).size > 1) err.push(`one picture for different cards: ${S.map(j => j.key).join(' ')}`);
  if (existsSync(OUT)) for (const s of readdirSync(OUT)) for (const f of readdirSync(join(OUT, s))) if (!want.has(join(s, f))) err.push('not wanted: ' + s + '/' + f);
  const miss = L.filter(j => gone.has(j.key)); writeFileSync(join(DIR, 'missing.txt'), miss.map(j => `${j.key}\t${j.kind}\t${name[j.id] || ''}\t${gone.get(j.key)}`).join('\n') + '\n');
  writeFileSync(join(DIR, 'manifest.jsonl'), L.filter(j => existsSync(webOf(j))).map(j => { const i = info[j.key] || {}; return JSON.stringify({ file: `${j.set}/${j.key}.webp`, id: j.id, kind: j.kind, label: j.label, src: i.url, sha1: i.sha1, w: i.w, h: i.h, bytes: statSync(webOf(j)).size }); }).join('\n') + '\n');
  console.log(`${n} of ${L.length} pictures, ${(bytes / 1048576).toFixed(0)} MB; missing main ${miss.filter(j => j.kind === 'main').length}, alt ${miss.filter(j => j.kind === 'alt').length}; findings ${err.length}`); err.slice(0, 60).forEach(e => console.log(' ', e));
  if (err.length) process.exitCode = 1;
}
async function sheet({ L, name }, out, pick = 'random') {
  let S = L.filter(j => existsSync(webOf(j))); if (pick !== 'random') S = S.filter(j => j.set === pick);
  if (S.length > 60) { const k = S.length / 60; S = Array.from({ length: 60 }, (_, i) => S[Math.floor((i + .5) * k)]); }      // evenly spread
  await browser(async p => {
    await p.setViewportSize({ width: 1800, height: 1000 });
    await p.setContent(`<body style="margin:8px;display:grid;grid-template-columns:repeat(12,1fr);gap:6px;font:11px sans-serif">${S.map(j => `<div><img src="data:image/webp;base64,${readFileSync(webOf(j)).toString('base64')}" style="width:100%"><b>${j.key}</b><br>${String(name[j.id] || '').replace(/</g, '&lt;')}</div>`).join('')}`);
    await p.screenshot({ path: out, fullPage: true });
  });
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, ...a] = process.argv.slice(2), J = await jobs(), sets = L => (a.length ? L.filter(j => a.includes(j.set)) : L);
  if (cmd === 'get') { const kind = a.shift(); if (!['main', 'alt'].includes(kind)) throw new Error('get main|alt'); await get(sets(J.L.filter(j => j.kind === kind))); }
  else if (cmd === 'encode') await encode(sets(J.L));
  else if (cmd === 'check') check(J);
  else if (cmd === 'sheet') await sheet(J, a[0], a[1]);
  else for (const k of ['main', 'alt']) { const L = J.L.filter(j => j.kind === k); console.log(k, L.length, 'wanted,', L.filter(j => existsSync(origOf(j))).length, 'originals,', L.filter(j => existsSync(webOf(j))).length, 'web copies'); }
  process.exit();
}
