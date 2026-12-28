/* ---------------------------------------------------------------------
   MUSIC AND SOUND (v0.277.0, owner 2026-12-25). Recorded music and effects from apps/web/audio (list and makers: CREDITS.md there). A file is fetched when it is
   first needed and kept in this browser (IndexedDB aeterna-sound), so the next visit starts at once, also offline. No file = silence, never an error.
   Music: a lobby track; the other tracks are empty for now (SND_EMPTY) and play only from a player's own file, by these rules: the battle track from the loading page (Gate Open) on; when a Key Card enters while the other side has KEY_LIFE Life or less, the music stops
   for a breath and the climax track takes over (yours: climax, the other side's: rival) until that card leaves the Field, then the battle track again; at the end a win or a lose piece. Offline and online.
   Effects belong to the picture: a cue makes its sound in the moment its element appears in the overlay (CUE_SND), never when the engine is already further.
   Browsers allow sound only after the first tap or key; a hidden page is silent. Settings: music / effects on or off, two volumes, own files.
   --------------------------------------------------------------------- */
const SND_VER = 5;                                     // raise it when a file in apps/web/audio changes: stored sounds of another version are thrown away
const SND_BASES = (/^https?:/.test(location.protocol) ? ['audio/'] : []).concat('https://raw.githubusercontent.com/odinguard009/aeterna-experiment/main/apps/web/audio/');      // the site's own copy, else the repo (the downloaded game file)
const SND_EMPTY = ['battle', 'climax', 'rival'];        // owner 2026-12-25: no built-in track for these; the timing rules stay and a player's own file plays. To fill one: put NAME.mp3 into apps/web/audio, take it off this list, raise SND_VER
const SND_OWN = ['lobby', 'battle', 'climax'];         // the tracks a player can replace with a file (climax also stands for rival)
const SND_GAIN = { lobby: .6 }, SND_LOOP = { lobby: [.012, 88.975] };      // one loudness for all; the loop without the silence an MP3 adds at its ends (seconds)
/** @type {any} */ const SND = { ac: null, mus: null, fx: null, buf: {}, wait: {}, miss: {}, db: undefined, cur: null, key: null, hold: 0, heart: false, last: {}, end: null, own: {}, log: null };
if (!navigator.webdriver && SETTINGS.sndV !== 1) { SETTINGS.sndV = 1; SETTINGS.music = true; SETTINGS.sound = true; saveSettings(); }      // new in v0.275.0: on for everybody once, then your choice stays
const sndVol = k => { const v = Number(SETTINGS[k]); return (v >= 0 && v <= 100 && SETTINGS[k] != null ? v : k === 'musicVol' ? 55 : 80) / 100; };
const sndOn = () => !SIM && (!!SETTINGS.music || !!SETTINGS.sound);

/* ---- storage and computing ---- */
function sndDb() {
  if (SND.db === undefined) SND.db = new Promise(res => { try { const r = indexedDB.open('aeterna-sound', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null); } catch (e) { res(null); } });
  return SND.db;
}
async function sndStore(mode, fn) { const db = await sndDb(); return new Promise(res => { if (!db) return res(null); try { const t = db.transaction('s', mode), r = fn(t.objectStore('s')); t.oncomplete = () => res(r ? r.result : true); t.onerror = t.onabort = () => res(null); } catch (e) { res(null); } }); }
async function sndFetch(n) { if (navigator.webdriver && !SND.net) return null; /* automated tests stay off the network; the sound test sets SND.net */ for (const b of SND_BASES) { try { const r = await fetch(b + n + '.mp3'); if (r.ok && /audio|octet/.test(r.headers.get('content-type') || '')) return await r.arrayBuffer(); } catch (e) { /* offline or not there: the next place */ } } return null; }
/** the buffer of a track or an effect: memory, then this browser's store, then the network; null when it cannot be had now (asked again the next time) */
function sndGet(n) {
  if (SND_EMPTY.includes(n)) return Promise.resolve(null);
  if (SND.buf[n]) return Promise.resolve(SND.buf[n]);
  if (performance.now() < (SND.miss[n] || 0)) return Promise.resolve(null);      // not there a moment ago: once a minute is enough
  return SND.wait[n] || (SND.wait[n] = (async () => {
    const old = await sndStore('readonly', s => s.get(n)); let d = old && old.v === SND_VER ? old.d : null;
    if (!d && (d = await sndFetch(n))) sndStore('readwrite', s => s.put({ v: SND_VER, d }, n));
    try { SND.buf[n] = d ? await (SND.ac || new OfflineAudioContext(2, 1, 44100)).decodeAudioData(d.slice(0)) : null; } catch (e) { SND.buf[n] = null; }
    if (!SND.buf[n]) SND.miss[n] = performance.now() + 60000; delete SND.wait[n]; return SND.buf[n];
  })());
}
/** at the start of the page, behind the loading screen: the lobby track first and alone, so it is ready when the lobby opens (it used to be fetched after the first tap, behind 27 effects) */
async function sndBoot() { if (!sndOn() || SIM) return; try { if (SETTINGS.music) await sndGet('lobby'); if (SETTINGS.sound) await sndGet('tap'); } catch (e) { /* no sound: the page goes on */ } sndStart(); await new Promise(r => setTimeout(r, 60)); }
/** the music waits for a touch (the rule of the browser for a page without one) */
const sndLocked = () => !!SETTINGS.music && !!SND.ac && !!SND.buf.lobby && SND.ac.state !== 'running' && !document.hidden;
/** the first tap or key: open the audio output, then fetch what will be needed */
function sndStart() {
  if (SND.ac || !sndOn()) { if (SND.ac && SND.ac.state === 'suspended' && !document.hidden) SND.ac.resume(); return !!SND.ac; }
  const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext; if (!AC) return false;
  try { SND.ac = new AC(); } catch (e) { return false; }
  SND.mus = SND.ac.createGain(); SND.fx = SND.ac.createGain(); SND.mus.connect(SND.ac.destination); const lim = SND.ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 14; lim.attack.value = .003; lim.release.value = .18; SND.fx.connect(lim); lim.connect(SND.ac.destination); sndLevels();      // several effects at one moment never overload the speaker
  for (const n of SND_FX) if (SETTINGS.sound) sndGet(n);
  sndStore('readonly', s => s.getAllKeys()).then(k => (k || []).filter(x => /^own:/.test(x)).forEach(x => sndStore('readonly', s => s.get(x)).then(f => f && sndOwn(x.slice(4), f.blob, f.name))));
  musicTick(); return true;
}
const SND_FX = ['tap', 'gate', 'coin', 'card', 'draw', 'core', 'soul', 'summon', 'attack', 'block', 'hit', 'destroy', 'turn', 'turncard', 'key', 'effect', 'magic', 'nexus', 'brave', 'burst', 'reveal', 'level', 'up', 'down', 'step', 'warn', 'heart', 'emote'].concat(      // v0.285.0: go-/hit- the attack styles (13gb-styles.js), tier/in- how a card enters, magic- by colour, out- how it leaves (13gc-strike.js, 13gd-enter.js)
  'shield-red shield-purple shield-green shield-white shield-yellow shield-blue shield-none page pageback open close go-fire go-slash go-claw go-kick go-ice go-bolt go-wind go-wave go-rock go-curse go-venom go-holy go-star go-beam go-bloom go-swarm go-arcane go-song go-ninja go-toy go-plain hit-burning hit-metal hit-stone hit-glass hit-electric hit-water hit-magic hit-body hit-shield hit-guard hit-break tier1 tier2 tier3 tier4 tier5 tier6 in-advent in-contractAdvent in-manifest in-rebirth in-burst in-highSpeed in-accel in-mirage in-trash in-deck in-soulState in-evolution in-removed in-free in-change in-apart in-ultimate magic-red magic-purple magic-green magic-white magic-yellow magic-blue out-depleted out-trash out-hand out-deck out-removed out-soulState lock drop'.split(' '));
function sndLevels() { if (!SND.ac) return; const t = SND.ac.currentTime; SND.mus.gain.setTargetAtTime(SETTINGS.music ? sndVol('musicVol') ** 1.6 * .9 : 0, t, .05); SND.fx.gain.setTargetAtTime(SETTINGS.sound ? sndVol('sfxVol') ** 1.6 : 0, t, .02); }

/* ---- effects ---- */
const SND_OFTEN = ['core', 'turncard', 'card', 'draw', 'step', 'soul'];      // owner 2026-12-28: the sounds of every moved card and core stay in the background, a row of them fades
const SND_UP = { 'go-star': 2, 'in-accel': 2 };      // measured 2026-12-28: 8 to 12 dB below the other sounds of their family
/** play one effect now; the same one at most every 90 ms, six shards or gems of one moment are one sound */
function snd(n, vol = 1) {
  if (SIM || !SETTINGS.sound) return; const t = performance.now(), gap = t - (SND.last[n] || -9999), often = SND_OFTEN.includes(n); if (gap < (often ? 150 : 90)) return; SND.last[n] = t; if (often && gap < 700) vol *= .6;
  if (!SND.ac || !SND.buf[n]) { if (SND.log) SND.log.push('(' + n + ')'); return; }      // the test log: in brackets = asked for, not ready
  if (SND.ac.state === 'suspended') SND.ac.resume();
  const s = SND.ac.createBufferSource(), g = SND.ac.createGain(); s.buffer = SND.buf[n]; g.gain.value = vol * (SND_UP[n] || 1); if (!/^(tap|win|lose|gate|key|turn|heart)$/.test(n)) s.playbackRate.value = .97 + (SND.ac.currentTime * 7.3 % 1) * .06;      /* never twice exactly the same */ s.connect(g); g.connect(SND.fx); s.start(); if (SND.log) SND.log.push(n);
  const c = SND.cur; if (c && /^(hit.*|destroy|burst|summon|turn|tier[56])$/.test(n)) { const a = SND.ac.currentTime, p = c.g.gain; p.cancelScheduledValues(a); p.setTargetAtTime((c.vol || 1) / 2, a, .02); p.setTargetAtTime(c.vol || 1, a + .3, .25); }      // the music steps back for a big hit
}
const SFX_OF = { card: 'draw', win: 'win', lose: 'lose' };
function sfx(kind) { snd(SFX_OF[kind] || kind); }      // log lines and warnings (13e-host.js, 14f-timer.js, 14k-comfort.js)
/* class of the element a cue shows -> its sound */
const CUE_SND = [['ae-a-keycut', 'key'], ['snd-nexus', 'nexus'], ['snd-brave', 'brave'], ['ae-a-sum', 'summon'], ['snd-block', 'block'], ['ae-a-beam', 'attack'], ['ae-a-die', 'destroy'], ['ae-a-shard', 'hit'], ['ae-a-hit', 'hit'], ['ae-a-flip', 'burst'], ['ae-a-lv', 'level'],
  ['ae-a-bp', 'up'], ['ae-a-flyc', 'draw'], ['ae-a-fly', 'core'], ['ae-magic', 'magic'], ['ae-eff', 'effect'], ['ae-reveal', 'reveal'], ['ae-rib', 'step'], ['ae-emote', 'emote']];
function cueSnd(e) {
  const c = e.classList; if (!c) return; const m = CUE_SND.find(x => c.contains(x[0])); if (!m) return; let n = m[1];
  if (n === 'up' && c.contains('down')) n = 'down'; else if (n === 'core' && c.contains('soul')) n = 'soul'; else if (n === 'step' && c.contains('banner')) n = 'turn'; else if (n === 'magic' && e.dataset.kind !== 'MAGIC') n = 'card';
  if (n === 'summon' && SND.buf.tier1 && animMode() === 'full' && !fxShort()) return;      // the entrance plays the sound of its tier
  if (n === 'magic' && SND.buf['magic-' + e.dataset.col]) n = 'magic-' + e.dataset.col;
  snd(n); if (n === 'key') musicKey(c.contains('cpu') ? 'opponent' : 'player');
}
new MutationObserver(L => { for (const r of L) for (const e of r.addedNodes) cueSnd(/** @type {HTMLElement} */ (e)); }).observe($('ae-fx'), { childList: true, subtree: true });

/* owner 2026-12-26: every press answers with a small click, on every page; a press on something that is not a control is softer. A real press only (not a click made by the script),
   and not where the finger only scrolls. In the capture phase: a handler that stops the event does not silence it. */
const PRESSABLE = 'button,a,label,select,input,textarea,summary,[data-a],[data-nav],[role="button"],[tabindex]';
document.addEventListener('click', e => { if (e.isTrusted && !(e.detail === 0 && e.target instanceof HTMLInputElement)) snd('tap', e.target instanceof Element && e.target.closest(PRESSABLE) ? 1 : .35); }, true);      // the second click a label gives its input counts once

/* ---- music ---- */
function musicStop(sec) { const c = SND.cur; SND.cur = null; if (!c) return; const t = SND.ac.currentTime; c.g.gain.cancelScheduledValues(t); c.g.gain.setTargetAtTime(0, t, sec / 3); setTimeout(() => { c.src.forEach(s => { try { s.stop(); } catch (e) { /* not started */ } }); c.g.disconnect(); }, sec * 1000 + 250); }
/** play a track in a loop (once: a piece for the end of a match);  */
function musicPlay(n, once) {
  if (SND.cur && SND.cur.n === n) return; musicStop(once ? .25 : .7);
  for (const k of n === 'lobby' ? ['climax', 'rival', 'win', 'lose'] : n === 'battle' && (SND.own.battle || !SND_EMPTY.includes('battle')) ? ['lobby'] : []) delete SND.buf[k];      // memory: a track not needed now is read again from the store
  const own = SND.own[n === 'rival' ? 'climax' : n], ac = SND.ac, c = SND.cur = { n, g: ac.createGain(), src: [], vol: 1, once }; c.g.connect(SND.mus); if (SND.log) SND.log.push('music ' + n);
  const add = b => { if (!b) { if (SND.cur === c && !SND_EMPTY.includes(n)) SND.cur = null; return; } if (SND.cur !== c) return; const s = ac.createBufferSource(); s.buffer = b; s.loop = !once; if (!own && SND_LOOP[n]) [s.loopStart, s.loopEnd] = SND_LOOP[n]; c.vol = c.g.gain.value = own ? 1 : SND_GAIN[n] || 1; s.connect(c.g); s.start(); c.src.push(s); };
  if (own) add(own.b); else sndGet(n).then(add);
}
const sndBoard = () => { const b = $('view-playmat'); if (!b || !b.classList.contains('active')) return null; const f = typeof ON !== 'undefined' && ON.frame && (ON.sock || ON.over) ? ON.frame : null; return f ? { p: f.p, over: ON.over, id: ON, you: ON.look ? null : ON.won } : G ? { p: G.p, over: G.over, id: G, you: G.watch || !G.winner ? null : G.winner === 'player' } : null; };
const KEY_LIFE = 2, keyTime = (b, side) => b.p[side === 'player' ? 'opponent' : 'player'].life <= KEY_LIFE;      // owner 2026-12-25: the climax belongs to the end of a match
/** a Key Card has entered: silence, its own effect, then the climax track */
function musicKey(side) { if (!SND.ac) return; const b = sndBoard(); if (b && !keyTime(b, side)) return; SND.key = { id: b && b.id, side }; if (SETTINGS.music) { musicStop(.12); SND.hold = performance.now() + (SETTINGS.sound ? 2600 : 300); setTimeout(musicTick, SETTINGS.sound ? 2620 : 320); } sndGet(side === 'player' ? 'climax' : 'rival'); }
/** a deck without a marked Key Card still has its climax: its most expensive Spirit or Ultimate of cost 6 or more (music only, no banner and no rule) */
function musicKeyOf(k) {
  const r = G.rec, d = r && (k === 'player' ? r.deckA : r.deckB), m = SND.keys && SND.keys.g === G ? SND.keys : (SND.keys = { g: G }); if (!d) return null;
  if (m[k] === undefined) m[k] = Object.keys(d).filter(i => CARDS[i] && isSpiritForm(CARDS[i]) && CARDS[i].cost >= 6).sort((a, b) => CARDS[b].cost - CARDS[a].cost || d[a] - d[b] || (a < b ? -1 : 1))[0] || null;
  return m[k];
}
/** the Key Card of this side is on the Field (also under the Spirit that advented onto it) */
const keyOnField = (b, k) => { const p = b.p[k], id = b.id === G && (p.keySpirit || musicKeyOf(k)); return !!p.ks || !!(id && fieldList(p).some(f => f.id === id || (f.under || []).some(u => u.id === id))); };
/** a Key Card on the Field without its banner (Animations Reduced or Off; a match that goes on after a reload) */
function musicKeySeen(b) { const full = animMode() === 'full'; if (SND.key || (full && AE_END > performance.now() - 1500)) return; if (!SND.seen || SND.seen.id !== b.id) SND.seen = { id: b.id }; for (const k of ['player', 'opponent']) { const on = keyOnField(b, k), was = SND.seen[k]; SND.seen[k] = on; if (on && !was && keyTime(b, k)) { snd('key'); return musicKey(k); } } }      // seen: only the entry counts, not a Key Card that was there before the Life fell
function musicTick() {
  if (!SND.ac || document.hidden) return; const ld = $('loader'); if (ld && !SND.cur && !ld.classList.contains('done')) return;      // the opening: the music begins with the lobby
  const b = sndBoard();
  if (!b || (SND.key && SND.key.id !== b.id)) SND.key = null;
  if (SND.key && !b.over && performance.now() >= SND.hold && AE_END < performance.now() + 60 && !keyOnField(b, SND.key.side)) { SND.key = null; SND.seen = { id: b.id, player: keyOnField(b, 'player'), opponent: keyOnField(b, 'opponent') }; }      // destroyed or gone, and its picture is over: the battle track again
  if (b && !b.over) { SND.end = null; musicKeySeen(b); if (b.p.player.life === 1 && !SND.heart) { SND.heart = true; snd('heart'); } if (b.p.player.life !== 1) SND.heart = false; }
  if (!SETTINGS.music) { musicStop(.3); return; }
  if ($('gate') && !$('gate').classList.contains('done')) { SND.key = null; musicPlay('battle'); return; }      // the loading page before a match
  if (performance.now() < SND.hold) return;
  if (b && b.over) { SND.key = null; if (SND.end !== b.id && AE_END < performance.now() + 60) { SND.end = b.id; if (b.you == null) musicStop(1.5); else musicPlay(b.you ? 'win' : 'lose', true); } return; }
  if (!b) { musicPlay('lobby'); if (SND.buf.lobby) sndGet('battle'); return; }
  musicPlay(SND.key ? (SND.key.side === 'player' ? 'climax' : 'rival') : 'battle');
  for (const n of ['climax', 'rival', 'win', 'lose']) if (!SND.own.climax || n === 'win' || n === 'lose') sndGet(n);      // ready before they are needed
}
setInterval(() => { try { musicTick(); } catch (e) { /* sound never stops the game */ } }, 400);
['pointerup', 'keydown', 'touchend'].forEach(k => addEventListener(k, sndStart, { passive: true, capture: true }));
document.addEventListener('visibilitychange', () => { if (!SND.ac) return; if (document.hidden) SND.ac.suspend(); else if (sndOn()) SND.ac.resume(); });

/* ---- settings ---- */
function sndSettings() {
  const v = (id, x) => { const e = /** @type {HTMLInputElement} */ ($(id)); if (e) e.value = String(x); }; if (!$('set-music')) return;
  v('set-music', SETTINGS.music ? 'on' : 'off'); v('set-sound', SETTINGS.sound ? 'on' : 'off'); v('set-pagesnd', SETTINGS.pageSound === false ? 'off' : 'on'); v('set-musicvol', Math.round(sndVol('musicVol') * 100)); v('set-sfxvol', Math.round(sndVol('sfxVol') * 100));
  $('set-own').innerHTML = SND_OWN.map(n => `<div class="own-r"><span><b>${cap(n)}</b> <small>${SND.own[n] ? esc(SND.own[n].name) : SND_EMPTY.includes(n) ? 'No track yet' : 'Built-in track'}</small></span>${SND.own[n] ? `<button class="btn sm" data-a="own-del" data-v="${n}">Remove</button>` : `<label class="btn sm">Choose File<input type="file" class="own-in" data-v="${n}" accept="audio/*" hidden></label>`}</div>`).join('');
}
async function sndOwn(n, blob, name) { try { SND.own[n] = { b: await SND.ac.decodeAudioData(await blob.arrayBuffer()), name: String(name || 'Your file').slice(0, 60) }; } catch (e) { return false; } if (SND.cur && (SND.cur.n === n || (n === 'climax' && SND.cur.n === 'rival'))) { musicStop(.4); musicTick(); } sndSettings(); return true; }
function sndOwnDel(n) { delete SND.own[n]; sndStore('readwrite', s => s.delete('own:' + n)); if (SND.cur && (SND.cur.n === n || (n === 'climax' && SND.cur.n === 'rival'))) { musicStop(.4); musicTick(); } sndSettings(); }
function sndSet(k, v) { SETTINGS[k] = v; saveSettings(); sndStart(); sndLevels(); if (SETTINGS.sound && SND.ac) SND_FX.forEach(n => sndGet(n)); musicTick(); navTools(); sndSettings(); }
document.addEventListener('input', e => { const t = /** @type {HTMLInputElement} */ (e.target), k = { 'set-musicvol': 'musicVol', 'set-sfxvol': 'sfxVol' }[t.id]; if (!k) return; SETTINGS[k] = Number(t.value); saveSettings(); sndStart(); sndLevels(); if (k === 'sfxVol') snd('core'); });
document.addEventListener('change', async e => {
  const t = /** @type {HTMLInputElement} */ (e.target); if (t.id === 'set-music') return sndSet('music', t.value === 'on');
  if (t.id === 'set-pagesnd') { SETTINGS.pageSound = t.value === 'on'; saveSettings(); return; }
  if (!t.classList.contains('own-in') || !t.files[0]) return; const f = t.files[0], n = t.dataset.v; sndStart();
  if (!SND.ac || !(await sndOwn(n, f, f.name))) return info('Music file', 'This file could not be played. Try an MP3, OGG or WAV file.');
  sndStore('readwrite', s => s.put({ blob: f, name: f.name }, 'own:' + n));
});
