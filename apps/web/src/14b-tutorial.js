/* ---------------------------------------------------------------------
   v0.228.0 (CrossOver gap plan, D5): GUIDED FIRST MATCH. A real match against the Easy CPU with a fixed seed, the Standard starter deck and you
   going first, with a coach bar that gives one instruction at a time and moves on by itself when the board shows you did it (summon, end turn,
   wait for the CPU, level up, attack). Skip step and Exit are always there; a step whose action is not possible is skipped. Display only:
   the bar reads the match, it never plays for you. Progress (finished once) is the only thing stored.
   --------------------------------------------------------------------- */
const TUT_KEY = 'aeterna.tutorial.v1';
/** @type {any} */
let TUT = null;   // { i, g, base }
const tutP = () => G.p.player;
/** @type {Array<{t: string, can?: () => boolean, done: () => boolean}>} */
const TUT_STEPS = [
  { t: 'Welcome. You go first. Choose Keep Hand when asked, then press NEXT to walk through your Start, Core and Draw steps until you reach the MAIN step.', done: () => G.active === 'player' && isMainStep() },
  { t: 'Summon a Spirit: tap a Spirit card in your hand and choose Summon. Reserve cores pay its cost; at least one core stays on it.', can: () => tutP().hand.some(h => { try { return canPlayCard(tutP(), h); } catch (e) { return false; } }), done: () => tutP().spirits.length >= 1 },
  { t: 'Turn 1 has no attack. Press NEXT until the turn passes to the CPU.', done: () => G.active === 'opponent' },
  { t: 'The CPU plays its turn. Read the log line under the steps to follow it. When your turn returns, press NEXT until you reach MAIN.', done: () => G.active === 'player' && G.turnNo >= 3 && isMainStep() },
  { t: 'Level up: tap your Spirit and choose + Core to put a free Reserve core on it. More cores means a higher level and more BP.', can: () => tutP().spirits.length > 0 && (tutP().reserve.n > 0 || tutP().reserve.soul), done: () => tutP().spirits.reduce((n, s) => n + (s.cores || 0), 0) > TUT.base.cores },
  { t: 'Attack: press NEXT to reach the ATTACK step, tap a ready Spirit and choose Attack. The CPU decides whether to block.', can: () => tutP().spirits.some(s => !s.exhausted), done: () => G.battleNo > TUT.base.battle || G.p.opponent.life < TUT.base.oppLife },
  { t: 'That is the whole loop: Summon, Attack, Block, Life. Keep playing to win, or open Learn for the other chapters.', done: () => false },
];
function tutDone() { try { return localStorage.getItem(TUT_KEY) === '1'; } catch (e) { return false; } }
async function tutStart() {
  const d = PREBUILT.find(x => x.id === 'std02'); if (!d) return;
  TUT = { i: 0, g: null, base: { cores: 0, battle: 0, oppLife: 5 } };
  await startNewGame({ seed: 4242, lvl: 'easy', first: 'me', deckA: Object.assign({}, d.cards), payMode: 'auto', noHistory: true, smart: false });
  if (G && !TUT.g) { TUT.g = G; tutRebase(); } tutTick();
}
function tutRebase() { if (!TUT || !G) return; TUT.base = { cores: tutP().spirits.reduce((n, s) => n + (s.cores || 0), 0), battle: G.battleNo || 0, oppLife: G.p.opponent.life }; }
function tutSkip() { if (!TUT) return; if (TUT.i < TUT_STEPS.length - 1) { TUT.i++; tutRebase(); } tutTick(true); }
function tutExit(finished) {
  if (finished) { try { localStorage.setItem(TUT_KEY, '1'); } catch (e) { /* blocked: this visit only */ } statsFlag('guided'); }
  TUT = null; const b = $('tut-bar'); if (b) b.remove();
}
/** called after every render: moves to the next step when the current one is done (or cannot be done) and draws the bar */
function tutTick(force) {
  if (!TUT) return;
  if (!TUT.g && G && !G.over) { TUT.g = G; tutRebase(); }      // the first board of the lesson match
  if (!TUT.g) return;
  if (!G || G !== TUT.g || G.over) { tutExit(!!(G && G === TUT.g && G.over && TUT.i >= TUT_STEPS.length - 1)); return; }
  for (let n = 0; n < TUT_STEPS.length; n++) {
    const s = TUT_STEPS[TUT.i]; if (!s || TUT.i >= TUT_STEPS.length - 1) break;
    let ok = false; try { ok = s.done() || (s.can && !s.can() && G.active === 'player' && isMainStep()); } catch (e) { ok = false; }
    if (!ok) break; TUT.i++; tutRebase();
  }
  const s = TUT_STEPS[TUT.i], last = TUT.i >= TUT_STEPS.length - 1;
  /** @type {any} */ let b = $('tut-bar'); if (!b) { b = document.createElement('div'); b.id = 'tut-bar'; b.setAttribute('role', 'status'); b.setAttribute('aria-live', 'polite'); document.body.appendChild(b); }
  b.innerHTML = `<small>Lesson ${TUT.i + 1} / ${TUT_STEPS.length}</small><p>${esc(s.t)}</p><span>${last ? '<button class="btn yes" data-a="tut-end">Finish</button>' : '<button class="btn" data-a="tut-skip">Skip step</button><button class="btn cancel" data-a="tut-exit">Exit</button>'}</span>`;
}
