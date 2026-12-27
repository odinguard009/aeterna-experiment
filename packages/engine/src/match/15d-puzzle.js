/* ---------------------------------------------------------------------
   v0.262 DAILY PUZZLE: "win this turn" from a stored board (also the scenario fixtures: 16-events.js loadScenario)
   --------------------------------------------------------------------- */
/* a named board: {players:{player:{life,reserve,soul:'reserve'|'trash'|'field',count,void,trashCores,hand,deck,trash,soulState:[id|{id,as}],burst,spirits,nexus:[{id,cores,soul,exhausted,as}],cpu}}, turn, active, step}
   Writes onto the current G (a fresh newGame) and returns the named instances. Throws on a bad board. */
function buildBoard(spec) {
  if (!spec || typeof spec !== 'object' || !spec.players || typeof spec.players !== 'object') throw new Error('a scenario needs "players"');
  const refs = {};
  G.turnNo = Number.isInteger(spec.turn) ? spec.turn : 3; G.active = spec.active === 'opponent' ? 'opponent' : 'player'; G.step = Number.isInteger(spec.step) ? spec.step : 4;
  const int = (v, d) => (v == null ? d : (Number.isInteger(v) && v >= 0 && v <= 99 ? v : (() => { throw new Error('bad number ' + v); })()));
  for (const k of ['player', 'opponent']) {
    const sp = spec.players[k] || {}, p = G.p[k];
    const mk = e => { const o = typeof e === 'string' ? { id: e } : (e || {}); if (!CARDS[o.id]) throw new Error(`unknown card "${o.id}"`); const i = mkInst(o.id); if (o.as) { if (refs[o.as]) throw new Error(`alias "${o.as}" used twice`); refs[o.as] = i; } return [i, o]; };
    p.cpu = sp.cpu !== false;
    for (const z of ['hand', 'deck', 'trash', 'soulState']) { p[z] = (sp[z] || []).map(e => { const [i] = mk(e); if (z === 'soulState') i.inSoulState = true; return i; }); }
    p.spirits = []; p.nexus = []; p.removed = []; p.banished = []; p.barrier = []; p.deckUp = []; p.revealed = []; p.burst = null; p.mirage = null; p.fieldMag = []; p.limbo = null;
    if (sp.burst) { const [i] = mk(sp.burst); if (!CARDS[i.id].burst) throw new Error(`${i.id} has no Burst effect`); p.burst = i; }   // v0.55.2: a set Burst card
    let soulOnField = 0;
    for (const z of ['spirits', 'nexus']) for (const e of sp[z] || []) {
      const [i, o] = mk(e); const want = z === 'spirits' ? 'Spirit' : 'Nexus';
      if (CARDS[i.id].type !== want) throw new Error(`${o.id} is not a ${want}`);
      i.cores = int(o.cores, z === 'spirits' ? CARDS[i.id].levels[0].cores : 0); i.exhausted = !!o.exhausted; i.soul = !!o.soul; if (i.soul) soulOnField++;
      p[z].push(i);
    }
    const soul = sp.soul || (soulOnField ? 'field' : 'reserve');
    if (soulOnField > 1 || (soul === 'field') !== (soulOnField === 1)) throw new Error(`${k}: exactly one Soul Core (soul: reserve | trash | one field card with "soul": true)`);
    p.life = int(sp.life, 5); p.reserve = { n: int(sp.reserve, 3), soul: soul === 'reserve' }; p.trashCores = { n: int(sp.trashCores, 0), soul: soul === 'trash' };
    p.count = int(sp.count, 0); p.void = int(sp.void, 0);
    p.made = p.life + p.reserve.n + p.trashCores.n + p.count + p.void + fieldList(p).reduce((t, i) => t + i.cores, 0);
    p.deckSize = p.hand.length + p.deck.length + p.trash.length + p.soulState.length + p.spirits.length + p.nexus.length + (p.burst ? 1 : 0);
    const ids = {}; if (p.burst) ids[p.burst.id] = 1; for (const z of ['hand', 'deck', 'trash', 'soulState', 'spirits', 'nexus']) for (const x of p[z]) ids[x.id] = 1;
    prepareTokens(p, ids); if (sp.tokens) for (const [t, n] of Object.entries(sp.tokens)) { if (!CARDS[t] || !CARDS[t].token) throw new Error(`unknown token "${t}"`); p.tokens[t] = int(n, 0); }
  }
  checkInvariants();
  return refs;
}
/** The current board as a puzzle spec seen by `seat` (that seat becomes "player"), or null when the board holds something a spec cannot say
 *  (Brave, Ultimate, Mirage, Removed Zone, field Magic, tokens, turn-long changes): such a board is not offered as a puzzle. */
function exportBoard(seat) {
  const side = k => {
    const p = G.p[k];
    if (p.removed.length || p.banished.length || p.barrier.length || p.revealed.length || p.mirage || p.fieldMag.length || p.limbo || Object.values(p.tokens || {}).some(n => n !== TOKEN_SUPPLY)) return null;
    const card = i => i.id, field = (L, type) => L.every(i => CARDS[i.id].type === type && !i.brave && !i.braves && !i.bpMod && !(i.under && i.under.length) && !i.asSpirit)
      ? L.map(i => Object.assign({ id: i.id, cores: i.cores }, i.soul ? { soul: true } : {}, i.exhausted ? { exhausted: true } : {})) : null;
    const spirits = field(p.spirits, 'Spirit'), nexus = field(p.nexus, 'Nexus'); if (!spirits || !nexus) return null;
    const soul = p.reserve.soul ? 'reserve' : p.trashCores.soul ? 'trash' : fieldList(p).some(i => i.soul) ? 'field' : null; if (!soul) return null;
    return Object.assign({ life: p.life, reserve: p.reserve.n, soul, trashCores: p.trashCores.n, count: p.count, void: p.void, hand: p.hand.map(card), deck: p.deck.map(card), trash: p.trash.map(card), soulState: p.soulState.map(card), spirits, nexus }, p.burst ? { burst: p.burst.id } : {});
  };
  const a = side(seat), b = side(other(seat));
  return a && b ? { players: { player: a, opponent: b }, turn: G.turnNo, step: 4 } : null;
}
/** Set up a puzzle on a quiet board: nothing is written to the match history or a resume slot (G.puzzle). */
function puzzleSetup(pz) {
  SESSION++; io.view({ type: 'reset' }); seedRng(pz.seed || 1); UID = 0;
  const base = (PREBUILT.find(d => d.id === 'std01') || { cards: PRESET_DECK }).cards;
  G = newGame(base, base, pz.format); G.puzzle = pz.id; G.lvl = 'normal'; G.cpuRev = 8; G.smart = true; G.busy = false; G.payMode = 'auto';
  buildBoard(pz.board); THINK = 1;
  // every input of the CPU's choices is pinned, so the proven win exists whatever the player's settings are (style, level, format)
  for (const k of ['player', 'opponent']) { G.p[k].cpuProfile = 'balanced'; G.p[k].keySpirit = null; }
  G.active = 'player'; G.step = 4; G.p.player.cpu = false; G.p.opponent.cpu = true; G.p.player.name = 'You'; G.p.opponent.name = 'CPU';
}
/** One turn to win: the human's turn loop on the stored board; the opponent never gets a turn. */
async function puzzleRun() {
  const my = SESSION;
  try {
    await seatTurn('player');
    if (G.over || SESSION !== my) return;
    await endStep('player');
    if (!G.over && SESSION === my) win('opponent', 'the turn ended before the CPU lost its last Life');
  } catch (e) { if (e !== ABORT) throw e; }
}
