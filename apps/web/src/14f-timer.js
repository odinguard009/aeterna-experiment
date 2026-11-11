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
  const s = Math.max(0, Math.ceil(TMR.left)); c.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; c.className = s <= 15 ? 'low' : '';
  if (TMR.left <= 0 && !paused) { const b = /** @type {HTMLButtonElement|null} */ (dq('.inline-next-btn')); if (b && !b.disabled) b.click(); }
}
setInterval(() => { try { timerTick(false); } catch (e) { /* the timer is optional */ } }, 500);
