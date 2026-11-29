// Sprig's growth and gear: sap (experience), levels, the upgrades chosen at each level, the forms he grows
// through, and the weapons and charms bought from the wizard with Gilded Leaves. Pure: no drawing, no DOM.

export type Form = 'little' | 'sprig' | 'scout' | 'knight' | 'bloom';
export type MainId = 'whip' | 'pike' | 'hammer' | 'mace';
export type RangedId = 'sling' | 'slingshot' | 'blowpipe' | 'boomerang' | 'bow';
export type CharmId = 'none' | 'protea' | 'feather' | 'acorn' | 'lantern';
export type UpgradeId = 'heart' | 'reach' | 'seeds' | 'swift' | 'spring' | 'double' | 'bark' | 'quick';

export interface Save {
  version: 1;
  level: number;
  /** Sap gathered in all, and how much the current level began at. */
  sap: number;
  /** Gilded Leaves in the purse. */
  leaves: number;
  /** Upgrades chosen at level-ups (repeats allowed up to each one's limit). */
  picks: UpgradeId[];
  /** Chosen at level 6. */
  path: 'scout' | 'knight' | null;
  owned: { main: MainId[]; ranged: RangedId[]; charm: CharmId[] };
  equip: { main: MainId; ranged: RangedId; charm: CharmId };
  /** Level-ups earned but not yet chosen (shown when the game next stops). */
  pending: number;
  runs: number;
  bestTime: number | null;
  /** The world: where Sprig is, what he has found, opened and done. */
  area: AreaId;
  entry: string;
  visited: AreaId[];
  quests: Record<QuestId, QuestState>;
  /** The Miller's sails found (by id), dog collars gathered for Gander, chests opened, bramble gates broken. */
  sails: string[];
  collars: number;
  chests: string[];
  gates: string[];
  bossBeaten: boolean;
  /** People already met, so they greet him differently the second time. */
  met: string[];
}

/** The places of the world, side-on, joined at their edges and doors. */
export type AreaId = 'green' | 'downs' | 'tunnel' | 'wood' | 'barrows';
export const AREA_NAME: Record<AreaId, string> = { green: 'Hollow Green', downs: 'The Downs', tunnel: 'The Old Tunnel', wood: 'The Old Wood', barrows: 'The Barrows' };
export type QuestId = 'sails' | 'hunt' | 'collars';
export type QuestState = 'none' | 'active' | 'done';
export const QUESTS: Record<QuestId, { name: string; giver: string; goal: (s: Save) => string }> = {
  sails: { name: 'The Miller\u2019s Lost Sails', giver: 'the Miller', goal: (s) => s.sails.length >= SAILS ? 'All four sails found: take them to the Miller' : `${s.sails.length} of ${SAILS} sails found` },
  collars: { name: 'Gander\u2019s Training', giver: 'Gander', goal: (s) => s.collars >= COLLARS ? `${COLLARS} dog collars: take them to Gander` : `${s.collars} of ${COLLARS} dog collars` },
  hunt: { name: 'The Hunt on the Downs', giver: 'the old wizard', goal: (s) => s.bossBeaten ? 'The Hunt-Master has fallen: tell the wizard' : 'Bring down the Hunt-Master at the castle gate' },
};
export const SAILS = 4, COLLARS = 5;

export function newSave(): Save {
  return {
    version: 1, level: 1, sap: 0, leaves: 0, picks: [], path: null,
    owned: { main: ['whip'], ranged: ['sling'], charm: ['none'] },
    equip: { main: 'whip', ranged: 'sling', charm: 'none' },
    pending: 0, runs: 0, bestTime: null,
    area: 'green', entry: 'start', visited: ['green'], quests: { sails: 'none', hunt: 'none', collars: 'none' },
    sails: [], collars: 0, chests: [], gates: [], bossBeaten: false, met: [],
  };
}

// ── Levels ───────────────────────────────────────────────────────────────────

/** Total sap needed to reach each level (index = level). */
export const LEVEL_SAP = [0, 0, 20, 50, 95, 145, 205, 270, 350, 435, 525, 630, 740, 860];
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
export interface Charm { id: CharmId; name: string; text: string; price: number; minLevel: number }
export const CHARMS: Record<CharmId, Charm> = {
  none: { id: 'none', name: 'No charm', text: '', price: 0, minLevel: 1 },
  feather: { id: 'feather', name: 'Sugarbird Feather', text: 'jump 10% higher', price: 18, minLevel: 1 },
  acorn: { id: 'acorn', name: 'Acorn Cap', text: 'bramble thorns cannot hurt you', price: 15, minLevel: 1 },
  protea: { id: 'protea', name: 'Protea Charm', text: '+1 heart', price: 30, minLevel: 3 },
  lantern: { id: 'lantern', name: 'Little Lantern', text: '+25% sap from everything', price: 30, minLevel: 2 },
};

export type Slot = 'main' | 'ranged' | 'charm';
const TABLE = { main: MAINS, ranged: RANGEDS, charm: CHARMS } as const;
export const itemOf = (slot: Slot, id: string) => (TABLE[slot] as Record<string, { name: string; text: string; price: number; minLevel: number }>)[id];

export function canBuy(s: Save, slot: Slot, id: string): { ok: boolean; reason: string } {
  const it = itemOf(slot, id);
  if ((s.owned[slot] as string[]).includes(id)) return { ok: false, reason: 'owned' };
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
  runMax: number;
  jumpV: number;
  doubleJump: boolean;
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
}

export function statsOf(s: Save): Stats {
  const form = formOf(s);
  const n = (id: UpgradeId) => picksOf(s, id);
  const quick = 1 - 0.15 * n('quick');
  const reach = 1 + 0.15 * n('reach');
  const m = MAINS[s.equip.main], r = RANGEDS[s.equip.ranged];
  // the forms: Little Sprig is small and frail; the Scout is quick and sure with a sling; the Knight is tough and strikes harder; In Bloom, a little of everything
  const formHearts = { little: 0, sprig: 0, scout: 0, knight: 1, bloom: 1 }[form];
  const formSpeed = { little: 0.95, sprig: 1, scout: 1.1, knight: 0.96, bloom: 1.05 }[form];
  const formJump = { little: 0.95, sprig: 1, scout: 1.04, knight: 1, bloom: 1.04 }[form];
  const knightHit = form === 'knight' || form === 'bloom' ? 1 : 0;
  const scoutShot = form === 'scout' || form === 'bloom' ? 1 : 0;
  return {
    form,
    hearts: 3 + n('heart') + formHearts + (s.equip.charm === 'protea' ? 1 : 0),
    runMax: 290 * formSpeed * (1 + 0.08 * n('swift')),
    jumpV: 780 * formJump * (1 + 0.07 * n('spring')) * (s.equip.charm === 'feather' ? 1.1 : 1),
    doubleJump: n('double') > 0 || form === 'scout' || form === 'bloom',
    invuln: 1.1 + (n('bark') ? 0.5 : 0),
    knockMul: n('bark') ? 0.6 : form === 'knight' ? 0.75 : 1,
    thornProof: s.equip.charm === 'acorn',
    sapMul: s.equip.charm === 'lantern' ? 1.25 : 1,
    main: { ...m, reach: m.reach * reach, cd: m.cd * quick, damage: m.damage + knightHit },
    ranged: { ...r, cd: r.cd * quick },
    shots: 1 + n('seeds') + scoutShot,
    body: form === 'little' ? { w: 20, h: 38 } : form === 'bloom' ? { w: 22, h: 52 } : { w: 22, h: 46 },
  };
}

// ── Saving ───────────────────────────────────────────────────────────────────

const KEY = 'sprig.save';
export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return newSave();
    const s = JSON.parse(raw) as Save;
    if (s.version !== 1) return newSave();
    const base = newSave();
    return { ...base, ...s, owned: { ...base.owned, ...s.owned }, equip: { ...base.equip, ...s.equip }, quests: { ...base.quests, ...(s.quests ?? {}) } };
  } catch { return newSave(); }
}
export function writeSave(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: progress lasts the session */ } }
