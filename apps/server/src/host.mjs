/* ---------------------------------------------------------------------
   M6 ROOM HOST (docs/ai/monorepo-plan.md M6, v0.105.0): the pure engine-port adapter of one room. The room's engine
   runs in its own node:vm context (loadEngine, packages/engine/headless.mjs) - this host binds the port io of that
   context exactly once: view events become coalesced seat-filtered frames (src/views.mjs), the bot seat answers the
   port through the engine's own cpuAnswer (the M6 plan), and the human seat's open decision is delivered to the
   transport and awaits the reply; a configured timeout answers it with cpuAnswer as well (v1 policy, never hangs).
   No transports, no packages: the ws wrapper (run.mjs) is the only caller besides the tests.
   opts.onOver(host) (optional, async) runs once when the match ends, after summary/record are set - the M7
   hook that lets run.mjs write the finished match + replay to the store; H.saved awaits it.
   --------------------------------------------------------------------- */
import { frameFor, leaks } from './views.mjs';

const deckOf = (E, d) => (typeof d === 'string' ? (E.PREBUILT.find(x => x.id === d) || { cards: null }).cards : d);

export function newRoomHost(E, opts) {
  opts = opts || {};
  const send = opts.send || (() => {});                       // send(msg, viewerKey): route to the viewers of that key
  const now = opts.now || (() => Date.now());
  const decideTimeoutMs = opts.decideTimeoutMs != null ? opts.decideTimeoutMs : null;   // null: wait forever
  const onOver = opts.onOver || null;                            // optional async(host): a finished match writes its record (M7)
  const viewers = new Set();
  const H = {
    E, started: null, over: false, error: null, summary: null, record: null, open: null, saved: null, timedOut: 0, flushes: 0,
    start: null, answer: null, answerCPU: null, snapshot: null, pending: null, register: null, unregister: null, stop: null
  };
  let dirty = false, flushTimer = null, cues = [], fight = '', field = null;
  /** What both players see happen between two frames (one frame can hold a whole turn of the bot). Built field by field from this list: no other record leaves the server,
   *  and each one names only cards the public log names too. */
  const CUES = {
    effect: e => (e.text ? { id: e.id, text: e.text, trg: e.trg, ...(e.magic ? { magic: true } : {}) } : null),
    played: e => ({ id: e.id }), burst: e => ({ id: e.id }), reveal: e => ({ ids: e.ids, src: e.src }),
    strike: e => ({ uid: e.uid, foes: e.foes, down: e.down, fall: e.fall, life: e.life, last: e.last, guard: e.guard, direct: e.direct, bp: e.bp }), guard: e => ({ uid: e.uid }),
    trigger: e => ({ id: e.id, cost: e.cost, need: e.need, hit: e.hit, guard: e.guard })
  };
  const cue = c => { cues.push(c); if (cues.length > 40) cues.shift(); };
  const note = ev => {
    if (Object.hasOwn(CUES, ev.type)) { const c = CUES[ev.type](ev); if (c) cue({ type: ev.type, side: ev.side, ...c }); return; }
    const G = ev.type === 'board' ? E.G : null; if (!G) return;
    const on = new Map(); for (const k of ['player', 'opponent']) for (const f of G.p[k].spirits.concat(G.p[k].nexus)) on.set(f.uid, k);      // how a card came and where it went (engine 08c-pictures.js); both are in the public log
    if (field) { for (const [u, side] of field) if (!on.has(u)) { cue({ type: 'exit', side, uid: u, way: E.exitWay(u) || 'stay' }); }
      for (const [u, side] of on) if (!field.has(u)) { const f = G.p[side].spirits.concat(G.p[side].nexus).find(x => x.uid === u); if (f.how) cue({ type: 'enter', side, uid: u, how: f.how, ...(f.howBy ? { by: f.howBy } : {}) }); } }
    field = on;
    const a = G.attacker, b = G.blocker, now = a ? a.uid + '|' + (b ? b.uid : '') : '';
    if (now && now !== fight) cue({ type: 'attack', side: G.p.player.spirits.includes(a) ? 'player' : 'opponent', uid: a.uid, ...(b ? { blk: b.uid } : {}) });
    fight = now;
  };

  const frameGuard = key => {
    const bad = leaks(frameFor(E, key), key);
    if (bad.length) { H.error = 'view guard: ' + bad.join('; '); return true; }   // a broken frame is dropped, never sent
    return false;
  };
  const pushFrame = (key, seen) => { if (!E.G || frameGuard(key)) return; send({ t: 'view', frame: frameFor(E, key), ...(seen && seen.length ? { cues: seen } : {}) }, key); H.flushes++; };
  const broadcast = msg => { for (const key of viewers) send(msg, key); };

  const flush = () => {
    flushTimer = null;
    if (!dirty) return;
    dirty = false;
    if (!E.G) return;
    const seen = cues; cues = [];
    if (E.G.over && !H.over) {
      H.over = true;
      H.summary = E.matchSummary();
      try { H.record = E.portRecord(); } catch (e) { H.record = null; H.error = H.error || 'record: ' + e.message; }
      for (const key of viewers) send({ t: 'over', summary: H.summary, ...(key ? { record: H.record } : {}) }, key);      // the two players get the record (decks, replay); a watcher does not
      // M7: the finished match is handed to the room's recorder (run.mjs writes it to the store). It is
      // fire-and-forget here - the summary/record are already broadcast - and H.saved lets a test await it.
      H.saved = onOver
        ? Promise.resolve().then(() => onOver(H)).catch(e => { H.error = H.error || 'onOver: ' + (e && e.message ? e.message : String(e)); return null; })
        : Promise.resolve(null);
    }
    for (const key of viewers) pushFrame(key, seen);
  };
  const schedule = () => { dirty = true; if (!flushTimer) flushTimer = setTimeout(flush, 0); };

  async function onDecide(seat, d) {
    if (d.cpu) return E.cpuAnswer(seat, d);                    // M6: the bot seat answers the port with the engine's own policy
    d = JSON.parse(JSON.stringify(d));                         // the wire copy: the record is plain data by the protocol docs
    const opened = { seat, d, since: now(), timer: null };
    H.open = opened;
    send({ t: 'decide', d, ms: decideTimeoutMs }, seat);
    const v = await new Promise(res => {
      opened.resolve = null;
      if (decideTimeoutMs != null) opened.timer = setTimeout(() => {
        if (H.open !== opened) return;
        H.timedOut++;
        const a = E.cpuAnswer(seat, d);
        H.open = null;
        send({ t: 'note', who: seat, text: 'the decision timed out; the bot answered it' }, seat);
        res(a);
      }, decideTimeoutMs);
      opened.resolve = res;
    });
    return v == null && (d.kind === 'action' || d.kind === 'payment') ? E.cpuAnswer(seat, d) : v;   // headless parity: no answer for action/payment falls back to the bot
  }

  E.bindHost({
    name: 'server',
    view(ev) {
      if (!ev || !E.VIEW_TYPES.includes(ev.type)) { H.error = 'unknown view record ' + JSON.stringify(ev); return; }   // never throw inside the engine's sync path
      if (ev.type === 'acted') broadcast({ t: 'acted', seat: ev.seat, ok: !!ev.ok, ...(ev.why ? { why: String(ev.why) } : {}) });   // v0.108.0 (M8): the online client learns an intent was refused
      note(ev);
      schedule();
    },
    log() {},
    decide: onDecide
  });

  const closeOpen = (seat, value) => {
    const o = H.open;
    if (!o || o.seat !== seat) return { ok: false, reason: 'no open decision for ' + seat };
    H.open = null;
    clearTimeout(o.timer);
    o.resolve(value);
    return { ok: true };
  };

  /** Starts the room's match once: deck/deckB are prebuilt deck ids or full {cardId: count} maps. deckB is REQUIRED:
   *  the engine's own CPU pick (cpuDeckFor) consumes the rng seed whenever the settings deck is not legal in the room's
   *  format, which shifts every draw after it - the recorded run could then never replay the record it just wrote
   *  (the replay passes deckB concretely, see runPortRecord). seed omitted is a real random seed; keyA/keyB: optional
   *  Key Spirit ids. The engine promise is fire-and-forget: the io events (frames, decides, over) drive everything else. */
  H.start = cfg => {
    cfg = cfg || {};
    if (H.started) return { ok: false, reason: 'the match already started' };
    const A = deckOf(E, cfg.deck);
    if (!A) return { ok: false, reason: 'unknown deck ' + JSON.stringify(cfg.deck) };
    const B = cfg.deckB == null ? null : deckOf(E, cfg.deckB);
    if (!B) return { ok: false, reason: 'deckB is required and must be a known deck id (got ' + JSON.stringify(cfg.deckB) + ')' };
    H.started = { deck: JSON.parse(JSON.stringify(A)), deckB: (typeof cfg.deckB === 'string' ? cfg.deckB : null), seed: cfg.seed != null ? ((cfg.seed >>> 0) || 1) : undefined, at: now() };
    E.startNewGame({ seed: cfg.seed != null ? ((cfg.seed >>> 0) || 1) : undefined, deckA: A, deckB: B, noHistory: true, humanB: !!cfg.humanB, payMode: 'auto', keyA: cfg.keyA != null ? cfg.keyA : null, keyB: cfg.keyB != null ? cfg.keyB : null }).catch(e => {
      if (e === E.ABORT || H.over) return;                     // H.stop aborts the match on purpose: not a room error
      H.error = 'match threw: ' + (e && e.message ? e.message : String(e));
      broadcast({ t: 'error', fatal: true, message: H.error });
    });
    return { ok: true };
  };
  /** Stops the room (tests and the server close): the open decision and its timeout timer are dropped and the engine's match aborts. */
  H.stop = () => {
    const o = H.open;
    if (o) { H.open = null; clearTimeout(o.timer); }
    try { E.closeMatch(); } catch (e) { /* the aborted chains may rethrow through closed timers: the room is dead anyway */ }
  };
  /** The human seat answers the open decision with a plain value. */
  H.answer = (seat, v) => closeOpen(seat, JSON.parse(JSON.stringify(v === undefined ? null : v)));
  /** The scripted/reconnected client's fallback: the engine's own CPU re-derives the answer of the open decision. */
  H.answerCPU = seat => {
    const o = H.open;
    return o && o.seat === seat ? closeOpen(seat, E.cpuAnswer(seat, o.d)) : { ok: false, reason: 'no open decision for ' + seat };
  };
  /** The current frame of a viewer key (null before the match started) and the open decision (reconnect sends both). */
  H.snapshot = key => (E.G ? frameFor(E, key) : null);
  H.pending = () => (H.open ? { seat: H.open.seat, d: JSON.parse(JSON.stringify(H.open.d)) } : null);
  /** A viewer attached: the current frame, then the open decision if the viewer owns it (one reconnect call). */
  H.register = key => {
    key = key === undefined ? null : key;
    viewers.add(key);
    pushFrame(key);
    const o = H.pending();
    if (o && o.seat === key) send({ t: 'decide', d: o.d, ms: decideTimeoutMs == null ? null : Math.max(0, decideTimeoutMs - (now() - H.open.since)) }, key);
  };
  H.unregister = key => { viewers.delete(key === undefined ? null : key); };
  return H;
}
