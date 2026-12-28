/* ---------------------------------------------------------------------
   LEARN ANIMATION LIBRARY (owner review 2026-11-08)
   Every Learn chapter opens with a small cut of the battle area that plays the animations of that action, step by step, with one
   caption per step and a list of every animation in the action. Display only: no engine state, no record, no random numbers.
   The pieces copy the look of the battle screen (field rows, zone boxes, cores, card faces, step band) at a smaller size.
   --------------------------------------------------------------------- */
const LS_STEPS = ['Start', 'Core', 'Draw', 'Refresh', 'Main', 'Attack', 'End'];
let LS_RUN = 0;                                         // run token: a new run (or closing the dialog) stops the running script
/** a demo card of a type and colour from the library (first by id, so every visit shows the same card) */
function lsCard(type, sym) {
  const ids = Object.keys(CARDS).filter(id => !CARDS[id].token && !id.startsWith('TRAIN-') && CARDS[id].type === type && (!sym || CARDS[id].symbol === sym)).sort();
  return ids.find(id => /^26R/.test(id)) || ids[0] || Object.keys(CARDS)[0];
}
/** a demo card that passes a test (Ultimate, Brave, Grandwalker, Contract, Rebirth ...): the same choice on every visit */
function lsPick(pred) {
  const ids = Object.keys(CARDS).filter(id => !CARDS[id].token && !id.startsWith('TRAIN-') && pred(CARDS[id])).sort();
  return ids.find(id => /^26R/.test(id)) || ids[0] || lsCard('Spirit', 'red');
}
const lsGW = c => c.type === 'Nexus' && (c.families || []).includes('Grandwalker');
function lsStageHTML() {
  const box = (k, side, label, body) => `<div class="ls-zone ${side}" data-z="${side}:${k}"><span class="ls-tag">${label}</span><span class="ls-zv">${body}</span></div>`;
  return `<div class="ls-cap" role="status" aria-live="polite"></div><div class="lstage" aria-hidden="true">
    <div class="ls-side l">${box('life', 'cpu', 'Life', '')}${box('reserve', 'cpu', 'Reserve', '')}</div>
    <div class="ls-row cpu"><span class="ls-lab">CPU Field</span><div class="ls-slots" data-row="cpu"></div></div>
    <div class="ls-side r">${box('deck', 'cpu', 'Deck', '')}${box('trash', 'cpu', 'Trash', '')}</div>
    <div class="ls-band"><span class="ls-turn">Turn</span>${LS_STEPS.map(s => `<span class="ls-stp" data-s="${s}">${s}</span>`).join('')}</div>
    <div class="ls-side l b">${box('life', 'you', 'Life', '')}${box('reserve', 'you', 'Reserve', '')}</div>
    <div class="ls-row you"><span class="ls-lab">Your Field</span><div class="ls-slots" data-row="you"></div></div>
    <div class="ls-side r b">${box('deck', 'you', 'Deck', '')}${box('trash', 'you', 'Trash', '')}${box('burst', 'you', 'Burst', '')}</div>
    <div class="ls-hand" data-row="hand"></div>
    <div class="ls-fx"></div>
  </div>`;   // PF9 item 6: the caption sits above the board, so the sticky dialog buttons never cover it
}
/** the stage helpers handed to a chapter script */
function lsKit(root, run) {
  const q = s => root.querySelector(s), live = () => run === LS_RUN && document.body.contains(root);
  const reduce = animMode() !== 'full';
  const wait = ms => new Promise(r => setTimeout(r, reduce ? Math.min(ms, 120) : ms));
  const rel = e => { const a = root.getBoundingClientRect(), b = e.getBoundingClientRect(); return { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height }; };
  const anim = (e, kf, ms, ease) => (reduce || !e.animate) ? Promise.resolve() : e.animate(kf, { duration: ms, easing: ease || 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }).finished.catch(() => {});
  const K = {
    live, wait, q,
    zone: z => q(`[data-z="${z}"] .ls-zv`),
    row: r => q(`[data-row="${r}"]`),
    card(id, opt) {
      const c = CARDS[id], e = document.createElement('div');
      e.className = 'ls-card' + (opt && opt.back ? ' back' : '') + (opt && opt.side ? ' ' + opt.side : '');
      e.innerHTML = opt && opt.back ? '' : cardFaceHTML(c, false, true) + '<span class="ls-lv"></span><span class="ls-gems"></span>';
      return e;
    },
    gems(el, n, soul) { el.innerHTML = Array.from({ length: n }, () => '<i class="ls-gem"></i>').join('') + (soul ? '<i class="ls-gem soul"></i>' : ''); },
    put(rowName, el) { K.row(rowName).appendChild(el); return el; },
    async fly(from, to, html, cls, ms) {                // a copy travels from one place to another (cores, cards)
      const fx = q('.ls-fx'), a = rel(from), b = rel(to), d = document.createElement('div');
      d.className = 'ls-fly ' + (cls || ''); d.innerHTML = html || ''; d.style.cssText = `left:${a.x + a.w / 2}px;top:${a.y + a.h / 2}px`;
      fx.appendChild(d);
      await anim(d, [{ transform: 'translate(-50%,-50%) scale(.9)', opacity: 0.2 }, { transform: 'translate(-50%,-50%) scale(1.15)', opacity: 1, offset: 0.2 },
        { transform: `translate(calc(-50% + ${b.x + b.w / 2 - a.x - a.w / 2}px),calc(-50% + ${b.y + b.h / 2 - a.y - a.h / 2}px)) scale(1)`, opacity: 1 }], ms || 650);
      d.remove();
    },
    pop: (e, ms) => anim(e, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: .7 }, { transform: 'scale(1)', opacity: 1 }], ms || 420),
    turn: (e, deg, ms) => anim(e, [{ transform: `rotate(${deg ? 0 : 90}deg)` }, { transform: `rotate(${deg}deg)` }], ms || 320),
    glow: (e, ms) => anim(e, [{ boxShadow: '0 0 0 0 var(--you)' }, { boxShadow: '0 0 0 6px var(--you-soft)' }, { boxShadow: '0 0 0 0 transparent' }], ms || 700, 'ease-in-out'),
    async flip(e, html) {                               // a card turns over (Burst, Rebirth): half a turn, new face, back
      await anim(e, [{ transform: 'perspective(400px) rotateY(0)' }, { transform: 'perspective(400px) rotateY(90deg)' }], 240, 'ease-in');
      e.innerHTML = html; e.classList.remove('back'); await anim(e, [{ transform: 'perspective(400px) rotateY(-90deg)' }, { transform: 'perspective(400px) rotateY(0)' }], 240, 'ease-out');
    },
    shake: (e, ms) => anim(e, [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], ms || 300),
    async badge(e, txt, cls) {                          // a floating label over a card or zone (LV UP, +2000, -1 Life ...)
      const fx = q('.ls-fx'), r = rel(e), d = document.createElement('div');
      d.className = 'ls-badge ' + (cls || ''); d.textContent = txt; d.style.cssText = `left:${r.x + r.w / 2}px;top:${r.y + r.h / 2}px`;
      fx.appendChild(d); await anim(d, [{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-90%) scale(1.1)', opacity: 1, offset: .3 }, { transform: 'translate(-50%,-160%) scale(1)', opacity: 0 }], 900, 'ease-out'); d.remove();
    },
    async beam(a, b, cpu) {                             // the attack / block arrow: chevrons from one card to another
      const fx = q('.ls-fx'), ra = rel(a), rb = rel(b), x1 = ra.x + ra.w / 2, y1 = ra.y + ra.h / 2, x2 = rb.x + rb.w / 2, y2 = rb.y + rb.h / 2;
      const len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI, d = document.createElement('div');
      d.className = 'ls-beam' + (cpu ? ' cpu' : ''); d.style.cssText = `left:${x1}px;top:${y1}px;width:${len}px;transform:rotate(${ang}deg)`; d.innerHTML = '<i></i><i></i><i></i><i></i>';
      fx.appendChild(d); await anim(d, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 520); await wait(500); d.remove();
    },
    async shatter(e) {                                  // destroy: flash, then the card breaks apart and leaves
      await anim(e, [{ filter: 'brightness(1)' }, { filter: 'brightness(2.4)' }, { filter: 'brightness(1)', opacity: 1 }, { opacity: 0, transform: 'scale(.7) rotate(8deg)' }], 650); e.remove();
    },
    async spot(id, label) {                             // a played Magic / Flash card shown large in the middle
      const fx = q('.ls-fx'), d = document.createElement('div');
      d.className = 'ls-spot'; d.innerHTML = `${cardFaceHTML(CARDS[id], false, true)}${label ? `<b>${esc(label)}</b>` : ''}`; fx.appendChild(d);
      await anim(d, [{ transform: 'translate(-50%,-50%) scale(.5)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], 380); await wait(900);
      await anim(d, [{ opacity: 1 }, { opacity: 0 }], 250); d.remove();
    },
    async ribbon(txt, cpu) {
      const fx = q('.ls-fx'), d = document.createElement('div'); d.className = 'ls-ribbon' + (cpu ? ' cpu' : ''); d.textContent = txt; fx.appendChild(d);
      await anim(d, [{ opacity: 0, transform: 'translateY(-50%) scaleY(.2)' }, { opacity: 1, transform: 'translateY(-50%) scaleY(1)', offset: .25 }, { opacity: 1, transform: 'translateY(-50%) scaleY(1)', offset: .8 }, { opacity: 0, transform: 'translateY(-50%) scaleY(.2)' }], 1300); d.remove();
    },
    step: s => { root.querySelectorAll('.ls-stp').forEach(e => e.classList.toggle('on', e.dataset.s === s)); },
    lv(e, n) { const b = e.querySelector('.ls-lv'); if (b) b.textContent = 'LV' + n; },
    cores(e, n, soul) { const g = e.querySelector('.ls-gems'); if (g) K.gems(g, n, soul); }
  };
  return K;
}
/* one entry per chapter of LEARN_CHAPS: the captions (shown as the list of animations) and the script that plays them */
const LEARN_ANIM = [
  { steps: ['Your attack is not blocked: the arrow reaches the opponent', 'Each hit takes one core from the opposing Life', 'Life at 0: the match is won'],
    run: async (K, say) => {
      const sp = K.put('you', K.card(lsCard('Spirit', 'red'), { side: 'you' })); K.gems(K.zone('cpu:life'), 2);
      say(0); await K.beam(sp, K.zone('cpu:life')); await K.turn(sp, 90);
      say(1); for (let i = 2; i > 0; i--) { await K.fly(K.zone('cpu:life'), K.zone('cpu:reserve'), '<i class="ls-gem"></i>', 'gem', 520); K.gems(K.zone('cpu:life'), i - 1); }
      say(2); await K.ribbon('Victory'); } },
  { steps: ['Deck: draw from here', 'Hand: the cards you hold', 'Field: Spirits and Nexus', 'Reserve: your free cores', 'Trash: spent cores and used cards', 'Life: lose them all and you lose', 'Burst: a card set face down'],
    run: async (K, say) => {
      for (let i = 0; i < 4; i++) K.put('hand', K.card(lsCard('Spirit', ['red', 'blue', 'green', 'purple'][i])));
      K.put('you', K.card(lsCard('Spirit', 'red'), { side: 'you' })); K.gems(K.zone('you:reserve'), 4, true); K.gems(K.zone('you:life'), 5); K.gems(K.zone('you:trash'), 1);
      const z = [K.zone('you:deck'), K.row('hand'), K.row('you'), K.zone('you:reserve'), K.zone('you:trash'), K.zone('you:life'), K.zone('you:burst')];
      for (let i = 0; i < z.length; i++) { say(i); await K.glow(z[i].closest('.ls-zone') || z[i], 900); } } },
  { steps: ['Paying a cost: cores leave the Reserve for the Trash', 'One core goes onto the new Spirit', 'Refresh Step: Trash cores return to the Reserve'],
    run: async (K, say) => {
      K.gems(K.zone('you:reserve'), 4); const sp = K.card(lsCard('Spirit', 'red'), { side: 'you' });
      say(0); for (let i = 0; i < 2; i++) { await K.fly(K.zone('you:reserve'), K.zone('you:trash'), '<i class="ls-gem"></i>', 'gem', 480); K.gems(K.zone('you:reserve'), 3 - i); K.gems(K.zone('you:trash'), i + 1); }
      say(1); K.put('you', sp); await K.pop(sp); await K.fly(K.zone('you:reserve'), sp, '<i class="ls-gem"></i>', 'gem', 480); K.gems(K.zone('you:reserve'), 1); K.cores(sp, 1); K.lv(sp, 1);
      say(2); K.step('Refresh'); await K.wait(300); await K.fly(K.zone('you:trash'), K.zone('you:reserve'), '<i class="ls-gem"></i><i class="ls-gem"></i>', 'gem', 600); K.gems(K.zone('you:trash'), 0); K.gems(K.zone('you:reserve'), 3); } },
  { steps: LS_STEPS.map(s => `${s} Step`), run: async (K, say) => { for (let i = 0; i < LS_STEPS.length; i++) { say(i); K.step(LS_STEPS[i]); await K.glow(K.q(`.ls-stp[data-s="${LS_STEPS[i]}"]`), 650); } } },
  { steps: ['Tap a card in your Hand', 'Pay the cost: cores go from the Reserve to the Trash', 'The Spirit enters the Field', 'At least one core goes onto it: LV1'],
    run: async (K, say) => {
      const id = lsCard('Spirit', 'red'), h = K.put('hand', K.card(id)); K.gems(K.zone('you:reserve'), 4); K.step('Main');
      say(0); await K.glow(h, 600);
      say(1); for (let i = 0; i < 2; i++) { await K.fly(K.zone('you:reserve'), K.zone('you:trash'), '<i class="ls-gem"></i>', 'gem', 420); K.gems(K.zone('you:reserve'), 3 - i); K.gems(K.zone('you:trash'), i + 1); }
      say(2); const sp = K.card(id, { side: 'you' }); await K.fly(h, K.row('you'), h.innerHTML, 'card', 600); h.remove(); K.put('you', sp); await K.pop(sp);
      say(3); await K.fly(K.zone('you:reserve'), sp, '<i class="ls-gem"></i>', 'gem', 420); K.gems(K.zone('you:reserve'), 1); K.cores(sp, 1); K.lv(sp, 1); await K.badge(sp, 'LV1'); } },
  { steps: ['Move cores from the Reserve onto the Spirit', 'More cores: the level goes up', 'A higher level gives more BP'],
    run: async (K, say) => {
      const sp = K.put('you', K.card(lsCard('Spirit', 'red'), { side: 'you' })); K.cores(sp, 1); K.lv(sp, 1); K.gems(K.zone('you:reserve'), 3); K.step('Main');
      say(0); for (let i = 0; i < 2; i++) { await K.fly(K.zone('you:reserve'), sp, '<i class="ls-gem"></i>', 'gem', 420); K.gems(K.zone('you:reserve'), 2 - i); K.cores(sp, 2 + i); }
      say(1); K.lv(sp, 2); await K.badge(sp, 'LV UP', 'up'); say(2); await K.badge(sp, '+2000 BP', 'up'); } },
  { steps: ['Attack Step: pick a ready Spirit', 'It turns sideways (exhausted)', 'The arrow points at the opponent', 'Not blocked: the opponent loses Life'],
    run: async (K, say) => {
      const sp = K.put('you', K.card(lsCard('Spirit', 'red'), { side: 'you' })); K.cores(sp, 1); K.lv(sp, 1); K.gems(K.zone('cpu:life'), 5); K.step('Attack');
      say(0); await K.glow(sp, 600); say(1); await K.turn(sp, 90); say(2); await K.beam(sp, K.zone('cpu:life'));
      say(3); await K.fly(K.zone('cpu:life'), K.zone('cpu:reserve'), '<i class="ls-gem"></i>', 'gem', 500); K.gems(K.zone('cpu:life'), 4); await K.badge(K.zone('cpu:life'), '−1 Life', 'down'); } },
  { steps: ['Your Spirit attacks', 'The opponent blocks with a ready Spirit', 'Higher BP wins the battle', 'The losing Spirit is destroyed'],
    run: async (K, say) => {
      const a = K.put('you', K.card(lsCard('Spirit', 'red'), { side: 'you' })), b = K.put('cpu', K.card(lsCard('Spirit', 'blue'), { side: 'cpu' })); K.step('Attack');
      say(0); await K.turn(a, 90); await K.beam(a, K.row('cpu'));
      say(1); await K.turn(b, 90); await K.beam(b, a, true);
      say(2); await K.badge(a, '5000 BP', 'up'); await K.badge(b, '3000 BP', 'down');
      say(3); await K.shatter(b); } },
  /* owner 2026-11-13: Life has its own chapter: an unblocked hit moves Life cores to the owner's Reserve; 0 Life loses */
  { steps: ['You start with 5 Life', 'An opposing Spirit attacks and is not blocked', 'Each symbol takes one core from your Life to your Reserve', 'Life at 0: the match is lost'],
    run: async (K, say) => {
      const opp = K.put('cpu', K.card(lsCard('Spirit', 'blue'), { side: 'cpu' })); K.gems(K.zone('you:life'), 5); K.step('Attack');
      say(0); await K.glow(K.zone('you:life').closest('.ls-zone') || K.zone('you:life'), 700);
      say(1); await K.turn(opp, 90); await K.beam(opp, K.zone('you:life'), true);
      say(2); await K.fly(K.zone('you:life'), K.zone('you:reserve'), '<i class="ls-gem"></i>', 'gem', 520); K.gems(K.zone('you:life'), 4); K.gems(K.zone('you:reserve'), 1); await K.badge(K.zone('you:life'), '−1 Life', 'down');
      say(3); K.gems(K.zone('you:life'), 0); await K.ribbon('Defeat', true); } },
  /* owner 2026-11-12: a Burst is not only "Life reduced": each card names its own condition; activating it is a choice (manual: Burst, Setting / Activating a Burst) */
  { steps: ['Main Step: set one Burst face down, free, once per turn', 'Every Burst names its own condition', 'Here the condition is: an opposing Spirit attacks', 'It is met: you may flip it, no cost to pay', 'The Burst effect resolves, then a Magic goes to the Trash'],
    run: async (K, say) => {
      const m = lsPick(c => c.type === 'Magic' && !!c.burst), h = K.put('hand', K.card(m)), opp = K.put('cpu', K.card(lsCard('Spirit', 'blue'), { side: 'cpu' })), bz = K.zone('you:burst');
      K.gems(K.zone('you:life'), 5); K.step('Main');
      say(0); await K.glow(h, 400); await K.fly(h, bz, '', 'card back', 520); h.remove(); bz.innerHTML = '<span class="ls-mini back"></span>'; await K.pop(bz.firstElementChild);
      say(1); for (const t of ['Life reduced?', 'Spirit destroyed?', 'Opposing attack?']) await K.badge(bz, t);
      say(2); K.step('Attack'); await K.turn(opp, 90); await K.beam(opp, K.zone('you:life'), true);
      say(3); await K.flip(bz.firstElementChild, cardFaceHTML(CARDS[m], false, true)); await K.badge(bz, 'BURST!', 'up');
      say(4); await K.spot(m, 'Burst'); bz.innerHTML = ''; await K.fly(bz, K.zone('you:trash'), cardFaceHTML(CARDS[m], false, true), 'card', 420); } },
  { steps: ['A battle opens a Flash window', 'The defender may use Flash first, then the attacker', 'The Flash card resolves'],
    run: async (K, say) => {
      const a = K.put('you', K.card(lsCard('Spirit', 'red'), { side: 'you' })); K.step('Attack');
      say(0); await K.turn(a, 90); await K.ribbon('Flash Timing'); say(1); await K.glow(K.row('cpu'), 500); await K.glow(K.row('you'), 500);
      say(2); await K.spot(lsCard('Magic', 'red'), 'Flash'); await K.badge(a, '+2000 BP', 'up'); } },
  { steps: ['Use a Magic card from your Hand', 'Pay its cost', 'It shows in the middle and its effect happens', 'Then it goes to the Trash'],
    run: async (K, say) => {
      const m = lsCard('Magic', 'red'), h = K.put('hand', K.card(m)); K.gems(K.zone('you:reserve'), 3); K.step('Main');
      say(0); await K.glow(h, 500);
      say(1); await K.fly(K.zone('you:reserve'), K.zone('you:trash'), '<i class="ls-gem"></i>', 'gem', 420); K.gems(K.zone('you:reserve'), 2); K.gems(K.zone('you:trash'), 1);
      say(2); h.remove(); await K.spot(m, 'Magic');
      say(3); await K.fly(K.row('you'), K.zone('you:trash'), cardFaceHTML(CARDS[m], false, true), 'card', 520); } },
  { steps: ['Deploy a Nexus from your Hand', 'It stays on your Field', 'Its effect supports your Spirits'],
    run: async (K, say) => {
      const id = lsCard('Nexus', 'red'), h = K.put('hand', K.card(id)); K.step('Main');
      say(0); await K.glow(h, 500); const n = K.card(id, { side: 'you' }); await K.fly(h, K.row('you'), h.innerHTML, 'card', 600); h.remove();
      say(1); K.put('you', n); await K.pop(n); K.lv(n, 1);
      say(2); const sp = K.put('you', K.card(lsCard('Spirit', 'red'), { side: 'you' })); await K.pop(sp); await K.badge(sp, '+1000 BP', 'up'); } },
  { steps: ['The Soul Core (red) sits in your Reserve', 'It pays a cost like any core', 'Advent / Manifest send it to the Trash'],
    run: async (K, say) => {
      K.gems(K.zone('you:reserve'), 2, true); const sp = K.put('you', K.card(lsCard('Spirit', 'red'), { side: 'you' }));
      say(0); await K.glow(K.zone('you:reserve').closest('.ls-zone'), 700);
      say(1); await K.fly(K.zone('you:reserve'), sp, '<i class="ls-gem soul"></i>', 'gem', 520); K.gems(K.zone('you:reserve'), 2); K.cores(sp, 0, true);
      say(2); await K.fly(sp, K.zone('you:trash'), '<i class="ls-gem soul"></i>', 'gem', 520); K.cores(sp, 0); K.gems(K.zone('you:trash'), 0, true); } },
  { steps: ['Mark one card of your deck with the star', 'While no copy is in your Hand or on your Field', 'draws favour that card'],
    run: async (K, say) => {
      const id = lsCard('Spirit', 'red');
      say(0); await K.badge(K.zone('you:deck'), '★ Key Card', 'up');
      say(1); await K.glow(K.row('hand'), 500); await K.glow(K.row('you'), 500);
      say(2); K.step('Draw'); const c = K.card(id); await K.fly(K.zone('you:deck'), K.row('hand'), c.innerHTML, 'card', 600); K.put('hand', c); await K.badge(c, '★', 'up'); } },
  { steps: ['Under 40 cards: the count ring is yellow', '40 cards and legal: it turns green', 'An illegal card turns it red'],
    run: async (K, say) => {
      const r = document.createElement('div'); r.className = 'ls-ring'; K.q('.ls-fx').appendChild(r);
      say(0); r.dataset.c = 'low'; r.textContent = '32'; await K.pop(r); await K.wait(600);
      say(1); r.dataset.c = 'ok'; r.textContent = '40'; await K.pop(r); await K.wait(600);
      say(2); r.dataset.c = 'bad'; r.textContent = '40'; await K.shake(r); await K.wait(700); r.remove(); } },
  { steps: ['Coin toss: BLACK or WHITE', 'The winner picks who goes first', 'Both players draw 4 cards', 'Turn 1 starts'],
    run: async (K, say) => {
      const coin = document.createElement('div'); coin.className = 'ls-coin coin-d coin-q'; K.q('.ls-fx').appendChild(coin);
      say(0); await K.wait(1400); coin.className = 'ls-coin coin-d coin-h'; await K.pop(coin);
      say(1); await K.wait(500); coin.remove();
      say(2); for (let i = 0; i < 4; i++) { const c = K.card(lsCard('Spirit', ['red', 'blue', 'green', 'purple'][i])); await K.fly(K.zone('you:deck'), K.row('hand'), c.innerHTML, 'card', 360); K.put('hand', c); }
      say(3); K.step('Start'); await K.ribbon('Gate Open, Release!'); } },
  /* owner 2026-11-12: card type chapters (13r-learn.js) */
  { steps: ['Spirit: summoned to fight', 'Ultimate: a stronger form with a Summoning Condition', 'Brave: a Spirit that can combine', 'Nexus: stays and supports', 'Magic: used once from the Hand'],
    run: async (K, say) => {
      const L = [lsCard('Spirit', 'red'), lsCard('Ultimate', 'red'), lsCard('Brave', 'red'), lsCard('Nexus', 'red'), lsCard('Magic', 'red')];
      for (let i = 0; i < L.length; i++) { say(i); await K.spot(L[i], ['Spirit', 'Ultimate', 'Brave', 'Nexus', 'Magic'][i]); } } },
  { steps: ['Summoning Condition: 1 or more of your red Spirits', 'Pay the cost and place the cores for Lv3', 'U-Trigger: reveal the top card of the opposing Deck', 'A lower cost than the Ultimate is a hit'],
    run: async (K, say) => {
      const sp = K.put('you', K.card(lsCard('Spirit', 'red'), { side: 'you' })), u = lsCard('Ultimate', 'red'), h = K.put('hand', K.card(u)); K.gems(K.zone('you:reserve'), 6); K.step('Main');
      say(0); await K.glow(sp, 600); await K.badge(sp, 'Condition met', 'up');
      say(1); const e = K.card(u, { side: 'you' }); await K.fly(h, K.row('you'), h.innerHTML, 'card', 560); h.remove(); K.put('you', e); await K.pop(e); K.gems(K.zone('you:reserve'), 0); K.cores(e, 3); K.lv(e, 3);
      say(2); K.step('Attack'); await K.turn(e, 90); await K.fly(K.zone('cpu:deck'), K.row('cpu'), cardFaceHTML(CARDS[lsCard('Spirit', 'blue')], false, true), 'card', 520);
      say(3); await K.badge(e, 'HIT!', 'up'); } },
  { steps: ['A Spirit that meets the Brave condition', 'Combine the Brave with it', 'The Spirit gains the Brave\'s BP, symbol and effects', 'Separate them in your Main Step'],
    run: async (K, say) => {
      const sp = K.put('you', K.card(lsCard('Spirit', 'red'), { side: 'you' })), b = lsCard('Brave', 'red'), h = K.put('hand', K.card(b)); K.cores(sp, 1); K.lv(sp, 1); K.step('Main');
      say(0); await K.glow(sp, 600);
      say(1); await K.fly(h, sp, h.innerHTML, 'card', 560); h.remove(); sp.classList.add('ls-braved'); await K.pop(sp);
      say(2); await K.badge(sp, '+BP', 'up'); await K.badge(sp, '+1 symbol', 'up');
      say(3); sp.classList.remove('ls-braved'); const e = K.put('you', K.card(b, { side: 'you' })); await K.pop(e); K.cores(e, 1); K.lv(e, 1); } },
  { steps: ['Deploy it with no cores', 'Oracle: a core comes from the Void', 'Its cores cannot move or pay a cost', 'Divine Art: cores go back to the Void'],
    run: async (K, say) => {
      const id = lsPick(lsGW), h = K.put('hand', K.card(id)), band = K.q('.ls-band'); K.gems(K.zone('you:reserve'), 3); K.step('Main');
      say(0); const n = K.card(id, { side: 'you' }); await K.fly(h, K.row('you'), h.innerHTML, 'card', 560); h.remove(); K.put('you', n); await K.pop(n); K.lv(n, 1);
      say(1); await K.badge(band, 'Void'); for (let i = 1; i <= 2; i++) { await K.fly(band, n, '<i class="ls-gem"></i>', 'gem', 480); K.cores(n, i); }
      say(2); await K.shake(n); await K.badge(n, '✕ no pay, no move', 'down');
      say(3); await K.fly(n, band, '<i class="ls-gem"></i>', 'gem', 480); K.cores(n, 1); await K.badge(n, 'Divine Art', 'up'); } },
  { steps: ['Opening Hand: draw 3 cards', 'Reveal the Contract card and add it', 'The opponent would remove it from the Field', 'You keep it in Soul State'],
    run: async (K, say) => {
      const id = lsPick(c => !!c.contract), opp = K.put('cpu', K.card(lsCard('Spirit', 'blue'), { side: 'cpu' })); K.step('Start');      // the Contract cards of the library are Contract Grandwalker Nexuses
      say(0); for (let i = 0; i < 3; i++) { const c = K.card(lsCard('Spirit', ['red', 'blue', 'green'][i])); await K.fly(K.zone('you:deck'), K.row('hand'), c.innerHTML, 'card', 360); K.put('hand', c); }
      say(1); const h = K.put('hand', K.card(id)); await K.pop(h); await K.badge(h, 'Contract', 'up');
      say(2); K.step('Main'); const e = K.card(id, { side: 'you' }); await K.fly(h, K.row('you'), h.innerHTML, 'card', 520); h.remove(); K.put('you', e); await K.turn(opp, 0); await K.badge(e, 'Opposing effect', 'down'); await K.shake(e);
      say(3); e.classList.add('ls-soulstate'); await K.badge(e, 'Soul State', 'up'); } },
  { steps: ['Summon it on Side A', 'Its Rebirth effect flips it on the Field', 'Side B: no cost and no new cores'],
    run: async (K, say) => {
      const id = lsPick(c => typeof rebirthSideOf === 'function' && !!rebirthSideOf(c.id)), side = rebirthSideOf(id), e = K.put('you', K.card(id, { side: 'you' })); K.cores(e, 2); K.lv(e, 1);
      say(0); await K.pop(e); await K.badge(e, 'Side A');
      say(1); await K.glow(e, 500); await K.flip(e, (side ? cardFaceHTML(side, false, true) : '') + '<span class="ls-lv"></span><span class="ls-gems"></span>'); K.cores(e, 2); await K.badge(e, 'Rebirth!', 'up');
      say(2); await K.badge(e, 'Side B'); } },
  { steps: ['Pay the Mirage cost', 'Set it face up in the Burst Area', 'Its Mirage effect works while it is set'],
    run: async (K, say) => {
      const id = lsPick(c => !!c.mirage), h = K.put('hand', K.card(id)), bz = K.zone('you:burst'); K.gems(K.zone('you:reserve'), 3); K.step('Main');
      say(0); await K.glow(h, 400); await K.fly(K.zone('you:reserve'), K.zone('you:trash'), '<i class="ls-gem"></i>', 'gem', 420); K.gems(K.zone('you:reserve'), 2); K.gems(K.zone('you:trash'), 1);
      say(1); await K.fly(h, bz, h.innerHTML, 'card', 520); h.remove(); bz.innerHTML = `<span class="ls-mini">${cardFaceHTML(CARDS[id], false, true)}</span>`; await K.pop(bz.firstElementChild);
      say(2); await K.glow(bz.closest('.ls-zone'), 700); await K.badge(bz, 'Mirage', 'up'); } },
  { steps: ['A Spirit meets the Advent condition', 'The Advent card goes on top of it, no cost', 'Your Soul Core moves where the card says', 'Manifest: the Soul Core goes to the Trash, a Grandwalker core pays 1'],
    run: async (K, say) => {
      const sp = K.put('you', K.card(lsCard('Spirit', 'red'), { side: 'you' })), a = lsPick(c => (c.type === 'Spirit' || c.type === 'Ultimate') && /\{\{Advent\|/.test(c.desc || '')), h = K.put('hand', K.card(a)); K.cores(sp, 2); K.lv(sp, 2); K.gems(K.zone('you:reserve'), 2, true); K.step('Main');
      say(0); await K.glow(sp, 600);
      say(1); await K.fly(h, sp, h.innerHTML, 'card', 560); h.remove(); await K.flip(sp, cardFaceHTML(CARDS[a], false, true) + '<span class="ls-lv"></span><span class="ls-gems"></span>'); K.cores(sp, 2); await K.badge(sp, 'Advent', 'up');
      say(2); await K.fly(K.zone('you:reserve'), K.zone('you:trash'), '<i class="ls-gem soul"></i>', 'gem', 520); K.gems(K.zone('you:reserve'), 2); K.gems(K.zone('you:trash'), 0, true);
      say(3); const n = K.put('you', K.card(lsPick(lsGW), { side: 'you' })); K.cores(n, 2); await K.pop(n); await K.fly(n, K.zone('you:trash'), '<i class="ls-gem"></i>', 'gem', 480); K.cores(n, 1); await K.badge(n, 'Manifest: pays 1', 'up'); } },
  { steps: ['A card with a block icon (A) is legal in Standard and Eternal', 'A card with no block icon is Eternal only', 'Standard adds a Second Main Step after the Attack Step'],
    run: async (K, say) => {
      const a = K.put('you', K.card(lsPick(c => c.type === 'Spirit' && (c.bicon || []).includes('A')), { side: 'you' })), o = K.put('you', K.card(lsPick(c => c.type === 'Spirit' && !(c.bicon || []).length), { side: 'you' }));
      say(0); await K.pop(a); await K.badge(a, 'Standard + Eternal', 'up');
      say(1); await K.pop(o); await K.badge(o, 'Eternal only', 'up');
      say(2); K.step('Attack'); await K.glow(K.q('.ls-stp[data-s="Attack"]'), 500); await K.badge(K.q('.ls-band'), 'Standard: then Second Main', 'up'); } }
];
/** plays the animation of chapter i in the open Learn dialog; a new call or a closed dialog ends the previous run */
async function learnAnimPlay(i) {
  const run = ++LS_RUN, wrap = document.querySelector('#modal-card-desc .ls-wrap'), A = LEARN_ANIM[i]; if (!wrap || !A) return;
  wrap.querySelector('.ls-host').innerHTML = lsStageHTML();
  const root = wrap.querySelector('.lstage'), K = lsKit(root, run), cap = wrap.querySelector('.ls-cap'), li = [...wrap.querySelectorAll('.ls-list li')];
  const say = n => { if (!K.live()) throw new Error('stop'); cap.textContent = `${n + 1}. ${A.steps[n]}`; li.forEach((e, k) => e.classList.toggle('on', k === n)); };
  try { await A.run(K, say); if (K.live()) { cap.textContent = 'Done. Press Replay to see it again.'; li.forEach(e => e.classList.remove('on')); } } catch (e) { /* stopped: the dialog closed or another run started */ }
}
const learnAnimHTML = i => { const A = LEARN_ANIM[i]; return A ? `<div class="ls-wrap"><div class="ls-host"></div><div class="ls-sub">Animations in this action</div><ol class="ls-list">${A.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>` : ''; };
