/* ---------------------------------------------------------------------
   MORE LIFE, MATCH (v0.289.0, docs/ai/battle-fx-plan.md section 12, 3 / 4 / 6 / 7 / 8): both Key Cards on the opening screen, badges that drop in at match end, the CPU's
   reactions, the strongest strike played again, the counter of a chain of effects. Display only: nothing here draws from the engine's random numbers or answers a question.
   --------------------------------------------------------------------- */
/* ---- opening screen ---- */
function gateCards() {
  const d = resultData(), one = (k, id, deck) => (CARDS[id] ? `<figure class="gk ${k}"><span class="gk-c">${mkFace(CARDS[id])}${foilHTML(CARDS[id])}</span><figcaption><b>${esc(CARDS[id].name)}</b><span>${esc(deck || '')}</span></figcaption></figure>` : '');
  const a = one('me', d.youKey || G.p.player.keySpirit, SETTINGS.name && !G.watch ? `${pfName()} · ${d.you || 'Deck'}` : d.you), b = one('foe', d.foeKey, d.foe); return a || b ? `<div class="gate-vs">${a}${a && b ? '<b class="gk-vs" translate="no">VS</b>' : ''}${b}</div>` : '';
}

/* ---- badges: kept once earned, also when the match history is cleared ---- */
const badgeOn = (a, s = profileStats()) => s.life.got.includes(a.n) || a.f(s);
/** run(): records the match. Returns the badges it earned */
function badgesOf(run) {
  const all = () => { const s = profileStats(); return ACHIEVEMENTS.filter(a => badgeOn(a, s)).map(a => a.n); }, old = all(); run(); const now = all(), o = statsLoad(); o.got = now; statsSave(o); return now.filter(n => !old.includes(n));
}
const badgeHTML = (n, i = 0) => { const a = ACHIEVEMENTS.find(x => x.n === n); return `<span class="rs-badge" style="--i:${i}${a && a.c ? `;--bc:var(--color-${a.c})` : ''}"><i aria-hidden="true">★</i><span><small>New badge</small><b>${esc(n)}</b></span></span>`; };
/** 10 cores on one of your Spirits: noted during the match, counted when it ends */
function goalNote() { if (G && G.meta && !G.watch && !G.meta.c10 && G.p.player.spirits.some(x => x.cores + (x.soul ? 1 : 0) >= 10)) G.meta.c10 = true; }

/* ---- reactions of the CPU ---- */
const FEEL = { hurt: ['😮', '😢'], proud: ['😎', '🔥'], burst: ['😎', '⚔️'], last: ['😡', '😮'] }, FEEL_GAP = 18000; let FEEL_AT = -FEEL_GAP;
function cpuFeel(kind, seed) {
  if (SIM || !G || !G.meta || G.watch || G.puzzle || ON.sock || SETTINGS.cpuEmote === 'off' || animMode() === 'off' || (kind !== 'last' && performance.now() - FEEL_AT < FEEL_GAP)) return false; FEEL_AT = performance.now(); const g = G;
  aeLater(() => { const r = rectOf(lifeEl('opponent')), L = $('ae-fx'); if (!r || !L || G !== g || G.over) return; const o = rectOf(L), d = document.createElement('div'), left = r.x > innerWidth / 2; d.className = 'ae-feel ' + (left ? 'l' : 'r'); d.setAttribute('aria-hidden', 'true'); d.textContent = FEEL[kind][seed % 2]; d.style.cssText = `top:${r.y + r.h / 2 - o.y}px;left:${(left ? r.x - 8 : r.x + r.w + 8) - o.x}px`; L.appendChild(d); setTimeout(() => d.remove(), 2200); });
  return true;
}
function feelStrike(ev) { if (ev.life <= 0 || ev.guard || ev.last) return; if (ev.side === 'opponent') { if (ev.life > 1) cpuFeel('proud', G.turnNo); } else if (G.p.opponent.life - ev.life === 1) cpuFeel('last', G.turnNo); else if (ev.life > 1) cpuFeel('hurt', G.turnNo); }

/* ---- the strongest strike of the match ---- */
const BEST = { k: /** @type {any} */ (null), s: 0, v: /** @type {any} */ (null) };
function bestNote(ev, card, turn, k) {
  if (!k || ev.guard) return; if (BEST.k !== k) Object.assign(BEST, { k, s: 0, v: null }); const c = card(ev.uid), foes = ev.foes.map(u => ({ c: card(u), dn: ev.down.includes(u) })).filter(x => x.c), dn = foes.filter(x => x.dn).length; if (!c || (!ev.life && !dn)) return;
  const s = ev.life * 4 + (ev.last ? 7 : 0) + dn * 3 + (ev.bp || 0) / 6000; if (s > BEST.s) Object.assign(BEST, { s, v: { ev: { ...ev }, c: c.id, foes: foes.map(x => x.c.id), dn: foes.map(x => x.dn), turn } });
}
const bestOf = k => (k && BEST.k === k && BEST.v && animMode() === 'full' ? BEST.v : null);
/** shows it on a stage over the last board; ends after the strike or at a tap */
function bestShow(b) {
  const L = $('ae-fx'), ev = b.ev, who = ev.side === 'player' ? 'me' : 'foe', d = document.createElement('div'); aeQueueReset(); d.id = 'moment'; d.className = who + (b.foes.length ? '' : ' life'); d.setAttribute('role', 'status');
  const n = b.dn.filter(Boolean).length, txt = [ev.life ? `${ev.life} Life in one strike` : n > 1 ? `${n} cards destroyed` : `${CARDS[b.foes[b.dn.indexOf(true)]].name} destroyed`, ev.bp ? `${ev.bp} BP` : ''].filter(Boolean).join(' · ');
  d.innerHTML = `<div class="mo-c a" data-m="0">${mkFace(CARDS[b.c])}</div>${b.foes.slice(0, 3).map((id, i) => `<div class="mo-c b" data-m="${i + 1}" style="--i:${i}">${mkFace(CARDS[id])}</div>`).join('')}<div class="mo-t"><small>Best moment · Turn ${b.turn}</small><b>${esc(CARDS[b.c].name)}</b><span>${esc(txt)}</span></div>`;
  L.insertBefore(d, L.firstChild);
  return new Promise(res => {
    let over = false; const end = () => { if (over) return; over = true; document.removeEventListener('pointerdown', end, true); document.removeEventListener('keydown', end, true); aeQueueReset(); d.remove(); res(); };
    setTimeout(() => {
      if (over) return; const uid = i => -1000 - i, at = u => rectOf(d.querySelector(`[data-m="${-1000 - u}"]`)); FIGHT.n = 0; document.addEventListener('pointerdown', end, true); document.addEventListener('keydown', end, true);
      strikeView(Object.assign({}, ev, { uid: uid(0), foes: b.foes.slice(0, 3).map((x, i) => uid(i + 1)), down: b.dn.slice(0, 3).map((x, i) => (x ? uid(i + 1) : 0)).filter(Boolean), last: false, fall: b.dn[0] === true }), at, u => CARDS[u === uid(0) ? b.c : b.foes[-1000 - u - 1]], 'best');
      b.dn.slice(0, 3).forEach((x, i) => { const e = d.querySelector(`[data-m="${i + 1}"]`); if (x && e) e.animate([{ opacity: 1, scale: '1' }, { opacity: 0, scale: '.9' }], { duration: 420, delay: 620, fill: 'forwards', easing: 'ease-in' }); }); setTimeout(end, 2600);
    }, 650);
  });
}

/* ---- effects one after the other: from the third on a small counter ---- */
const COMBO = { n: 0, k: '', at: 0, t: /** @type {any} */ (0) };
function comboNote(ev) {
  if (SIM || SETTINGS.effPop === 'off' || animMode() === 'off') return; const now = performance.now(), k = ev.side + '|' + (ON.frame ? ON.frame.t : G ? G.turnNo : 0); if (COMBO.k !== k || now - COMBO.at > 4500) COMBO.n = 0; COMBO.k = k; COMBO.at = now; if (++COMBO.n < 3) return;
  const L = $('ae-fx'); let d = $('ae-combo'); if (!d) { d = /** @type {any} */ (document.createElement('div')); d.id = 'ae-combo'; d.setAttribute('aria-hidden', 'true'); L.appendChild(d); } const f = rectOf(dq('#view-playmat .field-row-wrapper')), o = rectOf(L); if (f && o) { d.style.top = `${f.y - o.y + 6}px`; d.style.left = `${f.x + f.w / 2 - o.x}px`; } d.className = ev.side === 'opponent' ? 'cpu' : ''; d.innerHTML = `<b>${COMBO.n}</b> effects in a chain`;
  if (animMode() === 'full') d.animate([{ scale: '1.18' }, { scale: '1' }], { duration: 200, easing: 'ease-out' }); clearTimeout(COMBO.t); COMBO.t = setTimeout(() => d.remove(), 2600);
}
