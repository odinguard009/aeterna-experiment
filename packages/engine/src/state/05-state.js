/* ---------------------------------------------------------------------
   GAME STATE
   --------------------------------------------------------------------- */
/* ---- settings (saved in this browser) ---- */
const SET_KEY = 'bse.settings.v1';
const PAY_DEFAULT = 'manual';      // new players pay by hand; the test copy of the game (tests/unit/lib/game.mjs) switches this to 'auto'
const SETTINGS = Object.assign({ speed: 'normal', sound: false, cpuDeck: 'random' }, (() => { try { const o = JSON.parse(localStorage.getItem(SET_KEY)); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } })());
const SPEEDS = { slow: 2.4, normal: 1.25, fast: 0.55, instant: 0.08 };   // 2026-11-09 owner: Slow was still too fast (1.8 / 1 / .45 before)   // v0.138.0: every pause (CPU thinking, steps) and every animation scales by this factor
if (!SPEEDS[SETTINGS.speed]) SETTINGS.speed = 'normal';
SETTINGS.sound = SETTINGS.sound === true;
// 2026-12-23: the old default opponent (std03) was saved with the settings; move it to a random deck once
if (!SETTINGS.deckMig) { SETTINGS.deckMig = 1; if (SETTINGS.cpuDeck === 'std03') SETTINGS.cpuDeck = 'random'; }
function saveSettings() { try { localStorage.setItem(SET_KEY, JSON.stringify(SETTINGS)); } catch (e) { /* blocked */ } }
let G = null, SESSION = 0, UID = 0, MODAL = null, REPLAY = null;
const fnv = (h, t) => { let x = h == null ? 2166136261 : h; for (let i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; } return x >>> 0; };   // running hash of the whole log (history keeps only 300 lines)
/* v0.26 input record: every prompt answer (m), field pick (k:'pick') and board action (a) of the human, in order */
function recIn(o) { if (G && G.rec && !G.rec.closed && !G.over) { let x = o; try { x = JSON.parse(JSON.stringify(o)); } catch (e) { G.rec.lossy = true; x = { lossy: true }; } G.rec.inputs.push(x); } }
let SIM_DECK_B = null;   // test hook (?sim=1 only): the second CPU deck
let SIM_DECK_B_KEY = null;   // test hook (?sim=1 only): the second CPU deck's Key Card (v0.103.0)
let SIM_HUMAN = false;   // test hook (?sim=1 only, v0.83.0): the first seat is a human whose prompts go through io.decide (headless scripted answers)
let DELAYS = 0;          // v0.87.0 (F5): engine pauses still running; engineIdle() lets tests wait on the state instead of a fixed time
/* 2026-11-29 (Aegis function E5): THINK scales every pause of one match (a Gauntlet opponent may be quick or slow); 1 for every other match; startNewGame sets it. */
let THINK = 1;
let CPU_LOOKING = false;   // CPU plan P4: a lookahead is playing out; its pauses are microtasks, so no timer of the host sees a half state
const delay = ms => CPU_LOOKING ? Promise.resolve() : new Promise(r => { DELAYS++; setTimeout(() => { DELAYS--; r(); }, SIM || (REPLAY && REPLAY.fast) ? 0 : Math.round(ms * (SPEEDS[SETTINGS.speed] || 1) * THINK)); });
/** The engine waits for nobody but a host: a prompt is open, or no engine pause is running. */
const engineIdle = () => !!MODAL || DELAYS === 0;
async function wait(ms) {
  const s = SESSION; await delay(ms);
  const h = io.hold('anim'); if (h) await h;      // 2026-11-09: the host's animations play out before the game moves on (web: animIdle)
  if (s !== SESSION) throw ABORT;
}
function log(t) { if (!G) return; G.last = t; G.history.push(t); if (!/^Effect · /.test(t)) { G.hh = fnv(G.hh, t); G.hn = (G.hn || 0) + 1; }   // v0.205.2: the effect lines are history only; replays and saved hashes stay as they were
 
  io.log(t); if (G.history.length > 800) G.history.shift(); }   // web host: sound per line (13e-host.js)

function mkInst(id) {
  const i = { uid: ++UID, id, mirage: false, cores: 0, soul: false, exhausted: false, under: [], summonedTurn: 0, bpMod: 0, inSoulState: false };
  const k = CARDS[id];
  if (k && k.type === 'Brave' && (k.families || []).includes('Imagine')) { let ex = false; Object.defineProperty(i, 'exhausted', { enumerable: true, get: () => ex && !isImagine(i), set: v => { ex = !!v; } }); }      // an Imagine Brave never exhausts (cpuRev 4)
  return i;
}
function newPlayer(key, name, cpu, counts) {
  const all = [];
  for (const [id, n] of Object.entries(counts)) for (let i = 0; i < n; i++) all.push(mkInst(id));
  let contract = null;
  const ci = all.findIndex(c => CARDS[c.id].contract);
  if (ci >= 0) contract = all.splice(ci, 1)[0];          // setup: a Contract card may be added to the starting Hand
  shuffle(all);
  const hand = all.splice(0, contract ? 3 : 4);
  if (contract) hand.push(contract);
  const P = {
    key, name, cpu, deckSize: deckTotal(counts), deck: all, hand, spirits: [], nexus: [], soulState: [], soulGone: false, standby: [], trash: [], removed: [], banished: [], barrier: [], deckUp: [],
    life: 5, lifeSoul: false, made: 8, reserve: { n: 3, soul: true }, trashCores: { n: 0, soul: false }, count: 0, void: 0, revealed: [], onceUsed: {},
    burst: null, burstSetThisTurn: false, mirage: null, mirageSetThisTurn: false, fieldMag: []
  };
  prepareTokens(P, counts);                 // Token cards are prepared outside the Deck (no shuffle, no RNG use)
  return P;
}
function contractToDeck(p) {                // setup choice (manual pp. 11, 54): a Contract card in the starting Hand goes back to the Deck, one card is drawn instead
  const i = p.hand.findIndex(h => CARDS[h.id].contract);
  if (i < 0) return false;
  p.deck.push(p.hand.splice(i, 1)[0]); shuffle(p.deck);
  const j = p.deck.findIndex(d => !CARDS[d.id].contract);        // the replacement is never another Contract card (the choice is kept)
  p.hand.push(p.deck.splice(j < 0 ? 0 : j, 1)[0]);
  return true;
}
function redrawHand(p) {                    // setup redraw (Eternal manual p.11 step 7, JP 17.1 game setup): the whole Hand, a Contract card too, goes back to the Deck; shuffle; draw 4; a Contract card cannot be added again
  p.deck.push(...p.hand.splice(0)); shuffle(p.deck); p.hand = p.deck.splice(0, 4);
}
function cpuWantsRedraw(hand, p) { return cpuPolicy(p).wantsRedraw(hand); }   // CpuPolicy (09c): the smart CPU redraws only a hand of cost 4+ cards and never gives up its Contract card
function newGame(deckA, deckB, format) {
  format = format || FORMAT;
  return {
    format, cpuRev: 6, steps: format === 'standard' ? STEPS_STANDARD : STEPS,
    p: { player: newPlayer('player', SIM ? 'Sim A' : 'You', SIM && !SIM_HUMAN, deckA), opponent: newPlayer('opponent', SIM ? 'Sim B' : 'CPU', true, deckB) },
    step: 0, turnNo: 0, active: 'player', next: 'player', over: false, winner: null, busy: true,
    last: 'Match started.', history: [], turnResolver: null, burstQ: [], evQ: []
  };
}

