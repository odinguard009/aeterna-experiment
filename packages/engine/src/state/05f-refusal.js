/* ---------------------------------------------------------------------
   C3: why an intent was refused. applyIntent (05c-intent.js) still answers true / false; when it says false, refusalOf names the
   most likely cause as a code the host can show (REFUSALS[code] is the player-facing text). It only reads the state and is
   called after a refusal, never to decide one, so it cannot change a rule. A refusal with no matching case is NOT_ALLOWED
   (this also covers a player who cancelled a payment or a choice).
   --------------------------------------------------------------------- */
const REFUSALS = {
  NOT_YOUR_TURN: 'It is not your turn to act.',
  BAD_INTENT: 'That action is not recognised.',
  NOT_MAIN_STEP: 'You can only do that in the Main Step.',
  CARD_NOT_FOUND: 'That card is not where the action needs it.',
  NOT_ENOUGH_CORES: 'Not enough cores to pay for that card.',
  CANNOT_PLAY: 'That card cannot be played right now.',
  ATTACK_WRONG_STEP: 'You can only attack in the Attack Step, and not on the first turn.',
  ATTACK_EXHAUSTED: 'That Spirit is exhausted and cannot attack.',
  ATTACK_FORBIDDEN: 'An effect stops that Spirit from attacking.',
  BURST_ALREADY_SET: 'You already set a Burst this turn.',
  NO_BURST: 'That card has no Burst.',
  NOT_ALLOWED: 'That action is not allowed now.'
};
const MAIN_INTENTS = ['summon', 'cast', 'burst', 'mirage', 'brave', 'manifest', 'cadvent', 'accel', 'summonRemoved', 'act', 'bcombine', 'bseparate', 'bmove', 'bflip', 'core'];
/** The code of the most likely reason the intent `it` of seat `key` was refused (a key of REFUSALS). Read-only. */
function refusalOf(key, it) {
  if (!it || typeof it !== 'object' || !INTENT_TYPES.includes(it.type)) return 'BAD_INTENT';
  if (!seatCan(key)) return 'NOT_YOUR_TURN';
  const p = G.p[key], uid = Number(it.uid);
  if (it.type === 'attack') {
    const f = fieldOf(p, uid);
    if (!f) return 'CARD_NOT_FOUND';
    if (G.step !== 5 || G.turnNo === 1) return 'ATTACK_WRONG_STEP';
    if (f.exhausted && !canPursuit(p, f)) return 'ATTACK_EXHAUSTED';
    if (cantAttack(p, f)) return 'ATTACK_FORBIDDEN';
    return 'NOT_ALLOWED';
  }
  if (MAIN_INTENTS.includes(it.type)) {
    if (!isMainStep()) return 'NOT_MAIN_STEP';
    const inst = handOf(p, uid);
    if (['summon', 'cast', 'burst', 'brave', 'manifest', 'accel'].includes(it.type) && !inst) return 'CARD_NOT_FOUND';
    if (inst && (it.type === 'summon' || it.type === 'cast')) {
      const c = CARDS[inst.id];
      if (!summonOK(p, c)) return 'CANNOT_PLAY';
      if (!canPlayCard(p, inst)) return 'NOT_ENOUGH_CORES';
    }
    if (inst && it.type === 'burst') return !CARDS[inst.id].burst ? 'NO_BURST' : p.burstSetThisTurn ? 'BURST_ALREADY_SET' : 'NOT_ALLOWED';
  }
  return 'NOT_ALLOWED';
}
