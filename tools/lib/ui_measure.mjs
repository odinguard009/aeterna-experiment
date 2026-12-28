// The pages, the screen sizes and the rules of the UI audit (tools/ui_audit.mjs, tests/unit/ui_layout_rules.test.mjs). SCREENS run inside the page.
export const VIEWPORTS = [
  { name: '360x640', w: 360, h: 640 }, { name: '390x844', w: 390, h: 844 }, { name: '412x915-XL', w: 412, h: 915, text: 'larger' }, { name: '768x1024', w: 768, h: 1024 }, { name: '844x390', w: 844, h: 390 },
  { name: '1280x720', w: 1280, h: 720 }, { name: '1920x1080-XL', w: 1920, h: 1080, text: 'larger' },
];
const board = `const G=()=>BS.G;const longOf=(t,n)=>Object.keys(BS.CARDS).filter(k=>BS.CARDS[k].type===t&&!BS.CARDS[k].token&&!BS.CARDS[k].legacy).sort((a,b)=>BS.CARDS[b].name.length-BS.CARDS[a].name.length).slice(0,n);
const fill=()=>{BS.testSetup();const g=G();g.active='player';BS.setStep(4);for(const q of [g.p.player,g.p.opponent]){q.spirits=longOf('Spirit',5).map((id,i)=>{const c=BS.mkInst(id);c.cores=3;c.exhausted=i===1;return c;});q.nexus=longOf('Nexus',3).map(id=>BS.mkInst(id));q.reserve.n=14;q.reserve.soul=true;q.void=12;q.count=12;q.trashCores.n=11;q.trash=longOf('Magic',12).map(id=>BS.mkInst(id));q.burst=BS.mkInst(longOf('Magic',1)[0]);}g.p.player.hand=longOf('Spirit',8).map(id=>BS.mkInst(id));BS.switchView('view-playmat');BS.render();};`;
const deck = `const K=Object.keys(BS.CARDS).filter(k=>BS.CARDS[k].type==='Spirit').sort((a,b)=>Math.max(...BS.CARDS[b].name.split(/[ -]/).map(x=>x.length))-Math.max(...BS.CARDS[a].name.split(/[ -]/).map(x=>x.length)))[0];const W='HeavenlyThunderContract';BS.SLOTS()[0].name=W;`;
const click = (a, v) => `{const e=[...document.querySelectorAll('[data-a="${a}"]${v == null ? '' : `[data-v="${v}"]`}')].find(x=>x.getBoundingClientRect().width);if(!e) throw new Error('no control ${a} ${v ?? ''}');e.click();}`;
const S = {
  home: `${deck}BS.switchView('view-lobby')`, play: `${deck}BS.switchView('view-play')`, decks: `${deck}BS.switchView('view-decks')`, library: `BS.switchView('view-library')`, learn: `BS.switchView('view-howto')`,
  'learn-done': `localStorage.setItem('x','1');BS.switchView('view-howto')`, settings: `BS.switchView('view-settings')`, profile: `BS.switchView('view-profile')`, builder: `BS.switchView('view-deckbuilder')`, online: `BS.switchView('view-online')`,
  card: `${deck}openCardPage(K)`, recipe: `openRecipe(PREBUILT.map((d,i)=>[d.name.length,i]).sort((a,b)=>b[0]-a[0])[0][1])`,
  auto: `${deck}openAutoBuild(K,'view-decks')`, 'auto-more': `${deck}openAutoBuild(K,'view-decks');AB.more=true;renderAutoBuild()`,
  'auto-result': `(async()=>{${deck}const F=Object.keys(BS.CARDS).find(k=>/HeavenlyThunderContract/.test(BS.CARDS[k].name))||K;openAutoBuild(F,'view-decks');AB.fmt='eternal';AB.key=F;await abBuild();const c=Object.assign({},AB.list[0]);AB.list.push(c);AB.at=1;AB.list[1].name='HeavenlyThunderContractor';renderAutoBuild();})()`,
  battle: `${board}fill()`, 'battle-zoom': `${board}fill();BS.openZoom(longOf('Spirit',1)[0])`, 'battle-log': `${board}fill();openLogModal()`,
  'win-choice': `${board}fill();BS.modal({title:'✨ '+BS.CARDS[longOf('Spirit',1)[0]].name,html:'Choose one of these effects. '.repeat(3),buttons:[{label:'Use the effect of '+BS.CARDS[longOf('Spirit',1)[0]].name,cls:'primary',value:1},{label:'Keep',cls:'cancel',value:0}],cards:longOf('Spirit',3)})&&0`,
  'win-pay': `${board}fill();BS.io.decide('player',{kind:'payment',card:longOf('Spirit',1)[0],cost:3,L:1})&&0`,
  'win-result': `${board}fill();BS.win('player','The opposing Life reached 0.')&&0`,
};
export const SCREENS = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, /** @type {any} */ (new Function(`return (${v.startsWith('(async') ? v : `(()=>{${v}})()`})`))]));

/** faults of the frozen Deck Builder (owner 2026-11-29: its look stays), seen and left as they are */
export const KNOWN = [/^SPILL builder .*\.ov > /, /^SPILL builder .*\.drow > \.st/, /^LAP builder #db-costs/];
/** runs inside the page: the rules */
export function measure() {
  const out = [], W = innerWidth, H = innerHeight, add = (rule, el, n) => out.push({ rule, what: nameOf(el), n });
  const nameOf = el => { const f = e => (e.id ? '#' + e.id : e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : e.tagName.toLowerCase()); const p = el.parentElement; return (p ? f(p) + ' > ' : '') + f(el) + ` "${(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28)}"`; };
  const modal = document.querySelector('.modal-overlay.active, #zoom-overlay.active'), root = modal || document.querySelector('.app-view.active') || document.body;
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return null; const s = getComputedStyle(e); return s.visibility === 'hidden' || Number(s.opacity) === 0 ? null : r; };
  const clipOf = e => { let p = e.parentElement; while (p && p !== document.body) { const s = getComputedStyle(p); if (/auto|scroll|hidden|clip/.test(s.overflowX + s.overflowY)) return p; p = p.parentElement; } return null; };
  const all = [...root.querySelectorAll('*')].filter(e => !e.closest('svg') && !e.closest('.cface,.sleeve,.ae-cv,#ae-fx,.cv,[hidden]')); const wide = e => { const s = getComputedStyle(e); return /auto|scroll/.test(s.overflowX); };
  const row = e => e.closest('[data-scroll],.row.scroll,.hscroll,.field-row-wrapper,.hand-area,.db-chips,#play-decks,#set-menu');
  for (const e of [root, document.scrollingElement, ...all]) if (e.scrollWidth > e.clientWidth + 1 && ((e === root && !/hidden|clip/.test(getComputedStyle(e).overflowX)) || e === document.scrollingElement || wide(e)) && !row(e) && !e.matches('input,select,textarea')) add('WIDE', e, `${e.scrollWidth} in ${e.clientWidth}`);
  const texts = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || e.closest('svg,.cface,#ae-fx,[hidden],option,script,style,.sr,.vh,.visually-hidden')) continue; const b = vis(e); if (!b) continue; const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) if (r.width > 1 && r.height > 1) texts.push({ e, r }); }
  const len = (v, L) => { v = String(v).trim(); let m; if ((m = v.match(/^calc\((.*)\)$/))) return len(m[1], L); if ((m = v.match(/^(.*\S)\s+([+-])\s+(\S.*)$/)) && !/^min/.test(v)) return len(m[1], L) + (m[2] === '-' ? -1 : 1) * len(m[3], L); if ((m = v.match(/^min\((.*)\)$/))) return Math.min(...m[1].split(',').map(x => len(x, L))); if (/^[\d.]+\s*\*/.test(v)) return NaN; return v.endsWith('%') ? L * parseFloat(v) / 100 : parseFloat(v); };
  const points = (cp, q) => cp.slice(8, -1).split(/,(?![^(]*\))/).map(z => { const [a, b] = z.trim().match(/(?:calc|min)\((?:[^()]|\([^()]*\))*\)|\S+/g) || []; return [len(a, q.width), len(b, q.height)]; });
  const slanted = new Map();
  for (const { e, r } of texts) {
    const c = clipOf(e), inRow = row(e); let gone = false, cut = false;
    for (let p = e; p && p !== root.parentElement; p = p.parentElement) { const s = getComputedStyle(p), q = p.getBoundingClientRect(); if (s.overflowX !== 'visible' && (r.left < q.left - 1.5 || r.right > q.right + 1.5)) { if (r.right < q.left || r.left > q.right) gone = true; if (s.textOverflow !== 'ellipsis' && !/auto|scroll/.test(s.overflowX)) cut = true; else if (s.textOverflow === 'ellipsis') gone = true; } if (s.overflowY !== 'visible' && (r.bottom <= q.top + 1 || r.top >= q.bottom - 1)) gone = true; }
    if (gone) continue; if (cut && !inRow) { add('CUT', e, ''); continue; }
    if (!inRow && (r.left < -1 || r.right > W + 1)) { add('OUT', e, `${Math.round(r.left)}..${Math.round(r.right)} of ${W}`); continue; }
    const box = e.closest('.card,.modal-box,.btn,.modal-btn,.tag,.stat-pill,.opt,.sbox,.chip,.set-card,.dk-tile,button'); if (box && !inRow) { const q = box.getBoundingClientRect(); if (r.left < q.left - 1.5 || r.right > q.right + 1.5 || (!/auto|scroll/.test(getComputedStyle(box).overflowY) && (r.top < q.top - 2 || r.bottom > q.bottom + 2))) { add('SPILL', e, `${Math.round(Math.max(q.left - r.left, r.right - q.right, q.top - r.top, r.bottom - q.bottom))} px out of ${nameOf(box).slice(0, 40)}`); continue; } }
    for (let p = e, k = 0; p && p !== root && k < 5; p = p.parentElement, k++) { let g = slanted.get(p); if (g === undefined) { g = null; for (const ps of ['', '::before']) { const cp = getComputedStyle(p, ps || null).clipPath; if (cp && cp.startsWith('polygon')) { g = cp; break; } } slanted.set(p, g); } if (!g || /auto|scroll/.test(getComputedStyle(p).overflowY)) continue;
      const q = p.getBoundingClientRect(), P = points(g, q).map(z => [z[0] + q.left, z[1] + q.top]);
      if (P.length < 4 || P.some(z => z.some(Number.isNaN))) break; const inside = (x, y) => { let ok = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) ok = !ok; return ok; };
      const y0 = r.top + r.height * .25, y1 = r.bottom - r.height * .25; if (![[r.left + 1, y0], [r.left + 1, y1], [r.right - 1, y0], [r.right - 1, y1]].every(z => inside(...z))) add('SPILL', e, 'over the slanted edge of ' + nameOf(p).slice(0, 40)); break; }
  }
  /* slanted boxes: the lean of the first long edge, and a square ground behind the shape */
  for (const e of all) { const r = vis(e); if (!r || r.height < 18 || row(e)) continue; const own = getComputedStyle(e); let cp = own.clipPath, ps = false; if (!cp.startsWith('polygon')) { cp = getComputedStyle(e, '::before').clipPath || ''; ps = true; if (!cp.startsWith('polygon') || getComputedStyle(e, '::before').content === 'none') continue; }
    const P = points(cp, r); if (P.length < 4 || P.some(z => z.some(Number.isNaN))) continue; const f = P[0], l = P[P.length - 1]; if (Math.abs(f[1]) > 1 || l[0] > 1 || f[0] < 3 || f[0] > r.width * .4 || e.closest('#view-deckbuilder,.pav,.av,.av-btn,.cf')) continue;   // diamonds, cores and avatars lean by design; the Deck Builder is frozen
    const deg = Math.atan2(f[0], l[1]) * 180 / Math.PI; if (Math.abs(deg - 15) > 2.5 && !(e.closest('#view-playmat') && Math.abs(deg - 45) < 3)) add('SLANT', e, `${deg.toFixed(1)} degrees, ${Math.round(r.height)} px high`);
    if (ps && (own.backgroundImage !== 'none' || !/rgba\(.*, 0\)|transparent/.test(own.backgroundColor))) add('BACK', e, 'square ground'); }
  const seen = e => { let r = vis(e); if (!r) return null; let q = { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll|hidden|clip/.test(s.overflowX + s.overflowY)) { const b = p.getBoundingClientRect(); q = { left: Math.max(q.left, b.left), right: Math.min(q.right, b.right), top: Math.max(q.top, b.top), bottom: Math.min(q.bottom, b.bottom) }; } } return q.right - q.left > 1 && q.bottom - q.top > 1 ? q : null; };
  /* controls on each other */
  const ctl = [...root.querySelectorAll('button,a[href],select,input')].filter(e => !row(e) && !e.closest('.cface,[hidden]')).map(e => ({ e, r: seen(e), f: (() => { let p = e; while (p && p !== document.body) { const s = getComputedStyle(p).position; if (s === 'fixed' || s === 'sticky') return p; p = p.parentElement; } return null; })() })).filter(x => x.r && x.r.bottom > 0 && x.r.top < H);
  for (let i = 0; i < ctl.length; i++) for (let j = i + 1; j < ctl.length; j++) { const a = ctl[i], b = ctl[j]; if (a.f !== b.f || a.e.contains(b.e) || b.e.contains(a.e)) continue; const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top), sl = 14; if (x > sl && y > 5) add('LAP', a.e, `${Math.round(x)}x${Math.round(y)} px on ${nameOf(b.e)}`); }
  return out;
}
