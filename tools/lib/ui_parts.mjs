// Fingerprint of every named part of the page (owner 2026-12-28: "each part has its own key, so a change elsewhere leaves the old parts as they are").
// A part is an element with an id, or the first of each kind of panel / button in its parent. Its print is its size, its distance to the part before it
// (not to the page: a panel that grows does not report everything below it) and the styles that make its look. Baseline: tests/visual/parts.json.
import { SCREENS } from './ui_measure.mjs';
export const PART_VIEWS = [{ name: '390x844', w: 390, h: 844 }, { name: '768x1024', w: 768, h: 1024 }, { name: '1280x720', w: 1280, h: 720 }];
/* a font in which every character is half as wide as it is high: letters of Windows and Linux differ by some percent, so lines broke elsewhere and parts seemed to move (2026-12-28). geometricPrecision: Linux otherwise rounds each letter to whole pixels (6.5 -> 6), Windows does not */
const EVEN = 'AAEAAAAKAIAAAwAgT1MvMkWXQ8EAAAEoAAAAYGNtYXAAH7kUAAABkAAAAGRnbHlmERARDgAAAfwAAAA0aGVhZC+5ESIAAACsAAAANmhoZWEFegE4AAAA5AAAACRobXR4AjAAPAAAAYgAAAAGbG9jYQAaAA0AAAH0AAAABm1heHAABAAGAAABCAAAACBuYW1lXkZNewAAAjAAAABXcG9zdABIAAAAAAKIAAAAJgABAAAAAQAAy+u/ol8PPPUAAwPoAAAAAOdXZycAAAAA51dnJwA8AAABuAH0AAAAAwACAAAAAAAAAAEAAAOE/wYAAAH0ADwAPAG4AAEAAAAAAAAAAAAAAAAAAAABAAEAAAACAAQAAQAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAwH0AZAABQAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAPz8/PwAAACD//wOE/wYAAAOEAPoAAAAAAAAAAAAAAAAAAAAgAAAB9AA8ADwAAAAAAAMAAAADAAAAHAADAAEAAAAcAAMACgAAADwABAAgAAAABAAEAAEAAAAg//8AAAAg////4QABAAAAAAANAAAAAAAoAAAAAAAAAAIAAAAgAADX/wAAAAEAAOAAAAH//wAAAAEAAAANABoAAAABADwAAAG4AfQAAwAAMxEhETwBfAH0/gwAAAEAPAAAAbgB9AADAAAzESERPAF8AfT+DAAAAAAEADYAAQAAAAAAAQAEAAAAAQAAAAAAAgAHAAQAAwABBAkAAQAIAAsAAwABBAkAAgAOABNFdmVuUmVndWxhcgBFAHYAZQBuAFIAZQBnAHUAbABhAHIAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAEQAAA==';
export const BASE = 'tests/visual/parts.json';
/** runs inside the page */
export function parts() {
  const out = {}, modal = document.querySelector('.modal-overlay.active, #zoom-overlay.active'), root = modal || document.body, keys = new Map(), last = new Map();
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width < 1 || r.height < 1 || s.visibility === 'hidden' || s.display === 'inline' ? null : r; };
  const KIND = '.card,.btn,.modal-box,.modal-btn,.opt,.sbox,.dbox,.arto,.flv,.band,.tag,.chip,.seg,.set-card,.setrow,.pop,.dtile,.tile2,.stepc,.kpi,.stat-pill,.slot,.fslot,.tcg-card,.ae-phead,.pl-deck,.rs-tile,h1,h2,h3,nav,header,footer,table,input,select';
  const round = v => Math.round(v), shape = c => (/^polygon\(50% 0[^,]*, 100% 50%, 50% 100%, 0[^,]* 50%\)$/.test(c || '') ? 'diamond' : c && c.startsWith('polygon') ? 'cut' + c.split(',').length : c === 'none' ? '' : c);
  for (const e of root.querySelectorAll('*')) {
    if (e.closest('svg,.cface,.sleeve,#ae-fx,#ae-idle,#ae-wx,.cv,[hidden],canvas,option,.ab-row') || !(/^[a-z][a-z-]*$/i.test(e.id) || e.matches(KIND))) continue; const r = vis(e); if (!r) continue;
    let p = e.parentElement; while (p && !keys.has(p)) p = p.parentElement; const pk = p ? keys.get(p) : '', kind = [...e.classList].filter(c => !/^(on|active|sel|cur|open|out|tall|done|playable|pickable|exhausted)$|\d/.test(c)).slice(0, 3).join('.');
    const k = /^[a-z][a-z-]*$/i.test(e.id) ? '#' + e.id : `${pk.replace(/^.*(?=#)/, '')}>${e.tagName.toLowerCase()}${kind ? '.' + kind : ''}`; if (out[k]) continue; keys.set(e, k);
    const s = getComputedStyle(e), b = getComputedStyle(e, '::before'), q = p ? p.getBoundingClientRect() : { left: 0, top: 0 }, o = last.get(p), flow = o && r.top >= o.bottom - 1; last.set(p, r);
    out[k] = [round(r.width), round(r.height), round(r.left - q.left), round(r.top - (flow ? o.bottom : q.top)), [s.display, s.fontSize, s.fontWeight, s.color, s.backgroundColor, s.backgroundImage === 'none' ? '' : 'img', s.padding, s.borderWidth, s.borderRadius, shape(s.clipPath), shape(b.clipPath), s.opacity].join('|')];
  }
  return out;
}
/** page: a fresh game page; gives { screen: { part: print } } */
export async function readParts(page, only) {
  const all = {};
  for (const [n, act] of Object.entries(SCREENS)) { if (only && !only.includes(n)) continue;
    await page.evaluate(() => { BS.closeModal(null); document.querySelectorAll('.modal-overlay.active,#zoom-overlay.active').forEach(e => e.classList.remove('active')); }); await page.evaluate(act); await page.waitForTimeout(350); await page.evaluate(() => { window.scrollTo(0, 0); });
    all[n] = await page.evaluate(parts); }
  return all;
}
/** a page with a fixed clock and time zone, so every computer shows the same card of the day and no movement */
export async function partsPage(browser, v, url) {
  const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, isMobile: v.w < 700, hasTouch: v.w < 700, reducedMotion: 'reduce', timezoneId: 'UTC', locale: 'en-US' }), page = await ctx.newPage(); await page.clock.setFixedTime(new Date('2026-12-28T10:00:00Z'));
  await page.addInitScript(() => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; }); await page.goto(url); await page.waitForFunction(() => !!window.BS); await page.evaluate(() => { BS.closeModal(null); });
  await page.addStyleTag({ content: `@font-face{font-family:Even;font-weight:1 1000;src:url(data:font/ttf;base64,${EVEN})}*,*::before,*::after{animation:none!important;transition:none!important;font-family:Even!important;font-synthesis:none!important;text-rendering:geometricPrecision!important}` }); if (!await page.evaluate(() => document.fonts.load('16px Even', 'aÉ★日').then(l => l.length > 0))) throw new Error('the measuring font did not load'); return { ctx, page };
}
const STYLE = ['display', 'font size', 'font weight', 'text colour', 'background', 'background picture', 'padding', 'border', 'corner radius', 'shape', 'panel shape', 'opacity'];
/** what is different, one line per part. A few pixels may differ between systems. */
export function compareParts(a, b) {
  const bad = [], near = (x, y) => Math.abs(x - y) <= Math.max(3, Math.abs(x) * .03);
  for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) { const p = a && a[k], q = b && b[k]; if (!p || !q) { bad.push(`${k}: ${p ? 'gone' : 'new'}`); continue; } const L = [];
    ['width', 'height', 'left', 'distance above'].forEach((n, i) => { if (!near(p[i], q[i])) L.push(`${n} ${p[i]} -> ${q[i]}`); }); const s = p[4].split('|'), t = q[4].split('|'); s.forEach((v, i) => { if (v !== t[i]) L.push(`${STYLE[i]} ${v || 'none'} -> ${t[i] || 'none'}`); }); if (L.length) bad.push(`${k}: ${L.join(', ')}`); }
  return bad;
}
