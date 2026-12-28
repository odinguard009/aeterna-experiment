/* ---------------------------------------------------------------------
   GATE OPEN (owner 2026-12-25): before an offline match the Aeterna gate builds itself once, the call "Gate Open! Release!" appears and a fact stays below it;
   then the match starts. The engine waits for it (io.hold('start'), 15-match.js). Reduced shows it still and shorter, Off and automated runs skip it.
   ONLINE WAITING PAGE (owner review 2026-12-25): the Aeterna gate from the opening screen, what the page waits for, and a fact about the game that changes
   by itself or with a button. Facts are from the Battle Spirits Wiki ("Chronology of Battle Spirits"), Wikipedia (Mike Elliott) and the rules of the game.
   A new message changes only the text and the buttons: the animation and the fact go on.
   --------------------------------------------------------------------- */
const ONL_FACT_MS = 9000;
const ONL_FACTS = [
  'Battle Spirits was first shown on 19 June 2008 at the Tokyo Toy Show.',
  'The first booster set, BS01, and two starter decks went on sale in Japan on 13 September 2008.',
  'Mike Elliott, who also worked on Magic: The Gathering, designed the game for Bandai.',
  'The first anime, Shounen Toppa Bashin, started on 7 September 2008: six days before the first booster set.',
  'The DragonEmperor Siegfried is card BS01-X01: the very first X-Rare. It is the key card of Toppa Bashin.',
  'Brave cards arrived in September 2010 with starter deck SD03, two days before the anime Battle Spirits Brave.',
  'The Burst rule came in September 2011 with the starter decks SD06 and SD07.',
  'Ultimates joined the game in September 2013 with the starter decks SD19, SD20 and SD21.',
  'The Soul Core arrived in April 2015, together with the anime Burning Soul.',
  'The rarity XX-Rare was first printed in BS31, in April 2015.',
  'The first collaboration set, BSC19, went on sale in March 2015.',
  'For its 15th anniversary in 2023 the game gave away 12 cards, one for the hero of each of its 12 anime series.',
  'Dan Bashin played red dragons: Siegwurm, Meteorwurm and then Siegwurm-Nova.',
  'Every player starts with 5 Life. A hit on your Life moves cores to your Reserve, so losing Life gives you cores to fight back with.',
  'Cores do two jobs: they pay for cards and they raise the Level of your Spirits. A Spirit without enough cores leaves the Field.',
  'The player who goes first has no Attack Step on turn 1.',
  'A deck has at least 40 cards and at most 3 copies of the same card.',
  'Symbols on your Field lower the cost of cards of the same colour.'];
let ONL_FACT_I = newSeed() % ONL_FACTS.length, ONL_FACT_T = /** @type {any} */ (0);
function onlineFact(step = 1) {
  const e = $('os-fact'); clearTimeout(ONL_FACT_T); if (!e) return;      // the page is gone: the timer ends here
  ONL_FACT_I = (ONL_FACT_I + step) % ONL_FACTS.length; e.textContent = ONL_FACTS[ONL_FACT_I];
  if (step && animMode() === 'full' && e.animate) e.animate([{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0' }], { duration: 320, easing: 'ease-out' });
  ONL_FACT_T = setTimeout(() => onlineFact(), ONL_FACT_MS);
}
const gateArt = () => { const s = LOADER_TPL && LOADER_TPL.querySelector('.lg-art'); return s ? s.outerHTML : ''; };
const GATE_MS = 4600;      // the logo stands after 2.4 s, the call after 3.6 s
function gateOpen() {
  const m = animMode(); if (SIM || m === 'off' || (navigator.webdriver && !PAGE_FX.test)) return null;
  const old = $('gate'); if (old) old.remove();
  const g = document.createElement('div'); g.id = 'gate'; g.className = 'mk' + (m === 'full' ? '' : ' still'); g.setAttribute('role', 'status');
  ONL_FACT_I = (ONL_FACT_I + 1) % ONL_FACTS.length;
  g.innerHTML = `<div class="ld-art">${gateArt()}</div><div class="gate-call" translate="no"><span>Gate Open!</span> <span>Release!</span></div>${gateCards()}<section class="os-fact card" aria-label="Did you know?"><b>Did you know?</b><p>${esc(ONL_FACTS[ONL_FACT_I])}</p></section>`;
  document.body.appendChild(g); if (m === 'full') { snd('gate'); } musicTick();
  return new Promise(res => { let over = false; const end = () => { if (over) return; over = true; g.classList.add('done'); res(); setTimeout(() => g.remove(), 450); }; setTimeout(end, m === 'full' ? GATE_MS : 2200); setTimeout(() => g.addEventListener('click', end), 500); });      // a tap ends it (the first half second: the tap on Start itself)
}
function renderOnlineStatus(text, more = '') {
  const app = $('app'); if (!app) return;
  if (!app.querySelector('.os-wait')) {
    app.innerHTML = `<div class="online-status"><div class="os-box os-wait"><div class="ld-art">${gateArt()}<div class="bar indet"><i></i></div></div><div id="os-text" role="status"></div><div id="os-more"></div>
      <section class="os-fact card" aria-label="Did you know?"><b>Did you know?</b><p id="os-fact"></p><button class="ae-ghost" data-a="onl-fact">NEXT FACT</button></section></div></div>`;
    onlineFact(0);
  }
  const t = $('os-text'), m = $('os-more'); if (t.textContent !== text) t.textContent = text; if (m.innerHTML !== more) m.innerHTML = more;
}
