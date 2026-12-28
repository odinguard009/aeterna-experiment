/* ---------------------------------------------------------------------
   ONLINE CLIENT (v0.108.0, roadmap M8 part 1; docs/ai/monorepo-plan.md M8)
   The "play through the server" mode: the match runs on the authoritative server (apps/server), and this page is a
   thin terminal - it connects over WebSocket, renders the seat-filtered frames the server streams (boardSnapshot in
   packages/engine/src/match/15b-replay.js), and answers the server's decision records. The offline single-file game is
   untouched (its host is 13e-host.js; this module only runs when the player starts an ONLINE match).

   - Online rooms play Standard (the server's room format); the player's active deck must be Standard-legal.
   - The server is authoritative: every tap here sends an intent and the server's applyIntent accepts or refuses it
     (a refusal re-delivers the action decision; the 'acted ok:false' note marks the move illegal). No rule logic lives here.
   - The frame carries each field card's current BP (bpOf on the server) and heavy flag, plus the seat's hand uids (hu),
     so the board draws correctly and hand taps send intents by uid.
   - Board actions offered: NEXT, step chips, summon / cast / burst / mirage / brave from the hand, attack and core
     add/remove on the field. Accel, Contract Advent, Manifest and effect activations are the M8 follow-ups (the
     server would accept them too; they are only absent from this menu).
   --------------------------------------------------------------------- */
const ONL_DEF = { sock: null, room: null, token: null, seat: null, want: 'player', pvp: false, frame: null, over: false, myTurn: false, decision: null, pick: null, connecting: false, base: null, names: null, peerGone: false, said: '', lostAt: 0, tries: 0, heard: 0, timer: null, watch: null, look: false, find: false, take: false, open: false, clock: null, deck: null, due: 0, back: false, notes: null, report: null };
/** 2026-11-29 (Aegis parity P1): the board always draws "me" at the bottom as the `player` side. A seat-2 frame arrives from the engine's own point of view
 *  (me = `opponent`), so it is mirrored here once: the sides swap, `a` (active seat) and `w` (winner) follow. The seat-1 view is returned unchanged. */
function onlineViewFrame(fr, seat, look) {
  if (!fr) return fr;
  if (look) return Object.assign({}, fr, onlineLines(fr, onlineWho('player'), onlineWho('opponent')));
  if (seat !== 'opponent') return fr;
  const flip = k => (k === 'player' ? 'opponent' : k === 'opponent' ? 'player' : k);
  const me = Object.assign({}, fr.p.opponent, { name: 'You' }), them = Object.assign({}, fr.p.player, { name: 'Opponent' });
  return Object.assign({}, fr, { a: flip(fr.a), w: flip(fr.w), p: { player: me, opponent: them } }, onlineLines(fr, 'Opponent', 'You'));
}
/** The engine writes its log for seat 1: "You" is seat 1, "Opponent" is seat 2. Here the two words get other names, for seat 2 and for watchers. Card text stays as it is:
 *  what stands in [ ] and what follows the dash of an "Effect" line speaks to the owner of the card. shortcut: a card name with one of the two words must be in ONL_NAMES;
 *  a test holds the Standard cards against it, so extend it when Eternal goes online. */
const ONL_NAMES = ["I'll Drink Your Blood"];
function onlineLine(t, you, opp) {
  const s = String(t || ''), cut = /^Effect · /.test(s) ? s.indexOf(' — ') : -1, head = cut < 0 ? s : s.slice(0, cut), own = n => (n === 'You' ? 'Your' : n + "'s");
  return head.replace(new RegExp(ONL_NAMES.join('|') + "|\\[[^\\]]*\\]|\\bYour\\b|\\bYou\\b|\\bOpponent's|\\bOpponent\\b", 'g'), w => (w[0] === '[' || ONL_NAMES.includes(w) ? w : w === 'Your' ? own(you) : w === 'You' ? you : w === 'Opponent' ? opp : own(opp))).replace(/^(You|.+?) wins?(?=:)/, (x, n) => (n === 'You' ? 'You win' : n + ' wins')) + (cut < 0 ? '' : s.slice(cut));
}
const onlineLines = (fr, you, opp) => ({ last: onlineLine(fr.last, you, opp), log: fr.log && fr.log.map(l => onlineLine(l, you, opp)) });
const onlineMe = () => ON.seat || 'player';
let ON = Object.assign({}, ONL_DEF);
/** One online frame in the shape the board cues compare (13g-anim.js animCues), with the places the cards have on the screen now. */
function onlineBoard(f) {
  const cards = new Map(), zn = {}, life = {};
  for (const k of ['player', 'opponent']) {
    const p = f.p[k]; life[k] = p.life; zn[k] = { reserve: p.res + p.rs, trash: p.tc + p.ts, void: p.void, count: p.count, life: p.life };
    for (const x of p.spirits.concat(p.nexus)) { const sp = CARDS[x.id] && isSpiritForm(CARDS[x.id]); cards.set(x.uid, { k, id: x.id, br: (x.b ? 1 : 0) + (x.xb ? x.xb.length : 0), ex: x.h ? 180 : x.x ? 90 : 0, co: x.c + x.s, bp: sp ? x.bp : null, lv: sp ? x.lv : null, r: rectOf(fieldEl(x.uid)) }); }
  }
  const pl = {}; for (const k of ['player', 'opponent']) { const p = f.p[k]; pl[k] = { tr: p.trash, deck: p.deck, hand: typeof p.hand === 'number' ? p.hand : p.hand.length }; }
  return { cards, zn, life, pl, net: true, hand: new Set(), att: null, blk: null, key: { player: f.p.player.ks, opponent: f.p.opponent.ks } };
}
const ONL_LAG = 2500;      // ms: when the cues are this far behind the board, only attacks and effect cards are added
/** The next frame: draw it at once, then show what happened since the last one (m.cues in the order of the engine, then the difference of the two boards). The first
 *  frame of a match and the first one after a lost connection only set the board. */
function onlineShow(m) {
  const old = ON.back ? null : ON.frame, on = !!old && animMode() !== 'off', prev = on ? onlineBoard(old) : null, set = { player: burstRect('player'), opponent: burstRect('opponent') };
  ON.back = false; ON.frame = onlineViewFrame(m.frame, ON.seat, ON.look); ON.connecting = false; renderOnline(true); onlineNote(ON.frame, m.cues || []);
  if (!on) aeSettle();
  if (!old) return;
  const f = ON.frame, far = k => ON.look || k === 'opponent';
  const hit = (m.cues || []).filter(c => c.type === 'attack').pop() || {}, first = on && aeFocus(prev, Object.assign(onlineBoard(f), { att: hit.uid || null, blk: hit.blk || null }), far);
  const ways = new Map((m.cues || []).filter(c => c.type === 'exit').map(c => [c.uid, c.way])), now = on ? Object.assign(onlineBoard(f), { way: u => { const w = ways.get(u); return w === 'stay' ? null : w || 'destroyed'; } }) : null, late = () => AE_END - performance.now() > ONL_LAG, at = u => { const c = now.cards.get(u) || prev.cards.get(u); return () => rectOf(fieldEl(u)) || (c && c.r); };
  if (now) for (const c of m.cues || []) if (c.type === 'enter') { const x = now.cards.get(c.uid); if (x) Object.assign(x, { how: c.how, by: c.by }); }
  if (first) aeSettle();      // the row slides to the card first (owner 2026-12-26)
  for (const c of m.cues || []) {
    const side = ON.seat === 'opponent' && !ON.look ? (c.side === 'player' ? 'opponent' : 'player') : c.side, ev = Object.assign({}, c, { side, who: ON.look ? onlineWho(side) : side === 'player' ? 'You' : 'Opponent' });
    if (c.type === 'effect') { comboNote(ev); effectPanel(ev); if (c.magic && !late()) playedReveal(ev, 'MAGIC'); }
    else if (c.type === 'reveal') { if (ON.look || side === 'opponent') revealView(ev); }      // your own cards come with the question about them
    else if (!on) continue;
    else if (c.type === 'attack') { const def = side === 'player' ? 'opponent' : 'player'; aeGroup('att' + c.uid + '|' + c.blk); aeBeam(at(c.uid), c.blk ? at(c.blk) : () => rectOf(visEl(`[data-a$="zone"][data-v="${def}:life"]`)), side === 'opponent', animMode() !== 'full', !!c.blk); if (c.blk && animMode() === 'full') { const b = now.cards.get(c.blk) || prev.cards.get(c.blk); if (b) shieldOpen(CARDS[b.id], at(c.blk)); } }
    else if (c.type === 'trigger') { if (!late()) triggerView({ ...c, side }); }
    else if (c.type === 'guard') { if (!late()) guardShow(c.uid); }
    else if (c.type === 'strike') { const card = u => { const x = prev.cards.get(u) || now.cards.get(u); return x && CARDS[x.id]; }; bestNote(ev, card, f.t, ON); if (!late()) strikeView(ev, u => at(u)(), card, f.turn); }
    else if (c.type === 'burst') burstFlip(ev, set[side]);
    else if (c.type === 'played' && !late()) playedReveal(ev, 'SUMMON');
  }
  for (const k of new Set((f.log || []).slice(Math.max(0, f.log.length - (f.n - old.n))).map(sfxOf))) if (k && f.n > old.n) logSound(k);
  if (on && !late()) animPlay(prev, now, animMode() === 'full', true); else aeSettle();
}
let ONL_AUTO = false;                       // the test/automation flag survives connectOnline's ON reset

/** The WebSocket base for the server: SETTINGS.onlineUrl when set, else the page's own origin; the server shares
 *  one port for the page, the API and /ws. Returns null when the page is opened as a file (no server to reach). */
function onlineWsBase() {
  const origin = SETTINGS.onlineUrl ? SETTINGS.onlineUrl : (location.protocol === 'http:' || location.protocol === 'https:' ? location.origin : null);
  if (!origin) return null;
  let u;
  try { u = new URL(origin); } catch (e) { return null; }
  const proto = u.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${u.host}/ws`;
}
function onlineAvailable() { return !!onlineWsBase(); }

/* ---------- board rendering (frame -> HTML; same CSS classes as the offline board) ---------- */
const onlineLifeTxt = p => p.ls ? `${p.life - 1}+S` : String(p.life);
const onlineLifePlate = p => `<span class="gems${p.life <= 2 ? ' life-low' : ''}">${gemsHTML(p.life - (p.ls ? 1 : 0), !!p.ls, 10)}</span>${pv(onlineLifeTxt(p))}`;
const onlineResPlate = p => `<span class="gems">${gemsHTML(p.res, !!p.rs, 10)}</span>${pv(p.res + (p.rs ? '+S' : ''))}`;

function onlineFieldCard(key, kind, f) {
  const card = CARDS[f.id]; if (!card) return '';
  const stack = (f.u && f.u.length) ? `<div class="stack-badge">STK:${f.u.length}</div>` : '', fdn = fdBadge(f.fd || 0, f.u && f.u.length);
  const bp = isSpiritForm(card) ? f.bp : f.fm ? 'Field' : 'Lv' + f.lv;
  const pickable = ON.pick && ON.pick.uids.has(f.uid);
  const pickAtt = ON.pick && ON.pick.mark === f.uid;
  return `<div class="slot ${f.x && !f.h ? 'ex' : ''}"><div class="tcg-card ${f.x ? 'exhausted' : ''}${f.h ? ' heavy' : ''} ${f.s ? 'has-soul-core' : ''}${pickable ? ' pickable' : ''}${pickAtt ? ' pick-att' : ''}${cardCls(card)}${imgCls(f.id)}" style="${colorSty(card)}${imgSty(f.id)}" data-a="ofield" data-v="${key}:${kind}:${f.uid}">
    <div class="cost">${card.cost}</div><div class="type-badge">${f.u && f.u.length ? 'ADV' : card.contract ? 'CON' : card.token ? 'TOK' : card.type.substring(0, 3).toUpperCase()}${rebMark(card)}</div>
    <div class="name">${nameHTML(card.name)}</div>${f.fm ? '' : coreTagHTML(f.c, !!f.s)}${stack}${fdn}<div class="bp">${bp}</div>${isSpiritForm(card) ? `<span class="lv-dia" aria-hidden="true" title="Level ${f.lv}"><b>${f.lv}</b></span>` : ''}${magBtnHTML(f.id, f.uid)}${symBadgeHTML(f.id)}</div></div>`;
}
function onlineHandCard(id, uid, dim) {
  const card = CARDS[id]; if (!card) return '';
  const bp = card.levels[0] && card.levels[0].bp != null ? card.levels[0].bp : card.brave ? '+' + card.brave.bp : '-';
  return `<div class="tcg-card${dim ? ' dim' : ''}${cardCls(card)}${imgCls(id)}" style="${colorSty(card)}${imgSty(id)}" data-a="ohand" data-v="${uid}">
    <div class="cost">${card.cost}</div><div class="type-badge">${card.contract ? 'CON' : card.token ? 'TOK' : card.type.substring(0, 3).toUpperCase()}${rebMark(card)}</div>
    <div class="name">${nameHTML(card.name)}</div><div class="bp">${bp}</div>${magBtnHTML(id, uid)}${symBadgeHTML(id)}</div>`;
}
function onlineRow(title, scroll, key, items, emptyText, cls) {
  return `<div class="field-row-wrapper ${cls || ''}"><div class="row-header-badge"><span>${title}</span></div>
    <div class="field-row" data-scroll="${scroll}">${items.length ? items.map(o => onlineFieldCard(key, o.kind, o.f)).join('') : `<span class="empty-note">${emptyText}</span>`}</div></div>`;
}
/** Magic cards lying on the Field, in the shape of a Field card */
const onlineFM = p => (p.fieldMag || []).map((id, i) => ({ id, uid: p.fmu ? p.fmu[i] : -1 - i, c: 0, s: 0, x: 0, h: 0, lv: 1, fm: 1 }));
function onlineFieldArea(p, isPlayer) {
  const k = isPlayer ? 'player' : 'opponent';
  const sp = p.spirits.map(f => ({ kind: 'spirit', f })), nx = p.nexus.concat(onlineFM(p)).map(f => ({ kind: f.fm ? 'magic' : 'nexus', f }));
  let rows;
  if (isPC()) {
    const nexusRow = onlineRow('NEXUS', k + '-nexus', k, nx, 'No Nexus', 'nexus-row');
    const spiritRow = onlineRow('SPIRITS', k + '-spirits', k, sp, 'No Spirits');
    rows = isPlayer ? spiritRow + nexusRow : nexusRow + spiritRow;
  } else {
    rows = onlineRow(ON.look ? `${esc(onlineWho(k).slice(0, 16))} ↔` : isPlayer ? 'YOUR FIELD ↔' : ON.pvp ? 'OPPONENT FIELD ↔' : 'CPU FIELD ↔', k + '-field', k, sp.concat(nx), 'Empty field');
  }
  const pill = (label, val, z, pre) => `<div class="stat-pill${z === 'life' || z === 'reserve' ? ' hl' : ''}" data-a="ozone" data-v="${k}:${z}"><span class="pl" data-f="${PILL_FULL[label] || label}">${label}:</span> ${pre || ''}<b>${val}</b></div>`;
  const lifeGems = `<span class="gems sm${p.life <= 2 ? ' life-low' : ''}"><i class="g-core" aria-hidden="true"></i></span>`;      // one core icon, as on the local board: the pill keeps its size
  const pills = [pill('LIFE', onlineLifeTxt(p), 'life', lifeGems), pill('RES', p.res + (p.rs ? '+S' : ''), 'reserve', p.rs ? '<i class="g-soul" aria-hidden="true"></i>' : ''), pill('HD', typeof p.hand === 'number' ? p.hand : p.hand.length, 'hand'), pill('DECK', p.deck, 'deck', '<span class="sleeve mini" aria-hidden="true"></span>'),
    pill('TR', p.trash.length, 'trash'), pill('CNT', p.count, 'count'), pill('VD', p.void, 'void'), pill('BAN', p.removed.length + p.banished.length, 'removed')];
  const stats = `<div class="mobile-stats-bar ${isPlayer ? 'side-you' : 'side-cpu'}">${(isPlayer ? pills : pills.slice().reverse()).join('')}</div>`;
  const oppHand = !isPlayer && isPC() ? `<div class="opp-hand-pill" data-a="ozone" data-v="${k}:hand" title="Cards in the ${ON.pvp ? "opponent's" : "CPU's"} Hand">HAND <b>${typeof p.hand === 'number' ? p.hand : p.hand.length}</b></div>` : '';
  const burst = p.burst ? (p.burst === 'set' ? 'SET' : 'SET') : null;
  const baTitle = p.mirage ? (p.burst ? 'MIRAGE+BURST' : 'MIRAGE') : p.burst ? 'BURST' : 'BURST·MIR';
  const baCard = p.mirage ? `<div class="ba-card set-mirage" style="--card-col:${colorVar(CARDS[p.mirage].symbol)}">${cardFaceHTML(CARDS[p.mirage], false)}</div>` : (p.burst ? '<div class="ba-card set-burst"><span class="sleeve fill" aria-hidden="true"></span><span class="btag">BURST SET</span></div>' : '<div class="ba-card"></div>');
  const baLab = p.mirage || p.burst ? '<div class="ba-lab set">SET</div>' : '<div class="ba-lab empty">EMPTY</div>';
  const burstArea = `<div class="burst-area" data-a="ozone" data-v="${k}:burst" title="Burst / Mirage Area"><div class="ba-title">${baTitle.replace(/[·+]/g, '$&<wbr>')}</div>${baCard}${baLab}</div>`;
  const soulN = p.soulState.length, soulLast = soulN ? p.soulState[soulN - 1] : null, soulCard = soulLast && CARDS[soulLast];
  const soulArea = `<div class="soul-area" data-a="ozone" data-v="${k}:soulstate" title="Soul State Area (no card limit)"><div class="ba-title">SOUL STATE</div>${soulN ? `<div class="ba-card has-soul${imgCls(soulLast)}" style="${imgSty(soulLast).replace(/^;/, '')}">${soulCard && !imgCls(soulLast) ? `<span class="ss-name">${nameHTML(soulCard.name)}</span>` : ''}<span class="ss-count">${soulN}</span><span class="ss-sub">CARD${soulN === 1 ? '' : 'S'}</span></div>` : '<div class="ba-card"></div>'}<div class="ba-lab${soulN ? ' set' : ' empty'}">${soulN ? `${soulN} IN` : 'EMPTY'}</div></div>`;
  const body = `<div class="fc-body ${isPlayer ? '' : 'mir'}">${burstArea}<div class="fc-main">${oppHand}${rows}</div>${soulArea}</div>`;
  return `<div class="field-container-dual ${isPlayer ? 'side-you' : 'side-cpu'}">${isPlayer ? body + stats : stats + body}</div>`;
}
const onlineInvite = () => location.href.split('#')[0] + '#room=' + encodeURIComponent(ON.room || '');
/** showing: onlineShow plays the cues of a new frame itself */
function renderOnline(showing) {
  const app = $('app'); if (!app) return;
  if (!ON.frame) {
    const wait = ON.pvp && !ON.connecting && !ON.lostAt;
    renderOnlineStatus(ON.lostAt ? 'Connection lost. Reconnecting…' : ON.connecting ? 'Connecting to the server…' : ON.pvp ? `Waiting for the other player. ${ON.open ? 'Your room is in the list of open rooms.' : ''} Room code: ${ON.room}` : 'Waiting for the match…',
      `<div class="set-acts">${wait ? '<button class="ae-ghost" data-a="onl-invite">Copy Invite Link</button>' : ''}${wait && ON.find ? '<button class="ae-ghost" data-a="onl-bot">Play the Bot Instead</button>' : ''}<button class="ae-ghost" data-a="oleave">Cancel</button></div>`);
    return;
  }
  const f = ON.frame, P = f.p.player, O = f.p.opponent;
  const cpuTurn = f.a !== 'player';
  const nextOff = !ON.myTurn || f.over;
  const turnLbl = f.over ? '<span>GAME</span> <span>OVER</span>' : cpuTurn ? '<span>OPPONENT</span> <span>TURN</span>' : '<span>PLAYER</span> <span>TURN</span>';
  const stepChips = (f.steps || []).map((s, i) => `<button class="step-chip${s === f.sn ? ' active' : i < f.st ? ' done' : ''}" data-a="ostep" data-v="${i}"${s === f.sn ? ' aria-current="step"' : ''}>${s}</button>`).join('');
  const handMain = ON.myTurn && (f.st === 4 || f.st === 6);
  const handCards = Array.isArray(P.hand) ? P.hand.map((id, i) => onlineHandCard(id, P.hu ? P.hu[i] : null, !handMain)).join('') : '';
  aeKeep(); aeShowGone(['player', 'opponent'].flatMap(k => f.p[k].spirits.concat(f.p[k].nexus)).map(x => x.uid));
  const keep = scrollKeep();
  app.innerHTML = `
    <header class="ae-head"><div class="ae-turn"><h1 translate="no">Aeterna</h1><span class="ae-ver">v${VERSION}</span>${f.over ? '' : `<span class="ae-turnno">${cpuTurn ? 'OPPONENT' : 'PLAYER'} TURN ${f.t}</span>`}</div><span class="ae-step"><span>${f.over ? 'GAME OVER' : esc(f.sn)}</span></span><span class="ae-fill"></span>${ON.look ? `<span class="onl-look">WATCHING<span class="who">: ${esc(onlineWho('opponent'))} (top) vs ${esc(onlineWho('player'))} (bottom)</span></span>` : ''}<span class="onl-clock" role="timer" hidden></span>
      <span class="ae-tools">${ON.pvp && !ON.look && !f.over ? '<button class="btn-nav-small ae-btn onl-say" data-a="osay" title="Say something" aria-label="Say something" aria-haspopup="dialog"><span aria-hidden="true">💬</span></button>' : ''}<button class="btn-nav-small ae-btn" data-a="olog" title="Game log"><span>${icoSVG('📄')}LOG</span></button><button class="btn-nav-small ae-btn" data-a="oleave" title="Leave the online match"><span>EXIT TO LOBBY</span></button></span></header>
    <div class="playmat-layout">
      <div class="half-field">
        <div class="side-flank-pc">
          ${zoneBox('opponent', 'trash', 'Trash', pileHTML(O.trash.length, 'cpu-sleeve'))}
          ${zoneBox('opponent', 'deck', 'Deck', pileHTML(O.deck, 'cpu-sleeve'))}
          ${zoneBox('opponent', 'count', 'Count', pv(O.count))}
        </div>
        ${onlineFieldArea(O, false)}
        <div class="side-flank-pc">
          ${zoneBox('opponent', 'void', 'Void', pv(O.void))}
          ${zoneBox('opponent', 'reserve', 'Reserve', onlineResPlate(O))}
          ${zoneBox('opponent', 'life', 'Life', onlineLifePlate(O))}
        </div>
      </div>
      <div class="full-center-divider${cpuTurn && !f.over ? ' cpu-turn' : ''}">
        <div class="control-top-row">
          <div class="turn-title">${turnLbl}</div>
          <div class="phase-steps-container" data-scroll="phase"><div class="phase-steps">${stepChips}</div></div>
          <div class="next-btn-wrapper"><button class="inline-next-btn" data-a="onext" aria-label="Next step" ${nextOff ? 'disabled' : ''}><span class="ic">${icoSVG('▶')}</span><span class="tx">NEXT</span></button></div>
        </div>
        <div class="control-log-row" title="Last game log line">${esc(ON.lostAt ? 'Connection lost. Reconnecting…' : ON.peerGone ? 'Your opponent lost the connection. They lose the match if they are not back in 90 seconds.' : ON.said || f.last || '')}</div>
        <div class="step-warn" role="status" aria-live="polite"${STEP_WARN && Date.now() - STEP_WARN.at < 2200 ? '' : ' hidden'}><b>ILLEGAL MOVE</b><span class="sw-t">${STEP_WARN ? esc(STEP_WARN.text) : ''}</span></div>
      </div>
      <div class="half-field">
        <div class="side-flank-pc">
          ${zoneBox('player', 'life', 'Life', onlineLifePlate(P))}
          ${zoneBox('player', 'reserve', 'Reserve', onlineResPlate(P))}
          ${zoneBox('player', 'void', 'Void', pv(P.void))}
        </div>
        ${onlineFieldArea(P, true)}
        <div class="side-flank-pc">
          ${zoneBox('player', 'count', 'Count', pv(P.count))}
          ${zoneBox('player', 'deck', 'Deck', pileHTML(P.deck))}
          ${zoneBox('player', 'trash', 'Trash', pileHTML(P.trash.length))}
        </div>
      </div>
      <div class="hand-container-wrapper">
        <div class="pc-hand-flank side-you" data-a="ozone" data-v="player:removed"><div class="zone-label"><span>Banished</span></div><span class="sub-text">${pileHTML(P.removed.length + P.banished.length)}</span></div>
        <div class="hand-area" data-scroll="hand">${handCards}</div>
        <div class="pc-hand-flank side-you" data-a="ozone" data-v="player:hand"><div class="zone-label"><span>Hand Cnt</span></div><span class="sub-text">${pv(Array.isArray(P.hand) ? P.hand.length : P.hand)}</span></div>
      </div>
    </div>`;
  scrollBack(keep); aeCarry(); if (!showing) aeSettle(); aliveIdle();
}

/* ---------- decisions ---------- */
function onlineSend(msg) { if (ON.sock && ON.sock.readyState === 1) ON.sock.send(JSON.stringify(msg)); }
function onlineIntent(it) { ON.myTurn = false; ON.decision = null; renderOnline(); onlineSend({ t: 'answer', v: it }); }
/** Answer a decision once, and only while it is still the open one: a dialog closed by a lost connection or a time-out answers nothing. */
function onlineAnswer(d, v) { if (ON.decision !== d) return; ON.decision = null; onlineSend({ t: 'answer', v: v === undefined ? null : v }); }
async function onlineDecide(d) {
  if (MODAL && ON.decision && ON.decision.kind !== 'action') onlineDropAsk();
  ON.decision = d; ON.myTurn = d.kind === 'action'; if (ON.myTurn) ON.said = ''; renderOnline();
  if (ONL_AUTO) { onlineSend({ t: 'answer', cpu: true }); return; }   // tests: the server's own CPU policy answers every decision
  /* a question opens after the cues that led to it, but never more than a second later: the clock of the server is running */
  const busy = d.kind !== 'action' && animIdle();
  if (busy || (REVEAL && d.kind !== 'action')) { await Promise.race([REVEAL ? null : busy, new Promise(r => setTimeout(r, 1000))].filter(Boolean)); if (ON.decision !== d) return; }
  if (d.kind !== 'action') revealClose();
  if (d.kind === 'choice') {
    const v = await modal({ title: d.title, html: choiceHTML(d), cards: d.cardsStyle === 'mull' ? undefined : d.cards, buttons: d.buttons, peek: d.peek, wide: d.wide })      /* the same dialog as in a local match (13e-host.js) */;
    onlineAnswer(d, v);
  } else if (d.kind === 'info') {
    await modal({ title: d.title, html: d.html, buttons: [{ label: 'Close', cls: 'cancel', value: null }] });
    onlineAnswer(d, null);
  } else if (d.kind === 'pick') await onlinePick(d);
  else if (d.kind === 'payment') await onlinePayment(d);
  // kind 'action': the board is live - NEXT, step chips, hand and field taps answer with intents.
}
/* The server's pick text is engine markup (<b>, <br>, <span class>): keep only those tags and their pk-* classes, drop everything else. */
function safePickHtml(html) {
  const t = document.createElement('template'); t.innerHTML = String(html || '');
  const ok = new Set(['B', 'BR', 'SPAN', 'I', 'EM', 'STRONG']);
  /** @param {any} n */
  const walk = n => {
    for (const c of Array.from(n.childNodes)) {
      if (c.nodeType === 1) {
        if (!ok.has(c.tagName)) { c.remove(); continue; }
        for (const a of Array.from(c.attributes)) if (a.name !== 'class') c.removeAttribute(a.name);
        if (c.className) c.className = Array.from(c.classList).filter(x => x.startsWith('pk-')).join(' ') || '';   // a server-chosen class must not borrow UI styles (modal-btn, ...)
        if (!c.getAttribute('class')) c.removeAttribute('class');
        walk(c);
      } else if (c.nodeType !== 3) c.remove();
    }
  };
  walk(t.content);
  return t.innerHTML;
}
function onlinePick(d) {
  clearOnlinePick();
  return new Promise(res => {
    ON.pick = { uids: new Set(d.uids || []), mark: d.mark, buttons: d.buttons || [], res };
    $('pick-text').innerHTML = camelBreak(pickIcon(safePickHtml(d.text)));
    $('pick-btns').innerHTML = (d.buttons || []).map((b, i) => `<button class="modal-btn ${b.cls || ''}" data-a="opk" data-v="${i}">${esc(titleCase(b.label))}</button>`).join('');
    document.documentElement.classList.add('picking'); $('pick-bar').classList.add('active');
    renderOnline();
    aeStrip(/\bblock\b/i.test(d.text || '') && /attacks/.test(d.text || '') ? 'BLOCK?' : null);
  }).then(v => {
    if (ON.pick) return;                                       // a newer pick already took over the bar
    document.documentElement.classList.remove('picking'); $('pick-bar').classList.remove('active'); aeStrip(null);
    if (ON.frame) renderOnline();
    onlineAnswer(d, v);
  });
}
function clearOnlinePick() { const p = ON.pick; if (p) { ON.pick = null; p.res(null); } }
function onlinePickButton(i) {
  const p = ON.pick; if (!p) return;
  const b = p.buttons[i]; if (!b) return;
  ON.pick = null; p.res(b.value);
}
/** The payment plan dialog: Reserve, spare field cores and the Soul Core; the answer is the engine plan {reserve, by, rsoul?, fsoul?}. */
async function onlinePayment(d) {
  const card = CARDS[d.card] || { name: String(d.card) }, c = Number(d.cost), L = Number(d.L || 0);
  const p = ON.frame && ON.frame.p.player; if (!p) { onlineAnswer(d, null); return; }
  const fields = p.spirits.concat(p.nexus);
  const src = [{ key: 'reserve', label: 'Reserve', max: Math.max(0, p.res) }];
  for (const f of fields) {
    const cd = CARDS[f.id]; if (!cd) continue;
    const min = isSpiritForm(cd) ? ((cd.levels && cd.levels[0] ? cd.levels[0].cores : 0)) : 0;
    const free = Math.max(0, f.c - (f.s ? 1 : 0) - min);
    if (free > 0) src.push({ key: 'f:' + f.uid, label: `${cd.name} (field)`, max: free });
  }
  if (p.rs) src.push({ key: 'rsoul', label: 'Soul Core (Reserve)', max: 1 });
  for (const f of fields) if (f.s && CARDS[f.id]) src.push({ key: 'fsoul:' + f.uid, label: `Soul Core on ${CARDS[f.id].name}`, max: 1 });
  const sel = {}; src.forEach(s => { sel[s.key] = 0; });
  const total = () => src.reduce((a, s) => a + sel[s.key], 0);
  const build = () => {
    const rows = src.map((s, i) => `<div class="pay-row"><span class="l">${esc(s.label)} — ${s.max}</span><button class="pay-btn" data-a="opay" data-v="${i}:d" aria-label="Fewer ${esc(s.label)}">−</button><b>${sel[s.key]}</b><button class="pay-btn" data-a="opay" data-v="${i}:i" aria-label="More ${esc(s.label)}">+</button></div>`).join('');
    return { html: `Choose ${c} core${c === 1 ? '' : 's'} to pay (selected ${total()}/${c}).${L ? ` The new card then takes ${L} more core${L === 1 ? '' : 's'} automatically.` : ''}${rows}`, buttons: [{ label: 'Pay', cls: 'primary', value: 'ok', dis: total() !== c }, { label: 'Cancel', cls: 'cancel', value: null }] };
  };
  // the payment state rides MODAL.cfg so the +/- buttons (data-a="opay") can update and repaint it
  const cfg = Object.assign({ title: `Pay for ${card.name}`, src, sel, cost: c, total, build }, build());
  const v = await modal(cfg);
  if (v !== 'ok') { onlineAnswer(d, null); return; }
  const plan = { reserve: sel.reserve || 0, by: {} };
  src.forEach(s => {
    if (!(sel[s.key] > 0)) return;
    if (s.key === 'rsoul') plan.rsoul = true;
    else if (s.key.startsWith('fsoul:')) plan.fsoul = Number(s.key.slice(6));
    else if (s.key.startsWith('f:')) plan.by[Number(s.key.slice(2))] = sel[s.key];
  });
  onlineAnswer(d, plan);
}
function onlinePayButton(v) {
  const i = v.indexOf(':'), idx = Number(v.slice(0, i)), op = v.slice(i + 1);
  if (!MODAL || !MODAL.cfg || !Array.isArray(MODAL.cfg.src)) return;
  const src = MODAL.cfg.src, sel = MODAL.cfg.sel, c = MODAL.cfg.cost, total = MODAL.cfg.total;
  const s = src[idx]; if (!s) return;
  if (op === 'i' && sel[s.key] < s.max && total() < c) sel[s.key]++;
  if (op === 'd' && sel[s.key] > 0) sel[s.key]--;
  Object.assign(MODAL.cfg, MODAL.cfg.build());
  paintModal();
}

/* ---------- taps (intents; the server validates) ---------- */
/** drag: the card was dragged up (14g-drag.js): with one single way to play it, play it now; Burst and Mirage are never played by a drag. */
function onlineHandMenu(uidStr, drag) {
  if (!ON.frame || !ON.myTurn) return;
  const uid = Number(uidStr), p = ON.frame.p.player;
  const i = p.hu ? p.hu.indexOf(uid) : -1;
  const id = i >= 0 ? p.hand[i] : null;
  const card = id && CARDS[id]; if (!card) return;
  const main = ON.frame.st === 4 || ON.frame.st === 6;
  const buttons = [];
  if (main) {
    if (card.type === 'Magic') buttons.push({ label: `✨ Cast — ${esc(card.name)}`, cls: 'primary', value: 'cast' });
    else {
      if (isSpiritForm(card) || card.type === 'Nexus') buttons.push({ label: card.type === 'Nexus' ? '🎴 Deploy (Nexus)' : '🎴 Summon', cls: 'primary', value: 'summon' });
      if (card.brave) buttons.push({ label: '🗡 Summon combined with a Spirit (Brave)', cls: 'primary', value: 'brave' });
      if (card.contractAdvent) buttons.push({ label: '✨ Contract Advent (Soul Core to Trash)', cls: 'purple', value: 'cadvent' });
      if (card.manifest) buttons.push({ label: '✨ Manifest (Soul Core to Trash)', cls: 'purple', value: 'manifest' });
    }
    for (const { e, idx } of accelList(card)) buttons.push({ label: `⚡ Accel: ${fxDescribe(e)}`.slice(0, 140), cls: 'primary', value: 'accel:' + idx });
    buttons.push(...onlineMoves(p, 'hand').filter(b => p.za[Number(b.value.slice(3))].uid === uid));
    if (card.burst) buttons.push({ label: '🂠 Set as Burst', cls: 'blue', value: 'burst' });
    if (card.mirage) buttons.push({ label: `🌀 Set as Mirage (Cost ${card.mirage.cost})`, cls: 'purple', value: 'mirage' });
  }
  const plays = buttons.filter(b => b.value !== 'burst' && b.value !== 'mirage');
  buttons.push({ label: '🔎 Full Card Details', cls: 'blue', value: 'detail' });
  buttons.push({ label: '✖ Cancel', cls: 'cancel', value: null });
  (drag && plays.length === 1 ? Promise.resolve(plays[0].value) : modal({ title: card.name, wide: true, html: cardStripHTML([id]) + effectTextHTML(card, true), buttons })).then(v => {
    if (v === 'detail') { openZoom(id); return; }
    if (typeof v === 'string' && v.startsWith('za:')) { onlineMove(p, v); return; }
    if (!ON.frame || !ON.myTurn) return;
    const intent = typeof v === 'string' && v.startsWith('accel:')
      ? { type: 'accel', uid, idx: Number(v.slice(6)) }
      : { cast: { type: 'cast', uid }, summon: { type: 'summon', uid }, brave: { type: 'brave', uid }, burst: { type: 'burst', uid }, mirage: { type: 'mirage', uid }, cadvent: { type: 'cadvent', uid }, manifest: { type: 'manifest', uid } }[v];
    if (intent) onlineIntent(intent);
  });
}
function onlineFieldTap(vStr) {
  if (!ON.frame) return;
  const parts = vStr.split(':'), key = parts[0], uid = Number(parts[2]);
  if (ON.pick) { if (ON.pick.uids.has(uid)) { const r = ON.pick.res; ON.pick = null; r(uid); } return; }
  if (ON.myTurn) onlineFieldMenu(key, uid);   // otherwise the magnifier button (data-a="mag") shows the details
}
function onlineFieldMenu(key, uid) {
  const side = ON.frame && ON.frame.p[key]; if (!side) return;
  const f = side.spirits.concat(side.nexus, onlineFM(side)).find(x => x.uid === uid); if (!f) return;
  const card = CARDS[f.id]; if (!card) return;
  const mine = key === 'player', main = ON.frame.st === 4 || ON.frame.st === 6, att = ON.frame.st === 5;
  const brave = f.b ? ` · Brave: ${esc(CARDS[f.b] ? CARDS[f.b].name : f.b)}` : '';
  const html = `${esc(card.token ? 'Token Spirit' : card.type)} · Lv${f.lv}${isSpiritForm(card) ? ' · ' + f.bp + ' BP' : ''} · Cores ${f.c}${f.s ? ' + Soul Core' : ''}${f.x ? ' · Exhausted' : ''}${f.h ? ' · Heavy' : ''}${brave}`;
  const buttons = [{ label: '🔎 Full Card Details', cls: 'blue', value: 'detail' }], zoneOk = e => f.fm ? e.zone === 'field' : !e.zone;
  if (mine && ON.myTurn) {
    if (att && isSpiritForm(card)) buttons.push({ label: '⚔ Attack', cls: 'primary', value: 'attack' });
    if (att) for (const { e, idx } of (card.effects || []).map((e, i) => ({ e, idx: i })).filter(x => x.e.trigger === 'ACTIVATE' && zoneOk(x.e) && x.e.timing && x.e.timing.includes('ATTACK'))) buttons.push({ label: `✨ ${fxDescribe(e)}`.slice(0, 140), cls: 'primary', value: 'act:' + idx });
    if (main) {
      // v0.110.0 (M8 part 3): activated [Main] effects, Brave combine/separate on the field, and the core moves.
      for (const { e, idx } of (card.effects || []).map((e, i) => ({ e, idx: i })).filter(x => x.e.trigger === 'ACTIVATE' && zoneOk(x.e) && x.e.timing && x.e.timing.includes('MAIN'))) {
        buttons.push({ label: `⚡ Activate: ${fxDescribe(e)}`.slice(0, 140), cls: 'primary', value: 'act:' + idx });
      }
      if (card.type === 'Brave' && card.brave && !f.b) buttons.push({ label: '🗡 Combine with a Spirit (Brave)…', cls: 'primary', value: 'bcombine' });
      if (f.b) buttons.push({ label: '🗡 Move the Brave to another card, or exchange…', cls: 'primary', value: 'bmove' });
      if (f.b && (CARDS[f.b].families || []).includes('Imagine')) buttons.push({ label: '🗡 Change the Imagine Brave to its other side', cls: 'primary', value: 'bflip' });
      if (f.b) buttons.push({ label: `🗡 Separate ${esc(CARDS[f.b] ? CARDS[f.b].name : f.b)}`, cls: 'blue', value: 'bseparate' });
      if (!f.fm) buttons.push({ label: '💎 + Core (from Reserve)', cls: 'primary', value: 'add' });
      if (f.c > 0) buttons.push({ label: '📤 − Core (to Reserve)', cls: 'blue', value: 'remove' });
    }
  }
  buttons.push({ label: '✖ Cancel', cls: 'cancel', value: null });
  modal({ title: card.name, wide: false, html, buttons }).then(v => {
    if (v === 'detail') { openZoom(f.id); return; }
    if (typeof v === 'string' && v.startsWith('act:')) onlineIntent({ type: 'act', uid, idx: Number(v.slice(4)) });
    else if (v === 'attack') onlineIntent({ type: 'attack', uid });
    else if (v === 'add') onlineIntent({ type: 'core', op: 'add', uid });
    else if (v === 'remove') onlineIntent({ type: 'core', op: 'remove', uid });
    else if (v === 'bcombine' || v === 'bseparate' || v === 'bmove' || v === 'bflip') onlineIntent({ type: v, uid });
  });
}
/** the frame's zone moves as buttons; the value is the place in the list */
const onlineMoves = (p, z) => (!ON.myTurn || ON.look ? [] : (p.za || []).map((m, i) => ({ m, i })).filter(x => x.m.z === z)).map(({ m, i }) => { const c = CARDS[m.id], e = m.t === 'act' && (c.effects || [])[m.idx];
  return { label: `${m.t === 'act' ? '⚡' : '✨'} ${esc(c.name)}: ${e ? fxDescribe(e) : { act: 'activate', revive: 'Revive (deploy)', cadvent: 'Contract Advent', mirage: 'Set as Mirage', summonRemoved: 'Summon' }[m.t]}`.slice(0, 140), cls: 'primary', value: 'za:' + i }; });
const onlineMove = (p, v) => { const m = (p.za || [])[Number(v.slice(3))]; if (m) onlineIntent(m.idx == null ? { type: m.t, uid: m.uid } : { type: m.t, uid: m.uid, idx: m.idx }); };
function onlineZoneMenu(vStr) {
  if (!ON.frame) return;
  const i = vStr.indexOf(':'), key = vStr.slice(0, i), zone = vStr.slice(i + 1);
  const side = ON.frame.p[key]; if (!side) return;
  const ids = list => list.map(id => CARDS[id] ? CARDS[id].name : id);
  let html = '';
  if (zone === 'trash') html = ids(side.trash).map(n => `<div>${esc(n)}</div>`).join('') || '<div class="empty-note">Empty.</div>';
  else if (zone === 'removed') html = [['Removed Zone', side.removed.map(x => x === 'set' ? 'Face-down card' : x)], ['Banished from the game', side.banished]].filter(x => x[1].length).map(([t, l]) => `<div><b>${t}</b></div>` + ids(l).map(n => `<div>${esc(n)}</div>`).join('')).join('') || '<div class="empty-note">Empty.</div>';
  else if (zone === 'soulstate') html = ids(side.soulState).map(n => `<div>${esc(n)}</div>`).join('') || '<div class="empty-note">Empty.</div>';
  else if (zone === 'hand') html = `<div>${typeof side.hand === 'number' ? side.hand : side.hand.length} card${(typeof side.hand === 'number' ? side.hand : side.hand.length) === 1 ? '' : 's'}</div>`;
  else if (zone === 'deck') html = `<div>${side.deck} card${side.deck === 1 ? '' : 's'} in the deck.</div>`;
  else if (zone === 'burst') html = `<div>${side.burst === 'set' ? 'A Burst is set face down.' : side.mirage ? `Mirage set: ${esc(CARDS[side.mirage] ? CARDS[side.mirage].name : '')}.` : 'Empty.'}</div>`;
  else html = `<div>${esc(zone)}: ${side[zone] != null ? esc(String(side[zone])) : ''}</div>`;
  modal({ uiOnly: true, title: `${key === 'player' ? 'Your' : ON.pvp ? "Opponent's" : "CPU's"} ${zone}`, html, buttons: /** @type {any[]} */ (key === 'player' ? onlineMoves(side, zone) : []).concat([{ label: 'Close', cls: 'cancel', value: null }]) }).then(v => { if (typeof v === 'string' && v.startsWith('za:')) onlineMove(side, v); });
}
/** v0.110.0 (M8 part 3): the game log — the recent entries the frame carries (15b-replay.js boardSnapshot `log`), newest first. */
function onlineLog() {
  const log = (ON.frame && ON.frame.log) || [];
  uiInfo('Game Log', `<div class="log-list">${log.length ? log.slice(-60).reverse().map(t => `<div>${esc(t)}</div>`).join('') : '<div class="empty-note">No log yet.</div>'}</div>`);
}

/* ---------- lifecycle ---------- */
/* 2026-12-25: a phone that locks or changes network drops the socket. The seat token brings the player back to the same match: automatically while this page
   is open, or with REJOIN in the lobby after a reload. The server keeps a dropped player's seat for 90 seconds in a match of two people. */
const ONL_KEY = 'bse.online', ONL_RETRY_MS = 80000, ONL_SILENT_MS = 50000;      // the server speaks every 20 seconds
function onlineSaved() {
  try { const s = JSON.parse(localStorage.getItem(ONL_KEY)); return s && s.token && Date.now() - s.at < 10 * 60000 ? s : null; } catch (e) { return null; }
}
function onlineKeep(on) {
  try { if (on) localStorage.setItem(ONL_KEY, JSON.stringify({ base: ON.base, room: ON.room, token: ON.token, seat: ON.seat, pvp: ON.pvp, at: Date.now() })); else localStorage.removeItem(ONL_KEY); } catch (e) { /* blocked: no rejoin after a reload */ }
}
/** Close what still waits for an answer; the server sends the open decision again after a rejoin. */
function onlineDropAsk() {
  const had = ON.decision; ON.decision = null; ON.myTurn = false;
  clearOnlinePick();
  if (had && had.kind !== 'action' && MODAL) closeModal(null);
}
function onlineDisconnect() {
  const s = ON.sock, hurry = $('onl-hurry'), say = $('onl-say-pop'); ON.sock = null;
  if (say) say.remove();
  resultBtn(false);
  if (hurry) hurry.hidden = true;
  clearInterval(ON.watch); clearTimeout(ON.timer);
  if (s) try { s.onclose = null; s.close(); } catch (e) { /* already closed */ }
  onlineDropAsk();
  hideLoading();
  ON = Object.assign({}, ONL_DEF);
}
/** Leave on purpose: tell the server, so the other player does not wait. */
function onlineLeave() {
  onlineSend({ t: 'leave' }); onlineKeep(false);
  onlineDisconnect(); switchView('view-online');
}
async function onlineLeaveAsk() {
  if (ON.pvp && ON.frame && !ON.over && !ON.look) {
    const v = await modal({ uiOnly: true, title: 'Leave the match?', html: 'Your opponent wins if you leave now.', buttons: [{ label: 'Keep playing', cls: 'primary', value: null }, { label: 'Leave', cls: 'cancel', value: 'leave' }] });
    if (v !== 'leave') return;
  }
  onlineLeave();
}
async function onlineFail(msg) {
  onlineKeep(false);
  onlineDisconnect();
  switchView('view-online');
  await uiInfo('Online', esc(msg));
}
/** The next room code of a rematch: both players get the same one, each keeps the seat. */
const onlineNextRoom = room => { const m = /^(.*)-R(\d+)$/.exec(room); return (m ? m[1] : room).slice(0, 19) + '-R' + (m ? Number(m[2]) + 1 : 2); };
/** The server sends the result just before the last board: show the last attack first (at most 2 s), then the result. */
async function onlineEnd(o, summary) {
  await new Promise(r => setTimeout(r, 80));
  const busy = animIdle(); if (busy) await Promise.race([busy, new Promise(r => setTimeout(r, 2000))]);
  if (ON === o) onlineOver(summary);
}
function onlineMsg(m) {
  ON.heard = Date.now();
  switch (m && m.t) {
    case 'welcome': ON.back = true; ON.token = m.token; ON.seat = m.seat; ON.room = m.room; if (m.seat) ON.want = m.seat; ON.lostAt = 0; ON.tries = 0; if (ON.token) onlineKeep(true); if (ON.pvp && !ON.frame) { ON.connecting = false; renderOnline(); } break;      // a friend room waits for the second seat: no frame yet, so show the room code
    case 'view': onlineShow(m); break;
    case 'names': ON.names = m; break;
    case 'say': onlineSaid(m); break;
    case 'peer': if (m.seat !== onlineMe()) { ON.peerGone = !m.on; renderOnline(); } break;
    case 'decide': ON.due = m.ms != null ? Date.now() + m.ms : 0; onlineDecide(m.d); onlineClock(); break;
    case 'acted': if (!m.ok && !ON.over && m.seat === onlineMe()) { stepWarn(REFUSALS[m.why] || 'Illegal move', (ON.frame || {}).st || 0); renderOnline(); } break;
    case 'over': ON.over = true; ON.won = m.summary && m.summary.winner ? m.summary.winner === onlineMe() : null; ON.myTurn = false; if (!ON.look) { onlineKeep(false); onlineDropAsk(); } onlineEnd(ON, Object.assign({ record: m.record }, m.summary)); break;
    case 'note': onlineDropAsk(); ON.said = 'Your time ran out, so the computer answered for you.'; renderOnline(); break;
    case 'ping': onlineSend({ t: 'pong' }); if (ON.token && !ON.over) onlineKeep(true); break;      // keeps REJOIN alive in a long match
    case 'error': if (m.fatal || !ON.frame || ON.lostAt) onlineFail(m.message || 'server error'); break;      // during a match an error only means that a late answer was not used
  }
}
function onlineOpen() {
  let sock;
  try { sock = new WebSocket(ON.base); } catch (e) { onlineFail('WebSocket is not available: ' + e.message); return; }
  ON.sock = sock; ON.heard = Date.now();
  sock.onopen = () => {
    hideLoading();
    sock.send(JSON.stringify(ON.look ? { t: 'join', room: ON.room, watch: true } : { t: 'join', room: ON.room, seat: ON.want, find: (ON.find && !ON.token) || undefined, take: (ON.take && !ON.token) || undefined, open: ON.open || undefined, clock: ON.clock || undefined, mode: ON.pvp ? 'pvp' : undefined, token: ON.token || undefined, deck: ON.deck.cards, key: ON.deck.key || null }));
  };
  sock.onmessage = ev => { if (ON.sock !== sock) return; let m = null; try { m = JSON.parse(String(ev.data)); } catch (e) { return; } onlineMsg(m); };
  sock.onerror = () => { /* the onclose follows */ };
  sock.onclose = () => { if (ON.sock === sock) onlineLost(); };
}
/** The socket is gone: come back with the seat token, more slowly each time, until the seat is lost. */
function onlineLost() {
  const s = ON.sock; ON.sock = null;
  if (s) try { s.onclose = null; s.close(); } catch (e) { /* already closed */ }
  if (ON.over) return;
  if (ON.look && ON.frame) { onlineFail('The connection to the match was lost.'); return; }
  if (!ON.token) { onlineFail('The server does not answer. It may be waking up: try again in a minute.'); return; }
  ON.lostAt = ON.lostAt || Date.now();
  if (Date.now() - ON.lostAt > ONL_RETRY_MS) { onlineFail('The connection was lost and could not be restored.'); return; }
  onlineDropAsk(); renderOnline(); onlineClock();
  clearTimeout(ON.timer); ON.timer = setTimeout(onlineOpen, Math.min(5000, 500 * 2 ** ON.tries++));
}
/* Ready-made lines: only a number travels, so nobody can send a text of their own. The server (run.mjs, SAY_N / SAY_GAP_MS) allows one every 3 seconds. */
const ONL_SAY = ['Hello!', 'Good luck!', 'Nice move!', 'Thinking…', 'One moment, please', 'Oops!', 'Thanks!', 'Good game!'];
function onlineSayPop() {
  const old = $('onl-say-pop'); if (old) { old.remove(); return; }
  const p = document.createElement('div'); p.id = 'onl-say-pop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Say something');
  p.innerHTML = ONL_SAY.map((s, i) => `<button data-a="osay-pick" data-v="${i}">${esc(s)}</button>`).join('') + `<button class="mute" data-a="osay-mute" aria-pressed="${!!SETTINGS.onlMute}">${SETTINGS.onlMute ? 'Messages of others: off' : 'Messages of others: on'}</button>`;
  document.body.appendChild(p); const b = p.querySelector('button'); if (b) b.focus({ preventScroll: true });
}
document.addEventListener('click', e => { const p = $('onl-say-pop'), t = /** @type {HTMLElement} */ (e.target); if (p && t.isConnected && !p.contains(t) && !t.closest('[data-a="osay"]')) p.remove(); });
function onlineSay(i) { onlineSend({ t: 'say', i }); const p = $('onl-say-pop'); if (p) p.remove(); }
function onlineMute() { if (SETTINGS.onlMute) delete SETTINGS.onlMute; else SETTINGS.onlMute = true; saveSettings(); onlineSayPop(); onlineSayPop(); }
function onlineSaid(m) {
  const mine = !ON.look && m.seat === onlineMe(), up = m.seat !== onlineMe();
  if (!ONL_SAY[m.i] || (!mine && SETTINGS.onlMute)) return;
  document.querySelectorAll(up ? '.onl-bubble.up' : '.onl-bubble.me').forEach(e => e.remove());
  const d = document.createElement('div'); d.className = 'onl-bubble ' + (up ? 'up' : 'me'); d.setAttribute('role', 'status');
  d.textContent = `${mine ? 'You' : ON.look ? onlineWho(m.seat) : (ON.names && ON.names[m.seat]) || 'Opponent'}: ${ONL_SAY[m.i]}`;
  document.body.appendChild(d); setTimeout(() => d.remove(), 4000);
}
/** What a watcher calls a seat: the account name, or Player 1 / Player 2 for a guest. */
const onlineWho = k => (ON.names && ON.names[k]) || (k === 'player' ? 'Player 1' : 'Player 2');
/** The time left for the open question. The last 20 seconds are red and also shown above a dialog, which covers the header. */
function onlineClock() {
  const s = ON.decision && ON.due ? Math.max(0, Math.ceil((ON.due - Date.now()) / 1000)) : null, txt = s == null ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const c = /** @type {HTMLElement|null} */ (dq('#app .onl-clock')); if (c) { c.hidden = s == null; c.textContent = txt; c.classList.toggle('low', s != null && s <= 20); }
  let t = /** @type {HTMLElement|null} */ ($('onl-hurry')); const hurry = s != null && s <= 20;
  if (!t && hurry) { t = document.createElement('div'); t.id = 'onl-hurry'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  if (t) { t.hidden = !hurry; if (hurry) t.textContent = `${txt} left, then the computer answers for you`; }
}
/** Every few seconds, and when the page is shown again: a socket that has been silent too long is dead even if the browser has not noticed. */
function onlineCheck() {
  if (ON.sock && (ON.token || ON.look) && !ON.over && Date.now() - ON.heard > ONL_SILENT_MS) onlineLost();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { onlineCheck(); if (ON.lostAt && !ON.sock) { ON.tries = 0; ON.lostAt = Date.now(); onlineLost(); } } });
function connectOnline(base, roomId, o) {
  onlineDisconnect();
  ON = Object.assign({}, ONL_DEF, { base, room: roomId, connecting: true, pvp: !!(o && o.pvp), want: (o && o.seat) || 'player', token: (o && o.token) || null });
  ON.find = !!(o && o.find); ON.take = !!(o && o.take); ON.look = !!(o && o.look); ON.open = !!(o && (o.open || o.find)); ON.clock = (o && o.clock) || null;
  const pool = SETTINGS.randomDeck ? randomDeckPool('standard') : [];
  ON.deck = pool.length ? pool[newSeed() % pool.length] : { cards: PLAYER_DECK, key: SLOTS[ACTIVE_SLOT] && SLOTS[ACTIVE_SLOT].key };      // chosen once: a new try to connect sends the same deck
  ON.watch = setInterval(() => { onlineCheck(); onlineClock(); }, 1000);
  showLoading('Connecting');                                   // onlineDisconnect above hid it; hideLoading on open or fail
  switchView('view-playmat');
  renderOnlineStatus('Connecting to the server…');
  onlineOpen();
}
function onlineRejoin() {
  const s = onlineSaved(); if (!s) { renderOnlineLobby(); return; }
  SESSION++; clearPick(); closeModal(null); G = null;
  connectOnline(s.base, s.room, { pvp: s.pvp, seat: s.seat, token: s.token });
}
function onlineClosedText() {
  if (ONL_CFG.closed) return 'Online play is not open yet. Everything against the CPU works without it.';
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(onlineOrigin() || '') ? 'The server is unreachable. Start it with node apps/server/src/serve.mjs, or set a Server URL in Settings.'
    : 'Online play does not answer right now. If the server was asleep, it needs about a minute to wake up: try again shortly.';
}
/** The http origin the online client talks to: SETTINGS.onlineUrl when set, else the page's own origin; null when the
 *  page is opened as a file. The lobby (13j-online-lobby.js) reuses it for /api/config, /api/me and the sign-in flow. */
function onlineOrigin() {
  return SETTINGS.onlineUrl || ((location.protocol === 'http:' || location.protocol === 'https:') ? location.origin : null);
}
/** v0.117.0: a quick-match room code without Math.random - the seeded RNG is the engine's alone (test offline_bundle, Python
 *  seed_replay [5]), and a room id is not game state. crypto when the page has it, else the clock. */
function onlineRoomCode() {
  let n = Date.now() >>> 0;
  try { if (window.crypto && crypto.getRandomValues) n = crypto.getRandomValues(new Uint32Array(1))[0] >>> 0; } catch (e) { /* keep the clock */ }
  return 'local-' + n.toString(36).slice(0, 6);
}
async function onlineStart(code, o) {
  const origin = onlineOrigin();
  if (!origin) {
    await uiInfo('Online', 'Online play needs the page served over http. Run the server (node apps/server/src/serve.mjs) and open http://localhost:8080 — or set an online server URL in Settings.');
    return;
  }
  if (!(o && o.look) && !SETTINGS.randomDeck && !validateDeck(PLAYER_DECK, 'standard').ok) {
    await uiInfo('Online', 'Your deck is not legal in Standard. Online rooms play Standard — make a legal deck first.');
    return;
  }
  // Ask the server first: it can name another WebSocket endpoint, and on a free host this request is what wakes it up.
  let base = onlineWsBase();
  showLoading('Connecting');                                   // owner 2026-11-15: the loading screen covers the server wait
  try {
    const r = await fetch(origin.replace(/\/+$/, '') + '/api/config', { cache: 'no-store' });
    const j = await r.json(); ONL_CFG.closed = /not open/.test(j.error || '');      // the site answers this itself while no server is set
    if (!j || !j.ok) { hideLoading(); await uiInfo('Online', onlineClosedText()); return; }
    if (j.wsUrl) base = j.wsUrl;
  } catch (e) { hideLoading(); await uiInfo('Online', onlineClosedText()); return; }
  SESSION++; clearPick(); closeModal(null); G = null;
  connectOnline(base, code || onlineRoomCode(), o);
}
/* expose hooks for the tests and the console. 16-events.js reassigns window.BS after this module loads (this part
   sorts before it), so the hooks attach on a microtask, once the whole script has finished running. */
Promise.resolve().then(() => {
  if (window.BS) Object.assign(window.BS, { onlineLine,
    onlineStart, onlineRejoin, onlineLost, onlineSaved, onlineMsg, onlineOrigin, onlineWsBase, onlineAvailable,
    online: () => ON,
    onlineAuto: on => { ONL_AUTO = !!on; return ONL_AUTO; }
  });
});
/* the Settings "Online -> Server URL" row saves to the shared settings store */
document.addEventListener('change', e => {
  const t = /** @type {HTMLInputElement} */ (e.target);
  if (t && t.id === 'set-online-url') { SETTINGS.onlineUrl = String(t.value || '').trim().replace(/\/+$/, ''); saveSettings(); }
});
/* 2026-11-02: "Download all card pictures" (Settings): every card's picture from the picture server (the same /assets/card-images route the cards use online)
   is stored on this device (IndexedDB, like pictures added in the Library), so the art works offline. Resumable: a card that already has a picture is skipped. */
let IMGDL = null;                                    // { stop: bool } while a download runs
async function downloadAllImages(report) {
  const origin = (typeof onlineOrigin === 'function') ? onlineOrigin() : null;
  if (!origin) return { ok: 0, skip: 0, fail: 0, total: 0, err: 'No picture server: open the game from its web address (or set the online server) first.' };
  if (!IDB) IDB = await idbOpen();
  if (!IDB) return { ok: 0, skip: 0, fail: 0, total: 0, err: 'This browser blocks local storage, so pictures cannot be saved.' };
  const ids = Object.keys(CARDS).filter(id => !CARDS[id].token && !/^TRAIN-/.test(id)), st = { ok: 0, skip: 0, fail: 0, total: ids.length, err: '' };
  IMGDL = { stop: false }; let n = 0, next = 0, streak = 0;
  const one = async () => {
    while (!IMGDL.stop && next < ids.length && !st.err) {
      const id = ids[next++];
      if (IMG[id]) st.skip++;
      else {
        try {
          const r = await fetch(`${origin}/assets/card-images/${encodeURIComponent(id)}?a=${ART_REV}`);
          const b = r.ok ? await r.blob() : null;
          if (b && b.size && /^image\//.test(b.type)) { setImg(id, b); await idbTx('readwrite', s => s.put(b, id)); st.ok++; streak = 0; } else { st.fail++; streak++; }
        } catch (e) { st.fail++; streak++; }
        if (streak >= 25 && !st.ok) st.err = 'The picture server does not answer.';
      }
      if (++n % 20 === 0 || n === ids.length) report(st, n);
    }
  };
  await Promise.all([one(), one(), one(), one(), one(), one()]);
  st.stopped = IMGDL.stop; IMGDL = null; report(st, n); return st;
}
