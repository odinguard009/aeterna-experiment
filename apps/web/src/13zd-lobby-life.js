/* ---------------------------------------------------------------------
   MORE LIFE, LOBBY AND CARDS (v0.289.0, docs/ai/battle-fx-plan.md section 12, 1 / 2 / 5 / 9): the picture of the card page turns to the pointer or the tilt of the
   phone; a light runs over the rare cards of the Library and the card page (stronger by rarity tier, tierOf in 13gd-enter.js); the light of the lobby follows the time
   of day; built-in playmats. Display only.
   --------------------------------------------------------------------- */
const LIGHT = { raf: 0, x: 0, y: 0, tilt: false };
/** the light on a rare card; '' for a common or uncommon one */
const foilHTML = c => { const t = tierOf(c); return t < 3 ? '' : `<span class="fo" data-t="${t}" aria-hidden="true"><i></i></span>`; };
function lightApply() {
  LIGHT.raf = 0; const { x, y, tilt } = LIGHT;
  for (const e of dqa('#cp-tilt .fo i')) e.style.translate = `${(x * 34).toFixed(1)}% ${(y * 12).toFixed(1)}%`;
  if (tilt) { const c = /** @type {HTMLElement} */ (dq('#cp-tilt .cibig')); if (c) c.style.transform = `perspective(700px) rotateY(${(x * 9).toFixed(1)}deg) rotateX(${(-y * 9).toFixed(1)}deg)`; }
}
function lightTo(x, y, tilt) {
  if (!pageFxOn() || !$('view-card').classList.contains('active')) return; const m = v => Math.max(-1, Math.min(1, v)); LIGHT.x = m(x); LIGHT.y = m(y); LIGHT.tilt = tilt; if (!LIGHT.raf) LIGHT.raf = requestAnimationFrame(lightApply);
}
document.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = $('view-card').classList.contains('active') && rectOf(dq('#cp-tilt .cibig')); if (r) lightTo((e.clientX - r.x - r.w / 2) / (innerWidth * .4), (e.clientY - r.y - r.h / 2) / (innerHeight * .5), false); }, { passive: true });
window.addEventListener('deviceorientation', e => { if (e.gamma == null || isPC()) return; lightTo(e.gamma / 28, ((e.beta || 0) - 45) / 32, true); });      // an iPhone gives no tilt without a permission question: there the card only breathes

/** light of the lobby by the clock of the device; with Weather on also a few particles of the season */
const dayPart = h => (h < 5 || h >= 21 ? 'night' : h < 10 ? 'morning' : h < 16 ? 'day' : 'evening'), SEASONS = ['snow', 'petal', 'spark', 'leaf'], seasonOf = m => SEASONS[Math.floor(((m + 1) % 12) / 3)];      // month 11, 0, 1 = snow
function lobbySky(d = new Date()) {
  const bg = /** @type {HTMLElement} */ (dq('#view-lobby>.lob-bg')); if (!bg) return; bg.dataset.day = dayPart(d.getHours()); const on = SETTINGS.weather === 'on' && animMode() === 'full', old = bg.querySelector('.lob-se'), s = on ? seasonOf(d.getMonth()) : '';
  if (old && /** @type {HTMLElement} */ (old).dataset.s === s) return; if (old) old.remove(); if (!on) return; const e = document.createElement('div'); e.className = 'lob-se'; e.dataset.s = s;
  e.innerHTML = Array.from({ length: 12 }, (_, i) => `<i style="--x:${(i * 61 + 7) % 100}%;--d:${14 + (i * 5) % 9}s;--w:-${(i * 5) % 19}s;--z:${4 + i % 4}px;--k:${(i * 37) % 120 - 60}px"></i>`).join(''); bg.appendChild(e);
}

/* built-in playmats (Settings > Appearance); your own picture wins */
const MATS = ['nebula', 'depths', 'embers', 'grove'];
function matStyle() { const m = MATS.includes(SETTINGS.mat) ? SETTINGS.mat : ''; if (m) document.documentElement.dataset.mat = m; else delete document.documentElement.dataset.mat; if ($('set-matbg')) $('set-matbg').value = m; if ($('set-emote')) $('set-emote').value = SETTINGS.cpuEmote === 'off' ? 'off' : 'on'; }
document.addEventListener('change', e => {
  const t = /** @type {HTMLSelectElement} */ (e.target); if (t.id === 'set-matbg') { if (t.value) SETTINGS.mat = t.value; else delete SETTINGS.mat; } else if (t.id === 'set-emote') { if (t.value === 'off') SETTINGS.cpuEmote = 'off'; else delete SETTINGS.cpuEmote; } else return; saveSettings(); matStyle();
});
/* the light on a sleeve keeps its place in time when the board is drawn again (a new element would start over and, in a busy turn, never show it) */
document.addEventListener('animationstart', e => { if (e.animationName === 'slv') /** @type {Element} */ (e.target).getAnimations({ subtree: true }).forEach(a => { if (/** @type {any} */ (a).animationName === 'slv') a.startTime = 0; }); });
