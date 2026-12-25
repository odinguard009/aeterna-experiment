/* ---------------------------------------------------------------------
   MUSIC AND SOUND (v0.275.0, owner 2026-12-25). The sounds come from 13vb-synth.js: a Worker computes each one once, the result is kept in this browser
   (IndexedDB aeterna-sound), so the next visit starts at once. Without a Worker there is no sound.
   Music: a lobby track; in a match the battle track, with a second layer that comes in when a side has little Life; when a Key Card enters, the music stops for a
   breath and the climax track takes over (yours: climax, the other side's: rival) until the match ends; then a win or a lose piece. Offline and online.
   Effects belong to the picture: a cue makes its sound in the moment its element appears in the overlay (CUE_SND), never when the engine is already further.
   Browsers allow sound only after the first tap or key; a hidden page is silent. Settings: music / effects on or off, two volumes, own files.
   --------------------------------------------------------------------- */
const SND_VER = 1;                                     // raise it when 13vb-synth.js changes: stored sounds of another version are thrown away
const SND_RATE = isPC() ? 32000 : 24000;              // a phone computes less
const SND_OWN = ['lobby', 'battle', 'climax'];         // the tracks a player can replace with a file (climax also stands for rival)
/** @type {any} */ const SND = { ac: null, mus: null, fx: null, buf: {}, wait: {}, q: [], busy: null, wk: null, db: undefined, cur: null, key: null, hold: 0, heart: false, last: {}, end: null, own: {}, log: null };
if (!navigator.webdriver && SETTINGS.sndV !== 1) { SETTINGS.sndV = 1; SETTINGS.music = true; SETTINGS.sound = true; saveSettings(); }      // new in v0.275.0: on for everybody once, then your choice stays
const sndVol = k => { const v = Number(SETTINGS[k]); return (v >= 0 && v <= 100 && SETTINGS[k] != null ? v : k === 'musicVol' ? 55 : 80) / 100; };
const sndOn = () => !SIM && (!!SETTINGS.music || !!SETTINGS.sound);

/* ---- storage and computing ---- */
function sndDb() {
  if (SND.db === undefined) SND.db = new Promise(res => { try { const r = indexedDB.open('aeterna-sound', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null); } catch (e) { res(null); } });
  return SND.db;
}
async function sndStore(mode, fn) { const db = await sndDb(); return new Promise(res => { if (!db) return res(null); try { const t = db.transaction('s', mode), r = fn(t.objectStore('s')); t.oncomplete = () => res(r ? r.result : true); t.onerror = t.onabort = () => res(null); } catch (e) { res(null); } }); }
function sndWorker() {
  if (SND.wk !== null) return SND.wk;
  try {
    const src = `${sndLab.toString()}\nconst lab=sndLab(${SND_RATE});onmessage=e=>{const n=e.data,b=lab.tracks.includes(n)?lab.track(n):lab.fx(n),k=b.L.length,p=new Int16Array(k*2);for(let i=0;i<k;i++){p[i]=Math.max(-1,Math.min(1,b.L[i]))*32767;p[k+i]=Math.max(-1,Math.min(1,b.R[i]))*32767;}postMessage({n,p},[p.buffer]);};`;
    const u = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); SND.wk = new Worker(u); SND.wk.onmessage = e => sndDone(e.data.n, e.data.p, true); SND.wk.onerror = () => { SND.wk = false; SND.busy = null; };
  } catch (e) { SND.wk = false; }
  return SND.wk;
}
function sndDone(n, p, fresh) {
  if (fresh) { SND.busy = null; sndStore('readwrite', s => s.put({ v: SND_VER, r: SND_RATE, p }, n)); }
  const k = p.length / 2, b = SND.ac.createBuffer(2, k, SND_RATE); for (const c of [0, 1]) { const x = b.getChannelData(c); for (let i = 0; i < k; i++) x[i] = p[c * k + i] / 32767; }
  SND.buf[n] = b; const w = SND.wait[n]; delete SND.wait[n]; if (w) w.res(b); sndNext();
}
function sndNext() { if (SND.busy || !SND.q.length || !sndWorker()) return; SND.busy = SND.q.shift(); SND.wk.postMessage(SND.busy); }
/** the buffer of a track or an effect: memory, then this browser's store, then computed (first = in front of the queue) */
function sndGet(n, first) {
  if (SND.buf[n]) return Promise.resolve(SND.buf[n]);
  if (SND.wait[n]) { if (first && SND.q.includes(n)) { SND.q.splice(SND.q.indexOf(n), 1); SND.q.unshift(n); } return SND.wait[n].p; }
  const w = SND.wait[n] = /** @type {any} */ ({}); w.p = new Promise(r => { w.res = r; });
  sndStore('readonly', s => s.get(n)).then(r => { if (r && r.v === SND_VER && r.r === SND_RATE && r.p) return sndDone(n, r.p, false); SND.q[first ? 'unshift' : 'push'](n); sndNext(); });
  return w.p;
}
/** the first tap or key: open the audio output, then fetch what will be needed */
function sndStart() {
  if (SND.ac || !sndOn()) { if (SND.ac && SND.ac.state === 'suspended' && !document.hidden) SND.ac.resume(); return !!SND.ac; }
  const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext; if (!AC || !window.Worker) return false;
  try { SND.ac = new AC(); } catch (e) { return false; }
  SND.mus = SND.ac.createGain(); SND.fx = SND.ac.createGain(); SND.mus.connect(SND.ac.destination); SND.fx.connect(SND.ac.destination); sndLevels();
  for (const n of SND_FX) if (SETTINGS.sound) sndGet(n);
  sndStore('readonly', s => s.getAllKeys()).then(k => (k || []).filter(x => /^own:/.test(x)).forEach(x => sndStore('readonly', s => s.get(x)).then(f => f && sndOwn(x.slice(4), f.blob, f.name))));
  musicTick(); return true;
}
const SND_FX = ['gate', 'coin', 'card', 'draw', 'core', 'soul', 'summon', 'attack', 'block', 'hit', 'destroy', 'turn', 'turncard', 'key', 'effect', 'magic', 'nexus', 'brave', 'burst', 'reveal', 'level', 'up', 'down', 'step', 'warn', 'heart', 'emote'];
function sndLevels() { if (!SND.ac) return; const t = SND.ac.currentTime; SND.mus.gain.setTargetAtTime(SETTINGS.music ? sndVol('musicVol') ** 1.6 * .9 : 0, t, .05); SND.fx.gain.setTargetAtTime(SETTINGS.sound ? sndVol('sfxVol') ** 1.6 : 0, t, .02); }

/* ---- effects ---- */
/** play one effect now; the same one at most every 90 ms, six shards or gems of one moment are one sound */
function snd(n, vol = 1) {
  if (SIM || !SETTINGS.sound) return; const t = performance.now(); if (t - (SND.last[n] || -999) < 90) return; SND.last[n] = t;
  if (!SND.ac || !SND.buf[n]) { if (SND.log) SND.log.push('(' + n + ')'); return; }      // the test log: in brackets = asked for, not ready
  if (SND.ac.state === 'suspended') SND.ac.resume();
  const s = SND.ac.createBufferSource(), g = SND.ac.createGain(); s.buffer = SND.buf[n]; g.gain.value = vol; s.connect(g); g.connect(SND.fx); s.start(); if (SND.log) SND.log.push(n);
  const c = SND.cur; if (c && /^(hit|destroy|burst|summon|turn)$/.test(n)) { const a = SND.ac.currentTime, p = c.g.gain; p.cancelScheduledValues(a); p.setTargetAtTime(.5, a, .02); p.setTargetAtTime(1, a + .3, .25); }      // the music steps back for a big hit
}
const SFX_OF = { card: 'draw', win: 'win', lose: 'lose' };
function sfx(kind) { snd(SFX_OF[kind] || kind); }      // log lines and warnings (13e-host.js, 14f-timer.js, 14k-comfort.js)
/* class of the element a cue shows -> its sound */
const CUE_SND = [['ae-a-keycut', 'key'], ['snd-nexus', 'nexus'], ['snd-brave', 'brave'], ['ae-a-sum', 'summon'], ['snd-block', 'block'], ['ae-a-beam', 'attack'], ['ae-a-die', 'destroy'], ['ae-a-shard', 'hit'], ['ae-a-hit', 'hit'], ['ae-a-flip', 'burst'], ['ae-a-lv', 'level'],
  ['ae-a-bp', 'up'], ['ae-a-flyc', 'draw'], ['ae-a-fly', 'core'], ['ae-magic', 'magic'], ['ae-eff', 'effect'], ['ae-reveal', 'reveal'], ['ae-rib', 'step'], ['ae-emote', 'emote']];
function cueSnd(e) {
  const c = e.classList; if (!c) return; const m = CUE_SND.find(x => c.contains(x[0])); if (!m) return; let n = m[1];
  if (n === 'up' && c.contains('down')) n = 'down'; else if (n === 'core' && c.contains('soul')) n = 'soul'; else if (n === 'step' && c.contains('banner')) n = 'turn'; else if (n === 'magic' && e.dataset.kind !== 'MAGIC') n = 'card';
  snd(n); if (n === 'key') musicKey(c.contains('cpu') ? 'opponent' : 'player');
}
new MutationObserver(L => { for (const r of L) for (const e of r.addedNodes) cueSnd(/** @type {HTMLElement} */ (e)); }).observe($('ae-fx'), { childList: true, subtree: true });

/* ---- music ---- */
const sndTracks = { battle: ['battle', 'drive'] };
function musicStop(sec) { const c = SND.cur; SND.cur = null; if (!c) return; const t = SND.ac.currentTime; c.g.gain.cancelScheduledValues(t); c.g.gain.setTargetAtTime(0, t, sec / 3); setTimeout(() => { c.src.forEach(s => { try { s.stop(); } catch (e) { /* not started */ } }); c.g.disconnect(); }, sec * 1000 + 250); }
/** play a track in a loop (once: a piece for the end of a match); the layers of one track start on the same sample */
function musicPlay(n, once) {
  if (SND.cur && SND.cur.n === n) return; musicStop(once ? .25 : .7);
  for (const k of n === 'lobby' ? ['climax', 'rival', 'win', 'lose'] : n === 'battle' ? ['lobby'] : []) delete SND.buf[k];      // memory: a track not needed now is read again from the store
  const own = SND.own[n === 'rival' ? 'climax' : n], ac = SND.ac, c = SND.cur = { n, g: ac.createGain(), src: [], lay: {}, t: 0, once }; c.g.connect(SND.mus); if (SND.log) SND.log.push('music ' + n);
  const add = (b, k) => { if (SND.cur !== c) return; const s = ac.createBufferSource(), g = ac.createGain(), now = ac.currentTime + .03; s.buffer = b; s.loop = !once; g.gain.value = k ? 0 : 1; s.connect(g); g.connect(c.g); if (!c.t) c.t = now; s.start(now, k ? (now - c.t) % b.duration : 0); c.src.push(s); c.lay[k] = g; if (k) musicLayer(); };
  if (own) return add(own.b, 0);
  const L = sndTracks[n] || [n]; sndGet(L[0], n !== 'lobby').then(b => { add(b, 0); if (L[1]) sndGet(L[1], true).then(d => add(d, 1)); });
}
const sndBoard = () => { const b = $('view-playmat'); if (!b || !b.classList.contains('active')) return null; const f = typeof ON !== 'undefined' && ON.frame && (ON.sock || ON.over) ? ON.frame : null; return f ? { p: f.p, over: ON.over, id: ON, you: ON.look ? null : ON.won } : G ? { p: G.p, over: G.over, id: G, you: G.watch || !G.winner ? null : G.winner === 'player' } : null; };
/** the second layer of the battle track: silent with 4 or more Life on both sides, full with 1 */
function musicLayer() { const c = SND.cur, b = sndBoard(); if (!c || !c.lay[1] || !b) return; const l = Math.min(b.p.player.life, b.p.opponent.life); c.lay[1].gain.setTargetAtTime(l >= 4 ? 0 : l === 3 ? .3 : l === 2 ? .5 : .7, SND.ac.currentTime, .8); }
/** a Key Card has entered: silence, its own effect, then the climax track */
function musicKey(side) { if (!SND.ac) return; const b = sndBoard(); SND.key = { id: b && b.id, side }; if (SETTINGS.music) { musicStop(.12); SND.hold = performance.now() + (SETTINGS.sound ? 2600 : 300); setTimeout(musicTick, SETTINGS.sound ? 2620 : 320); } sndGet(side === 'player' ? 'climax' : 'rival', true); }
/** a deck without a marked Key Card still has its climax: its most expensive Spirit or Ultimate of cost 6 or more (music only, no banner and no rule) */
function musicKeyOf(k) {
  const r = G.rec, d = r && (k === 'player' ? r.deckA : r.deckB), m = SND.keys && SND.keys.g === G ? SND.keys : (SND.keys = { g: G }); if (!d) return null;
  if (m[k] === undefined) m[k] = Object.keys(d).filter(i => CARDS[i] && isSpiritForm(CARDS[i]) && CARDS[i].cost >= 6).sort((a, b) => CARDS[b].cost - CARDS[a].cost || d[a] - d[b] || (a < b ? -1 : 1))[0] || null;
  return m[k];
}
/** a Key Card on the Field without its banner (Animations Reduced or Off; a match that goes on after a reload) */
function musicKeySeen(b) { const full = animMode() === 'full'; if (SND.key || (full && AE_END > performance.now() - 1500)) return; for (const k of ['player', 'opponent']) { const p = b.p[k], id = b.id === G && (p.keySpirit || musicKeyOf(k)); if (p.ks || (id && fieldList(p).some(f => f.id === id))) { snd('key'); return musicKey(k); } } }
function musicTick() {
  if (!SND.ac || document.hidden) return; const b = sndBoard();
  if (!b || (SND.key && SND.key.id !== b.id)) SND.key = null;
  if (b && !b.over) { SND.end = null; musicKeySeen(b); if (b.p.player.life === 1 && !SND.heart) { SND.heart = true; snd('heart'); } if (b.p.player.life !== 1) SND.heart = false; }
  if (!SETTINGS.music) { musicStop(.3); return; }
  if (performance.now() < SND.hold) return;
  if (b && b.over) { SND.key = null; if (SND.end !== b.id && AE_END < performance.now() + 60) { SND.end = b.id; if (b.you == null) musicStop(1.5); else musicPlay(b.you ? 'win' : 'lose', true); } return; }
  if (!b) { musicPlay('lobby'); if (SND.buf.lobby) { sndGet('battle'); sndGet('drive'); } return; }
  musicPlay(SND.key ? (SND.key.side === 'player' ? 'climax' : 'rival') : 'battle'); musicLayer();
  for (const n of ['climax', 'rival', 'win', 'lose']) if (!SND.own.climax || n === 'win' || n === 'lose') sndGet(n);      // ready before they are needed
}
setInterval(() => { try { musicTick(); } catch (e) { /* sound never stops the game */ } }, 400);
['pointerup', 'keydown', 'touchend'].forEach(k => addEventListener(k, sndStart, { passive: true, capture: true }));
document.addEventListener('visibilitychange', () => { if (!SND.ac) return; if (document.hidden) SND.ac.suspend(); else if (sndOn()) SND.ac.resume(); });

/* ---- settings ---- */
function sndSettings() {
  const v = (id, x) => { const e = /** @type {HTMLInputElement} */ ($(id)); if (e) e.value = String(x); }; if (!$('set-music')) return;
  v('set-music', SETTINGS.music ? 'on' : 'off'); v('set-sound', SETTINGS.sound ? 'on' : 'off'); v('set-musicvol', Math.round(sndVol('musicVol') * 100)); v('set-sfxvol', Math.round(sndVol('sfxVol') * 100));
  $('set-own').innerHTML = SND_OWN.map(n => `<div class="own-r"><span><b>${cap(n)}</b> <small>${SND.own[n] ? esc(SND.own[n].name) : 'Aeterna track'}</small></span>${SND.own[n] ? `<button class="btn sm" data-a="own-del" data-v="${n}">Remove</button>` : `<label class="btn sm">Choose File<input type="file" class="own-in" data-v="${n}" accept="audio/*" hidden></label>`}</div>`).join('');
}
async function sndOwn(n, blob, name) { try { SND.own[n] = { b: await SND.ac.decodeAudioData(await blob.arrayBuffer()), name: String(name || 'Your file').slice(0, 60) }; } catch (e) { return false; } if (SND.cur && (SND.cur.n === n || (n === 'climax' && SND.cur.n === 'rival'))) { musicStop(.4); musicTick(); } sndSettings(); return true; }
function sndOwnDel(n) { delete SND.own[n]; sndStore('readwrite', s => s.delete('own:' + n)); if (SND.cur && (SND.cur.n === n || (n === 'climax' && SND.cur.n === 'rival'))) { musicStop(.4); musicTick(); } sndSettings(); }
function sndSet(k, v) { SETTINGS[k] = v; saveSettings(); sndStart(); sndLevels(); if (SETTINGS.sound && SND.ac) SND_FX.forEach(n => sndGet(n)); musicTick(); navTools(); sndSettings(); }
document.addEventListener('input', e => { const t = /** @type {HTMLInputElement} */ (e.target), k = { 'set-musicvol': 'musicVol', 'set-sfxvol': 'sfxVol' }[t.id]; if (!k) return; SETTINGS[k] = Number(t.value); saveSettings(); sndStart(); sndLevels(); if (k === 'sfxVol') snd('core'); });
document.addEventListener('change', async e => {
  const t = /** @type {HTMLInputElement} */ (e.target); if (t.id === 'set-music') return sndSet('music', t.value === 'on');
  if (!t.classList.contains('own-in') || !t.files[0]) return; const f = t.files[0], n = t.dataset.v; sndStart();
  if (!SND.ac || !(await sndOwn(n, f, f.name))) return info('Music file', 'This file could not be played. Try an MP3, OGG or WAV file.');
  sndStore('readwrite', s => s.put({ blob: f, name: f.name }, 'own:' + n));
});
