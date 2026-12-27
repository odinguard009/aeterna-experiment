/* ---------------------------------------------------------------------
   REPLAY RECORDS (v0.85.0, phase F4 = monorepo step M4 part 1; docs/ai/monorepo-plan.md "Design" 2)
   Port input record (v 2): what a host answered through io.decide, so any host re-runs the match: the web game, the
   headless runner (packages/engine/headless.mjs replayPort) and later the server. Kept in G.prec by every match:
     {v: 2, build, seed, format, sim, watch, deckA, deckB, human: [seat], cpu: {profiles, fuzz} | null,
      answers: [{s: seat, k: kind, v: answer}], wait: {s, k} | null (a decision is open), final: matchSummary() | absent}
   Answers come from 05b-decide.js (portAsk): choices, picks, payments, info, and the action intents of 05c-intent.js.
   CPU seats answer the port too (v0.105.0, M6 step 1); the replay re-derives their decisions locally with cpuAnswer - a
   record holds each CPU answer only as the witness of a port round. Records of older builds have no CPU answers and
   replay the same way. portRecord() adds `cut` {log, hash} (the log count and hash at a
   moment a decision is open), so a record of an unfinished match is checked up to that moment. The record depends on the
   engine version (`build`); the v1 record of v0.26 (G.rec, web clicks) stays for the browser replay.
   Viewer replay (v 1): {v: 1, kind: 'aeterna-viewer', build, seed, frames: [boardSnapshot()]}: plain board frames that
   play back without the engine; exported from a port record by headless viewerReplay().
   --------------------------------------------------------------------- */
function newPortRecord(seed, deckA, deckB, watch, keyA, keyB) {
  const human = ['player', 'opponent'].filter(k => G.p[k] && !G.p[k].cpu);
  return { v: 2, build: VERSION, fp: ENGINE_FP, s: SESSION, seed, format: FORMAT, sim: SIM, watch: !!watch, deckA: Object.assign({}, deckA), deckB: Object.assign({}, deckB), human, lvl: G.lvl, cpuRev: G.cpuRev, smart: !!G.smart, payPick: !!G.payPick, payMode: G.payMode, first: G.rec.first, prof: G.rec.prof, keyA: keyA || null, keyB: keyB || null, keyW: KEY_WEIGHT,
    cpu: SIM ? { profiles: Object.assign({}, CPU_SIM_PROFILES), fuzz: Object.assign({}, FUZZ), legacy: Object.assign({}, CPU_LEGACY) } : null, answers: [], wait: null, ...(G.rec.boss ? { boss: G.rec.boss } : {}) };
}
/** A copy of the current match's port record; `cut` when a decision is open now (the match waits for a host). */
function portRecord() {
  if (!G || !G.prec) return null;
  const r = JSON.parse(JSON.stringify(G.prec)); delete r.s;
  if (G.prec.wait && !G.over) r.cut = { log: G.hn || 0, hash: (G.hh >>> 0).toString(16) };
  delete r.wait;
  return r;
}
/** One viewer-replay frame: the visible board as plain data. No argument keeps the local viewer semantics of v0.104:
 *  a CPU seat's Hand and Burst are a count / "set", the human's own are shown. M6 server (v0.105.0): pass the room seat
 *  key ('player' / 'opponent') to stream that seat its full Hand and Burst only, or null for a spectator who is shown
 *  every Hand as a count and every Burst as "set" - hidden-card ids never leave the server through this filter. */
/** what the seat may start now in its Main Step from a place other than the Hand and the Field: [{z: zone box, t: intent, uid, id, idx}] (the offline zone dialogs offer the same) */
function zoneMoves(p) {
  if (G.over || G.active !== p.key || !isMainStep()) return [];
  const out = [], add = (z, t, x, idx) => out.push({ z, t, uid: x.uid, id: x.id, idx });
  for (const x of zoneActs(p).concat(p.mirage ? [p.mirage] : [])) { const z = p.trash.includes(x) ? 'trash' : p.soulState.includes(x) ? 'soulstate' : p.hand.includes(x) ? 'hand' : p.mirage === x ? 'burst' : 'removed'; for (const a of activatable(p, x, 'MAIN')) add(z, 'act', x, a.idx); }
  for (const x of reviveTargets(p)) add('soulstate', 'revive', x);
  for (const x of cadvSources(p)) if (p.soulState.includes(x) && contractAdventTargets(p, x, 'main').length) add('soulstate', 'cadvent', x);
  for (const x of p.soulState) { const c = CARDS[x.id]; if (c.mirage && c.mirageNexus && c.mirageNexus.soul && mirageUsable(p, x)) add('soulstate', 'mirage', x); }
  for (const x of removedSummonable(p)) add('removed', 'summonRemoved', x);
  return out;
}
function boardSnapshot(viewerKey) {
  // h / bp (v0.108.0, M8 online client): the online board reads a frame without the engine, so a field card carries its
  // heavy flag and its current BP as the engine computes them (buffs, Brave and Over Count included) - display only.
  const fc = f => ({ id: f.id, uid: f.uid, c: f.cores, s: f.soul ? 1 : 0, x: f.exhausted ? 1 : 0, h: f.heavy ? 1 : 0, lv: lvNo(f), bp: bpOf(f), u: f.under.length ? f.under.map(x => x.id) : undefined, fd: f.fd && f.fd.length ? f.fd.length : undefined, b: f.brave ? f.brave.id : undefined, xb: f.xb && f.xb.length ? f.xb.map(x => x.id) : undefined });
  const local = viewerKey === undefined;         // the same call as every viewer replay up to v0.104
  const side = p => ({
    name: p.name, life: p.life, ls: p.lifeSoul ? 1 : 0, res: p.reserve.n, rs: p.reserve.soul ? 1 : 0, tc: p.trashCores.n, ts: p.trashCores.soul ? 1 : 0, count: p.count, void: p.void, deck: deckLeft(p),
    hand: local ? (p.cpu ? p.hand.length : p.hand.map(h => h.id)) : (p.key === viewerKey ? p.hand.map(h => h.id) : p.hand.length),
    hu: !local && p.key === viewerKey ? p.hand.map(h => h.uid) : undefined,   // v0.108.0 (M8): the seat's hand uids, same order as `hand`, so the online client can send intents by uid
    ks: !local && p.keySpirit && fieldList(p).some(f => f.id === p.keySpirit) ? p.keySpirit : undefined,      // v0.275.0: the Key Card, told only while it is on the Field (everybody sees it there)
    spirits: p.spirits.map(fc), nexus: p.nexus.map(fc), trash: p.trash.map(x => x.id), soulState: p.soulState.map(x => x.id),
    removed: p.removed.map(x => x.faceDown && !local && p.key !== viewerKey ? 'set' : x.id).concat((p.barrier || []).map(x => !local && p.key !== viewerKey ? 'set' : x.id)), banished: p.banished.map(x => x.id), burst: p.burst ? (local ? (p.cpu ? 'set' : p.burst.id) : (p.key === viewerKey ? p.burst.id : 'set')) : null, mirage: p.mirage ? p.mirage.id : null, fieldMag: (p.fieldMag || []).map(x => x.id), fmu: (p.fieldMag || []).length ? p.fieldMag.map(x => x.uid) : undefined, za: !local && p.key === viewerKey ? zoneMoves(p) : undefined
  });
  // v0.110.0 (M8 part 3): log = the recent game log for the online client's log panel. Only for a seat view
  // (local viewer replays keep their own record and need no log); capped so the frame stays bounded. The log
  // is shared public text (face-down Bursts and draws are never logged by name), so it carries no hidden cards.
  const log = !local ? G.history.slice(-200) : undefined;
  return { t: G.turnNo, st: G.step, sn: G.steps[G.step] || '', steps: G.steps.slice(), a: G.active, n: G.hn || 0, last: G.history.length ? G.history[G.history.length - 1] : '', log, over: !!G.over, w: G.winner || null, p: { player: side(G.p.player), opponent: side(G.p.opponent) } };
}
/** Report package (v0.226.0): everything needed to replay a problem without the reporter: the port record (seed, decks, every answer;
 *  cut at the open decision), the last 30 log lines, the visible board, version, format, pay mode and device. Display data only. */
function reportPackage(note, device) {
  if (!G) return null;
  return { v: 1, kind: 'aeterna-report', build: VERSION, format: FORMAT, payMode: G.payMode, device: device || {}, note: String(note || '').slice(0, 1000), over: !!G.over,
    turn: G.turnNo, step: G.steps[G.step] || '', log: G.history.slice(-30).map(h => String(h && h.text || h)), board: boardSnapshot(), port: portRecord() };
}
/** Re-runs a port record in this engine (any host: headless, or the web page when no match is open). Every decision is
 *  answered from the record in order (same seat and kind, else "diverged at answer N"); the host is restored afterwards.
 *  Resolves { ok, reason, at, total, over, final, same, cut, sameCut, build, recBuild, frames? } (frames: viewer: true).
 * @returns {Promise<PortRunResult>} */
async function runPortRecord(rec, opts) {
  opts = opts || {};
  if (rec && rec.port && rec.port.v === 2) rec = rec.port;           // a fuzz case file
  if (!rec || rec.v !== 2 || !Array.isArray(rec.answers) || !rec.deckA || !rec.deckB || rec.seed == null) return { ok: false, reason: 'not a port record (v 2)' };
  if (!!rec.sim !== SIM) return { ok: false, reason: rec.sim ? 'a CPU-vs-CPU sim record: replay it with packages/engine/headless.mjs --replay' : 'a record of a real match: this page runs sims only' };
  const frames = [], MAXF = opts.maxFrames || 4000, fmt = FORMAT, errors = [];
  let i = 0, stop = null, last = '';
  const never = () => new Promise(() => {});
  const prev = bindHost({
    name: 'replay',
    view(ev) { if (opts.viewer && ev.type === 'board' && G && frames.length < MAXF) { const f = JSON.stringify(boardSnapshot()); if (f !== last) { frames.push(JSON.parse(f)); last = f; } } },
    log() {},
    decide(seat, d) {
      if (stop) return never();
      // v0.105.0 (M6 step 1): CPU seats are re-derived here exactly as the answering host did (cpuAnswer). The record
      // holds those answers as the witness only - consuming them would skip the inner CPU RNG draws (the fuzzer) and shift the stream.
      if (d && d.cpu) return Promise.resolve(cpuAnswer(seat, d));
      if (rec.human) while (i < rec.answers.length && !rec.human.includes(rec.answers[i].s)) i++;   // skip the CPU witness entries
      const a = rec.answers[i];
      if (a && a.s === seat && a.k === d.kind) { i++; return Promise.resolve(a.v); }
      if (!a) { stop = 'end'; return never(); }                     // the record ends: the match waits here
      stop = `diverged at answer ${i}: the engine asks ${seat} for ${d.kind}, the record has ${a.s} ${a.k}`; return never();
    }
  });
  const fast = REPLAY, simH = SIM_HUMAN, prof = CPU_SIM_PROFILES, fz = FUZZ, lg = CPU_LEGACY;
  REPLAY = { fast: true, i: 0, port: true };
  if (rec.format && rec.format !== FORMAT) setFormat(rec.format);
  if (SIM) { SIM_HUMAN = (rec.human || []).includes('player'); CPU_SIM_PROFILES = Object.assign({}, rec.cpu && rec.cpu.profiles); FUZZ = Object.assign({}, rec.cpu && rec.cpu.fuzz); CPU_LEGACY = Object.assign({}, rec.cpu && rec.cpu.legacy); }
  const t0 = Date.now(), timeoutMs = opts.timeoutMs || 60000;
  /** @type {PortRunResult} */
  let res;
  try {
    startNewGame({ seed: rec.seed, deckA: rec.deckA, deckB: rec.deckB, noHistory: true, humanB: (rec.human || []).includes('opponent'), watch: !!rec.watch, keyA: rec.keyA, keyB: rec.keyB, lvl: rec.lvl || 'normal', cpuRev: rec.cpuRev || 1, smart: !!rec.smart, payPick: !!rec.payPick, payMode: rec.payMode || 'auto', first: rec.first || 'coin', prof: rec.prof || null, boss: rec.boss || null }).catch(e => { if (e !== ABORT && errors.length < 3) errors.push(String(e && e.message)); });
    while (!(G && G.over) && !stop && !errors.length && Date.now() - t0 < timeoutMs) await new Promise(r => setTimeout(r, 2));
    const over = !!(G && G.over), final = over ? matchSummary() : null, cut = G ? { log: G.hn || 0, hash: (G.hh >>> 0).toString(16) } : null;
    const same = !!(rec.final && final && ['winner', 'turn', 'log', 'hash'].every(k => rec.final[k] === final[k]));
    const sameCut = !!(rec.cut && cut && stop === 'end' && rec.cut.log === cut.log && rec.cut.hash === cut.hash);
    const humanN = rec.human ? rec.answers.filter(x => rec.human.includes(x.s)).length : rec.answers.length;      // v0.105.0 (M6 step 1): only the human answers are consumed; a CPU witness may stay over
    const reason = errors.length ? 'error: ' + errors[0] : stop && stop !== 'end' ? stop : !over && !stop ? 'time limit' : over && i < humanN ? `${humanN - i} answers are left after the end of the match` : '';
    res = { ok: !reason, reason, at: i, total: rec.answers.length, over, final, same, cut, sameCut, build: VERSION, recBuild: rec.build, fp: ENGINE_FP, recFp: rec.fp || null };
    if (!res.ok && rec.fp && rec.fp !== ENGINE_FP) res.reason = `the engine code changed since this record (${rec.fp} -> ${ENGINE_FP}): ${res.reason}`;      // B2: a divergence of an older engine is named, not mistaken for a new bug
    if (opts.viewer) res.frames = frames;
  } finally {
    io.host = prev; REPLAY = fast; if (FORMAT !== fmt) setFormat(fmt);
    if (SIM) { SIM_HUMAN = simH; CPU_SIM_PROFILES = prof; FUZZ = fz; CPU_LEGACY = lg; }
    if (opts.close) { SESSION++; G = null; }                         // the web page: drop the replayed (maybe waiting) match
  }
  return res;
}
/** Take back (2026-11-29, Aegis function E2): undo the last board action of the human seat while a human decision is open.
 *  The port record is replayed from the seed up to (not including) that action, every human answer served from the record and
 *  every CPU decision re-derived, exactly as runPortRecord does; then the live host takes the match over at the very decision that
 *  was open before the dropped action, so the state is identical to the one the player saw then (same log hash). Everything after the
 *  dropped action (the action, the prompts it opened, the CPU's replies) is gone. Resolves { ok, reason?, dropped } and does not wait for
 *  the match: the engine continues on its own. Limits: the match keeps its port record (`prec`) but not the legacy input list `rec`, so a
 *  taken-back match cannot be stored in the replay history from `rec`; an online room is not taken back here. */
function takeBack() {
  const g = G, r = g && g.prec;
  if (!g || g.over || !r || !r.wait) return { ok: false, reason: 'no open decision' };
  const rec = portRecord(), human = rec.human || ['player'];
  if (!human.includes(r.wait.s)) return { ok: false, reason: 'the open decision is not the human\'s' };
  let idx = -1;
  rec.answers.forEach((a, k) => { if (human.includes(a.s) && a.k === 'action') idx = k; });
  if (idx < 0) return { ok: false, reason: 'nothing to take back' };
  const dropped = rec.answers.length - idx;
  replayInto(rec, rec.answers.slice(0, idx), g.meta, human);
  return { ok: true, dropped };
}
/** Resume a saved match (2026-11-29, Aegis function U21): replays a whole port record, every human answer served from it, and hands the live host
 *  the decision that was open when it was saved. `meta` is the history entry data of the match ({fmt, you, cpu}). The record must be a complete
 *  port record of an unfinished match (no `final`). Resolves { ok, reason? }; the engine continues on its own. */
function resumeMatch(rec, meta) {
  if (G && !G.over) return { ok: false, reason: 'a match is open' };
  if (!rec || rec.v !== 2 || !Array.isArray(rec.answers) || rec.seed == null || !rec.deckA || !rec.deckB || rec.final) return { ok: false, reason: 'not an unfinished match record' };
  replayInto(rec, rec.answers.slice(), meta, rec.human || ['player']);
  return { ok: true };
}
/** v0.264 Practice from a turn of a finished match: the record is replayed up to the player's first action of turn `turn` (or later), then the
 *  live host takes over. No history entry, no statistics: it is not the same match any more. */
function retryMatch(rec, turn) {
  if (G && !G.over) return { ok: false, reason: 'a match is open' };
  if (!rec || rec.v !== 2 || !Array.isArray(rec.answers) || rec.seed == null || !rec.deckA || !rec.deckB || !(turn > 0)) return { ok: false, reason: 'no match record' };
  replayInto(rec, rec.answers.slice(), null, rec.human || ['player'], turn);
  return { ok: true };
}
function replayInto(rec, prefix, meta, human, stopTurn) {
  const fast = REPLAY, practice = !!stopTurn || !!(G && G.practice);      // a taken-back practice stays practice
  SESSION++; io.view({ type: 'reset' });                       // the live host drops its open prompt before the replay host takes over
  let i = 0, live = null;
  const handBack = () => { bindHost(live); REPLAY = fast; };
  live = bindHost({
    name: 'takeback', view() {}, log() {}, hold: () => null,
    decide(seat, d) {
      if (d && d.cpu) return Promise.resolve(cpuAnswer(seat, d));
      if (stopTurn && d.kind === 'action' && d.turn >= stopTurn && human.includes(seat)) { handBack(); io.view({ type: 'board' }); return live.decide(seat, d); }
      while (i < prefix.length && !human.includes(prefix[i].s)) i++;
      const a = prefix[i];
      if (a && a.s === seat && a.k === d.kind) { i++; return Promise.resolve(a.v); }
      handBack(); io.view({ type: 'board' });                  // the record is used up: the live host asks this decision itself
      return live.decide(seat, d);
    }
  });
  REPLAY = { fast: true, i: 0, port: true };
  startNewGame({ seed: rec.seed, deckA: rec.deckA, deckB: rec.deckB, noHistory: true, humanB: human.includes('opponent'), watch: !!rec.watch, keyA: rec.keyA, keyB: rec.keyB, lvl: rec.lvl || 'normal', cpuRev: rec.cpuRev || 1, smart: !!rec.smart, payPick: !!rec.payPick, payMode: rec.payMode || 'auto', first: rec.first || 'coin', prof: rec.prof || null, boss: rec.boss || null }).catch(e => { if (e !== ABORT) throw e; });
  if (meta && G) G.meta = meta;                                // the history entry of the match stays the same one
  if (practice && G) G.practice = true;
}
/** Viewer replay (v 1) of a port record: board frames that play back in any later version without the engine. */
async function viewerReplayOf(rec, opts) {
  const r = await runPortRecord(rec, Object.assign({}, opts, { viewer: true }));
  if (!r.ok) return { ok: false, reason: r.reason };
  const p = rec.port && rec.port.v === 2 ? rec.port : rec;
  return { ok: true, replay: { v: 1, kind: 'aeterna-viewer', build: r.build, seed: p.seed, final: r.final, frames: r.frames } };
}
