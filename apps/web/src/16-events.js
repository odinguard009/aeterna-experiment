/* ---------------------------------------------------------------------
   EVENTS (delegation)
   --------------------------------------------------------------------- */
document.addEventListener('contextmenu', e => { if (evC(e, '.tcg-card')) e.preventDefault(); });
/* v0.32.5: horizontal rows (Hand, Field rows, steps) scroll with a mouse too: the wheel scrolls sideways, and a mouse drag
   scrolls them; a drag never counts as a click. Touch keeps the native swipe. */
const hScrollable = el => el && el.scrollWidth > el.clientWidth + 1;
document.addEventListener('wheel', e => {
  const el = e.target && e.target instanceof Element ? evC(e, '[data-scroll]') : null;   // v0.32.5: closest only when the target is an element
  if (!hScrollable(el) || e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
  const max = el.scrollWidth - el.clientWidth, before = el.scrollLeft, next = Math.max(0, Math.min(max, before + e.deltaY * (e.deltaMode === 1 ? 32 : 1)));
  if (next === before) return;
  e.preventDefault(); el.style.scrollBehavior = 'auto'; el.scrollLeft = next; el.style.scrollBehavior = '';
}, { passive: false });
let HDRAG = null;
document.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse' || e.button !== 0) return;
  const el = e.target && e.target instanceof Element ? evC(e, '[data-scroll]') : null;
  HDRAG = hScrollable(el) ? { el, x: e.clientX, left: el.scrollLeft, moved: false } : null;
});
document.addEventListener('pointermove', e => {
  if (!HDRAG || !(e.buttons & 1)) return;
  const dx = e.clientX - HDRAG.x;
  if (!HDRAG.moved && Math.abs(dx) < 6) return;
  HDRAG.moved = true; HDRAG.el.style.scrollBehavior = 'auto'; HDRAG.el.scrollLeft = HDRAG.left - dx;
});
document.addEventListener('pointerup', () => {
  if (HDRAG && HDRAG.moved) {
    HDRAG.el.style.scrollBehavior = '';
    const stop = ev => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', stop, true), 0);
  }
  HDRAG = null;
});
document.addEventListener('click', e => {
  const mg = e.target instanceof Element ? evC(e, '[data-a="mag"]') : null; if (!mg) return;
  e.stopPropagation(); e.preventDefault(); openZoom(mg.dataset.v, mg.dataset.u != null ? Number(mg.dataset.u) : null);
}, true);
document.addEventListener('submit', e => { if (/** @type {any} */ (e.target).id === 'bug-form') { e.preventDefault(); bugSend(); } });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  bugOpen(false); const z = $('zoom-overlay'); if (z) z.classList.remove('active');
  /* v0.151.0: Esc closes a view-only dialog on every page (shortcuts, zone views, deck list tools, card detail outside a match); engine decisions are never closed by a key */
  if ($('action-modal').classList.contains('active') && MODAL && MODAL.cfg.uiOnly && (MODAL.cfg.buttons || []).some(b => b.value === null && !b.dis)) { e.preventDefault(); closeModal(null); }
});
document.addEventListener('click', e => {
  const peekBtn = evC(e, '[data-peek]');
  if (peekBtn) { startPeek(); return; }
  const pfn = evC(e, '[data-peekfn]');
  if (pfn && PEEK) { if (pfn.dataset.peekfn === 'back') endPeek(); else { const b = PEEK.btns[Number(pfn.dataset.peekfn)]; if (b && !b.dis) b.act(); } return; }
  if (PEEK) {
    const pe = evC(e, '[data-a]');
    if (pe && !['zoom', 'zoomclose', 'zoominfo'].includes(pe.dataset.a)) {
      if (pe.dataset.a === 'field' && PEEK.cfg.onFieldTap) PEEK.cfg.onFieldTap(Number(pe.dataset.v.split(':')[2]));
      return;
    }
  }
  const pkb = evC(e, '[data-pk]');
  if (pkb && PICK) { PICK.res(PICK.buttons[Number(pkb.dataset.pk)].value); return; }
  const cbz = evC(e, '[data-cbzoom]');   // 2026-11-08: the picture inside a card button opens the card info, the rest of the button chooses
  if (cbz) { openZoom(cbz.dataset.cbzoom); return; }
  const mi = evC(e, '[data-mi]');
  if (mi) { modalPress(Number(mi.dataset.mi)); return; }
  const el = evC(e, '[data-a]'); if (!el) return;
  const a = el.dataset.a, v = el.dataset.v;
  if (a === 'start') playGo();
  else if (a === 'watch') startNewGame({ watch: true });
  else if (a === 'play-mode') playSet('mode', v);
  else if (a === 'play-opp') playSet('opp', v);
  else if (a === 'play-style') playSet('style', v);
  else if (a === 'play-speed') playSet('speed', v);
  else if (a === 'play-level') playSet('level', v);
  else if (a === 'play-first') playSet('first', v);
  else if (a === 'play-fmt') { playSet('fmt', v); renderLobby(); }
  else if (a === 'play-slot') playSet('slot', v);
  else if (a === 'play-rand') playSet('rand');
  else if (a === 'play-hints') playSet('hints');
  else if (a === 'go-deck') switchView('view-deckbuilder');
  else if (a === 'db-tab') dbTab(v);
  else if (a === 'db-odds-key') dbOddsKey(v);
  else if (a === 'db-odds-redraw') dbOddsRedraw(/** @type {HTMLInputElement} */ (el).checked);
  else if (a === 'db-look') dbLook(v);
  else if (a === 'db-sl-clear') dbSleeveClear();
  else if (a === 'db-save') dbSave();                                                                              // v0.119.0: explicit Save (auto-save stays)
  else if (a === 'go-decks') { DK_MENU = -1; if ($('view-deckbuilder')) { dbSheet(''); dbSave(true); } switchView('view-decks'); }   // v0.99 U8a: also from the phone deck sheet
  else if (a.startsWith('dk-')) { if (a !== 'dk-more' && $('dk-msg')) $('dk-msg').textContent = ''; dkAct(a, v); }
  else if (a.startsWith('ab-')) abAct(a, v);
  else if (a === 'go-lobby') switchView('view-lobby');
  else if (a === 'pf-name') pfNameEdit();
  else if (a === 'go-play') switchView('view-play');
  else if (a === 'go-settings' || a === 'options') switchView('view-settings');
  else if (a === 'emote') emotePop();
  else if (a === 'takeback') uiTakeBack();
  else if (a === 'emote-pick') emoteSend(Number(v));
  else if (a === 'options-back') { switchView('view-playmat'); if (G) render(); }
  else if (a === 'shortcuts') shortcutsDialog();
  else if (a === 'go-howto') switchView('view-howto');
  else if (a === 'cp-nav') { const l = cpIds(CP_ID); openCardPage(l[(l.indexOf(CP_ID) + Number(v) + l.length) % l.length]); }
  else if (a === 'cp-open') openCardPage(v);
  else if (a === 'cp-flip') { CP_SIDE = CP_SIDE === CP_ID ? '' : CP_ID; renderCardPage(); }
  else if (a === 'cp-add') { if (dbCanAdd(CP_ID)) { PLAYER_DECK[CP_ID] = (PLAYER_DECK[CP_ID] || 0) + 1; saveDeck(); renderCardPage(); $('cp-msg').textContent = `Added to ${SLOTS[ACTIVE_SLOT].name}: ${PLAYER_DECK[CP_ID]} ${PLAYER_DECK[CP_ID] === 1 ? 'copy' : 'copies'}.`; } }
  else if (a === 'cp-link') { const u = location.href.split('#')[0] + '#card=' + encodeURIComponent(CP_ID); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => 'Link to this card copied.', () => u).then(t => { $('cp-msg').textContent = t; }); }
  else if (a === 'go-profile') switchView('view-profile');
  else if (a === 'pf-avatars') avatarDialog();
  else if (a === 'learn-open') learnOpen(Number(v));
  else if (a === 'practice-exit') practiceExit();
  else if (a === 'practice-read') practiceRead();
  else if (a === 'quiz') quizPlay(Number(v));
  else if (a === 'tut-start') tutStart();
  else if (a === 'tut-skip') tutSkip();
  else if (a === 'tut-exit') tutExit(false);
  else if (a === 'tut-end') tutExit(true);
  else if (a === 'go-history') historyDialog();
  else if (a === 'theme-pop') themePop();
  else if (a === 'fullscreen') toggleFullscreen();
  else if (a === 'theme-mode') { navTheme('mode', v); if (G) render(); }
  else if (a === 'theme-color') { navTheme('color', v); if (G) render(); }
  else if (a === 'sound-toggle') navSound();
  else if (a === 'own-del') sndOwnDel(v);
  else if (a === 'log-toggle') toggleLog();
  else if (a === 'side-toggle') { SHOW_SIDE = !SHOW_SIDE; render(); }
  else if (a === 'fullscreen') toggleFullscreen();
  else if (a === 'cp-min') cpMinToggle();
  else if (a === 'log-close') toggleLog(false);
  else if (a === 'log-why') { el.classList.toggle('open'); }
  else if (a === 'report-make') reportOpen();
  else if (a === 'rs-dk') closeModal(v);
  else if (a === 'log-copy') {      // owner review 2026-10-27: copy the whole match log as plain text
    const txt = G ? G.history.join('\n') : '', b = $('log-copy');
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => 'Copied', () => 'Select + copy').then(m => { if (b) { b.textContent = m; setTimeout(() => { b.textContent = 'Copy'; }, 1500); } });
  }
  else if (a === 'step') stepClick(v);
  else if (a === 'rv-watch') replayWatch(Number(v));
  else if (a === 'rv-save') replaySave(Number(v));
  else if (a === 'hist-export') histExport();
  else if (a === 'rv-keep' || a === 'rvk-watch' || a === 'rvk-save' || a === 'rvk-note' || a === 'rvk-del') replayKeepAct(a, v);
  else if (a === 'hist-clear') { HISTORY = []; try { localStorage.removeItem(HIST_KEY); } catch (e) { /* blocked */ } renderSettings(); }
  else if (a === 'set-dlimgs') {
    if (IMGDL) { IMGDL.stop = true; return; }
    const btn = $('set-dl'), msg = $('set-dl-st'); if (btn) btn.textContent = 'Stop';
    downloadAllImages((st, n) => { const bar = $('set-dl-bar'); if (bar) { bar.hidden = false; bar.max = st.total || 1; bar.value = n; } if (msg) msg.textContent = `${n} / ${st.total} cards checked: ${st.ok} saved, ${st.skip} already here, ${st.fail} not available.`; }).then(r => {
      if (btn) btn.textContent = r.stopped || r.fail ? 'Resume' : 'Download'; const bar = $('set-dl-bar'); if (bar) bar.hidden = true;
      if (msg) msg.textContent = r.err ? r.err : `${r.stopped ? 'Stopped' : 'Done'}: ${r.ok} saved, ${r.skip} already here, ${r.fail} not available (${r.total} cards).`;
      refreshViews(); renderSetPage();
    });
  }
  else if (a === 'set-reset') { SETTINGS.speed = 'normal'; SETTINGS.music = true; delete SETTINGS.musicVol; delete SETTINGS.sfxVol; delete SETTINGS.pageSound; sndSet('sound', true); delete SETTINGS.anim; delete SETTINGS.effPop; delete SETTINGS.payPick; delete SETTINGS.payMode; delete SETTINGS.handSort; delete SETTINGS.fieldSort; delete SETTINGS.braveLook; delete SETTINGS.textSize; delete SETTINGS.cbShapes; delete SETTINGS.hiContrast; applyTextSize(); applyAccess(); saveSettings(); renderSettings(); $('set-msg').textContent = 'Settings reset.'; }
  else if (a === 'go-lib') switchView('view-library');
  else if (a === 'set-sec') setSection(v);
  else if (a === 'set-mat-clear') matClear();
  else if (a === 'lobby-bg-clear') lobbyBgClear();
  else if (a === 'libcard') openZoom(v);                                    // v0.111.0 (card images): the Library browse grid
  else if (/^lib-(f|size|tab|min|complete|partly|clear|lore-|dd)/.test(a)) libTool(a, v);
  else if (a.startsWith('lib-')) libAction(a);
  else if (a === 'format') { const f = FORMAT === 'eternal' ? 'standard' : 'eternal'; if ($('view-deckbuilder').classList.contains('active')) dbSetFmt(f); else setFormat(f); }
  else if (a === 'db-dfmt') dbSetFmt(v);
  else if (a === 'rules') showRules();
  else if (a === 'db-reset') { dbSheet(''); dbReplace(defaultDeck()); }
  else if (a === 'db-clear') dbClear();
  else if (a === 'dbcard') dbTap(v);
  else if (a === 'dbinfo') showCardDetail(v, 'deck');
  else if (a === 'db-chip') { const i = v.indexOf(':'); dbToggle(v.slice(0, i), v.slice(i + 1)); }
  else if (a === 'db-row') { const i = v.lastIndexOf(':'); const id = v.slice(0, i), d = Number(v.slice(i + 1)); if (!dbChange(id, d) && d > 0) showCardDetail(id, 'deck'); }      // refused: the card page says why (like a tap on the tile)
  else if (a === 'db-key') dbKey(v);
  else if (a === 'db-freset') dbResetFilters();
  else if (a === 'db-min') dbMinToggle();
  else if (/^db-dd/.test(a)) dbDd(a, v);
  else if (a === 'db-cover') dbCover(v);
  else if (a === 'db-play-now') dbPlayNow();
  else if (a === 'db-sheet') dbSheet(v || '');
  else if (a === 'db-undo') dbUndo();
  else if (a === 'db-redo') dbRedo();
  else if (a === 'db-test') dbTestHand();
  else if (a === 'db-size') dbSize(v);
  else if (a === 'db-import') dbImport();
  else if (a === 'db-export') dbExport();
  else if (a === 'db-share') dbShare();
  else if (a === 'cp-open') openCardPage(v);
  else if (a === 'zoom') openZoom(v);
  else if (a === 'cpview') { CP_VIEW = v === 'r:' + CP_ID ? '' : v; renderCardPage(); }
  else if (a === 'dbart') { if (CARDS[DB_ART_ID]) { artPick(DB_ART_ID, v); closeModal(null); refreshViews(); showCardDetail(DB_ART_ID, 'deck'); } }
  else if (a === 'artv') { { if (v === artVEff(CP_ID)) setArtOrig(CP_ID); else setArtV(CP_ID, v); } renderCardPage(); refreshViews(); }
  else if (a === 'art') { const pg = $('view-card').classList.contains('active'), zid = pg ? CP_ID : $('zoom-overlay').dataset.id; setArt(zid, v === zid ? '' : v); if (pg) renderCardPage(); else openZoom(zid); refreshViews(); }
  else if (a === 'home-deck') { switchSlot(Number(v)); renderLobby(); }
  else if (a === 'avatar') setAvatar(v);
  else if (a === 'av-look') setAvatarLook(v);
  else if (String(a).startsWith('px-')) pxAct(a, v, e);
  else if (a === 'onl-fact') onlineFact();
  else if (a === 'bug-open') bugOpen(true);
  else if (a === 'bug-close') bugOpen(false);
  else if (a === 'bug-file') bugFile();
  else if (a === 'zoominfo') return;
  else if (a === 'zoomclose') $('zoom-overlay').classList.remove('active');
  else if (a === 'gloss') uiInfo(`Glossary: ${termCase(v)}`, esc(glossText(v) || 'No note for this word yet.'));
  else if (a === 'online') { switchView('view-online'); renderOnlineLobby(); }   // v0.109.0 M8 part 2: the online lobby (13j-online-lobby.js)
  else if (a === 'onl-quick') onlQuick();
  else if (a === 'onl-find') onlFind();
  else if (a === 'onl-bot') onlBot();
  else if (a === 'osay') onlineSayPop();
  else if (a === 'osay-pick') onlineSay(Number(v));
  else if (a === 'osay-mute') onlineMute();
  else if (a === 'onl-deck-save') onlDeckSave();
  else if (a === 'onl-deck-get') onlDeckGet(Number(v));
  else if (a === 'onl-deck-del') onlDeckDel(Number(v));
  else if (a === 'onl-replay') onlReplay(v);
  else if (a === 'onl-take' || a === 'onl-watch') onlRoomGo(v, a === 'onl-watch');
  else if (a === 'onl-join') onlJoin();
  else if (a === 'onl-friend-new') onlFriendNew();
  else if (a === 'onl-friend-join') onlFriendJoin();
  else if (a === 'onl-login') onlLogin();
  else if (a === 'onl-logout') onlLogout();
  else if (a === 'onl-discord') onlSignIn('discord');
  else if (a === 'onl-reload') renderOnlineLobby();
  else if (a === 'olog') onlineLog();                                        // v0.110.0 M8 part 3: the online game log
  else if (a === 'onext') onlineIntent({ type: 'next' });
  else if (a === 'ostep') onlineIntent({ type: 'next' });
  else if (a === 'ohand') onlineHandMenu(v);
  else if (a === 'ofield') onlineFieldTap(v);
  else if (a === 'ozone') onlineZoneMenu(v);
  else if (a === 'opk') onlinePickButton(Number(v));
  else if (a === 'opay') onlinePayButton(v);
  else if (a === 'oleave') onlineLeaveAsk();
  else if (a === 'onl-google') onlSignIn('google');
  else if (a === 'onl-rename') onlRename();
  else if (a === 'onl-delete') onlDelete();
  else if (a === 'onl-rejoin') onlineRejoin();
  else if (a === 'onl-invite') onlInvite(el);
  else if (a === 'resume-go') resumeGo();
  else if (a === 'backup-save') { const n = backupSave(); uiInfo('Backup', `Saved ${n} item${n === 1 ? '' : 's'}. Keep the file somewhere safe.`); }
  else if (!G) return;
  else if (a === 'field' && PICK) { const u = Number(v.split(':')[2]); if (PICK.uids.has(u)) PICK.res(u); }
  else if (a === 'log') openLogModal();
  else if (a === 'field-fx') openFieldFx();
  else if (a === 'why') whyToggle(el);
  else if (GAME_ACTS.includes(a)) gameAct(a, v);
});
/* the board actions of the human; the replay calls the same function */
const GAME_ACTS = ['hand', 'field', 'zone', 'next', 'leave'];
function gameAct(a, v) {
  if (!GAME_ACTS.includes(a)) return;
  recIn({ a, v: v == null ? null : v });              // every route (click, keyboard, replay, tests) records the same way
  if (a === 'hand') openHandModal(Number(v));
  else if (a === 'field') { const [k, kind, u] = v.split(':'); openFieldModal(k, kind, Number(u)); }
  else if (a === 'zone') { const [k, z] = v.split(':'); openZoneModal(k, z); }
  else if (a === 'next') onNext();
  else if (a === 'leave' && G && G.over) { SESSION++; clearPick(); G = null; switchView('view-lobby'); }   // v0.216 UI: after the game ended the button reads Lobby and leaves without asking
  else if (a === 'leave' && G && G.puzzle) { SESSION++; clearPick(); G = null; switchView('view-lobby'); }      // a puzzle is not a match: nothing to concede
  else if (a === 'leave') {
    modal({ uiOnly: true, title: 'Concede the match?', html: 'It counts as a loss. You can replay it from History.', buttons: [{ label: 'Keep Playing', cls: 'primary', value: false }, { label: 'Concede', cls: 'danger', value: true }] })
      .then(r => { if (r) { resumeClear(); SESSION++; clearPick(); G = null; switchView('view-lobby'); } });
  }
}

/* ---- v0.26: replay of an input record, and named test scenarios (ideas from the Aegis study) ---- */
function replayOf(g) { const r = g.rec; return { v: r.v, build: r.build, seed: r.seed, format: r.format, sim: !!r.sim, deckA: r.deckA, deckB: r.deckB, smart: !!r.smart, cpuRev: r.cpuRev || 1, inputs: r.inputs.slice(), lossy: !!r.lossy, final: r.final || null, keyA: r.keyA || null, keyB: r.keyB || null, lvl: r.lvl || 'normal', payPick: !!r.payPick, first: r.first || 'coin', prof: r.prof || null, boss: r.boss || null }; }
function lastReplay() { if (G && G.rec) return replayOf(G); for (let i = HISTORY.length - 1; i >= 0; i--) if (HISTORY[i].replay) return HISTORY[i].replay; return null; }
/* replays a record: same seed and decks, then every recorded prompt answer / pick / board action in order.
   Resolves {ok, reason, at, total, over, final, same}: "same" compares the final result and the hash of the whole log with the recorded match. */
async function runReplay(rec, opts) {
  opts = opts || {};
  if (!rec || rec.v !== 1 || !Array.isArray(rec.inputs) || !rec.deckA || !rec.deckB || rec.seed == null) return { ok: false, reason: 'not a replay record' };
  if (rec.format && rec.format !== FORMAT) setFormat(rec.format);
  const R = REPLAY = { fast: opts.fast !== false, i: 0 }, inputs = rec.inputs, limit = opts.idleMs || 4000;
  const done = (ok, reason) => {
    if (REPLAY === R) REPLAY = null;
    const final = G && G.rec ? G.rec.final || null : null;
    const same = !!(rec.final && final && rec.final.winner === final.winner && rec.final.turn === final.turn && rec.final.hash === final.hash && rec.final.log === final.log);
    return { ok, reason: reason || '', at: R.i, total: inputs.length, over: !!(G && G.over), final, same };
  };
  startNewGame({ seed: rec.seed, deckA: rec.deckA, deckB: rec.deckB, noHistory: true, lvl: rec.lvl || 'normal', cpuRev: rec.cpuRev || 1, smart: !!rec.smart, payPick: !!rec.payPick, payMode: rec.payMode || 'auto', first: rec.first || 'coin', prof: rec.prof || null, boss: rec.boss || null });
  const t0 = Date.now(); let idle = Date.now();
  const desc = x => (x ? JSON.stringify(x).slice(0, 80) : 'nothing');
  while (Date.now() - t0 < (opts.timeoutMs || 180000)) {
    await new Promise(r => setTimeout(r, 5));
    if (REPLAY !== R) return done(false, 'replay was interrupted');
    if (!G) return done(false, 'the match was closed');
    const x = inputs[R.i];
    if (G.over) return R.i >= inputs.length ? done(true) : done(false, `${inputs.length - R.i} recorded inputs are left after the end of the match`);
    if (!x && (MODAL || PICK) && Date.now() - idle > limit) return done(true, 'the record ends here (the match waits for a prompt)');
    if (MODAL) {
      if (MODAL.cfg.uiOnly) { closeModal(null); continue; }      // v0.105.1 fix: view-only dialogs (zone views, the leave confirm) sit outside the record - the replay closes them itself
      if (x && 'm' in x) { R.i++; idle = Date.now(); closeModal(x.m); }
      else if (Date.now() - idle > limit) return done(false, `diverged at input ${R.i}: a prompt "${MODAL.cfg.title}" is open but the record has ${desc(x)}`);
      continue;
    }
    if (PICK) {
      if (x && x.k === 'pick') { R.i++; idle = Date.now(); PICK.res(x.v); }
      else if (Date.now() - idle > limit) return done(false, `diverged at input ${R.i}: a field pick is open but the record has ${desc(x)}`);
      continue;
    }
    if (!x) { if (humanCan() && Date.now() - idle > limit) return done(true, 'the record ends before the match ends'); continue; }      // CPU-only stretches run until the match ends
    if (x.a && GAME_ACTS.includes(x.a) && (x.a === 'zone' || x.a === 'leave' || humanCan())) { R.i++; idle = Date.now(); gameAct(x.a, x.v); continue; }
    if (Date.now() - idle > limit) return done(false, `diverged at input ${R.i}: the game waits but the record has ${desc(x)}`);
  }
  return done(false, 'time limit');
}
/* a named board for tests (the format: buildBoard, packages/engine/src/match/15d-puzzle.js) */
function loadScenario(spec) {
  try {
    if (!spec || typeof spec !== 'object' || !spec.players || typeof spec.players !== 'object') return { error: 'a scenario needs "players"' };
    testSetup(); seedRng(spec.seed || 1);
    const refs = buildBoard(spec);
    render(); window.SC = refs;
    return { ok: true, refs: Object.keys(refs) };
  } catch (e) { return { error: String(e && e.message || e) }; }
}
function testSetup() {            // dev hook: a quiet board with no match loop running
  SESSION++; clearPick(); closeModal(null);
  const base = SIM || TRAIN_FIXTURES ? PRESET_DECK : PREBUILT.find(d => d.id === 'std01').cards; G = newGame(base, base); G.busy = false; G.active = 'player'; G.step = 4; G.turnNo = 3; G.p.player.hand = []; G.p.opponent.hand = [];
  switchView('view-playmat'); render(); return G;
}
const defBuiltin = o => { defCard(o); BUILTIN_IDS.add(o.id); };      // test fixtures register through this so their ids stay reserved
window.BS = { PIXELS, PX_BOX, PX_DONE, PXM, pixArt, pxFind, pxKey, pxRead, get PX_MINE() { return PX_MINE; }, turnGrantsOn, SND, sndSettings, sndOwn, snd, sndStart, musicTick, musicKey, sndGet, reportOpen, bugFile, playSet, playGo, randomDeckPool, puzzleStart, puzzleToday, runNew, runSwap, runOffers, runResult, runLoad, runStart, runComplete, safePickHtml, showLoading, hideLoading, artPick, artPicked, artChoicesHTML, get CP_VIEW() { return CP_VIEW; }, artVEff, artAltCount, setArtOrig, ARTV, artVariants, setArtV, artVOf, variantUrl, timerTick, get TMR() { return TMR; }, GAUNTLET, gauntletLoad, gauntletStart, gauntletOver, gauntletHTML, get GAUNT() { return GAUNT; }, statsLoad, statsBump, statsFlag, deckColorOf, tagOverNext: () => tagNext(), tagCheck, tagToggle, tagStart, tagOver, get TAG() { return TAG; }, get TAG_SEL() { return TAG_SEL; }, tutStart, tutTick, get TUT() { return TUT; }, QUIZ_BANK, quizRound, openLogModal, whyFor, keyCut, playerFx, playerFxHTML, rebirthFlip, rebirthUnflip, rebirthSweep, rebirthTarget, fxMatch, rankOf, dailyMissions, setAvatar, setAvatarLook, avatarUpload, get AV_LOOK() { return AV_FRAME + '|' + AV_FILTER; }, AVATARS, ONL_FACTS, gateOpen, renderOnline, get AVATAR() { return AVATAR; }, ACHIEVEMENTS, dayNo, bugURL, profileStats, cardOfDay, ART_ALT, setArt, cardPageHTML, DB_COLL, lore, loreSeries, renderLore, dbResetFilters, dbTap, dbRedo, dbSize, dbTestHand, get DB_SIZE() { return DB_SIZE; }, io, bindHost, removeCore, moveSoulTo, returnSoul, EMOTES, emoteLeft, emoteSend, setEmoteClock: f => { EMOTE_NOW = f; }, BAN_LIST_INFO, webPick, maxCopies, prebuiltLabel, fmtButton, defaultDeck, get CPU_DECK_NAME() { return CPU_DECK_NAME; }, SLEEVE_IMG, renderDecks, animMode, fxCueReset, aeQueueReset, aeRibbon, endOfBattle, MAT, matUse, setSection, navSync, renderHome, themePop, soulMagicOK, soulMagicHolder, soulMagicPick, THEME, THEME_COLS, setTheme, stepClick, stepTargets, get FX_STRICT() { return FX_STRICT; }, setFxStrict(v) { FX_STRICT = !!v; }, FX_WARNED, collectFx, setFuzz(o) { FUZZ = Object.assign({}, o || {}); }, get FUZZ() { return FUZZ; }, fuzzPick, ERR_LOG, errReport, onGameError, releaseStandby, leaveStandby, renderDeckBuilder, dbChange, dbUndo, dbSheet, DBF, dbSortCmp, get DB_UNDO() { return DB_UNDO.length; }, accelList, accelCost, accelOK, accelSources, useAccel, removedSummonable, summonFromRemoved, cpuAccelScore, cpuAccelMain, cpuAccelFlash, cpuSilverWheel, highSpeedOK, highSpeedSources, highSpeedSummon, cpuHighSpeed, isSealed, soulToLife, lifeTake, braveSummonedFx, abTaxOK, unblockableLow, activeLowAtk, fxValid, payBlockTax, payAtkTax, costReliefNexus, costRelief, payAbTax, oppAttackHandFx, sentToTrashFx, magicFxAt, summonOK, lvNo, isUlt, noBlockActive, burstFlash, cpuBurstFlash, humanAttack, cpuAttack, attackStepOver, endAttackLocked, battleEndAttack, isGW, freeCores, moveCore, swapSoul, payCost, cpuCanPlay, coresAvailable, addCore, cpuKeepMagicOrPay, nameHTML, switchView, SET_KEY, dbFilterOK, cardColors, contractToDeck, redrawHand, cpuWantsRedraw, setHeavy, refreshOne, toRemoved, fxIf, burstLocked, drawPlusOf, costDestroyBonus, sendToken, canSendToken, tokenHome, attackSymbols, TOKEN_SUPPLY, isSpiritForm, ocActive, braveFits, braveTargets, isImagine, braveHosts, imagineFree, askBraveSide, braveAutoSide, fxEntries, combineBrave, braveSummon, separateBrave, canSeparate, braveRecheck, braveAfford, cpuBrave, handButtons, minCores, openFieldModal, cpuMain, VERSION, defBuiltin, beginTurn, endStep, newGame, takeFromVoid, checkDepletion, removeSpirit, lvIndex, mirageUsable, cpuCastMain, magicFx, magicText, costAltActive, flagActive, chargeAction, coresSent, startAttackFx, win, recordMatch, HISTORY: () => HISTORY, toggleLog, effectTextHTML, effectLines, titleCase, liveStatusHTML, openZoom, modal, closeModal, startPeek, SETTINGS, SLOTS: () => SLOTS, loadSlots, get ACTIVE_SLOT() { return ACTIVE_SLOT; }, switchSlot, loadPrebuilt, PREBUILT, cpuDeckFor, saveSettings, PACK_IDS, registerPack, clearImported, summonPaid, reviveTargets, doRevive, handUp, contractAdventTargets, doContractAdvent, manifestTargets, doManifest, soulCoreHolder, rng, seedRng, newSeed, runReplay, lastReplay, fireFxMulti, asResolving, replayOf, loadScenario, gameAct, matchSummary, get REPLAY() { return REPLAY; }, soulSource, soulToNexus, fxImmune, residualHTML, cardDetailHTML, setSimDeckB(d, key) { SIM_DECK_B = d; SIM_DECK_B_KEY = key || null; }, activatable, activateFx, cpuActivate, toSoulState, bounceCard, runActions, maybeBurst, flushBursts, summonFree, parseBurst, parseActionList, BURST_WHEN, fireFx, parseEffects, staticBp, FX_ACTIONS, removeNexus, magicUsable, magicTargets, castMagic, summonableOpts, flashTiming, cpuFlashChoice, setFormat, validateDeck, legalityOf, banStatus, get FORMAT() { return FORMAT; }, isPC, applyLayout, testSetup, mkInst, draw, keyOfDeck, pickKey, render, takeCores, IMG, cardImgSrc, imgCls, imgSty, importCards, importImages, textToDeck, deckToText, parseCard, loadImages, get PLAYER_DECK() { return PLAYER_DECK; }, get G() { return G; }, startNewGame, checkInvariants, CARDS, PRESET_DECK, humanCan, onNext, engineIdle, runPortRecord, viewerReplayOf, openViewer, replayFromRecord, portRecord, boardSnapshot, sendIntent, applyIntent, seatLoopOpen, cpuAnswer, INTENT_TYPES, cpuTurn, doBattle, summon, tributePay, effCost, effCostM, changeView, legacyPlan, legacyPay, canBlockState, blockedInferior, blockedByMark, canPlayCard, setBurst, fieldList, bpOf, setStep, get SESSION() { return SESSION; }, CPU_PROFILES, cpuProfileName, cpuEval, cpuPlayScore, cpuPlayChoice, cpuAuditOn, cpuAuditLog, cueTraceOn, cueTraceLog, cpuLethal, cpuAttackScore, cpuAttackChoice, cpuBlockScore, cpuChooseBlock, setCpuProfile, setSimProfiles(o) { CPU_SIM_PROFILES = Object.assign({}, o || {}); }, lifeValue, symbolAttrs, fieldSymbols, symbolsOn, reductionOf, extraReduction };
/* Owner 2026-11-15: one loading screen for every wait. showLoading(label) puts the opening screen (a copy kept at boot) over
   the page, hideLoading() fades it out; a lost wait never traps the page (auto-hide after LOADER_MAX_MS). */
const BOOT_MUSIC_MS = 2500, LOADER_MAX_MS = 20000;      // the opening waits this long for the lobby music, not longer
let LOADER_TPL = /** @type {HTMLElement|null} */ (null), LOADER_T = /** @type {any} */ (0), BOOT_MS = 0;      // BOOT_MS: when the opening screen went away (in the Report file)
function showLoading(label = 'Loading') {
  if (!LOADER_TPL) return;
  clearTimeout(LOADER_T);
  let ld = /** @type {HTMLElement|null} */ ($('loader'));
  if (!ld) { ld = /** @type {HTMLElement} */ (LOADER_TPL.cloneNode(true)); ld.classList.add('quick', 'go'); document.body.appendChild(ld); }
  ld.classList.remove('done');
  const l = ld.querySelector('.lbl'); if (l) l.textContent = label;
  ld.setAttribute('aria-label', label);
  LOADER_T = setTimeout(hideLoading, LOADER_MAX_MS);
}
function hideLoading() {
  clearTimeout(LOADER_T);
  const ld = $('loader'); if (!ld || ld.classList.contains('done')) return;
  ld.classList.add('done'); musicTick();
  if (!BOOT_MS) BOOT_MS = Math.round(performance.now());
  matStyle(); pageEnter('view-lobby', null); setTimeout(() => homeMore(), 650); setTimeout(warmCards, 1500);      // the work of Home waits for the end of the fade
  setTimeout(() => { if (ld.classList.contains('done')) ld.remove(); }, 700);
}
navSync(); avatarSync();
renderLobby();
const BOOT_PICS = loadImages();
if (SIM) startNewGame();
{   // U16: the loading screen (first element of the page); removed at once in sims, tests and reduced / off animation.
    // Owner 2026-12-27: first all work of the start (cards unpacked, own pictures read, Home filled, lobby music fetched), then the 5 s opening with nothing beside it (.go in styles.css),
    // so it cannot stutter. A tap before its end shows the finished logo; the next tap (or the tap after the end) opens the lobby, and with it the music starts (13va-audio.js sndBoot).
  const ld = $('loader');
  if (ld) {
    LOADER_TPL = /** @type {HTMLElement} */ (ld.cloneNode(true));
    if (SIM || navigator.webdriver || animMode() !== 'full') { ld.remove(); requestAnimationFrame(() => setTimeout(homeMore)); if (!SIM && !navigator.webdriver) setTimeout(warmCards, 2500); }
    else {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const parts = () => ld.getAnimations({ subtree: true }).filter(a => a.effect instanceof KeyframeEffect && a.effect.target instanceof Element && a.effect.getTiming().iterations !== Infinity);
      let state = 0, early = false;      // 0 loading, 1 playing, 2 logo stands
      const stands = () => { if (state === 2) return; state = 2; ld.classList.add('tap'); const l = /** @type {HTMLElement} */ (ld.querySelector('.lbl')); l.textContent = 'Tap to start'; ld.setAttribute('aria-label', 'Tap to start'); l.setAttribute('role', 'button'); l.tabIndex = 0; l.focus({ preventScroll: true }); };
      const skip = () => { for (const a of parts()) a.finish(); stands(); };
      const press = () => { if (state === 0) { early = true; return; } if (state === 1) return skip(); removeEventListener('pointerup', press, true); removeEventListener('keydown', press, true); hideLoading(); };      // sndStart hears the same touch and starts the music
      addEventListener('pointerup', press, true); addEventListener('keydown', press, true);
      const music = sndBoot();
      const quiet = async () => { for (let ok = 0, end = performance.now() + 3000; ok < 11 && performance.now() < end;) { const t = performance.now(); await wait(50); ok = performance.now() - t < 75 ? ok + 1 : 0; } };      // the page script is idle for 0.55 s
      wait(30).then(homeMore).catch(() => 0).then(() => Promise.all([Promise.race([BOOT_PICS, wait(BOOT_MUSIC_MS)]).catch(() => 0), Promise.race([music, wait(BOOT_MUSIC_MS)])])).then(quiet).then(() => {
        state = 1; ld.classList.add('go'); if (early) return skip();
        Promise.race([wait(7000), Promise.all(parts().map(a => a.finished.catch(() => 0)))]).then(stands);      // never trap the page
      });
    }
  } else requestAnimationFrame(() => setTimeout(homeMore));
}

/* Full screen (owner request 2026-11-01): the button sits next to the colour picker; browsers without the API (iPhone Safari) hide it. */
function toggleFullscreen() {
  const d = /** @type {any} */ (document), el = /** @type {any} */ (document.documentElement);
  try {
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (r && r.catch) r.catch(() => {}); }
  } catch (e) { /* refused (iframe, policy): nothing to do */ }
}
(function fullscreenButtons() {
  const d = /** @type {any} */ (document), ok = !!(d.documentElement.requestFullscreen || d.documentElement.webkitRequestFullscreen);
  const sync = () => { const on = !!(d.fullscreenElement || d.webkitFullscreenElement); document.querySelectorAll('.fsb').forEach(b => { b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen'); b.setAttribute('title', on ? 'Exit full screen' : 'Full screen'); }); };
  if (!ok) { document.querySelectorAll('.fsb').forEach(b => { /** @type {HTMLElement} */ (b).hidden = true; }); return; }
  document.addEventListener('fullscreenchange', sync); document.addEventListener('webkitfullscreenchange', sync);
})();

/* Effects button (owner request 2026-11-01): sits in the bottom-right corner of YOUR Field area, above the deck / hand strip. */
(function placeFeBtn() {
  const b = /** @type {HTMLElement|null} */ ($('fe-btn')), view = $('view-playmat'); if (!b || !view) return;
  const place = () => {
    if (!view.classList.contains('active')) return;
    const rows = document.querySelectorAll('#app .field-row-wrapper [data-scroll^="player-"]');
    const w = rows.length ? rows[rows.length - 1].closest('.field-row-wrapper') : null; b.style.visibility = w && G ? '' : 'hidden'; if (!w) return;      // an online board has no local effect list
    const r = w.getBoundingClientRect(), vr = view.getBoundingClientRect();
    b.style.right = 'auto'; b.style.bottom = 'auto';
    const cap = w.querySelector('.row-header-badge'); b.style.height = b.style.minHeight = ''; b.style.removeProperty('--h');
    if (!isPC() && cap && cap.getBoundingClientRect().height) {      // phone, upright: in the caption strip, left of the Burst / Soul button, so it covers no card and your Field keeps its full width (owner 2026-12-25)
      const g = w.closest('.half-field').querySelector('.side-tog'), gr = g && g.getBoundingClientRect(), on = gr && gr.width, c = /** @type {HTMLElement|null} */ (w.querySelector('[data-a="field"]'));
      const strip = c ? c.offsetTop : 40; if (strip < 36) { b.style.height = b.style.minHeight = Math.max(14, strip - 5) + 'px'; b.style.setProperty('--h', String(Math.max(14, strip - 5))); }      // a short screen has only the caption line; the touch area stays larger
      b.style.left = (on ? gr.left : r.right) - vr.left - b.offsetWidth - 4 + 'px'; b.style.top = (on ? gr.top + (gr.height - b.offsetHeight) / 2 : r.top + 2) - vr.top + 'px'; return;
    }
    b.style.left = Math.max(0, r.right - vr.left - b.offsetWidth - 2) + 'px';   b.style.top = Math.max(0, r.bottom - vr.top - b.offsetHeight - 6) + 'px';
  };
  let q = 0; const soon = () => { clearTimeout(q); q = setTimeout(place, 30); };
  new MutationObserver(soon).observe($('app'), { childList: true, subtree: true });
  window.addEventListener('resize', soon); soon();
})();
document.addEventListener('keydown', e => { const t = /** @type {any} */ (e.target); if ((e.key === 'Enter' || e.key === ' ') && t && t.classList && t.classList.contains('why')) { e.preventDefault(); whyToggle(t); } });
/* v0.244 (unreleased, Aegis function E6): open a scenario fixture on demand. `index.html#scenario=<base64url of the scenario JSON>` loads it as the board (the
   player's seat is yours; set "cpu": true in the file to keep it with the CPU) and opens the match view; `node tools/scenario_url.mjs <name>` prints such a link for a
   file of tests/scenarios. A bad link shows a short message and changes nothing else. Manual checks only: the match loop does not run on a fixture board. */
function scenarioFromHash() {
  const m = /^#scenario=([A-Za-z0-9_-]+)$/.exec(location.hash || ''); if (!m) return null;
  try {
    const b = m[1].replace(/-/g, '+').replace(/_/g, '/'), spec = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0))));
    if (spec && spec.players && spec.players.player && spec.players.player.cpu == null) spec.players.player.cpu = false;
    const r = loadScenario(spec); history.replaceState(null, '', location.pathname + location.search);
    if (r && r.error) { uiInfo('Scenario', esc(String(r.error))); return r; }
    switchView('view-playmat'); render(); return r;
  } catch (e) { uiInfo('Scenario', 'This scenario link could not be read.'); return { error: 'unreadable' }; }
}
setTimeout(() => { try { scenarioFromHash(); } catch (e) { /* optional */ } }, 400);
