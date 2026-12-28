// v0.36.1 performance and size budgets. Limits are ~2x (size) to ~10x (time) above the v0.36.0 measurements
// (index.html 370 KB / 96 KB gzip, load 224 ms, render 6.6 ms, heap 10 MB), so only real regressions fail, not CI noise.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { ROOT, openGame, closeBrowser, getBrowser } from './lib/game.mjs';
import { srcParts } from '../../tools/src_parts.mjs';

const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const between = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b); assert.ok(i > 0 && j > i, a); return j - i; };
let g;
before(async () => { g = await openGame(''); });
after(async () => { await closeBrowser(); });

// v0.51.0: the pack is compressed (packages/engine/src/core/01a-card-pack.js) and grows with every promoted card, so the code budget
// (B01/B02) is measured without it and the pack has its own budget (B03, B13: all cards, 8,709 since v0.62.0).
const packLen = between('/*PACK_START*/', '/*PACK_END*/'), code = html.slice(0, html.indexOf('/*PACK_START*/')) + html.slice(html.indexOf('/*PACK_END*/'));
// v0.108.0 (M8 online client): raised 700 -> 725 KB (B01) and 200 -> 208 KB (B02) on purpose: the online client is a
// second board renderer in apps/web/src/13i-online.js (the offline renderer reads the live engine G; the online board
// reads the server's seat-filtered frames), so its HTML builders are new code, not dead weight.
// v0.109.0 (M8 part 2): raised 725 -> 730 KB (B01) on purpose: the online lobby + account panel (apps/web/src/13j-online-lobby.js
// plus the view-online template) are new client code beside the match terminal - the lobby, the private-room entry and
// the sign-in UI. B02 stays 208 KB (the same addition gzips well).
// v0.111.0 (card images): raised 730 -> 740 KB (B01) and 208 -> 212 KB (B02) on purpose: the Library browse grid
// (apps/web/src/14-images.js + the Library section of the template) is a windowed, searchable grid of every card - the
// card-images feature's browsable view. It reuses the deck builder's index and grid CSS but adds its own filter/window.
// v0.118.0 (Rumble keyword): raised 740 -> 745 KB (B01) on purpose: the RUMBLE action + KEYWORD_GLOSSARY entry are the
// first Standard keyword head of the K lane; a new mechanic is engine code, not dead weight.
// v0.121.0 (U14a): the three embedded UI fonts (SIL OFL Latin subsets, ~52 KB) have their own budget B14, so B01/B02/B04 measure the page without them.
// B01 raised 745 -> 750 KB on purpose in the same release: the U14a foundations CSS (tokens, parallelogram shape, soft light palette).
// v0.124.0 (U14d): raised 750 -> 760 KB on purpose: the Card Panel (U14b) and the arrow / shatter / exhaust-turn cues; U14e-U14i add more, each with a note.
// v0.128.0 (U14f): raised B01 760 -> 772 KB and B04 96 -> 100 KB on purpose: deck builder Redo, Test hand, card size, ring, hover peek (U14g-U14i add more).
// v0.134.0 (U14i): raised B04 100 -> 104 KB on purpose: the Report a Bug form and the U14h pages.|
// v0.207.0 (text size): raised B04 234 -> 240 KB on purpose: every px font is now calc(Npx*var(--t)) so the Small/Medium/Large/Extra large setting reaches all text.
// v0.132.0 (U14g2): raised B01 772 -> 780 KB and B02 218 -> 220 KB on purpose: the Library card page (related printings, decks, art picker, tilt).
// v0.133.0 (U14h): raised B01 780 -> 790 KB and B02 220 -> 224 KB on purpose: home extras, Profile, Glossary.
// v0.136.0 (mockup parity part 1): raised B01 796 -> 806 KB, B02 226 -> 229 KB and B04 104 -> 110 KB on purpose: the Play, My Decks and Library pages follow the v14 mockup (markup + CSS).
// v0.137.0 (mockup parity part 2): raised B01 806 -> 900 KB, B02 229 -> 248 KB and B04 110 -> 205 KB on purpose: the v14 mockup stylesheet is ported whole (apps/web/mockup.css, 94 KB, generated) beside the old one; the old rules are deleted screen by screen as each page is ported, then these budgets drop again. Play page (Strength, First turn, Hints, deck boxes) raised B01 900 -> 915 KB. My Decks page (tiles, stats, sort) raised B02 248 -> 252 KB.
// v0.137.0 (mockup parity parts 8-12): raised B01 900 -> 935 KB and B02 248 -> 256 KB on purpose: deck builder, Settings and Learn follow the mockup (markup, 16 chapters); the old stylesheet is trimmed once every screen is ported.
// v0.138.0 (dialogs, step animations, text size, shortcuts): raised B02 256 -> 264 KB on purpose; the old stylesheet is trimmed in the frontend audit.
// v0.139.0 (U16): raised B01 935 -> 965 KB and B02 264 -> 275 KB on purpose: the loading screen (animated inline SVG + CSS) and the header logo symbol (~17 KB together).
// v0.155.0 (batch 4, mockup parity): raised B02 275 -> 285 KB on purpose: the Export tabs (Text / Code / Image / CSV), the Import format line, the Avatar and History dialogs and the battle screen ported to the mockup stylesheet.
// v0.182.0 (Lane K): raised B02 285 -> 290 KB on purpose: Tribute, Assault, USE_FLASH, HAND_COST and NO_ATTACK_LIFE engine code.
// v0.135.0 (Form Change): raised B01 790 -> 796 KB and B02 224 -> 226 KB on purpose: the FORM_CHANGE action, the viaFormChange condition and 8 more complete cards.
// v0.125.0 (U14d2): B02 raised 212 -> 218 KB on purpose: the Effect Active panel, the emoticons and the 'effect' view record.
const FONT_URL = /url\(data:font\/woff2;base64,[A-Za-z0-9+/=]+\)/g, SIDES_RE = /\/\*SIDES_START\*\/const BUILTIN_SIDES = "[A-Za-z0-9+\/=]*";\/\*SIDES_END\*\//, FLAVOR_RE = /\/\*FLAVOR_START\*\/const BUILTIN_FLAVOR = "[A-Za-z0-9+\/=]*";\/\*FLAVOR_END\*\//, META_RE = /\/\*META_START\*\/const BUILTIN_META = "[A-Za-z0-9+\/=]*";\/\*META_END\*\//, ARTV_RE = /\/\*ARTV_START\*\/const BUILTIN_ARTV = "[A-Za-z0-9+\/=]*";\/\*ARTV_END\*\//, noFont = t => t.replace(FONT_URL, 'url()').replace(ARTV_RE, '/*ARTV*/').replace(FLAVOR_RE, '/*FLAVOR*/').replace(META_RE, '/*META*/').replace(SIDES_RE, '/*SIDES*/');   // v0.131.0 U14g: the Lore flavor blob is data like the pack: its own budget B15
// v0.153.0 (mockup parity part 2): raised B01 975 -> 985 KB on purpose: New Deck chooser, richer bug report form and concede wording (~2 KB) on top of the v0.151-v0.152 UI work.
// v0.155.0 (owner review batch): raised B01 985 -> 1005 KB and B04 210 -> 225 KB on purpose: ~30 review items (Home background, deck-sheet sizes, filter groups, card-page and battle-layout CSS) are mostly stylesheet.
// v0.158.0 (owner review round 3): B01 1015 -> 1030 KB: the shared Colour / Type / Cost / Group dropdowns, the Lore minimize controls and the phone and battle CSS.
// v0.155.0 (batch 4): B01 1005 -> 1015 KB: the generated card art (apps/web/src/11-human.js), the export / avatar / history dialogs.
// v0.180.0 (Lane K): raised B01 1030 -> 1040 KB on purpose: the effect engine grows with each generic action family (noFx summon, Rush on a Magic); the limit sat 0.1 KB above the size.
// v0.182.0 (Lane K): raised B01 1040 -> 1050 KB on purpose: Tribute, USE_FLASH, REVEAL_DEPLOY rest and the DESTROY_TOTAL / colour clauses (engine ~1 KB over the limit).
// v0.183.0 (Lane K): raised B01 1050 -> 1060 KB on purpose: DESTROY_EVERY / DESTROY_NEXUS_ALL, Tribute-less summon and the Life-to-Reserve clause (engine ~0.4 KB over the limit).
// v0.185.0 (Lane K): raised B01 1060 -> 1070 KB on purpose: selfBlocked, DEPLOY_TRASH, perCores and DRAW_UNTIL (engine ~0.1 KB over the limit).
// v0.189.0 (R3): raised B01 1070 -> 1075 KB on purpose: the Block icon, Rarity and Collab filters (menus, filter test, card-field plumbing) are shared by the Deck Builder and the Library; the page was 1.2 KB over.
// v0.195.0 (Lane K): raised B01 1075 -> 1080 KB on purpose: new Lane K mechanics (viaLegacy, besides, diffName, DESTROY.n) added engine code; the page was 0.7 KB over.
// v0.195.0 (Lane K): 1080 -> 1085 KB on purpose again: costPerOwn, nPer, REFRESH_NEXUS and WIN_RIDER (engine code for 4-card batches).
// v0.196.0 (Lane K): 1085 -> 1100 KB on purpose: PAY_COST, invoke match.tr, BP_PLUS.pick, REVEAL_PICK.peek, noSoul, UNBLOCKABLE_PICK, NO_BP_DESTROY, pickedKeyword, REVEAL_PICK.max, DESTROY.noTR.

// v0.197.0 (Lane K): 1100 -> 1115 KB on purpose: ownLostSpirit, EXHAUST_OPP.noSoul, NEXUS_EXHAUST, AMPLIFY, diffName, byOwnFx, ACTIVATE_SUMMONED, VOID_TO_MATCHING.other, TRASH_CORES_TO.toSelf, BOUNCE_OPP.spiritCore.
// v0.198.0 (owner UI review 2026-10-30): 1115 -> 1130 KB (rounds 3-6: foldable Card Panel, effect pop-up tap, toolbar fold) and B04 225 -> 232 KB on purpose: deck recipe page, Card Of The Day name/series, phone Home footer.
// v0.199.0 (Lane K): raised B01 1130 -> 1145 KB and B02 308 -> 312 KB on purpose: EXHAUSTED_FX, NEXUS_AS_SPIRIT, MUST_ATTACK_OPP and their scenarios.
// v0.199.0 (Lane K): B01 1145 -> 1150 KB on purpose: REVEAL_SUMMON, LIFE_HIT_NEXUS, SOUL_TRASH_TO, DISCARD_ALL_HAND.
// v178 (Lane K): B01 1150 -> 1155 KB and B02 312 -> 313 KB on purpose: BLOCK_TAX (block cost), TRASH_CORES_TO.toLife.
// v182 (Lane K): B02 313 -> 314 KB on purpose: BOUNCE_OPP.costTotalLe, SUMMON_TAX. v184: B01 1155 -> 1156 KB (eachLegacy, bpOrGe, costTotalLe). v186: B01 1156 -> 1158 KB (perLegacy, highest, EXHAUST_OWN).
// v0.200.0 (Lane K): raised B01 1158 -> 1163 KB and B02 314 -> 315 KB on purpose: ALLY_NEXUS_DESTROYED, NO_BLOCK_INFERIOR_BATTLE, HEAVY_EXHAUST_OPP.per, SYMBOL_TARGET.color/lock, NEXUS_AS_SPIRIT.coresGe and oppLifeReduced (4-card bundle + scenarios).
// v0.200.0 (Lane K): raised B01 1166 -> 1170 KB and B02 316 -> 317 KB on purpose: OPP_DIED + RETURN_SUBJECT, BP_MINUS.targets and the conditional Trash symbols (4-card bundle).
// v0.201.0 (Lane K cycle 2): raised B01 1175 -> 1190 KB and B02 318 -> 320 KB on purpose: LIFE_CAP_ONE, CORE_ANY_FROM_ALLY, BP_MINUS.perTrash, OPP_CORES_TO_RESERVE.costLe/multi-target, EXHAUST_EITHER, REVEAL_PICK.soulBonus, oppCtrlMatch/oppRefreshedLe, handCost, and the Shamanism-lite engine (viaShaman mark, NO_BLOCK_SHAMAN/BP_VIA_SHAMAN/NO_ATTACK_ONE_CORE, shamanReduction, card.mechanics keyword read).
// v0.201.0 (owner request, ready-made decks): raised B01 1190 -> 1200 KB and B02 320 -> 325 KB on purpose: the 26 official deck-feature recipes (PREBUILT entries with their battlespirits.com source URL) and the hidden-fixture comment in 04-decks.js; the ready-made list is data, not code.
// v0.202.0 (Lane K): raised B01 1200 -> 1210 KB on purpose: condition trashNoEx, the ownDestroyedTurn {color, hasTrigger} filter with its per-turn {color, triggers} record in removeSpirit, and the 3-card bundle (26RSD08-002, 26RBS02-X05, 26RBS02-076) put the page 1.1 KB over the limit; the vocabulary-table text in OPP_CORES_TO_RESERVE is unchanged (the card uses the existing v0.77 exhaustedOnly wrapper).
// v0.214.0 (Lane K): raised B01 1210 -> 1215 KB on purpose: the LOW_ATK_ONCE / originalNexus / NEXUS_AS_SPIRIT.n engine pieces
// put the page (without the pack) 1,588 bytes over the old limit.
// v0.216.0 (Lane K): raised B01 1215 -> 1230 KB with headroom on purpose: the lane adds engine code every bundle (CORE_GIVE_ANY,
// OPP_HAND_TO_BOTTOM, EXHAUST_NEXUS_DESTROY put it 99 bytes over 1215 KB); B01 still guards the page shell, B02 the gzip.
// v0.226.0 (Lane K): raised B01 1230 -> 1235 KB and B02 330 -> 331 KB on purpose: the ATK_TAX / COST_RELIEF / GRANT_WIN_BOUNCE /
// REVEAL_BRANCH engine pieces put the page 1,236 bytes over B01 and the gzip 318 over B02.
// v0.203.0 (Lane K cycle 36): raised B01 1235 -> 1240 KB and B02 331 -> 333 KB on purpose: the v230-v233 engine pieces
// (firstBattle/oppLifeGe conditions, per.max, BP_TARGET.perCores, EXHAUST_OPP.nexus, STATIC.perSymbolColors) put the page
// 43 bytes over B01 and the gzip 106 bytes over B02.
// v0.204.0 (Lane K cycle 16): raised B01 1240 -> 1245 KB on purpose: START_STEP/SPIRIT_DIED/OPP_DRAWS triggers,
// OPP_CORES_TO_TRASH, perSource, VOID_TO_CARD subject and the perSymbol/perLv/extended generators put the page 565 bytes over.
// v0.205.1: raised B01 1260 -> 1275 KB and B02 337 -> 343 KB on purpose: the term glossary (TERM_GLOSSARY), template/term markup in the effect text and the Family row.
// v0.207.0 (Lane K): raised B02 346 -> 348 KB on purpose: DESTROY_OPP_OWN, OWN_LIFE_TO_VOID, HAND_TO_REMOVED and the earlier Lane K additions.
// v0.207.0 (Lane K): raised B02 348 -> 350 KB on purpose: CORE_TO_OTHER and the v277-v282 gzipped engine additions.
// v0.206.0 (Lane K): raised B01 1275 -> 1285 KB and B02 343 -> 346 KB on purpose: new Lane K actions and conditions (CHOOSE_ONE, EXHAUST_OPP lv, if.reserveGe, ...) add engine code.
// v0.205.0 (Lane K, Standard block A close): raised B01 1245 -> 1260 KB and B02 333 -> 337 KB on purpose: MAGIC_SHIELD, SACRIFICE_RUMBLE,
// SYMBOL_LOSE_OPP, GRANT_FX, EX_SYMBOL_TRASH, the pickedFamily condition and the Diva team/Soul Magic rules put the page 6 KB / 1.5 KB over.
// v0.207 cycle (Lane K): raised B01 1285 -> 1295 KB on purpose: DISCARD_ANY_DRAW, OPP_CORE_TO_TRASH_NR, BOTH_CORES_TO_TRASH, VOID_TO_NEXUS_LV and DEPLOY_TRASH.all add engine code.
// v0.207 cycle (Lane K): raised B01 1300 -> 1305 KB on purpose (BOTH_DESTROY_NEXUS, OWN_SPIRIT_CORES_TO_VOID, EXHAUST_OPP_MATCH, VOID_TO_RESERVE_LOST).
// v0.207 cycle (Lane K): raised B01 1295 -> 1300 KB on purpose (OWN_CORES_TO_TRASH, OPP_SELF_CORES_TO_TRASH, OWN_CORE_TO_VOID).
// v0.207.0 (merge of main): raised B01 1305 -> 1320 KB and B02 350 -> 355 KB on purpose: the UI work on main (text size setting, PWA, fullscreen) plus Lane K engine code.
// v0.208.0: B01 limit 1340 KB (merge with main).
// v0.217.0 (Lane K, Field Flash v1 + Grandwalker bundles 46-53): raised B01 1600 -> 1610 KB on purpose (page was 1.2 KB over).
// v0.218.1+ (Lane K, BS73-AX03 hand-zone attack triggers): raised B01 1610 -> 1620 KB on purpose (page was 3 KB over).
// Lane K, BSC48-009..011: raised 1620 -> 1640 KB; BS71-NX03: 1640 -> 1660 KB on purpose (new engine actions).
// Lane K, Rebirth/Tenma/Contract Field engine work (schemas 572-575): raised 1680 -> 1700 KB on purpose.
// Lane K schema 581 (EXHAUST_UNPREVENTABLE): raised B01 1700 -> 1720 KB and B02 445 -> 450 KB on purpose.
// Lane K, BSC48-XX01 (Advent2 costIn/orNexus, RETURN_OPP_SUN): raised 1660 -> 1680 KB on purpose (page was 1 KB over).
// 2026-11-08 owner review batch (Learn animation library, card option buttons, silhouette icon set, layout rules): raised B01 1700 -> 1760, B02 450 -> 465, B04 250 -> 265 KB on purpose.
// 2026-11-08 owner review (b) (effect order sheet, effect / Legacy confirm, card option tags, status markers, result screen, animations): raised B01 1760 -> 1810, B02 465 -> 480, B04 265 -> 280 KB on purpose; 2026-11-09 the embedded card back: B01 -> 1850, B02 -> 505 KB.
// 2026-11-29 (Aegis function plan: draw odds, take back, match clock, CPU audit, drag to play, skip empty steps, history tools): raised B02 580 -> 600 KB and B01 2100 -> 2200 KB on purpose (the page was 893 bytes over the old B01).
// v0.228.0 (CrossOver gap plan): raised B01 1900 -> 2100 KB and B02 520 -> 580 KB on purpose: rules quiz bank, log explanations, tutorial, match formats, gauntlet.
// 2026-12-24: raised B01 2200 -> 2210 KB on purpose (daily puzzle boards and the loss review; 0.8 KB over).
// 2026-12-24: raised B01 2210 -> 2220 KB on purpose (Lane K batch: heavy-exhaust, leave and mill-per-Spirit mechanics; 0.8 KB over).
// 2026-12-24 (v0.269.0): raised B01 2220 -> 2240 KB on purpose (same reason as B02 below).
// 2026-12-25 (v0.273.0): raised B01 2240 -> 2255 KB on purpose (online lobby: open rooms, account decks, match list, ready-made messages; 5.5 KB over).
// 2026-12-25 (v0.275.0): raised B01 2290 -> 2340 KB and B02 640 -> 660 KB on purpose (music and effects are code, about 50 KB instead of megabytes of audio files).
// 2026-12-25 (v0.274.0): raised B01 2255 -> 2290 KB and B02 630 -> 640 KB on purpose (online board cues, anchored cards, online result, waiting page with facts, profile pictures).
// 2026-12-25 (card audit): raised B01 2340 -> 2360 KB on purpose (engine rules for Braves, Ultimates and Burst conditions).
// 2026-12-25 (v0.278.0): raised B01 2360 -> 2380 KB on purpose (generic effect parts for the BS60+ cards, 02zc; 1.2 KB over).
// 2026-12-26 (card input 0.279): raised B01 2380 -> 2440 KB on purpose (Show Up and the card mechanics that follow).
// 2026-12-26 (v0.281.0): raised B01 2440 -> 2500 KB on purpose (Auto Build: engine 26 KB, page 22 KB; 37 KB over; the parked card batch follows).
// 2026-12-26 (v0.283.0): raised B01 2500 -> 2560 KB on purpose (new effect rules for the card input; 11 KB over).
// v0.286.0 (owner 2026-12-28): B01 2900 -> 3080 KB, B02 825 -> 935 KB on purpose: the shape and explosion pictures of the battle effects (13ga-fxart.js, 100 KB of webp that does not compress), the shields and the page transitions.
// 2026-12-28 (card input 0.288): raised B01 3080 -> 3120 KB on purpose (engine rules of the new cards, 02zp; 5.8 KB over).
// 2026-12-28 (card input 0.288, batch 4): raised B01 3120 -> 3150 KB on purpose (engine rules of the new cards, 02zp; 0.2 KB over).
// 2026-12-28 (v0.289.0, plan F8 / F9): raised B01 3150 -> 3200 KB on purpose (pages, lobby Key Card, opening screen, badges, best moment; 13 KB over).
// 2026-12-28 (v0.290.0, owner review): raised B01 3200 -> 3230 KB on purpose (back button, list picker, pixel art avatars and their maker).
// 2026-12-28 (card input 0.291): raised B01 3230 -> 3280 KB on purpose (engine rules of 100 new cards, 02zr; 24 KB over).
test('B01 index.html without the card pack stays under 3280 KB', () => assert.ok(Buffer.byteLength(noFont(code)) < 3280e3, Buffer.byteLength(noFont(code))));   // 2026-11-09: 1850 -> 1860 KB on purpose (smart CPU 09b + Manual payment dialog, about 14 KB); 2026-11-10: 1860 -> 1870 (why-log, report button, payment prefill)
// v0.186.0 (Brave costLe): raised B02 290 -> 292 KB on purpose: the Brave combine condition costLe (parser, braveFits, types) put the page 0.9 KB over the limit.
// v0.188.0 (R2): raised B02 292 -> 294 KB on purpose: the Family list, BP / core and colour-mode filters (shared by the Deck Builder and the Library) put the page 0.04 KB over the limit.
// v0.195.0 (Lane K): raised B02 294 -> 296 KB on purpose: viaLegacy and BOUNCE_OPP n/bpLe put the engine 0.01 KB over the limit.
// v0.196.0 (Lane K): raised B02 296 -> 300 KB on purpose (PAY_COST, tr, pick, peek, noSoul, UNBLOCKABLE_PICK).
// v0.197.0 (Lane K): raised B02 300 -> 305 KB on purpose (new Lane K conditions, triggers and actions).
// v0.198.0 (owner UI review 2026-10-30): raised B02 305 -> 308 KB on purpose: deck recipe page, deck cover rule, colour picker and battle sizing.
// v0.200.0 (Lane K): raised B02 315 -> 316 KB on purpose: CORE_SAFE core protection (helper + hooks in four core-removal actions) and the 3-card bundle.
// v0.201.0 (owner request, ready-made decks): raised B02 320 -> 325 KB on purpose (the 26 official ready-deck recipes above; their data adds ~2.6 KB gzipped).
// v0.212.0 (Lane K): raised B02 325 -> 330 KB on purpose: the CORES_ANY_TO_RESERVE action, the `depleted` condition, the
// ALLY_LOST depl/byOpp flags and the ALLY_SUMMONED Legacy read put the gzipped page 155 bytes over the limit.
// v0.209.1 (owner request, Eternal starters): raised B02 365 -> 370 KB on purpose (42 Eternal starter recipes, ~2 KB gzipped, plus the deck-name fixes).
// v0.214.0 (Lane K, second raise): raised B02 380 -> 385 KB on purpose (Magic from Soul State: magic.soulUse and five actions, the Mitra Magic cards).
// v0.215.0 (Lane K, third raise): raised B02 385 -> 390 KB on purpose (Grandwalker Nexus mechanics: Unleash, soulAt, ACTIVATE_SET_BURST, OPP_LEFT_BY_BURST).
// v0.215.0 (Lane K, fourth raise): B01 1480 -> 1500 KB and B02 390 -> 395 KB on purpose (Morrigan family mechanics: OWN_RETURNED, trash flash/summon actions, BP_MINUS drawN).
// v0.215.0 (Lane K, fifth raise): B01 1500 -> 1520 KB and B02 395 -> 400 KB on purpose (Ometeotl family mechanics: flashSummon, DESTROY_SYMBOLS, SOUL_NO_PREVENT).
// v0.216.0 (Lane K, sixth raise): B01 1520 -> 1540 KB and B02 400 -> 405 KB on purpose (Khaos family mechanics: HAND_DISCARDED, BLOCK_MIN, SUMMON_SELF_TRASH, OPP_REMOVED_LOCK, BURST_ON_DISCARD).
// v0.216.0 (seventh raise): B01 1540 -> 1560 KB and B02 405 -> 410 KB on purpose (bundle 22: costPerCount, DESTROY_NEXUS_FOR_OPP, OPP_MAGIC_ACCEL_UNLESS_DESTROY).
// v0.216.0 (eighth raise): B01 1560 -> 1580 KB and B02 410 -> 415 KB on purpose (bundle 38: Token Nexus, OPP_SUMMONED, Fungal Bed actions).
// v0.216.0 (ninth raise): B01 1580 -> 1600 KB and B02 415 -> 420 KB on purpose (bundles 42-45: Fungal Bed alt cost, NEXUS_SOUL, OPP_HAND_UP from Hand/Trash).
// v0.214.0 (Lane K): raised B02 375 -> 380 KB on purpose (Grandwalker Oracle mechanics: anyOf, ORACLE_CORE, REFRESH_PUT_CORE, OPP_NO_MAGIC).
// v0.213.0 (Lane K): raised B02 370 -> 375 KB on purpose (engine flags SUMMON_DISCOUNT, MAGIC_WALL, ALSO_TREATED etc. added by card work).
// Lane K schemas 572-575: raised B02 440 -> 445 KB on purpose.
// v0.219.0 (Lane K): raised B02 435 -> 440 KB on purpose (Rebirth-free Nuadha actions: DISCARD_OPP_HAND_REMOVED, EXHAUST_NEXUS_BRAVE_TRASH, RETURN_OPP_SUN).
// 2026-11-08 Stage 3: raised B02 445 -> 450 KB on purpose (alternative-art picker code; 388 B over the old limit).
// 2026-11-10 (lane-k merge): B01 1870 -> 1900 KB, B02 508 -> 520 KB on purpose (lane-k engine code, 500+ cards of effects).
// 2026-11-10 (task A, Report button): raised B02 505 -> 508 KB on purpose (report package, board picture, Report buttons; 191 B over). Task H tries to bring it back.
// 2026-12-23: raised B02 600 -> 606 KB on purpose (Run draft mode, cpuRev 8 and the animation catch-up; 403 B over).
// 2026-12-24: raised B02 606 -> 612 KB on purpose (daily puzzle: 30 stored boards and the mode; 3.0 KB over).
// 2026-12-24: raised B02 612 -> 614 KB on purpose (v0.265 phone layout fixes; 224 B over).
// 2026-12-24: raised B02 614 -> 617 KB on purpose (Random Legal Deck and copy to My Decks; loading animation gate).
// 2026-12-24 (v0.269.0): raised B02 617 -> 625 KB on purpose (timing and "once" rules for Spirit exhaust events, cost relief, result on one page).
// 2026-12-25 (card audit): raised B02 660 -> 670 KB on purpose: Brave values, two kinds of removed cards, Life cap per Spirit (the page was 0.5 KB over).
// 2026-12-26 (card input 0.279): raised B02 670 -> 690 KB on purpose: Show Up, level comparison, card-level conditions (the page was 2.3 KB over; more card mechanics follow).
// 2026-12-26 (v0.281.0): raised B02 690 -> 710 KB on purpose (Auto Build; 11 KB over).
// 2026-12-26 (v0.283.0): raised B02 710 -> 730 KB on purpose (new effect rules for the card input; 1.3 KB over).
// 2026-12-28 (card input 0.288): raised B02 935 -> 950 KB on purpose (engine rules of the new cards, 02zp; 2.5 KB over).
// 2026-12-28 (v0.289.0, plan F8 / F9): raised B02 950 -> 965 KB on purpose (0.3 KB over).
// 2026-12-28 (v0.290.0, owner review): raised B02 965 -> 975 KB on purpose (3 KB over).
test('B02 index.html without the card pack, gzipped, stays under 975 KB (625 -> 630 on 2026-12-25: find an opponent, open rooms, watching, clock)', () => { const n = gzipSync(noFont(code), { level: 9 }).length; assert.ok(n < 975e3, n); });
test('B03 the embedded card pack stays under 3.2 MB (room for all cards; never embed staging data; 2.1e6 -> 3.2e6 on 2026-11-04 after the master import)', () => assert.ok(packLen < 3.2e6, packLen));
// v0.93.0 (U6): raised 90 -> 96 KB on purpose (roadmap item U allows it with a note): U6-U8 add the My decks page and the
// deck builder restyle; unused rules were trimmed first in v0.92.0. The next raise needs the same kind of note.
// v0.151.0: raised B04 205 -> 210 KB on purpose: effect pop-ups, core landing flash and the UI audit fixes (~2 KB).
// v0.205.2: raised B04 232 -> 234 KB on purpose: two-step Flash list, field-effects button, rectangular draw card (~1 KB).
// 2026-11-02: headroom B01 1320 -> 1340 KB and B02 355 -> 365 KB (Lane K adds ~5 KB per cycle).
// v0.207.0 (text size): B04 234 -> 240 KB, then 240 -> 250 KB for headroom (2026-11-02; a size-budget miss cost a CI cycle).
// v0.228.0 (CrossOver gap plan): raised B04 280 -> 310 KB on purpose: player effect chips, tutorial, quiz, Key Card cut-in, avatars, match screens.
test('B04 the stylesheet stays under 310 KB', () => {
  const css = (noFont(html).match(/<style[\s\S]*?<\/style>/g) || []).reduce((n, s) => n + s.length, 0);
  assert.ok(css < 310e3, css);
});
test('B05 the page has one app script plus the tiny early theme script, and no external requests', () => {
  assert.equal((html.match(/<script/g) || []).length, 2);   // v0.141.0: the second one only paints the saved theme colour before boot (loading screen)
  assert.doesNotMatch(html, /<(?:script|link|img)[^>]+(?:src|href)=["']https?:/);
});
// 2026-11-09 owner: the official card back is the default sleeve, embedded once as WebP (apps/web/src/00d-cardback.js, ~25 KB)
test('B06 no base64 data URIs in the page except the three UI fonts, the one card back and the two sheets of effect pictures', () => { const m = html.match(/data:(?!font\/woff2;)[a-z0-9/+-]+;base64,/g) || []; assert.ok(m.length <= 3 && m.every(x => x === 'data:image/webp;base64,'), m.join()); });
test('B14 the embedded fonts: exactly Oxanium, Saira, Orbitron, under 80 KB together', () => {
  const f = html.match(FONT_URL) || [];
  assert.equal(f.length, 3); assert.ok(f.reduce((n, u) => n + u.length, 0) < 80e3 * 4 / 3, f.length);
  for (const n of ['Oxanium', 'Saira', 'Orbitron']) assert.ok(html.includes('@font-face{font-family:"' + n + '"'), n);
});
test('B07 staging data (data/import) is never read by the build', () => {
  for (const f of ['tools/build.mjs', 'tools/build_cards.py']) assert.doesNotMatch(readFileSync(join(ROOT, f), 'utf8'), /data\/import/, f);
});
test('B08 no script part grows past 60 KB (split it first)', () => {
  for (const p of srcParts(ROOT)) assert.ok(statSync(join(ROOT, p.rel)).size < (p.rel.endsWith('13ga-fxart.js') ? 110e3 : 60e3), p.rel);      // 13ga-fxart.js: two generated pictures, no code
});
test('B09 the page is ready in under 3 s', async () => {
  const n = await g.page.evaluate(() => performance.getEntriesByType('navigation')[0].loadEventEnd);
  assert.ok(n < 3000, n);
});
test('B10 render() of a started match averages under 60 ms', async () => {
  const ms = await g.page.evaluate(() => { BS.startNewGame({ seed: 7 }); const t = performance.now(); for (let i = 0; i < 20; i++) BS.render(); return (performance.now() - t) / 20; });
  assert.ok(ms < 60, ms);
});
test('B11 JS heap after a started match stays under 100 MB (80 -> 90 on 2026-11-04: master import, measured 81.4; 90 -> 100 on 2026-11-08: v0.219.0 card growth, measured 91.7 in CI and locally)', async () => {
  const mb = await g.page.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize / 1e6 : 0);
  assert.ok(mb < 100, mb);
});
test('B12 starting a new match takes under 1.5 s', async () => {
  const ms = await g.page.evaluate(() => { const t = performance.now(); BS.startNewGame({ seed: 11 }); return performance.now() - t; });
  assert.ok(ms < 1500, ms);
});
// 2026-11-08: B13 is machine-sensitive (measured 7.7-8.7 s locally on a slow laptop, passes in CI); the 4 s limit is deliberately unchanged. Page HTML grew 2.8 -> 5.2 MB since v0.51.0.
// B13 (v0.51.0): the whole card list in the pack, phone layout, CPU slowed 4x (~ a mid-range phone; measured 2.3 s).
// Limit 4 s so only real regressions fail. v0.60.2: skipped in the quick loop (BS_QUICK), where parallel test files on a
// 2-core session machine gave 4-8 s for the same build; CI (npm test) still guards it. Skipped in the light clone without data/import.
test('B13 with all cards in the pack the phone layout is ready in under 4 s with no errors', { skip: (!existsSync(join(ROOT, 'data/import/saga-01.json')) && 'light clone without data/import') || (process.env.BS_QUICK && 'timing test: runs in CI (npm test), not in the parallel quick loop') }, async () => {
  const { buildParts } = await import('../../tools/build.mjs'), { projectedCards } = await import('../../tools/pack_size.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'bse-pack-')), file = join(dir, 'full.html');
  writeFileSync(file, buildParts({ cards: projectedCards() }).html);
  const b = await getBrowser(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(pathToFileURL(file).href); await page.waitForFunction(() => !!window.BS);
    const r = await page.evaluate(() => ({ ms: performance.getEntriesByType('navigation')[0].loadEventEnd, pack: BS.PACK_IDS.size, pc: BS.isPC() }));
    assert.deepEqual(errors, []); assert.equal(r.pc, false);
    assert.ok(r.pack > 6000, String(r.pack));
    assert.ok(r.ms < 4000, String(r.ms));
  } finally { await ctx.close(); rmSync(dir, { recursive: true, force: true }); }
});
// 2026-11-04: B15 500 -> 900 KB: flavor texts for the master import (6,453 -> 11,001 cards); data only, lazily decoded.
test('B15 the Lore flavor blob (compressed English flavor texts) stays under 900 KB and is decoded lazily', () => {
  const m = html.match(FLAVOR_RE); assert.ok(m, 'blob present'); assert.ok(m[0].length < 900e3, m[0].length);
  assert.match(html, /const lore = \(\) => LORE_DATA \|\|/);
});

// 2026-11-08: illustrator + family per card (data only, decoded lazily on the card page / Lore tab); limits of B01/B11/B13/B15 untouched.
test('B17 the card-meta blob (illustrator + family) stays under 400 KB and is decoded lazily', () => {
  const m = html.match(META_RE); assert.ok(m, 'blob present'); assert.ok(m[0].length < 400e3, m[0].length);
  assert.match(html, /const loreMeta = \(\) => LORE_META \|\|/);
});

// 2026-11-08 Stage 3: alternative art index (data only, decoded when a card page opens).
test('B18 the art-variants blob stays under 200 KB and is decoded lazily', () => {
  const m = html.match(ARTV_RE); assert.ok(m, 'blob present'); assert.ok(m[0].length < 200e3, m[0].length);
  assert.match(html, /ARTV_DATA \|\| \(ARTV_DATA = /);
});

// 2026-11-01: the Rebirth Side B blob (display-only back faces) is data like the flavor blob: its own budget, outside B01/B02.
test('B16 the Rebirth Side B blob stays under 80 KB and is decoded lazily', () => {
  const m = html.match(SIDES_RE); assert.ok(m, 'blob present'); assert.ok(m[0].length < 80e3, m[0].length);
  assert.match(html, /REB_SIDES = loadFlavor\(BUILTIN_SIDES\)/);
});
// 2026-11-02: B01 1340 -> 1360 KB (each Lane K action adds ~1.5 KB).
// 2026-11-02: B01 1360 -> 1380 KB (Lane K engine pieces keep landing; 20 KB headroom is about 13 more actions).
// 2026-11-02: B01 1380 -> 1400 KB (v365 perCounter + SYMBOL_PLUS_TURN all; the body was 288 bytes over).
// 2026-11-02: B01 1400 -> 1420 KB (v394 Crush results; the body was 35 bytes over).
// 2026-11-03: B01 1420 -> 1440 KB (v422 Indra flags + cantAB; the body was 1.7 KB over).
// v0.284.0: raised B01 2560 -> 2700 KB and B02 730 -> 760 KB on purpose (the remaining glossary keywords run in the engine; 57 KB / 12 KB over).
// 2026-11-04: B02 420 -> 425 KB (master import audit: 6-colour/long-name limits, {{tk}} marker fix; the code was 88 bytes over).
// 2026-11-03: B01 1440 -> 1460 KB (v429-431 Soul State Magic, Contract Advent freeGe; the body was 0.9 KB over).
// 2026-11-03: B01 1460 -> 1470 KB (v438-442 Grandwalker Nexus mechanics: ACTIVATE_SET_BURST, OPP_LEFT_BY_BURST, PREADVENT_REFRESH, DRAW_ONE, pickToHand, ownNexusLe; the body was 1.2 KB over).
// 2026-11-03: B01 1470 -> 1480 KB (v447 Contractor Nyx mechanics: NEXUS_DOWN, OPP_CORES_UNTIL_ONE, NYX_CORES_TO_VOID, DESTROY_CORES_GE, trashCore, magic.rtn; the body was 3.8 KB over).
// v0.284.0 (2026-12-27): raised B01 2700 -> 2830 KB and B02 760 -> 805 KB on purpose (every glossary keyword runs in the engine, the rules of the full manual, the board marks and both Brave looks; 101 KB / 33 KB over).
// v0.285.0 (2026-12-27): raised B01 2830 -> 2900 KB and B02 805 -> 825 KB on purpose (battle pictures: 20 attack styles, shields, entrances, exits; 71 KB of script, 15 KB gzipped).
