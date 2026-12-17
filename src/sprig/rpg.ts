// Sprig's growth and gear: sap (experience), levels, the upgrades chosen at each level, the forms he grows
// through, and the weapons, armour, spells and charms bought at Mistress Heron's stall with Gilded Leaves. Pure: no drawing, no DOM.

export type Form = 'little' | 'sprig' | 'scout' | 'knight' | 'bloom';
export type MainId = 'whip' | 'pike' | 'hammer' | 'mace';
export type RangedId = 'sling' | 'slingshot' | 'blowpipe' | 'boomerang' | 'bow';
export type CharmId = 'none' | 'protea' | 'feather' | 'acorn' | 'lantern' | 'quill';
export type ArmourId = 'none' | 'moss' | 'bark' | 'heartwood';
export type SpellId = 'none' | 'mend' | 'gust' | 'thornbloom';
export type UpgradeId = 'heart' | 'reach' | 'seeds' | 'swift' | 'spring' | 'double' | 'bark' | 'quick';

export interface Save {
  /** The save's format: see SAVE_VERSION and migrate(). */
  version: number;
  level: number;
  /** Sap gathered in all, and how much the current level began at. */
  sap: number;
  /** Gilded Leaves in the purse. */
  leaves: number;
  /** Upgrades chosen at level-ups (repeats allowed up to each one's limit). */
  picks: UpgradeId[];
  /** Chosen at level 6. */
  path: 'scout' | 'knight' | null;
  owned: { main: MainId[]; ranged: RangedId[]; charm: CharmId[]; armour: ArmourId[]; spell: SpellId[] };
  equip: { main: MainId; ranged: RangedId; charm: CharmId; armour: ArmourId; spell: SpellId };
  /** Level-ups earned but not yet chosen (shown when the game next stops). */
  pending: number;
  runs: number;
  bestTime: number | null;
  /** The world: where Sprig is, what he has found, opened and done. */
  area: AreaId;
  entry: string;
  visited: AreaId[];
  quests: Record<QuestId, QuestState>;
  /** The Miller's sails found (by id), Mevrou Hadeda's eggs found, dog collars gathered for Gander, chests opened, bramble gates broken. */
  sails: string[];
  eggs: string[];
  collars: number;
  chests: string[];
  gates: string[];
  bossBeaten: boolean;
  /** The other bosses brought down, one to each area (the Hunt-Master is bossBeaten). */
  bosses: BossKind[];
  /** People already met, so they greet him differently the second time. */
  met: string[];
  /** The chapters' objective pieces found (by id), and the chapters whose pages have been read. */
  tokens: string[];
  read: number[];
  /** How far the thorn has got into Sprig, 0 to 100 (see corruption.ts). */
  corruption: number;
  /** Secrets found, and hadedas startled (by place). */
  secrets: string[];
  /** Chapters whose line of knots has been crossed without touching the ground (its sap is given once). */
  hookRuns: string[];
  /** Storybook sequences watched (by id); they stay in the journal to watch again. */
  books: string[];
  /** Named combos landed, by id, and how many times (the combat journal's mastery). */
  combos: Record<string, number>;
  /** New Game Plus: how many times the road has been begun again (each makes the wild tougher). */
  ngp: number;
  /** Seconds played on this save (the speedrun clock), not counting the prologue or the trials. */
  playTime: number;
}

/** The places of the world, side-on, joined at their edges and doors. */
export type AreaId = 'green' | 'downs' | 'tunnel' | 'wood' | 'barrows' | 'mountain' | 'vines'
  | 'vlei' | 'fourteen' | 'pans' | 'pass' | 'light' | 'gorge' | 'kite' | 'ward' | 'keep' | 'lane';
export const AREA_NAME: Record<AreaId, string> = { green: 'Hollow Green', downs: 'The Downs', tunnel: 'The Old Tunnel', wood: 'The Old Wood', barrows: 'The Barrows', mountain: 'The Mountain Road', vines: 'The Winelands',
  vlei: 'Mirror Vlei', fourteen: 'Number Fourteen', pans: 'The Salt Pans', pass: 'Bellows Pass', light: 'Cape Candlestick', gorge: 'The Red Gorge',
  kite: 'The Yellow Fields', ward: 'The Last Dry Street', keep: 'The Last Ward', lane: 'Lower Apricot Lane' };
export type QuestId = 'sails' | 'hunt' | 'collars' | 'eggs';
export type QuestState = 'none' | 'active' | 'done';
/** What each quest pays when it is handed in: Gilded Leaves and sap. */
export interface Reward { leaves: number; sap: number }
export const QUESTS: Record<QuestId, { name: string; giver: string; where?: string; reward: Reward; goal: (s: Save) => string }> = {
  sails: { name: 'The Miller\u2019s Lost Sails', giver: 'the Miller', reward: { leaves: 30, sap: 60 }, goal: (s) => s.sails.length >= SAILS ? 'All four sails found: take them to the Miller' : `${s.sails.length} of ${SAILS} sails found` },
  collars: { name: 'Gander\u2019s Training', giver: 'Gander', reward: { leaves: 25, sap: 45 }, goal: (s) => s.collars >= COLLARS ? `${COLLARS} dog collars: take them to Gander` : `${s.collars} of ${COLLARS} dog collars` },
  eggs: { name: 'Mevrou Hadeda\u2019s Eggs', giver: 'a hadeda', where: 'the Mountain Road', reward: { leaves: 35, sap: 55 }, goal: (s) => s.eggs.length >= EGGS ? 'All three eggs found: take them to Mevrou Hadeda' : `${s.eggs.length} of ${EGGS} eggs found` },
  hunt: { name: 'The Hunt on the Downs', giver: 'the old wizard', reward: { leaves: 40, sap: 50 }, goal: (s) => s.bossBeaten ? 'The Hunt-Master has fallen: tell the wizard' : 'Bring down the Hunt-Master at the castle gate' },
};
/** The levels, in order. Each opens once the boss of the one before has fallen; Hollow Green is home between them. */
export const LEVELS: AreaId[] = ['wood', 'mountain', 'tunnel', 'barrows', 'downs', 'vines', 'vlei', 'fourteen', 'pans', 'pass', 'light', 'gorge', 'kite', 'ward', 'keep'];
/** Which boss ends each level. */
export const LEVEL_BOSS: Partial<Record<AreaId, BossKind>> = { wood: 'gnarl', mountain: 'pincushion', tunnel: 'burrow', barrows: 'wight', downs: 'huntmaster', vines: 'vine',
  vlei: 'pelican', fourteen: 'silverfish', pans: 'ram', pass: 'dassie', light: 'moth', gorge: 'spanback', kite: 'kite', ward: 'coat', keep: 'keeper' };
/** What each level asks of Sprig: the level he should be, and the gear that will serve him. */
export const LEVEL_SUGGEST: Partial<Record<AreaId, { level: number; gear: string }>> = {
  wood: { level: 1, gear: 'the Root Whip will do' },
  mountain: { level: 3, gear: 'a Thorn Pike and a Moss Cloak' },
  tunnel: { level: 5, gear: 'an Acorn Hammer (for the bramble wall) and Bark Mail' },
  barrows: { level: 7, gear: 'a spell (Gale or Thornbloom), Bark Mail or better' },
  downs: { level: 9, gear: 'Heartwood Plate, and the Cone-Mace or the Longbow' },
  vines: { level: 11, gear: 'the best blade at the stall, Heartwood Plate, and a spell' },
  vlei: { level: 12, gear: 'a good ranged weapon for the pelican’s catches' },
  fourteen: { level: 12, gear: 'a sling or better, to shake the chart from its scales' },
  pans: { level: 13, gear: 'Bark Mail or better, and quick feet' },
  pass: { level: 14, gear: 'the whip to catch the winding key, and Heartwood Plate' },
  light: { level: 15, gear: 'the Longbow or the slingshot, for the mirror latches' },
  gorge: { level: 15, gear: 'a heavy blade, and a spell for the arches' },
  kite: { level: 16, gear: 'the Leaf Glide, if Gander taught it, and a long reach' },
  ward: { level: 17, gear: 'every upgrade you have: the coat calls up the levy' },
  keep: { level: 18, gear: 'your very best, and a full purse of hearts' },
};
/** Which level (chapter) an area is: 1 to 15, or 0 for Hollow Green and the epilogue. */
export const tierOf = (a: AreaId) => LEVELS.indexOf(a) + 1;
export const levelCleared = (s: Save, a: AreaId) => { const b = LEVEL_BOSS[a]; return !!b && (b === 'huntmaster' ? s.bossBeaten : s.bosses.includes(b)); };
/** Hollow Green and the first level are always open; each later one once the one before is cleared. */
export function levelOpen(s: Save, a: AreaId): boolean {
  const i = LEVELS.indexOf(a);
  return i <= 0 || levelCleared(s, LEVELS[i - 1]);
}

/** The bosses: the Hunt-Master on the downs, and one more guarding each of the other wild places. */
export type BossKind = 'huntmaster' | 'gnarl' | 'burrow' | 'wight' | 'pincushion' | 'vine'
  | 'pelican' | 'silverfish' | 'ram' | 'dassie' | 'moth' | 'spanback' | 'kite' | 'coat' | 'keeper';
export const SAILS = 4, COLLARS = 5, EGGS = 3;

/** Hand in a quest: it is done, and its leaves and sap are paid. Returns how many levels the sap brought. */
export function completeQuest(s: Save, q: QuestId): number {
  if (s.quests[q] === 'done') return 0;
  s.quests[q] = 'done';
  s.leaves += QUESTS[q].reward.leaves;
  return gainSap(s, QUESTS[q].reward.sap);
}
export const rewardText = (q: QuestId) => `${QUESTS[q].reward.leaves} Gilded Leaves and ${QUESTS[q].reward.sap} sap`;

export function newSave(): Save {
  return {
    version: SAVE_VERSION, level: 1, sap: 0, leaves: 0, picks: [], path: null,
    owned: { main: ['whip'], ranged: ['sling'], charm: ['none'], armour: ['none'], spell: ['none'] },
    equip: { main: 'whip', ranged: 'sling', charm: 'none', armour: 'none', spell: 'none' },
    pending: 0, runs: 0, bestTime: null,
    area: 'green', entry: 'start', visited: ['green'], quests: { sails: 'none', hunt: 'none', collars: 'none', eggs: 'none' },
    sails: [], eggs: [], collars: 0, chests: [], gates: [], bossBeaten: false, bosses: [], met: [], tokens: [], read: [], corruption: 0, secrets: [], hookRuns: [], books: [], combos: {}, ngp: 0, playTime: 0,
  };
}

// ── Levels ───────────────────────────────────────────────────────────────────

/** Total sap needed to reach each level (index = level). */
/** Past the tenth the steps grow longer, so Sprig is still growing in the last chapters. */
export const LEVEL_SAP = [0, 0, 20, 50, 95, 145, 205, 270, 350, 435, 525, 760, 1000, 1300, 1650, 2050, 2500, 3000, 3550, 4150, 4800];
export const MAX_LEVEL = LEVEL_SAP.length - 1;
/** Sap for each foe brought down, and for each leaf picked up. */
export const SAP = { levy: 4, hound: 3, runner: 3, pincushion: 8, bulb: 10, lancer: 5, bud: 1, leaf: 1, huntmaster: 40 };
/** The levels where Sprig grows: a new look, and new strength. */
export const GROWTH = { sprig: 3, path: 6, bloom: 10 };

export function formOf(s: Save): Form {
  if (s.level >= GROWTH.bloom) return 'bloom';
  if (s.level >= GROWTH.path && s.path) return s.path;
  if (s.level >= GROWTH.sprig) return 'sprig';
  return 'little';
}

/** Add sap; returns how many levels were gained (each becomes a pending choice). */
export function gainSap(s: Save, n: number): number {
  s.sap += n;
  let gained = 0;
  while (s.level < MAX_LEVEL && s.sap >= LEVEL_SAP[s.level + 1]) { s.level++; gained++; }
  s.pending += gained;
  return gained;
}
export function sapProgress(s: Save): { into: number; need: number } {
  if (s.level >= MAX_LEVEL) return { into: 1, need: 1 };
  return { into: s.sap - LEVEL_SAP[s.level], need: LEVEL_SAP[s.level + 1] - LEVEL_SAP[s.level] };
}

// ── Upgrades chosen at level-ups ─────────────────────────────────────────────

export interface Upgrade { id: UpgradeId; name: string; text: string; max: number; minLevel: number }
export const UPGRADES: Record<UpgradeId, Upgrade> = {
  heart: { id: 'heart', name: 'Deeper Roots', text: '+1 heart', max: 3, minLevel: 1 },
  reach: { id: 'reach', name: 'Longer Reach', text: 'your close weapon reaches 15% further', max: 3, minLevel: 1 },
  seeds: { id: 'seeds', name: 'Seed Pod', text: 'your ranged weapon throws one more shot at a time', max: 2, minLevel: 3 },
  swift: { id: 'swift', name: 'Swift Roots', text: 'run 8% faster', max: 2, minLevel: 1 },
  spring: { id: 'spring', name: 'Springy Stem', text: 'jump 7% higher', max: 2, minLevel: 1 },
  double: { id: 'double', name: 'Leaf Glide', text: 'a second jump in mid-air', max: 1, minLevel: 4 },
  bark: { id: 'bark', name: 'Thick Bark', text: 'knocked back less, and longer grace after a hit', max: 1, minLevel: 2 },
  quick: { id: 'quick', name: 'Quick Twigs', text: 'attack and throw 15% more often', max: 2, minLevel: 2 },
};
export const picksOf = (s: Save, id: UpgradeId) => s.picks.filter((p) => p === id).length;

/** Three upgrades to choose from (fewer if few are left). `rand` is passed in so tests can fix it. */
export function offerUpgrades(s: Save, rand: () => number = Math.random): UpgradeId[] {
  const open = (Object.keys(UPGRADES) as UpgradeId[]).filter((id) => picksOf(s, id) < UPGRADES[id].max && s.level >= UPGRADES[id].minLevel);
  const out: UpgradeId[] = [];
  while (out.length < 3 && open.length) out.push(open.splice(Math.floor(rand() * open.length), 1)[0]);
  return out;
}
export function chooseUpgrade(s: Save, id: UpgradeId) {
  if (s.pending <= 0) return;
  s.picks.push(id);
  s.pending--;
}
/** At level 6 the path is chosen instead of an upgrade. */
export const needsPath = (s: Save) => s.level >= GROWTH.path && !s.path;
export function choosePath(s: Save, path: 'scout' | 'knight') {
  s.path = path;
  if (path === 'scout' && !s.owned.ranged.includes('blowpipe')) s.owned.ranged.push('blowpipe');
  if (path === 'knight' && !s.owned.main.includes('hammer')) s.owned.main.push('hammer');
}

// ── Gear ─────────────────────────────────────────────────────────────────────

export interface MainWeapon { id: MainId; name: string; text: string; price: number; minLevel: number; reach: number; height: number; damage: number; dur: number; cd: number; knock: number }
export const MAINS: Record<MainId, MainWeapon> = {
  whip: { id: 'whip', name: 'Root Whip', text: 'a living root, cracked like a whip', price: 0, minLevel: 1, reach: 74, height: 40, damage: 1, dur: 0.32, cd: 0.12, knock: 220 },
  pike: { id: 'pike', name: 'Thorn Pike', text: 'a long thrust: keeps the dogs at bay', price: 25, minLevel: 2, reach: 104, height: 18, damage: 1, dur: 0.3, cd: 0.16, knock: 300 },
  hammer: { id: 'hammer', name: 'Acorn Hammer', text: 'slow and heavy: two hits in one', price: 35, minLevel: 4, reach: 56, height: 52, damage: 2, dur: 0.46, cd: 0.28, knock: 380 },
  mace: { id: 'mace', name: 'Cone-Mace Staff', text: 'a wide sweep over the head and in front', price: 50, minLevel: 8, reach: 86, height: 84, damage: 2, dur: 0.42, cd: 0.22, knock: 340 },
};
export interface RangedWeapon { id: RangedId; name: string; text: string; price: number; minLevel: number; speed: number; lift: number; gravity: number; damage: number; cd: number; life: number; sleep?: number; returns?: boolean; pierce?: boolean }
export const RANGEDS: Record<RangedId, RangedWeapon> = {
  sling: { id: 'sling', name: 'Seed Sling', text: 'a hard seed lobbed in an arc', price: 0, minLevel: 1, speed: 560, lift: 240, gravity: 1250, damage: 1, cd: 0.45, life: 1.6 },
  slingshot: { id: 'slingshot', name: 'Twig Slingshot', text: 'quick, flat berry shots that drop off soon', price: 15, minLevel: 1, speed: 760, lift: 40, gravity: 700, damage: 1, cd: 0.28, life: 0.55 },
  blowpipe: { id: 'blowpipe', name: 'Reed Blowpipe', text: 'a long straight dart that puts its mark to sleep', price: 30, minLevel: 3, speed: 900, lift: 0, gravity: 0, damage: 1, cd: 0.6, life: 0.9, sleep: 2 },
  boomerang: { id: 'boomerang', name: 'Leaf Boomerang', text: 'flies out and comes back, hitting on both ways', price: 35, minLevel: 4, speed: 520, lift: 0, gravity: 0, damage: 1, cd: 0.7, life: 1.4, returns: true, pierce: true },
  bow: { id: 'bow', name: 'Bramble Longbow', text: 'a strong straight arrow: two hits in one', price: 50, minLevel: 7, speed: 1000, lift: 60, gravity: 500, damage: 2, cd: 0.75, life: 1.2 },
};
export interface Charm { id: CharmId; name: string; text: string; price: number; minLevel: number; /** Not for sale: only given, for a quest. */ gift?: boolean }
export const CHARMS: Record<CharmId, Charm> = {
  none: { id: 'none', name: 'No charm', text: '', price: 0, minLevel: 1 },
  feather: { id: 'feather', name: 'Sugarbird Feather', text: 'jump 10% higher', price: 18, minLevel: 1 },
  acorn: { id: 'acorn', name: 'Acorn Cap', text: 'bramble thorns cannot hurt you', price: 15, minLevel: 1 },
  protea: { id: 'protea', name: 'Protea Charm', text: '+1 heart', price: 30, minLevel: 3 },
  lantern: { id: 'lantern', name: 'Little Lantern', text: '+25% sap from everything', price: 30, minLevel: 2 },
  quill: { id: 'quill', name: 'Hadeda Quill', text: 'run 12% faster (a gift from Mevrou Hadeda)', price: 0, minLevel: 1, gift: true },
};

/** Armour, worn over the bark: more hearts, and some of it steadies him. */
export interface Armour { id: ArmourId; name: string; text: string; price: number; minLevel: number; hearts: number; knock: number; speed: number; grace: number }
export const ARMOURS: Record<ArmourId, Armour> = {
  none: { id: 'none', name: 'Bare bark', text: 'nothing over his own bark', price: 0, minLevel: 1, hearts: 0, knock: 1, speed: 1, grace: 0 },
  moss: { id: 'moss', name: 'Moss Cloak', text: '+1 heart, and a little longer grace after a hit', price: 20, minLevel: 1, hearts: 1, knock: 1, speed: 1, grace: 0.2 },
  bark: { id: 'bark', name: 'Bark Mail', text: '+1 heart, and knocked back far less', price: 35, minLevel: 3, hearts: 1, knock: 0.55, speed: 1, grace: 0.2 },
  heartwood: { id: 'heartwood', name: 'Heartwood Plate', text: '+2 hearts and barely knocked back, but 5% slower', price: 60, minLevel: 6, hearts: 2, knock: 0.45, speed: 0.95, grace: 0.3 },
};
/** Spells, cast with V (or the ✦ pad): each one waits a while before it can be cast again. */
export interface Spell { id: SpellId; name: string; text: string; price: number; minLevel: number; cd: number; radius: number; damage: number }
export const SPELLS: Record<SpellId, Spell> = {
  none: { id: 'none', name: 'No spell', text: '', price: 0, minLevel: 1, cd: 0, radius: 0, damage: 0 },
  mend: { id: 'mend', name: 'Sap Mend', text: 'heal one heart (every 18 s)', price: 25, minLevel: 2, cd: 18, radius: 0, damage: 0 },
  gust: { id: 'gust', name: 'Gale of Leaves', text: 'a whirl of leaves flings every creep nearby away, and hurts them (every 7 s)', price: 40, minLevel: 3, cd: 7, radius: 230, damage: 1 },
  thornbloom: { id: 'thornbloom', name: 'Thornbloom', text: 'thorns burst up all around: a heavy blow to everything close, shields or no (every 11 s)', price: 55, minLevel: 5, cd: 11, radius: 170, damage: 2 },
};

export type Slot = 'main' | 'ranged' | 'charm' | 'armour' | 'spell';
const TABLE = { main: MAINS, ranged: RANGEDS, charm: CHARMS, armour: ARMOURS, spell: SPELLS } as const;
export const itemOf = (slot: Slot, id: string) => (TABLE[slot] as Record<string, { name: string; text: string; price: number; minLevel: number; gift?: boolean }>)[id];

export function canBuy(s: Save, slot: Slot, id: string): { ok: boolean; reason: string } {
  const it = itemOf(slot, id);
  if ((s.owned[slot] as string[]).includes(id)) return { ok: false, reason: 'owned' };
  if (it.gift) return { ok: false, reason: 'not for sale' };
  if (s.level < it.minLevel) return { ok: false, reason: `from level ${it.minLevel}` };
  if (s.leaves < it.price) return { ok: false, reason: `${it.price - s.leaves} more leaves` };
  return { ok: true, reason: '' };
}
export function buy(s: Save, slot: Slot, id: string): boolean {
  if (!canBuy(s, slot, id).ok) return false;
  s.leaves -= itemOf(slot, id).price;
  (s.owned[slot] as string[]).push(id);
  equip(s, slot, id);
  return true;
}
export function equip(s: Save, slot: Slot, id: string) {
  if (!(s.owned[slot] as string[]).includes(id)) return;
  (s.equip as Record<Slot, string>)[slot] = id;
}

// ── What it all adds up to ───────────────────────────────────────────────────

export interface Stats {
  form: Form;
  hearts: number;
  /** The thorn in him, 0 to 100. */
  blight: number;
  runMax: number;
  jumpV: number;
  doubleJump: boolean;
  /** The vine: from the end of Chapter 1, Sprig's whip can catch anchors and swing. */
  vine: boolean;
  /** The living roots, each learned from a chapter's boss: seed platforms (2), burrowing (3), bark (4), living bridges (6). */
  seeds: boolean; burrow: boolean; bark: boolean; bridge: boolean;
  /** Seconds of grace after a hit, and how hard hits throw you. */
  invuln: number;
  knockMul: number;
  thornProof: boolean;
  sapMul: number;
  /** The close weapon, with reach and cooldown already adjusted. */
  main: MainWeapon;
  ranged: RangedWeapon;
  /** Shots per throw. */
  shots: number;
  /** Size of Sprig's body box. */
  body: { w: number; h: number };
  armour: Armour;
  /** The spell carried, or null. */
  spell: Spell | null;
}

export function statsOf(s: Save): Stats {
  const form = formOf(s);
  const n = (id: UpgradeId) => picksOf(s, id);
  const quick = 1 - 0.15 * n('quick');
  const reach = 1 + 0.15 * n('reach');
  const m = MAINS[s.equip.main], r = RANGEDS[s.equip.ranged], a = ARMOURS[s.equip.armour] ?? ARMOURS.none, sp = SPELLS[s.equip.spell] ?? SPELLS.none;
  // the forms: Little Sprig is small and frail; the Scout is quick and sure with a sling; the Knight is tough and strikes harder; In Bloom, a little of everything
  const formHearts = { little: 0, sprig: 0, scout: 0, knight: 1, bloom: 1 }[form];
  const formSpeed = { little: 0.95, sprig: 1, scout: 1.1, knight: 0.96, bloom: 1.05 }[form];
  const formJump = { little: 0.95, sprig: 1, scout: 1.04, knight: 1, bloom: 1.04 }[form];
  const knightHit = form === 'knight' || form === 'bloom' ? 1 : 0;
  const scoutShot = form === 'scout' || form === 'bloom' ? 1 : 0;
  return {
    form,
    // the thorn: past half it strikes harder; past three quarters it costs a heart
    hearts: Math.max(2, 3 + n('heart') + formHearts + (s.equip.charm === 'protea' ? 1 : 0) + a.hearts - ((s.corruption ?? 0) >= 75 ? 1 : 0)),
    blight: s.corruption ?? 0,
    runMax: 290 * formSpeed * (1 + 0.08 * n('swift')) * a.speed * (s.equip.charm === 'quill' ? 1.12 : 1),
    jumpV: 780 * formJump * (1 + 0.07 * n('spring')) * (s.equip.charm === 'feather' ? 1.1 : 1),
    doubleJump: n('double') > 0 || form === 'scout' || form === 'bloom',
    vine: s.bosses.includes('gnarl'),
    seeds: s.bosses.includes('pincushion'), burrow: s.bosses.includes('burrow'), bark: s.bosses.includes('wight'), bridge: s.bosses.includes('vine'),
    invuln: 1.1 + (n('bark') ? 0.5 : 0) + a.grace,
    knockMul: (n('bark') ? 0.6 : form === 'knight' ? 0.75 : 1) * a.knock,
    thornProof: s.equip.charm === 'acorn',
    sapMul: s.equip.charm === 'lantern' ? 1.25 : 1,
    main: { ...m, reach: m.reach * reach, cd: m.cd * quick, damage: m.damage + knightHit + ((s.corruption ?? 0) >= 50 ? 1 : 0) },
    ranged: { ...r, cd: r.cd * quick },
    shots: 1 + n('seeds') + scoutShot,
    body: form === 'little' ? { w: 20, h: 38 } : form === 'bloom' ? { w: 22, h: 52 } : { w: 22, h: 46 },
    armour: a,
    spell: sp.id === 'none' ? null : sp,
  };
}

// ── Saving ───────────────────────────────────────────────────────────────────

const KEY = 'sprig.save', BACKUP = 'sprig.save.bak';
/**
 * The save format. 1: the original. 2: adds the thorn (corruption), secrets, New Game Plus and the play clock.
 * Older saves are migrated forward on load (and the original kept, once, under sprig.save.v<n>); a save from a newer
 * build is loaded as far as it can be, never thrown away.
 */
export const SAVE_VERSION = 2;
export function migrate(raw: Record<string, unknown>): Save {
  const base = newSave();
  const v = typeof raw.version === 'number' ? raw.version : 1;
  const s = raw as unknown as Save;
  const out: Save = { ...base, ...s, owned: { ...base.owned, ...(s.owned ?? {}) }, equip: { ...base.equip, ...(s.equip ?? {}) }, quests: { ...base.quests, ...(s.quests ?? {}) } };
  if (v < 2) { out.corruption = 0; out.secrets = []; out.ngp = 0; out.playTime = 0; }
  // whatever the version, the fields must have the right shapes
  for (const k of ['visited', 'sails', 'eggs', 'chests', 'gates', 'bosses', 'met', 'tokens', 'read', 'picks', 'secrets', 'hookRuns', 'books'] as const) if (!Array.isArray(out[k])) (out as unknown as Record<string, unknown>)[k] = [...(base[k] as unknown[])];
  for (const k of ['level', 'sap', 'leaves', 'corruption', 'ngp', 'playTime', 'collars', 'pending', 'runs'] as const) if (typeof out[k] !== 'number' || !isFinite(out[k] as number)) (out as unknown as Record<string, unknown>)[k] = base[k];
  if (!out.combos || typeof out.combos !== 'object' || Array.isArray(out.combos)) out.combos = {};
  out.corruption = Math.max(0, Math.min(100, out.corruption));
  out.version = Math.max(v, SAVE_VERSION);
  return out;
}
function parse(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try { const v = JSON.parse(raw); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; }
}
/** The save: the main one, or if that is damaged, the backup kept from the write before. */
export function loadSave(): Save {
  try {
    const main = localStorage.getItem(KEY);
    const got = parse(main) ?? parse(localStorage.getItem(BACKUP));
    if (!got) return newSave();
    const v = typeof got.version === 'number' ? got.version : 1;
    if (v < SAVE_VERSION && main && !localStorage.getItem(`${KEY}.v${v}`)) localStorage.setItem(`${KEY}.v${v}`, main);
    return migrate(got);
  } catch { return newSave(); }
}
/** Restore the backup (the save as it was one write ago). */
export function restoreBackup(): Save | null {
  try { const b = parse(localStorage.getItem(BACKUP)); return b ? migrate(b) : null; } catch { return null; }
}
/** The save as a file's worth of text, and back again (for the player's own copy). */
export const exportSave = (s: Save) => JSON.stringify({ sprig: 'save', ...s }, null, 1);
export function importSave(text: string): Save | null {
  const v = parse(text);
  if (!v || v.sprig !== 'save' || typeof v.level !== 'number') return null;
  delete v.sprig;
  return migrate(v);
}
export function writeSave(s: Save) {
  try {
    // the one before is kept as the backup, so a write cut off half way never loses everything
    const prev = localStorage.getItem(KEY);
    if (prev && parse(prev)) localStorage.setItem(BACKUP, prev);
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch { /* private mode: progress lasts the session */ }
}

/** New Game Plus: the story begun again, keeping Sprig's growth, gear, purse and finds; the wild is tougher each time. */
export function newGamePlus(s: Save): Save {
  const n = newSave();
  return { ...n, level: s.level, sap: s.sap, leaves: s.leaves, picks: [...s.picks], path: s.path, owned: structuredClone(s.owned), equip: { ...s.equip },
    secrets: [...s.secrets], ngp: (s.ngp ?? 0) + 1, bestTime: s.bestTime, runs: s.runs, met: [...s.met] };
}
/** How much tougher the wild is in New Game Plus. */
export const ngpScale = (s: Save) => 1 + 0.4 * (s.ngp ?? 0);
