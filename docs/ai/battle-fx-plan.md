# Battle effects plan: attack, block, summon animations and sound (owner request 2026-12-27)

The Brave look is a setting with both layouts (cards at the upper corners / strip below), owner 2026-12-27. Status: F1 to F7 are built (v0.285.0 and v0.285.1), F8 in v0.286.0 and v0.289.0, F9 in v0.289.0, the light on card sleeves in v0.289.1 (section 12; open: a look on a real phone). Times are base values in ms; the speed setting multiplies them (`spdF`). Judged from the code, the credits and the file lengths; nobody has listened to the sounds for this plan.

## 1. What is there now and what is wrong with it

| # | Now | Effect on the player | Change |
|---|---|---|---|
| 1 | The arrow is the only attack picture (`aeBeam`, 850) and is drawn when the attack is declared, before Flash timing and the block choice | nothing is seen between the arrow and the broken Life / card | a **strike** as its own step after the result is known |
| 2 | One sound for every attack: blade + fire | a robot and a bird sound alike | a sound for each attack style |
| 3 | One sound for every summon: a creature roar | a machine, a plant and an idol all roar | sound by rarity tier and card colour, no roar by default |
| 4 | A block is the same arrow with a metal hit | no shield, no answer from the blocker | shield, hold or break, counter-strike |
| 5 | Every card that leaves the Field shatters with an explosion, also one that returns to the Hand or the deck (`animPlay`, `ae-a-die`) | the picture says "destroyed" when it was not | an exit for each reason |
| 6 | `level` lasts 1.54 s and `up` 1.25 s, their pictures 0.6 s; `magic` 1.65 s | sounds run into the next step | sound at most 150 longer than its picture, short fade |
| 7 | The engine sends only `played {side, id}` | an Advent looks like a normal summon | `how` in the record |
| 8 | Online play draws from its own frame and may not read `G` | an effect made only for offline would be missing there | every new record also goes through the server's cue list and `VIEW_TYPES` |

## 2. Order of a battle

The rule: a step starts only when the one before it has ended; sound starts with its own picture; the board changes only after the hit.

| Step | Picture | Sound | ms |
|---|---|---|---|
| A1 Declare | attacker lifts, arrow to the Life (as now) | short arrow swish (new, light) | 850 |
| A2 "When attacks" effects, Flash | as now | as now | player's time |
| A3 Block choice | arrow bends to the blocker, blocker steps forward, **shield opens** in the blocker's colour | shield rise | 450 |
| A4 "When blocks" effects, Flash | the shield stays as a thin rim on the blocker | none | player's time |
| A5 Strike | charge 180, travel 220, hit 60 (picture stands still), afterglow 240 | style sound, then the hit sound of the material | 700 |
| A6 Result | see the table below | see below | 350-900 |
| A7 Board | card removed, Life cores fly, BP and Lv change | core sounds | as now |
| A8 "When destroyed" effects, Burst | as now | as now | player's time |

### Result by case

| Case | After the strike |
|---|---|
| Not blocked, Life goes down | hit on the Life box, a number of cracks = Life lost, core shards, box shakes; the last Life: section 6 |
| Not blocked, no Life lost (prevented, 0 symbols) | a round guard in front of the Life box, dull sound, no crack |
| Blocked, attacker wins | shield cracks (120), breaks, blocker is hit and destroyed |
| Blocked, blocker wins | shield holds and flashes, 150 pause, **the blocker strikes back in its own style**, attacker destroyed |
| Blocked, same BP | shield breaks and the counter-strike crosses it, both destroyed together |
| Blocked, the loser cannot be destroyed by BP | as won / lost, but the loser is pushed back and gets a guard ring; it stays |
| Attack on a Spirit (`ATTACK_SPIRIT`) | strike on that Spirit without a shield: nobody blocked |
| Block by two or more | one shield for each blocker, one strike on the compared blocker |
| Battle ends early or a fighter left | no strike; shield and arrow fade (200) |
| "Compare Lv" battle | same, chosen by the Lv result |
| Attacker's cores run out in Flash | no strike, "fades" exit |

## 3. Attack style for each family

20 styles cover all 321 families; counts are Spirits, Ultimates and Braves. A card uses its first family with a style; general families (Primal, Devotee, Incarnate, Avatar, Enemy, Private Wear, School Style, Proximate, Worldswalker, Ten Crown, Primordial, Catalyst, Mega, Champion, Rookie, Ultimate, Next Generation, NEXT) count only when there is no other. No style (97 Braves without a family): a plain energy bolt in the card's colour. The colour of every style is tinted by the card's colour. A combined Brave adds a second, smaller flash in its own style. A Key Spirit gets the large size.

| Style | Name | Picture | Sound | Hit material | Cards | Families |
|---|---|---|---|---|---|---|
| `fire` | Fire breath | a cone of flame grows from the attacker, embers | roar of a flame jet | burning | 967 | Astral Dragon, Dragon, Ancient Dragon, Dragon Emperor, Ultimate Dragon, Origin Dragon, Awakened Dragon, Soaring Dragon, Tri-Dragon Deity, Armored Dragon, War Dragon, Rouse Emperor, Scarlet Flame, Flame Contract, Crimson Contract, Vermillion Contract, Heat Contract, Rekka, Lava Fish, Bloodrouse, Showa, Jade Emperor Dragon, Gekiha |
| `slash` | Blade slash | one bright arc crosses the target, second thin arc after it | steel swing | metal | 1,206 | Android, Fencer, Dragon Warrior, Dragon Knight, Dragon Rider, Mounted Warrior, Soldier, Lord, Vassal, Great General, Guardian General, Deified General, Sword Eye, Exalted Sword, Blade Contract, Knight Contract, War Princess, Supreme Hero, Sengoku God, King Contract, Concluser, Gaudy Trooper, Persona, S.E.E.S., Strega, Chariot Arcana, Magician Arcana, Emperor Arcana, Empress Arcana, Justice Arcana, Lovers Arcana, Hierophant Arcana, Strength Arcana, Death Arcana, Fortune Arcana, Hermit Arcana, Hanged Man Arcana, Fool Arcana, Aeon Arcana, Master, Butler Contract |
| `claw` | Claw strike | three parallel claw marks | short growl and tear | body | 1,232 | Blade Beast, Fusion Beast, Emperor Beast, Hunter Beast, Fighting Beast, Giant Beast, Beast Head, Reptile Beast, Armored Beast, Wild, Ferobeast, Beastleptic, Venabeast, Spiritual Beast, Rampaleg, Primal, Imaginary Beast, Benevoclaw, Dinoscale, Mega, Champion, Rookie, Ultimate, Fresh, Baby, Tri-Disaster Beast, Armor |
| `kick` | Flying kick | streaks fly, a ring opens at the point of contact | whoosh and heavy kick | body | 1,380 | Kamen, Fighting Spirit, Martial, Force Fighter, GAIM, EX-AID, ZEZTZ, RYUKI, Accel Hero, Bike, Investigator, Negotiator, Mutant, Terminal, Deity, Supreme, Extreme, Next Generation, NEXT, Mirror Monster, Number Contract, Extreme Contract, Assault Contract, Mystery Contract, Phantom Contract, Supreme Contract |
| `ice` | Ice shards | five shards fly and freeze the target, frost breaks off | ice crack | glass | 239 | Ice Princess, Frostling, Silver Zero, Crystalline Deity, Glaciesnow, Vitaglass, Primeval Floodragon, Leucomyst, Silver Contract, Zero Contract, Pen Contract |
| `bolt` | Lightning | a jagged bolt in two flashes (at most 3 per second) | close thunder crack | electric | 272 | Jade Thunder, Golden Cloud, Thunderive, Thunder Dragon, Thunder Contract, Topaz, Flash, Jade Contract, Tri-Heaven Deity |
| `wind` | Feather gale | curved wind lines and feathers | strong wing beat and gust | body | 489 | Winged Beast, Song Bird, Winged Dragon, Flying Fang, Windfang, Windflame, Gale Contract, Cloudbuilt, Red Cloud, Cloud Contract, Sky Contract, Prismwing, Heavensoar, Divewind, Wollaguard, Stormland |
| `wave` | Tidal wave | a wave rolls from the attacker over the target, drops | surge and splash | water | 278 | Azure Wave, Flying Fish, Ocean Emperor, Oceanic Green, Waterfae, Marine, Armored Fish, Roaring Azure, Fierce Wave, Wave Contract, Azure Contract, Sea Contract, Vortexite, Alpermit |
| `rock` | Boulder throw | one large rock and gravel, dust at the hit | stone grinding, heavy thud | stone | 512 | Artificial Soldier, Mineroid, Earthskin, Bizarrock, Terra Dragon, Ruin Dragon, Creation, Creator, Creation Deity, Artificial Contract, Fungal Tree |
| `curse` | Shadow curse | dark hands / smoke close around the target | low breath and whisper | magic | 1,077 | Evil Shadow, Infernal Lord, Zombie, Evil God, Evil Deity, Nightling, Blood Crystal, Death Dragon, Dark Artes, Dark Puce, Darkling, Shadow, Purgatory Wings, Enemy, Corpse, Karmafiend, Wailwraith, Phantasprite, Dark Hour, Vanity Deity, Heavenly Demon King, Heavenly Demon God-King, Curse Contract, Demon Contract, Infernal Contract, Hell Contract, Blood Contract, Spectral Contract, Youkai |
| `venom` | Venom bite | two fangs snap, green drops | hiss and bite | body | 281 | Dark Snake, Parasite, Abyssen, Annelidic, Amorphite, Scalostle, Artifisnake |
| `holy` | Light ray | a beam falls on the target from above, soft ring | choir-like chime | magic | 762 | Divine Spirit, Celeste, Holies, Astral Deity, Shinekind, God-King, Angel, Divine Attendant, Future Deity, Birthgem Deity, Judgment, Astral Guardian, Heaven Contract, Glow Contract, Luminaze, Dayspring, Faint Glow, Ultimate Queen, Absolute, Primordial, Chrownos, Catalyst, Incarnate, Avatar |
| `star` | Meteor shower | six small stars with tails, one large one last | falling sparkle, deep hit | burning | 532 | Astral Soul, Galaxian, Astroblazer, Astronomer, Ten Crown, Worldswalker, Pastwalker, Wanderer, Navigator, Compass, Forerunner, OMNI, Superstar, Drifting Spirit, Proximate |
| `beam` | Beam shot | charge point, straight beam, hot rim at the hit | charge and energy shot | electric | 985 | MS, MA, Armed Machine, Machine, Machine Beast, Machine Dragon, Clever Machine, Federation, CB, ZAFT, Orb, Sleeves, Zeon, NZ, UNF, LB, FAITH, A-LAWS, Tekkadan, Teiwaz, Support Fighter, Entomic Frame, Firing Squad, Six Shield Emperor, Foundation, NERV, WILLE, Ultimate Trooper, Machine Contract, Steel Contract, Mercury |
| `bloom` | Petals and vines | a vine whips, petals fly off | leaf rustle and whip | body | 217 | Plant Spirit, Fairy, Cyantree, Ambulantree, Sylvareign, Sylvacrop, Bladessom, Flower Contract, Bannerace |
| `swarm` | Insect rush | a cloud of small wings passes, two sickle cuts | buzz and chitin click | metal | 235 | Shellman, Blade Insect, Shell Insect, Weapon Insect, Glow Insect |
| `arcane` | Magic circle | a circle opens before the attacker, three orbs fly | rune hum and three shots | magic | 218 | Magician, Ogre Wizard, Magi Deity, Alchemy, Hexcraft, Phantasion, Grandwalker |
| `song` | Sound wave | rings of sound with notes, the target shakes | one short chord and bass pulse | magic | 1,068 | Diva, Idol, Stage Style, School Style, Private Wear, Grand Style, School, Echochant, Devotee |
| `ninja` | Shuriken | three spinning stars | three quick throws | metal | 98 | Ninja Gale |
| `toy` | Trick box | a box springs open, stars and confetti hit | spring and slapstick pop | body | 215 | Clown, Clown Deity, Puppet Beast, Toy Beast, Confection, Imp, Minion |
Hit sounds are shared: body, metal, stone, glass, water, burning, electric, magic (8 files).

## 4. Summon by rarity

Rarity comes from `rcode`; 1,966 cards have none: 1,746 are filled from the official fields, the other 220 count as Common. Promotional cards have no real rarity of their own and use the Rare picture.

| Tier | Codes | Cards | Picture | Sound | ms |
|---|---|---|---|---|---|
| 1 Common | C, none | 7,562 | **the one of today** (drop in, light in the colour) | soft card place + low tone | 500 |
| 2 Uncommon | U | 858 | today's + a thin light line around the frame | same + light shimmer | 550 |
| 3 Rare | R, Awaken R, promos (P, PC, PB, CP, SJ, KF, KA) | 3,932 | colour ring on the ground, light sweep over the card | bell and short whoosh | 700 |
| 4 Master | M | 1,407 | two rings, 8 sparks in the colour, card lands with a small shake | deeper whoosh, low drum | 850 |
| 5 X-Rare | X, Contract X, Awaken X, AX, NX, PX, EX | 1,710 | background dims, light column, card large in the centre with its name, dives to its place, shock ring | rise, strike, long tail | 1,300 |
| 6 XX-Rare and above | XX, XV, PXV, LM | 197 | as 5 with a rainbow edge, a slow half turn of the card, golden dust | as 5 with a choir-like layer | 1,600 |

- The large picture of tiers 5 and 6 comes once per card name and match; the next time the 850 version.
- A Key Card shows its banner; then its tier picture is the short one. Never both in full.
- Nexus: rises from the ground instead of falling. Brave: flies in and docks. Magic: by colour (section 6). Same tiers.
- The played-card window (`playedReveal`) of an opposing card is the first part of tiers 5 and 6, not one more window before it.

## 5. Special summons (`how` in the record)

Drawn first, then the card's rarity picture in its short form.

| `how` | Meaning | Picture | Sound | ms |
|---|---|---|---|---|
| advent | Advent, Super, Reverse, Flag, Grand Advent | the lower card lights up, a column rises from it, the new card comes down onto it; names differ by colour of the column | rising tone, heavy landing | 900 |
| contractAdvent | Contract Advent | as advent + the counter number flies into the column | as advent + clock tick | 1,000 |
| manifest | Manifest, Ultra Manifest | the Soul Core flies from its place to the Grandwalker, the Nexus opens a gate, the Spirit steps out | gate, breath, bell | 1,000 |
| rebirth | Rebirth, Awaken turn over | the card turns on its long axis in a flash | card turn and burst of light | 800 |
| burst | Burst summon | the set card turns up (as now), then shoots to the Field | burst, then a dash | 700 |
| highSpeed | High Speed, Rush, from the Hand in Flash | speed lines from the side, no fall | fast dash | 450 |
| accel | after an Accel, from the place at the side | slides in from that place with afterimages | card slide | 500 |
| mirage | from the Mirage area | a mirror image becomes solid | glass tone | 700 |
| trash | from the Trash | a dark hand of smoke lifts it out | low breath | 750 |
| deck | from a revealed card | the revealed card itself flies to the Field | card slide | 550 |
| soulState | from under a card / Soul State | the core leaves the card, the card takes shape | heartbeat | 700 |
| evolution | Evolution and Tribute | the material card dissolves into light that forms the new one | rising grains | 850 |
| ultimate | an Ultimate enters | gold frame closes from four corners | brass-like hit | 900 |
| removed | from the removed cards | a crack opens beside the Field | reversed breath | 750 |
| free | summoned by another card's effect | a thin line from that card to the new one | soft chime | 550 |

Two values together (an Ultimate by Burst): the way it came first, the kind second in short.

## 6. More ideas

| # | Moment | Picture and sound | Worth |
|---|---|---|---|
| 1 | Exit by reason | destroyed: breaks; returned to the Hand: slides to the Hand; to the deck: flips face down and flies to the deck; removed: sinks into a crack; cores ran out: fades grey; sent to the Trash as a cost: burns off as ash | high, also repairs a wrong signal |
| 2 | Last Life | strike in slow motion, the box breaks, short white flash, then win / lose | high |
| 3 | Effect prevented (armour, "unaffected") | hexagon guard in the colour, dull tone | high, explains why nothing happened |
| 4 | Magic by colour | red fire, purple mist, green leaves, white frost, yellow light, blue water; Flash ones faster | high |
| 5 | Brave combines | two halves lock, sparks, BP counts up | high |
| 6 | Big attack: 3 or more symbols, or 20,000 BP | larger strike, small shake of the board | medium |
| 7 | Core removal by an effect | the gem is torn off and cracks | medium |
| 8 | Exhaust / refresh | exhaust: short dull turn; refresh: light runs over all refreshed cards in one wave | medium |
| 9 | Lv up / down | up: frame climbs; down: frame drops, falling tone | medium |
| 10 | Two or more cards destroyed by one effect | one wave from the source, all break together, one sound | medium, also saves time |
| 11 | Discard, mill | cards fan out to the Trash, at most 5 shown, then "+N" | medium |
| 12 | Counter up, Over Counter, Seal, Soul State begins | the number rolls, frame lights once, then the lit frame of v0.284.0 | medium |
| 13 | Ultimate Trigger, coin, dice-like checks | suspense: card back glows, then Hit or Guard | medium |
| 14 | Hover and choice | possible targets breathe slowly; a chosen one locks with a click | medium |
| 15 | Life at 2 and 1 | thin red edge on the Life box, heartbeat only at 1 (as now) | low |
| 16 | Weather of the board by the active Nexus | very faint particles in its colour; off by default | low, costs battery |
| 17 | Vibration on Android | 20 at a hit, 60 at a lost Life; can be switched off | low |

## 7. Sounds: check of all effects

By source and length. The final choice needs the owner's ear: phase F6 has a page that plays old and new side by side.

| Sound | Length | Finding | Decision |
|---|---|---|---|
| attack | 1.12 s | blade + fire for everything | replace: 20 styles, 8 hits |
| block | 0.86 s | metal, sounds when the arrow is drawn | replace: shield opens / holds / breaks |
| summon | 0.71 s | creature roar for everything | replace: 6 tiers |
| destroy | 0.52 s | one explosion for every way out | keep for destroyed; new: return, fade, removed |
| hit (Life) | 0.42 s | glass + hit, fits | keep, add a deep layer at 2 or more Life |
| key | 1.49 s | roar + gong, also for idols and machines | gong only, plus the tier sound |
| nexus | 0.73 s | stones and slam, fits | keep |
| brave | 0.63 s | metal + blade; wrong for creature Braves | lock sound without the blade |
| burst | 1.31 s | longer than its 0.8 s picture | cut to 0.9 s |
| magic | 1.65 s | one for all colours, too long | 6 colours, at most 0.9 s |
| effect | 0.60 s | used often, tires | softer, two or three variants in turn |
| level | 1.54 s | electric guitar, wrong style and too long | replace, 0.6 s |
| up | 1.25 s | healing sound on every BP change, too long | short rising tone, 0.4 s |
| down | 0.47 s | menu sound of an interface | falling tone of the same family as `up` |
| core, soul | 0.31 / 1.23 s | gem fits; Soul is long | core keep, soul cut to 0.8 s |
| card, draw, reveal, turncard | 0.52-0.76 s | real cards, fit | keep; draw gets three variants |
| turn, step, gate | 1.23 / 0.68 / 1.99 s | gongs; step is a switch | turn, gate keep; step softer |
| coin, heart, warn, tap, emote | 0.13-0.50 s | fit | keep |
| win, lose, lobby | 11.9 / 13.2 / 89 s | music | keep; battle and Key Card music stay empty (owner) |

Rules for every new file: CC0 or made by ourselves, line in `CREDITS.md`, MP3 mono 44.1 kHz, under 60 KB, one loudness, no silence at the start. At most 4 effect voices at once; a strike lowers the music by half (exists). A repeated sound varies its pitch by 4 %. Sources to look at first: Kenney (impact, RPG, interface), OpenGameArt CC0 packs. About 60 new files, together about 1 MB; styles are fetched for the two decks of the match only.

## 8. So that nothing breaks or overtakes

| Rule | How |
|---|---|
| Engine waits for the picture | `io.view({type:'strike', att, blk, result})` after the comparison and **before** `removeSpirit` / before the Life is taken, then `io.hold('anim')`; the card is still there when it is hit |
| One queue | every new picture is booked with `aeGroup` / `aeSlot`; no own timers |
| Sound belongs to the picture | through the class of its element (`CUE_SND`), as today |
| No rule in the picture | results come from the engine record; the page never works out who won |
| Online = offline | record in `VIEW_TYPES`, server cue list and `13i-online.js`; hidden cards never named |
| CPU search, simulations and Instant | no hold, no picture, no slowdown |
| Settings | Full; Reduced: no travel, only flash and ring; Off / Instant: nothing. New: "Battle effects: Full / Short" (Short = strike 350, no large summon) |
| Tap to skip | a tap on the board ends the running picture and shows the result at once |
| Catch-up | behind by 1.5 s or more: short versions (exists for the pace, extended to the version) |
| Phone | at most 24 moving elements at once (PC 48), only transform and opacity, no blur, no shadow animation; target 50 frames per second on the measured phone |
| Size | CSS and small inline shapes, no pictures or video; page budget +40 KB at most |
| Eyes | at most 3 flashes per second, no full white screen longer than 80; device setting "reduce motion" is followed |
| Layout | effects live in `#ae-fx` above the board, take no clicks and move nothing |
| Deck Builder | untouched (frozen look) |

## 9. Order of work

Built in v0.285.0 (one release instead of five): F1 `08c-pictures.js`; F2 and F3 `13gc-strike.js` with the family table in `13gb-styles.js` (not a JSON file); F4, F5 and F7 `13gd-enter.js`; F6 `apps/web/audio`. Tests: `pictures.test.mjs`, `strike_fx.test.mjs`, `sound.test.mjs`. Changed on the way: the attacking card keeps its place (owner, 2026-12-27), so no style moves it; section 6 items 7 (torn core), 9 (climbing frame) and 16 (weather, off by default) followed in v0.285.1. Page size: +71 KB instead of the planned +40 KB at most (20 styles and 17 entrances are drawn by code); the load time measured the same before and after.

| Phase | Content | Files | Proof before the next phase | Release |
|---|---|---|---|---|
| F0 | v0.284.0 (keywords) is out | - | release checks | v0.284.0 |
| F1 | records `strike`, `how`, exit reason; hold; online path | `08-battle.js`, `06-rules.js`, summon functions, `host.mjs`, `packages/protocol` | tests: right record for each case of section 2, one for each `how`; engine speed unchanged | with F2 |
| F2 | shield, strike frame with the colour bolt, results, counter-strike, exits, prevented | `13gc-strike.js`, CSS | order test for each case, screenshots PC and phone | v0.285.0 |
| F3 | 20 styles, 8 hits; family table as data with a test that no family is missing | `13gb-styles.js` | one picture of every style, frame times on the phone size | v0.286.0 |
| F4 | rarity tiers, Key Card order, played-card window joined | `13y-alive.js`, `13w-reveal.js` | tier for every code, "large once per match" | v0.287.0 |
| F5 | 15 special summons, Magic by colour, Brave | same | one for each `how` on a real card | v0.288.0 |
| F6 | replaced sounds, compare page for the owner | `apps/web/audio`, `13va-audio.js` | length rule, credits, loudness test; the owner listens | runs beside F2-F5 |
| F7 | rest of section 6 by worth, fine tuning after the owner's phone check | - | full Regression, 20 watched matches without a cue out of order | v0.289.0 |

| F8 | pages: transitions, windows, lists and lobby (section 11) | `styles.css`, `13zb-pages.js`, `13va-audio.js` | every page opened and closed on PC and phone without a stuck state; frame times | with F7 |
| F9 | what makes the game feel alive (section 12) | small own files | as F8 | with F7 |

Card input goes on between the phases. Each phase is its own backup branch and can be taken back alone.

Rebuilt in v0.286.0 (owner review 2026-12-28): the brushes of `13gc-strike.js` use the pictures of `13ga-fxart.js` (built by `tools/make_fx_atlas.py`), the shields moved to `13ge-shield.js` (7 designs, 14 with the Ultimates), 43 sounds come from `tools/make_sfx.py`, and every picture reads the place of its card in each frame (`anc`, `ancLast`, `restOf`). F8 is in `13zb-pages.js`: page to page, parts one after the other, tabs, folds, windows and their sounds. Still open from section 11: the tapped picture that grows into the card page, pulling a sheet down to close it, the counting result screen. Tests: `anchor_shield_pages.test.mjs`.

## 10. Risks

| Risk | Answer |
|---|---|
| Matches become slow: strike and result add about 1.2-1.9 s to a battle | Short setting, tap to skip, short version from the 6th attack of a turn on |
| Weak phones | limit of moving elements; automatic change to Short when frames drop for 3 s |
| A style does not fit one card | an entry by card name wins over the family |
| Free sounds of good quality are missing for a style (song, toy) | made from layers of CC0 files; silence is better than a wrong sound |
| The look is a matter of taste | F2 and F3 first go to the owner as a short preview page with all styles |

## 11. Pages and windows (owner, 2026-12-27)

| Where | Picture | Sound | ms |
|---|---|---|---|
| Start screen | **5 seconds** in total, only transform and opacity, no work of the page while it runs; first tap ends the animation, second tap enters the lobby (part of v0.284.0) | gate as now | 5,000 |
| Page to page | the old page steps back and fades, the new one slides in from the side of its menu entry; back = the other way round | soft paper / air slide, two pitches (forward, back) | 260 |
| Lobby | tiles come in one after the other, the chosen tile lifts and grows into its page; slow light over the background | tile tick, page slide | 60 per tile, 400 in total |
| Play page | format, deck and opponent cards slide to their place; "Start" closes two gate halves before the board appears | lock, gate | 500 |
| Library, Glossary, History | the rows on screen rise once (no more than 24), filters fold open | none for rows, light fold | 200 |
| Card page | the tapped picture grows into the large one | card slide | 240 |
| Deck Builder | frozen look: page transition and window motion only | page slide, card in / out | 260 |
| Windows and sheets | PC: grow from 96 % with fade; phone: slide up from the bottom, a pull down closes | open / close tick | 200 |
| Tabs, switches, select | the marker slides to its new place | click as now | 150 |
| Messages (toast) | slide in, a line shows the time left | soft drop | 200 |
| Match end | result counts up: turns, damage, cards; own Key Card in the light | win / lose music | 1,200 |

Rules: one transition at a time, a tap during it goes through at once, "reduce motion" and Instant = none, page sounds have their own switch ("Menu sounds"), nothing blocks the first tap.

## 12. More life

| # | Idea | Worth |
|---|---|---|
| 1 | Lobby greeting: the Key Card of the last used deck stands in the lobby, breathes slowly and turns to the light with the pointer / the phone's tilt | high |
| 2 | Foil on the rare cards in Library and card page: light runs with pointer or tilt by rarity tier | high |
| 3 | Match intro: both Key Cards slide in from the two sides, names, "VS", then the coin | high |
| 4 | Small goals: win streak, first win with a colour, 10 cores on one Spirit; a badge drops in at match end, a page with all badges | high |
| 5 | Play mat and card sleeve choice, each with one quiet motion | medium |
| 6 | CPU opponent reacts with emotes at a big hit, a Burst, the last Life (exists for players online) | medium |
| 7 | "Best moment": the strongest strike of the match can be played again at match end | medium |
| 8 | Combo counter for several effects in one chain | medium |
| 9 | Time of day in the lobby light, seasonal particles | low |

Badges and counters live only on the device; no account needed.
