/* ---------------------------------------------------------------------
   v0.228.0 (CrossOver gap plan, D4): RULES QUIZ on the Learn page. 63 multiple-choice questions in three levels, written in our own words from
   docs/rules/standard-jp-1.1.md (the engine-vs-manual table) and the Learn chapters. Each round asks 10 questions of one level, shows the
   reason after every answer, and keeps the best score per level on this device. Display only: it never changes a match.
   Entry: [level 1-3, question, [right answer, wrong, wrong, wrong], reason]; the right answer is shuffled into a fixed place per question.
   --------------------------------------------------------------------- */
/** @type {Array<[number, string, string[], string]>} */
const QUIZ_BANK = [
  [1, 'How much Life does each player start with?', ['5', '3', '4', '6'], 'Each player starts with 5 Life.'],
  [1, 'How many cards are in your starting hand before any redraw?', ['4', '3', '5', '7'], 'You draw 4 cards at the start.'],
  [1, 'What is in your Reserve at the start of a match?', ['3 cores and the Soul Core', '5 cores', 'Only the Soul Core', '2 cores and 2 Soul Cores'], 'Setup puts 3 cores and the Soul Core in the Reserve.'],
  [1, 'How do you win a match?', ['Reduce the opposing Life to 0', 'Destroy every opposing Spirit', 'Have the most cores', 'Play the most Magic cards'], 'Life 0 loses. The other way to win is an opponent who has no card to draw at their Start Step.'],
  [1, 'Which order are the steps of a turn in Eternal?', ['Start, Core, Draw, Refresh, Main, Attack, End', 'Start, Draw, Core, Main, Attack, Refresh, End', 'Core, Start, Draw, Main, Refresh, Attack, End', 'Start, Refresh, Core, Draw, Main, End, Attack'], 'The seven steps run in that order. Standard adds a second Main Step after the Attack Step.'],
  [1, 'What does Standard add to the turn?', ['A second Main Step', 'A second Draw Step', 'A second Attack Step', 'An extra Core Step'], 'Standard has eight steps: the Second Main Step comes after the Attack Step.'],
  [1, 'How many copies of one card name may a deck hold?', ['3', '1', '2', '4'], 'At most 3 copies per card name.'],
  [1, 'What is the smallest legal deck size?', ['40 cards', '30 cards', '50 cards', '60 cards'], 'A deck has at least 40 cards.'],
  [1, 'Where do free cores wait?', ['In the Reserve', 'In the Void', 'In the Trash', 'In the Life'], 'Free cores sit in the Reserve until you spend or move them.'],
  [1, 'Where do the cores you spent on a cost go?', ['To the Trash', 'To the Void', 'Back to the Reserve at once', 'To your Life'], 'Paid cores go to the Trash and come back to the Reserve at your next Refresh Step.'],
  [1, 'What does the Refresh Step do?', ['Exhausted cards stand up and Trash cores return to the Reserve', 'You draw a card', 'You add a core from the Void', 'Your Life is restored'], 'Refresh readies your cards and returns the cores in the Trash.'],
  [1, 'What decides a Spirit\'s level?', ['The number of cores on it', 'Its cost', 'The turn number', 'Its colour'], 'More cores on a Spirit means a higher level (and usually more BP).'],
  [1, 'What happens to a Spirit that attacks?', ['It becomes exhausted', 'It is destroyed', 'It returns to the Hand', 'It gains a core'], 'Attacking exhausts the Spirit.'],
  [1, 'Who can block an attack?', ['One ready Spirit of the defender', 'Any number of Spirits', 'Only Nexus cards', 'Only the Spirit with most cores'], 'The defender may block with a single ready (not exhausted) Spirit.'],
  [1, 'Two Spirits with equal BP fight. What happens?', ['Both are destroyed', 'Only the attacker is destroyed', 'Only the blocker is destroyed', 'Nothing happens'], 'On a tie both Spirits are destroyed.'],
  [1, 'An attack is not blocked. What does it do?', ['It reduces Life by the attacker\'s symbols', 'It destroys a random Spirit', 'It draws you a card', 'It does nothing'], 'An unblocked attack takes Life equal to the Spirit\'s symbols.'],
  [1, 'Where does the core of a lost Life point go?', ['To the Reserve', 'To the Trash', 'To the Void', 'It is removed from the game'], 'A core that leaves Life is added to the Reserve of the player who lost that Life.'],
  [1, 'What is a Burst?', ['A card set face down that you may flip when its own condition is met', 'A Spirit that attacks twice', 'A kind of core', 'A step of the turn'], 'A Burst card is set face down in your Main Step. Each one names its own condition (Life reduced, your Spirit destroyed, an opposing attack ...); when it is met you may flip it and use the Burst effect without paying its cost.'],
  [1, 'Who may use Flash first in a Flash window?', ['The defender', 'The attacker', 'The player with more Life', 'Whoever has more cards'], 'Flash timing starts with the defending player.'],
  [1, 'What happens to a Magic card after its effect?', ['It goes to the Trash', 'It stays on the Field', 'It returns to the Hand', 'It goes to the Void'], 'Magic resolves once and is put in the Trash.'],
  [1, 'What is a Nexus?', ['A permanent card that stays on the Field', 'A Magic card with Flash', 'A kind of Spirit that cannot block', 'A core'], 'A Nexus is deployed and stays on the Field, supporting your Spirits.'],
  [1, 'Which player skips the Core Step on turn 1?', ['The first player', 'The second player', 'Both players', 'Neither player'], 'The first player skips the Core Step on the first turn.'],
  [1, 'Does the first player draw on turn 1?', ['Yes, the Draw Step still happens', 'No, they skip it', 'Only in Standard', 'Only in Eternal'], 'Turn 1 skips Core, Attack and (in Standard) Second Main, but the Draw Step still happens.'],
  [1, 'Can the first player attack on turn 1?', ['No', 'Yes', 'Only with a Burst', 'Only in Standard'], 'The first turn has no Attack Step.'],
  [1, 'How often may you redraw your starting hand?', ['Once, the whole hand', 'Twice', 'Any number of times', 'Only one card'], 'Once: the whole hand goes back and you draw a new one.'],
  [1, 'What is the Soul Core?', ['A special core that works as a normal core and has extra uses', 'A card type', 'A Spirit family', 'A step of the turn'], 'The Soul Core is a special core; Advent, Contract Advent and Manifest use it.'],
  [1, 'Can a cost be paid with Life?', ['No, only with Reserve or Field cores', 'Yes, always', 'Only for Magic', 'Only on the first turn'], 'Costs are paid from the Reserve or from cores on your Field, never from Life.'],
  [1, 'A Spirit is summoned. What must be on it afterwards?', ['At least one core', 'Three cores', 'The Soul Core', 'No core'], 'A Spirit with too few cores is depleted.'],
  [1, 'What happens to a destroyed Spirit?', ['Its cores go to the Reserve and the card goes to the Trash', 'It goes back to the Hand', 'It goes to the Void', 'It stays on the Field exhausted'], 'Destroyed cards go to the Trash, their cores to the Reserve.'],
  [1, 'Where does the core you add in the Core Step come from?', ['The Void', 'The Trash', 'The Life', 'The Hand'], 'Core Step: you add one core from the Void to the Reserve.'],
  [2, 'Cost reduction from matching symbols on your Field is...', ['Applied automatically; you cannot refuse it', 'Optional, you choose', 'Only for Magic', 'Only for Nexus cards'], 'Reduction by matching Field symbols is mandatory.'],
  [2, 'How many Flash windows can a battle have?', ['Two', 'One', 'Three', 'None'], 'One after the attack is declared and one after a block.'],
  [2, 'When does the second Flash window happen?', ['Only after the attack was blocked', 'Always', 'Only when Life is hit', 'Only on the first turn'], 'The second Flash window comes only after a block.'],
  [2, 'When does a Flash window end?', ['After both players pass in a row', 'After one use', 'After 10 seconds', 'When the attacker chooses'], 'It ends after two passes in a row; a player who passed may act again if the other acts.'],
  [2, 'How can a Spirit become heavy exhausted?', ['Only by an effect', 'By attacking twice', 'By being blocked', 'By losing a core'], 'Heavy exhaust comes only from effects.'],
  [2, 'How many Refresh steps does it take to stand a heavy exhausted Spirit up?', ['Two: one makes it exhausted, one readies it', 'One', 'Three', 'It never stands up'], 'One refresh turns heavy exhausted into exhausted; the next readies it.'],
  [2, 'Does a heavy exhausted Spirit count as exhausted?', ['Yes', 'No', 'Only on your turn', 'Only in Standard'], 'Heavy exhaust counts as exhausted.'],
  [2, 'A Spirit loses its last core. Is it destroyed?', ['No, it is depleted and goes to the Trash', 'Yes, destroyed', 'It stays on the Field', 'It returns to the Hand'], 'Below Lv1 a Spirit is depleted, which is not the same as destroyed.'],
  [2, 'Where may the Soul Core be?', ['In the Reserve, on a Field card or in the Trash (unless an effect targets it)', 'Only in the Reserve', 'Anywhere in the Hand', 'Only on a Nexus'], 'Unless an effect specifically targets it, the Soul Core stays in those places.'],
  [2, 'What is the True Release state?', ['A Spirit at Lv2 with the Soul Core on it', 'Any Lv3 Spirit', 'A Spirit with no cores', 'A Spirit attacking twice'], 'Lv2 with the Soul Core on it is True Release.'],
  [2, 'How does a Token enter play?', ['It enters play only by effects and is not summoned', 'It is summoned from the Hand', 'It is added to the Deck', 'It is paid for with the Soul Core'], 'Tokens are prepared outside the deck and enter only by effects; sending one out is not a summon.'],
  [2, 'A card text contradicts a rule. Which wins?', ['The card', 'The rule', 'The player who went first', 'The card with the lower cost'], 'The card text beats the general rule.'],
  [2, 'An effect says "cannot" and another says "can". Which wins?', ['"Cannot"', '"Can"', 'The newer effect', 'The Magic card'], 'Prohibitions beat permissions.'],
  [2, 'An effect needs 2 targets but only 1 exists. What happens?', ['It resolves with the 1 target', 'It does nothing', 'It targets a card in the Trash', 'The player chooses to cancel'], 'With fewer targets than asked, the effect resolves with what exists; with no target it is not done.'],
  [2, 'Can "up to 2" choose 0 targets?', ['Yes', 'No', 'Only for Magic', 'Only in Standard'], 'Up to allows zero.'],
  [2, 'Does an effect that affects "all" Spirits target them?', ['No', 'Yes', 'Only for opposing ones', 'Only for Nexus'], '"All" does not target.'],
  [2, 'A player has no card to draw. When do they lose?', ['At their own Start Step', 'At once', 'At the end of the match', 'When they next draw by an effect'], 'The Deck-out loss is checked at the player\'s own Start Step.'],
  [2, 'In what order do the players decide on the starting redraw?', ['In turn order, first player first', 'Second player first', 'At the same time', 'The loser of the coin toss first'], 'Redraws are decided in turn order.'],
  [2, 'What does Legacy / Inherit do when paying?', ['Removes EX-symbol cards from the Trash to count as symbols', 'Draws a card', 'Adds a core', 'Destroys a Spirit'], 'EX-symbol cards in the Trash can be removed while paying to count toward reduction.'],
  [2, 'Effects trigger while another effect is resolving. What happens?', ['The new ones resolve first', 'They are cancelled', 'They wait for the next turn', 'The opponent chooses'], 'Effects triggered during a resolution resolve before the rest continues.'],
  [2, 'Can you swap cores between your Spirits in the Main Step?', ['Yes, and that is not a depletion', 'No', 'Only the Soul Core', 'Only with Magic'], 'Moving cores freely in the Main Step is allowed and a swap is not a depletion.'],
  [2, 'Can many cores be put on one card?', ['Yes, there is no cap', 'Up to 5', 'Up to 10', 'Up to its cost'], 'There is no cap on cores on a card.'],
  [3, 'How is a Spirit\'s BP worked out?', ['Level BP plus or minus each modifier in order', 'The highest modifier only', 'Its cost times 1000', 'Printed BP only'], 'BP is the level BP with each modifier applied in order.'],
  [3, 'An effect gives -2000 BP and says "destroy it if it has 0 BP". When is that checked?', ['Once, when the effect is applied', 'Continuously', 'At the end of the turn', 'At the next Refresh'], 'The 0-BP check happens once, when the BP change is applied.'],
  [3, 'Can you exhaust an exhausted Spirit to make it heavy exhausted?', ['No, exhausting an exhausted Spirit is not heavy exhaust', 'Yes', 'Only with Magic', 'Only on your turn'], 'Heavy exhaust is its own effect; plain exhaust on an exhausted Spirit does nothing special.'],
  [3, 'What does a Spirit in waiting state respond to?', ['Only effects that make it leave', 'All effects', 'No effects at all', 'Only your Magic'], 'In the waiting state only "leave" effects work, but other effects can still refer to it.'],
  [3, 'When is a cost fixed?', ['Before paying', 'After paying', 'When the card resolves', 'At the end of the turn'], 'The cost is fixed first, then paid; a declared card must be paid or the board is restored.'],
  [3, 'Soul Magic is paid with...', ['Just the Soul Core and a symbol of its colour on your Field', 'Three cores', 'Any card from the Hand', 'Life'], 'Soul Magic needs only the Soul Core plus one symbol of the colour on your Field.'],
  [3, 'Which effects are resolved first when several trigger?', ['Constant effects, then timed ones in the turn player\'s order', 'The opponent\'s', 'Magic first', 'In random order'], 'Constant effects first; timed ones in the turn player\'s order.'],
  [3, 'When the attacker left the Field during a battle, what still happens?', ['Flash and end-of-battle effects, but no block and no Life loss', 'The battle is cancelled', 'The defender is destroyed', 'The attacker comes back'], 'The battle goes on without the attacker: no block, no Life loss.'],
  [3, 'Standard format uses which cards?', ['Cards with the current letter block icon (block A until March 2027)', 'Every card ever printed', 'Only Contract cards', 'Only Spirits'], 'Standard is limited to the rotating block icon pool.'],
  [3, 'What does a Nexus deployed with no core on it become?', ['Level 1', 'Destroyed', 'Level 0', 'Level 2'], 'A Nexus deployed without cores is treated as Lv1.'],
  [3, 'What does the Burst area allow per turn in Aeterna?', ['One set', 'Three sets', 'Unlimited sets', 'None'], 'Aeterna follows the rule of one Burst set per turn.'],
];
const QUIZ_KEY = 'aeterna.quiz.v1', QUIZ_LV = ['', 'Basic', 'Intermediate', 'Advanced'];
function quizBest() { try { const o = JSON.parse(localStorage.getItem(QUIZ_KEY)); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
function quizSave(lv, n) { try { const o = quizBest(); if (!(o[lv] >= n)) o[lv] = n; localStorage.setItem(QUIZ_KEY, JSON.stringify(o)); } catch (e) { /* blocked: this visit only */ } }
/** the 10 questions of a round: the level's questions in a day-seeded order, each with its options shuffled to a fixed place */
function quizRound(lv, seed = dayNo ? dayNo() : 0) {
  const pool = QUIZ_BANK.map((q, i) => ({ q, i })).filter(x => x.q[0] === lv);
  const rnd = n => { seed = (seed * 1103515245 + 12345 + n) % 2147483648; return seed; };
  pool.sort((a, b) => rnd(a.i) % 1009 - rnd(b.i) % 1009);
  return pool.slice(0, 10).map(({ q, i }) => { const pos = (i * 7 + 3) % 4, opts = q[2].slice(1); opts.splice(pos, 0, q[2][0]); return { q: q[1], opts, a: pos, why: q[3] }; });
}
async function quizPlay(lv) {
  const R = quizRound(lv); let ok = 0;
  for (let k = 0; k < R.length; k++) {
    const r = R[k];
    const pick = await modal({ uiOnly: true, title: `${QUIZ_LV[lv]} quiz · ${k + 1} / ${R.length}`, html: `<p>${esc(r.q)}</p>`, buttons: r.opts.map((o, j) => ({ label: o, cls: 'blue', value: j })).concat([{ label: 'Stop', cls: 'cancel', value: null }]) });
    if (pick == null) { renderQuiz(); return; }
    const right = pick === r.a; if (right) ok++;
    await modal({ uiOnly: true, title: right ? 'Correct' : 'Not quite', html: `<p>${right ? '' : `Answer: <b>${esc(r.opts[r.a])}</b><br>`}${esc(r.why)}</p>`, buttons: [{ label: k + 1 < R.length ? 'Next' : 'Finish', cls: 'primary', value: true }] });
  }
  quizSave(lv, ok); if (ok === R.length) statsFlag('quiz');
  await modal({ uiOnly: true, title: 'Quiz finished', html: `<p>You answered <b>${ok} / ${R.length}</b> correctly in the ${QUIZ_LV[lv]} round. Best: <b>${quizBest()[lv]} / ${R.length}</b>.</p>`, buttons: [{ label: 'Close', cls: 'primary', value: true }] });
  renderQuiz();
}
function renderQuiz() {
  const el = $('quiz-tiles'); if (!el) return; const b = quizBest();
  el.innerHTML = [1, 2, 3].map(l => `<button class="btn lg" data-a="quiz" data-v="${l}"><b>${QUIZ_LV[l]}</b> <span class="mut">${b[l] != null ? `best ${b[l]} / 10` : '10 questions'}</span></button>`).join('');
}
