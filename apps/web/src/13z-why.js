/* ---------------------------------------------------------------------
   v0.228.0 (CrossOver gap plan, D3/D6): "why did that happen?" for the game log.
   Each log line that matches a known pattern gets a "?" mark; tapping the line opens a short explanation in our own words. The table is
   display only (it never changes the match) and is matched against the English log lines the engine writes. Lines that match no pattern
   stay plain. The same table feeds the rule button in the card sheet (whyFor).
   --------------------------------------------------------------------- */
/** @type {Array<[RegExp, string]>} */
const LOG_WHY = [
  [/^First turn: the Core Step is skipped/, 'The player who goes first skips the Core Step on the first turn (and cannot attack that turn), so the first player does not get an extra core.'],
  [/ goes first\.?$/, 'The coin-toss winner chooses who takes the first turn.'],
  [/redrew its starting hand|redraws|redraw/i, 'Once at the start, a player may put the whole starting hand back and draw a new one (a mulligan).'],
  [/Refresh Step/, 'Refresh Step: exhausted cards stand up again and the cores in the Trash go back to the Reserve.'],
  [/adds \d+ cores? from the Void to the Reserve/, 'Core Step: the turn player adds one core from the Void to the Reserve.'],
  [/ draws (a card|\d+ cards?)\./, 'Draw Step: the turn player draws one card (effects can draw more). A player who must draw from an empty Deck loses.'],
  [/ summons .*\(paid/, 'Summon: the cost is paid with Reserve cores (colour-matching cards on your Field lower it). The new Spirit needs at least one core on it, otherwise it is depleted. Paid cores go to the Trash and come back at Refresh.'],
  [/ casts .*\(paid/, 'Magic is paid like a Spirit. Its effect happens once, then the card goes to the Trash. Cards with Flash can also be cast in the Flash windows of a battle.'],
  [/ deploys .*\(paid/, 'A Nexus is deployed like a Spirit and stays on the Field, supporting your Spirits with its effects.'],
  [/ attacks with /, 'Attack Step: a ready Spirit can attack. It becomes exhausted when it attacks. The opponent may block with one ready Spirit.'],
  [/ is not blocked: .* loses \d+ Life/, 'Nobody blocked, so the attack reduces the defender\'s Life by the Spirit\'s symbols. Each lost Life is a core that goes to the Reserve.'],
  [/ blocks with /, 'A ready Spirit may block an attack. Compare BP: the higher BP wins and the lower is destroyed; on a tie both are destroyed.'],
  [/ is destroyed\.?$/, 'A Spirit is destroyed by losing a battle, by reaching 0 BP, or by an effect. Its cores go to the Reserve and the card goes to the Trash.'],
  [/ is depleted/, 'Depleted: a Spirit or Nexus with no core left on it is destroyed. This happens when cores are removed from it or too few were put on it.'],
  [/ levels up .* to Lv\d/, 'Putting more cores on a Spirit raises its level. A higher level can have more BP and different effects.'],
  [/ gets [+\-−]\d+ BP/, 'An effect changed the Spirit\'s BP. The text says how long it lasts (this battle or this turn).'],
  [/effect skipped: condition not met/, 'The effect has a condition and it was not true when the effect tried to resolve, so nothing happened.'],
  [/can't be blocked/, 'An effect stops Spirits that meet its description from blocking this attack.'],
  [/must attack/, 'An effect forces that Spirit to attack at the start of the Attack Step if it is able to.'],
  [/can't reduce .* Life/, 'An effect prevents this attack from taking Life, so the defender keeps all their Life.'],
  [/ returns to the Hand/, 'The card was returned to its owner\'s Hand. Cores that were on it go to the Reserve.'],
  [/ banishes /, 'Banished cards are removed from the game zone they came from into the Banished zone; they do not come back to the Deck.'],
  [/Burst/, 'Burst: a set card with a Burst effect can flip by itself when its stated condition happens (most often when Life is reduced) and its effect is used without paying.'],
  [/ ends the turn/, 'End Step: end-of-turn effects happen, then the turn passes to the opponent.'],
  [/wins: .* Life reached 0/, 'A player loses as soon as their Life reaches 0.'],
  [/^— Turn \d+/, 'A new turn begins: Start, Core, Draw, Refresh, Main, Attack, End (Standard also has a second Main Step).'],
  [/^Effect · .*\((summoned|attacks|activate|end step)\)/, 'Triggered effect: the card says when it happens ([When Summoned], [When Attacks], [Invoke] or [Your End Step]) and the text after the dash is what it does.'],
];
/** the explanation for one log line, or '' */
function whyFor(t) { for (const [re, s] of LOG_WHY) if (re.test(t)) return s; return ''; }
function logRowsHTML(lines) {
  return lines.map(t => { const w = whyFor(t), tc = /^— Turn /.test(t) ? ' log-turn' : ''; return w ? `<div class="why${tc}" data-a="why" role="button" tabindex="0" aria-expanded="false">${esc(t)}<i aria-hidden="true">?</i><p hidden>${esc(w)}</p></div>` : `<div${tc ? ' class="log-turn"' : ''}>${esc(t)}</div>`; }).join('');
}
function whyToggle(el) { const p = el && el.querySelector('p'); if (!p) return; p.hidden = !p.hidden; el.setAttribute('aria-expanded', String(!p.hidden)); }
