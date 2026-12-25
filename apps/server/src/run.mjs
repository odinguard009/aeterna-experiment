/* ---------------------------------------------------------------------
   M6 SERVER PRIMER (docs/ai/monorepo-plan.md M6, v0.105.0): the WebSocket wrapper of the M6 room parts. One engine
   per room (loadEngine, one node:vm context), rooms from src/rooms.mjs, seat-filtered frames from src/host.mjs +
   src/views.mjs. Room rules: the page's default format and a concrete bot deck (room.bot, default std03) so a run
   replays its own record. Client messages: {t:'join', room, seat:'player'|omitted(spectator), token?, deck?, key?,
   seed?, bot?}, {t:'answer', v} or {t:'answer', cpu:true} (the bot re-derives the answer), {t:'leave'}; server
   messages: {t:'welcome'|'view'|'decide'|'note'|'over'|'error'}. The ws package installs only in CI (npm install
   --no-save ws): the import below is lazy, so nothing here loads without it. No deployment in M6.

   M7 (step 5, v0.107.0): startServer({ store, accounts }) wires a finished room to the persistence contract -
   instead of dropping its record, a match that ends writes itself (inputs + outcome + replay) to the store. The
   player's account comes from the session cookie of the ws upgrade request (resolved through the accounts service),
   never from the join message; a guest seat stays accountId null and is recorded as "Player". The bot seat is
   always the server's bot (isBot: true). recordOf(roomId) still answers the raw port record; savedOf(roomId)
   answers the promise of the store write.
   --------------------------------------------------------------------- */
import { randomUUID, randomBytes } from 'node:crypto';
import { newRegistry, joinRoom } from './rooms.mjs';
import { newRoomHost } from './host.mjs';
import { loadEngine } from '../../../packages/engine/headless.mjs';

/** Ready-made lines (the texts are in 13i-online.js, ONL_SAY) and the time between two of them. */
export const SAY_N = 8, SAY_GAP_MS = 3000;

/* Limits for a small server (a room is one engine, about 30 MB): maxRooms rooms at once, a room nobody watches ends after idleMs, a finished one after overMs;
   in a room of two people a player who leaves, or is gone for awayMs, loses the match (stored without a replay).
   A person (account, or address of a guest) holds at most perPerson rooms. shortcut: the address comes from a header of the Pages proxy, which someone who
   calls the server directly can fake; maxRooms still holds then. Add a shared secret between proxy and server if that is ever abused. */
export async function startServer({ port = 0, server = null, origin = null, maxRooms = 50, idleMs = 5 * 60000, overMs = 2 * 60000, sweepMs = 20000, awayMs = 90000, perPerson = 2, maxWatchers = 20, registry = null, decideTimeoutMs = 120000, format = 'standard', store = null, accounts = null } = {}) {
  let mod;
  try { mod = await import('ws'); } catch (e) { throw new Error('apps/server: the ws package is not installed (CI installs it with npm install --no-save ws)'); }
  const reg = registry || newRegistry();
  // `server`: share the port of the HTTP API (a host gives one port); without it the rooms open their own port
  const wss = new mod.WebSocketServer(server ? { server, maxPayload: 65536 } : { port, maxPayload: 65536 });
  const listening = server ? Promise.resolve() : new Promise(res => wss.once('listening', res));
  const hosts = new Map();                                    // roomId -> the room host (one engine per room)
  const subs = new Set();                                     // { ws, roomId, key, seat, token }
  const subsIn = roomId => [...subs].filter(c => c.roomId === roomId);
  const route = room => (msg, key) => {                        // the host sends one plain message per viewer key
    const data = JSON.stringify(msg);
    for (const c of subs) if (c.roomId === room.id && c.key === key && c.ws.readyState === 1) c.ws.send(data);
  };
  /** The account behind a socket: the session cookie of the ws upgrade request, resolved through the accounts
   *  service. Nothing a client sends is trusted for this - the id only ever comes from here (accounts.mjs rule). */
  const accountOf = req => {
    const from = req && req.headers && req.headers.origin;      // a page of another site plays as a guest: it must not use the player's cookie
    if (from && from !== origin && from.replace(/^https?:\/\//, '') !== req.headers.host) return Promise.resolve(null);
    if (!accounts || typeof accounts.accountFromCookie !== 'function') return Promise.resolve(null);
    return Promise.resolve()
      .then(() => accounts.accountFromCookie(req && req.headers && req.headers.cookie))
      .then(a => a || null)
      .catch(() => null);                                     // an auth lookup failure plays as a guest, never crashes the room
  };
  /** A finished room writes its match + replay (the M7 store contract). A broken match (no record or summary)
   *  writes nothing - the host already recorded why in H.error. The replay keeps the 8-hex zero-padded log hash. */
  const recordMatch = (room, h, left = null) => {      // left: the summary of a match that ended because somebody left; its record is cut short, so it is stored without a replay
    if (!store || !store.matches) return Promise.resolve(null);
    const rec = left ? h.E.portRecord() : h.record, sum = left || h.summary;
    if (!rec || !sum) return Promise.resolve(null);
    const s = room.seats.player || {}, o = room.mode === 'pvp' ? (room.seats.opponent || {}) : null;
    const bot = (h.E && Array.isArray(h.E.PREBUILT) && h.E.PREBUILT.find(x => x.id === room.bot)) || null;
    const match = {
      id: randomUUID(),
      roomCode: room.id.length >= 1 && room.id.length <= 24 ? room.id : null,
      format: rec.format || format,
      seed: rec.seed,
      deckA: rec.deckA,
      deckB: rec.deckB,
      keyA: rec.keyA || null,
      keyB: rec.keyB || null,
      build: rec.build,
      winner: sum.winner || null,
      turns: sum.turn != null ? sum.turn : null,
      seats: [
        { seat: 'player', accountId: s.accountId || null, displayName: s.displayName || 'Player', isBot: false },
        o ? { seat: 'opponent', accountId: o.accountId || null, displayName: o.displayName || 'Player', isBot: false }
          : { seat: 'opponent', accountId: null, displayName: ((bot && bot.name) || room.bot).slice(0, 40), isBot: true },
      ],
      replay: left ? null : { record: rec, logHash: String(sum.hash).padStart(8, '0') },
    };
    return store.matches.record(match);
  };
  const toRoom = (room, msg, but) => { const data = JSON.stringify(msg); for (const c of subsIn(room.id)) if (c !== but && c.ws.readyState === 1) c.ws.send(data); };
  const running = room => { const h = hosts.get(room.id); return room.mode === 'pvp' && h && !h.over ? h : null; };
  const present = (room, seat) => subsIn(room.id).some(c => c.key === seat);
  /* Best of 3: the games of a series share the room code (CODE, CODE-R2, CODE-R3). Only the count is kept, for as long as somebody may still press Next Game. */
  const series = new Map();                                   // CODE -> { wins: {player, opponent}, at }
  const baseOf = id => id.replace(/-R\d+$/, '');
  const scoreOf = room => { const s = room.bo3 && series.get(baseOf(room.id)); return s ? { player: s.wins.player, opponent: s.wins.opponent } : null; };
  const countWin = (room, winner) => { const s = room.bo3 && series.get(baseOf(room.id)); if (s && winner && !room.counted) { room.counted = true; s.wins[winner]++; s.at = Date.now(); toRoom(room, { t: 'series', ...scoreOf(room) }); } };
  const forfeit = (room, loser) => {
    const h = running(room); if (!h) return;
    const summary = { winner: loser === 'player' ? 'opponent' : 'player', turn: h.E.G ? h.E.G.turnNo : null, forfeit: loser };
    const record = h.E.portRecord();
    countWin(room, summary.winner);
    for (const c of subsIn(room.id)) if (c.ws.readyState === 1) c.ws.send(JSON.stringify({ t: 'over', summary, ...(c.key ? { record } : {}) }));
    (async () => recordMatch(room, h, summary))().catch(e => console.error('[store] ' + String(e && e.message)));
    endRoom(room);
  };
  /** The page checks a deck too, but a page can be changed. Checked before the seat is given, so a bad deck never ends the room of the player who waits in it. */
  let ref = null;
  const legal = (deck, E = ref || (ref = loadEngine({ sim: false, format, pool: format === 'standard' ? 'standard' : 'all' }))) => {
    const cards = typeof deck === 'string' ? (E.PREBUILT.find(d => d.id === deck) || {}).cards : deck;
    return !!cards && typeof cards === 'object' && Object.keys(cards).every(id => E.CARDS[id]) && E.__ctx.BS.validateDeck(cards, format).ok;
  };
  const ensureStarted = room => {
    if (!room.seats.player || (room.mode === 'pvp' && !room.seats.opponent)) return null;      // a pvp match starts when both seats are claimed
    let h = hosts.get(room.id);
    if (!h) {
      h = newRoomHost(loadEngine({ sim: false, format, pool: format === 'standard' ? 'standard' : 'all' }), { send: route(room), decideTimeoutMs: room.clock ? room.clock * 1000 : decideTimeoutMs, onOver: hh => { countWin(room, hh.summary && hh.summary.winner); return recordMatch(room, hh); } });
      hosts.set(room.id, h);
      const s = room.seats.player;
      const o = room.mode === 'pvp' ? room.seats.opponent : null;
      for (const x of [s, o]) if (x && typeof x.deck === 'object' && !legal(x.deck, h.E)) {      // the seat keeps a trimmed copy of the deck (rooms.mjs), so the copy is checked too
        toRoom(room, { t: 'error', fatal: true, message: `the deck of ${x === s ? 'player 1' : 'player 2'} is not legal in ${format}` });
        endRoom(room); return null;
      }
      for (const c of subsIn(room.id)) h.register(c.key);      // everyone watching gets the first frame
      if (o) toRoom(room, { t: 'names', player: s.displayName || null, opponent: o.displayName || null });
      if (scoreOf(room)) toRoom(room, { t: 'series', ...scoreOf(room) });
      // no name goes into the engine: it would land in the stored record (which outlives the account) and in the text of questions
      h.start(o ? { deck: s.deck, deckB: o.deck, humanB: true, keyA: s.key, keyB: o.key, seed: room.seed } : { deck: s.deck, deckB: room.bot, keyA: s.key, seed: room.seed });
    }
    return h;
  };
  /** The rooms of the public list: only rooms opened for it, without deck or token. A waiting room counts only while its player is there. */
  const waiting = room => !!(room.open && room.seats.player && !room.seats.opponent && present(room, 'player'));
  const listRooms = () => [...reg.rooms.values()].filter(r => waiting(r) || (r.open && running(r))).slice(0, 50).map(r => ({
    id: r.id, state: waiting(r) ? 'waiting' : 'playing', clock: r.clock || Math.round(decideTimeoutMs / 1000), since: Math.round((Date.now() - r.at) / 1000),
    players: [r.seats.player, r.seats.opponent].filter(Boolean).map(s => s.displayName || 'Guest') }));
  /** Who pays for a room: the account, else the address the proxy reports; null (no limit) for a direct local connection. */
  const personOf = (req, account) => {
    const h = (req && req.headers) || {}, ip = h['x-aeterna-ip'] || String(h['x-forwarded-for'] || '').split(',')[0].trim();
    return account ? 'a:' + account.id : ip ? 'i:' + String(ip).slice(0, 64) : null;
  };
  const endRoom = room => { const h = hosts.get(room.id); if (h) h.stop(); hosts.delete(room.id); reg.rooms.delete(room.id); for (const c of subs) if (c.roomId === room.id) { c.roomId = null; subs.delete(c); } };
  const sweep = () => {
    const t = Date.now();
    for (const [k, s] of series) if (t - s.at > 30 * 60000 && ![...reg.rooms.keys()].some(id => baseOf(id) === k)) series.delete(k);
    for (const room of [...reg.rooms.values()]) {
      const h = hosts.get(room.id);
      if (h && h.over) { room.overAt = room.overAt || t; if (t - room.overAt > overMs) endRoom(room); continue; }
      if (running(room)) {
        room.away = room.away || {};
        const gone = ['player', 'opponent'].filter(k => { if (present(room, k)) room.away[k] = 0; else room.away[k] = room.away[k] || t; return room.away[k] && t - room.away[k] > awayMs; });
        if (gone.length === 1) { forfeit(room, gone[0]); continue; }
      }
      if (subsIn(room.id).length) room.idleAt = null; else { room.idleAt = room.idleAt || t; if (t - room.idleAt > idleMs) endRoom(room); }
    }
    for (const c of wss.clients) {      // a phone that lost its network never says goodbye: no sign of life for three rounds means gone
      if (t - (c.seenAt || t) > 3 * sweepMs) { c.terminate(); continue; }
      if (c.readyState === 1) { c.ping(); c.send('{"t":"ping"}'); }      // the text one is for the page: it cannot see protocol pings, and it keeps proxies from closing a silent socket
    }
  };
  const sweeper = setInterval(sweep, sweepMs); sweeper.unref();
  wss.on('connection', (ws, req) => {
    const c = { ws, roomId: null, key: null, seat: null, token: null };
    const detach = () => {
      const room = c.roomId && reg.rooms.get(c.roomId);
      subs.delete(c); c.roomId = null;
      if (!room || present(room, c.key)) return;      // the same seat may already be back on a new socket
      const h = hosts.get(room.id); if (h) h.unregister(c.key);
      if (c.seat && running(room)) toRoom(room, { t: 'peer', seat: c.seat, on: false });
    };
    ws.seenAt = Date.now();
    ws.on('pong', () => { ws.seenAt = Date.now(); });
    ws.on('close', detach);
    ws.on('error', detach);
    ws.on('message', raw => {
      ws.seenAt = Date.now();
      let m;
      try { m = JSON.parse(String(raw)); } catch (e) { ws.send(JSON.stringify({ t: 'error', message: 'bad json: ' + e.message })); return; }
      if (!m || typeof m !== 'object' || !m.t) return ws.send(JSON.stringify({ t: 'error', message: 'a message needs a t field' }));
      if (m.t === 'join') {
        accountOf(req).then(account => {
          const refuse = message => ws.send(JSON.stringify({ t: 'error', message }));
          if (m.find) {                                        // "find an opponent": sit down with whoever waits longest, else open a room and wait
            const r = [...reg.rooms.values()].find(x => waiting(x) && !(account && x.seats.player.accountId === account.id));
            Object.assign(m, { token: undefined }, r ? { room: r.id, seat: 'opponent' } : { room: 'OPEN-' + randomBytes(4).toString('hex').toUpperCase(), seat: 'player', mode: 'pvp', open: true });
          }
          const id = String(m.room || '').trim().slice(0, 64), fresh = !reg.rooms.has(id), by = personOf(req, account);
          if (m.watch) {
            if (fresh) return refuse('this match is over');
            m.seat = undefined;
          }
          if (m.take && fresh) return refuse('this room is gone: the other player left it');      // a row of the open rooms list can be some seconds old
          if (!fresh && m.seat && !m.token && reg.rooms.get(id).seats[m.seat]) return refuse('someone else already sits in this room');
          if (!m.seat && subsIn(id).filter(x => !x.seat).length >= maxWatchers) return refuse('too many people are watching this match');
          if (m.seat && !m.token && m.deck && !legal(m.deck)) return refuse(`this deck is not legal in ${format}`);
          if (fresh && by) {
            const mine = [...reg.rooms.values()].filter(x => x.by === by && !(hosts.get(x.id) || {}).over);      // a finished match is no longer theirs to end
            while (mine.length >= perPerson) {      // only at the limit: people can share an address, and one who is away for a moment wants to come back
              const i = mine.findIndex(x => !running(x) && !subsIn(x.id).length);
              if (i < 0) return refuse(`you already have ${perPerson} rooms open; finish or leave one first`);
              endRoom(mine.splice(i, 1)[0]);
            }
          }
          if (fresh && reg.rooms.size >= maxRooms) return ws.send(JSON.stringify({ t: 'error', message: 'the server is full right now; try again in a few minutes' }));
          const j = joinRoom(reg, Object.assign({}, m, { accountId: account ? account.id : null, displayName: account ? account.displayName : null }));      // never from the message: a guest must not play under another account
          if (!j.ok) return ws.send(JSON.stringify({ t: 'error', message: j.reason }));
          if (fresh) Object.assign(j.room, { by, at: Date.now(), open: !!m.open && j.room.mode === 'pvp', clock: [60, 120, 300].includes(m.clock) ? m.clock : null });
          if (fresh && j.room.mode === 'pvp') {      // a new series starts with its first room; -R2 and -R3 go on with it until one side has two wins
            const b = baseOf(id), s = series.get(b), next = b !== id;
            if (next ? !!s && Math.max(s.wins.player, s.wins.opponent) < 2 : !!m.bo3) { j.room.bo3 = true; if (next) j.room.clock = s.clock; else series.set(b, { wins: { player: 0, opponent: 0 }, clock: j.room.clock, at: Date.now() }); }
            else series.delete(b);
          }
          const prior = hosts.get(j.room.id);                  // the decide re-delivery only happens for an already-started room (see below)
          detach();                                            // a second join of the same socket switches rooms
          if (ws.readyState !== 1) return;                     // it closed while the account was looked up
          c.roomId = j.room.id; c.key = j.viewerKey; c.seat = j.seat; c.token = j.token;
          subs.add(c);
          ws.send(JSON.stringify({ t: 'welcome', room: j.room.id, seat: j.seat, token: j.token, seats: j.seats }));
          const h = ensureStarted(j.room);
          if (j.again) toRoom(j.room, { t: 'peer', seat: j.seat, on: true }, c);
          if (h && prior === h && j.room.mode === 'pvp') ws.send(JSON.stringify({ t: 'names', player: j.room.seats.player.displayName, opponent: j.room.seats.opponent.displayName }));
          if (h && prior === h && scoreOf(j.room)) ws.send(JSON.stringify({ t: 'series', ...scoreOf(j.room) }));
          if (h && prior === h) h.register(c.key);             // a fresh start already registered every room sub (incl. the joiner): no double decide
        }).catch(() => ws.send(JSON.stringify({ t: 'error', message: 'account lookup failed' })));
        return;
      }
      if (m.t === 'say') {                                     // a ready-made line to the other player: a number, never text, so there is nothing to moderate
        const room = c.roomId && reg.rooms.get(c.roomId), t = Date.now();
        if (!room || !c.seat || room.mode !== 'pvp' || !Number.isInteger(m.i) || m.i < 0 || m.i >= SAY_N || t - (c.saidAt || 0) < SAY_GAP_MS) return;
        c.saidAt = t; toRoom(room, { t: 'say', seat: c.seat, i: m.i });
        return;
      }
      if (m.t === 'undo') {                                    // undo by agreement: {t:'undo'} asks, {t:'undo', yes: true|false} is the other player's reply
        const room = c.roomId && reg.rooms.get(c.roomId), h = room && running(room); if (!h || !c.seat) return;
        const tell = (seat, x) => { for (const s of subsIn(room.id)) if (s.key === seat && s.ws.readyState === 1) s.ws.send(JSON.stringify({ t: 'undo', ...x })); };
        const foe = c.seat === 'player' ? 'opponent' : 'player', q = room.undo;
        if (typeof m.yes === 'boolean') {
          if (!q || q.seat !== foe) return;
          room.undo = null; const can = h.canUndo(foe);
          if (!m.yes) { room.undoNo = Object.assign({}, room.undoNo, { [foe]: h.E.G.turnNo }); tell(foe, { no: 'Your opponent wants to play on.' }); }
          else if (!can.ok || can.at !== q.at) tell(foe, { no: 'The match moved on, so the move stays.' });
          else h.undo(foe);
          return;
        }
        const can = h.canUndo(c.seat);
        if (!can.ok) return tell(c.seat, { no: can.reason });
        if ((room.undoNo || {})[c.seat] === h.E.G.turnNo) return tell(c.seat, { no: 'Your opponent already said no this turn.' });
        if (!present(room, foe)) return tell(c.seat, { no: 'Your opponent is not there right now.' });
        if (q && q.seat === c.seat && q.at === can.at) return;
        room.undo = { seat: c.seat, at: can.at }; tell(c.seat, { sent: true }); tell(foe, { ask: true });
        return;
      }
      if (m.t === 'answer') {
        const h = c.roomId && hosts.get(c.roomId);
        if (!h) return ws.send(JSON.stringify({ t: 'error', message: 'no match for this socket yet' }));
        const r = m.cpu ? h.answerCPU(c.seat) : h.answer(c.seat, m.v);
        if (!r.ok) ws.send(JSON.stringify({ t: 'error', message: r.reason }));
      } else if (m.t === 'leave') {
        const room = c.roomId && reg.rooms.get(c.roomId), seat = c.seat;
        detach();
        if (room && seat) { if (running(room)) forfeit(room, seat); else if (room.mode !== 'pvp' || !hosts.has(room.id)) endRoom(room); }      // nobody can take the seat again: free the engine now
      }
    });
  });
  await listening;
  const p = server ? null : wss.address().port;
  // ws's close() waits until every client is gone; a room host may still hold a socket, so the closer terminates
  // the clients itself - the server then settles and the process can exit on its own (tests and CI).
  return { url: 'ws://127.0.0.1:' + p, port: p, rooms: reg, sweep, listRooms, close: () => { clearInterval(sweeper); for (const h of hosts.values()) h.stop(); for (const c of subs) try { c.ws.terminate(); } catch (e) { /* already gone */ } return new Promise(res => wss.close(res)); }, recordOf: roomId => { const h = hosts.get(String(roomId)); return h ? h.record : null; }, savedOf: roomId => { const h = hosts.get(String(roomId)); return h ? h.saved : null; } };
}
