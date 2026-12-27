/* ---------------------------------------------------------------------
   ATTACK STYLES (v0.285.0, docs/ai/battle-fx-plan.md section 3): style -> [what the hit sounds and looks like, the families that attack this way].
   A card uses its first family with a style; the general families count only when there is no other; none: a bolt in the colour of the card.
   A new family must be added here (tests/unit/strike_fx.test.mjs names the missing ones).
   --------------------------------------------------------------------- */
const STRIKES = {
  fire: ['burning', 'Astral Dragon|Dragon|Ancient Dragon|Dragon Emperor|Ultimate Dragon|Origin Dragon|Awakened Dragon|Soaring Dragon|Tri-Dragon Deity|Armored Dragon|War Dragon|Rouse Emperor|Scarlet Flame|Flame Contract|Crimson Contract|Vermillion Contract|Heat Contract|Rekka|Lava Fish|Bloodrouse|Showa|Jade Emperor Dragon|Gekiha'],
  slash: ['metal', 'Android|Fencer|Dragon Warrior|Dragon Knight|Dragon Rider|Mounted Warrior|Soldier|Lord|Vassal|Great General|Guardian General|Deified General|Sword Eye|Exalted Sword|Blade Contract|Knight Contract|War Princess|Supreme Hero|Sengoku God|King Contract|Concluser|Gaudy Trooper|Persona|S.E.E.S.|Strega|Chariot Arcana|Magician Arcana|Emperor Arcana|Empress Arcana|Justice Arcana|Lovers Arcana|Hierophant Arcana|Strength Arcana|Death Arcana|Fortune Arcana|Hermit Arcana|Hanged Man Arcana|Fool Arcana|Aeon Arcana|Master|Butler Contract'],
  claw: ['body', 'Blade Beast|Fusion Beast|Emperor Beast|Hunter Beast|Fighting Beast|Giant Beast|Beast Head|Reptile Beast|Armored Beast|Wild|Ferobeast|Beastleptic|Venabeast|Spiritual Beast|Rampaleg|Primal|Imaginary Beast|Benevoclaw|Dinoscale|Mega|Champion|Rookie|Ultimate|Fresh|Baby|Tri-Disaster Beast|Armor'],
  kick: ['body', 'Kamen|Training|Fighting Spirit|Martial|Force Fighter|GAIM|EX-AID|ZEZTZ|RYUKI|Accel Hero|Bike|Investigator|Negotiator|Mutant|Terminal|Deity|Supreme|Extreme|Next Generation|NEXT|Mirror Monster|Number Contract|Extreme Contract|Assault Contract|Mystery Contract|Phantom Contract|Supreme Contract'],
  ice: ['glass', 'Ice Princess|Frostling|Silver Zero|Crystalline Deity|Glaciesnow|Vitaglass|Primeval Floodragon|Leucomyst|Silver Contract|Zero Contract|Pen Contract'],
  bolt: ['electric', 'Jade Thunder|Golden Cloud|Thunderive|Thunder Dragon|Thunder Contract|Topaz|Flash|Jade Contract|Tri-Heaven Deity'],
  wind: ['body', 'Winged Beast|Song Bird|Winged Dragon|Flying Fang|Windfang|Windflame|Gale Contract|Cloudbuilt|Red Cloud|Cloud Contract|Sky Contract|Prismwing|Heavensoar|Divewind|Wollaguard|Stormland'],
  wave: ['water', 'Azure Wave|Flying Fish|Ocean Emperor|Oceanic Green|Waterfae|Marine|Armored Fish|Roaring Azure|Fierce Wave|Wave Contract|Azure Contract|Sea Contract|Vortexite|Alpermit'],
  rock: ['stone', 'Artificial Soldier|Mineroid|Earthskin|Bizarrock|Terra Dragon|Ruin Dragon|Creation|Creator|Creation Deity|Artificial Contract|Fungal Tree'],
  curse: ['magic', 'Evil Shadow|Infernal Lord|Zombie|Evil God|Evil Deity|Nightling|Blood Crystal|Death Dragon|Dark Artes|Dark Puce|Darkling|Shadow|Purgatory Wings|Enemy|Corpse|Karmafiend|Wailwraith|Phantasprite|Dark Hour|Vanity Deity|Heavenly Demon King|Heavenly Demon God-King|Curse Contract|Demon Contract|Infernal Contract|Hell Contract|Blood Contract|Spectral Contract|Youkai'],
  venom: ['body', 'Dark Snake|Parasite|Abyssen|Annelidic|Amorphite|Scalostle|Artifisnake'],
  holy: ['magic', 'Divine Spirit|Celeste|Holies|Astral Deity|Shinekind|God-King|Angel|Divine Attendant|Future Deity|Birthgem Deity|Judgment|Astral Guardian|Heaven Contract|Glow Contract|Luminaze|Dayspring|Faint Glow|Ultimate Queen|Absolute|Primordial|Chrownos|Catalyst|Incarnate|Avatar'],
  star: ['burning', 'Astral Soul|Galaxian|Astroblazer|Astronomer|Ten Crown|Worldswalker|Pastwalker|Wanderer|Navigator|Compass|Forerunner|OMNI|Superstar|Drifting Spirit|Proximate'],
  beam: ['electric', 'MS|MA|Armed Machine|Machine|Machine Beast|Machine Dragon|Clever Machine|Federation|CB|ZAFT|Orb|Sleeves|Zeon|NZ|UNF|LB|FAITH|A-LAWS|Tekkadan|Teiwaz|Support Fighter|Entomic Frame|Firing Squad|Six Shield Emperor|Foundation|NERV|WILLE|Ultimate Trooper|Machine Contract|Steel Contract|Mercury'],
  bloom: ['body', 'Plant Spirit|Fairy|Cyantree|Ambulantree|Sylvareign|Sylvacrop|Bladessom|Flower Contract|Bannerace'],
  swarm: ['metal', 'Shellman|Blade Insect|Shell Insect|Weapon Insect|Glow Insect'],
  arcane: ['magic', 'Magician|Ogre Wizard|Magi Deity|Alchemy|Hexcraft|Phantasion|Grandwalker'],
  song: ['magic', 'Diva|Idol|Stage Style|School Style|Private Wear|Grand Style|School|Echochant|Devotee'],
  ninja: ['metal', 'Ninja Gale|Bunshin'],
  toy: ['body', 'Clown|Clown Deity|Puppet Beast|Toy Beast|Confection|Imp|Minion'],
};
const STRIKE_GENERAL = new Set('Primal|Devotee|Incarnate|Avatar|Enemy|Private Wear|School Style|Proximate|Worldswalker|Ten Crown|Primordial|Catalyst|Mega|Champion|Rookie|Ultimate|Next Generation|NEXT'.split('|'));
const STRIKE_OF = new Map(); for (const [k, v] of Object.entries(STRIKES)) for (const f of v[1].split('|')) STRIKE_OF.set(f, k);
const strikeStyle = c => { const L = (c && c.families || []).filter(f => STRIKE_OF.has(f)), f = L.find(x => !STRIKE_GENERAL.has(x)) || L[0]; return f ? STRIKE_OF.get(f) : 'plain'; };
const strikeHit = st => (STRIKES[st] || ['magic'])[0];
