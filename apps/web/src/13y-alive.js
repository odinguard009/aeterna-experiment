/* ---------------------------------------------------------------------
   LIVELIER BATTLE (owner review 2026-11-08 (b), item 12; mood reference: Battle Spirits CrossOver gameplay footage)
   Added on top of the U5b cues (13g-anim.js), Animations "Full" only, transforms and opacity only, every cue under ~700 ms:
   - summon: the card drops in with a burst of light in its colour; level-up: the card pulses
   - Life hit: the Life box shakes (the dash of an attacking card was taken out, owner 2026-12-27: a card keeps its place)
   - Burst: a burst of light where it flips; turn / step ribbons get a light sweep (CSS)
   - idle: a few slow particles in the side colour drift over the board while a match runs
   A tap anywhere finishes the running cues at once (they never block input; the engine never waits for them).
   --------------------------------------------------------------------- */
const ALIVE_ANIMS = new Set();
function aliveRun(el, frames, opt) {
  if (!el || !el.animate) return null;
  const dur = ((opt && opt.duration) || 420) * spdF();
  const a = el.animate(frames, Object.assign({ duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }, opt, { duration: dur, delay: aeSlot(dur), fill: 'backwards' }));
  a.id = 'fx'; ALIVE_ANIMS.add(a); a.onfinish = a.oncancel = () => ALIVE_ANIMS.delete(a); return a;
}
const fieldEl = uid => document.querySelector(`[data-a$="field"][data-v$=":${uid}"]`);
function aliveBurst(r, color, big, ms) {
  const d = aeFx('ae-a-burst' + (big ? ' big' : ''), r, '', ms || 650); if (d && color) d.style.setProperty('--c', color);
}
function animAlive(prev, now) {
  if (SIM || animMode() !== 'full') return;
  for (const [uid, c] of now.cards) {
    const o = prev.cards.get(uid), el = fieldEl(uid); aeGroup('c' + uid);
    if (!o) {                                            // summon / deploy: drop in + light in the card's colour
      enterShow(uid, c, c.how, c.by, now.net ? !!now.key && now.key[c.k] === c.id : !!G && G.p[c.k].keySpirit === c.id);      // 13gd-enter.js
      const k = CARDS[c.id], col = k ? `var(--color-${(k.colors || [k.symbol])[0]})` : '';
      aliveBurst(anc(uid, c.r), col, false, 500); continue;   // PF9 item 1: as long as the summon cue of its group, so the next group never starts under it (was 650). Revert: drop the 500
    }
    if (c.lv != null && o.lv != null && c.lv > o.lv) aliveRun(el && bodyOf(el), [{ scale: '1' }, { scale: '1.09', offset: .4 }, { scale: '1' }], { duration: 520 });
  }
  for (const k of ['player', 'opponent']) {              // Life hit: the Life box shakes
    if (!(now.life[k] < prev.life[k]) || FIGHT.shown === k) continue;
    aeGroup('l' + k); aliveRun(visEl(`[data-a$="zone"][data-v="${k}:life"]`), [{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 380, easing: 'linear' });
  }
}
/* idle particles: one quiet layer per match on the battle screen (Full only); removed when the setting or the screen changes */
/** v0.285.1 weather (Settings, off by default): a few faint particles in the colour of the Nexus that is active, the turn player's newest one first */
function weather(on) {
  const old = $('ae-wx'), P = on && SETTINGS.weather === 'on' ? [G.p[G.active], G.p[G.active === 'player' ? 'opponent' : 'player']].map(p => p.nexus[p.nexus.length - 1]).find(Boolean) : null, c = P && CARDS[P.id], col = c ? (c.colors || [c.symbol])[0] : '';
  if (old && c && old.dataset.c === col) return; if (old) old.remove(); if (!c) return;
  const d = document.createElement('div'); d.id = 'ae-wx'; d.dataset.c = col; d.setAttribute('aria-hidden', 'true'); d.style.setProperty('--c', fxCol(c)[0]);
  d.innerHTML = Array.from({ length: 14 }, (_, i) => `<i style="--x:${(i * 61 + 7) % 100}%;--d:${11 + (i * 5) % 9}s;--w:-${(i * 3) % 17}s;--z:${3 + i % 4}px;--k:${(i * 29) % 90 - 45}px"></i>`).join(''); $('view-playmat').appendChild(d);
}
function aliveIdle() {
  document.documentElement.classList.toggle('anim-off', !SIM && animMode() === 'off');      // Off: the looping glows stand still too
  const host = $('view-playmat'), old = $('ae-idle');
  const on = !SIM && !!G && !G.over && animMode() === 'full' && host && host.classList.contains('active');
  $('ae-fx').classList.toggle('fx-cv', animMode() === 'full'); if (on) fxLoad(); weather(on); if (!on) { if (old) old.remove(); return; }
  if (old) return;
  const d = document.createElement('div'); d.id = 'ae-idle'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = Array.from({ length: 12 }, (_, i) => `<i style="--x:${(i * 83) % 100}%;--d:${9 + (i * 7) % 8}s;--w:${(i * 37) % 7 - 3}s;--s:${i % 2 ? 'var(--you)' : 'var(--cpu)'};--y:${i % 2 ? 1 : -1}"></i>`).join('');
  host.appendChild(d);
}
/* a tap finishes the running cues (they are decoration only) */
document.addEventListener('pointerdown', () => {
  for (const a of [...ALIVE_ANIMS]) { try { a.finish(); } catch (e) { /* already gone */ } }
  ALIVE_ANIMS.clear();
  const L = $('ae-fx'); if (L) L.querySelectorAll('.ae-a-burst,.ae-a-sum,.ae-a-lv,.ae-a-bp,.ae-a-flash,.ae-a-card-shard,.ae-a-shard').forEach(x => x.remove());
}, true);
