/* ---------------------------------------------------------------------
   v0.244 (unreleased, Aegis function U24): AUTO-SKIP of an empty Attack Step. Settings > Skip empty steps (Off / On, Off by default). When your Attack Step
   opens and no Spirit of yours can attack (none ready, or every one is locked from attacking), the step is ended for you with the normal NEXT, one log
   line says so. Nothing else can be played in the Attack Step on your own turn (cards and abilities are Main Step actions; Flash windows open only
   inside a battle), so no choice is lost. It waits until nothing is open and the board has been quiet for two ticks, never answers a question and
   uses the same intent as the NEXT button, so a saved replay plays back the same moves. Display + input only: no rule changes.
   --------------------------------------------------------------------- */
let ASK = { key: '', n: 0 };
function autoSkipEmptyAttack() { return !!(G && !G.over && !G.watch && !SIM && G.step === 5 && G.active === 'player' && humanCan() && !G.p.player.spirits.some(s => !s.exhausted && !cantAttack(G.p.player, s) && abTaxOK(G.p.player, s))); }
function autoSkipTick() {
  if (SETTINGS.autoSkip !== 'on' || !autoSkipEmptyAttack() || PICK || PEEK || (typeof MODAL !== 'undefined' && MODAL)) { ASK = { key: '', n: 0 }; return; }
  const key = G.turnNo + ':' + G.step; ASK = ASK.key === key ? { key, n: ASK.n + 1 } : { key, n: 1 };
  if (ASK.n < 2) return;
  ASK = { key: '', n: 0 };
  log('Attack Step skipped: no Spirit can attack.'); onNext();
}
setInterval(() => { try { autoSkipTick(); } catch (e) { /* optional */ } }, 500);
