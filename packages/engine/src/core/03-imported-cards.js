/* ---------------------------------------------------------------------
   IMPORTED CARD DATA  (user supplied JSON; validated, stored in localStorage)
   --------------------------------------------------------------------- */
const COLORS = ['red', 'purple', 'green', 'yellow', 'blue', 'white'];
const BUILTIN_IDS = new Set(Object.keys(CARDS));
const CARDS_KEY = 'bse.cards.v4';
let IMPORTED = {};   // id -> normalized card object
let CARDS_VER = 0;   // v0.52.1: bumped whenever CARDS changes (deck builder search index)
/* parseCard is the gate every imported, built-in and staged card passes, and it also decides
   whether a card counts as complete (registerImported reads the result). Its two biggest
   sections are lifted here so each can be read on its own. The helpers append to the
   caller's err / err2 arrays instead of returning messages, so the error order the importer
   reports stays exactly as parseCard defined it. */
function parseLevels(o, type, err, int) {
    let levels = [];
    if (type === 'Magic') levels = [{ cores: 0 }];
    else if (Array.isArray(o.levels) && o.levels.length >= 1 && o.levels.length <= 6) {
      let last = -1;
      for (const L of o.levels) {
        const cores = Number(L && L.cores), bp = L && L.bp != null ? Number(L.bp) : null;
        if (!int(cores, 0, 30) || cores < last) { err.push('levels need ascending whole-number "cores"'); break; }
        const sp = type === 'Spirit' || type === 'Brave' || type === 'Ultimate';
        if (sp && (!int(bp, 0, 99999))) { err.push('every Spirit/Brave/Ultimate level needs a numeric "bp"'); break; }
        levels.push(sp ? { cores, bp } : { cores }); last = cores;
      }
      if ((type === 'Spirit' || type === 'Ultimate') && levels.length && levels[0].cores < 1) err.push(type + ' first level needs at least 1 core');
    } else if (type === 'Nexus' && (o.levels == null || (Array.isArray(o.levels) && !o.levels.length))) levels = [{ cores: 0 }];     // v0.51.2: the Fandom export has no Nexus level data (760 cards): load at LV1 only; tools/compile_effects keeps cards with [LV2]+ text staged
    else if (type === 'Brave' && (o.levels == null || (Array.isArray(o.levels) && !o.levels.length))) levels = [];     // no Spirit-form data yet: only direct combining
    else err.push('"levels" must be a list of 1-6 levels');
  return levels;
}
function parseMagicOf(o, type, text, err2, int) {
    let magic = null;
    if (type === 'Magic' || (type === 'Spirit' && o.magic && o.magic.alsoMagic === true)) {      // v371 alsoMagic: a Spirit card "also treated as a Magic card" (its Flash is usable from the Hand)
      const m = o.magic && typeof o.magic === 'object' ? o.magic : {};
      let timing = Array.isArray(m.timing) ? m.timing.map(x => String(x).toUpperCase()) : null;
      if (!timing) timing = /\bflash\b/i.test(text) ? (/\bmain\b/i.test(text) ? ['MAIN', 'FLASH'] : ['FLASH']) : ['MAIN'];
      if (!timing.length || timing.some(x => !MAGIC_TIMINGS.includes(x))) err2.push('"magic.timing" must be a list of MAIN and/or FLASH');
      const effect = m.effect == null ? null : String(m.effect).toUpperCase();
      if (effect && !MAGIC_FX[effect]) err2.push(`unknown "magic.effect" "${effect}" (use ${Object.keys(MAGIC_FX).join(', ')})`);
      const value = m.value == null ? 0 : Number(m.value);
      if (!int(value, 0, 99999)) err2.push('invalid "magic.value"');
      magic = /** @type {MagicSpec} */ ({ timing: Array.from(new Set(timing)), effect, value });
      if (m.alsoMagic === true && type === 'Spirit') magic.alsoMagic = true;
      if (m.summonAfter === true && type === 'Spirit' && m.alsoMagic === true) { magic.summonAfter = true; if (m.summonOnce === true) magic.summonOnce = true; if (m.trashReturnFlash === true) magic.trashReturnFlash = true; }      // v373 "After this effect resolves, you can summon this card without paying the cost" (summonOnce: Once per Turn: Same Name)
      if (m.nsf != null) { if (!m.nsf || !hasMatch(m.nsf.match)) err2.push('"magic.nsf" must look like {"match":{"name":[...]}}'); else magic.nsf = { match: m.nsf.match }; }      // v464 Magma Breaker: once per turn from the Hand, send the Soul Core from a matching Nexus to the Trash to use it free
      if (m.change != null) {                                // v567 Change: a Spirit used from the Hand in Flash at the Change's own cost / reduction (CHANGE_SELF / CHANGE_REPLACE)
        const ch = m.change;
        if (m.alsoMagic !== true || type !== 'Spirit' || !ch || !Number.isInteger(ch.cost) || ch.cost < 1 || ch.cost > 30 || (ch.reduction != null && (typeof ch.reduction !== 'object' || Array.isArray(ch.reduction)))) err2.push('"magic.change" must look like {"cost":6,"reduction":{"red":1}} on an alsoMagic Spirit');
        else magic.change = { cost: ch.cost, reduction: ch.reduction || {} };
      }
      if (m.rtn === true) magic.rtn = true;                  // v567 also without oppAttackHand (a Change used from the Trash goes back to the Trash)
      if (m.soulUse === true) magic.soulUse = true;         // v429 "You can use this card from Soul State"
      if (spiritFlag(m.spiritOnly)) magic.spiritOnly = m.spiritOnly;
      if (m.noMain === true) magic.noMain = true;           // v0.44 "(Can't Use in Main)"
      if (m.once === true || m.once === 'MAIN' || m.once === 'EACH' || m.once === 'GAME') magic.once = m.once;               // v303 "(This effect can only be used once per turn.)": one use per card name per turn
      if (m.trashUse != null) {                              // v0.47 "while you control X, you can use this card from the Trash" (+ "when used from the Trash, instead ...", then banish)
        const t = m.trashUse, o2 = {};
        if (!t || typeof t !== 'object' || Array.isArray(t)) err2.push('"magic.trashUse" must look like {"if":{...},"actions":[...]}');
        else {
          if (t.if != null) { const cr = parseCond(t.if); if (cr.error) err2.push('magic.trashUse: ' + cr.error); else o2.if = cr.cond; }
          if (t.actions != null) { const r = parseActionList(Array.isArray(t.actions) ? t.actions : []); if (r.error || !r.actions.length) err2.push('"magic.trashUse.actions": ' + (r.error || 'is empty')); else o2.actions = r.actions; }
          if (t.gwToVoid != null) { if (!Number.isInteger(t.gwToVoid) || t.gwToVoid < 1 || t.gwToVoid > 5 || !hasMatch(t.match)) err2.push('"magic.trashUse.gwToVoid" must be 1-5 with a "match"'); else { o2.gwToVoid = t.gwToVoid; o2.match = t.match; } }      // v671 "by sending N cores from your X Grandwalker Nexus to the Void"
          if (t.onceGame === true) o2.onceGame = true;      // v671 once per game, same name
          if (m.rtn === true) magic.rtn = true;      // v447 rtn: the card is not banished after a Trash use (its own effect moves it)
          magic.trashUse = o2;
        }
      }
      if (m.oppAttackHand != null) {                         // v0.47 Thunder Counter: "at the start of the opposing Attack Step, by sending N cores from your X Grandwalker Nexus to the Void, pay the cost to use this card from the Hand"
        const h = m.oppAttackHand;
        if (!h || !Number.isInteger(h.gwToVoid) || h.gwToVoid < 0 || h.gwToVoid > 5 || !hasMatch(h.match)) err2.push('"magic.oppAttackHand" must look like {"gwToVoid":2,"match":{"name":[...]}}');
        else magic.oppAttackHand = { gwToVoid: h.gwToVoid, match: h.match };
      }
      if (m.lifeHand != null) {                              // v411 "When your Life is reduced [to N or less] by the opponent, you can use this card from the Hand without paying the cost"
        const h = m.lifeHand;
        if (!h || typeof h !== 'object' || Array.isArray(h) || (h.lifeLe != null && !(Number.isInteger(h.lifeLe) && h.lifeLe >= 1 && h.lifeLe <= 5)) || Object.keys(h).some(k => k !== 'lifeLe')) err2.push('"magic.lifeHand" must look like {} or {"lifeLe":3}');
        else magic.lifeHand = h.lifeLe != null ? { lifeLe: h.lifeLe } : {};
      }
      if (effect === 'ACTIONS') { const r = parseActionList(Array.isArray(m.actions) ? m.actions : []); if (r.error || !r.actions.length) err2.push('"magic.actions": ' + (r.error || 'is empty')); else magic.actions = r.actions; }
      if (m.by != null) {
        if (typeof m.by !== 'object' || Array.isArray(m.by) || !Object.keys(m.by).length || Object.keys(m.by).some(k => !MAGIC_TIMINGS.includes(k))) err2.push('"magic.by" must look like {"MAIN":{...},"FLASH":{...}}');
        else {
          magic.by = {};
          for (const [k, b] of Object.entries(m.by)) {
            const e2 = b && String(b.effect || '').toUpperCase();
            if (!b || !MAGIC_FX[e2]) { err2.push(`unknown "magic.by.${k}.effect"`); continue; }
            if (!int(Number(b.value == null ? 0 : b.value), 0, 99999)) { err2.push(`invalid "magic.by.${k}.value"`); continue; }
            const o2 = /** @type {any} */ ({ effect: e2, value: Number(b.value == null ? 0 : b.value) });
            if (e2 === 'ACTIONS') { const r = parseActionList(Array.isArray(b.actions) ? b.actions : []); if (r.error || !r.actions.length) { err2.push(`"magic.by.${k}.actions": ` + (r.error || 'is empty')); continue; } o2.actions = r.actions; }
            if (b.match != null) { if (typeof b.match !== 'object' || [].concat(b.match.name || [], b.match.family || []).some(x => typeof x !== 'string')) { err2.push(`invalid "magic.by.${k}.match"`); continue; } o2.match = b.match; }
            if (spiritFlag(b.spiritOnly)) o2.spiritOnly = b.spiritOnly;
            if (b.if != null) { const cr = parseCond(b.if); if (cr.error) { err2.push(cr.error); continue; } o2.if = cr.cond; }
            magic.by[k] = o2;
          }
          if (!magic.timing.every(t => magic.by[t]) ) err2.push('"magic.by" needs an entry for every timing');
        }
      }
    }
  return magic;
}

function parseCard(o) {
  const err = [], err2 = [], int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  if (!o || typeof o !== 'object') return { errors: ['not an object'] };
  const id = String(o.id == null ? '' : o.id).trim(), name = String(o.name == null ? '' : o.name).trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._\-\/ ]{0,39}$/.test(id)) err.push('invalid "id" (letters, digits, . _ - / and spaces only)');
  if (BUILTIN_IDS.has(id)) err.push(`"${id}" is reserved for a built-in card`);
  if (!name || name.length > 200) err.push('missing or invalid "name"');
  const t = String(o.type == null ? 'Spirit' : o.type).toLowerCase();
  const type = t === 'spirit' ? 'Spirit' : t === 'nexus' ? 'Nexus' : t === 'magic' ? 'Magic' : t === 'brave' ? 'Brave' : t === 'ultimate' ? 'Ultimate' : null;
  if (!type) err.push(`type "${o.type}" is not supported yet (only Spirit, Nexus, Magic, Brave and Ultimate)`);
  let colors;                    // optional multicolour card, e.g. ["red","white"]; the first colour is the main one
  if (o.colors != null) {
    const cs = Array.isArray(o.colors) ? [...new Set(o.colors.map(x => String(x).toLowerCase()))] : null;
    if (!cs || cs.length < 2 || cs.length > 6 || cs.some(x => !COLORS.includes(x))) err.push('invalid "colors" (2-6 of ' + COLORS.join('/') + ')');
    else colors = cs;
  }
  const symbol = String(o.color || o.symbol || (colors ? colors[0] : '')).toLowerCase();
  if (colors && !colors.includes(symbol)) err.push('"color" must be one of "colors"');
  if (!COLORS.includes(symbol)) err.push(`invalid color "${symbol}"`);
  const cost = Number(o.cost); if (!int(cost, 0, 30)) err.push('invalid "cost" (0-30)');
  let symbols = o.symbols == null ? 1 : Number(o.symbols); if (!int(symbols, 0, 6)) err.push('invalid "symbols" (0-6)');
  const rebirthTo = o.rebirthTo == null ? undefined : String(o.rebirthTo).trim();     // Rebirth card: id of its rebirth side
  if (rebirthTo === '') err.push('invalid "rebirthTo" (card id of the rebirth side)');
  let symbolColors;              // optional: one colour per symbol (mixed colours, "ultimate" = Ultimate symbol)
  if (o.symbolColors != null) {
    const sc = Array.isArray(o.symbolColors) ? o.symbolColors.map(x => String(x).toLowerCase()) : null;
    if (!sc || !sc.length || sc.length > 6 || sc.some(x => !(COLORS.includes(x) || SYMBOL_KINDS.includes(x) || (x.startsWith('god-') && COLORS.includes(x.slice(4)))))) err.push('invalid "symbolColors" (1-6 of ' + COLORS.join('/') + '/ultimate/god/god-<colour>)');
    else { symbolColors = sc; symbols = sc.length; }
  }
  const reduction = {};
  if (o.reduction != null) {
    if (typeof o.reduction !== 'object') err.push('"reduction" must be an object like {"red":2}');
    else for (const [k, v] of Object.entries(o.reduction)) { if (!(COLORS.includes(k) || k === 'all' || SYMBOL_KINDS.includes(k)) || !int(Number(v), 0, 10)) err.push(`invalid reduction "${k}"`); else if (Number(v) > 0) reduction[k] = Number(v); }
  }
  const levels = parseLevels(o, type, err, int);
  if (err.length) return { errors: err };
  const text = String(o.text || o.desc || '').slice(0, 1500);
  const magic = parseMagicOf(o, type, text, err2, int);
  let costAlt = null;
  if (o.costAlt != null) {
    const a = o.costAlt;
    if (!a || typeof a !== 'object' || !int(Number(a.cost), 0, 30)) return { errors: ['invalid "costAlt" (use {"cost":3,"if":{...},"once":true})'] };
    costAlt = /** @type {CostAlt} */ ({ cost: Number(a.cost), once: a.once === true, bed: a.bed === true, formChange: a.formChange === true });
    if (a.exhaust != null) { if (!a.exhaust || typeof a.exhaust !== 'object' || !a.exhaust.match || typeof a.exhaust.match !== 'object') return { errors: ['invalid "costAlt.exhaust" (use {"match":{...}})'] }; costAlt.exhaust = { match: a.exhaust.match }; }
    if (a.if != null) { const cr = parseCond(a.if); if (cr.error) return { errors: [cr.error] }; costAlt.if = cr.cond; }
  }
  let costPer;
  if (o.costPer != null) {            // v0.196 {"family":"Abyssen","n":2,"max":8}: "For each <family> Spirit you control, the cost of this card in Hand gets -n (Max. -max)"
    const t = o.costPer;
    if (!t || typeof t !== 'object' || (t.oppCantAB !== true && t.nexusTrash !== true && t.soulState !== true && t.counter !== true && !(t.match && typeof t.match === 'object') && typeof t.coresOnName !== 'string' && (typeof t.family !== 'string' || !t.family.trim())) || !int(Number(t.n), 1, 10) || !int(Number(t.max), 1, 30)) return { errors: ['invalid "costPer" (use {"family":"Abyssen","n":2,"max":8})'] };
    costPer = { counter: t.counter === true || undefined, if: t.if || undefined, soulState: t.soulState === true || undefined, family: t.counter === true || t.oppCantAB === true || t.nexusTrash === true || t.soulState === true || t.coresOnName || t.match ? undefined : t.family.trim(), match: t.match || undefined, nexus: t.nexus === true || undefined, trash: t.trash === true || undefined, coresOnName: typeof t.coresOnName === 'string' && t.coresOnName ? t.coresOnName : undefined, oppCantAB: t.oppCantAB === true || undefined, nexusTrash: t.nexusTrash === true || undefined, n: Number(t.n), max: Number(t.max) };      // v422 oppCantAB: per opposing Spirit under can't attack/block
  }
  let tribute;
  if (o.tribute != null) {            // {"costGe":3,"to":"void"} or {"family":"Astral Soul","to":"trash"}: after paying, send all cores from one of your matching Spirits there
    const t = o.tribute, fam = t && typeof t.family === 'string' && t.family.trim() ? t.family.trim() : null;
    if (!t || typeof t !== 'object' || (t.to !== 'void' && t.to !== 'trash') || !(fam ? t.costGe == null : int(Number(t.costGe), 1, 30))) return { errors: ['invalid "tribute" (use {"costGe":3,"to":"void"|"trash"} or {"family":"X","to":...})'] };
    tribute = fam ? { family: fam, to: t.to } : { costGe: Number(t.costGe), to: t.to };
  }
  let brave = null, overCount = null;
  if (type === 'Brave') {             // {"bp":5000,"family":["Ancient Dragon"],"name":[...],"costGe":3}: BP+ and the Brave condition (manual p. 34)
    const b = o.brave;
    const strs = x => x == null || (Array.isArray(x) && x.length <= 6 && x.every(y => typeof y === 'string' && y.trim()));
    if (b == null && levels.length) { /* v0.51.2: no combine data in the Fandom export (460 Braves): loads as a Spirit only and never combines (braveFits needs .brave) */ }
    else if (!b || typeof b !== 'object' || !int(Number(b.bp), 0, 99999) || !strs(b.family) || !strs(b.familyAll) || !strs(b.name) || (b.symbol != null && !COLORS.includes(b.symbol)) || (b.costGe != null && !int(b.costGe, 0, 30)) || (b.costGeR != null && !int(b.costGeR, 0, 30)) || (b.costLe != null && !int(b.costLe, 0, 30)) || (b.noText != null && b.noText !== true) || (b.keyword != null && typeof b.keyword !== 'string') || (b.nexus != null && b.nexus !== true && (typeof b.nexus !== 'object' || !b.nexus.name || !strs(b.nexus.name)))) err2.push('a Brave needs "brave": {"bp":5000,"family":[...],"name":[...],"costGe":N,"nexus":{"name":[...]}} (family/name/symbol/costGe/nexus optional)');
    else { brave = /** @type {BraveSpec} */ ({ bp: Number(b.bp) }); if (b.family) brave.family = b.family.slice(); if (b.familyAll) brave.familyAll = b.familyAll.slice(); if (b.name) brave.name = b.name.slice(); if (b.symbol) brave.symbol = b.symbol; if (b.costGe != null) brave.costGe = b.costGe; if (int(b.costGeR, 0, 30)) brave.costGeR = b.costGeR; if (b.costLe != null) brave.costLe = b.costLe; if (b.noText) brave.noText = true; if (b.keyword) brave.keyword = b.keyword; if (b.nexus) brave.nexus = b.nexus === true ? true : { name: b.nexus.name.slice() }; if (b.ult === 'also' || b.ult === 'only') brave.ult = b.ult; if (b.free && typeof b.free === 'object') brave.free = b.free; if (Array.isArray(b.on) && b.on.every(m => m && ['S', 'U', 'SU', 'N'].includes(m.t))) brave.on = b.on; if (Array.isArray(b.onL)) brave.onL = b.onL; }
  } else if (o.brave != null) err2.push('"brave" is only for Brave cards');
  if (o.overCount != null) {          // {"count":4,"bp":5000}: Over Count condition and BP+ (manual p. 60)
    const a = o.overCount;
    if ((type !== 'Spirit' && type !== 'Ultimate') || !a || typeof a !== 'object' || !int(a.count, 1, 30) || !int(Number(a.bp == null ? 0 : a.bp), 0, 99999)) err2.push('invalid "overCount" (use {"count":4,"bp":5000} on a Spirit or an Ultimate)');
    else overCount = { count: a.count, bp: Number(a.bp || 0) };
  }
  if (err2.length) return { errors: err2 };
  const image = o.image == null ? '' : String(o.image).trim().slice(0, 120);
  const keywords = (Array.isArray(o.keywords) ? o.keywords : []).map(k => String(k).toUpperCase()).filter(k => KEYWORD_GLOSSARY[k]);
  /** @type {{cost: number, reduction?: any, noEnd?: any} | null} */
  let mirage = null;
  if (o.mirage != null) { const mc = Number(o.mirage && o.mirage.cost); if (!o.mirage || typeof o.mirage !== 'object' || !int(mc, 0, 30)) return { errors: ['invalid "mirage" (use {"cost": 0-30})'] }; mirage = { cost: mc, reduction: o.mirage.reduction ? Object.assign({}, o.mirage.reduction) : undefined }; if (o.mirage.noEnd != null) { if (!hasMatch(o.mirage.noEnd)) return { errors: ['invalid "mirage.noEnd" (a match object)'] }; mirage.noEnd = JSON.parse(JSON.stringify(o.mirage.noEnd)); } }
  if (mirage && !keywords.includes('MIRAGE')) keywords.push('MIRAGE');
  if (magic && magic.timing.includes('FLASH') && !keywords.includes('FLASH')) keywords.push('FLASH');
  let contractAdvent = null, manifest = null;
  if (o.contractAdvent != null) { const a = o.contractAdvent; if (!a || typeof a !== 'object' || !((typeof a.family === 'string' && a.family) || (Array.isArray(a.family) && a.family.length > 0 && a.family.every(x => typeof x === 'string' && x))) || (a.counterGe != null && !int(a.counterGe, 0, 30)) || (a.turn != null && !['YOURS', 'EITHER', 'OPP', 'MAIN', 'YOUR_ATTACK'].includes(a.turn)) || (a.costGe != null && !int(a.costGe, 1, 20)) || (a.soulTo != null && a.soulTo !== true) || ['over', 'rev', 'grand', 'sealFree', 'once', 'ult', 'final'].some(k => a[k] != null && a[k] !== true) || (a.orNexusName != null && !(Array.isArray(a.orNexusName) && a.orNexusName.length && a.orNexusName.every(x => typeof x === 'string' && x))) || ((a.over || a.rev) && !a.name) || (a.freeGe != null && !int(a.freeGe, 1, 30)) || (a.freeTrashGe != null && !int(a.freeTrashGe, 1, 30)) || (a.freeOpp != null && a.freeOpp !== true) || (a.seal != null && a.seal !== true) || (a.nexus != null && a.nexus !== true) || (a.advented != null && a.advented !== true) || (a.costIn != null && !(Array.isArray(a.costIn) && a.costIn.length > 0 && a.costIn.every(x => int(x, 1, 30)))) || (a.orNexus != null && !(typeof a.orNexus === 'string' && a.orNexus)) || (a.color != null && !(Array.isArray(a.color) && a.color.length > 0 && a.color.every(x => COLORS.includes(x)))) || (a.name != null && !(Array.isArray(a.name) && a.name.length > 0 && a.name.every(x => typeof x === 'string' && x))) || !['Spirit', 'Ultimate'].includes(type)) return { errors: ['invalid "contractAdvent" (use {"family":"Awakened Dragon","counterGe":2,"turn":"YOURS"|"EITHER","seal":true} on a Spirit/Ultimate)'] }; contractAdvent = /** @type {ContractAdventSpec} */ ({ ult: a.ult || undefined, final: a.final || undefined, orNexusName: a.orNexusName || undefined, family: Array.isArray(a.family) ? a.family.slice() : a.family, counterGe: a.counterGe || 0, turn: a.turn || 'YOURS' }); if (a.seal) contractAdvent.seal = true; if (a.name) contractAdvent.name = a.name.slice(); if (a.color) contractAdvent.color = a.color.slice(); if (a.notName) contractAdvent.notName = a.notName.slice(); if (a.costGe) contractAdvent.costGe = a.costGe; if (a.soulTo) contractAdvent.soulTo = true; if (a.freeGe) contractAdvent.freeGe = a.freeGe; if (a.freeTrashGe) contractAdvent.freeTrashGe = a.freeTrashGe; if (a.freeOpp) contractAdvent.freeOpp = true; if (a.nexus) contractAdvent.nexus = true; if (a.advented) contractAdvent.advented = true; if (a.costIn) contractAdvent.costIn = a.costIn.slice(); if (a.orNexus) contractAdvent.orNexus = a.orNexus; if (COLORS.includes(a.orContract)) contractAdvent.orContract = a.orContract; for (const k of ['over', 'rev', 'grand', 'sealFree', 'once']) if (a[k]) contractAdvent[k] = true; if (!keywords.includes('CONTRACT_ADVENT')) keywords.push('CONTRACT_ADVENT'); if (!keywords.includes('FLASH')) keywords.push('FLASH'); }
  if (o.manifest != null) { const a = o.manifest; if (!a || typeof a !== 'object' || typeof a.name !== 'string' || (!a.name && !(Array.isArray(a.nexusFamily) && a.nexusFamily.length)) || (a.nexusFamily != null && !(Array.isArray(a.nexusFamily) && a.nexusFamily.every(x => typeof x === 'string' && x))) || (a.counterGe != null && !int(a.counterGe, 0, 30)) || (a.turn != null && !['YOURS', 'EITHER_ATTACK', 'YOUR_ATTACK'].includes(a.turn)) || (a.ultra != null && a.ultra !== true) || (a.seal != null && a.seal !== true) || (a.ultra && a.seal) || (a.altReturn != null && !(typeof a.altReturn === 'string' && a.altReturn)) || (a.freeGe != null && !int(a.freeGe, 1, 30)) || (a.mirageGe != null && !(int(a.mirageGe, 0, 30) && o.mirage)) || !['Spirit', 'Ultimate'].includes(type)) return { errors: ['invalid "manifest" (use {"name":"Contractor Mitra","counterGe":6,"turn":"YOURS"|"EITHER_ATTACK","ultra":true|"seal":true} on a Spirit/Ultimate)'] }; manifest = /** @type {ManifestSpec} */ ({ name: a.name, counterGe: a.counterGe || 0, turn: a.turn || 'YOURS' }); if (a.nexusFamily) manifest.nexusFamily = a.nexusFamily.slice(); if (a.ultra) manifest.ultra = true; if (a.seal) manifest.seal = true; if (a.altReturn) manifest.altReturn = a.altReturn; if (a.freeGe) manifest.freeGe = a.freeGe; if (a.mirageGe != null) manifest.mirageGe = a.mirageGe; if (!keywords.includes('MANIFEST')) keywords.push('MANIFEST'); if (!keywords.includes('FLASH')) keywords.push('FLASH'); }
  /* v0.46 Ultimate summon condition ({{sumcon|...}}): an fxIf condition on the owner, checked for every summon and Advent of the card */
  const ctrlOK = q => [].concat(q).length > 0 && [].concat(q).every(x => x && typeof x === 'object' && ['Spirit', 'Ultimate', 'Both'].includes(x.type) && (x.n == null || int(x.n, 1, 5))
    && (x.colors == null || (Array.isArray(x.colors) && x.colors.length && x.colors.every(y => COLORS.includes(y)))) && (x.costGe == null || int(x.costGe, 0, 20)) && (x.family == null || (typeof x.family === 'string' && x.family))
    && Object.keys(x).every(k => ['n', 'type', 'colors', 'costGe', 'family'].includes(k)));   // v0.56
  let summonIf = null;
  if (o.summonIf != null) { const a = o.summonIf, ok = ['controlName', 'hasNameAny', 'counterGe', 'lifeLe', 'lifeGe', 'soulGe', 'ctrl', 'nexusGe', 'anyIf', 'mirageOnly', 'ctrlDeep', 'spiritsLe', 'trashLe']; if (!a || typeof a !== 'object' || !Object.keys(a).length || Object.keys(a).some(k => !ok.includes(k)) || (a.ctrl != null && !ctrlOK(a.ctrl))) return { errors: ['invalid "summonIf" (keys: ' + ok.join(', ') + ')'] }; summonIf = Object.assign({}, a); }
  const fx = parseEffects(o.effects); if (fx.error) return { errors: [fx.error] };
  let burst = null;
  if (o.burst != null) { const r = parseBurst(o.burst); if (r.error) return { errors: [r.error] }; burst = r.burst; }
  if (burst && !keywords.includes('BURST')) keywords.push('BURST');
  if (o.residual != null && (!Array.isArray(o.residual) || o.residual.length > 12 || o.residual.some(x => typeof x !== 'string' || !x.trim() || x.length > 400))) return { errors: ['"residual" must be a list of up to 12 printed clauses that are not implemented'] };
  const residual = (o.residual || []).map(x => x.trim());
  let trashTrigger;                                       // v0.47 "when this card is sent to the Trash from the Deck/Hand by the effect of your X: you can add it to the Hand (add), +1 core to a Grandwalker Nexus (gwCore)"
  if (o.trashTrigger != null) {
    const t = o.trashTrigger;
    if (!t || !Array.isArray(t.from) || !t.from.length || t.from.some(x => !['deck', 'hand'].includes(x)) || !hasMatch(t.by) || (t.byFrom != null && !(typeof t.byFrom === 'object' && Object.keys(t.byFrom).every(k => ['deck', 'hand'].includes(k) && hasMatch(t.byFrom[k])))) || (t.mirageSet != null && typeof t.mirageSet !== 'boolean') || (t.add != null && typeof t.add !== 'boolean') || (t.summon != null && t.summon !== true) || (t.gwCore != null && (!Number.isInteger(t.gwCore) || t.gwCore < 0 || t.gwCore > 3)) || (t.token != null && !(typeof t.token === 'string' && /^[A-Z0-9-]{3,30}$/.test(t.token))))
      return { errors: ['invalid "trashTrigger" (use {"from":["deck"],"by":{"name":[...]},"add":true,"gwCore":1})'] };
    trashTrigger = { from: t.from.slice(), by: t.by, add: t.add === true, gwCore: t.gwCore || 0, gwColor: COLORS.includes(t.gwColor) ? t.gwColor : undefined, token: t.token || undefined, byFrom: t.byFrom || undefined, mirageSet: t.mirageSet === true || undefined, noStack: t.noStack === true || undefined, oracle: t.oracle === true || undefined, orSet: t.orSet === true || undefined, summon: t.summon === true || undefined, gwName: typeof t.gwName === 'string' ? t.gwName : undefined };
  }
  if (o.soulMagic != null && (type !== 'Magic' || !COLORS.includes(o.soulMagic))) return { errors: ['invalid "soulMagic" (a colour, on Magic cards only)'] };   // v0.64 Soul Magic
  if (o.trueRelease != null && (o.trueRelease !== true || !['Spirit', 'Nexus'].includes(type) || !Array.isArray(o.levels) || o.levels.length < 2)) return { errors: ['invalid "trueRelease" (true, on Spirit / Nexus cards with an LV2)'] };   // v0.66 True Release
  const exSym = o.ex_symbols != null ? Number(o.ex_symbols) : o.exSymbols != null ? Number(o.exSymbols) : 0;   // data name ex_symbols (Fandom export), exSymbols when a parsed card is parsed again (localStorage)   // v0.69 Legacy: EX symbols of the card (each EX-symbol card in the Trash pays one reduction symbol of a Legacy card)
  if (!int(exSym, 0, 5)) return { errors: ['invalid "ex_symbols" (0-5)'] };
  if (o.legacy != null && (o.legacy !== true || !['Spirit', 'Nexus', 'Magic'].includes(type))) return { errors: ['invalid "legacy" (true, on Spirit / Nexus / Magic cards)'] };   // v0.69 Legacy
  const families = (Array.isArray(o.families) ? o.families : []).map(f => String(f).slice(0, 40)).slice(0, 8);
  const block = o.block == null ? '' : String(o.block).trim().toUpperCase().slice(0, 8);
  if (block && !/^[A-Z0-9]+$/.test(block)) return { errors: ['invalid "block" (letters/digits only, e.g. "A" or "76")'] };
  // R3: official rarity / collaboration / block icon (library filters only, never read by the engine)
  const strs = v => (Array.isArray(v) ? v : []).map(x => String(x).slice(0, 40)).slice(0, 8), rcode = typeof o.rcode === 'string' ? o.rcode.slice(0, 8) : '';
  const collab = strs(o.collab), bicon = strs(o.bicon);
  if (o.buddy != null && !(Array.isArray(o.buddy) && o.buddy.length === 2 && o.buddy.every(x => typeof x === 'string' && x))) return { error: `"buddy" of ${id} must be two names` };
  return { card: { buddy: o.buddy ? o.buddy.slice() : undefined, id, name, type, symbol, colors, cost, symbols, symbolColors, rebirthTo, rebirthSide: o.rebirthSide === true, reduction, levels, text, keywords, families, mechanics: Array.isArray(o.mechanics) ? o.mechanics.slice() : undefined, image, block, rcode, collab, bicon, magic, costAlt, tribute, costPer, mirage, effects: fx.effects, burst, fxComplete: o.fxComplete === true, contract: o.contract === true, caSoul: o.caSoul === true, deckCost: Number.isInteger(o.deckCost) ? o.deckCost : undefined, soulReduce: o.soulReduce === true, revive: o.revive === true, trashSoul: o.trashSoul === true, trashHand: typeof o.trashHand === 'string' && o.trashHand.trim() ? o.trashHand.trim().slice(0, 40) : undefined, trashTrigger, trashCore: o.trashCore === true, banishTo: o.banishTo && ['hand', 'summon'].includes(o.banishTo.to) ? { to: o.banishTo.to, cost: Number.isInteger(o.banishTo.cost) ? o.banishTo.cost : undefined } : undefined, trashSymbols: o.trashSymbols === true, lifeFlash: o.lifeFlash === true, alsoNamed: o.alsoNamed && (typeof o.alsoNamed.name === 'string' || Array.isArray(o.alsoNamed.families)) ? Object.assign({}, o.alsoNamed) : undefined, trashSymbolsIf: o.trashSymbolsIf && typeof o.trashSymbolsIf === 'object' && Number.isInteger(o.trashSymbolsIf.attacksGe) && o.trashSymbolsIf.attacksGe >= 1 && o.trashSymbolsIf.attacksGe <= 5 ? { attacksGe: o.trashSymbolsIf.attacksGe } : undefined, legacyExFor: o.legacyExFor && typeof o.legacyExFor === 'object' && typeof o.legacyExFor.family === 'string' && o.legacyExFor.family ? { family: o.legacyExFor.family } : undefined, handUnaffected: o.handUnaffected && typeof o.handUnaffected === 'object' ? { if: o.handUnaffected.if } : o.handUnaffected === true, deckSummon: o.deckSummon === true || undefined, handCost: o.handCost && typeof o.handCost === 'object' && Number.isInteger(o.handCost.n) ? o.handCost : undefined, colorlessIf: o.colorlessIf && typeof o.colorlessIf === 'object' ? o.colorlessIf : undefined, shamanReduction: o.shamanReduction === true || undefined, mirageNexus: o.mirageNexus && typeof o.mirageNexus === 'object' && typeof o.mirageNexus.name === 'string' && o.mirageNexus.name ? { name: o.mirageNexus.name, onlyOne: o.mirageNexus.onlyOne === true || undefined, soul: o.mirageNexus.soul === true || undefined, shieldOnly: o.mirageNexus.shieldOnly === true || undefined } : undefined, leaveSummon: o.leaveSummon && typeof o.leaveSummon === 'object' && typeof o.leaveSummon.family === 'string' && o.leaveSummon.family ? { family: o.leaveSummon.family, from: o.leaveSummon.from === 'trash' ? 'trash' : undefined, costN: Number.isInteger(o.leaveSummon.costN) && o.leaveSummon.costN >= 0 ? o.leaveSummon.costN : undefined } : undefined, targetSummon: o.targetSummon && typeof o.targetSummon === 'object' && typeof o.targetSummon.family === 'string' && o.targetSummon.family ? { family: o.targetSummon.family } : o.targetSummon && o.targetSummon.soul === true ? { soul: true } : o.targetSummon && o.targetSummon.any === true ? { any: true } : o.targetSummon && o.targetSummon.under === true ? { under: true, lv: Number(o.targetSummon.lv) || 1 } : undefined, costLife: o.costLife === true || undefined, revealAs: o.revealAs && COLORS.includes(o.revealAs.color) && typeof o.revealAs.type === 'string' && Array.isArray(o.revealAs.families) ? { color: o.revealAs.color, type: o.revealAs.type, families: o.revealAs.families.slice() } : undefined, reduceAllSlotsGe: Number.isInteger(o.reduceAllSlotsGe) && o.reduceAllSlotsGe >= 2 && o.reduceAllSlotsGe <= 9 ? o.reduceAllSlotsGe : undefined, reductionAllColors: o.reductionAllColors === true || undefined, reductionAlso: Array.isArray(o.reductionAlso) ? o.reductionAlso.filter(k => COLORS.includes(k)) : undefined, reduceIf: o.reduceIf && typeof o.reduceIf === 'object' && !Array.isArray(o.reduceIf) ? Object.assign({}, o.reduceIf) : undefined, reducePerOppReserve: o.reducePerOppReserve === true || undefined, trashUnaffected: o.trashUnaffected === true || undefined, trashOpp: o.trashOpp === true || undefined, trashCost: Number.isInteger(o.trashCost) ? o.trashCost : undefined, removedCost: Number.isInteger(o.removedCost) ? o.removedCost : undefined, soulDeploy: o.soulDeploy === true || undefined, soulBurst: o.soulBurst === true || undefined, highSpeed: o.highSpeed === true, highSpeedIf: o.highSpeedIf || undefined, highSpeedOnce: o.highSpeedOnce === true || undefined, highSpeedLv: levels[o.highSpeedLv - 1] ? o.highSpeedLv : undefined, highSpeedCost: Number.isInteger(o.highSpeedCost) ? o.highSpeedCost : undefined, highSpeedAsCost: Number.isInteger(o.highSpeedAsCost) ? o.highSpeedAsCost : undefined, highSpeedFulfil: o.highSpeedFulfil && Number.isInteger(o.highSpeedFulfil.n) ? o.highSpeedFulfil : undefined, highSpeedAny: o.highSpeedAny === true || undefined, highSpeedBeds: o.highSpeedBeds === 'destroy' || o.highSpeedBeds === 'exhaust' ? o.highSpeedBeds : undefined, flashSummon: o.flashSummon && hasMatch(o.flashSummon.nexus) ? { counterGe: Number.isInteger(o.flashSummon.counterGe) ? o.flashSummon.counterGe : 0, nexus: o.flashSummon.nexus, fromNexus: o.flashSummon.fromNexus === true || undefined, voidCores: Number.isInteger(o.flashSummon.voidCores) && o.flashSummon.voidCores >= 1 && o.flashSummon.voidCores <= 5 ? o.flashSummon.voidCores : undefined } : undefined, soulMagic: o.soulMagic || undefined, trueRelease: o.trueRelease === true || undefined, legacy: o.legacy === true || (Array.isArray(o.mechanics) && o.mechanics.includes('Legacy') && ['Spirit', 'Nexus', 'Magic'].includes(type)) || undefined, exSymbols: exSym || undefined, contractAdvent, manifest, summonIf, residual, brave, overCount } };
}
function registerImported(c) {
  CARDS_VER++;
  defCard({ id: c.id, name: c.name, type: c.type, symbol: c.symbol, colors: c.colors || undefined, cost: c.cost, symbols: c.symbols, symbolColors: c.symbolColors || undefined, rebirthTo: c.rebirthTo || undefined, rebirthSide: c.rebirthSide === true, reduction: c.reduction, levels: c.levels,
    keywords: c.keywords, families: c.families, mechanics: c.mechanics || undefined, image: c.image || '', block: c.block || '', rcode: c.rcode || '', collab: c.collab || [], bicon: c.bicon || [], imported: true, magic: c.magic || undefined, costAlt: c.costAlt || undefined, tribute: c.tribute || undefined, costPer: c.costPer || undefined, mirage: c.mirage || undefined,
    effects: c.effects || undefined, burst: c.burst || undefined, buddy: c.buddy || undefined, contract: c.contract === true, caSoul: c.caSoul === true || undefined, deckCost: c.deckCost, soulReduce: c.soulReduce === true, revive: c.revive === true, trashSoul: c.trashSoul === true, trashHand: c.trashHand || undefined, trashTrigger: c.trashTrigger || undefined, trashCore: c.trashCore || undefined, banishTo: c.banishTo || undefined, trashSymbols: c.trashSymbols === true, lifeFlash: c.lifeFlash === true, alsoNamed: c.alsoNamed || undefined, trashSymbolsIf: c.trashSymbolsIf || undefined, legacyExFor: c.legacyExFor || undefined, handUnaffected: c.handUnaffected || false, deckSummon: c.deckSummon === true || undefined, handCost: c.handCost || undefined, colorlessIf: c.colorlessIf || undefined, shamanReduction: c.shamanReduction === true || undefined, reduceIf: c.reduceIf || undefined, reduceAllSlotsGe: c.reduceAllSlotsGe || undefined, reductionAllColors: c.reductionAllColors || undefined, reductionAlso: c.reductionAlso || undefined, leaveSummon: c.leaveSummon || undefined, targetSummon: c.targetSummon || undefined, costLife: c.costLife === true || undefined, revealAs: c.revealAs || undefined, mirageNexus: c.mirageNexus || undefined, reducePerOppReserve: c.reducePerOppReserve === true || undefined, trashUnaffected: c.trashUnaffected === true || undefined, trashOpp: c.trashOpp === true || undefined, trashCost: c.trashCost, removedCost: c.removedCost, soulDeploy: c.soulDeploy === true || undefined, soulBurst: c.soulBurst === true || undefined, highSpeed: c.highSpeed === true || undefined, highSpeedIf: c.highSpeedIf || undefined, highSpeedOnce: c.highSpeedOnce === true || undefined, highSpeedLv: c.highSpeedLv || undefined, highSpeedCost: Number.isInteger(c.highSpeedCost) ? c.highSpeedCost : undefined, highSpeedAsCost: Number.isInteger(c.highSpeedAsCost) ? c.highSpeedAsCost : undefined, highSpeedFulfil: c.highSpeedFulfil && Number.isInteger(c.highSpeedFulfil.n) ? c.highSpeedFulfil : undefined, highSpeedAny: c.highSpeedAny || undefined, highSpeedBeds: c.highSpeedBeds || undefined, flashSummon: c.flashSummon || undefined, soulMagic: c.soulMagic || undefined, trueRelease: c.trueRelease === true || undefined, legacy: c.legacy === true || undefined, exSymbols: c.exSymbols || undefined, contractAdvent: c.contractAdvent || undefined, manifest: c.manifest || undefined, summonIf: c.summonIf || undefined, lvBase: c.type === 'Ultimate' ? 3 : undefined, brave: c.brave || undefined, overCount: c.overCount || undefined,
    implemented: c.type === 'Magic' ? !!(c.magic && (c.magic.effect || c.magic.by)) && !(c.residual || []).length : (!c.text || !c.text.replace(/^[ \t]*\[Teams?:[^\]\n]+\][ \t]*(?:\n|$)/m, '').trim() || (c.legacy === true && !c.text.replace(/^[ \t]*\(Legacy\)[ \t]*(?:\n|$)/m, '').trim()) || (((!!c.effects || !!c.burst || !!c.brave || !!c.overCount) || c.highSpeed === true || !!c.tribute || c.costPer != null || c.colors != null || !!c.reduceIf || !!c.legacyExFor) && c.fxComplete && !(c.residual || []).length)),    // v0.104.0: a data-field mechanic (High Speed flag, treated-as colours) is a payload of its own — keep in step with tools/card_counts.py complete() (test PA05; a card printing only its [Team: X] head counts complete too); clause coverage guarded by the A1 `residual` discipline
    partial: (c.residual || []).length > 0 || ((!!c.effects || !!c.burst || !!c.manifest || !!c.brave || !!c.overCount) && !c.fxComplete), residual: (c.residual || []).slice(),      // v0.79 (A1): a residual list alone marks a partial card (stats-only cards included)
    desc: c.text || 'Vanilla card (no effect text).' });
  IMPORTED[c.id] = c;
}
function saveImported() { try { localStorage.setItem(CARDS_KEY, JSON.stringify(Object.values(IMPORTED))); } catch (e) { /* blocked */ } }
function importCards(text) {
  let data; try { data = JSON.parse(text); } catch (e) { return { ok: 0, bad: [], fatal: 'This file is not valid JSON.' }; }
  if (data && !Array.isArray(data) && Array.isArray(data.cards)) data = data.cards;
  if (!Array.isArray(data)) return { ok: 0, bad: [], fatal: 'Expected a JSON list of cards (or {"cards":[...]}).' };
  if (data.length > 3000) return { ok: 0, bad: [], fatal: 'Too many cards in one file (max 3000).' };
  let ok = 0; const bad = [];
  data.forEach((o, i) => { const r = parseCard(o); if (r.card) { registerImported(r.card); ok++; } else bad.push(`#${i + 1}${o && o.id ? ' (' + o.id + ')' : ''}: ${r.errors.join('; ')}`); });
  saveImported();
  return { ok, bad };
}
function clearImported() {
  CARDS_VER++;
  for (const id of Object.keys(IMPORTED)) { delete CARDS[id]; delete PLAYER_DECK[id]; }
  IMPORTED = {}; saveImported(); registerPack(); saveDeck();
}
/*PACK_START*//*PACK_END*/
const PACK_IDS = new Set();
/* v0.232.1 lazy pack: a pack card is parsed the first time CARDS[id] is read (start-up budget B13: parsing all 15,548 cards at load cost about
   a quarter of the start-up). The key exists from the start and keeps its place, so Object.keys(CARDS) and its order are as before; the value
   becomes a plain data property on first use. A card whose data does not parse disappears on first read (the old loop skipped it at load). */
function packCardNow(o) {
  Object.defineProperty(CARDS, o.id, { value: undefined, writable: true, enumerable: true, configurable: true });      // as before the card existed: parseCard sees no entry
  const ver = CARDS_VER, r = parseCard(o);
  if (!r.card || r.card.id !== o.id) { delete CARDS[o.id]; PACK_IDS.delete(o.id); return undefined; }
  registerImported(r.card); delete IMPORTED[o.id]; CARDS_VER = ver;      // the set of cards did not change: caches keyed on CARDS_VER stay valid
  CARDS[o.id].imported = false; CARDS[o.id].pack = true;
  return CARDS[o.id];
}
function registerPack() {                                // built-in pack: always available, not removable, can be overridden by an import
  for (const o of BUILTIN_PACK) {
    if (!o || typeof o.id !== 'string' || !o.id) continue;
    PACK_IDS.add(o.id);
    Object.defineProperty(CARDS, o.id, { enumerable: true, configurable: true, get: () => packCardNow(o),
      set(v) { Object.defineProperty(CARDS, o.id, { value: v, writable: true, enumerable: true, configurable: true }); } });      // an import or defCard writes the card in place
  }
}
registerPack();
/*TOKENS_START*//*TOKENS_END*/
/* Token cards (v0.35): registered as Spirits with token:true ("Token Spirit" on the card); never listed in the deck builder or allowed in a Deck */
const TOKEN_IDS = new Set();
function registerTokens() {
  for (const o of BUILTIN_TOKENS) {
    if (o.type !== 'Token Spirit' && o.type !== 'Token Nexus') continue;      // v514 "Token Nexus" (Fungal Bed)
    const r = parseCard(Object.assign({}, o, { type: o.type === 'Token Nexus' ? 'Nexus' : 'Spirit' })); if (!r.card) continue;
    registerImported(r.card); delete IMPORTED[r.card.id];
    Object.assign(CARDS[r.card.id], { imported: false, token: true });   // not a pack card: never in the deck builder or the 63-card pack audit
    TOKEN_IDS.add(r.card.id);
  }
}
registerTokens();
(function loadImported() {
  try { const a = JSON.parse(localStorage.getItem(CARDS_KEY)); if (Array.isArray(a)) a.forEach(o => { const r = parseCard(o); if (r.card) registerImported(r.card); }); } catch (e) { /* ignore */ }
})();

