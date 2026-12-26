/* ---------------------------------------------------------------------
   LEARN (v0.137.0, mockup parity): short chapters (25 since 2026-11-13) with saved progress, a Continue button and a searchable glossary.
   Text only: the mockup's practice boards are not built (reported to the owner). Display only: no rules here.
   --------------------------------------------------------------------- */
const LEARN_KEY = 'aeterna.learn.v2';      // v2 (2026-11-13): 'Life and Burst' (8) split into 'Life' (8) and 'Burst' (9); v1 progress is moved once
try { const o = JSON.parse(localStorage.getItem('aeterna.learn.v1')); if (Array.isArray(o) && localStorage.getItem(LEARN_KEY) === null) localStorage.setItem(LEARN_KEY, JSON.stringify(o.flatMap(n => (n === 8 ? [8, 9] : n > 8 ? [n + 1] : [n])))); } catch (e) { /* blocked */ }
/** @type {Array<[string, string]>} */
const LEARN_CHAPS = [
  ['Your goal', 'Reduce the opposing Life from 5 to 0 by attacking with your Spirits. You also win if the opponent has no card to draw at the start of their turn.'],
  ['The board', 'Your Hand, Deck, Field (Spirits and Nexuses), Reserve (free cores), Trash, Life, Burst area and Void. Tap a zone to look inside it.'],
  ['Cores', 'Cores pay for cards and sit on Spirits to give them levels. Free cores wait in your Reserve; cores spent on a cost go to the Trash and return to the Reserve at Refresh.'],
  ['Turn steps', 'Start → Core → Draw → Refresh → Main → Attack → End. In the Main Step you summon Spirits and cast Magic. Press NEXT to move to the following step. In Standard there is also a second Main step.'],
  ['Summoning', 'Pay a Spirit\'s cost with Reserve cores; matching-colour cards on your Field reduce it. Put at least one core on the new Spirit: a Spirit with too few cores is depleted and goes to the Trash.'],
  ['Level up', 'A Spirit\'s level depends on the cores on it. More cores means a higher level and more BP. Move cores between your Spirits in the Main Step.'],
  ['Attacking', 'In the Attack Step choose a ready Spirit to attack. It becomes exhausted. An unblocked attack removes Life equal to its symbols.'],
  ['Blocking', 'The defender may block with one ready Spirit. The higher BP wins; on a tie both are destroyed.'],
  /* owner 2026-11-13: Life and Burst are separate chapters (they work differently) */
  ['Life', 'You start with 5 Life; each Life point is a core in your Life. An unblocked attack removes Life equal to its symbols, and those cores move to your Reserve. When your Life reaches 0 you lose. Some effects also reduce or add Life.'],
  ['Burst', 'In your Main Step you may set one card with a Burst effect face down in the Burst Area, once per turn and for free (a new one sends the old one to the Trash). Every Burst names its own condition, for example [Burst: After your Life is reduced], [After your Spirit is destroyed by the opponent], [After an opposing Spirit attacks] or [After an opposing Spirit\'s (When Summoned) effect]. When that condition is met you may flip it and use the Burst effect without paying a cost. A Magic Burst may then pay its cost to use its Main or Flash effect too; then it goes to the Trash.'],
  ['Flash Timing', 'Magic and effects with Flash can be used in the two Flash windows of a battle, the defender first. The game asks you when one is possible.'],
  ['Magic', 'Magic cards are cast in the Main Step (or in a Flash window if they have Flash), do their effect and go to the Trash.'],
  ['Nexus', 'A Nexus is a permanent you deploy in the Main Step. It supports your Spirits as long as it stays on the Field.'],
  ['Soul Core', 'The Soul Core is a special core that counts as any colour. Advent, Contract Advent and Manifest use it; some effects send it to the Trash, a Nexus or the Void.'],
  ['Key Card', 'In the Deck Builder mark one card (any type) as your Key Card. While no copy of it is in your Hand or Field, it is a little more likely to be drawn (an Aeterna house rule).'],
  ['Deck rules', 'A deck has at least 40 cards, at most 3 copies of a card unless the card says otherwise or the official list limits it, and a Key Card if you like. The Deck Builder checks your deck and shows what is missing.'],
  ['Auto Build', 'Let Aeterna build a deck: My Decks > New Deck > Auto Build, or the Auto Build button in the Deck Builder. Choose one Key Card, then say how you like to play (style, colors, families, more or less Magic, Nexuses and Braves). Keep the cards you like, replace the others or ask for another deck. Nothing is saved until you press Use This Deck, and you can edit it afterwards.'],
  ['First match', 'Open Play, pick a deck, an opponent and the rules, then press Start. Tap a card to open its actions; long-press a card to read it. Space or Enter = Next step, Esc = close.'],
  /* owner 2026-11-12: card type chapters (EN Eternal manual VER.17.0: card types, Ultimate, Brave, Grandwalker / Grandstone Nexus, Contract card, Rebirth, Mirage, Advent, Manifest) */
  ['Card types', 'Every card is a Spirit, an Ultimate, a Brave, a Nexus or a Magic. Spirits and Ultimates are summoned to fight; a Brave fights as a Spirit or combines with one; a Nexus stays on your Field and supports you; a Magic is used from your Hand once and goes to the Trash. Some families and keywords add their own rules: the next chapters show Ultimate, Brave, Grandwalker Nexus, Contract, Rebirth, Mirage and Advent.'],
  ['Ultimate', 'An Ultimate is summoned like a Spirit, but only while its Summoning Condition is met (for example 1 or more of your red Spirits), and it needs the cores of its lowest level, Lv3. Its Ultimate symbol reduces only Ultimate reduction symbols, never a colour. Many Ultimates have U-Trigger: reveal the top card of the opposing Deck; a lower cost than the Ultimate is a hit.'],
  ['Brave', 'A Brave can be summoned as a Spirit, or combined with a Spirit that meets its Brave condition. The combined Spirit gains the Brave\'s BP, symbol and effects, and the cores of the Brave move onto it. In your Main Step you may separate them again. An Imagine Brave combines with two Spirits; a Saga Brave can also combine with a Grandwalker Nexus.'],
  ['Grandwalker Nexus', 'A Nexus of the Grandwalker family (or Grandstone) is deployed with no cores. Cores reach it only through its own effects, such as Oracle, which brings cores from the Void; you cannot move cores onto or off it, and they never pay a cost. Divine Art effects send its cores to the Void. Only effects that target a Grandwalker Nexus affect it. Its God symbol reduces only God reduction symbols.'],
  ['Contract cards', 'A deck may hold one kind of Contract card, up to 3 copies. At the start you may take one into your opening Hand: you draw 3 cards instead of 4, then add it. When it would leave the Field because of the opponent, you may keep it on the Field in Soul State instead. A Contract Grandwalker Nexus reaches Lv2 by your Count, and its coloured God symbol also reduces that colour.'],
  ['Rebirth', 'A Rebirth card has a picture and text on both sides. It is summoned on Side A; its Rebirth effect flips it to Side B on the Field, with no cost and without placing cores. Anywhere but the Field it counts as Side A. If Side B is a Spirit with fewer cores than its Lv1 needs, it is depleted.'],
  ['Mirage', 'A card with Mirage is set face up in your Burst Area in your Main Step, once per turn, by paying its Mirage cost (reductions apply). While it is set its Mirage effect works. Only one Mirage can be set; a new one replaces it.'],
  ['Advent and Manifest', 'Advent puts a Spirit or Ultimate from your Hand on top of a Spirit that meets its Advent condition, without paying its cost; you move your Soul Core where the card says. Advent is not a summon. Manifest summons a card from your Hand at its timing by sending your Soul Core to the Trash and paying 1 of the cost with a core of a Grandwalker Nexus.'],
  /* PF9 item 7 (owner 2026-11-15): formats; appended last so saved progress keeps its chapter numbers. Sources: Standard manual JP 1.1 / EN CR 1.0 (docs/rules/standard-jp-1.1.md), Eternal manual EN VER.17.0 */
  ['Formats', 'Pick a format before a match. Eternal: every card can be played; the official limited list caps some cards. Standard: only cards with a letter block icon in the lower corner can be played (now block A; old blocks rotate out), and each turn has a Second Main Step after the Attack Step. The first turn of a match has no Core or Attack Step in either format (and no Second Main Step in Standard). A card page shows where the card is legal.'],
];
function learnDone() { try { const a = JSON.parse(localStorage.getItem(LEARN_KEY)); return Array.isArray(a) ? a.filter(n => Number.isInteger(n) && n >= 0 && n < LEARN_CHAPS.length) : []; } catch (e) { return []; } }
function learnSave(a) { try { localStorage.setItem(LEARN_KEY, JSON.stringify(a)); } catch (e) { /* blocked: this visit only */ } }
function learnNext(d = learnDone()) { const i = LEARN_CHAPS.findIndex((_, k) => !d.includes(k)); return i; }
function renderLearn() {
  const el = $('learn-tiles'); if (!el) return;
  const d = learnDone(), nx = learnNext(d);
  const lt = $('learn-title'); if (lt) lt.textContent = `Learn the game in ${LEARN_CHAPS.length} short chapters`;
  $('learn-bars').innerHTML = LEARN_CHAPS.map((_, i) => `<i style="width:18px;height:6px;background:${d.includes(i) ? 'var(--you)' : 'var(--chip)'}"></i>`).join('') + `<span class="mut" style="font-size:.76em;margin-left:8px">${d.length} / ${LEARN_CHAPS.length} done</span>`;
  const cont = $('learn-cont'); cont.hidden = nx < 0; cont.dataset.v = String(nx); cont.textContent = `▶ Continue · chapter ${nx + 1}`;
  el.innerHTML = LEARN_CHAPS.map((c, i) => `<button class="card tile2" style="min-height:74px" data-a="learn-open" data-v="${i}"><span class="ic" style="${d.includes(i) ? '' : i === nx ? 'background:var(--yes);color:var(--yes-ink)' : 'background:var(--chip);color:var(--text3)'}">${d.includes(i) ? '✓' : i + 1}</span><span><b>${esc(c[0])}</b><span>${d.includes(i) ? 'Done' : i === nx ? 'Next · 2 min' : '2 min'}</span></span></button>`).join('');
  renderGlossary(); if (typeof renderQuiz === 'function') renderQuiz();
}
async function learnOpen(i) {
  const c = LEARN_CHAPS[i]; if (!c) return;
  const done = learnDone().includes(i);
  /* 2026-11-08 owner review: the chapter plays its own battle animations (13t-learn-anim.js); Replay keeps the dialog open */
  const go = () => setTimeout(() => learnAnimPlay(i), 30);
  const p = modal({ uiOnly: true, wide: true, title: `Chapter ${i + 1} of ${LEARN_CHAPS.length} · ${titleCase(c[0])}`, html: `<p>${esc(c[1])}</p>${learnAnimHTML(i)}`,
    onPress: v => { if (v === 'replay') { go(); return true; } return false; },
    buttons: [{ label: 'Replay', cls: 'blue', value: 'replay' }].concat(typeof practiceOf === 'function' && practiceOf(i) ? [{ label: 'Practice', cls: 'blue', value: 'practice' }] : [], [{ label: 'Later', cls: 'cancel', value: null }, { label: done ? 'Read again' : 'Mark as done', cls: 'primary', value: 'done' }]) });
  go();
  const r = await p; LS_RUN++;
  if (r === 'done' && !done) learnSave(learnDone().concat(i));
  if (r === 'practice') { practiceStart(i); return; }
  renderLearn();
}
