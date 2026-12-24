/* ---------------------------------------------------------------------
   WEB HOST (v0.82.0, phase F2 = M2): the browser answers the engine's port (packages/protocol/src/00p-protocol.js).
   Views redraw the page, log lines play sounds, decisions (v0.83.0, F3 = M3 part 1; records in packages/engine/src/state/05b-decide.js)
   open the modal, the field pick or the payment dialog of 10-modals.js; the action decision waits for the human's next intent.
   --------------------------------------------------------------------- */
document.title = 'Aeterna - Engine v' + VERSION;
let AUDIO = null;
function sfx(kind) {                                   // tiny synthesized sounds, no files
  if (!SETTINGS.sound || SIM) return;
  try {
    AUDIO = AUDIO || new (window.AudioContext || (/** @type {any} */ (window)).webkitAudioContext)();
    const tones = { attack: [330, 0.09, 'square'], hit: [150, 0.14, 'sawtooth'], destroy: [90, 0.2, 'sawtooth'], summon: [520, 0.1, 'triangle'], card: [700, 0.04, 'sine'], win: [880, 0.35, 'triangle'], lose: [110, 0.4, 'sine'], warn: [440, 0.16, 'square'], turn: [660, 0.25, 'triangle'] }[kind];
    if (!tones) return;
    const o = AUDIO.createOscillator(), g = AUDIO.createGain(); o.type = tones[2]; o.frequency.value = tones[0];
    g.gain.setValueAtTime(0.06, AUDIO.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, AUDIO.currentTime + tones[1]);
    o.connect(g); g.connect(AUDIO.destination); o.start(); o.stop(AUDIO.currentTime + tones[1] + 0.02);
  } catch (e) { /* audio blocked */ }
}
/* showGameOver: the result screen, apps/web/src/13x-result.js (owner review 2026-11-08 b) */
/* Board actions (v0.84.0, F3 = M3 rest): the engine asks the human seat for its next action (decision kind "action");
   buttons answer it with an intent (sendIntent). An intent sent while the engine is still running the previous one waits
   in ACT_Q (same turn only); a press while the engine is busy (G.busy: an attack resolving) is ignored, as before.
   Without a running seat loop (test boards) the intent runs at once. sendIntent resolves true / false when it was applied. */
let ACT = null, ACT_DONE = null;
const ACT_Q = [];
function actFlush() {
  const a = ACT; ACT = null; if (a) a(null);
  const d = ACT_DONE; ACT_DONE = null; if (d) d(false);
  while (ACT_Q.length) ACT_Q.shift().done(false);
}
function webAction(seat, d) {
  while (ACT_Q.length && ACT_Q[0].turn !== d.turn) ACT_Q.shift().done(false);
  if (ACT_Q.length) { const e = ACT_Q.shift(); ACT_DONE = e.done; return Promise.resolve(e.it); }
  return new Promise(res => { ACT = res; });
}
function sendIntent(it) {
  if (!G || !humanCan()) return Promise.resolve(false);
  if (!seatLoopOpen('player')) return applyIntent('player', it).catch(e => { if (e === ABORT) return false; throw e; });
  return new Promise(done => {
    if (ACT) { const a = ACT; ACT = null; ACT_DONE = done; a(it); }
    else ACT_Q.push({ it, done, turn: G.turnNo });
  });
}
function webView(ev) {
  switch (ev && ev.type) {
    case 'board': reviewNote(); render(); break;
    case 'decks': renderLobby(); renderDeckBuilder(); break;
    case 'screen': switchView(ev.id); break;
    case 'reset': actFlush(); clearPick(); closeModal(null); break;
    case 'matchEnd': actFlush(); if (!SIM) { if (!G.puzzle) resumeClear(); recordMatch(ev.winner); showGameOver(); } break;
    case 'effect': effectPanel(ev); if (ev.uid != null && !SIM && cpuSide(ev.side)) focusNew(ev.uid); if (ev.magic) playedReveal(ev, 'MAGIC'); break;
    case 'played': playedReveal(ev, 'SUMMON'); break;
    case 'core': coreFly(ev); break;
    case 'draw': drawFly(ev); break;
    case 'burst': burstFlip(ev); break;
    case 'reveal': revealView(ev); break;
    case 'acted': { const d = ACT_DONE; ACT_DONE = null; if (d) d(ev.ok); if (!ev.ok && ev.why && ev.why !== 'NOT_ALLOWED' && !SIM && humanCan()) stepWarn(REFUSALS[ev.why] || '', G.step); resumeSave(); break; }
    default: throw new Error('unknown view record: ' + JSON.stringify(ev));
  }
}
const logSound = k => { if (k) aeLater(() => { hapticFor(k); if (SETTINGS.sound) sfx(k); }); else if (SETTINGS.sound) sfx(k); };
const sfxOf = t => /^Effect · /.test(t) ? '' : (/attacks with/.test(t) ? 'attack' : /destroyed|depleted/.test(t) ? 'destroy' : /lose[s]? \d+ Life/.test(t) ? 'hit' : /summon|deploy/.test(t) ? 'summon' : /draw/.test(t) ? 'card' : '');
function choiceHTML(d) {
  if (!d.cards || !d.cards.length) return d.html || '';
  if (d.cardsStyle === 'mull') return `<div class="mull-list">${d.cards.map(id => mullCardHTML(CARDS[id], /Starting Hand/.test(d.title || ''))).join('')}</div>` + (d.html || '');
  return (d.html || '') + cardStripHTML(d.cards, d.cardsHead);
}
function webDecide(seat, d) {
  if (d && d.cpu) {                             // v0.105.0 (M6 step 1): CPU seats answer the port (no UI; the same policy as their inline CPU)
    const log = (window.__cpuDecideLog = window.__cpuDecideLog || []);
    if (log.length < 400) log.push({ s: seat, kind: d.kind, cpuK: d.cpuK || null });
    return Promise.resolve(cpuAnswer(seat, d));
  }
  /* 2026-12-23: a question opens after the cues that led to it (before: the Block question came before the attack was seen) */
  const busy = d && d.kind !== 'action' && animIdle();
  if (busy) { const s = SESSION; return busy.then(() => (s === SESSION ? askHuman(seat, d) : null)); }
  return askHuman(seat, d);
}
function askHuman(seat, d) {
  switch (d && d.kind) {
    case 'choice':
      if (Array.isArray(d.order) && d.order.length) return webOrder(d);                         // 2026-11-08: the order sheet of simultaneous effects
      if (d.confirmFx) return modal({ title: d.title, html: confirmFxHTML(d), buttons: d.buttons, peek: d.peek, wide: true });
      return modal({ title: d.title, html: choiceHTML(d), cards: d.cardsStyle === 'mull' ? undefined : d.cards, buttons: d.buttons, peek: d.peek, wide: d.wide, flash: /^⚡ Flash Timing/.test(d.title || '') ? String(d.html || '').split('<br>')[0] : undefined });
    case 'pick': return webPick(d);
    case 'payment': return webPayment(CARDS[d.card], d.cost, d.L);
    case 'info': return modal({ title: d.title, html: d.html, buttons: [{ label: 'Close', cls: 'cancel', value: null }] });
    case 'action': return webAction(seat, d);
    default: return Promise.reject(new Error('unknown decision record: ' + JSON.stringify(d)));
  }
}
bindHost({ name: 'web', view: webView, decide: webDecide, hold: k => (k === 'reveal' ? revealHold() : k === 'anim' ? animIdle() : k === 'start' ? gateOpen() : null), log(t) { logSound(sfxOf(t)); } });
