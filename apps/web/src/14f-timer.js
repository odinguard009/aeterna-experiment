/* ---------------------------------------------------------------------
   v0.228.0 (CrossOver gap plan, D12): TURN TIMER (Settings > Turn timer: Off / 60 / 120 / 180 s). It counts down your own turn in a small chip in the
   header; at 0 it presses the same NEXT button you would press, one step per half second, until the turn has passed. It pauses while a dialog,
   a pick or an animation is open, so it never answers a question for you, and it only runs in a live match against the CPU. Because it uses the
   normal Next action, a saved replay plays back the same moves. Display + input only: no rule changes.
   --------------------------------------------------------------------- */
let TMR = { turn: -1, g: null, left: 0, at: 0 };
function timerOn() { return !!(SETTINGS.turnTimer > 0 && G && !G.over && !G.watch && !SIM && G.active === 'player' && typeof humanCan === 'function' && humanCan()); }
function timerTick(reset) {
  const chip = $('tmr-chip'), limit = Number(SETTINGS.turnTimer) || 0;
  if (!limit || !timerOn()) { if (chip) chip.remove(); if (reset) TMR.turn = -1; return; }
  const now = Date.now();
  if (reset || TMR.g !== G || TMR.turn !== G.turnNo) { TMR = { turn: G.turnNo, g: G, left: limit, at: now }; }
  const paused = PICK || PEEK || (typeof MODAL !== 'undefined' && MODAL);
  if (paused) { TMR.at = now; } else { TMR.left -= (now - TMR.at) / 1000; TMR.at = now; }
  /** @type {any} */ let c = chip; if (!c) { c = document.createElement('div'); c.id = 'tmr-chip'; c.setAttribute('role', 'timer'); document.body.appendChild(c); }
  const s = Math.max(0, Math.ceil(TMR.left)); c.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; c.className = s <= 15 ? 'low' : ''; if (s <= 15 && s > 0 && !paused) warnOnce('t' + G.turnNo, 'warn');
  if (TMR.left <= 0 && !paused) { const b = /** @type {HTMLButtonElement|null} */ (dq('.inline-next-btn')); if (b && !b.disabled) b.click(); }
}
setInterval(() => { try { timerTick(false); } catch (e) { /* the timer is optional */ } }, 500);

/* v0.244 (unreleased, Aegis function E3): MATCH CLOCK (Settings > Match clock: Off / 10 / 20 / 30 min). A time bank for your whole side of the match (engine part
   05e-clock.js, +10 s when you end a turn). It runs only on your own turn while nothing is open (same pause rule as the turn timer) and never runs for the
   CPU. At 0 the match ends as a loss on time, like Concede. Off by default; offline matches against the CPU only. Display + input only: no rule changes. */
const MCLK_BONUS = 10;
let MCLK = { g: null, c: null, was: false };
function mclkTick() {
  const chip = $('mclk-chip'), mins = Number(SETTINGS.matchClock) || 0;
  if (!mins || !G || G.over || G.watch || SIM || G.sim) { if (chip) chip.remove(); MCLK = { g: null, c: null, was: false }; return; }
  const now = Date.now() / 1000;
  if (MCLK.g !== G) { MCLK = { g: G, c: clockNew({ bank: mins * 60, bonus: MCLK_BONUS }), was: false }; }
  const c = MCLK.c, mine = G.active === 'player' && typeof humanCan === 'function' && humanCan();
  const open = PICK || PEEK || (typeof MODAL !== 'undefined' && MODAL);
  if (G.active === 'player') { if (!c.on) clockStart(c, 'player', now); } else if (MCLK.was) { clockEndTurn(c, now); }
  MCLK.was = G.active === 'player';
  if (c.on) { if (mine && !open) { if (c.paused) clockResume(c, now); } else if (!c.paused) clockPause(c, now); }
  const left = Math.ceil(clockLeft(c, 'player', now));
  /** @type {any} */ let el = chip; if (!el) { el = document.createElement('div'); el.id = 'mclk-chip'; el.setAttribute('role', 'timer'); el.setAttribute('aria-label', 'Match clock'); document.body.appendChild(el); }
  el.textContent = `\u23F1 ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; el.className = left <= 60 ? 'low' : ''; if (left <= 60 && left > 0 && !MCLK.warned) { MCLK.warned = true; if (SETTINGS.sound) sfx('warn'); hapticFor('warn'); }
  if (clockExpired(c, now) === 'player') {
    MCLK = { g: null, c: null, was: false }; if (el) el.remove();
    modal({ uiOnly: true, title: 'Out of time', html: 'Your match clock ran out. The match is lost on time.', buttons: [{ label: 'Back to the lobby', cls: 'primary', value: true }] })
      .then(() => { SESSION++; clearPick(); G = null; switchView('view-lobby'); });
  }
}
setInterval(() => { try { mclkTick(); } catch (e) { /* the clock is optional */ } }, 500);
