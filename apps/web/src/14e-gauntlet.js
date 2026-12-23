/* ---------------------------------------------------------------------
   v0.228.0 (CrossOver gap plan, D10): GAUNTLET. Eight named CPU opponents in a fixed order, each with a fixed ready-made deck, a play style and a
   level that rises from Easy to Hard. Beat one to unlock the next; the progress is kept on this device. The characters are Aeterna's own
   (names and colours only). A normal match against the CPU otherwise: your active deck, history and replay work as always.
   --------------------------------------------------------------------- */
const GAUNTLET_KEY = 'aeterna.gauntlet.v1';
const GAUNTLET = [
  { n: 'Ember Scout', deck: 'std01', think: 0.7, lv: 'easy', prof: 'aggressive', say: 'Fast and careless. A good first test.' },
  { n: 'Quiet Tide', deck: 'std06', think: 1.4, lv: 'easy', prof: 'defensive', say: 'Waits, blocks and counts your cores.' },
  { n: 'Iron Warden', deck: 'std04', think: 1, lv: 'normal', prof: 'balanced', say: 'Plays a bit of everything.' },
  { n: 'Gale Raider', deck: 'std03', boss: { core: 1 }, think: 0.7, lv: 'normal', prof: 'aggressive', say: 'Attacks every turn it can.' },
  { n: 'Moss Keeper', deck: 'rdb01-2', think: 1.4, lv: 'normal', prof: 'defensive', say: 'Hard to break, slow to win.' },
  { n: 'Dusk Strategist', deck: 'rbs02-5', boss: { life: 1 }, think: 1.2, lv: 'hard', prof: 'balanced', say: 'Weighs every trade.' },
  { n: 'Storm Duelist', deck: 'rbs02-1', think: 0.7, lv: 'hard', prof: 'aggressive', say: 'Pressure from the first turn.' },
  { n: 'Aeterna Sovereign', deck: 'rbs03-1', boss: { life: 1, core: 1 }, think: 1, lv: 'hard', prof: 'balanced', say: 'The last opponent.' },
];
/** @type {any} */
let GAUNT = null;      // the running gauntlet match: { i, g, counted }
function gauntletLoad() { try { const o = JSON.parse(localStorage.getItem(GAUNTLET_KEY)); return { next: Math.max(0, Math.min(GAUNTLET.length, o && o.next | 0)), clears: o && o.clears | 0 }; } catch (e) { return { next: 0, clears: 0 }; } }
function gauntletSave(o) { try { localStorage.setItem(GAUNTLET_KEY, JSON.stringify(o)); } catch (e) { /* blocked: this visit only */ } }
/** what a boss starts with, as shown to the player ('' = a normal start) */
const bossText = o => [o.boss && o.boss.life ? `+${o.boss.life} Life` : '', o.boss && o.boss.core ? `+${o.boss.core} core` : ''].filter(Boolean).join(', ');
/** the ready-made decks the CPU can use in this format, in a fixed order */
function gauntletDecks(format = FORMAT) { return PREBUILT.filter(d => !d.hidden && !d.missing && validateDeck(d.cards, format).ok).sort((a, b) => (a.id < b.id ? -1 : 1)); }
function gauntletStart() {
  const st = gauntletLoad(), i = st.next >= GAUNTLET.length ? 0 : st.next, o = GAUNTLET[i], decks = gauntletDecks();
  if (!decks.length) return info('Gauntlet', 'No ready-made CPU deck is legal in this format.');
  const d = decks.find(x => x.id === o.deck) || decks[(i * 3) % decks.length]; CPU_KEY = keyOfDeck(d.cards, d.key) || null; CPU_DECK_NAME = d.name;
  const run = startNewGame({ deckB: Object.assign({}, d.cards), keyB: CPU_KEY, lvl: o.lv, prof: o.prof, think: o.think, boss: o.boss, first: SETTINGS.firstTurn || 'coin' });
  GAUNT = { i, g: G, counted: null };
  if (G && G.meta) G.meta.cpu = `${o.n} · ${d.name}`;
  if (bossText(o)) log(`Boss: ${o.n} starts with ${bossText(o)}.`);
  run.catch(() => { /* the match was closed */ });
}
function gauntletOver() {
  const T = GAUNT; if (!T || !G || T.g !== G || !G.over) return null;
  const won = G.winner === 'player', o = GAUNTLET[T.i], st = gauntletLoad();
  if (T.counted !== G) { T.counted = G; if (won && st.next === T.i) { st.next = T.i + 1; if (st.next >= GAUNTLET.length) st.clears++; gauntletSave(st); } }
  const fin = won && T.i === GAUNTLET.length - 1;
  return modal({ uiOnly: true, title: won ? (fin ? '🏆 GAUNTLET CLEARED' : `🏆 ${o.n} defeated`) : G.winner ? `💀 ${o.n} wins` : '🏁 Draw',
    html: `<p>${fin ? 'You beat all eight opponents.' : won ? `Next: <b>${esc(GAUNTLET[T.i + 1].n)}</b>${bossText(GAUNTLET[T.i + 1]) ? ' (Boss: ' + bossText(GAUNTLET[T.i + 1]) + ')' : ''}.` : 'Try again, or change your deck first.'}</p>`,
    buttons: [{ label: won && !fin ? 'Next Opponent' : fin ? 'Start Over' : 'Retry', cls: 'primary', value: 'go' }, { label: 'Main Menu', value: 'lobby' }, ...reviewButtons(), { label: 'View Board', value: 'board' }] }).then(v => {
    if (v === 'review') reviewShow();
    else if (v === 'go') { resultBtn(false); gauntletStart(); }
    else if (v === 'lobby') { GAUNT = null; SESSION++; clearPick(); G = null; resultBtn(false); switchView('view-lobby'); }
    else resultBtn(true);
  });
}
/* v0.244 (unreleased, Aegis function E5): a portrait slot per opponent. `portrait` (an image URL or data URI, optional) is the owner's choice of art; without
   it the opponent gets an emblem: its initials on a colour taken from its name, so the same opponent always looks the same. */
function gauntletPortrait(o) {
  if (o.portrait && /^(https?:|data:image\/|\.?\.?\/)/i.test(o.portrait)) return `<img class="gnt-pt" src="${esc(o.portrait)}" alt="" width="36" height="36" loading="lazy">`;
  let h = 0; for (const ch of o.n) h = (h * 31 + ch.charCodeAt(0)) % 360;
  const ini = o.n.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return `<span class="gnt-pt gnt-em" style="background:hsl(${h} 45% 32%)" aria-hidden="true">${esc(ini)}</span>`;
}
function gauntletHTML() {
  const st = gauntletLoad();
  return GAUNTLET.map((o, i) => `<div class="drow${i === st.next ? ' on' : ''}" style="opacity:${i > st.next ? .45 : 1}">${gauntletPortrait(o)}<b>${i + 1}. ${esc(o.n)}</b> <span class="mut">${cap(o.lv)}${bossText(o) ? ' · Boss: ' + bossText(o) : ''} · ${esc(o.say)}${i < st.next ? ' · ✓' : ''}</span></div>`).join('') + (st.clears ? `<div class="mut" style="margin-top:6px">Cleared ${st.clears} time${st.clears === 1 ? '' : 's'}.</div>` : '');
}
