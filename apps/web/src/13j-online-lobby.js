/* ---------------------------------------------------------------------
   ONLINE LOBBY + ACCOUNT (v0.109.0, roadmap M8 part 2; docs/ai/monorepo-plan.md M8)
   The lobby that sits before a match and the account panel beside it. The match terminal itself is 13i-online.js;
   this module only renders the lobby (view-online), the private-room code entry and the account sign-in, all over
   the server's HTTP API (apps/server/src/http.mjs) - the ws endpoint, /api/me, /api/login, /api/logout and the
   Discord OAuth redirect. The offline single-file game is untouched.

   - Find an opponent: the server pairs players (onlFind); open rooms can be joined or watched (onlRooms).
   - Play the bot: onlineStart() joins a fresh room (auto code).
   - Private room: onlineStart(code) joins (or creates) that code - the room id is the shareable code.
   - Account: optional for casual play; magic-link sign-in (the server returns the link when no mailer runs),
     Google or Discord when the server configured it, rename, delete, and sign-out.
   --------------------------------------------------------------------- */
let ONL_CFG = { wsUrl: null, discord: false, serverOk: false, checked: false };
let ONL_ACCOUNT = null;

/** Fetch the server's /api/config (ws endpoint + whether Discord sign-in is offered). */
async function onlConfig() {
  const origin = onlineOrigin();
  if (!origin) { ONL_CFG = { wsUrl: null, discord: false, serverOk: false, checked: true, unreachable: true }; return ONL_CFG; }
  try {
    const r = await fetch(origin.replace(/\/+$/, '') + '/api/config', { cache: 'no-store' });
    if (r.ok) { const j = await r.json(); ONL_CFG = { wsUrl: j.wsUrl || null, discord: !!j.discord, google: !!j.google, email: !!j.email, serverOk: true, checked: true }; }
    else ONL_CFG = { wsUrl: null, discord: false, serverOk: false, checked: true, closed: /not open/.test((await r.json()).error || '') };
  } catch (e) { ONL_CFG = { wsUrl: null, discord: false, serverOk: false, checked: true, unreachable: true }; }
  return ONL_CFG;
}
/** Fetch the signed-in account (or null) from /api/me. */
async function onlAccount() {
  const origin = onlineOrigin();
  if (!origin) { ONL_ACCOUNT = null; return null; }
  try {
    const r = await fetch(origin.replace(/\/+$/, '') + '/api/me', { cache: 'no-store', credentials: 'include' });
    ONL_ACCOUNT = r.ok ? ((await r.json()).account || null) : null;
  } catch (e) { ONL_ACCOUNT = null; }
  return ONL_ACCOUNT;
}
/** The account panel HTML for the current server/account state. */
function onlAccountHTML() {
  if (!ONL_CFG.serverOk) {
    return `<div class="empty-note">${onlineOrigin() ? esc(onlineClosedText()) : 'Run <code>node apps/server/src/serve.mjs</code> to use online play and accounts.'}</div>`;
  }
  const msg = '<div id="onl-account-msg" class="lib-msg" role="status"></div>', privacy = '<a href="privacy.html" target="_blank" rel="noopener">Privacy</a>';
  if (ONL_ACCOUNT) {
    return `<div class="srow"><div class="tx"><b>Signed in</b><span>${esc(ONL_ACCOUNT.displayName || ONL_ACCOUNT.email)}${ONL_ACCOUNT.email ? ' · ' + esc(ONL_ACCOUNT.email) : ''}</span></div><button class="ae-ghost" data-a="onl-logout">SIGN OUT</button></div>
    <div class="srow"><div class="tx"><b>Player name</b><span>The name other players see. 1 to 24 characters.</span></div><span class="set-acts"><input id="onl-name" aria-label="Player name" class="sel" maxlength="24" value="${esc(ONL_ACCOUNT.displayName || '')}" autocomplete="off" spellcheck="false"><button class="ae-ghost" data-a="onl-rename">SAVE</button></span></div>
    <div class="srow"><div class="tx"><b>Delete account</b><span>Removes your account, your sign-ins and the decks saved in the account. Decks on this device stay. ${privacy}</span></div><button class="ae-ghost" data-a="onl-delete">DELETE</button></div>${msg}`;
  }
  const btns = (ONL_CFG.google ? '<button class="ae-ghost" data-a="onl-google">CONTINUE WITH GOOGLE</button>' : '') + (ONL_CFG.discord ? '<button class="ae-ghost" data-a="onl-discord">CONTINUE WITH DISCORD</button>' : '');
  return `<div class="srow"><div class="tx"><b>Not signed in</b><span>Optional: you can play as a guest. The first sign-in creates your account, without a password. ${privacy}</span></div>${btns ? `<span class="set-acts">${btns}</span>` : ''}</div>
    ${ONL_CFG.email ? '<div class="srow"><input id="onl-email" aria-label="Email address" class="sel" type="email" placeholder="you@example.com" autocomplete="off" spellcheck="false"><button class="ae-ghost" data-a="onl-login">EMAIL ME A SIGN-IN LINK</button></div>' : ''}${msg}`;
}
/** the deck of the next online match: your active deck, or a random legal one (owner 2026-12-26) */
function onlineDeckLine() {
  const v = validateDeck(PLAYER_DECK, 'standard'), rand = !!SETTINGS.randomDeck;
  const el = $('onl-deck'), rb = $('onl-rand');
  if (rb) { rb.classList.toggle('primary', rand); rb.setAttribute('aria-pressed', String(rand)); }
  if (el) {
    el.className = 'lobby-deck' + (v.ok || rand ? '' : ' bad');
    el.textContent = rand ? randomDeckText('standard') : v.ok ? `Your deck: ${deckTotal(PLAYER_DECK)} cards · legal in ${fmtName('standard')}` : `Your deck is not legal in Standard: ${errSummary(v)}`;
  }
}
/** Render the whole online lobby: the deck line, the server reachability and the account panel. */
async function renderOnlineLobby() {
  onlineDeckLine();
  const acc = $('onl-account'); if (acc) acc.innerHTML = '<div class="empty-note">Loading…</div>';
  const rj = $('onl-rejoin'); if (rj) rj.hidden = !onlineSaved();
  const srv = $('onl-server'); if (srv) srv.textContent = 'Checking the server… (it may need a minute to wake up)';
  await onlConfig();
  await onlAccount();
  if (srv) srv.textContent = ONL_CFG.serverOk
    ? 'Reachable'
    : (onlineOrigin() ? onlineClosedText() : 'Not available — the page is opened as a file.');
  if (acc) acc.innerHTML = onlAccountHTML();
  onlRooms(); onlMine();
}

/* ---------- lobby actions (16-events.js) ---------- */
async function onlQuick() { await onlineStart(); }
/** Play a friend (Aegis parity P1): create a pvp room and wait as seat 1, or join a friend's room code as seat 2. */
async function onlFriendNew() {
  const open = /** @type {HTMLInputElement} */ ($('onl-open')).checked, clock = Number($('onl-time').value) || 120;
  await onlineStart(onlineRoomCode().toUpperCase().replace(/[^A-Z0-9-]/g, ''), { pvp: true, seat: 'player', open, clock });
}
/** Meet someone: the server seats this player in the open room that waits longest, or opens one and waits. */
async function onlFind() { await onlineStart('OPEN', { pvp: true, find: true }); }
async function onlBot() { onlineLeave(); await onlineStart(); }
async function onlRoomGo(id, look) { await onlineStart(id, look ? { pvp: true, look: true } : { pvp: true, seat: 'opponent', take: true }); }
/** The list of open rooms, read again every 10 seconds while the lobby is on screen. */
let ONL_ROOMS_T = /** @type {any} */ (0);
async function onlRooms() {
  clearTimeout(ONL_ROOMS_T);
  const el = $('onl-rooms'); if (!el || !ONL_CFG.serverOk) { if (el) el.innerHTML = `<div class="empty-note">${onlineOrigin() ? esc(onlineClosedText()) : 'Open rooms need the server.'}</div>`; return; }
  try {
    const list = (await (await fetch(onlineOrigin().replace(/\/+$/, '') + '/api/rooms', { cache: 'no-store' })).json()).rooms || [];
    const ago = s => (s < 60 ? 'less than a minute' : `${Math.floor(s / 60)} min`);
    el.innerHTML = list.map(r => `<div class="srow"><div class="tx"><b>${r.players.map(esc).join(' vs ')}</b><span>${r.state === 'waiting' ? `Waiting for ${ago(r.since)}` : 'Playing'} · Standard · ${Math.round(r.clock / 60)} min per decision</span></div><button class="ae-ghost" data-a="${r.state === 'waiting' ? 'onl-take' : 'onl-watch'}" data-v="${esc(r.id)}">${r.state === 'waiting' ? 'JOIN' : 'WATCH'}</button></div>`).join('')
      || '<div class="empty-note">No open room right now. Press Find an opponent to open one.</div>';
  } catch (e) { el.innerHTML = '<div class="empty-note">The list could not be loaded.</div>'; }
  ONL_ROOMS_T = setTimeout(() => { if ($('view-online').classList.contains('active') && !document.hidden) onlRooms(); }, 10000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('view-online').classList.contains('active')) onlRooms(); });
async function onlFriendJoin() {
  const code = String(($('onl-friend-code') || {}).value || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
  if (!code) { await uiInfo('Online', "Enter your friend's room code first."); return; }
  await onlineStart(code, { pvp: true, seat: 'opponent' });
}
async function onlJoin() {
  const code = String(($('onl-code') || {}).value || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16);
  if (!code) { await uiInfo('Online', 'Enter a room code first (letters and numbers, up to 16 characters).'); return; }
  await onlineStart(code);
}
async function onlLogin() {
  const origin = onlineOrigin(), msg = $('onl-account-msg');
  if (!origin) { if (msg) msg.textContent = 'The server is unreachable.'; return; }
  const email = String(($('onl-email') || {}).value || '').trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { if (msg) msg.textContent = 'Enter a valid email address.'; return; }
  try {
    const r = await fetch(origin.replace(/\/+$/, '') + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.url) {
      // a local run (no mailer) returns the link; a deployment mails it and returns none.
      if (msg) msg.innerHTML = `A sign-in link was created. <a href="${esc(j.url)}">Open the sign-in link</a> — it sets your session and returns here.`;
    } else if (r.ok) {
      if (msg) msg.textContent = `A sign-in link was emailed to ${email}. Click it to finish signing in.`;
    } else if (msg) msg.textContent = (j && j.error) || 'Sign-in failed.';
  } catch (e) { if (msg) msg.textContent = 'The server is unreachable.'; }
}
async function onlLogout() {
  const origin = onlineOrigin();
  try { await fetch(origin.replace(/\/+$/, '') + '/api/logout', { method: 'POST', credentials: 'include' }); } catch (e) { /* offline */ }
  await onlAccount();
  const acc = $('onl-account'); if (acc) acc.innerHTML = onlAccountHTML();
  onlMine();
}
/* ---------- decks and matches of the signed-in player ---------- */
let ONL_DECKS = [];
const onlGet = async path => { const r = await fetch(onlineOrigin().replace(/\/+$/, '') + path, { cache: 'no-store', credentials: 'include' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
async function onlMine(msg) {
  const on = !!(ONL_CFG.serverOk && ONL_ACCOUNT);
  for (const id of ['onl-decks-card', 'onl-hist-card']) { const e = $(id); if (e) e.hidden = !on; }
  if (!on) return;
  try { ONL_DECKS = (await onlGet('/api/decks')).decks; onlDecksDraw(msg); } catch (e) { $('onl-decks').innerHTML = '<div class="empty-note">Your decks could not be loaded.</div>'; }
  try {
    const list = (await onlGet('/api/matches')).matches;
    $('onl-hist').innerHTML = list.map(m => { const won = m.winner && m.winner === m.seat; return `<div class="srow"><div class="tx"><b>${m.winner ? (won ? 'Won' : 'Lost') : 'No winner'} against ${m.bot ? 'the bot (' + esc(m.vs) + ')' : esc(m.vs)}</b><span>${new Date(m.at).toLocaleString()}${m.turns != null ? ` · ${m.turns} turn${m.turns === 1 ? '' : 's'}` : ''}${m.replay ? '' : won ? ' · the other player left' : ' · you left'}${m.replay && m.build !== VERSION ? ' · replay only in v' + esc(m.build) : ''}</span></div>${m.replay && m.build === VERSION ? `<button class="ae-ghost" data-a="onl-replay" data-v="${esc(m.id)}:${esc(m.seat)}">REPLAY</button>` : ''}</div>`; }).join('')
      || '<div class="empty-note">No online match yet.</div>';
  } catch (e) { $('onl-hist').innerHTML = '<div class="empty-note">Your matches could not be loaded.</div>'; }
}
function onlDecksDraw(msg) {
  $('onl-decks').innerHTML = `<div class="srow"><div class="tx"><b>${esc(SLOTS[ACTIVE_SLOT].name)}</b><span>Your active deck on this device. The account holds up to 8 decks.</span></div><button class="ae-ghost" data-a="onl-deck-save">SAVE TO ACCOUNT</button></div>`
    + ONL_DECKS.map(d => `<div class="srow"><div class="tx"><b>${esc(d.name)}</b><span>${deckTotal(d.cards)} cards · ${esc(fmtName(d.format))}</span></div><span class="set-acts"><button class="ae-ghost" data-a="onl-deck-get" data-v="${d.slot}" aria-label="Copy ${esc(d.name)} to My Decks">COPY TO MY DECKS</button><button class="ae-ghost" data-a="onl-deck-del" data-v="${d.slot}" aria-label="Delete ${esc(d.name)} from the account">DELETE</button></span></div>`).join('')
    + `<div id="onl-decks-msg" class="lib-msg" role="status">${esc(msg || '')}</div>`;
}
const onlAsk = async (title, html, label) => (await modal({ uiOnly: true, title, html, buttons: [{ label: 'Cancel', cls: 'primary', value: null }, { label, cls: 'cancel', value: 'yes' }] })) === 'yes';
async function onlDeckSave() {
  const sl = SLOTS[ACTIVE_SLOT], cards = Object.fromEntries(Object.entries(PLAYER_DECK).filter(e => e[1] > 0)), name = sl.name.trim() || 'Deck';
  if (!deckTotal(cards)) { $('onl-decks-msg').textContent = 'This deck is empty.'; return; }
  const save = replace => onlPost('/api/decks', { name, format: FORMAT, cards, keyCard: sl.key || null, replace }, 'onl-decks-msg');
  let j = await save(false);
  if (j && j.exists) { if (!await onlAsk('Replace the saved deck?', `Your account already holds a deck named <b>${esc(name)}</b>.`, 'Replace')) return onlMine(); j = await save(true); }
  if (!j) return;
  ONL_DECKS = j.decks; onlDecksDraw(`${name} is saved in your account.`);
}
/** Always a new deck on this device: nothing here is overwritten. */
function onlDeckGet(slot) {
  const d = ONL_DECKS.find(x => x.slot === slot); if (!d || !dkNewSlot(d.name, d.cards, true, d.keyCard)) return;
  const lost = deckTotal(d.cards) - deckTotal(cleanDeck(d.cards));
  onlDecksDraw(`${d.name} is now in My Decks.${lost ? ` ${lost} cards are unknown to this version and were left out.` : ''}`);
}
async function onlDeckDel(slot) {
  const d = ONL_DECKS.find(x => x.slot === slot); if (!d || !await onlAsk('Delete from your account?', `<b>${esc(d.name)}</b> is removed from the account. Decks on this device stay.`, 'Delete')) return;
  const j = await onlPost('/api/decks/delete', { slot, id: d.id }, 'onl-decks-msg'); if (!j) return;
  if (j.stale) { onlMine('Not deleted: ' + j.error + '.'); return; }
  ONL_DECKS = j.decks; onlDecksDraw(`${d.name} was deleted from your account.`);
}
async function onlReplay(v) {
  const [id, seat] = String(v).split(':');
  let rec = null; try { rec = (await onlGet(`/api/matches/${encodeURIComponent(id)}/replay`)).record; } catch (e) { await uiInfo('Replay', 'The replay could not be loaded.'); return; }
  await replayFromRecord(rec, undefined, seat);
}
function onlSignIn(provider) {
  const origin = onlineOrigin();
  if (origin) location.href = origin.replace(/\/+$/, '') + '/api/login/' + provider;
}
/** POST JSON as the signed-in player; the answer, or null with the reason in the panel. */
async function onlPost(path, body, msgId = 'onl-account-msg') {
  let err = 'The server is unreachable.';
  try {
    const r = await fetch(onlineOrigin().replace(/\/+$/, '') + path, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json(); if (r.ok || j.exists || j.stale) return j;
    err = String(j.error || err).replace(/^(accounts|store): /, '');
  } catch (e) { /* the text above */ }
  const m = $(msgId); if (m) m.textContent = err;
  return null;
}
async function onlRename() {
  const j = await onlPost('/api/me', { displayName: String(($('onl-name') || {}).value || '') }); if (!j) return;
  ONL_ACCOUNT = j.account; $('onl-account').innerHTML = onlAccountHTML(); $('onl-account-msg').textContent = 'Name saved.';
}
async function onlDelete() {
  const v = await modal({ uiOnly: true, title: 'Delete your account?', html: 'This cannot be undone. The decks saved in your account are deleted too. Your decks on this device stay.', buttons: [{ label: 'Keep the account', cls: 'primary', value: null }, { label: 'Delete', cls: 'cancel', value: 'del' }] });
  if (v !== 'del' || !await onlPost('/api/me/delete', {})) return;
  ONL_ACCOUNT = null; $('onl-account').innerHTML = onlAccountHTML(); $('onl-account-msg').textContent = 'Your account was deleted.'; onlMine();
}
async function onlInvite(b) {
  try { await navigator.clipboard.writeText(onlineInvite()); b.textContent = 'LINK COPIED'; } catch (e) { uiInfo('Invite link', `<div style="overflow-wrap:anywhere">${esc(onlineInvite())}</div>`); }
}
/* An invite link (#room=CODE) opens the lobby with the friend's code filled in; the player still presses JOIN. */
setTimeout(() => {
  const m = /^#room=([A-Za-z0-9-]{1,24})$/.exec(location.hash || ''); if (!m) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file URLs may refuse */ }
  switchView('view-online'); $('onl-friend-code').value = m[1].toUpperCase(); $('onl-friend-code').focus();
}, 400);
/* expose hooks for the tests (16-events.js reassigns window.BS after this module loads). */
Promise.resolve().then(() => {
  if (window.BS) Object.assign(window.BS, { renderOnlineLobby, onlRooms, onlFind, onlConfig, onlAccount, onlineAccount: () => ONL_ACCOUNT });
});
