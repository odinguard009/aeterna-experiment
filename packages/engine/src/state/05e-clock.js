/* ---------------------------------------------------------------------
   MATCH CLOCK (2026-11-29, Aegis function E3; docs/ai/aegis-missing-functions.md): a chess-style time bank per seat. Pure
   arithmetic on a time value the caller passes in (no Date.now, no timers, no game state), so a host, a test and a
   replay can all drive it. One seat's bank runs at a time; stop() adds the per-turn bonus; pause() freezes it (open
   question, dialog, opponent away) and resume() continues; expired() names the seat whose bank has reached zero.
   Times are seconds. Off by default: nothing creates a clock unless the match was started with one.
   --------------------------------------------------------------------- */
/** @param {{bank?:number, bonus?:number, cap?:number}} o bank = seconds per seat, bonus = seconds added when a turn ends, cap = largest bank after a bonus */
function clockNew(o) {
  o = o || {};
  const bank = Math.max(0, Number(o.bank) || 0), bonus = Math.max(0, Number(o.bonus) || 0);
  return { bank: { player: bank, opponent: bank }, bonus, cap: Math.max(bank, Number(o.cap) || bank + bonus * 6), on: null, at: 0, paused: false };
}
/** Settle the running seat up to `now` (never below 0). */
function clockSettle(c, now) {
  if (c.on && !c.paused) c.bank[c.on] = Math.max(0, c.bank[c.on] - Math.max(0, now - c.at));
  c.at = now; return c;
}
/** Start (or switch to) a seat. The seat that was running is settled first and gets no bonus (use clockEndTurn for that). */
function clockStart(c, seat, now) { clockSettle(c, now); c.on = seat; c.paused = false; return c; }
/** The running seat finished its turn: settle, add the bonus (bounded by cap) and stop. */
function clockEndTurn(c, now) {
  clockSettle(c, now);
  if (c.on && c.bank[c.on] > 0) c.bank[c.on] = Math.min(c.cap, c.bank[c.on] + c.bonus);
  c.on = null; return c;
}
function clockPause(c, now) { clockSettle(c, now); c.paused = true; return c; }
function clockResume(c, now) { c.at = now; c.paused = false; return c; }
/** Seconds left for a seat at `now` (does not change the clock). */
function clockLeft(c, seat, now) {
  const run = c.on === seat && !c.paused ? Math.max(0, now - c.at) : 0;
  return Math.max(0, c.bank[seat] - run);
}
/** The seat whose bank is empty at `now`, or null. */
function clockExpired(c, now) { return clockLeft(c, 'player', now) <= 0 ? 'player' : clockLeft(c, 'opponent', now) <= 0 ? 'opponent' : null; }
