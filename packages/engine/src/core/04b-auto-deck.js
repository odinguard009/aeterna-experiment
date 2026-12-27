/* ---------------------------------------------------------------------
   AUTO DECK  (owner 2026-12-26: "Auto Build"): the deck that fits one Key Card and the player's wishes.
   Pure: reads CARDS and PREBUILT, no page access, the same input gives the same deck.
   How: every legal card gets ties to the others (quoted names and families in the texts, shared families, official recipes),
   a value for its job (the play style weighs it) and hard needs (Advent source, Manifest target, Brave condition). A deck is
   filled greedily and improved by swaps against one total score. docs/ai/auto-deck.md
   --------------------------------------------------------------------- */
const AD_ROLES = {
  removal: /^(DESTROY(?!_(OWN|SELF|NEXUS))|BOUNCE|OPP_CORES|BP_MINUS|CURSE|TARGET_OPP|DEPLETE|SEND_REMOVED|RETURN_OPP|OPP_LV)/,
  stop: /^(EXHAUST_OPP|HEAVY_EXHAUST|EXHAUST_ALL_OPP|CANT_|SEAL|NO_REFRESH|NEXUS_LOCK|END_BATTLE_NOW|END_ATTACK|LIFE_GUARD|LIFE_SHIELD|LIFE_CAP|LIFE_LOCK|OPP_NO_|NO_BURST|OPP_DISCARD|OPP_REMOVE_HAND|DISCARD_OPP_BURST)/,
  draw: /^(DRAW|REVEAL_(?!DISCARD)[PADS]|LOOT|RETURN_TRASH|BRILLIANCE|SHOW_UP|TRASH_SELF_TO_HAND|MAGIC_TO_HAND|DECK_)/,
  core: /^(VOID_TO_(?!LIFE)|CORE_TO|TRASH_CORES_TO|TRASH_TO_RESERVE|COUNTER$|ORACLE_CORE|AWAKEN)/,
  life: /^(VOID_TO_LIFE|RESERVE_TO_LIFE|OWN_CORE_TO_LIFE|LIFE_CORE_SHIELD)/,
  rush: /^(REFRESH(?!_NEXUS)|BP_(TARGET|PLUS)|UNBLOCKABLE|CANT_BE_BLOCKED|SYMBOL_(PLUS|TARGET)|LIFE_TO_RESERVE|OPP_LIFE|ASSAULT|ULTRA_CLASH|ATTACK_SPIRIT|EXTRA_)/,
  tempo: /^(SUMMON_|DEPLOY_|FORM_CHANGE|SEND_TOKEN|USE_FLASH|ACTIVATE_|MIRAGE_SET|SET_BURST|SOUL_SUMMON)/,
  mill: /^(CRUSH|MILL_OPP|RUMBLE)/,
};
const AD_FLAGS = { UNAFFECTED: 'stop', IMMORTALITY: 'stop', BLOCK_EXHAUSTED: 'stop', NO_ATTACK_LIFE: 'stop', LIFE_CAP_EACH: 'stop', EXTRA_SYMBOL: 'rush', MUST_BLOCK: 'rush', UNBLOCKABLE_LOW: 'rush', CHARGE: 'removal', SUMMON_DISCOUNT: 'tempo', FREE_REDUCTION: 'tempo', EXTRA_REDUCTION: 'tempo', SUMMON_SYMBOL: 'tempo', DRAW_PLUS: 'draw' };
/* the play styles: what each job is worth, and how far the cost curve and the kinds of card move */
const AD_STYLES = {
  balanced: { label: 'Balanced', hint: 'A bit of everything, the way official decks are built.', w: {} },
  fast: { label: 'Fast Attack', hint: 'Cheap Spirits, extra attacks, reduce Life early.', w: { rush: 1.1, tempo: .7, core: .3, removal: -.2, life: -.6 }, curve: -1.1, bpc: .5, shape: { S: 2, N: -1, M: -1 } },
  control: { label: 'Control', hint: 'Remove and stop opposing cards, then win with big Spirits.', w: { removal: 1, stop: .8, draw: .4, rush: -.5 }, curve: .3, shape: { S: -3, M: 3 } },
  defence: { label: 'Defence', hint: 'Protect your Life and outlast the opponent.', w: { stop: 1.1, life: 1.4, core: .3, rush: -.6 }, curve: .1, shape: { S: -2, N: 1, M: 1 } },
  big: { label: 'Big Spirits', hint: 'Gather cores and summon the strongest cards.', w: { core: 1, tempo: .6, rush: -.1 }, curve: 1.2, shape: { S: 0, N: 1, M: -1 } },
  mill: { label: 'Deck Out', hint: 'Discard the opposing deck until none is left.', w: { mill: 2.4, stop: .5, draw: .2 }, curve: .2, shape: {} },
};
const AD_KIND = { Spirit: 'S', Ultimate: 'S', Nexus: 'N', Magic: 'M', Brave: 'B' };
const AD_PREFS = () => ({ style: 'balanced', colors: 'auto', families: [], magic: 0, nexus: 0, brave: 0, curve: 0, recipe: 0, size: 40, lock: {}, ban: [], partial: false });
/** a wish list from outside (saved settings, a dialog) with every unknown value replaced by its default */
function adPrefs(p) {
  /** @type {any} */ const o = AD_PREFS();
  const q = p && typeof p === 'object' ? p : {}, tri = v => (v === 1 || v === -1 ? v : 0);
  if (AD_STYLES[q.style]) o.style = q.style;
  if (q.colors === 'mono') o.colors = 'mono'; else if (Array.isArray(q.colors)) { const L = COLORS.filter(c => q.colors.includes(c)); if (L.length) o.colors = L; }
  if (Array.isArray(q.families)) o.families = q.families.filter(f => typeof f === 'string' && f).slice(0, 4);
  for (const k of ['magic', 'nexus', 'brave', 'curve', 'recipe']) o[k] = tri(q[k]);
  if (Number.isInteger(q.size) && q.size >= 40 && q.size <= 60) o.size = q.size;
  for (const [id, n] of Object.entries(q.lock || {})) if (CARDS[id] && Number(n) >= 1) o.lock[id] = Math.min(3, Math.floor(Number(n)));
  if (Array.isArray(q.ban)) o.ban = q.ban.filter(id => typeof id === 'string');
  o.partial = q.partial === true; return o;
}

let AD_CACHE = { ver: -1, f: new Map() };
/** what the builder knows of one card (kept until the set of cards changes) */
function adFeat(id) {
  if (AD_CACHE.ver !== CARDS_VER) AD_CACHE = { ver: CARDS_VER, f: new Map() };
  const have = AD_CACHE.f.get(id); if (have) return have;
  const c = CARDS[id], roles = {}, seen = new Set(); if (!c || c.token) return null;
  const walk = o => {
    if (!o || typeof o !== 'object') return;
    if (typeof o.do === 'string' && !seen.has(o.do)) { seen.add(o.do); for (const r in AD_ROLES) if (AD_ROLES[r].test(o.do)) { roles[r] = (roles[r] || 0) + 1; break; } }
    if (typeof o.flag === 'string' && AD_FLAGS[o.flag] && o.to !== 'opp' && !seen.has(o.flag)) { seen.add(o.flag); roles[AD_FLAGS[o.flag]] = (roles[AD_FLAGS[o.flag]] || 0) + 1; }
    for (const k in o) if (typeof o[k] === 'object') walk(o[k]);
  };
  walk(c.effects); walk(c.magic); walk(c.burst);
  if (c.magic && c.magic.effect && c.magic.effect !== 'ACTIONS' && !Object.keys(roles).length) roles.removal = 1;
  const text = String(c.desc || '').replace(/[“”]/g, '"'), refs = new Set();
  for (const s of text.split(/(?<=[.\n])\s*/)) for (const m of s.matchAll(/"([^"]{2,40})"/g)) if (!new RegExp('opposing (?:[\\w-]+ )*"' + m[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(s)) refs.add(m[1]);
  const arr = v => (v == null ? [] : [].concat(v)), needs = [];      // hard needs: {any: [names / families], costGe, least}
  const ca = c.contractAdvent; if (ca) needs.push({ why: 'advent', any: arr(ca.family).concat(arr(ca.name)).filter(x => x !== '*'), costGe: ca.costGe || 0, form: true, least: 6 });
  if (c.manifest) needs.push({ why: 'manifest', any: arr(c.manifest.name), least: 3 });
  if (c.mirageNexus && c.mirageNexus.name) needs.push({ why: 'mirage', any: arr(c.mirageNexus.name), least: 2 });
  const bo = c.brave && c.brave.on ? c.brave.on.filter(m => m.t !== 'N') : c.brave ? [{ fam: arr(c.brave.family), costGe: c.brave.costGe }] : [];
  if (bo.length && bo.every(m => (m.fam && m.fam.length) || m.costGe || m.name)) needs.push({ why: 'brave', any: bo.flatMap(m => arr(m.fam).concat(arr(m.name))), colors: arr(c.brave.colors), costGe: Math.min(...bo.map(m => m.costGe || 0)), form: true, least: 9 });
  const ctl = c.summonIf && c.summonIf.ctrl; if (ctl) needs.push({ why: 'summon', any: arr(ctl.family), colors: arr(ctl.colors), form: ctl.type !== 'Nexus', least: 9 });
  const cnt = Math.max(ca ? ca.counterGe || 0 : 0, c.manifest ? c.manifest.counterGe || 0 : 0, c.overCount ? c.overCount.count || 0 : 0); if (cnt > 1) needs.push({ why: 'counter', any: [], counter: true, least: 8 });      // Count N or more: cards that raise it
  const bp = c.levels && c.levels.length ? Math.max(...c.levels.map(l => l.bp || 0)) : 0;
  const f = { id, c, kind: AD_KIND[c.type] || 'S', cols: c.colors && c.colors.length ? c.colors : [c.symbol], fam: new Set(c.families || []), refs: [...refs], roles, needs, bp, ex: !!c.exSymbols, tr: !!c.trueRelease,
    main: null, red: Object.entries(c.reduction || {}), counts: !!c.contract || seen.has('COUNTER') };
  AD_CACHE.f.set(id, f); return f;
}
/** does card f answer the quoted word w of another card: its family, its (part of the) name, a keyword */
const adHas = (f, w) => f.fam.has(w) || f.c.name.includes(w) || !!(f.c.alsoNamed && f.c.alsoNamed.name === w);
const adMeets = (f, n) => (!n.counter || f.counts) && (!n.form || f.kind === 'S') && (!n.costGe || f.c.cost >= n.costGe) && (!(n.colors && n.colors.length) || n.colors.some(x => f.cols.includes(x))) && (!n.any.length || n.any.some(w => adHas(f, w)));
/** the ids of a format without opening the others (the pack opens a card on its first read) */
function adLegalIds(format) {
  const raw = new Map(BUILTIN_PACK.map(o => [o && o.id, o]));
  return Object.keys(CARDS).filter(id => format !== 'standard' || !raw.has(id) || STANDARD_BLOCKS.includes(String(raw.get(id).block || '').toUpperCase()));
}
/** the cards a deck of this format may use; a generator, so that a page can stop between two parts (yields 0..1) */
function* adPoolSteps(format, partial) {
  const ids = adLegalIds(format), out = [], shut = new Set(partial ? [] : BUILTIN_PACK.filter(o => o && o.fxComplete === false).map(o => o.id));      // an unfinished card of the pack is known without opening it
  for (let i = 0; i < ids.length; i++) {
    if (i % 60 === 59) yield i / ids.length;
    if (shut.has(ids[i]) && (Object.getOwnPropertyDescriptor(CARDS, ids[i]) || {}).get) continue;
    const c = CARDS[ids[i]]; if (!c || c.token || /^TRAIN/.test(ids[i]) || (c.partial && !partial) || legalityOf(ids[i], format) || maxCopies(ids[i], format) < 1) continue;
    out.push(adFeat(ids[i]));
  }
  return out;
}
/** official recipes as proof that cards work together (hidden test decks never count; an Eternal starter counts less: its copies are approximated) */
function adRecipes(format, skip) {
  return PREBUILT.filter(d => !d.hidden && prebuiltFmt(d) === format && !(skip || []).includes(d.id)).map(d => ({ d, w: format === 'standard' ? 1 : .4, cards: d.cards }));
}
function adRand(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* what the parts of the score weigh against each other (measured with tools/auto_deck_bench.mjs, docs/reports/auto-deck-bench.md) */
const AD_W = { own: 1, key: 1, tie: 1.2, recipe: 1.5, ref: 1, shape: 1, curve: 3, copies: 1, cheap: 10, cheapN: 13, mid: 3.9, midE: 3.4, oldE: 1, lvc: .15, stop: .2, rush: -.15 };
/** key: the Key Card. o: {format, prefs, seed, avoid: earlier decks to differ from, pool (adPoolSteps), skip: recipe ids not to learn from (bench)}
 *  -> {cards, key, name, why: {id: [text]}, notes: [text], bars: {attack, defence, removal, draw, cores, speed}, ok} or {error} */
function autoDeck(key, o = {}) { const it = autoDeckSteps(key, o); let s = it.next(); while (!s.done) s = it.next(); return s.value; }
/** the same work with pauses, so that a slow phone can draw in between (yields 0..1) */
function* autoDeckSteps(key, o = {}) {
  const format = o.format === 'eternal' ? 'eternal' : o.format === 'standard' ? 'standard' : FORMAT, pf = adPrefs(o.prefs), notes = [], K = adFeat(key);
  if (!K) return { error: 'Choose a Key Card first.' };
  const bad = legalityOf(key, format); if (bad) return { error: `${K.c.name} can't be used in ${fmtName(format)}: ${bad}.` };
  let pool = o.pool; if (!pool) { const it = adPoolSteps(format, pf.partial); let s = it.next(); while (!s.done) s = it.next(); pool = s.value; }
  const ban = new Set(pf.ban), rnd = adRand((o.seed || 1) * 7919 + 13), cap = f => Math.min(3, maxCopies(f.id, format));
  const lockIds = Object.keys(pf.lock).filter(id => !legalityOf(id, format)); for (const id of Object.keys(pf.lock)) if (!lockIds.includes(id)) notes.push(`${CARDS[id].name} is not legal in ${fmtName(format)}: left out.`);
  if (K.c.partial) notes.push('A part of the Key Card\'s effect does not run in Aeterna yet.');
  const wantFam = pf.families, fixed = new Map([[key, Math.min(cap(K), pf.lock[key] || 3)]]); let conId = K.c.contract ? key : null;
  for (const id of lockIds) {
    const f = adFeat(id); if (fixed.has(id)) continue;
    const same = [...fixed.keys()].filter(x => CARDS[x].name === f.c.name).reduce((s, x) => s + fixed.get(x), 0), n = Math.min(cap(f), pf.lock[id], 3 - same);
    if (f.c.contract && conId && conId !== id) { notes.push(`${f.c.name}: only one kind of Contract card is allowed.`); continue; }
    if (n < 1) { notes.push(`${f.c.name}: no more copies of this name fit.`); continue; }
    if (f.c.contract) conId = id; fixed.set(id, n);
  }
  /* colours */
  const base = pf.colors === 'auto' || pf.colors === 'mono' ? K.cols : [...new Set(K.cols.concat(pf.colors))], hardCol = pf.colors !== 'auto';
  const colOK = f => f.cols.some(c => base.includes(c)) || f.cols.every(c => !COLORS.includes(c));
  /* families: rare ones say more than common ones */
  const famN = {}; for (const f of pool) for (const x of f.fam) famN[x] = (famN[x] || 0) + 1;
  const idf = x => Math.max(.35, Math.min(1.3, 1.65 - .22 * Math.log2((famN[x] || 1) / 3 + 1)));
  /* recipes */
  const R = adRecipes(format, o.skip), inR = {}; R.forEach((r, i) => { for (const id in r.cards) (inR[id] = inR[id] || []).push(i); });
  const W = Object.assign({}, AD_W, o.w), recW = pf.recipe === 1 ? 1.7 : pf.recipe === -1 ? .25 : 1;
  const both = (a, b) => { const A = inR[a], B = inR[b]; if (!A || !B) return 0; let s = 0; for (const i of A) if (B.includes(i)) s += R[i].w; return s / Math.sqrt(A.length * B.length); };
  const refHit = (a, b) => { let s = 0; for (const w of a.refs) if (adHas(b, w)) s += b.fam.has(w) ? .8 * idf(w) + .25 : 1.25; return Math.min(1.9, s); };
  const needHit = (a, b) => (a.needs.some(n => n.any.length && adMeets(b, n)) ? 1 : 0);
  const famHit = (a, b) => { let s = 0; for (const x of a.fam) if (b.fam.has(x)) s += .55 * idf(x); return Math.min(1, s); };
  const tie = (a, b) => refHit(a, b) + refHit(b, a) + needHit(a, b) + needHit(b, a) + famHit(a, b) + W.recipe * recW * both(a.id, b.id);
  /* what a card is worth by itself in this style */
  const st = AD_STYLES[pf.style], older = new Map(); for (const d of o.avoid || []) for (const id in d) older.set(id, (older.get(id) || 0) + 1);
  const own = (f, tied) => {
    let v = 0; for (const r in f.roles) v += Math.min(1.3, .5 + .2 * f.roles[r]) * (.55 + (r === 'stop' ? W.stop : r === 'rush' ? W.rush : 0) + ((st.w || {})[r] || 0));
    v = Math.min(v, 3.6);
    if (f.kind === 'S') v += (f.bp / 1000 / Math.max(2, f.c.cost) - 1.5) * (.16 + (st.bpc || 0) * .2) - W.lvc * Math.max(0, (f.c.levels[1] ? f.c.levels[1].cores : 0) - 2);
    const off = f.cols.some(c => base.includes(c)) ? 0 : 1; v -= off * (tied > .8 ? 1.2 : 3);
    let miss = 0, sum = 0; for (const [c, n] of f.red) { sum += n; if (COLORS.includes(c) && !base.includes(c)) miss += n; } if (sum) v -= .9 * miss / sum;
    if (wantFam.length) v += wantFam.some(x => f.fam.has(x)) ? 2.2 : -1.1;
    if (f.ex) v += .25; if (format === 'eternal') v += f.c.block === 'A' ? -W.oldE : .5 * Math.min(77, Number(f.c.block) || 40) / 77;      // Standard cards are weaker than Eternal ones
    return v - .75 * Math.min(3, older.get(f.id) || 0) + (o.seed > 1 ? (rnd() - .5) * 1.1 : 0);
  };
  /* candidates: the closest cards to the Key Card and the cards you asked for, then the closest to those */
  const heads = [...fixed.keys()].map(adFeat), ok = pool.filter(f => !ban.has(f.id) && !fixed.has(f.id) && (!hardCol || colOK(f)) && (!f.c.contract || !conId));
  const s1 = new Map(); let nth = 0; for (const f of ok) { if (++nth % 300 === 0) yield .3 * nth / ok.length; let t = 0; for (const h of heads) t += tie(f, h) * (h === K ? 1 : .6); s1.set(f, { own: own(f, t), key: t }); }
  const first = new Map([...s1].map(([f, q]) => [f, q.key * 1.3 + q.own])), line = ok.slice().sort((a, b) => first.get(b) - first.get(a)), near = line.slice(0, 36), far = new Set(line.slice(700)), byRank = f => { const q = s1.get(f); if (far.has(f)) return first.get(f) - 5;      // too far away to matter: only the closest 700 are compared with each other
    let t = 0; for (const n of near) if (n !== f) t += tie(f, n); return q.own + 1.3 * q.key + 2.2 * t / near.length; };
  const rank = new Map(); for (const f of ok) { rank.set(f, byRank(f)); if (rank.size % 60 === 0) yield .3 + .2 * rank.size / ok.length; }
  const best = L => L.sort((a, b) => rank.get(b) - rank.get(a)), cand = new Set(best(ok.slice()).slice(0, 90));
  for (const [k, n] of [['M', pf.magic === 1 ? 24 : 16], ['N', pf.nexus === 1 ? 18 : 12], ['B', pf.brave === 1 ? 14 : 5]]) best(ok.filter(f => f.kind === k)).slice(0, Number(n)).forEach(f => cand.add(f));
  if (Array.isArray(pf.colors)) for (const x of pf.colors) best(ok.filter(f => f.cols.includes(x))).slice(0, 24).forEach(f => cand.add(f));
  for (const n of K.needs) if (n.any.length) best(ok.filter(f => adMeets(f, n))).slice(0, 10).forEach(f => cand.add(f));
  const seenName = new Set(), C = heads.concat(best([...cand]).filter(f => !seenName.has(f.c.name) && !heads.some(h => h.c.name === f.c.name) && seenName.add(f.c.name))), N = C.length;
  const T = []; for (const a of C) { T.push(C.map(b => (a === b ? 0 : tie(a, b)))); if (T.length % 8 === 0) yield .5 + .2 * T.length / N; }
  const V = C.map((f, i) => (i < heads.length ? 3 : W.own * s1.get(f).own + W.key * s1.get(f).key));
  const refs = C.map(f => f.refs.filter(w => pool.some(x => x !== f && adHas(x, w))).map(w => { const hit = C.map(x => x !== f && adHas(x, w)); return { hit: hit.map((h, j) => (h ? (C[j].fam.has(w) && C[j].kind !== 'S' ? .3 : 1) : 0)), full: C.some((x, j) => hit[j] && x.fam.has(w)) ? 9 : 3 }; })), need = C.map(f => f.needs.map(n => ({ least: n.least, hit: C.map(x => x !== f && adMeets(x, n)) })));
  /* the shape: how official decks look, moved by the style and by your wishes */
  const size = pf.size / 40, shape = { S: 28, N: 4, M: 8, B: 0 }, step = { M: 4, N: pf.nexus > 0 ? 6 : 3, B: 4 }; for (const k in st.shape || {}) shape[k] += st.shape[k];
  for (const [k, v] of [['M', pf.magic], ['N', pf.nexus], ['B', pf.brave]]) { shape[k] += v * step[k]; shape.S -= v * step[k]; } if (shape.N < 0) shape.N = 0;
  if (pf.brave === 0 && format === 'eternal' && ok.filter(f => f.kind === 'B').length > 20) { shape.B = 2; shape.S -= 2; } if (shape.B < 0) { shape.S += shape.B; shape.B = 0; }
  if (pf.magic === -1) shape.M = Math.min(shape.M, 3); if (pf.nexus === -1) shape.N = Math.min(shape.N, 1);
  const mid = (format === 'standard' ? W.mid : W.midE) + (st.curve || 0) + pf.curve * 1.1, lowMin = (mid < 4 ? 26 : mid > 5.6 ? 16 : 20) * size, cheapN = Math.max(5, W.cheapN - 5 * Math.max(0, (st.curve || 0) + pf.curve)) * size, topMax = (mid > 5.6 ? 14 : mid < 4 ? 4 : 9) * size;
  const firm = { S: 1, M: pf.magic ? 12 : 1, N: pf.nexus ? 12 : 1, B: pf.brave ? 12 : 1 }, firmC = pf.curve ? 4 : st.curve ? 3 : 1;      // a wish weighs more than the usual shape
  const picked = Array.isArray(pf.colors) && pf.colors.length > 1 ? pf.colors : [], pickN = Math.min(9, 24 / Math.max(1, picked.length)) * size;      // every colour you pick is really played
  const D = new Array(N).fill(0); let tot = 0; const conIdx = C.map(f => !!f.c.contract), lim = C.map(f => Math.min(3, cap(f)));
  C.forEach((f, i) => { if (fixed.has(f.id)) { D[i] = fixed.get(f.id); tot += D[i]; } });
  const score = () => {
    let v = 0, w = 0, ex = 0, tr = 0, low = 0, top = 0, sum = 0, chp = 0; const k = { S: 0, N: 0, M: 0, B: 0 }, on = []; for (let i = 0; i < N; i++) if (D[i]) on.push(i);
    for (const i of on) {
      const n = D[i], f = C[i], cost = f.c.cost; v += n * V[i]; k[f.kind] += n; sum += n * cost; if (f.ex) ex += n; if (f.tr) tr += n; if (cost <= 4) low += n; if (cost <= 3 && f.kind === 'S') chp += n; if (cost >= 7) top += n;
      for (const j of on) if (j > i) w += T[i][j] * n * D[j];
      if (refs[i].length) { let hit = 0, avg = 0; for (const r of refs[i]) { let s = 0; for (const j of on) if (r.hit[j]) s += D[j] * r.hit[j]; const q = Math.min(1, s / r.full); hit = Math.max(hit, q); avg += q / refs[i].length; } v -= W.ref * n * (1.5 * (1 - hit) + .8 * (1 - avg)); }
      for (const q of need[i]) { let s = 0; for (const j of on) if (q.hit[j]) s += D[j]; if (s < q.least) v -= n * (2.5 + 3.5 * (1 - s / q.least)); }
      if (n < 3 && lim[i] === 3 && i >= heads.length) v -= cost >= 6 || C[i].kind === 'N' ? .5 : 1.4 * W.copies;      // three copies: you draw what the deck is about
    }
    const p = Math.max(1, tot); v += w * W.tie / p * (1 + 2 / p);
    const dev = (a, b, q) => q * (a - b) * (a - b) / size, sc = tot / pf.size;
    for (const x of ['S', 'N', 'M', 'B']) v -= dev(k[x], shape[x] * size * sc, (x === 'B' ? .3 : .16) * W.shape * firm[x]);
    v -= 5 * W.curve * firmC * sc * Math.pow(sum / p - mid, 2); if (low < lowMin * sc) v -= .5 * (lowMin * sc - low); if (top > topMax * sc) v -= .8 * (top - topMax * sc);
    if (chp < cheapN * sc) v -= W.cheap * (cheapN * sc - chp);      // cheap Spirits to start with
    for (const x of picked) { let n = 0; for (const i of on) if (C[i].cols.includes(x)) n += D[i]; if (n < pickN * sc) v -= 6 * (pickN * sc - n); }
    if (tr > 3) v -= .35 * Math.max(0, Math.min(14, tr) * size * sc - ex);      // True Release needs EX symbols
    return v;
  };
  const conFree = i => !conIdx[i] || !D.some((n, j) => n && conIdx[j] && j !== i);
  while (tot < pf.size) { yield .7 + .1 * tot / pf.size;                                                   // fill: always the card that helps this deck most
    let bi = -1, bv = -1e9, bn = 0;
    for (let i = heads.length; i < N; i++) { if (D[i] || !conFree(i)) continue; const n = Math.min(lim[i], pf.size - tot); D[i] = n; tot += n; const v = (score()) ; D[i] = 0; tot -= n; if (v > bv) { bv = v; bi = i; bn = n; } }
    if (bi < 0) break; D[bi] = bn; tot += bn;
  }
  if (tot < pf.size) for (let i = 0; i < N && tot < pf.size; i++) while (D[i] && D[i] < lim[i] && tot < pf.size && !(C[i].id in pf.lock)) { D[i]++; tot++; }
  let cur = score();                                                           // improve: change a card for another, or move one copy
  for (let round = 0; round < 6; round++) {
    let moved = false;
    for (let i = heads.length; i < N; i++) {
      if (!D[i]) continue; yield .8 + .03 * round; const n = D[i]; let bj = -1, bm = 0, bv = cur + 1e-6;
      for (let j = heads.length; j < N; j++) {
        if (j === i) continue;
        if (!D[j] && lim[j] >= n) { D[i] = 0; if (conFree(j)) { D[j] = n; const v = score(); if (v > bv) { bv = v; bj = j; bm = n; } D[j] = 0; } D[i] = n; }
        else if (D[j] && D[j] < lim[j]) { D[i] = n - 1; D[j]++; const v = score(); if (v > bv) { bv = v; bj = j; bm = 1; } D[j]--; D[i] = n; }
      }
      if (bj >= 0) { D[i] -= bm; D[bj] += bm; cur = bv; moved = true; }
    }
    if (!moved) break;
  }
  const cards = {}; C.forEach((f, i) => { if (D[i]) cards[f.id] = D[i]; });
  /* the reasons, the notes and the strength bars */
  const why = {}, inKey = new Set(inR[key] || []), q = s => `"${s}"`;
  C.forEach((f, i) => {
    if (!D[i]) return; const L = []; if (f === K) L.push('Your Key Card'); else if (fixed.has(f.id)) L.push('You asked for this card');
    if (f !== K) {
      const n = K.needs.find(x => x.any.length && adMeets(f, x)); if (n) L.push(n.why === 'advent' ? 'The Key Card advents onto it' : 'The Key Card needs it on the Field');
      const r1 = K.refs.find(w => adHas(f, w)), r2 = f.refs.find(w => adHas(K, w)); if (r1 && !n) L.push(`The Key Card's effect names ${q(r1)}`); if (r2) L.push(`Its effect helps ${q(r2)}`);
      const rc = (inR[f.id] || []).filter(x => inKey.has(x)).length; if (rc) L.push(`Played with it in ${rc} official deck${rc === 1 ? '' : 's'}`);
      const fam = [...f.fam].find(x => K.fam.has(x)); if (fam && L.length < 2 && !r1 && !r2) L.push(`Same family: ${q(fam)}`);
      if (L.length < 2) { let bj = -1; for (let j = 0; j < N; j++) if (D[j] && j !== i && C[j] !== K && refHit(C[j], f) + refHit(f, C[j]) + needHit(C[j], f) > .8 && (bj < 0 || T[i][j] > T[i][bj])) bj = j; if (bj >= 0) L.push(`Works with ${C[bj].c.name}`); }
      const top = Object.keys(f.roles).sort((a, b) => ((st.w || {})[b] || 0) - ((st.w || {})[a] || 0) || f.roles[b] - f.roles[a])[0]; if (top && L.length < 3) L.push(AD_WHY[top]);
      if (f.ex && L.length < 2) L.push('EX symbol for True Release');
      if (!L.length) L.push(f.kind === 'S' ? 'A solid Spirit for its cost' : 'Fits the colour');
    }
    why[f.id] = L.slice(0, 3);
  });
  const all = C.map((f, i) => ({ f, n: D[i] })).filter(x => x.n), cnt = t => all.reduce((s, x) => s + (t(x.f) ? x.n : 0), 0), rol = r => cnt(f => !!f.roles[r]);
  if (wantFam.length) { const n = cnt(f => wantFam.some(x => f.fam.has(x))); if (n < 20) notes.push(`Only ${n} cards of ${wantFam.map(q).join(' / ')} fit: the rest was filled with cards that work with them.`); }
  for (const x of picked) if (cnt(f => f.cols.includes(x)) < 6) notes.push(`Few ${x} cards fit this Key Card.`);
  if (pf.nexus === 1 && cnt(f => f.kind === 'N') < shape.N * size - 2) notes.push('Not many Nexuses fit this Key Card: all good ones are in.');
  if (pf.brave === 1 && cnt(f => f.kind === 'B') < 3) notes.push('No Brave fits this Key Card well: few or none were used.');
  if (pf.style === 'mill' && rol('mill') < 6) notes.push('Few cards here discard the opposing deck: a blue Key Card suits Deck Out better.');
  if (all.reduce((s, x) => s + (x.f === K ? 0 : x.n * +(tie(K, x.f) > .5)), 0) < 9) notes.push('Few cards name this Key Card or its families, so this is a good deck of its colour with the Key Card in it.');
  const pct = (v, full) => Math.max(5, Math.min(100, Math.round(100 * v / (full * size)))), avg = all.reduce((s, x) => s + x.n * x.f.c.cost, 0) / Math.max(1, tot);
  const bars = { attack: pct(rol('rush') + .5 * cnt(f => f.kind === 'S' && f.bp >= 8000), 26), removal: pct(rol('removal'), 20), defence: pct(rol('stop') + rol('life') * 1.5, 16), draw: pct(rol('draw'), 16), cores: pct(rol('core'), 16), speed: pct(Math.max(0, 7.4 - avg), 3.8) };
  const val = validateDeck(cards, format, key); if (!val.ok) notes.push(errSummary(val));
  return { cards, key, format, name: adName(K.c.name, st.label, pf.style), why, notes, bars, avg, ok: val.ok, score: cur, prefs: pf };
}
const AD_WHY = { removal: 'Removes opposing cards', stop: 'Stops opposing attacks or effects', draw: 'Gets you more cards', core: 'Gives you cores', life: 'Restores Life', rush: 'Makes your attacks stronger', tempo: 'Brings out cards for less', mill: 'Discards the opposing deck' };
/** the deck name: 24 characters are the limit of a slot name */
function adName(name, label, style) { const s = name.replace(/^［[^］]*］|^\[[^\]]*\]/, '').replace(/^The /, '').trim() || name, t = style === 'balanced' ? '' : ' · ' + label; if (s.length + t.length <= 24) return s + t; const cut = s.slice(0, 24); return (s.length > 24 && cut.lastIndexOf(' ') > 9 ? cut.slice(0, cut.lastIndexOf(' ')) : cut).trim(); }
