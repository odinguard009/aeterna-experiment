/* ---------------------------------------------------------------------
   v0.244 (unreleased, Aegis function U18): PRACTICE BOARDS in Learn. A chapter with a practice (Summoning, Level up, Attacking, Magic) gets a "Practice" button: it
   opens a small fixture board (loadScenario, 16-events.js) with one goal in a bar at the top; do it on the real board with the real buttons and the chapter is
   marked as done. Exit leaves the board at any time. The board has no CPU turn: it only teaches the one action. Display + input only.
   --------------------------------------------------------------------- */
/** @type {Record<string, any>} */
const PRACTICE = {
  'Summoning': { goal: 'Tap the Spirit in your hand and choose Summon.', brief: 'Summoning puts a Spirit on your Field. The cost is paid from your Reserve and at least one core stays on the Spirit.', spec: { turn: 3, step: 4, players: { player: { life: 5, reserve: 3, hand: ['BS76-001'], cpu: false }, opponent: { life: 5, cpu: true } } }, done: () => G.p.player.spirits.length >= 1 },
  'Level up': { goal: 'Move cores from your Reserve onto the Spirit until it reaches level 2.', brief: 'A Spirit\'s level follows the cores on it; more cores give a higher level and more BP.', spec: { turn: 3, step: 4, players: { player: { life: 5, reserve: 3, spirits: [{ id: 'BS76-001', cores: 1 }], cpu: false }, opponent: { life: 5, cpu: true } } }, done: () => G.p.player.spirits.some(s => lvNo(s) >= 2) },
  'Magic': { goal: 'Tap Storm Draw in your hand and choose Cast, then discard when asked.', brief: 'A Magic card is used from the hand in the Main Step, pays its cost, does its effect and then goes to the Trash.', spec: { turn: 3, step: 4, players: { player: { life: 5, reserve: 4, hand: ['BS01-132'], deck: ['BS76-001', 'BS76-001', 'BS76-001'], cpu: false }, opponent: { life: 5, cpu: true } } }, done: () => !G.p.player.hand.some(h => h.id === 'BS01-132') },
  'Attacking': { goal: 'Press Next to reach the Attack Step, then tap your Spirit and attack.', brief: 'An unblocked attack removes Life equal to the Spirit\'s symbols; the attacker becomes exhausted.', spec: { turn: 3, step: 4, players: { player: { life: 5, reserve: 3, spirits: [{ id: 'BS76-001', cores: 1 }], cpu: false }, opponent: { life: 5, cpu: true } } }, done: () => G.p.opponent.life < 5 },
};
/** @type {any} */
let PRAC = null;      // { name, g, idx, finished }
/** @param {number} i */
const practiceOf = i => { const c = LEARN_CHAPS[i]; return c && PRACTICE[c[0]] ? c[0] : null; };
/** @param {string} html @param {boolean} finished */
function practiceBar(html, finished) {
  /** @type {any} */ let b = $('practice-bar');
  if (!b) { b = document.createElement('div'); b.id = 'practice-bar'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  b.className = finished ? 'done' : ''; b.innerHTML = `<span>${html}</span>${finished ? '' : '<button type="button" data-a="practice-read">Why?</button>'}<button type="button" data-a="practice-exit">${finished ? 'Back to Learn' : 'Exit'}</button>`;
}
/** @param {number} i */
function practiceStart(i) {
  const name = practiceOf(i); if (!name) return false;
  if (G && !G.over) { uiInfo('Practice', 'Finish or leave the current match first.'); return false; }
  const r = loadScenario(JSON.parse(JSON.stringify(PRACTICE[name].spec)));
  if (!r || r.error) { uiInfo('Practice', esc(String((r && r.error) || 'could not start'))); return false; }
  PRAC = { name, g: G, idx: i }; switchView('view-playmat'); render();
  practiceBar(`<b>Practice · ${esc(name)}.</b> ${esc(PRACTICE[name].goal)}`, false); return true;
}
function practiceRead() {
  if (!PRAC) return false;
  const c = LEARN_CHAPS[PRAC.idx]; uiInfo(`Chapter ${PRAC.idx + 1} · ${titleCase(c[0])}`, `<p>${esc(PRACTICE[PRAC.name].brief || '')}</p><p>${esc(c[1])}</p>`); return true;
}
function practiceExit() {
  const had = PRAC; PRAC = null; const b = $('practice-bar'); if (b) b.remove();
  SESSION++; clearPick(); G = null; switchView('view-howto'); if (had && typeof renderLearn === 'function') renderLearn();
}
function practiceTick() {
  if (!PRAC) return;
  if (G !== PRAC.g || !G) { PRAC = null; const b = $('practice-bar'); if (b) b.remove(); return; }
  let ok = false; try { ok = !!PRACTICE[PRAC.name].done(); } catch (e) { ok = false; }
  if (!ok) return;
  const d = learnDone(); if (!d.includes(PRAC.idx)) learnSave(d.concat(PRAC.idx));
  practiceBar(`<b>Well done.</b> Chapter "${esc(PRAC.name)}" is marked as done.`, true); PRAC.g = G; PRAC.finished = true;
}
setInterval(() => { try { if (PRAC && !PRAC.finished) practiceTick(); } catch (e) { /* optional */ } }, 400);
