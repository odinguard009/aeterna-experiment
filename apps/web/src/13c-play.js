/* ---------------------------------------------------------------------
   PLAY SETUP PAGE (v0.67.0, UI/UX overhaul U3; docs/DESIGN.md section 0 "Play = deck chip + mode cards + setup chips")
   Deck chip (slot select + legality line + Edit), mode cards (Match vs CPU, Watch CPU vs CPU),
   setup rows (format toggle, CPU deck select, CPU style and speed chips). Display only: the match code is in 15-match.js.
   --------------------------------------------------------------------- */
const PLAY_SPEEDS = [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast'], ['instant', 'Instant']];
const PLAY_STYLES = [['balanced', 'Balanced', 'Plays a bit of everything.'], ['aggressive', 'Aggro', 'Attacks early and often.'], ['defensive', 'Control', 'Holds cards, blocks, waits.'], ['random', 'Random', 'Surprises you.']];
const PLAY_LEVELS = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']];
const PLAY_FIRST = [['coin', 'Coin toss'], ['me', 'Me first'], ['cpu', 'CPU first']];
function playChips(id, list, cur, act) {
  const el = $(id); if (!el) return;
  el.innerHTML = list.map(([v, l]) => `<button class="chip${v === cur ? ' on' : ''}" data-a="${act}" data-v="${v}" aria-pressed="${v === cur}">${esc(l)}</button>`).join('');
}
const randOn = () => !!SETTINGS.randomDeck && ['cpu', 'watch', 'online'].includes(PLAY_MODE);      // the other modes bring their own decks
const randomDeckText = fmt => `Random deck: one of ${randomDeckPool(fmt).length} legal ${fmtName(fmt)} decks (yours and ready-made)`;
/** start a match with a random legal deck; `pick` replays the same one (Rematch). Your slots are never touched. */
function startRandomDeck(watch, pick) {
  if (!pick) { const pool = randomDeckPool(FORMAT); pick = pool[newSeed() % pool.length]; }      // newSeed, not Math.random: OB-04
  if (!pick) { info('No legal deck', `No deck is legal in ${fmtName(FORMAT)}.`); return; }
  const mirror = SETTINGS.cpuDeck === 'mine', deck = () => Object.assign({}, pick.cards);
  startNewGame({ watch, deckA: deck(), keyA: pick.key, deckB: mirror ? deck() : undefined, keyB: mirror ? pick.key : undefined, first: SETTINGS.firstTurn || 'coin' });
  if (!G) return;
  G.rand = pick.id;                                      // startNewGame sets G before its first wait
  if (G.meta) Object.assign(G.meta, { you: pick.name, rand: pick.id }, mirror ? { cpu: 'Mirror of ' + pick.name } : {});      // meta survives Resume
}
let PLAY_MODE = 'cpu';                                  // what Start does: 'cpu' (match), 'watch' (CPU vs CPU) or 'online' (online lobby)
function playGo() { if (randOn() && PLAY_MODE !== 'online') startRandomDeck(PLAY_MODE === 'watch'); else if (PLAY_MODE === 'watch') startNewGame({ watch: true }); else if (PLAY_MODE === 'online') { switchView('view-online'); renderOnlineLobby(); } else if (PLAY_MODE === 'tag') tagStart(); else if (PLAY_MODE === 'gauntlet') gauntletStart(); else if (PLAY_MODE === 'run') runStart(); else if (PLAY_MODE === 'puzzle') puzzleStart(); else startNewGame(); }
function renderPlay() {
  if (typeof document === 'undefined' || !$('pl-style')) return;
  const vsCpu = ['cpu', 'tag', 'gauntlet', 'run', 'puzzle'].includes(PLAY_MODE);      // owner 2026-11-13: Opponent row, then a separate mode / extra-rules row for vs CPU
  playChips('pl-mode', [['cpu', 'vs CPU'], ['online', 'Online'], ['watch', 'CPU vs CPU']], vsCpu ? 'cpu' : PLAY_MODE, 'play-opp');
  playChips('pl-rule', [['cpu', 'Single match'], ['tag', 'Best of 3 (Tag Battle)'], ['gauntlet', 'Gauntlet'], ['run', 'Run (Draft)'], ['puzzle', 'Daily puzzle']], PLAY_MODE, 'play-mode');
  const rw = $('pl-rule-w'); if (rw) rw.hidden = !vsCpu;
  const sl = SLOTS[ACTIVE_SLOT], prof = SETTINGS.cpuRandom ? 'random' : cpuProfileName(null), lvl = SETTINGS.cpuLevel || 'normal', first = SETTINGS.firstTurn || 'coin';
  $('pl-stats').innerHTML = `<span><b>${HISTORY.length}</b> matches played</span>`;
  const sty = PLAY_STYLES.find(x => x[0] === prof) || PLAY_STYLES[0];
  $('pl-sum').innerHTML = [['Deck', randOn() ? 'Random legal deck' : PLAY_MODE === 'puzzle' ? 'Puzzle board' : PLAY_MODE === 'run' ? 'Run deck' : PLAY_MODE === 'tag' ? (TAG_SEL.length ? TAG_SEL.map(i => SLOTS[i].name).join(' + ') : 'Pick two decks') : sl ? sl.name : 'Deck'], ['Opponent', PLAY_MODE === 'watch' ? 'CPU vs CPU' : PLAY_MODE === 'online' ? 'Online: a friend or the bot' : PLAY_MODE === 'tag' ? 'Tag Battle · first to 2' : PLAY_MODE === 'run' ? GAUNTLET[(runLoad().run || { stage: 0 }).stage].n : PLAY_MODE === 'gauntlet' ? GAUNTLET[Math.min(gauntletLoad().next, GAUNTLET.length - 1)].n : sty[1] + ' CPU · ' + cap(lvl)], ['Format', fmtTitle()], ['First Turn', (PLAY_FIRST.find(x => x[0] === first) || PLAY_FIRST[0])[1]], ['Speed', cap(SETTINGS.speed)]].map(([k, v]) => `<div class="sbox"><span>${k}</span><b>${esc(v)}</b></div>`).join('');
  $('play-decks').innerHTML = SLOTS.map((x, i) => { if (!dkListed(i)) return ''; const t = deckTotal(x.cards), ok = t && validateDeck(x.cards, FORMAT).ok, top = dkCover(x.cards, x.key || null, x.cover)[0];      // the same cover as the My decks tile (chosen cover, Key Card, key Nexus, most played)
    return `<button class="dbox${t && !ok ? ' off' : ''}${(PLAY_MODE === 'tag' ? TAG_SEL.includes(i) : !randOn() && i === ACTIVE_SLOT) ? ' on' : ''}" data-a="play-slot" data-v="${i}" aria-pressed="${PLAY_MODE === 'tag' ? TAG_SEL.includes(i) : !randOn() && i === ACTIVE_SLOT}">${top ? cardFaceHTML(CARDS[top], false) : '<div class="cf"></div>'}<b>${nameHTML(x.name)}</b><small>${t}/40 · ${t ? cap(deckFmt(i)) + (validateDeck(x.cards, deckFmt(i)).ok ? '' : ' · not ready') : 'empty'}</small></button>`; }).join('');
  $('pl-style').innerHTML = PLAY_STYLES.map(([v, l, d]) => `<button class="opt${v === prof ? ' on' : ''}" data-a="play-style" data-v="${v}" aria-pressed="${v === prof}"><span><b>${l}</b><span>${d}</span></span></button>`).join('');
  $('pl-level').innerHTML = PLAY_LEVELS.map(([v, l]) => `<button data-a="play-level" data-v="${v}" aria-pressed="${v === lvl}" style="flex:1">${l}</button>`).join('');
  playChips('pl-fmt', [['standard', 'Standard'], ['eternal', 'Eternal · Preview']], FORMAT, 'play-fmt');
  $('pl-fmt-note').hidden = FORMAT !== 'eternal';
  playChips('pl-first', PLAY_FIRST, first, 'play-first');
  playChips('pl-speed', PLAY_SPEEDS, SETTINGS.speed, 'play-speed');
  const gb = $('pl-gauntlet'); if (gb) { gb.hidden = !['gauntlet', 'run', 'puzzle'].includes(PLAY_MODE); if (!gb.hidden) gb.innerHTML = PLAY_MODE === 'puzzle' ? '<div class="sec" style="margin:0 0 6px">Daily puzzle</div>' + puzzleHTML() : PLAY_MODE === 'run' ? '<div class="sec" style="margin:0 0 6px">Run</div>' + runHTML() : '<div class="sec" style="margin:0 0 6px">Gauntlet</div>' + gauntletHTML(); }
  $('pl-hints').setAttribute('aria-pressed', String(SETTINGS.hints !== false));
  const rb = $('pl-rand'); if (rb) { rb.hidden = !['cpu', 'watch', 'online'].includes(PLAY_MODE); rb.classList.toggle('on', randOn()); rb.setAttribute('aria-pressed', String(randOn())); }
  if (randOn()) { const el = $('lobby-deck'); el.className = 'lobby-deck'; el.textContent = randomDeckText(PLAY_MODE === 'online' ? 'standard' : FORMAT); }
  const ok = randOn() || PLAY_MODE === 'run' || PLAY_MODE === 'puzzle' || validateDeck(PLAYER_DECK).ok;
  document.querySelectorAll('#view-play .pl-start').forEach(b => b.classList.toggle('blocked', !ok));   // still clickable: start explains why
}
function playSet(kind, v) {
  if (kind === 'mode') PLAY_MODE = v;
  else if (kind === 'opp') { if (!(v === 'cpu' && ['tag', 'gauntlet', 'run', 'puzzle'].includes(PLAY_MODE))) PLAY_MODE = v; }      // vs CPU keeps the chosen mode
  else if (kind === 'style' && v === 'random') { SETTINGS.cpuRandom = true; saveSettings(); }
  else if (kind === 'style' && CPU_PROFILES[v]) { SETTINGS.cpuRandom = false; setCpuProfile(v); }
  else if (kind === 'level' && PLAY_LEVELS.some(x => x[0] === v)) { SETTINGS.cpuLevel = v; saveSettings(); }
  else if (kind === 'first' && PLAY_FIRST.some(x => x[0] === v)) { SETTINGS.firstTurn = v; saveSettings(); }
  else if (kind === 'fmt') { setFormat(v); if (PLAY_MODE !== 'tag' && !validateDeck(PLAYER_DECK, v).ok) { const j = SLOTS.findIndex((s, i) => dkListed(i) && deckFmt(i) === v && validateDeck(i === ACTIVE_SLOT ? PLAYER_DECK : s.cards, v).ok); if (j >= 0) switchSlot(j); } }      // the format picks a deck that is legal in it
  else if (kind === 'rand') { SETTINGS.randomDeck = !SETTINGS.randomDeck; saveSettings(); renderLobby(); onlineDeckLine(); return; }
  else if (kind === 'hints') { SETTINGS.hints = SETTINGS.hints === false; saveSettings(); }
  else if (kind === 'slot') { if (PLAY_MODE !== 'tag') { SETTINGS.randomDeck = false; saveSettings(); } if (PLAY_MODE === 'tag') tagToggle(Number(v)); else { switchSlot(Number(v)); const f = deckFmt(ACTIVE_SLOT); if (!validateDeck(PLAYER_DECK, FORMAT).ok && validateDeck(PLAYER_DECK, f).ok) setFormat(f); } renderLobby(); return; }
  else if (kind === 'speed' && SPEEDS[v]) { SETTINGS.speed = v; saveSettings(); }
  renderPlay();
}
