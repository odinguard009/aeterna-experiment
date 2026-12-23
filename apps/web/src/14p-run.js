/* ---------------------------------------------------------------------
   2026-12-23: RUN (draft). Start with a ready-made deck, beat seven CPU opponents in a row. After each win pick one of three complete
   cards: it replaces three copies in the run deck. One loss ends the run. The run has its own storage key and never touches the deck
   slots. Opponents are the first seven of the Gauntlet (names, levels, styles).
   --------------------------------------------------------------------- */
const RUN_KEY = 'aeterna.run.v1', RUN_LEN = 7;
/** @type {any} */
let RUNM = null;      // the running run match: { g }
function runLoad() { try { const o = JSON.parse(localStorage.getItem(RUN_KEY)) || {}; return { run: o.run && o.run.deck ? o.run : null, best: o.best | 0, clears: o.clears | 0 }; } catch (e) { return { run: null, best: 0, clears: 0 }; } }
function runSave(o) { try { localStorage.setItem(RUN_KEY, JSON.stringify(o)); } catch (e) { /* blocked: this visit only */ } }
const runComplete = id => !!CARDS[id] && CARDS[id].implemented !== false && !CARDS[id].partial;
/** a small own random stream: offers are fixed for a run and a stage (a reload cannot reroll), and the match stream is not touched */
function runRand(seed) { let a = seed >>> 0 || 1; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; }
/** the run deck after taking `id`: three copies of the closest cards (same type first, then cost) make room; null when not legal */
function runSwap(cards, id, key, format = FORMAT) {
  const c = CARDS[id], d = Object.assign({}, cards), n = Math.min(3, 3 - (d[id] || 0));
  let left = n;
  const out = Object.keys(d).filter(x => x !== id && x !== key && CARDS[x] && !CARDS[x].contract)
    .sort((a, b) => (CARDS[a].type === c.type ? 0 : 1) - (CARDS[b].type === c.type ? 0 : 1) || Math.abs(CARDS[a].cost - c.cost) - Math.abs(CARDS[b].cost - c.cost) || (a < b ? -1 : 1));
  for (const x of out) { while (left && d[x] > 0) { d[x]--; left--; } if (!d[x]) delete d[x]; if (!left) break; }
  if (!n || left) return null;
  d[id] = (d[id] || 0) + n;
  return validateDeck(d, format).ok ? d : null;
}
/** three different complete cards of the deck's main colour that keep the deck legal */
function runOffers(run, format = run.format) {
  const count = {};
  for (const [id, n] of Object.entries(run.deck)) if (CARDS[id]) count[CARDS[id].symbol] = (count[CARDS[id].symbol] || 0) + n;
  const main = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
  const pool = Object.keys(CARDS).filter(id => { const c = CARDS[id]; return c.symbol === main && ['Spirit', 'Magic', 'Nexus'].includes(c.type) && !c.token && !c.contract && c.desc && runComplete(id) && !run.deck[id] && !legalityOf(id, format); }).sort();
  const rnd = runRand(run.seed + run.stage * 7919), out = [], names = new Set();
  for (let t = 0; t < 400 && out.length < 3 && pool.length; t++) {
    const id = pool[Math.floor(rnd() * pool.length)];
    if (!names.has(CARDS[id].name) && runSwap(run.deck, id, run.key, format)) { names.add(CARDS[id].name); out.push(id); }
  }
  return out;
}
/** a new run: a legal ready-made deck made of complete cards only */
function runNew(seed, format = FORMAT) {
  const all = gauntletDecks(format), full = all.filter(d => Object.keys(d.cards).every(runComplete));
  const decks = full.length ? full : all;
  if (!decks.length) return null;
  const d = decks[seed % decks.length];
  return { seed, format, stage: 0, name: d.name, deck: Object.assign({}, d.cards), key: keyOfDeck(d.cards, d.key), picks: [], pick: false };
}
/** book the result of the current stage: a win moves on (and owes a pick), anything else ends the run */
function runResult(st, won) {
  const r = st.run; if (!r) return st;
  if (!won) return Object.assign(st, { run: null });
  r.stage++; st.best = Math.max(st.best, r.stage);
  if (r.stage >= RUN_LEN) { st.clears++; st.run = null; } else r.pick = true;
  return st;
}
async function runPickCard() {
  const st = runLoad(), r = st.run; if (!r || !r.pick) return;
  const ids = runOffers(r);
  if (ids.length) {
    const v = await modal({ uiOnly: true, wide: true, noClose: true, title: `Run · choose a card (stage ${r.stage + 1}/${RUN_LEN})`,
      html: `<p>It replaces three copies in your run deck.</p><div class="run-offers" style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">${ids.map(id => `<div style="width:148px">${cardFaceHTML(CARDS[id], false)}<div class="mut" style="font-size:12px;white-space:pre-line">${esc(CARDS[id].desc)}</div></div>`).join('')}</div>`,
      buttons: [...ids, 'skip'].map(id => ({ label: id === 'skip' ? 'Skip' : CARDS[id].name, cls: id === 'skip' ? '' : 'blue', value: id })) });
    if (v == null) return;
    const d = v === 'skip' ? null : runSwap(r.deck, v, r.key, r.format);
    if (d) { r.deck = d; r.picks.push(v); }
  }
  r.pick = false; runSave(st); renderPlay();
}
async function runStart() {
  const st = runLoad();
  if (!st.run) { st.run = runNew(Date.now() >>> 0); if (!st.run) return info('Run', 'No ready-made deck is legal in this format.'); runSave(st); }
  if (st.run.format !== FORMAT) return info('Run', `This run is in ${fmtName(st.run.format)}. Switch the format to continue it.`);
  if (st.run.pick) await runPickCard();
  const r = runLoad().run; if (!r || r.pick) return;
  const o = GAUNTLET[r.stage], decks = gauntletDecks(), d = decks[(r.seed + r.stage * 3 + 1) % decks.length];
  CPU_KEY = keyOfDeck(d.cards, d.key) || null; CPU_DECK_NAME = d.name; GAUNT = null;
  const run = startNewGame({ deckA: Object.assign({}, r.deck), keyA: r.key, deckB: Object.assign({}, d.cards), keyB: CPU_KEY, lvl: o.lv, prof: o.prof, think: o.think, first: SETTINGS.firstTurn || 'coin' });
  RUNM = { g: G, counted: null };
  if (G && G.meta) { G.meta.you = `Run · ${r.name}`; G.meta.cpu = `${o.n} · ${d.name}`; }
  run.catch(() => { /* the match was closed */ });
}
function runOver() {
  const T = RUNM; if (!T || !G || T.g !== G || !G.over) return null;
  const won = G.winner === 'player';
  if (T.counted === null) { const st = runLoad(); T.counted = st.run ? st.run.stage : 0; runSave(runResult(st, won)); }
  const st = runLoad(), fin = won && T.counted + 1 >= RUN_LEN;
  return modal({ uiOnly: true, title: fin ? '🏆 RUN CLEARED' : won ? `🏆 Stage ${T.counted + 1} won` : '💀 Run over',
    html: `<p>${fin ? 'You beat all seven opponents.' : won ? `Next: <b>${esc(GAUNTLET[T.counted + 1].n)}</b>.` : `You reached stage ${T.counted + 1}. Best: ${st.best} win${st.best === 1 ? '' : 's'}.`}</p>`,
    buttons: [{ label: won && !fin ? 'Continue' : 'New Run', cls: 'primary', value: 'go' }, { label: 'Main Menu', value: 'lobby' }, ...reviewButtons(), { label: 'View Board', value: 'board' }] }).then(v => {
    if (v === 'review') reviewShow();
    else if (v === 'go') { resultBtn(false); runStart(); }
    else if (v === 'lobby') { RUNM = null; SESSION++; clearPick(); G = null; resultBtn(false); switchView('view-lobby'); }
    else resultBtn(true);
  });
}
function runHTML() {
  const st = runLoad(), r = st.run;
  return `<div class="mut">${r ? `Stage <b>${r.stage + 1}/${RUN_LEN}</b> · ${esc(r.name)} · next: <b>${esc(GAUNTLET[r.stage].n)}</b>` : 'Start with a ready-made deck. After each win, add a new card. One loss ends the run.'}</div>`
    + (r && r.picks.length ? `<div class="mut">Added: ${r.picks.map(id => esc(CARDS[id] ? CARDS[id].name : id)).join(', ')}</div>` : '')
    + `<div class="mut">Best: ${st.best} win${st.best === 1 ? '' : 's'}${st.clears ? ` · cleared ${st.clears}×` : ''}</div>`;
}
