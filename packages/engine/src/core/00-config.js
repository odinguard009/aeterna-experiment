"use strict";

/* =====================================================================
   AETERNA - engine (version: VERSION in 01-cards.js)
   Rules: official Eternal Rule Manual (17.x) and Standard Comprehensive Rules (1.x).
   Cards: built-in Saga 15-17 pack (data/cards, embedded below), user-imported JSON, and generic "Training" vanilla cards for sims.
   Unofficial non-commercial fan project; card names, text and trademarks belong to their owners.
   ===================================================================== */

const SIM = new URLSearchParams(location.search).has('sim');   // dev: CPU plays both sides
let TRAIN_FIXTURES = 'BS_FIXTURES' in globalThis;   // test builds only (headless.mjs defines BS_FIXTURES, tests/unit/lib/game.mjs flips this line): the vanilla Training cards exist for sims and unit tests, never in the product
const STEPS = ['START', 'CORE', 'DRAW', 'REFRESH', 'MAIN', 'ATTACK', 'END'];
const STEPS_STANDARD = ['START', 'CORE', 'DRAW', 'REFRESH', 'MAIN', 'ATTACK', 'MAIN 2', 'END'];
/* Formats (official): Eternal = every card except the banned list; Standard = only cards with a letter block icon
   (Apr 2026 - Mar 2027: block "A" only) and it adds the Second Main Step. */
const FORMAT_KEY = 'bse.format';
let FORMAT = 'standard';      // default format (owner, 2026-10-21); a saved choice below wins
try { const v = localStorage.getItem(FORMAT_KEY); if (v === 'standard' || v === 'eternal') FORMAT = v; } catch (e) { /* blocked */ }
const STANDARD_BLOCKS = ['A'];
const BAN_LIST_INFO = { effective: '2026-09-01', next: '2026-11-21', checked: '2026-11-13', source: 'battlespirits.com/rule/limited.php (revision applied from 2026-11-21, announced 2026-10-30; news 2026-11-06)', standard: 'no Standard list exists on the official page (checked 2026-11-08): the one list is for the Eternal qualifiers', limit20: 'P16-26 (Limited<20>, not a library card)' };      // session_start.sh warns when `effective` is older than 30 days
const BANNED = new Set(["BS01-124", "BS01-132", "BS02-063", "BS02-085", "BS02-097", "BS02-099", "BS03-030", "BS04-088", "BS04-089", "BS04-096", "BS04-105", "BS10-006", "BS10-108", "BS10-111", "BS11-X02", "BS12-039", "BS12-X02", "BS13-059", "BS13-071", "BS16-X03", "BS26-016", "BS28-082", "BS32-011", "BS32-074", "BS38-RV003", "BS38-RVX02", "BS39-049", "BS39-051", "BS39-052", "BS39-055", "BS39-057", "BS39-059", "BS40-X06", "BS41-063", "BS43-X04", "BS44-10THX01", "BS45-024", "BS45-090", "BS48-X06", "BS52-017", "BS52-019", "BS52-058", "BS52-CP08", "BS52-RV002", "BS52-X01", "BS52-X06", "BS53-XX02", "BS54-X03", "BS55-075", "BS56-021", "BS56-072", "BS56-075", "BS56-RV006", "BS57-011", "BS57-078", "BS57-083", "BS59-X07", "BS60-051", "BS61-062", "BS64-X02", "BS66-068", "BS70-078", "BS72-019", "BSC22-CP01", "BSC22-CP02", "BSC32-031", "BSC48-015", "BSC50-031", "CB05-055", "EX017", "P043", "SD02-014", "SD27-001", "SD41-RVX01", "SD54-015", "SD68-007"]);
const LIMITED1 = new Set(["BS02-093", "BS02-X08", "BS03-148", "BS03-X11", "BS04-082", "BS06-084", "BS08-066", "BS08-X32", "BS11-082", "BS12-052", "BS13-062", "BS13-063", "BS15-063", "BS21-X07", "BS26-075", "BS30-035", "BS31-017", "BS31-112", "BS32-048", "BS33-019", "BS35-005", "BS35-X04", "BS37-X05", "BS38-RV028", "BS39-036", "BS39-039", "BS39-054", "BS41-XX01", "BS42-007", "BS42-069", "BS43-RVX06", "BS45-X01", "BS46-056", "BS46-X05", "BS48-019", "BS48-025", "BS50-015", "BS50-X03", "BS51-042", "BS51-10THX01", "BS51-CP04", "BS52-010", "BS52-032", "BS52-TX01", "BS52-X09", "BS55-TX04", "BS55-X02", "BS56-022", "BS56-025", "BS57-X07", "BS58-TCP02", "BS60-063", "BS60-064", "BS60-083", "BS64-059", "BS70-013", "BS72-023", "BS73-TCP01", "BS75-054", "BSC05-018", "BSC29-007", "BSC49-075", "BSC50-033", "CB05-XX01", "CB08-X02", "CB13-X05", "LM17-01", "LM19-02", "P073", "SD03-001", "SD03-012", "SD10-009", "SD39-X01", "SD43-RV001", "SD51-004", "SD51-005", "SD51-X02", "SD53-014", "SD55-011", "SD55-TX01", "SD57-006"]);
const BAN_UPCOMING = { '2026-11-21': ['BS02-106', 'BS46-RV012', 'BS04-102', 'BS46-RV011', 'BS11-075', 'BS46-RV010', 'BS17-073', 'BS46-RV009', 'BS31-105', 'BS56-076'] };      // official revision: banned from that date (loop with BS77-CX01); active once the local date reaches it
{ const today = new Date().toISOString().slice(0, 10); for (const d in BAN_UPCOMING) if (d <= today) BAN_UPCOMING[d].forEach(i => BANNED.add(i)); }
const normCardNo = id => String(id || '').trim().toUpperCase();
/* Ban lists per format: the official list is the Eternal one; Standard has none yet (BAN_LIST_INFO.standard), so it is empty and a later Standard list is added to this table. */
const BAN_LISTS = { eternal: { banned: BANNED, limit1: LIMITED1 }, standard: { banned: new Set(), limit1: new Set() } };
const banStatus = (id, format) => { const L = BAN_LISTS[format === 'standard' ? 'standard' : 'eternal'], k = normCardNo(id); return L.banned.has(k) ? 'banned' : L.limit1.has(k) ? 'limit1' : null; };      // no format = Eternal list
/* PF2: printed deck limits beat the 3-copy rule ('any number' = Infinity); the official list (Limited<1>, Limited<20> P16-26) beats card text */
const COPY_LIMIT = Object.assign({ 'BS46-058': 20, 'BS67-085': 20, 'CB07-043': 20, 'CB13-048': 29, 'CB15-012': 5, 'CB25-002': 40, 'CB27-007': 5, 'P16-26': 20, 'P21-G01': 1, 'P21-G02': 1, 'P21-G03': 1, 'SJ15-02': 1 },
  Object.fromEntries('BS28-020 BS40-023 BS68-024 BS75-021 CB01-032 CB02-060 CB02-061 CB04-014 CB05-053 CB08-061 CB08-077 CB12-017 CB18-003 CB23-018 CB24-X03 CB24-X05 CB25-002 CB28-002 CB29-020 CP13-01 P15-17 SD54-004'.split(' ').map(i => [i, Infinity])));
const maxCopies = (id, format) => { const s = banStatus(id, format); return s === 'banned' ? 0 : s === 'limit1' ? 1 : COPY_LIMIT[normCardNo(id)] || 3; };
function standardLegal(id) { const b = CARDS[id] && CARDS[id].block; return !!b && STANDARD_BLOCKS.includes(String(b).toUpperCase()); }
function legalityOf(id, format) {            // -> null when legal, else a short reason
  const st = banStatus(id, format);
  if (st === 'banned') return 'banned';
  if (format === 'standard' && !standardLegal(id)) return `not Standard-legal (block ${(CARDS[id] && CARDS[id].block) || 'unknown'})`;
  return null;
}
/* cores are unlimited: new cores enter the game from an infinite supply (p.made counts them); the Soul Core is a separate core */
const ABORT = { abort: true };
const other = k => (k === 'player' ? 'opponent' : 'player');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/* v0.31 Title Case for every dialog button label (owner request, issue #6): capitalise the first letter of each word, minor words stay lower case except as the first word; existing capitals (LV2, BP, HEADS, card names) are kept. */
const TC_MINOR = new Set('a an the and or nor but of to in on at by for from with as per vs via into'.split(' '));
const titleCase = s => { let first = true; return String(s == null ? '' : s).split(' ').map(w => {
  const m = /^([^A-Za-z]*)([a-z])(.*)$/.exec(w);
  if (m && (first || !TC_MINOR.has(m[2] + m[3]))) w = m[1] + m[2].toUpperCase() + m[3];
  if (/[A-Za-z]/.test(w)) first = false; return w; }).join(' '); };
/* 2026-11-08 owner review: one way to write a rule word or label: underscores become spaces, an all-capital word (ADVENT,
   HEAVY_EXHAUST) is written as a normal word, known abbreviations stay capital, then the usual Title Case. Display only. */
const TC_ABBR = new Set(['BP', 'LV', 'CPU', 'EX', 'X', 'XX', 'XV', 'CP', 'AX', 'TX', 'RV', 'PC', 'OK', 'ID']);
const termCase = s => titleCase(String(s == null ? '' : s).replace(/_/g, ' ').split(' ').map(w => (/^[A-Z][A-Z'-]{2,}$/.test(w) && !TC_ABBR.has(w) ? w[0] + w.slice(1).toLowerCase() : w)).join(' '));
/* v0.26 seeded randomness: every match has a seed (G.rec.seed), so the same seed + decks + inputs replay the same match (idea from the Aegis input record). mulberry32. */
let RNG_STATE = 1;
/* Aeterna house rule (owner, 2026-10-21): the Key Card — one card per deck (any type since 2026-11-08) marked in the deck builder; while no copy of it is
   in the Hand or on the Field, a draw from the Deck takes a Key copy with KEY_WEIGHT times the natural chance (owner 2026-11-15: +20%, was 2x per copy; docs/mechanics/key-spirit.md). */
const KEY_WEIGHT = 1.2;
function seedRng(seed) { RNG_STATE = (seed >>> 0) || 1; }
function rng() { let t = RNG_STATE = (RNG_STATE + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/* owner 2026-11-15: match seeds come from the browser's cryptographic source; Math.random only where crypto is missing */
const newSeed = () => { try { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0] || 1; } catch (e) { return (Math.floor(Math.random() * 4294967295) >>> 0) || 1; } };
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function removeFrom(arr, x) { const i = arr.indexOf(x); if (i >= 0 && G && G.p && (arr === G.p.player.spirits || arr === G.p.opponent.spirits)) bp0Scan(); if (i >= 0) { arr.splice(i, 1); if (G && G.p && (arr === G.p.player.hand || arr === G.p.opponent.hand)) handLess(arr, x); if (x && x.faceDown) delete x.faceDown; } return i >= 0; }      // faceDown: only while in the Removed Zone

const KEYWORD_GLOSSARY = {
  'ADVENT': 'Place this card from your Hand on top of a Spirit that meets its Advent condition. No cost is paid, but you must move your Soul Core as the card says. Cores on the source stay. Advent is not a summon.',
  'CONTRACT_ADVENT': 'Flash: by sending your Soul Core to the Trash, stack this card from your Hand onto your target Spirit (it needs the family / counters the card names). Cores on the target stay. Advent is not a summon, but "When Advents" effects activate.',
  'MANIFEST': 'Flash: by sending your Soul Core to the Trash and paying one core from the target Nexus, summon this card from your Hand. It needs the target and counters the card names.',
  'CONTRACT': 'Contract cards: only one type (up to 3 copies) per deck, and one can be added to your starting Hand. When it would leave the Field because of the opponent, it may enter Soul State instead.',
  'BURST': 'Set face down in the Burst Area once per turn from your Hand (no cost). When its condition is met, flip it and use its effect without paying the cost.',
  'Change': 'Change <cost>: from the Hand or Trash this Spirit can be used as Magic for the Change cost; it then replaces one of your Spirits.',
  'MIRAGE': 'Set face up in the Burst Area once per turn (pay the Mirage cost) to use its Mirage effect.',
  'HEAVY_EXHAUST': 'Card turned upside down. It cannot attack or block, and one Refresh turns it into a normal Exhausted card.',
  'FLASH': 'An effect usable in your Main Step and in the Flash Timing during battle.',
  'MAGIC': 'Magic cards are cast from your Hand: pay the cost, use the effect, then the card goes to the Trash. [Main] Magic is cast in your Main Step. [Flash] Magic can also be cast in the Flash Timings of a battle, by either player.',
  'RUMBLE': 'During Attack: at the end of the battle, discard X cards from the opposing decktop, minus the cost of the blocking Spirit card that is now in the opposing Trash (the attacker must still be on the Field).',
  'AMPLIFY': 'Amplify: for each matching Spirit you control, during this battle, this Spirit gains +N BP (printed as {{Amplify|family +N}}).',
  /* PF8 m (2026-11-15): notes for the most used template chips that had none; own wording, rule source: the Fandom keyword pages of the same name */
  'GRAND_SKILL': 'Grand Skill N: an ability of a Grandwalker Nexus. Send N cores from that Nexus to the Void to use the effect printed after it, at the timing it states.',
  'CONTRACT_SKILL': 'Contract Skill N: an ability of a Contract Grandwalker Nexus. Send N cores from it to the Void to use the effect; these effects also give you counters. It is not a Grand Skill: effects that name Grand Skill do not apply to it.',
  'ULTIMATE_TRIGGER': 'Ultimate Trigger: send the top card of the opposing Deck to the Trash. If its cost is lower than this Ultimate\'s cost it is a hit and the effect after it happens; otherwise it is a guard. Double / Triple / Quadruple Trigger send that many cards, one hit per lower-cost card.',
  'SPIRIT_SOUL': 'Spirit Soul <symbol>: while you summon an Ultimate card, this Spirit has one extra symbol of the named kind.',
  'CATALYZE': 'Catalyze <colour> (When Attacks): by sending the Soul Core on this Spirit to the Trash, activate your set Soul Burst of that colour at once.',
  'WHIRLWIND': 'Whirlwind N: heavy exhaust N opposing Spirits / Ultimates (turned upside down; one Refresh only makes them Exhausted). Charge effects do not raise N.',
  'DIGIVOLUTION': 'Digivolution <condition> (start of your Attack Step): return this Spirit to your Hand to summon, without paying the cost, a "Champion" family Spirit from your Hand that meets the condition.',
  'SUPER_DIGIVOLUTION': 'Super Digivolution <condition> (When Attacks): return this Spirit to your Hand to summon, without paying the cost, an "Ultimate" family Spirit from your Hand that meets the condition.',
  'GRANDPHOSIS': 'Grandphosis N: send N cores from this Grandwalker Nexus to the Void. During this turn it is also a Spirit with the printed BP (it can attack and block), and only Grandwalker Nexuses can destroy it.',
  'FRIEND': 'Friend <costs> (When Attacks, or the timing printed): you may reveal the top card of your Deck. If it is a Spirit of a named cost and the named family, summon it exhausted without paying the cost; otherwise it goes to the Trash.',
  'MY_UNIT': 'My Unit N (When Attacks): with N refreshed "Diva" family Spirits you control placed next to this Spirit (left, right or both sides), the extra effect printed after it activates.',
  'ULTRA_HEAVY_ARMOR': 'Ultra Heavy Armor <colours>: this Spirit is unaffected by every opposing effect of the named colours.',
  'ICE_WALL': 'Ice Wall <colours> (opposing turn): when the opponent uses a Magic card of a named colour, you can exhaust this Spirit to negate that Magic\'s effect.',
  'BUNSHIN': 'Bunshin N: place up to N cards from your decktop face down on your Field and put cores from your Reserve on them; each becomes a green Cost 0 "Bunshin" family Spirit (Lv1: 1 core, BP 3000, one green symbol). Bunshin Spirits can\'t be braved, advented onto or swapped, and are discarded when they would go to the Hand.',
  'BRAVE_ENGAGE': 'Brave Engage <condition> (once per game per card name): when this Brave combines with a Spirit that meets the condition, you can activate the extra effect printed after it.',
  'ASTROMULET': 'Astromulet N (at the printed timing): you can put N cards from your decktop into the Removed Zone; when this puts a card of the named families there, the extra effect printed after it activates.',
  'FORM_CHANGE': 'Form Change <name> & Cost N (Invoke, Main Step; once per turn per card name): return this exhausted Spirit to the Hand, then summon a Cost N "<name>" with a different card name from your Hand without paying the cost.',
  'VPS_ARMOR': 'VPS Armor: Cost N or less: this Spirit is unaffected by opposing effects whose original cost is N or less. It does not count as PS Armor.',
  'PS_ARMOR': 'PS Armor: Cost N or less: this Spirit is unaffected by opposing effects of cost N or less.',
  'BARRAGE': 'Barrage: Cost N or less: this Nexus is unaffected by opposing effects of cost N or less.',
  'WINDSTORM': 'Windstorm N (When Attacks): when this Spirit is blocked, the opponent exhausts N Spirits they control.',
  'MEALTIPLY': 'Mealtiply: Cost N or less (When Summoned): you can reveal the top two cards of your Deck and summon one Cost N or less "Drifting Spirit" family Spirit among them without paying the cost; the rest are discarded.',
  'POISON_BLADE': 'Poison Blade N (at the printed timing): put N cards from the opposing decktop face down under opposing Spirits/Ultimates; when such a card leaves the Field, the cards under it are discarded.',
  'ARMED_INTERVENTION': 'Armed Intervention (Flash, during the opposing Attack Step): you can summon this card from your Hand for the cost and reduction printed in the keyword instead of its own; effects that change the card\'s own cost do not change this one.',
  'ARMOR_DIGIVOLUTION': 'Armor Digivolution (at the printed timing): return one card named in the condition from your Field to your Hand and pay the printed cost to summon this card from your Hand.',
  'LOAD': 'Load N (at the printed timing): you can put N cards from your decktop face down under your Steel Contract card, even while it is in Soul State or not yet advented.',
  'DIVA_RUSH': 'Diva Rush N: the effect applies while you control N or more Spirits whose team names are all different.',
  'FUNNEL': 'Funnel N (Flash, either Attack Step, once per turn): destroy any number of opposing Spirits whose BP adds up to N or less; paying one more cost adds the extra effect printed after it.',
  'CAMOUFLAGE': 'Camouflage N: when the opponent would target this Spirit with a Spirit effect, they must pay N cost or they cannot target it.',
  'SIX_HEAVEN_RUSH': 'Six Heaven Rush (N symbol colours): the effect applies while the symbols you control show N or more different colours. It is not plain Rush, so effects that name Rush do not count it.',
  'CHOU_HENSHIN': 'Chou Henshin (Flash, usable from the Hand): pay the printed cost and resolve the effect; then either discard this card or swap it in, refreshed, for the named Spirit you control that was not advented (Soul State included).',
  'DISPERSION': 'Dispersion N (when this Spirit battles): a Magic card you use that targets one opposing Spirit/Ultimate targets N of them instead.',
  'TWINKLE_TRACE': 'Twinkle Trace (colour) (start of your Attack Step): if this Spirit meets the printed condition, you can stack a card of that colour from your Hand onto it by Advent.',
  'SUMMON_BOLT': 'Summon Bolt: cost N (when this Spirit battles): at the end of the battle you can destroy this Spirit to summon a cost N Spirit of the same family from your Hand without paying its cost.',
  'RESONANCE': 'Resonance (names) (when this Spirit attacks): you can reveal your decktop card; if it carries a named name, summon or deploy it without paying its cost; otherwise it is discarded.',
  'COUNT_BREAK': 'Count Break N (when this Spirit attacks): send N cores from your Counter Area to the Void to add the printed effect. Count Break can be used only once per game.',
  'EXCHANGE': 'Exchange: this card in your Hand can trade places, refreshed, with the named Spirit you control at the printed moment (one wording on attack/block once per turn, another as a Flash by putting a Void core on the named Spirit).',
  'ASSEMBLE': 'Assemble N (when summoned, once per turn): reveal N cards from your decktop, summon any number of the named family among them without paying the cost, and put the rest on the deck bottom.',
  'FLAG_CONTRACT_ADVENT': 'Flag Contract Advent: an Advent that can also stack onto a Nexus meeting the condition (send your Soul Core to the Trash). A Flag Nexus that is not in Soul State needs at least one core on it. It also counts as Advent and Contract Advent.',
  'SEAL_FLAG_CONTRACT_ADVENT': 'Seal Flag Contract Advent (once per turn per name): a Flag Contract Advent paid by sending your Soul Core to your Life instead of the Trash, so it also counts as Seal; effects that treat the Soul Core as sent to the Trash do not help it.',
  'ULTRA_CONTRACT_ADVENT': 'Ultra Contract Advent (once per turn per name): stack this from your Hand onto the named target (Soul State or pre-advent included), then send your Soul Core from anywhere, the Trash included, onto it. Cannot target a Spirit that already holds the Soul Core.',
  'REVERSE_CONTRACT_ADVENT': 'Reverse Contract Advent (once per turn per name): stack this from your Hand onto the named target (Soul State or pre-advent included) by sending your or the opposing Soul Core to the Trash, or by removing one opposing counter.',
  'FINAL_CONTRACT_ADVENT': 'Final Contract Advent: stack this from your Hand onto your target Ultimate by removing your Soul Core from the game (from your Field or Reserve).',
  'GRAND_ADVENT': 'Grand Advent: stack this from your Hand onto your target Spirit by sending your Soul Core to the Trash or by moving a core from your Grandwalker Nexus to a Spirit you control.',
  'TENMA_ADVENT': 'Tenma Advent: a Grand Advent whose Grandwalker Nexus core must come from a Heavenly Demon King family Grandwalker Nexus.',
  'ULTRA_ADVENT': 'Ultra Advent: stack this from your Hand onto your target Spirit by putting your Soul Core from your Reserve or Trash onto a Spirit of the named family you control.',
  'ULTRA_THUNDER_ADVENT': 'Ultra Thunder Advent: an Ultra Advent whose Soul Core goes onto a Thunderive family Spirit.',
  'NEO_CORE_CHARGE': 'Neo-Core Charge (Grandwalker Nexus): when your target Spirit is summoned, +1 core to this Nexus; and once per turn per name, when it is deployed, send three decktop cards to the Trash and +1 core for each target card among them. Advents do not charge it.',
  'DOUBLE_ULTIMATE_TRIGGER': 'Double Ultimate Trigger: send two cards from the opposing decktop to the Trash; each one cheaper than this Ultimate is a hit. The effect applies per hit, and Double Hit adds more when both hit. One hit is not a guard.',
  'OCTA_ULTIMATE_TRIGGER': 'Octa Ultimate Trigger: send eight cards from the opposing decktop to the Trash; each one cheaper than this Ultimate is a hit, and the effect applies once per hit.',
  'BUDDY': 'Buddy: two Spirits can Contract Advent onto the same Contract Spirit, one on its left and one on its right.',
  'ULTIMATE_UNSHEATHE': 'Ultimate Unsheathe (when summoned): summon any number of the named family Braves from your Hand up to the printed total cost; draw one card for each Brave summoned this way.',
  'CURRENT': 'Current (named family, cost N; Flash in your Attack Step): exhaust this Spirit to give one of your cost N or more Spirits of that family an extra Green symbol for this battle.',
  'SHAMANISM': 'Shamanism (named family, cost N or less; at the printed timing): you can summon a Spirit card of that family with cost N or less from your Trash.',
  'ILLUSIVE_ARMOR': 'Illusive Armor (colours): this Spirit cannot be blocked and is unaffected by opposing Spirit/Brave/Nexus/Magic effects of the named colours.',
  /* PF8 (2026-11-15): notes for the last 35 template chips without one; own wording. Sources: the Fandom keyword page of the same name
     (Advent page for DK Grand Advent), the card texts that print the chip, and the Sumcon / ADVENT / CONTRACT_ADVENT notes above for the
     three template labels (Summon/Advent Condition, Advent Condition, Contract Advents) */
  'SUMMON/ADVENT_CONDITION': 'Summon/Advent Condition: this Ultimate can be summoned or advented only while you meet the condition printed after it.',
  'ADVENT_CONDITION': 'Advent Condition: what the Spirit you stack onto must meet (cost, level, family ...) for an Advent. Some effects let you use the condition shown here instead of the card\'s own.',
  'CONTRACT_ADVENTS': 'Contract Advents: the moment a card is stacked onto its target by Contract Advent; effects that wait for it activate then.',
  'ULTRA_MANIFEST': 'Ultra Manifest (once per turn per name, at the printed timing): with the named Contract Grandwalker Nexus and enough counters, summon this card from your Hand by putting your Soul Core on it and +1 core from the Void on that Nexus; the other summon costs count as paid. It also counts as Manifest.',
  'TOP_GUN': 'Top Gun Cost N (Flash): while you control no Spirits other than Braves, you can summon this card from your Hand for the Top Gun cost and reduction instead of its own.',
  'WAR_CATALYZE': 'War Catalyze <colour> (When Attacks): by sending your Soul Core, or a core from your Grandwalker Nexus, to the Trash, activate one of your set Soul Bursts of that colour at once.',
  'TWINKLE_CATALYZE': 'Twinkle Catalyze <colour> (When Advents): activate one of your set Soul Bursts of that colour at once; afterwards you can set a card with a Burst effect from your Hand. It is not Catalyze, so "activated via Catalyze" bonuses do not apply.',
  'GREAT_ASSAULT': 'Great Assault N (When Attacks): up to N times per turn this Spirit can be refreshed by exhausting one of your Nexuses; each refresh this way discards five cards from the opposing decktop.',
  'GRAND_ASSAULT': 'Grand Assault N (When Attacks): up to N times per turn you can exhaust a Nexus or Grandwalker Nexus you control; each time, this Spirit refreshes twice and during this battle the cards in the opposing Hand and Removed Zone cost +2.',
  'DARK_ASSAULT': 'Dark Assault N (When Attacks): up to N times per turn you can send three cards in total from your Hand and decktop to the Trash; each time, this Spirit can refresh and you can raise the LV cost of one opposing Spirit/Nexus by +3 during this battle.',
  'TP_ARMOR': 'TP Armor LV N: this Spirit is unaffected by effects of opposing Spirits that are at level N (the level when the effect activates counts).',
  'MIRAGE_BOOST': 'Mirage Boost <colours> (When Attacks): discard your set Mirage to set a card of those colours with a Mirage effect from your Hand without paying its cost; if you do, the extra effect printed after it happens.',
  'MIRAGE_TRANCE': 'Mirage Trance <colours>: your set Mirage of those colours also activates its LV1/LV2 Nexus effects (its When Deployed effects stay off).',
  'MIRAGE_SYNCHRO': 'Mirage Synchro <family> (Your Attack Step): every Spirit of that family you control also activates the Attack Step Mirage effects (your / opposing / either) printed on it.',
  'MIRAGE_DRAIN': 'Mirage Drain <colours> (When Summoned): you can set a card of those colours with a Mirage effect from your Trash without paying its cost; if you do, send two cores from the opposing Field to the Trash, and put a core from the Void on this Spirit when that depletes an opposing Spirit/Ultimate.',
  'MIRAGE_FLASH': 'Mirage Flash <colours> (Flash, Your Attack Step; once per turn): put a core from the Void on your Life to use a Flash effect of your set Magic Mirage of those colours, other than its During Set effects, without paying the cost.',
  'ILLUSIVE_IMMORTALITY': 'Illusive Immortality: Cost N (Either Attack Step): when your Spirit of the printed cost is destroyed, you can summon this card from your Trash or set it as your Mirage, paying the cost. A Mirage already set is replaced and goes to the Trash.',
  'RESONANCE_BLAST': 'Resonance Blast <names> (When Attacks): reveal two cards from your decktop; you can summon or deploy one carrying a named name without paying its cost, and the rest are discarded.',
  'RELEASE': 'Release (Grandstone Nexus): when the printed condition happens (a summon or Rebirth of the named Spirits; Advent does not count), you can put one core from the Void on this Nexus. Several targets summoned at once still give one core.',
  'RINGING_CHARGE': 'Ringing Charge "<name>" (During Attack): at the end of the battle you can refresh one of your Spirits with that name. Ringing Charge can be used once per turn in total, even with several cards that have it.',
  'SIX_PEN_RUSH': 'Six Pen Rush N: the effect printed after it applies while you control N or more "Pentan"-named Spirits.',
  'DK_GRAND_ADVENT': 'DK Grand Advent: stack this from your Hand onto your target Spirit by sending your Soul Core to the Trash, or by moving a core from your "Dan Kuroto"-named Grandwalker Nexus to a Spirit you control.',
  'CHRONO_COUNT_BREAK': 'Chrono-Count Break 3/6 (When Attacks): send exactly three or six cores from your Counter Area to the Void for the matching effect printed after it. Only the six-core use is limited to once per game.',
  'SORTIE_REBIRTH': 'Sortie Rebirth (counters N or less): when your named Spirit is summoned, you can flip this Nexus; the Reborn Brave then braves onto your Spirit or stays as a Spirit. Only one Rebirth can be used at a time.',
  'COUNT_ARMOR': 'Count Armor <colours>: this Spirit is unaffected by opposing effects of the named colours, and gets the extra effect printed after it while you have the stated number of counters. It is not Ultra Heavy Armor or any other Armor.',
  'AURORA_ARMOR': 'Aurora Armor <colours>: this Spirit is unaffected by opposing effects of the named colours and gains every effect of a "Super-Stark" pre-advent card under it, ignoring levels. It is not Ultra Heavy Armor, so effects only Heavy Armor/Ultra Heavy Armor can stop still reach it.',
  'FIERCE_WINDSTORM': 'Fierce Windstorm N (Your Attack Step): the opponent can block only after exhausting N of their Spirits that are not blocking.',
  'FISH_TROOP': 'Fish Troop N (at the printed timing; once per turn per card name): send out N of your "Swordish" Tokens. Sending out a Token is not a summon.',
  'SILVER_ARM_UNLEASH': 'Silver Arm Unleash N (Your Attack Step): when your "Scalostle" family Brave Spirit attacks, you can send N cores from your "Nuadha" Grandwalker Nexuses to this Spirit; the effect printed after it works only if you did.',
  'INFINITE_UNLEASH': 'Infinite Unleash N (Your Attack Step): this Spirit can attack an opposing Spirit/Ultimate as its target without exhausting; by sending N cores from your "Rekka Yukimura" Grandwalker Nexuses to it, it attacks without exhausting even without such a target.',
  'YOMI_UNLEASH': 'Yomi Unleash N: an Unleash paid from your "Izanami" Grandwalker Nexuses: send N cores from one to this Spirit, and the part of the effect that asks for it happens.',
  'KAMIUMI_UNLEASH': 'Kamiumi Unleash N: an Unleash paid from your "Izanagi" Grandwalker Nexuses: send N cores from one to this Spirit, and the part of the effect that asks for it happens.',
  'ICE_UNLEASH': 'Ice Unleash N: an Unleash paid from your "Fremia" Grandwalker Nexuses: send N cores from one to this Spirit, and the part of the effect that asks for it happens.',
  'TIME_UNLEASH': 'Time Unleash N: an Unleash paid from your "Chronos" Grandwalker Nexuses: send N cores from them to this Spirit, and the part of the effect that asks for it happens.',
  'FLAME_UNLEASH': 'Flame Unleash N: an Unleash paid from your "Homura Toshiie" Grandwalker Nexuses: send N cores from one to this Spirit, and the part of the effect that asks for it happens.',
};
/* v0.205.1: printed rule words and timing tags that card text shows without explaining them. Own wording (reminders, not rule text);
   effect text marks each word as tappable (11-human.js fxMark) and the Learn glossary lists them. Aliases resolve in glossText (11-human.js). */
const TERM_GLOSSARY = {
  'Legacy': 'A Legacy Spirit can be summoned by banishing cards with an EX Symbol (from where its text says). Each EX Symbol card banished that way counts as "banished via this Legacy", and many Legacy effects get stronger with that number.',
  'True Release': 'A card with True Release reaches LV2 with only its Soul Core on it (True Release state). Effects that say "in True Release state" check for this. Higher levels still count the Soul Core as one core.',
  'Clash': 'Clash: while this Spirit attacks, opposing Spirits must block it if possible. Other effects can name "Spirits with Clash" (for example +BP in your Attack Step) and then apply only to Spirits that have this word.',
  'Rush': 'Rush <colour>: while you have a Field symbol of that colour, the effect printed after it takes place. Without the symbol the effect after it is skipped.',
  'Accel': 'Accel: use this card\'s Accel effect from your Hand by paying the Accel cost. Symbols on your Field reduce that cost. The card then goes where its text says (often the Removed Zone), not to the Trash.',
  'Invoke': 'Invoke Flash / Invoke Main: an ability usable at that timing. Pay the cost shown before the arrow (▶) in full; if you cannot, the effect after the arrow does not happen.',
  'Curse': 'Curse (When Attacks): when an opposing Spirit blocked this Spirit, that Spirit is destroyed at the end of the battle.',
  'True-Curse': 'True-Curse (Your Turn): when this Spirit leaves the Field because of the opponent, destroy an opposing Spirit/Ultimate.',
  'A.T. Field': 'A.T. Field (When Attacks/Blocks): in this battle this Spirit is unaffected by opposing effects, except those of an opposing Spirit with the Soul Core on it.',
  'Starlight Appeal': 'Starlight Appeal (When Attacks): the name of an attack effect of "Idol" cards that takes a core from this Spirit; do what the text after it says.',
  'AFO': 'AFO (All For One): this Spirit shares the printed effect with the cards its text names, pre-advent cards included.',
  'Seal': 'Seal: put your Soul Core from the place the card names onto your Life. While it sits in your Life you are Sealed, and "During Seal" effects are active.',
  'Unleash': 'Unleash N: when the trigger happens you can send N cores from the named Grandwalker Nexus to this Spirit. The rest of the effect works only if you did.',
  'Tribute': 'Tribute: after paying the summon cost you must send all cores from one of your Spirits that meets the stated cost to the stated place (Trash or Void). Summoning without paying skips Tribute.',
  'Assault': 'Assault N: this Spirit may be refreshed up to N times per turn by exhausting one of your Nexuses (used when it attacks).',
  'Excite': 'Excite N: a counter-based condition. If you have N or more counters when the trigger happens, the stated effect (often returning this card from the Trash to your Hand) can be used.',
  'Immortality': 'Immortality: when the stated Spirit would be destroyed, it can come back (summoned) as the card says. "Summoned via Immortality" effects check for that return.',
  'Armor': 'Armor <colour>: this card is unaffected by opposing Spirit / Nexus / Magic effects of that colour.',
  'Heavy Armor': 'Heavy Armor <colour>: unaffected by opposing Spirit / Brave / Nexus / Magic effects of that colour (and it keeps Burst effects from being activated).',
  'Ultra Armor': 'Ultra Armor <colour>: unaffected by opposing Spirit / Ultimate / Nexus / Magic effects of that colour.',
  'Soul Magic': 'Soul Magic: a Magic card printed with a Soul Core cost; it is cast as the card says while your Soul Core is where the card needs it.',
  'Grand Field': 'Grand Field: a lasting effect of a Grandwalker Nexus (and, later, of some Braves braved onto one), usually its LV2 part, so it works only once Core Charge has put enough cores on the Nexus; it mostly helps the family that Nexus supports.',   // PF9 item 9, wiki "Grand Field" (own words)
  'Contract Field': 'Contract Field: the Grand Field of a Contract Grandwalker Nexus. It is a lasting effect too, but it switches on when you have the stated number of counters instead of cores on the Nexus, so it works at once even right after the Nexus is deployed or revived.',   // PF9 item 9, wiki "Contract Field" (own words)
  'Summon Condition': 'Summon Condition: the summon condition of an Ultimate card. You can summon it only while you meet the condition printed (a control, colour, cost, family, Life or counter requirement).',
  'Sumcon': 'Summon Condition (the wiki short name "Sumcon"): the summon condition of an Ultimate card. You can summon it only while you meet the condition printed.',   // PF9 item 9: old key kept for saved links
  'Manifest': 'Manifest: summon this card from your Hand during the stated timing. Send your Soul Core to the Trash and pay one cost from the named target as the card says.',
  'Fast Draw': 'Fast Draw N: an Invoke-style Flash ability. By paying the stated cost (usually discarding a named card) you can use its effect at the printed timing, once per turn.',
  'High Speed': 'High Speed: a Flash ability. You can summon this card from your Hand at Flash Timing by paying its cost with the Lv1 cores taken only from your Reserve.',
  'Crush': 'Crush (When Attacks): discard cards from the top of the opposing Deck equal to this Spirit\'s level.',
  'Holy Life': 'Holy Life (When Attacks): when this Spirit\'s attack reduces the opposing Life, put a core from the Void on your Life.',
  'Silver Wheel': 'Silver Wheel: a Flash effect that costs you exhausting this Spirit.',
  'Awaken': 'Awaken: move cores from your other Spirits to this Spirit within the printed limit.',
  'Revive': 'Revive: a Spirit or Grandwalker Nexus that can be summoned again, paying its cost, from the place the card names (for example your Trash).',
  'Oracle': 'Oracle: put a core on a Grandwalker Nexus as the card says (a Grandwalker only receives cores through effects that target it).',
  'Core Charge': 'Core Charge: add cores to your target as the card says when the trigger happens (Neo-Core Charge: from your Spirits being summoned).',
  'Over Count': 'Over Count (OC): active while your Count meets the stated number, whatever the level. Its + value is added to the BP of the Spirit.',
  'Soul Core': 'The Soul Core is your special core. It can be in your Reserve, on a Field card, in your Life or in the Trash, and many effects (Advent, Manifest, Seal) move it.',
  'Soul State': 'A Contract card in Soul State is not on the Field. It stands in for your Soul Core and can be deployed later by an effect; it is not "controlled" until then.',
  'Grandwalker': 'A Grandwalker Nexus is a special Nexus. Cores can only be put on it by Oracle or by effects that target it, and cores on it go to the Void when it leaves the Field.',
  'Brave': 'A Brave card can combine with a Spirit on your Field. A combined Brave belongs to that Spirit and gives it the BP and effects printed on the Brave.',
  'Nether Immortality': 'Nether Immortality: when your matching "Nether" Spirit is destroyed, you can summon this card from your Trash.',
  'When Summoned': 'Timing tag: the effect activates when this card is summoned.',
  'When Attacks': 'Timing tag: the effect activates when this Spirit attacks (in your Attack Step).',
  'When Blocks': 'Timing tag: the effect activates when this Spirit blocks.',
  'When Destroyed': 'Timing tag: the effect activates when this card is destroyed (it resolves before the card goes to the Trash).',
  'When Destroyed by the Opponent': 'Timing tag: only when an opposing effect, or a BP comparison with an opposing Spirit, destroyed it.',
  'When Battles': 'Timing tag: activates around the battle of this Spirit; "(When Battles)" texts usually say whether it is before, during or after the comparison.',
  'When Advents': 'Timing tag: the effect activates when this card advents (is stacked on a Spirit).',
  'When Manifests': 'Timing tag: the effect activates when this card is summoned by Manifest.',
  'During Attack': 'Timing tag: the effect applies as long as this Spirit is attacking.',
  'Either Attack Step': 'Timing: your own or the opponent\'s Attack Step.',
  'Your Attack Step': 'Timing: during your Attack Step.',
  'Opposing Attack Step': 'Timing: during the opponent\'s Attack Step.',
  'Once per Turn: Same Name': 'Limit: the effect can be used once per turn in total by all your cards with the same name.',
  'Can\'t Stack': 'The same effect cannot activate more than once at a time (extra copies of it are ignored).'
};
Object.assign(KEYWORD_GLOSSARY, TERM_GLOSSARY);
/* Magic effects (data driven; imported Magic cards pick one of these in their "magic" field) */
const MAGIC_FX = {
  DESTROY_BP_LE: { side: 'opp', ok: (s, v) => bpOf(s) <= v, text: v => `Destroy 1 opposing Spirit with ${v} BP or less.`,
    apply: (p, opp, t) => removeSpirit(opp, t, 'destroyed', true) },
  BANISH_BP_LE: { side: 'opp', ok: (s, v) => bpOf(s) <= v, text: v => `Banish 1 opposing Spirit with ${v} BP or less.`,
    apply: (p, opp, t) => { removeSpirit(opp, t, 'banished', false); const i = opp.trash.lastIndexOf(t); if (i >= 0) { opp.trash.splice(i, 1); toBanished(opp, t); } } },
  EXHAUST_OPP: { side: 'opp', ok: s => !s.exhausted, text: () => 'Exhaust 1 opposing Spirit.',
    apply: (p, opp, t) => { t.exhausted = true; log(`${CARDS[t.id].name} is exhausted.`); } },
  BP_PLUS: { side: 'own', ok: () => true, text: v => `1 of your Spirits gets +${v} BP until the end of the turn.`,
    apply: (p, opp, t, v) => { t.bpMod = (t.bpMod || 0) + v; log(`${CARDS[t.id].name} gets +${v} BP.`); } },
  BP_PLUS_MATCH: { side: 'own', ok: (s, v, m) => fxMatch(CARDS[s.id], m && m.match), text: (v, m) => `During this turn, give 1 of your matching Spirits +${v} BP.`,
    apply: (p, opp, t, v) => { t.bpMod = (t.bpMod || 0) + v; log(`${CARDS[t.id].name} gets +${v} BP.`); } },
  REVEAL_ADD: { side: null, text: (v, m) => `Reveal ${v} cards from your decktop. Add one matching card per name keyword to your Hand and discard the rest.`,
    apply: (p, opp, t, v, m) => {
      const top = p.deck.splice(0, Math.min(v, p.deck.length)); let added = 0;
      log(`${who(p)} ${p.cpu ? 'reveals' : 'reveal'} ${top.map(x => CARDS[x.id].name).join(', ') || 'nothing'}.`); if (top.length) io.view({ type: 'reveal', side: p.key, ids: top.map(x => x.id), src: typeof FX_NOW === 'string' ? FX_NOW : '' });
      const keep = new Set();
      for (const key of (m && m.match && m.match.name) || []) { const x = top.find(y => !keep.has(y) && CARDS[y.id].name.toLowerCase().includes(key.toLowerCase())); if (x) keep.add(x); }
      for (const x of top) { if (keep.has(x)) { p.hand.push(x); added++; } else p.trash.push(x); }
      log(`${who(p)} ${p.cpu ? 'adds' : 'add'} ${added} card${added === 1 ? '' : 's'} to the Hand, ${top.length - added} to the Trash.`); handUp(p, added);
    } },
  DRAW: { side: null, text: v => `Draw ${v} card${v === 1 ? '' : 's'}.`,
    apply: (p, opp, t, v) => { const k = draw(p, v); log(`${who(p)} ${p.cpu ? 'draws' : 'draw'} ${k} card${k === 1 ? '' : 's'}.`); handUp(p, k); } }
};
/* v0.41: a Magic card can run any list of engine actions (FX_ACTIONS) as its effect: magic { effect: 'ACTIONS', actions: [...] }; an action may carry its own "if" */
MAGIC_FX.ACTIONS = { side: null, text: (v, m) => cap((m.actions || []).map(a => FX_ACTIONS[a.do].txt(a)).join(', then ')) + '.',
  apply: async (p, opp, t, v, m, inst) => { await runActions({ p, opp, src: inst, ctx: { selfInst: inst } }, { actions: m.actions, spiritOnly: m.spiritOnly }); } };
const MAGIC_TIMINGS = ['MAIN', 'FLASH'];
const SYMBOL_KINDS = ['ultimate', 'god'];          // special symbols besides the six colours (rule manual p. 13)
