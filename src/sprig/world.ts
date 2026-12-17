// Sprig: a platformer slice set on the downs of Goosebridge.
// The simulation only: no drawing, no DOM, so it can be tested. Units are pixels and seconds; y grows downward.
import { statsOf, newSave, GROWTH, SAP, type Stats, type RangedId, type AreaId, type SpellId, type BossKind } from './rpg';
import { newStyle, noteToken, styleStep, styleHurt, styleSap, type StyleState, type Token } from './style';
import { ATTACKS, CHAIN, COMBAT, DEFENCE, PARRYABLE, SLING, WEIGHT, KNOCK_BY_WEIGHT, pace, stageOf, canBuffer, canLink, canCancel, chooseAttack, pierceAt, bounceAt, hangAt, liftFor, plungeBonus, type AttackId, type AttackDef } from './combat';
export type { BossKind } from './rpg';

export interface Rect { x: number; y: number; w: number; h: number }
export interface Solid extends Rect {
  /** Ground blocks are solid on every side; ledges only hold you up from above (jump up through them). */
  kind: 'ground' | 'ledge';
  /** A numbered door freed from Old Gnarl, lying where it fell as a ledge (drawn as a door; its number). */
  door?: number;
}
/** A platform that drifts back and forth; it carries whoever stands on it. */
export interface Mover extends Rect {
  x0: number; x1: number; speed: number; dir: 1 | -1; dx: number;
  /** A lift moves up and down instead, between y0 (top) and y1 (bottom). */
  lift?: { y0: number; y1: number; dy: number };
}
/** The creatures of the downs. A bud is a little levy dropped by a Bulb Mother. */
export type FoeKind = 'levy' | 'hound' | 'runner' | 'pincushion' | 'bulb' | 'lancer' | 'bud';
/** A lance thrown by a Cone-Bush Lancer. */
export interface FoeShot { x: number; y: number; vx: number; vy: number; t: number; /** Turned back by a parry: it hurts foes now, not Sprig. */ ref?: boolean; kind?: 'lance' | 'spear' | 'acorn' | 'seed' | 'wisp' | 'quill' | 'grape' | BossShot | TowerShot }
/** What the later bosses throw: fish, silver scales, salt, cogs, wax, stones, paper darts, buttons and brine. */
export type BossShot = 'fish' | 'scale' | 'salt' | 'cog' | 'wax' | 'stone' | 'dart' | 'button' | 'brine';
/** What the hostile towers fire: thorns, coals, stone shards, rune-chips and firebrands. */
export type TowerShot = 'thorn' | 'coal' | 'shard' | 'rune' | 'brand';
/** Shots that fly straight (the rest fall in an arc). */
const STRAIGHT = new Set<FoeShot['kind']>(['thorn', 'shard', 'rune', 'scale', 'dart', 'wax']);
const shotGravity = (k: FoeShot['kind']) => !k || k === 'lance' ? P.lancer.lanceG : STRAIGHT.has(k) ? 0 : 900;

/** Towers from the old war, gone wild: they stand in the levels and fire on Sprig until he breaks them. */
export type TurretKind = 'bramble' | 'ember' | 'bell' | 'gargoyle' | 'menhir' | 'beacon';
export interface Turret extends Rect {
  id: number; kind: TurretKind; hp: number; maxHp: number;
  /** Seconds to its next shot, since it was last struck, and since it fell (0 while it stands). */
  cd: number; hurtT: number; broken: number;
}
export const TURRETS: Record<TurretKind, { name: string; hp: number; reach: number; cd: number; shot: TowerShot | 'toll'; speed: number }> = {
  bramble: { name: 'Bramble Tower', hp: 5, reach: 430, cd: 1.7, shot: 'thorn', speed: 520 },
  ember: { name: 'Ember Kiln', hp: 7, reach: 520, cd: 2.6, shot: 'coal', speed: 0 },
  bell: { name: 'Bell Spire', hp: 7, reach: 320, cd: 3.4, shot: 'toll', speed: 0 },
  gargoyle: { name: 'Gargoyle Perch', hp: 9, reach: 640, cd: 2.8, shot: 'shard', speed: 700 },
  menhir: { name: 'Standing Stone', hp: 11, reach: 520, cd: 2.3, shot: 'rune', speed: 560 },
  beacon: { name: 'Barrow Beacon', hp: 11, reach: 500, cd: 2.4, shot: 'brand', speed: 0 },
};
export const TURRET_SIZE = { w: 46, h: 104 };
export function makeTurret(id: number, kind: TurretKind, x: number, base: number): Turret {
  const T = TURRETS[kind];
  return { id, kind, x: x - TURRET_SIZE.w / 2, y: base - TURRET_SIZE.h, w: TURRET_SIZE.w, h: TURRET_SIZE.h, hp: T.hp, maxHp: T.hp, cd: 1 + (id % 3) * 0.4, hurtT: 0, broken: 0 };
}
/** How much harder each level is than the first: foes' toughness, what they pay, and how hard they hit. */
/** How much tougher each level is. Past the sixth the climb is gentler, so the long story stays playable. */
export const tierScale = (tier: number) => ({ hp: 1 + 0.5 * (Math.min(tier, 6) - 1) + 0.22 * Math.max(0, tier - 6), boss: 1 + 0.25 * (Math.min(tier, 6) - 1) + 0.15 * Math.max(0, tier - 6), pay: 1 + 0.35 * (Math.min(tier, 6) - 1) + 0.12 * Math.max(0, tier - 6), hurt: tier >= 4 ? 2 : 1, rate: Math.max(0.7, 1 - 0.07 * (tier - 1)) });
/** Gilded Leaves a boss spills: its own share, and more the further along it waits. */
export const bossLeaves = (kind: BossKind, tier: number) => BOSSES[kind].leaves + 3 * Math.max(0, tier - 1);

/** A boss, waiting in its arena: the Hunt-Master on the downs, and one in each of the other wild places. */
export type BossState = 'asleep' | 'stalk' | 'spear' | 'crouch' | 'leap' | 'horn' | 'winded' | 'fallen'
  /** Old Gnarl's: rising out of the channel; the telegraphed arm slam; the arm stuck in the bank. */
  | 'rise' | 'slam' | 'stuck';
export interface Boss {
  kind: BossKind;
  /** Where it waits, to set it back there if Sprig falls in the fight. */
  homeX: number;
  x: number; y: number; w: number; h: number; vx: number; vy: number;
  hp: number; maxHp: number; dir: 1 | -1;
  state: BossState;
  /** Seconds in the current state, and where he is in his round of attacks. */
  t: number; step: number;
  /** Spears thrown in this volley; dogs called in all. */
  thrown: number;
  onGround: boolean;
  hurtT: number;
  /** For the leap: where from, where to. */
  fromX: number; toX: number;
  /** The arena between its bramble walls. */
  arena: Arena;
  /** The walls closed behind Sprig. */
  closed: boolean;
  /** Which of its phases the fight is in (1 to begin), and seconds left of the roar between phases (it cannot be hurt then). */
  phase?: number; phaseT?: number;
  /** Seconds to its next root spike, and to the next thing falling from the canopy. */
  spikeT?: number; rainT?: number;
  /** Old Gnarl: the numbered doors freed from his back so far, and where his arm comes down. */
  doors?: number; strikeX?: number;
}
/**
 * Old Gnarl's fight, as the chapter tells it: he rises out of the channel with roots and branches breaking the ground;
 * he slams an arm down (it is raised and shaking first) sending shockwaves both ways to jump; the arm sticks in the
 * bank, and the numbered door on his back swings loose beside it: whip the door to free it. Each door freed is a third
 * of him (his other wounds cannot carry him past the next door), lies where it falls as a ledge to stand on, and moves
 * the fight on (the roots tear free, then the canopy comes down). The third door, and he sits down and weeps.
 */
export const GNARL = { rise: 1.8, tele: 0.8, reach: 170, stuck: 2.6, stuckAngry: 2.1, doors: 3, door: { w: 48, h: 74 }, numbers: [11, 12, 13] };
/** Where the loose door hangs while his arm is stuck: between his front and where the arm came down. */
export function gnarlDoor(b: Boss): Rect | null {
  if (b.kind !== 'gnarl' || b.state !== 'stuck' || b.strikeX === undefined) return null;
  const front = b.dir > 0 ? b.x + b.w : b.x, a = Math.min(front, b.strikeX), z = Math.max(front, b.strikeX);
  const x = Math.min(a, (a + z) / 2 - GNARL.door.w / 2);
  return { x, y: b.arena.floor - GNARL.door.h - 6, w: Math.max(GNARL.door.w, z - x), h: GNARL.door.h };
}
/**
 * The set-piece bosses change as they weaken: at each threshold (a share of their hearts) they roar, and from then on
 * root spikes burst up under Sprig (cracks show first) and things fall from above. Each array is per phase after the first.
 */
export const BOSS_PHASES: Partial<Record<BossKind, { at: number[]; spike: (number | 0)[]; rain: (number | 0)[]; rainShot: NonNullable<FoeShot['kind']>; roar: string[] }>> = {
  gnarl: { at: [2 / 3, 1 / 3], spike: [3.4, 4.6], rain: [0, 2.0], rainShot: 'acorn', roar: ['Old Gnarl tears his roots free!', 'The canopy comes down!'] },
  burrow: { at: [1 / 2], spike: [3.0], rain: [0], rainShot: 'seed', roar: ['The Burrow Mother splits the floor!'] },
  wight: { at: [1 / 2], spike: [0], rain: [1.6], rainShot: 'wisp', roar: ['The Barrow-Wight calls the mist down!'] },
};
/** A root spike: cracks for a moment (tele), then bursts up (up) where Sprig stood. */
export interface Spike { x: number; floor: number; t: number }
export interface Secret { id: string; x: number; y: number; got: boolean }
export const SPIKE = { tele: 0.8, up: 0.45, half: 22, tall: 70, roar: 1.4 };
/** The floor between a boss's bramble walls; wallH is how tall they grow (260 unless ledges would let Sprig climb out). */
export interface Arena { x0: number; x1: number; floor: number; wallH?: number }
/** What sets each boss apart: its body, its round of attacks, what it throws, and what it calls up.
 *  'spear' is its volley (of whatever it throws), 'leap' a jump that lands with shockwaves, and 'horn' its call
 *  (summoning creeps, or for the Old Pincushion a ring of quills). After the call every boss is winded. */
export interface BossKindDef {
  name: string; w: number; h: number; hp: number; speed: number;
  round: BossState[]; shot: NonNullable<FoeShot['kind']>; shots: number;
  summon: FoeKind | null; summons: number;
  leaves: number; sap: number;
  /** Shown when the walls close, and when it falls. */
  wake: string; fall: string;
}
export const BOSSES: Record<BossKind, BossKindDef> = {
  huntmaster: { name: 'The Hunt-Master', w: 44, h: 96, hp: 46, speed: 80, round: ['stalk', 'spear', 'stalk', 'leap', 'horn'], shot: 'spear', shots: 2, summon: 'hound', summons: 1, leaves: 10, sap: SAP.huntmaster,
    wake: 'The Hunt-Master bars the gate!', fall: 'The Hunt-Master falls! The gate is open.' },
  gnarl: { name: 'Old Gnarl', w: 64, h: 118, hp: 40, speed: 55, round: ['stalk', 'slam', 'stalk', 'spear', 'slam', 'horn'], shot: 'acorn', shots: 3, summon: 'runner', summons: 1, leaves: 8, sap: 35,
    wake: 'Old Gnarl rises out of the millrace, roots and all!', fall: 'Old Gnarl sits down hard in the sawdust, and very quietly begins to weep.' },
  burrow: { name: 'The Burrow Mother', w: 84, h: 72, hp: 34, speed: 40, round: ['stalk', 'spear', 'stalk', 'horn'], shot: 'seed', shots: 3, summon: 'bud', summons: 2, leaves: 8, sap: 30,
    wake: 'The Burrow Mother stirs in the dark!', fall: 'The Burrow Mother withers. The way to the barrows is clear.' },
  wight: { name: 'The Barrow-Wight', w: 40, h: 104, hp: 42, speed: 88, round: ['stalk', 'spear', 'leap', 'stalk', 'horn'], shot: 'wisp', shots: 3, summon: 'levy', summons: 1, leaves: 10, sap: 40,
    wake: 'The Barrow-Wight rises from its mound!', fall: 'The Barrow-Wight fades into the mist.' },
  pincushion: { name: 'The Old Pincushion', w: 76, h: 98, hp: 30, speed: 70, round: ['stalk', 'spear', 'leap', 'spear', 'horn'], shot: 'quill', shots: 3, summon: null, summons: 0, leaves: 8, sap: 35,
    wake: 'The Old Pincushion guards the rockfall!', fall: 'The Old Pincushion rolls away. The rockfall is yours.' },
  vine: { name: 'The Old Vine', w: 72, h: 120, hp: 48, speed: 50, round: ['stalk', 'spear', 'stalk', 'leap', 'spear', 'horn'], shot: 'grape', shots: 4, summon: 'bud', summons: 2, leaves: 12, sap: 50,
    wake: 'The Old Vine tears loose from its trellis!', fall: 'The Old Vine sinks back into the red earth. The harvest is safe.' },
  pelican: { name: 'The Toll Pelican', w: 96, h: 104, hp: 50, speed: 70, round: ['stalk', 'spear', 'leap', 'stalk', 'horn'], shot: 'fish', shots: 3, summon: null, summons: 0, leaves: 12, sap: 55,
    wake: 'The Toll Pelican rises from the reeds, the boom chain swinging!', fall: 'The chain slips free. The Toll Pelican flaps off over the vlei.' },
  silverfish: { name: 'The Almanac Silverfish', w: 128, h: 50, hp: 48, speed: 95, round: ['stalk', 'spear', 'stalk', 'spear', 'horn'], shot: 'scale', shots: 4, summon: 'bud', summons: 2, leaves: 12, sap: 55,
    wake: 'The Almanac Silverfish wriggles out of the wallpaper!', fall: 'The silverfish shakes loose the last strip of the tide chart.' },
  ram: { name: 'The Looking-Glass Ram', w: 84, h: 80, hp: 52, speed: 120, round: ['stalk', 'leap', 'stalk', 'spear', 'horn'], shot: 'salt', shots: 3, summon: null, summons: 0, leaves: 13, sap: 60,
    wake: 'White horns punch up through the crust!', fall: 'The ram charges the salt dam. Salt shatters, and the brine wheel turns.' },
  dassie: { name: 'The Brass Dassie', w: 76, h: 70, hp: 54, speed: 105, round: ['stalk', 'spear', 'leap', 'stalk', 'horn'], shot: 'cog', shots: 4, summon: 'runner', summons: 1, leaves: 13, sap: 60,
    wake: 'The Brass Dassie races in its wheel, squealing for oil!', fall: 'The wheel slows. The dassie sits down, and the pump falls quiet.' },
  moth: { name: 'The Candle Moth', w: 110, h: 96, hp: 54, speed: 85, round: ['stalk', 'spear', 'leap', 'spear', 'horn'], shot: 'wax', shots: 4, summon: null, summons: 0, leaves: 14, sap: 65,
    wake: 'The Candle Moth spreads its burnt wings across the beam!', fall: 'The last mirror latch springs. The beam narrows, and Nell lifts the lamp.' },
  spanback: { name: 'The Spanback', w: 150, h: 92, hp: 58, speed: 45, round: ['stalk', 'spear', 'stalk', 'leap', 'horn'], shot: 'stone', shots: 3, summon: 'levy', summons: 1, leaves: 14, sap: 65,
    wake: 'The unfinished bridge gathers itself and stands up!', fall: 'The keystones seat. The Spanback lies down, level at last.' },
  kite: { name: 'The Surveyor’s Kite', w: 104, h: 112, hp: 56, speed: 100, round: ['stalk', 'spear', 'leap', 'spear', 'horn'], shot: 'dart', shots: 2, summon: null, summons: 0, leaves: 15, sap: 70,
    wake: 'The Surveyor’s Kite snaps its tail and takes the wind!', fall: 'The last fold is lashed down. The kite settles into the Miller’s pond.' },
  coat: { name: 'The Bailiff’s Coat', w: 58, h: 112, hp: 60, speed: 80, round: ['stalk', 'spear', 'stalk', 'leap', 'horn'], shot: 'button', shots: 5, summon: 'levy', summons: 2, leaves: 15, sap: 75,
    wake: 'An empty blue coat steps from the tower, wiping the ink away!', fall: 'Buttoned round the tower rail, the coat hangs still. The third line runs to the sea.' },
  keeper: { name: 'The Keeper of the Last Ward', w: 52, h: 114, hp: 56, speed: 85, round: ['stalk', 'spear', 'leap', 'stalk', 'spear', 'horn'], shot: 'brine', shots: 3, summon: 'lancer', summons: 0, leaves: 20, sap: 100,
    wake: 'The Keeper sets her shoulder to the door and raises her measuring rod!', fall: 'The Keeper takes one step aside. Nell opens the door.' },
};
/** A shockwave running along the ground from his landing: jump it. */
export interface Wave { x: number; dir: 1 | -1; t: number; floor: number; /** A Bell Spire's toll, running free of any arena. */ free?: boolean }
export interface Foe {
  id: number;
  kind: FoeKind;
  x: number; y: number; vx: number; vy: number; w: number; h: number;
  hp: number;
  dir: 1 | -1;
  /** The stretch it patrols. */
  minX: number; maxX: number;
  onGround: boolean;
  /** Seconds left of its flinch after a lash. */
  hurtT: number;
  /** Seconds since it fell (0 while alive); it fades out and is removed. */
  deadT: number;
  /** Put to sleep by a blowpipe dart (it stands still while hurtT runs). */
  asleep: boolean;
  leapCd: number;
  bob: number;
  /** Lancer: seconds since it threw (it is empty-handed for a moment). Bulb Mother: seconds to her next bud. */
  actT: number;
  /** One of the stage's own creeps (not a bud or a dog the horn called), counted in the tally. */
  native?: boolean;
  /** A bud's mother, so she keeps only a few alive at once; and how many a mother has dropped. */
  mother?: number;
  /** Hits taken in the air since it last stood (each lifts it less). */
  juggle?: number;
  /** A training-yard dummy: it never strikes back or falls, only stands (or paces) and takes the blows. */
  dummy?: 'post' | 'armour' | 'launch' | 'mover';
  spawned?: number;
}
export interface Player extends Rect {
  vx: number; vy: number;
  onGround: boolean;
  /** Time since leaving the ground, for a forgiving late jump. */
  coyote: number;
  /** A jump pressed just before landing still counts. */
  jumpBuf: number;
  face: 1 | -1;
  hp: number;
  invuln: number;
  /** The whip: seconds into the current lash (0 when not lashing), and the cooldown. */
  lashT: number;
  lashCd: number;
  lashHit: number[];
  /** Run cycle phase, for the legs. */
  stride: number;
  /** The seed sling: seconds since the last throw (for the pose), and the cooldown. */
  slingT: number;
  slingCd: number;
  /** Platform it stands on, if moving. */
  riding: Mover | null;
  /** Mid-air jumps left (with Leaf Glide or as the Scout). */
  airJumps: number;
  /** On a ladder. */
  climbing: boolean;
  /** The spell: seconds until it can be cast again, and since the last cast (for the pose). */
  spellCd: number;
  spellT: number;
  /** The last firm ground he stood on, a step in from its edge: where a fall into a pit puts him back. */
  safe?: { x: number; y: number };
  /** Swinging on a vine from an anchor: which one, the vine's length, its angle from straight down and how fast that turns. */
  swing?: { a: number; len: number; ang: number; av: number; /** Caught with the grapple (held on R, reeled in to the vine's length). */ by?: 'grapple' } | null;
  /** Seconds since a skid began (for the dust and the pose), 0 when not skidding. */
  skidT?: number;
  /** Thrown up by a pad or off a vine: letting go of jump does not cut this rise short. */
  launch?: boolean;
  /** Seeds: the wait to the next planting, and whether this jump has had its one mid-air seed. */
  seedCd?: number; airSeed?: boolean;
  /** Under the soil: which patch. */
  burrow?: { soil: number } | null;
  /** Bark: how long down has been held, how long the bark has been up (0 when down), and the wait after it falls. */
  barkHold?: number; bark?: number; barkCd?: number;
  // ── close combat (combat.ts holds the numbers) ──
  /** The attack under way: which, seconds into it, what it has struck, the draw it was loosed at, where it began (height). */
  atk?: { id: AttackId; t: number; hit: number[]; draw: number; y0: number; lifted?: boolean; /** Its landing has been counted (for combos and style). */ noted?: boolean } | null;
  /** A press kept for a moment, with what was held as it was made. */
  abuf?: { t: number; up: boolean; down: boolean; back: boolean } | null;
  /** Where in the ground chain the last attack was (-1 none), how long the next press still continues it, and which way it struck. */
  chain?: number; comboWin?: number; lastDir?: 1 | -1;
  /** Seconds the attack button has been held, and the draw of a Piercing Vine (0 to 1). */
  holdT?: number; draw?: number;
  /** In one jump: air attacks made, Thorn Bounces, Skyward lifts. */
  airAtk?: number; bounces?: number; skyLift?: number;
  /** The dash: under way (seconds in, which way, in the air), the wait after, a press kept a moment, the air dash spent. */
  dash?: { t: number; dir: 1 | -1; air: boolean } | null; dashCd?: number; dashBuf?: number; airDash?: boolean;
  /** Seconds left of the dash's dodge (what foes throw passes through). */
  dodge?: number;
  /** A jump pressed in the air while an attack held him, for when it lets go. */
  lockJump?: boolean;
  /** A perfect dodge: spent for this dash; the counter window left. */
  perfectDone?: boolean; counter?: number;
  /** The sling: seconds held since the press, the aim (-1 up to 1 down), and the air shot spent. */
  slingHold?: number; aim?: number; seedHop?: boolean;
  /** The grapple: where its line is fastened (for drawing), the zip toward something heavy, and the wait after. */
  hook?: { x: number; y: number; t: number; kind: HookTarget['kind'] } | null;
  zip?: { t: number; x: number; y: number; foe?: number; boss?: boolean } | null;
  grappleCd?: number;
  /** Walls: the side he is against (-1, 1, 0), a moment's grace after leaving it, the side of the last wall jump
   *  (the next must be off the other side, or after landing), and a moment after a wall jump when pushing back is ignored. */
  wall?: -1 | 0 | 1; wallT?: number; wallDir?: -1 | 1; lastWall?: -1 | 0 | 1; wallLock?: number;
}
/** A giant protea on the ground: land on it from above and it flings Sprig up. t counts since it last fired. */
export interface Bloom { x: number; y: number; w: number; t: number }
/** A knot in a branch that Sprig's vine can catch and swing from. */
/** A knot to swing from. free: a hunter's hook-knot the grapple can catch before the vine is learned (the prologue). */
export interface Anchor { x: number; y: number; free?: boolean }
/** A latch over a bramble gate: hook it with the grapple and the gate is hauled up. */
export interface Latch { x: number; y: number; gate: string; pulled: boolean }
/** An optional line of knots to cross without touching the ground, ending at a ring. */
export interface HookRun { anchors: number[]; ring: Rect; state: 'idle' | 'on' | 'done'; sap: number }
/** A seed platform grown by Sprig: a ledge that grows in, lasts a few seconds, then wilts away. */
export interface Sprout { x: number; y: number; w: number; t: number }
/** A root socket at a gap's edge, where a living bridge can grow out across it (dir: which way), len long. cd: wait before it grows again. */
export interface Socket { x: number; y: number; dir: 1 | -1; len: number; cd: number }
/** A living bridge growing from a socket: t since it began; gone, how much has crumbled from the root end. */
export interface Bridge { x: number; y: number; dir: 1 | -1; len: number; t: number; gone: number; socket: number }
/** Soft soil Sprig can burrow through, between x0 and x1 on ground whose top is y. */
export interface Soil { x0: number; x1: number; y: number }
/** A plank that holds a moment once trodden on, then falls: t is -1 until trodden on, dy and vy its fall. */
export interface Crumble { x: number; y: number; w: number; t: number; dy: number; vy: number }
/**
 * Something hunting Sprig from behind, at x (its front). on: running yet. edge: a gap it cannot cross; reaching it, it
 * leaps and falls short (leapT counts the leap), and then it is gone.
 */
export interface Chase { x: number; speed: number; on: boolean; edge?: number; leapT: number; gone: boolean; caught: number; /** Where its leap from the edge comes down (short of the far side). */ fall?: number; leapX?: number; /** Its pace when close (the trials run it a little faster than the prologue). */ base?: number }
/** A gift lying in the way: picked up, it lends Sprig a root ability for this place. */
export interface Gift { x: number; y: number; got: boolean; gives: 'seeds' | 'vine' | 'bark' | 'burrow' | 'bridge' }
export interface Leaf { x: number; y: number; got: boolean; t: number }
/** Something a fallen creep leaves behind: a Gilded Leaf, or protea nectar that heals a heart. They fade after a while. */
export interface Drop { kind: 'leaf' | 'nectar' | 'collar'; x: number; y: number; vx: number; vy: number; t: number; onGround: boolean; w: number; h: number }
/** A word rising from where something happened ("+8 sap"). */
export interface Float { x: number; y: number; text: string; t: number; gold?: boolean }
export interface Checkpoint { x: number; y: number; lit: boolean }
export interface Input { left: boolean; right: boolean; jump: boolean; lash: boolean; sling?: boolean; up?: boolean; down?: boolean; interact?: boolean; cast?: boolean; root?: boolean; dash?: boolean; grapple?: boolean }
/** A spell going off where it was cast, for the drawing: how far it has spread, and for how long. */
export interface Cast { kind: SpellId; x: number; y: number; t: number; r: number }

// ── The wider world: areas joined at their edges, people, things to find, gates to break ──
export type Theme = 'downs' | 'green' | 'cave' | 'wood' | 'barrows' | 'cape' | 'vines'
  | 'vlei' | 'house' | 'pans' | 'pass' | 'light' | 'gorge' | 'fields' | 'ward' | 'keep' | 'lane';
/** Walking into this sends Sprig to another area, arriving at the named entry. */
export interface Exit extends Rect { to: AreaId; entry: string; label?: string; /** A door is taken by pressing to interact, not by walking into it. */ door?: boolean
  /** Why it is shut (a level not yet open): Sprig is turned back with this. */
  locked?: string;
  /** The road home, open once a level's boss is down. */
  home?: boolean;
  /** The Waystone: it opens the list of levels instead of leading anywhere. */
  waystone?: boolean
  /** The training yard behind the Inkwell: it opens the yard instead of leading anywhere. */
  yard?: boolean }
export type NpcId = 'wizard' | 'miller' | 'heron' | 'gander' | 'child' | 'hadeda' | 'nell';
export interface Npc { id: NpcId; x: number; y: number; face: 1 | -1 }
/** A sail or an egg lying somewhere, or a chest that holds a sail. */
export interface Item extends Rect { id: string; kind: 'sail' | 'chest' | 'egg' | 'token'; got: boolean; holds?: string; /** A chapter's objective piece: how it looks, and what finding it is called. */ shape?: import('./story').TokenShape; label?: string }
/** A wall of bramble: solid until a heavy enough blow breaks it. */
export interface Gate extends Rect { id: string; hp: number; broken: boolean; need: number }
/** Scenery drawn into the stage (houses, the well, a stall, a signpost, trees, mounds, mushrooms). */
export interface Decor {
  kind: 'cottage' | 'well' | 'stall' | 'sign' | 'tree' | 'mound' | 'mushrooms' | 'mill' | 'shaft' | 'roots' | 'protea' | 'hadeda' | 'waystone' | 'vinerow' | 'homestead' | 'casks'
    | 'reeds' | 'roof' | 'house14' | 'pipe' | 'lighthouse' | 'arch' | 'canola' | 'leytower' | 'wheel' | 'stove' | 'door';
  x: number; y: number; w?: number; h?: number; text?: string[]; lit?: boolean;
  /** A hadeda on the ground: which way it faces, and seconds since Sprig startled it into the air (unset while it feeds). */
  face?: 1 | -1; flown?: number;
}
/** A shot from the ranged weapon: a seed, a berry, a dart, a boomerang or an arrow. */
export interface Seed { kind: RangedId; x: number; y: number; vx: number; vy: number; t: number; spin: number; hit: number[]; back: boolean; /** An aimed seed hits harder by this. */ mul?: number }

export interface World {
  /** Which level this is (0 for Hollow Green), and so how hard it is. */
  tier: number;
  /** Hearts lost to each hurt (more in the later levels). */
  hurt: number;
  /** The wild towers standing (or fallen) here. */
  turrets: Turret[];
  /** Seconds before a shut way can say so again. */
  lockT: number;
  /** The chapter's objective: pieces needed before the boss will face Sprig, and how many he has. */
  objective: { need: number; got: number; what: string; one: string } | null;
  /** What Sprig can do: from his level, form, upgrades and gear. */
  stats: Stats;
  /** Which area this is, and how it looks. */
  areaId: AreaId;
  theme: Theme;
  ladders: Rect[];
  exits: Exit[];
  npcs: Npc[];
  items: Item[];
  gates: Gate[];
  decor: Decor[];
  /** Set when Sprig walks into an exit; the page then moves him to the next area. */
  exitTo: { to: AreaId; entry: string } | null;
  /** The person close enough to talk to, if any, and a door Sprig stands at. */
  talkTo: NpcId | null;
  doorHere: Exit | null;
  /** Gander wants collars: war dogs drop them while his quest is on. */
  wantCollars: boolean;
  width: number;
  height: number;
  solids: Solid[];
  movers: Mover[];
  /** Bramble thorns along the ground: they sting and throw you up. */
  thorns: Rect[];
  foes: Foe[];
  /** Lances in the air, thrown by Cone-Bush Lancers. */
  foeShots: FoeShot[];
  /** The stage's boss (null once there is none). */
  boss: Boss | null;
  waves: Wave[];
  seeds: Seed[];
  drops: Drop[];
  floats: Float[];
  casts: Cast[];
  /** The hunt chain: creeps brought down in quick succession, and the seconds left to keep it going. */
  chain: { n: number; t: number; best: number };
  /** Named combos and the style meter (style.ts). */
  style: StyleState;
  latches: Latch[];
  hookRun: HookRun | null;
  /** The stage's own creeps brought down, out of how many there were. */
  kills: number; foesTotal: number;
  leaves: Leaf[];
  checkpoints: Checkpoint[];
  /** Protea pads that bounce, and anchors for the vine. */
  blooms: Bloom[];
  anchors: Anchor[];
  /** Root spikes from a boss in a later phase. */
  spikes: Spike[];
  /** A trial's finish line. */
  finish?: number;
  /** Secrets to find: a pressed flower tucked somewhere hard to reach in each place. */
  secrets: Secret[];
  /** Night (the prologue): fireflies, no birds. */
  night?: boolean;
  sprouts: Sprout[];
  crumbles: Crumble[];
  chase: Chase | null;
  gift: Gift | null;
  sockets: Socket[];
  bridges: Bridge[];
  soils: Soil[];
  goal: Rect;
  player: Player;
  spawn: { x: number; y: number };
  /** Where Sprig came into the level: lanterns light only further along from here. */
  from: number;
  state: 'play' | 'clear';
  time: number;
  deaths: number;
  /** Things that happened this step, for sound and words on screen. */
  events: { kind: 'jump' | 'land' | 'lash' | 'sling' | 'thud' | 'hit' | 'block' | 'throw' | 'bud' | 'horn' | 'stomp' | 'arena' | 'bossHit' | 'bossFell' | 'fell' | 'hurt' | 'leaf' | 'nectar' | 'chain' | 'sweep' | 'lantern' | 'die' | 'clear' | 'talk' | 'item' | 'chest' | 'gate' | 'collar' | 'exit' | 'cast' | 'hadeda' | 'tower' | 'waystone' | 'locked' | 'token' | 'bounce' | 'vine' | 'unvine' | 'skid' | 'sprout' | 'bridge' | 'burrow' | 'unburrow' | 'bark' | 'unbark' | 'crumble' | 'caught' | 'gift' | 'snap' | 'leap' | 'lost' | 'phase' | 'spike' | 'secret' | 'dash' | 'plunge' | 'drawn' | 'thornBounce' | 'perfect' | 'parry' | 'combo' | 'aimed' | 'grapple' | 'zipped' | 'yank' | 'latch' | 'wallJump' | 'hookRun' | 'hookFail' | 'door' | 'stuck' | 'yard'; x: number; y: number; foe?: Foe['kind']; sap?: number; n?: number; id?: string; /** Damage dealt, for the optional numbers. */ v?: number }[];
  /** Previous step's jump and lash buttons, so holding them does not repeat. */
  held: { jump: boolean; lash: boolean; sling: boolean; interact: boolean; cast: boolean; root?: boolean; down?: boolean; dash?: boolean; grapple?: boolean };
}

/** A world with nothing in it yet: the areas fill it in. */
export function blankWorld(stats: Stats, areaId: AreaId, theme: Theme, width: number, spawn: { x: number; y: number }): World {
  return {
    tier: 1, hurt: 1, turrets: [], lockT: 0, objective: null,
    stats, areaId, theme, ladders: [], exits: [], npcs: [], items: [], gates: [], decor: [], exitTo: null, talkTo: null, doorHere: null, wantCollars: false,
    width, height: 720, solids: [], movers: [], thorns: [], foes: [], foeShots: [], boss: null, waves: [], spikes: [], secrets: [], seeds: [], drops: [], floats: [], casts: [],
    chain: { n: 0, t: 0, best: 0 }, style: newStyle(), latches: [], hookRun: null, kills: 0, foesTotal: 0, leaves: [], checkpoints: [], blooms: [], anchors: [], sprouts: [], crumbles: [], chase: null, gift: null, sockets: [], bridges: [], soils: [], goal: { x: -9999, y: -9999, w: 0, h: 0 },
    player: newPlayer(spawn, stats), spawn: { ...spawn }, from: spawn.x, state: 'play', time: 0, deaths: 0, events: [], held: { jump: false, lash: false, sling: false, interact: false, cast: false },
  };
}

export const P = {
  gravity: 2300,
  fallMax: 950,
  runMax: 290,
  accelGround: 2800,
  accelAir: 1700,
  friction: 3000,
  jumpV: 780,
  /** Let go of jump early and the rise is cut short: hold for a full jump. */
  jumpCut: 0.45,
  coyote: 0.12,
  buffer: 0.15,
  /** Holding jump near the top of a jump hangs a moment: less gravity while slow at the apex. */
  apex: { speed: 110, gravity: 0.55 },
  /** Turning around on the ground bites harder than running on, and kicks up a skid. */
  turn: 2.4,
  /** A protea pad's launch, as a share of the jump (more if jump is held as he lands on it). */
  bounce: { v: 1.35, held: 1.62 },
  /** The vine: how far it reaches to an anchor, the shortest and longest swing, a push from left/right, and the kick from letting go with a jump. */
  vine: { reach: 200, min: 70, max: 190, push: 2.6, damp: 0.25, kick: 240 },
  /** The grapple (R): how far it reaches, how fast it reels a long line in to the vine's length, the yank on a light
   *  creep, the zip to something heavy (and how close it stops), and the wait between throws. */
  grapple: { reach: 300, reel: 520, yank: 520, yankUp: 300, zip: 820, zipMax: 0.55, stop: 18, cd: 0.3 },
  /** Walls: the slide's top speed, the kick off one, and how long pushing back toward it is ignored after. */
  wall: { slide: 150, kickX: 340, kickY: 0.9, lock: 0.16, grace: 0.1, minH: 60 },
  /** Seed platforms: how wide, how long they last, the wait between plantings, how many at once, and where a ground planting grows (ahead and up). */
  seed: { w: 70, life: 3.6, wilt: 0.8, cd: 0.8, keep: 2, ahead: 50, up: 70 },
  /** Living bridges: how fast they grow, how long they hold, and how fast they crumble from the root end once they wilt. */
  bridge: { grow: 900, hold: 2.4, crumble: 170, near: 60 },
  /** Root burrow: speed through the soil, and the hop out. */
  burrow: { speed: 230, pop: 640 },
  /** Bark: how long down must be held to raise it, how slow he goes inside, how long it lasts, and the wait after. */
  bark: { hold: 0.14, slow: 0.35, max: 3.2, cd: 1.4 },
  /**
   * A chase: something hunting Sprig from behind. It runs at base speed, faster the further ahead he gets (pull, up to boost,
   * beyond lead), so it is always close but only catches him if he stops; bite is how near counts as caught, and reset
   * how far behind it is put after.
   */
  chase: { base: 235, lead: 270, pull: 1.6, boost: 420, bite: 34, reset: 480, leap: 0.95 },
  /** Crumbling planks: how long one holds once trodden on, and how fast it falls. */
  crumble: { hold: 0.42, g: 1900 },
  /** Extra gravity falling after jump is let go. Kept at 1: even 1.08 left seed and bridge sequences about 20 px short of
   *  gaps the levels were built around (the jump cut and the apex hang already give the arc its control). */
  fallMul: 1,
  /** Bumping a ceiling's corner by this much or less slides Sprig past it instead of stopping the jump. */
  corner: 7,
  /** The dash: speed, length, the dodge inside it (what foes throw passes through), the wait after, and a press kept this long. */
  dash: { v: 660, t: 0.16, dodge: 0.13, cd: 0.65, buffer: 0.12, airV: 600 },
  hp: 3,
  invuln: 1.1,
  knock: { x: 280, y: 420 },
  lash: { dur: 0.32, active: [0.07, 0.22] as [number, number], cd: 0.12, reach: 74, height: 40 },
  /** The seed sling: a lobbed shot that reaches far but lands softly (one hit), with a short wait between throws. */
  sling: { speed: 560, lift: 240, gravity: 1250, cd: 0.45, life: 1.6, pose: 0.25, size: 7 },
  levy: { hp: 2, speed: 46 },
  /** Restio Runner: quick, frail, hops at you. */
  runner: { hp: 1, speed: 150, hopV: 420, hopCd: 1.3, sees: 220 },
  /** Pincushion Warden: slow and tough; its shield turns blows from the front (heavy blows and shots from above get through). */
  pincushion: { hp: 4, speed: 30, turn: 0.9 },
  /** Bulb Mother: barely moves, and drops a bud every few seconds while Sprig is near, keeping a few alive. */
  bulb: { hp: 6, speed: 12, every: 3.4, keep: 3, near: 640, total: 6 },
  bud: { hp: 1, speed: 70 },
  /** Cone-Bush Lancer: throws its lance when Sprig is ahead and in reach. */
  lancer: { hp: 2, speed: 50, reach: 360, cd: 2.6, lanceV: 430, lanceLift: 140, lanceG: 420 },
  /** Why bring creeps down: what each may leave behind, and the hunt chain. */
  spoils: {
    /** Chance of a Gilded Leaf (and how many), and of protea nectar, from each kind. */
    leaf: { levy: 0.35, hound: 0.3, runner: 0.45, pincushion: 1, bulb: 1, lancer: 0.6, bud: 0 } as Record<string, number>,
    leaves: { pincushion: 2, bulb: 3 } as Record<string, number>,
    nectar: { levy: 0.1, hound: 0.1, runner: 0.1, pincushion: 0.5, bulb: 1, lancer: 0.2, bud: 0.04 } as Record<string, number>,
    fade: 12, magnet: 70,
    /** A chain lasts this long after each fall; from 3 falls sap is doubled, from 6 tripled. */
    chainT: 3.5, chain2: 3, chain3: 6,
    /** Bring down every one of the stage's creeps and the wizard pays this many leaves at the gate. */
    sweepLeaves: 15,
  },
  /** The Hunt-Master: how long each part of his round lasts, his spears, his leap, his horn. */
  hunt: {
    hp: 46, speed: 80, stalk: 1.3, spears: 2, spearGap: 0.55, spearV: 520, spearLift: 320,
    crouch: 0.5, leapT: 0.85, leapH: 260, waveV: 430, waveLife: 0.9, waveH: 20,
    horn: 1.8, dogs: 1, winded: 1.2, weakMul: 2, hurtT: 0.18,
    /** How fast a boss's flat shots run. */
    flatV: 430,
    /** Below half health he is quicker and calls more dogs. */
    angry: { speed: 1.15, spears: 3, dogs: 2 },
    leaves: 10,
  },
  hound: { hp: 1, speed: 62, chase: 250, sees: 320, leapV: 560, leapCd: 1.6 },
};

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// ── The stage: The Downs at Dusk ──────────────────────────────────────────────

/** A fresh run of the stage. Without stats, Sprig is as he is at the first level of the Sprig form. */
export function newWorld(stats: Stats = statsOf({ ...newSave(), level: GROWTH.sprig })): World {
  const G = 600; // the ground line
  const ground = (x0: number, x1: number, top = G): Solid => ({ kind: 'ground', x: x0, y: top, w: x1 - x0, h: 720 - top + 200 });
  const ledge = (x: number, y: number, w: number): Solid => ({ kind: 'ledge', x, y, w, h: 14 });
  // The old road: the start, the raft gap, the hound field and the broken causeway (x 0 to 4720), then the
  // long middle added later (x 4720 to 11720), then the last stretch, the arena and the gate (shifted on by SHIFT).
  const o = (x: number) => x + SHIFT;
  const solids: Solid[] = [
    ground(-200, 900),
    // first pit
    ground(1020, 1900),
    ledge(1180, 480, 150), ledge(1400, 390, 130),
    ground(1900, 2600, 540),
    // a stone to hop
    { kind: 'ground', x: 2250, y: 480, w: 70, h: 60 },
    // the long gap with a drifting raft
    ground(2800, 3720),
    ledge(3080, 470, 120), ledge(3260, 380, 120), ledge(3460, 300, 140),
    ground(3720, 4300),
    // the broken causeway
    ledge(4390, 520, 110), ledge(4580, 450, 110),
    // ── the long middle ──
    // the Chalk Steps: up three steps onto a high plateau, with ledges above for the leaves
    ground(4720, 5100),
    ground(5100, 5300, 540), ground(5300, 5480, 480), ground(5480, 6200, 420),
    ledge(5760, 330, 120), ledge(5960, 260, 120),
    // the Two Rafts over a wide gap, with a resting ledge between, down to the Hound Run
    ledge(6430, 470, 70),
    ground(6760, 8200, 500),
    ledge(7000, 400, 140), ledge(7300, 360, 140), ledge(7650, 400, 140), ledge(7950, 380, 120),
    // the Barrow Lift: a lift up the face of a high ridge
    ground(8200, 8460, 500),
    ground(8460, 9200, 260),
    ledge(8700, 170, 120),
    // Bramble Hollow: thorn beds, with low ledges to hop across them
    ground(9200, 10600),
    ledge(9370, 500, 160), ledge(9670, 490, 180), ledge(10020, 500, 160), ledge(10320, 490, 160),
    // the Broken Bridge: stepping-stone ledges over a long pit, and a raft at the end
    ledge(10650, 540, 120), ledge(10820, 500, 120), ledge(10990, 460, 120), ledge(11160, 500, 120), ledge(11320, 540, 110),
    // ── the last stretch, the arena and the gate ──
    ground(o(4720), o(5400)),
    ledge(o(4980), 470, 140),
    ground(o(5400), o(7400), 560),
  ];
  const movers: Mover[] = [
    { x: 2620, y: 520, w: 120, h: 16, x0: 2600, x1: 2720, speed: 70, dir: 1, dx: 0 },
    // the Two Rafts
    { x: 6220, y: 440, w: 110, h: 16, x0: 6210, x1: 6380, speed: 60, dir: 1, dx: 0 },
    { x: 6600, y: 400, w: 110, h: 16, x0: 6470, x1: 6650, speed: 75, dir: -1, dx: 0 },
    // the Barrow Lift
    { x: 8350, y: 480, w: 100, h: 16, x0: 8350, x1: 8350, speed: 70, dir: -1, dx: 0, lift: { y0: 240, y1: 480, dy: 0 } },
    // the Broken Bridge's last raft
    { x: 11400, y: 560, w: 100, h: 16, x0: 11400, x1: 11600, speed: 65, dir: 1, dx: 0 },
  ];
  const thorns: Rect[] = [
    { x: 1580, y: G - 14, w: 110, h: 14 },
    { x: 3300, y: G - 14, w: 140, h: 14 },
    { x: 4990, y: G - 14, w: 100, h: 14 },
    { x: 7450, y: 500 - 14, w: 110, h: 14 },
    { x: 9400, y: G - 14, w: 100, h: 14 }, { x: 9700, y: G - 14, w: 120, h: 14 }, { x: 10050, y: G - 14, w: 100, h: 14 }, { x: 10350, y: G - 14, w: 100, h: 14 },
    { x: o(5120), y: G - 14, w: 90, h: 14 },
  ];
  let id = 1;
  const foe = (kind: FoeKind, x: number, minX: number, maxX: number, ground = G): Foe => ({ ...makeFoe(id++, kind, x, ground, minX, maxX), native: true });
  const foes: Foe[] = [
    foe('levy', 600, 360, 860),
    foe('levy', 1500, 1300, 1860),
    foe('levy', 2100, 1960, 2230, 540),
    foe('hound', 3150, 2900, 3700),
    foe('hound', 3600, 2900, 3700),
    foe('levy', 4000, 3780, 4280),
    foe('levy', 4150, 3780, 4280),
    foe('runner', 1750, 1300, 1880),
    foe('runner', 3950, 3760, 4280),
    foe('pincushion', 4230, 3780, 4290),
    foe('lancer', 3560, 3460, 3710),
    // the Chalk Steps
    foe('levy', 4900, 4740, 4980),
    foe('runner', 5800, 5500, 6180, 420),
    foe('lancer', 6120, 5950, 6190, 420),
    foe('levy', 5700, 5500, 5900, 420),
    // the Hound Run
    foe('hound', 7200, 6800, 8180, 500),
    foe('hound', 7550, 6800, 8180, 500),
    foe('hound', 7850, 6800, 8180, 500),
    foe('lancer', 8120, 7900, 8195, 500),
    // the ridge above the Barrow Lift
    foe('pincushion', 8800, 8480, 9180, 260),
    foe('runner', 9050, 8700, 9190, 260),
    // Bramble Hollow
    foe('levy', 9600, 9520, 9690),
    foe('runner', 9900, 9830, 10040),
    foe('levy', 10200, 10160, 10340),
    foe('lancer', 10500, 10460, 10595),
    // the last stretch
    foe('hound', o(5000), o(4760), o(5380)),
    foe('levy', o(5250), o(4760), o(5100)),
    foe('levy', o(5700), o(5450), o(5950), 560),
    foe('hound', o(5850), o(5450), o(5950), 560),
    foe('lancer', o(5330), o(5200), o(5395)),
    foe('bulb', o(5980), o(5900), o(6100), 560),
  ];
  const leaf = (x: number, y: number): Leaf => ({ x, y, got: false, t: Math.random() * 6 });
  const leaves = [
    leaf(420, 540), leaf(960, 470), leaf(1255, 430), leaf(1465, 340), leaf(1465, 290),
    leaf(2285, 430), leaf(2700, 450), leaf(3140, 420), leaf(3320, 330), leaf(3530, 250), leaf(3600, 250),
    leaf(4445, 470), leaf(4635, 400),
    // the long middle
    leaf(5200, 490), leaf(5390, 430), leaf(5820, 280), leaf(6020, 210), leaf(6465, 420),
    leaf(7070, 350), leaf(7370, 310), leaf(7720, 350), leaf(8010, 330),
    leaf(8400, 300), leaf(8760, 120), leaf(9100, 210),
    leaf(9450, 450), leaf(10100, 450), leaf(10700, 490), leaf(11020, 410), leaf(11340, 490),
    // the last stretch
    leaf(o(5050), 420), leaf(o(6060), 480),
  ];
  const checkpoints: Checkpoint[] = [
    { x: 2000, y: 540, lit: false }, { x: 3800, y: G, lit: false },
    { x: 6840, y: 500, lit: false }, { x: 9280, y: G, lit: false },
    { x: o(5480), y: 560, lit: false }, { x: o(6220), y: 560, lit: false },
  ];
  const spawn = { x: 120, y: G - stats.body.h };
  const w = blankWorld(stats, 'downs', 'downs', o(7400), spawn);
  Object.assign(w, { solids, movers, thorns, foes, foesTotal: foes.length, leaves, checkpoints, boss: newHuntMaster(), goal: { x: o(7200), y: 420, w: 120, h: 140 } });
  // back west to the village
  w.exits.push({ x: -200, y: 300, w: 30, h: 300, to: 'green', entry: 'east', label: 'Hollow Green' });
  // one of the Miller's sails, caught on the high ledge above the Barrow Lift
  w.items.push({ id: 'sail_downs', kind: 'sail', x: 8735, y: 120, w: 50, h: 50, got: false });
  return w;
}

/** How far the long middle pushed the last stretch, the arena and the gate along. */
export const SHIFT = 7000;
export const ARENA = { x0: 6300 + SHIFT, x1: 7120 + SHIFT, floor: 560 };
export function newHuntMaster(): Boss { return newBoss('huntmaster', ARENA, ARENA.x0 + 600); }
/** A boss asleep in its arena at x, facing the middle. */
export function newBoss(kind: BossKind, arena: Arena, x: number): Boss {
  const K = BOSSES[kind];
  return { kind, homeX: x, x, y: arena.floor - K.h, w: K.w, h: K.h, vx: 0, vy: 0, hp: K.hp, maxHp: K.hp, dir: x > (arena.x0 + arena.x1) / 2 ? -1 : 1, state: 'asleep', t: 0, step: 0, thrown: 0, onGround: true, hurtT: 0, fromX: 0, toX: 0, arena: { ...arena }, closed: false };
}

const FOE_SIZE: Record<FoeKind, [number, number]> = { levy: [26, 44], hound: [40, 30], runner: [20, 46], pincushion: [34, 48], bulb: [46, 60], lancer: [24, 46], bud: [18, 30] };
export function makeFoe(id: number, kind: FoeKind, x: number, ground: number, minX: number, maxX: number): Foe {
  const [w, h] = FOE_SIZE[kind];
  return { id, kind, x, y: ground - h, vx: 0, vy: 0, w, h, hp: P[kind].hp, dir: -1, minX, maxX, onGround: true, hurtT: 0, deadT: 0, asleep: false, leapCd: 0, bob: Math.random() * 6, actT: kind === 'bulb' ? P.bulb.every : 9 };
}

/** A creep has fallen: sap (more in a hunt chain), maybe a leaf or nectar, and the tally. */
function fell(w: World, f: Foe) {
  const S = P.spoils;
  f.deadT = 0.0001;
  const c = w.chain;
  c.n = c.t > 0 ? c.n + 1 : 1; c.t = S.chainT; c.best = Math.max(c.best, c.n);
  const mul = c.n >= S.chain3 ? 3 : c.n >= S.chain2 ? 2 : 1;
  const base = Math.max(1, Math.round(SAP[f.kind] * mul * w.stats.sapMul * tierScale(w.tier).pay));
  const sap = base + styleSap(w.style.pts, base);
  const x = f.x + f.w / 2, y = f.y;
  w.events.push({ kind: 'fell', x, y, foe: f.kind, sap });
  w.floats.push({ x, y: y - 6, text: `+${sap} sap${mul > 1 ? ` ×${mul}` : ''}`, t: 0 });
  if (mul > 1 && (c.n === S.chain2 || c.n === S.chain3)) w.events.push({ kind: 'chain', x, y, n: c.n });
  if (f.native) w.kills++;
  // what it leaves behind, tossed up out of where it fell
  const n = Math.random() < (S.leaf[f.kind] ?? 0) ? (S.leaves[f.kind] ?? 1) : 0;
  const toss = (kind: Drop['kind'], i: number, of: number) => w.drops.push({ kind, x: x - 8 + (i - (of - 1) / 2) * 18, y: y + 6, vx: (i - (of - 1) / 2) * 60 + (Math.random() - 0.5) * 60, vy: -320 - Math.random() * 120, t: 0, onGround: false, w: 16, h: 16 });
  for (let i = 0; i < n; i++) toss('leaf', i, n);
  if (Math.random() < (S.nectar[f.kind] ?? 0)) toss('nectar', 0, 1);
  if (f.kind === 'hound' && w.wantCollars && Math.random() < 0.6) toss('collar', 0, 1);
}

/** A move landed (or a dash, parry or perfect dodge happened): style points, and a named combo if it completes one. */
function token(w: World, tok: Token) {
  const c = noteToken(w.style, tok, w.time);
  if (!c) return;
  const p = w.player;
  w.events.push({ kind: 'combo', x: p.x + p.w / 2, y: p.y, id: c.id }); // (its name is shown by the page, if style is)
}

/** Strike a foe from `fromX`. A Pincushion Warden's shield turns light blows from the side it faces, unless they come down from above. Returns false when blocked. */
function strike(w: World, f: Foe, dmg: number, fromX: number, knock: number, fromAbove = false, sleep = 0,
  o: { up?: number; lift?: number; stagger?: number; id?: string; weight?: number } = {}): boolean {
  if (f.kind === 'pincushion' && dmg < 2 && !fromAbove && Math.sign(fromX - (f.x + f.w / 2)) === f.dir) {
    w.events.push({ kind: 'block', x: f.x + f.w / 2 + f.dir * f.w / 2, y: f.y + f.h * 0.5 });
    f.vx = -f.dir * 60;
    return false;
  }
  f.hp -= dmg; f.hurtT = sleep || (o.stagger ?? 0.3); f.asleep = sleep > 0;
  // heavier creeps are thrown less far (the Pincushion Warden and the Bulb Mother barely at all)
  const k = o.weight !== undefined ? KNOCK_BY_WEIGHT[o.weight] : f.kind === 'pincushion' || f.kind === 'bulb' ? 0.35 : 1;
  if (f.onGround) f.juggle = 0;
  if (sleep) f.vx = 0;
  else {
    f.vx = Math.sign(f.x + f.w / 2 - fromX || 1) * knock * k;
    // a launch lifts it (less for each hit it takes before landing); otherwise a knock up and away
    if (o.lift && o.lift > 0) { f.vy = -o.lift; f.juggle = (f.juggle ?? 0) + 1; }
    else f.vy = (o.up ?? -260) * k;
    f.onGround = false;
  }
  w.events.push({ kind: 'hit', x: f.x + f.w / 2, y: f.y, id: o.id, n: o.weight === undefined ? 0 : ATTACKS[o.id as AttackId]?.weight ?? 0, v: dmg });
  if (f.dummy) f.hp = Math.max(f.hp, 1);
  else if (f.hp <= 0) fell(w, f);
  return true;
}

/** Cast the spell Sprig carries. Mend heals; the Gale and Thornbloom strike everything within reach of him. */
function castSpell(w: World, id: SpellId) {
  const p = w.player, S = w.stats, sp = S.spell!;
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  if (id === 'mend') {
    if (p.hp >= S.hearts) { w.floats.push({ x: cx, y: p.y - 10, text: 'not hurt', t: 0 }); return; }
    p.hp = Math.min(S.hearts, p.hp + 1);
    w.floats.push({ x: cx, y: p.y - 10, text: '+1 heart', t: 0, gold: true });
  } else {
    const r = sp.radius, near = (b: Rect) => Math.abs(b.x + b.w / 2 - cx) < r + b.w / 2 && Math.abs(b.y + b.h / 2 - cy) < r * 0.6 + b.h / 2;
    for (const f of w.foes) if (f.deadT === 0 && near(f)) strike(w, f, sp.damage, cx, id === 'gust' ? 620 : 300, id === 'thornbloom');
    const b = w.boss;
    if (b && b.state !== 'asleep' && b.state !== 'fallen' && near(b)) hitBoss(w, b, sp.damage);
    for (const tw of w.turrets) if (!tw.broken && near(tw)) hitTurret(w, tw, sp.damage);
  }
  p.spellCd = sp.cd; p.spellT = 0;
  if (id !== 'mend') token(w, 'spell');
  w.casts.push({ kind: id, x: cx, y: p.y + p.h, t: 0, r: sp.radius || 40 });
  w.events.push({ kind: 'cast', x: cx, y: cy, id });
}

export function newPlayer(at: { x: number; y: number }, st: Stats): Player {
  return { x: at.x, y: at.y, w: st.body.w, h: st.body.h, vx: 0, vy: 0, onGround: false, coyote: 0, jumpBuf: 0, face: 1, hp: st.hearts, invuln: 0, airJumps: 0, climbing: false, lashT: 0, lashCd: 0, lashHit: [], stride: 0, slingT: 9, slingCd: 0, riding: null, spellCd: 0, spellT: 9 };
}

// ── One step ───────────────────────────────────────────────────────────────

export function step(w: World, input: Input, dt: number) {
  w.events = [];
  const hold = () => { w.held = { jump: input.jump, lash: input.lash, sling: !!input.sling, interact: !!input.interact, cast: !!input.cast, root: !!input.root, down: !!input.down, dash: !!input.dash, grapple: !!input.grapple }; };
  if (w.state !== 'play') { hold(); return; }
  w.time += dt;
  const p = w.player, S = w.stats;
  const jumpPressed = input.jump && !w.held.jump;
  let lashPressed = input.lash && !w.held.lash;
  const slingPressed = !!input.sling && !w.held.sling;
  const interactPressed = !!input.interact && !w.held.interact;
  const castPressed = !!input.cast && !w.held.cast;
  const rootPressed = !!input.root && !w.held.root;
  const downPressed = !!input.down && !w.held.down;
  const dashPressed = !!input.dash && !w.held.dash;
  const grapplePressed = !!input.grapple && !w.held.grapple;
  hold();

  // movers drift first, so a rider is carried with them
  for (const m of w.movers) {
    if (m.lift) {
      // a lift: up (dir -1) and down (dir 1), resting a moment at each end
      const L = m.lift, ny = m.y + m.speed * m.dir * dt;
      L.dy = ny - m.y; m.y = ny; m.dx = 0;
      if (m.y <= L.y0) { m.y = L.y0; m.dir = 1; } else if (m.y >= L.y1) { m.y = L.y1; m.dir = -1; }
      continue;
    }
    const nx = m.x + m.speed * m.dir * dt;
    m.dx = nx - m.x; m.x = nx;
    if (m.x <= m.x0) { m.x = m.x0; m.dir = 1; } else if (m.x >= m.x1) { m.x = m.x1; m.dir = -1; }
  }
  if (p.riding) { p.x += p.riding.dx; if (p.riding.lift) p.y += p.riding.lift.dy; }

  // the vine: catch an anchor with the whip in mid-air, swing while it is held
  let want = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  // just off a wall jump, pushing back toward the wall does nothing for a moment
  p.wallLock = Math.max(0, (p.wallLock ?? 0) - dt);
  if (p.wallLock > 0 && want === p.wallDir) want = 0;
  if (!p.swing && lashPressed && !input.down && grabVine(w, p)) lashPressed = false;
  // the grapple: R throws a line at the best thing in reach (a knot, a creep, something heavy, a latch, a dropped leaf)
  p.grappleCd = Math.max(0, (p.grappleCd ?? 0) - dt);
  if (p.hook) { p.hook.t += dt; if (p.hook.t > 0.18 && !(p.swing?.by === 'grapple') && !p.zip) p.hook = null; }
  if (grapplePressed && !p.swing && !p.zip && !p.burrow && !p.climbing && p.grappleCd === 0) throwGrapple(w, p, input);
  const swinging = !!p.swing && swingVine(w, p, input, want, jumpPressed, dt);
  const zipping = !swinging && !!p.zip && zipStep(w, p, dt);
  // the living roots: seeds and bridges age, down on soft soil burrows, down held elsewhere raises bark
  ageRoots(w, dt);
  if (!swinging && !p.burrow && downPressed && S.burrow && p.onGround && onSoil(w, p) >= 0) startBurrow(w, p);
  const burrowing = !swinging && !!p.burrow && burrowStep(w, p, want, jumpPressed, dt);
  // an attack holds Sprig to its swing until its recovery may be cut short; while it holds he faces where he struck
  const k = pace(S.main);
  const A0 = p.atk ? ATTACKS[p.atk.id] : null;
  const locked = !!A0 && !canCancel(A0, p.atk!.t, k);
  const groundSwing = locked && !A0!.air;
  if (!swinging && !burrowing && !zipping) {
  barkStep(w, p, input, dt);
  if (rootPressed) plantRoot(w, p);
  // the dash: a burst along the ground or through the air, with a dodge inside it
  dashStep(w, p, want, dashPressed, dt);
  // run (the facing is held while an attack swings; running cuts a recovery short once it may be)
  if (want && !locked) p.face = want > 0 ? 1 : -1;
  // (the dash may already have ended the attack this step)
  if (want && A0 && p.atk && !locked && !A0.air && p.atk.t > (A0.startup + A0.active) * k) endAttack(p);
  // turning about on the ground bites harder, and skids
  const turning = p.onGround && want !== 0 && p.vx * want < -60;
  if (turning && !p.skidT && Math.abs(p.vx) > 160) w.events.push({ kind: 'skid', x: p.x + p.w / 2, y: p.y + p.h });
  p.skidT = turning ? (p.skidT ?? 0) + dt : 0;
  const accel = p.onGround ? P.accelGround * (turning ? P.turn : 1) : P.accelAir;
  const runCap = S.runMax * (p.bark ? P.bark.slow : 1) * ((p.draw ?? 0) > 0 ? COMBAT.charge.walk : 1) * ((p.slingHold ?? 0) >= SLING.aim.hold ? SLING.aim.slow : 1);
  const airSwing = !!A0 && A0.air && !p.onGround;
  if (p.dash) { /* the dash carries him */ }
  else if (groundSwing && p.onGround) p.vx = approach(p.vx, 0, P.friction * 0.35 * dt); // the lunge slides out under him
  else if (want) p.vx = clamp(p.vx + want * accel * dt, -runCap, runCap);
  else if (p.onGround) p.vx = approach(p.vx, 0, P.friction * dt);
  else if (!airSwing) p.vx = approach(p.vx, 0, P.friction * 0.25 * dt); // an air attack keeps his speed
  if (p.bark || (p.draw ?? 0) > 0) p.vx = clamp(p.vx, -runCap, runCap);

  // jump: buffered a moment before landing, allowed a moment after leaving an edge
  // (a jump pressed while an attack holds him is kept until it lets go: Rising Root, then jump after what it threw)
  p.jumpBuf = jumpPressed ? P.buffer : locked ? p.jumpBuf : Math.max(0, p.jumpBuf - dt);
  const airJumpPressed = jumpPressed || (!locked && !!p.lockJump);
  p.lockJump = locked ? (p.lockJump || (jumpPressed && !p.onGround)) : false;
  p.coyote = p.onGround ? P.coyote : Math.max(0, p.coyote - dt);
  if (p.onGround) p.airJumps = S.doubleJump ? 1 : 0;
  // a wall jump: against a wall in the air (or just off it), kick away from it; the next must be off the other side
  const Wl = P.wall;
  p.wallT = p.wall && !p.onGround ? Wl.grace : Math.max(0, (p.wallT ?? 0) - dt);
  if (p.onGround) p.lastWall = 0;
  if (p.jumpBuf > 0 && p.coyote === 0 && !p.onGround && p.wallT > 0 && p.wallDir && p.wallDir !== p.lastWall && !p.bark && !locked && !p.climbing) {
    const d = p.wallDir;
    p.vx = -d * Wl.kickX; p.vy = -S.jumpV * Wl.kickY; p.face = (-d) as 1 | -1;
    p.jumpBuf = 0; p.wallT = 0; p.wall = 0; p.lastWall = d; p.wallLock = Wl.lock; p.airDash = false; p.lockJump = false;
    if (p.dash) p.dash = null;
    if (p.atk) endAttack(p);
    w.events.push({ kind: 'wallJump', x: p.x + (d > 0 ? p.w : 0), y: p.y + p.h / 2, n: d });
  } else if (p.jumpBuf > 0 && p.coyote > 0 && !p.bark && !locked) {
    // out of a dash the jump keeps only a little extra speed, so dashing never stretches a gap by much
    if (p.dash) { p.vx = p.dash.dir * Math.min(Math.abs(p.vx), S.runMax * 1.1); p.dash = null; }
    p.vy = -S.jumpV; p.onGround = false; p.coyote = 0; p.jumpBuf = 0; p.riding = null; p.draw = 0;
    if (p.atk) endAttack(p);
    w.events.push({ kind: 'jump', x: p.x, y: p.y });
  } else if (airJumpPressed && !p.onGround && p.coyote === 0 && p.airJumps > 0 && !p.bark && !locked) {
    // the second jump: a flap of the leaf cloak
    p.airJumps--; p.vy = -S.jumpV * 0.88; p.jumpBuf = 0; p.lockJump = false;
    if (p.dash) { p.vx = p.dash.dir * Math.min(Math.abs(p.vx), S.runMax * 1.1); p.dash = null; }
    if (p.atk) endAttack(p);
    w.events.push({ kind: 'jump', x: p.x, y: p.y });
  }
  if (p.vy >= 0 || p.onGround) p.launch = false;
  if (!input.jump && p.vy < 0 && !p.launch) p.vy *= Math.pow(P.jumpCut, dt * 30); // a short tap is a short hop

  // ladders: up or down on one to climb it; a jump or walking off the top lets go
  const ladder = w.ladders.find((l) => overlap({ x: p.x + p.w / 2 - 2, y: p.y, w: 4, h: p.h }, l));
  if (ladder && !p.climbing && (input.up || (input.down && p.y + p.h < ladder.y + ladder.h - 4))) { p.climbing = true; p.riding = null; }
  if (p.climbing) {
    if (!ladder || jumpPressed) { p.climbing = false; if (jumpPressed) { p.vy = -S.jumpV * 0.8; w.events.push({ kind: 'jump', x: p.x, y: p.y }); } }
    else {
      p.vx = 0; p.x += (ladder.x + ladder.w / 2 - (p.x + p.w / 2)) * Math.min(1, dt * 12);
      p.vy = input.up ? -170 : input.down ? 170 : 0;
      // at the top, step off onto whatever is there
      if (input.up && p.y + p.h <= ladder.y + 2) { p.climbing = false; p.vy = 0; p.y = ladder.y - p.h; }
    }
  }
  // gravity and movement against the stage (lighter at the top of a held jump, for a moment's hang)
  const hang = input.jump && Math.abs(p.vy) < P.apex.speed && !p.onGround ? P.apex.gravity : 1;
  // a firmer fall once jump is let go; an air attack hangs a moment (less each time in one jump); a dash and a plunge set their own course
  const A = p.atk ? ATTACKS[p.atk.id] : null, st = A ? stageOf(A, p.atk!.t, k) : 'done';
  const plunging = A?.id === 'plunge' && (st === 'startup' || st === 'active');
  let grav = P.gravity * hang;
  if (p.vy > 0 && !input.jump && !p.launch) grav *= P.fallMul;
  if (A?.air && !plunging && (st === 'startup' || st === 'active') && !p.onGround) grav *= hangAt(A, (p.airAtk ?? 1) - 1);
  if (p.climbing) { /* the ladder holds him */ }
  else if (p.dash?.air) p.vy = 0;
  else if (plunging) p.vy = st === 'startup' ? 0 : COMBAT.plunge.v;
  else p.vy = Math.min(P.fallMax, p.vy + grav * dt);
  // pressed against a wall while falling: a slow slide down it
  if (p.wall && want === p.wall && !p.onGround && p.vy > Wl.slide && !p.dash && !plunging) p.vy = Wl.slide;
  const wasGround = p.onGround, prevFeet = p.y + p.h, landV = p.vy;
  if (p.climbing) { p.y += p.vy * dt; p.onGround = false; if (p.y + p.h >= ladder!.y + ladder!.h && input.down) p.climbing = false; }
  else moveBody(w, p, dt, true);
  if (p.onGround && !wasGround) w.events.push({ kind: 'land', x: p.x, y: p.y, n: Math.round(landV) });
  p.wall = p.onGround || p.climbing ? 0 : wallSide(w, p);
  if (p.wall) p.wallDir = p.wall;
  if (p.onGround) { p.airAtk = 0; p.bounces = 0; p.skyLift = 0; p.airDash = false; p.seedHop = false; }
  if (plunging && p.onGround && !wasGround) plungeLand(w, p);
  bloomBounce(w, p, prevFeet, input.jump);
  if (plunging && p.vy < 0) endAttack(p); // a protea pad threw him: the dive is over
  p.stride = p.onGround && Math.abs(p.vx) > 20 ? p.stride + Math.abs(p.vx) * dt * 0.06 : p.onGround ? 0 : p.stride;
  }
  for (const b of w.blooms) b.t += dt;
  hookRunStep(w, p);

  styleStep(w.style, dt);
  // the root whip (or whichever close weapon he carries): the attack state machine, with its numbers in combat.ts
  meleeStep(w, p, input, lashPressed, want, dt);

  // the ranged weapon: shots flung forward, carrying a little of Sprig's own speed
  const RW = S.ranged;
  p.slingCd = Math.max(0, p.slingCd - dt);
  p.slingT += dt;
  // a tap throws at once: ahead, or (with Up) nearly straight up, or (Down, in the air) down and ahead with a hop.
  // Held, the sling is aimed instead (Up and Down tilt it, with the arc shown) and loosed, harder, when let go.
  const free = (!p.atk || canCancel(ATTACKS[p.atk.id], p.atk.t, pace(S.main))) && !p.draw;
  const AIM = SLING.aim;
  if (slingPressed && p.slingCd === 0 && free) {
    if (p.atk) endAttack(p);
    const air = !p.onGround && !p.climbing;
    const how = input.up ? 'up' : input.down && air && !p.seedHop ? 'down' : 'ahead';
    throwSeeds(w, how);
    if (how === 'down') { p.seedHop = true; p.vy = Math.min(p.vy, -SLING.down.hop); }
    p.slingCd = RW.cd; p.slingT = 0;
    w.events.push({ kind: 'sling', x: p.x, y: p.y, id: how });
  }
  if (input.sling && !p.swing && !p.burrow) {
    const was = p.slingHold ?? 0;
    p.slingHold = slingPressed ? 0 : was + dt;
    if (p.slingHold >= AIM.hold) {
      if (was < AIM.hold) p.aim = 0;
      p.aim = Math.max(-1, Math.min(1, (p.aim ?? 0) + ((input.down ? 1 : 0) - (input.up ? 1 : 0)) * AIM.turn * dt));
    }
  } else {
    if ((p.slingHold ?? 0) >= AIM.hold && free && p.slingCd < RW.cd * 0.5) {
      if (p.atk) endAttack(p);
      throwSeeds(w, 'aimed');
      p.slingCd = RW.cd * AIM.cd; p.slingT = 0;
      w.events.push({ kind: 'aimed', x: p.x, y: p.y });
    }
    p.slingHold = 0;
  }
  // the spell, if he carries one
  p.spellCd = Math.max(0, p.spellCd - dt);
  p.spellT += dt;
  if (castPressed && S.spell && p.spellCd === 0) castSpell(w, S.spell.id);
  for (const c of w.casts) c.t += dt;
  w.casts = w.casts.filter((c) => c.t < 0.8);

  for (const sd of w.seeds) {
    sd.t += dt; sd.spin += dt * 18;
    if (RW.returns && sd.kind === 'boomerang') {
      // out, then home to Sprig's hand
      if (!sd.back && sd.t > RW.life * 0.45) { sd.back = true; sd.hit = []; }
      if (sd.back) {
        const dx = p.x + p.w / 2 - sd.x, dy = p.y + 14 - sd.y, d = Math.hypot(dx, dy) || 1;
        sd.vx = (dx / d) * RW.speed * 1.1; sd.vy = (dy / d) * RW.speed * 1.1;
        if (d < 18) sd.t = 99;
      }
    } else sd.vy += RANGED_GRAVITY(sd.kind) * dt;
    sd.x += sd.vx * dt; sd.y += sd.vy * dt;
    const r = P.sling.size / 2, box = { x: sd.x - r, y: sd.y - r, w: r * 2, h: r * 2 };
    const bs = w.boss;
    const sdmg = RW.damage * (sd.mul ?? 1);
    if (bs && bs.state !== 'asleep' && bs.state !== 'fallen' && !sd.hit.includes(-1) && overlap(box, bs)) {
      sd.hit.push(-1); hitBoss(w, bs, sdmg); if ((bs.phaseT ?? 0) <= 0) token(w, sd.mul ? 'aimed' : 'seed');
      if (!RW.pierce) { sd.t = 99; continue; }
    }
    const tw = w.turrets.find((t) => !t.broken && !sd.hit.includes(-100 - t.id) && overlap(box, t));
    if (tw) {
      sd.hit.push(-100 - tw.id); hitTurret(w, tw, sdmg);
      if (!RW.pierce) { sd.t = 99; continue; }
    }
    const foe = w.foes.find((f) => f.deadT === 0 && !sd.hit.includes(f.id) && overlap(box, f));
    if (foe) {
      sd.hit.push(foe.id);
      if (strike(w, foe, sdmg, sd.x - sd.vx * 0.05, 140, sd.vy > 250, RW.sleep ?? 0)) token(w, sd.mul ? 'aimed' : 'seed');
      if (!RW.pierce) sd.t = 99;
    } else if (!(RW.returns && sd.back) && w.solids.some((s) => (s.kind === 'ground' || sd.vy > 0) && overlap(box, s))) {
      w.events.push({ kind: 'thud', x: sd.x, y: sd.y }); sd.t = 99;
    }
  }
  w.seeds = w.seeds.filter((sd) => sd.t < (sd.kind === 'boomerang' ? RW.life * 2.5 : RW.life) && sd.y < w.height + 40);

  // foes
  for (const f of [...w.foes]) stepFoe(w, f, dt);
  w.foes = w.foes.filter((f) => f.deadT < 0.9);
  if (w.boss) stepBoss(w, w.boss, dt);
  stepTurrets(w, dt);
  for (const wv of w.waves) { wv.t += dt; wv.x += wv.dir * P.hunt.waveV * dt; }
  for (const k of w.spikes) k.t += dt;
  w.spikes = w.spikes.filter((k) => k.t < SPIKE.tele + SPIKE.up + 0.3);
  w.waves = w.waves.filter((wv) => wv.t < P.hunt.waveLife && (wv.free || (!!w.boss && wv.x > w.boss.arena.x0 && wv.x < w.boss.arena.x1)));
  // lances and spears in flight
  for (const l of w.foeShots) {
    l.t += dt; l.vy += shotGravity(l.kind) * dt; l.x += l.vx * dt; l.y += l.vy * dt;
    if (l.ref && l.t < 2.4) {
      // a parried shot strikes the first thing of theirs it meets
      const box = { x: l.x - 8, y: l.y - 6, w: 16, h: 12 }, dmg = S.main.damage * DEFENCE.parry.dmg;
      const f = w.foes.find((q) => q.deadT === 0 && overlap(box, q));
      const bs = w.boss;
      if (f) { strike(w, f, dmg, l.x - l.vx * 0.05, 200, true, 0, { stagger: 0.5 }); l.t = 99; continue; }
      if (bs && bs.state !== 'asleep' && bs.state !== 'fallen' && overlap(box, bs)) { hitBoss(w, bs, dmg); l.t = 99; continue; }
      const tw = w.turrets.find((q) => !q.broken && overlap(box, q));
      if (tw) { hitTurret(w, tw, dmg); l.t = 99; continue; }
    }
    if (w.solids.some((s) => s.kind === 'ground' && overlap({ x: l.x - 3, y: l.y - 3, w: 6, h: 6 }, s))) { l.t = 99; w.events.push({ kind: 'thud', x: l.x, y: l.y }); }
  }
  w.foeShots = w.foeShots.filter((l) => l.t < 2.5);

  // hurts: foes, thorns, the pit
  p.invuln = Math.max(0, p.invuln - dt);
  if (p.invuln === 0 && !p.burrow) {
    // running into a creep or a boss does no harm: only what they throw, their shockwaves and bramble thorns hurt
    // (under the soil nothing reaches him; in bark, thorns and shockwaves do nothing and shots glance off)
    const barked = (p.bark ?? 0) > 0, dodging = (p.dodge ?? 0) > 0;
    // in the dash's dodge, what foes throw, their shockwaves and root spikes pass through him (bramble thorns still sting)
    const shotAt = (l: FoeShot) => !l.ref && overlap(p, { x: l.x - 8, y: l.y - 3, w: 16, h: 6 });
    // a perfect dodge: something that would have struck him meets him inside the dodge (once a dash)
    if (dodging && !p.perfectDone && !barked) {
      const near = w.foeShots.some(shotAt)
        || w.waves.some((wv) => p.y + p.h > wv.floor - P.hunt.waveH && Math.abs(p.x + p.w / 2 - wv.x) < 18)
        || w.spikes.some((k) => k.t > SPIKE.tele && k.t < SPIKE.tele + SPIKE.up && Math.abs(p.x + p.w / 2 - k.x) < SPIKE.half && p.y + p.h > k.floor - SPIKE.tall);
      if (near) {
        p.perfectDone = true; p.counter = DEFENCE.perfect.counter; p.dashCd = 0;
        w.events.push({ kind: 'perfect', x: p.x + p.w / 2, y: p.y + p.h / 2 });
        w.floats.push({ x: p.x + p.w / 2, y: p.y - 14, text: 'perfect dodge', t: 0, gold: true });
        token(w, 'perfect');
      }
    }
    let lance = dodging ? undefined : w.foeShots.find(shotAt);
    const thorn = S.thornProof || barked ? undefined : w.thorns.find((t) => overlap(p, t));
    const wave = barked || dodging ? undefined : w.waves.find((wv) => p.y + p.h > wv.floor - P.hunt.waveH && Math.abs(p.x + p.w / 2 - wv.x) < 18);
    const spiked = barked || dodging ? undefined : w.spikes.find((k) => k.t > SPIKE.tele && k.t < SPIKE.tele + SPIKE.up && Math.abs(p.x + p.w / 2 - k.x) < SPIKE.half && p.y + p.h > k.floor - SPIKE.tall);
    if (lance) lance.t = 99;
    if (lance && barked) { w.events.push({ kind: 'block', x: lance.x, y: lance.y }); lance = undefined; }
    if (thorn || lance || wave || spiked) {
      const from = spiked ? spiked.x : wave ? wave.x - wave.dir * 10 : lance ? lance.x - lance.vx : p.x + p.w / 2 - p.face;
      p.hp -= w.hurt; p.invuln = S.invuln; p.atk = null; p.lashT = 0; p.draw = 0; p.dash = null; p.abuf = null; p.counter = 0; p.slingHold = 0; p.zip = null;
      styleHurt(w.style);
      p.vx = (p.x + p.w / 2 < from ? -1 : 1) * P.knock.x * S.knockMul; p.vy = -P.knock.y * Math.max(0.7, S.knockMul); p.onGround = false; p.riding = null;
      w.events.push({ kind: 'hurt', x: p.x, y: p.y, id: thorn ? 'thorn' : undefined });
      if (p.hp <= 0) die(w, wave ? 'wave' : lance ? (lance.kind ?? 'lance') : spiked ? 'spike' : 'thorn');
    }
  }
  // firm ground underfoot (not a raft or a ladder) is where a fall puts him back
  if (p.onGround && !p.riding && !p.climbing) {
    const s = w.solids.find((q) => Math.abs(q.y - (p.y + p.h)) < 2 && p.x + p.w > q.x && p.x < q.x + q.w);
    if (s) p.safe = { x: s.w > p.w + 48 ? Math.min(Math.max(p.x, s.x + 24), s.x + s.w - p.w - 24) : s.x + (s.w - p.w) / 2, y: s.y - p.h };
  }
  // a fall into a pit costs hearts like a hit and puts him back where he fell from; only the last heart sends him to the lantern
  if (p.y > w.height + 40) {
    if (!p.safe || p.hp <= w.hurt) die(w, 'pit');
    else {
      p.hp -= w.hurt; p.x = p.safe.x; p.y = p.safe.y; p.vx = 0; p.vy = 0; p.onGround = false; p.invuln = S.invuln;
      styleHurt(w.style);
      w.events.push({ kind: 'hurt', x: p.x, y: p.y });
    }
  }
  crumbleStep(w, p, dt);
  chaseStep(w, p, dt);
  const g = w.gift;
  if (g && !g.got && overlap(p, { x: g.x - 14, y: g.y - 30, w: 28, h: 30 })) {
    g.got = true; w.stats = { ...w.stats, [g.gives]: true };
    w.events.push({ kind: 'gift', x: g.x, y: g.y - 14, id: g.gives });
  }

  // spoils: drops fall and settle, drift to Sprig when he is near, and are picked up; the chain runs down
  const SP = P.spoils;
  w.chain.t = Math.max(0, w.chain.t - dt);
  if (w.chain.t === 0) w.chain.n = 0;
  for (const d of w.drops) {
    d.t += dt;
    const dx = p.x + p.w / 2 - (d.x + d.w / 2), dy = p.y + p.h / 2 - (d.y + d.h / 2), dist = Math.hypot(dx, dy);
    if (dist < SP.magnet && d.t > 0.35) { d.x += (dx / dist) * 420 * dt; d.y += (dy / dist) * 420 * dt; }
    else { d.vx *= d.onGround ? 0.8 : 0.99; d.vy = Math.min(P.fallMax, d.vy + P.gravity * 0.6 * dt); moveBody(w, d, dt, false); }
    if (d.t > 0.25 && overlap(p, d)) {
      d.t = 99;
      if (d.kind === 'leaf') w.events.push({ kind: 'leaf', x: d.x, y: d.y });
      else if (d.kind === 'collar') { w.events.push({ kind: 'collar', x: d.x, y: d.y }); w.floats.push({ x: d.x, y: d.y - 10, text: 'a dog collar', t: 0, gold: true }); }
      else { p.hp = Math.min(S.hearts, p.hp + 1); w.events.push({ kind: 'nectar', x: d.x, y: d.y }); w.floats.push({ x: d.x, y: d.y - 10, text: '+1 heart', t: 0, gold: true }); }
    }
  }
  w.drops = w.drops.filter((d) => d.t < SP.fade && d.y < w.height + 40);
  for (const fl of w.floats) { fl.t += dt; fl.y -= 34 * dt; }
  w.floats = w.floats.filter((fl) => fl.t < 1.4);

  // things to find: sails lying about, chests to open (they pop a sail out)
  // hadedas feeding on the turf take off, shouting, when Sprig comes close
  for (const d of w.decor) {
    if (d.kind !== 'hadeda') continue;
    if (d.flown !== undefined) d.flown += dt;
    else if (Math.abs(p.x + p.w / 2 - d.x) < 150 && Math.abs(p.y + p.h - d.y) < 140) {
      d.flown = 0; d.face = p.x + p.w / 2 < d.x ? 1 : -1;
      w.events.push({ kind: 'hadeda', x: d.x, y: d.y, id: w.areaId });
    }
  }
  for (const sc of w.secrets) {
    if (sc.got || !overlap(p, { x: sc.x - 12, y: sc.y - 24, w: 24, h: 28 })) continue;
    sc.got = true; w.events.push({ kind: 'secret', x: sc.x, y: sc.y, id: sc.id });
    w.floats.push({ x: sc.x, y: sc.y - 20, text: 'a secret!', t: 0, gold: true });
  }
  for (const it of w.items) {
    if (it.got || !overlap(p, it)) continue;
    if (it.kind === 'sail') { it.got = true; w.events.push({ kind: 'item', x: it.x, y: it.y, id: it.id }); w.floats.push({ x: it.x + it.w / 2, y: it.y, text: 'one of the Miller\u2019s sails!', t: 0, gold: true }); }
    else if (it.kind === 'token') {
      it.got = true; w.events.push({ kind: 'token', x: it.x, y: it.y, id: it.id });
      if (w.objective) w.objective.got = Math.min(w.objective.need, w.objective.got + 1);
      w.floats.push({ x: it.x + it.w / 2, y: it.y, text: `${it.label ?? 'found'}${w.objective ? ` (${w.objective.got} of ${w.objective.need})` : ''}`, t: 0, gold: true });
    }
    else if (it.kind === 'egg') { it.got = true; w.events.push({ kind: 'item', x: it.x, y: it.y, id: it.id }); w.floats.push({ x: it.x + it.w / 2, y: it.y, text: 'a hadeda egg!', t: 0, gold: true }); }
    else if (interactPressed || it.holds) {
      it.got = true; w.events.push({ kind: 'chest', x: it.x, y: it.y, id: it.id });
      if (it.holds) w.items.push({ id: it.holds, kind: 'sail', x: it.x - 4, y: it.y - 70, w: 50, h: 50, got: false });
      w.drops.push(...[0, 1, 2].map((i) => ({ kind: 'leaf' as const, x: it.x + it.w / 2 - 8, y: it.y - 10, vx: (i - 1) * 90, vy: -360, t: 0, onGround: false, w: 16, h: 16 })));
    }
  }
  // people: the nearest within reach can be talked to
  const pcx = p.x + p.w / 2;
  const near = w.npcs.filter((n) => Math.abs(n.x - pcx) < 70 && Math.abs(n.y - (p.y + p.h)) < 60).sort((a, b) => Math.abs(a.x - pcx) - Math.abs(b.x - pcx))[0];
  w.talkTo = near ? near.id : null;
  if (near && interactPressed) { w.events.push({ kind: 'talk', x: near.x, y: near.y, id: near.id }); p.vx = 0; }
  // the way on to another area: walk into an edge, or use a door
  w.doorHere = near ? null : w.exits.find((e) => e.door && overlap(p, e)) ?? null;
  const ex = w.exits.find((e) => overlap(p, e) && (!e.door || (interactPressed && !near)));
  w.lockT = Math.max(0, w.lockT - dt);
  if (ex && ex.locked) {
    // a level not yet open: turned back at the edge, and told why
    if (!ex.door) { p.x = ex.x + ex.w / 2 < p.x + p.w / 2 ? ex.x + ex.w : ex.x - p.w; p.vx = 0; }
    if (w.lockT === 0) { w.floats.push({ x: p.x + p.w / 2, y: p.y - 16, text: ex.locked, t: 0 }); w.events.push({ kind: 'locked', x: p.x, y: p.y, id: ex.to }); w.lockT = 2.5; }
  } else if (ex && ex.waystone) { w.events.push({ kind: 'waystone', x: p.x, y: p.y }); }
  else if (ex && ex.yard) { w.events.push({ kind: 'yard', x: p.x, y: p.y }); }
  else if (ex && !w.exitTo) { w.exitTo = { to: ex.to, entry: ex.entry }; w.events.push({ kind: 'exit', x: p.x, y: p.y, id: ex.to }); }

  // leaves, lanterns, the gate
  for (const l of w.leaves) {
    l.t += dt;
    if (!l.got && overlap(p, { x: l.x - 12, y: l.y - 12, w: 24, h: 24 })) { l.got = true; w.events.push({ kind: 'leaf', x: l.x, y: l.y }); }
  }
  for (const c of w.checkpoints) {
    // a lantern lights as Sprig passes it, and only ever moves his waking place further from where he came in (levels entered from the east run west)
    if (!c.lit && p.x + p.w / 2 >= c.x && p.x + p.w / 2 < c.x + 160 && p.y + p.h <= c.y + 4 && Math.abs(c.x - w.from) > Math.abs(w.spawn.x - w.from)) {
      c.lit = true; w.spawn = { x: c.x - 10, y: c.y - p.h - 2 };
      p.hp = S.hearts;
      w.events.push({ kind: 'lantern', x: c.x, y: c.y });
    }
  }
  // the castle gate opens only once the Hunt-Master has fallen
  if (overlap(p, w.goal) && (!w.boss || w.boss.state === 'fallen')) {
    w.state = 'clear';
    if (w.foesTotal > 0 && w.kills >= w.foesTotal) w.events.push({ kind: 'sweep', x: p.x, y: p.y, n: SP.sweepLeaves });
    w.events.push({ kind: 'clear', x: p.x, y: p.y });
  }
}

// ── Close combat ─────────────────────────────────────────────────────────────

/** Done with the attack: the chain stays open a moment for the next press. */
function endAttack(p: Player) {
  if (!p.atk) return;
  if (CHAIN.includes(p.atk.id) || p.atk.id === 'retreat') p.comboWin = COMBAT.window;
  p.atk = null; p.lashT = 0;
}

/** Begin an attack: its step forward (or hop back), the dive, and the sound. */
function startAttack(w: World, p: Player, id: AttackId, draw = 0) {
  const A = ATTACKS[id];
  p.atk = { id, t: 0, hit: [], draw, y0: p.y };
  p.lashT = 0.0001; p.lashHit = p.atk.hit; p.lashCd = 0; p.comboWin = 0;
  p.chain = CHAIN.indexOf(id) >= 0 ? CHAIN.indexOf(id) : id === 'retreat' ? (p.chain ?? -1) : -1;
  if (id === 'retreat') p.face = p.lastDir ?? p.face; // he turns back to the foe as he hops away from it
  p.lastDir = p.face;
  if (!A.air && !p.climbing && p.onGround) {
    if (A.lunge) p.vx = p.face * Math.max(Math.abs(p.vx) * 0.5, A.lunge);
    if (A.hop) { p.vx = -p.face * A.hop[0]; p.vy = -A.hop[1]; p.onGround = false; p.riding = null; }
  }
  if (A.air && id !== 'plunge') {
    p.airAtk = (p.airAtk ?? 0) + 1;
    // falling fast, an air attack checks the fall (less each time in one jump)
    p.vy = Math.min(p.vy, 120 + 220 * (p.airAtk - 1));
  }
  if (id === 'plunge') p.vx *= 0.35;
  w.events.push({ kind: 'lash', x: p.x + p.w / 2, y: p.y, id, n: A.weight });
}

/** Where an attack reaches, from where Sprig stands and faces. The plain lash keeps each weapon's own reach. */
export function attackBox(p: Player, S: Stats, A: AttackDef, draw = 0): Rect {
  if (A.id === 'lash1' || p.climbing) return lashBox(p, S);
  const cx = p.x + p.w / 2, R = S.main.reach;
  if (A.id === 'plunge') return { x: cx - 28, y: p.y + p.h * 0.45, w: 56, h: p.h * 0.55 + 24 };
  const [a, b0, y0, y1] = A.box, b = A.id === 'pierce' ? pierceAt(draw).reach : b0;
  const extra = S.main.height > 60 ? S.main.height - 40 : 0; // the mace reaches higher
  const top = A.low ? p.y + p.h + y0 : p.y + y0 - extra;
  return { x: p.face > 0 ? cx + a * R : cx - b * R, y: top, w: (b - a) * R, h: y1 - y0 + extra };
}

/** The attack state machine: buffer a press, draw a Piercing Vine while the button is held, begin the next attack when
 *  the last allows, and strike whatever the live part of the swing reaches (each thing once). */
function meleeStep(w: World, p: Player, input: Input, pressed: boolean, want: number, dt: number) {
  const S = w.stats, k = pace(S.main);
  p.comboWin = Math.max(0, (p.comboWin ?? 0) - dt);
  if (!p.comboWin && !p.atk) p.chain = -1;
  if (p.abuf) { p.abuf.t -= dt; if (p.abuf.t <= 0) p.abuf = null; }
  const busy = !!p.swing || !!p.burrow;
  let cur = p.atk ? ATTACKS[p.atk.id] : null;
  // a press is kept a moment, with what was held as it was made (not in the first half of a swing: mashing does nothing)
  // (back: pulling away from where the chain struck, while it is still open)
  const chainOpen = (!!cur && !cur.air) || (p.comboWin ?? 0) > 0;
  if (pressed && !busy && (!cur || canBuffer(cur, p.atk!.t, k))) p.abuf = { t: COMBAT.buffer, up: !!input.up, down: !!input.down, back: chainOpen && want !== 0 && want === -(p.lastDir ?? p.face) };
  // held on the ground: after a moment, the whip is drawn back for a Piercing Vine, loosed when the button is let go
  p.holdT = input.lash ? (pressed ? 0 : (p.holdT ?? 0) + dt) : 0;
  const C = COMBAT.charge;
  const canDraw = input.lash && p.onGround && !p.climbing && !busy && !p.dash && (!cur || canCancel(cur, p.atk!.t, k));
  if (canDraw && p.holdT >= C.delay) {
    if (p.atk) { endAttack(p); cur = null; }
    const was = p.draw ?? 0;
    p.draw = Math.min(1, was + dt / (C.full * k));
    if (p.draw >= 1 && was < 1) w.events.push({ kind: 'drawn', x: p.x + p.w / 2, y: p.y });
    p.abuf = null;
  } else if ((p.draw ?? 0) > 0) {
    const d = p.draw!; p.draw = 0;
    if (!input.lash && p.onGround && d * C.full >= C.min) { startAttack(w, p, 'pierce', d); cur = ATTACKS.pierce; }
  }
  // the next attack, when the last lets it (a dash finishes first)
  if (p.abuf && !busy && !p.dash && !(p.draw ?? 0) && (!cur || canLink(cur, p.atk!.t, k))) {
    const air = !p.onGround && !p.climbing;
    const id = chooseAttack({ air, climbing: p.climbing, intent: p.abuf, chain: p.chain ?? -1, window: cur ? 1 : (p.comboWin ?? 0), airCount: p.airAtk ?? 0 });
    p.abuf = null;
    if (id) { if (p.atk) p.atk = null; startAttack(w, p, id); cur = ATTACKS[id]; }
  }
  if (!p.atk || !cur) return;
  const a = p.atk;
  a.t += dt; p.lashT = a.t;
  const st = stageOf(cur, a.t, k);
  if (st === 'active') meleeHits(w, p, cur, a);
  if (st === 'done') endAttack(p);
}

/** The live part of a swing: strike every creep, bramble wall, tower and boss it reaches, each once. */
function meleeHits(w: World, p: Player, A: AttackDef, a: NonNullable<Player['atk']>) {
  const S = w.stats, M = S.main, box = attackBox(p, S, A, a.draw), cx = p.x + p.w / 2;
  const counter = (p.counter ?? 0) > 0 ? DEFENCE.perfect.mul : 1;
  const dmg = M.damage * (A.id === 'pierce' ? pierceAt(a.draw).mul : A.mul) * counter;
  let struck = false;
  // a parry: the live swing meets something thrown that can be turned, and sends it back faster
  for (const l of w.foeShots) {
    if (l.ref || !PARRYABLE.has(l.kind ?? 'lance') || !overlap(box, { x: l.x - 8, y: l.y - 6, w: 16, h: 12 })) continue;
    const PR = DEFENCE.parry;
    l.ref = true; l.t = 0;
    const v = Math.max(420, Math.abs(l.vx) * PR.speed);
    l.vx = p.face * v; l.vy = Math.min(l.vy * -0.3, -PR.lift);
    // sent back at the nearest of them ahead (the boss too), allowing for the drop on the way
    const ahead = [...w.foes.filter((f) => f.deadT === 0), ...(w.boss && w.boss.state !== 'asleep' && w.boss.state !== 'fallen' ? [w.boss] : [])]
      .map((r) => ({ r, dx: r.x + r.w / 2 - l.x, dy: r.y + r.h * 0.4 - l.y }))
      .filter((o) => Math.sign(o.dx) === p.face && Math.abs(o.dx) < PR.reach && Math.abs(o.dy) < 260)
      .sort((a, b) => Math.abs(a.dx) - Math.abs(b.dx))[0];
    if (ahead) { const T = Math.abs(ahead.dx) / v; l.vy = ahead.dy / T - 0.5 * shotGravity(l.kind) * T; }
    w.events.push({ kind: 'parry', x: l.x, y: l.y, id: l.kind ?? 'lance' });
    w.floats.push({ x: l.x, y: l.y - 14, text: 'parried', t: 0, gold: true });
    token(w, 'parry');
  }
  for (const f of w.foes) {
    if (f.deadT > 0 || a.hit.includes(f.id) || !overlap(box, f)) continue;
    a.hit.push(f.id);
    const weight = WEIGHT[f.kind] ?? 0;
    // a blow from above (falling onto it, a plunge, or the mace's overhead sweep) gets past a shield
    const above = !!A.above || p.y + p.h < f.y + 10 || M.height > 60;
    const ok = strike(w, f, dmg, cx, A.knock[0] * (M.knock / 220), above, 0, { up: A.knock[1], lift: liftFor(A, weight, f.juggle ?? 0), stagger: A.stagger, id: A.id, weight });
    struck ||= ok;
  }
  for (const g of w.gates) {
    if (g.broken || a.hit.includes(-2) || !overlap(box, g)) continue;
    a.hit.push(-2);
    if (dmg >= g.need) {
      g.hp -= dmg;
      w.floats.push({ x: g.x + g.w / 2, y: g.y + 40, text: g.hp > 0 ? 'the bramble cracks' : 'the bramble breaks!', t: 0, gold: g.hp <= 0 });
      if (g.hp <= 0) { g.broken = true; w.events.push({ kind: 'gate', x: g.x, y: g.y, id: g.id }); }
      else w.events.push({ kind: 'hit', x: g.x + g.w / 2, y: g.y + 60, id: A.id, n: A.weight });
    } else {
      w.events.push({ kind: 'block', x: g.x, y: g.y + 60 });
      w.floats.push({ x: g.x + g.w / 2, y: g.y + 40, text: 'too tough: it needs a heavy blow (hold to draw a Piercing Vine)', t: 0 });
    }
  }
  for (const tw of w.turrets) {
    if (tw.broken || a.hit.includes(-100 - tw.id) || !overlap(box, tw)) continue;
    a.hit.push(-100 - tw.id); hitTurret(w, tw, dmg); struck = true;
  }
  const b = w.boss;
  const door = b ? gnarlDoor(b) : null;
  if (b && door && !a.hit.includes(-3) && overlap(box, door)) { a.hit.push(-3, -1); freeDoor(w, b); struck = true; }
  if (b && b.state !== 'asleep' && b.state !== 'fallen' && !a.hit.includes(-1) && overlap(box, b)) {
    a.hit.push(-1);
    const open = (b.phaseT ?? 0) <= 0;
    hitBoss(w, b, dmg);
    struck ||= open;
  }
  if (!struck) return;
  if (counter > 1) p.counter = 0;
  const first = !a.noted; a.noted = true;
  if (first && A.id !== 'plunge') token(w, A.id);
  // Thorn Bounce: a plunge that strikes something throws him up again, weaker each time in one jump
  if (A.id === 'plunge') {
    const v = bounceAt(p.bounces ?? 0);
    p.atk = null; p.lashT = 0;
    if (v > 0) {
      p.vy = -S.jumpV * v; p.bounces = (p.bounces ?? 0) + 1; p.launch = true; p.airDash = false; p.airAtk = 0;
      w.events.push({ kind: 'thornBounce', x: cx, y: p.y + p.h, n: p.bounces });
      token(w, 'bounce');
    } else if (first) token(w, 'plunge');
  }
  // Skyward Thorn: a hit lifts him a little (less each time in one jump)
  if (A.id === 'sky' && !a.lifted) {
    a.lifted = true;
    p.vy = Math.min(p.vy, -COMBAT.sky.lift * Math.pow(COMBAT.sky.fade, p.skyLift ?? 0));
    p.skyLift = (p.skyLift ?? 0) + 1;
  }
}

/** The plunge meets the ground: a shockwave out to either side, harder for a longer drop (capped). */
function plungeLand(w: World, p: Player) {
  const a = p.atk!, A = ATTACKS.plunge, S = w.stats, PL = COMBAT.plunge;
  const cx = p.x + p.w / 2, feet = p.y + p.h, drop = Math.max(0, p.y - a.y0);
  const dmg = S.main.damage * plungeBonus(drop);
  const near = (r: Rect) => Math.abs(r.x + r.w / 2 - cx) < PL.reach + r.w / 2 && Math.abs(r.y + r.h - feet) < PL.tall;
  for (const f of w.foes) {
    if (f.deadT > 0 || a.hit.includes(f.id) || !near(f)) continue;
    a.hit.push(f.id);
    const weight = WEIGHT[f.kind] ?? 0;
    strike(w, f, dmg, cx, 300, true, 0, { up: -320, stagger: 0.55, id: 'plunge', weight });
  }
  for (const tw of w.turrets) if (!tw.broken && !a.hit.includes(-100 - tw.id) && near(tw)) { a.hit.push(-100 - tw.id); hitTurret(w, tw, dmg); }
  const b = w.boss;
  if (b && b.state !== 'asleep' && b.state !== 'fallen' && !a.hit.includes(-1) && near(b)) { a.hit.push(-1); hitBoss(w, b, dmg); }
  w.events.push({ kind: 'plunge', x: cx, y: feet, n: Math.round(drop) });
  if (a.hit.length) token(w, 'plunge');
  // straight into the recovery
  a.t = (A.startup + A.active) * pace(S.main);
  p.vx = 0;
}

/** The dash: Shift sends Sprig in a burst along the ground (or once through the air before he lands), with a dodge
 *  inside it. It cuts short an attack's recovery once that may be; a press during a swing waits a moment. */
function dashStep(w: World, p: Player, want: number, pressed: boolean, dt: number) {
  const D = P.dash, S = w.stats;
  p.dashCd = Math.max(0, (p.dashCd ?? 0) - dt);
  p.dodge = Math.max(0, (p.dodge ?? 0) - dt);
  p.counter = Math.max(0, (p.counter ?? 0) - dt);
  // (a press while an attack holds him is kept until it lets go, as a jump is)
  const held = !!p.atk && !canCancel(ATTACKS[p.atk.id], p.atk.t, pace(S.main));
  p.dashBuf = pressed ? D.buffer : held ? (p.dashBuf ?? 0) : Math.max(0, (p.dashBuf ?? 0) - dt);
  if (p.dash) {
    p.dash.t += dt;
    p.vx = p.dash.dir * (p.dash.air ? D.airV : D.v);
    if (p.dash.t >= D.t) {
      // out of the dash at running pace, so his speed carries on
      p.vx = p.dash.dir * S.runMax; p.dash = null;
    }
    return;
  }
  if (!p.dashBuf || p.dashCd > 0 || p.climbing || p.swing || p.burrow || (p.bark ?? 0) > 0) return;
  const air = !p.onGround;
  if (air && p.airDash) return;
  if (p.atk && !canCancel(ATTACKS[p.atk.id], p.atk.t, pace(S.main))) return;
  if (p.atk) endAttack(p);
  p.draw = 0; p.dashBuf = 0;
  const dir: 1 | -1 = want ? (want > 0 ? 1 : -1) : p.face;
  p.face = dir;
  p.dash = { t: 0, dir, air }; p.dashCd = D.cd; p.dodge = D.dodge; p.perfectDone = false;
  token(w, 'dash');
  if (air) { p.airDash = true; p.vy = 0; }
  p.vx = dir * (air ? D.airV : D.v);
  w.events.push({ kind: 'dash', x: p.x + p.w / 2, y: p.y + p.h, n: dir, id: air ? 'air' : 'ground' });
}

/** Where a seed leaves the sling and how fast, for each way of throwing it (`off`: its place in a spread of several). */
export function slingShot(p: Player, S: Stats, how: 'ahead' | 'up' | 'down' | 'aimed', off = 0) {
  const RW = S.ranged, arc = RW.gravity > 0 && RW.lift > 60, cx = p.x + p.w / 2 + p.face * 10;
  if (how === 'up') return { x: cx, y: p.y + 4, vx: p.face * RW.speed * SLING.up.vx + off * 70, vy: -RW.speed * SLING.up.vy, g: RANGED_GRAVITY(RW.id) };
  if (how === 'down') return { x: cx, y: p.y + p.h * 0.7, vx: p.face * RW.speed * SLING.down.vx + off * 70, vy: RW.speed * SLING.down.vy, g: RANGED_GRAVITY(RW.id) };
  let vx = p.face * RW.speed * (arc ? 1 - Math.abs(off) * 0.12 : 1), vy = -RW.lift + (arc ? off * 110 : off * 40);
  const y = arc ? p.y + 8 : p.y + p.h * 0.55 + off * 10; // straight shots fly at waist height, so they meet dogs too
  if (how === 'aimed') {
    // turned by the aim (up is negative), and faster
    const a = (p.aim ?? 0) * SLING.aim.tilt * p.face, k = SLING.aim.speed;
    const c = Math.cos(a), sn = Math.sin(a);
    [vx, vy] = [(vx * c - vy * sn) * k, (vx * sn + vy * c) * k];
  } else { vx += p.vx * 0.3; vy += Math.min(0, p.vy) * 0.2; }
  return { x: cx, y, vx, vy, g: RANGED_GRAVITY(RW.id) };
}
function throwSeeds(w: World, how: 'ahead' | 'up' | 'down' | 'aimed') {
  const p = w.player, S = w.stats;
  // a lob over a creep standing close would sail over its head: thrown ahead at one that near, it flies flat, at its chest
  const cx = p.x + p.w / 2, close = how === 'ahead' && S.ranged.gravity > 0 && S.ranged.lift > 60 && w.foes.some((f) => f.deadT === 0
    && (f.x + f.w / 2 - cx) * p.face > 0 && Math.abs(f.x + f.w / 2 - cx) < SLING.close && f.y > p.y - 10 && f.y < p.y + p.h);
  for (let i = 0; i < S.shots; i++) {
    const off = i - (S.shots - 1) / 2, o = slingShot(p, S, how, off);
    if (close) { o.y = p.y + p.h * 0.5 + off * 8; o.vy = -40 + off * 30; }
    w.seeds.push({ kind: S.ranged.id, x: o.x, y: o.y, vx: o.vx, vy: o.vy, t: 0, spin: 0, hit: [], back: false, mul: how === 'aimed' ? SLING.aim.dmg : undefined });
  }
}

/** The reach of the close weapon in front of Sprig (the mace's sweep also reaches over his head). */
export function lashBox(p: Player, S: Stats): Rect {
  const cx = p.x + p.w / 2, M = S.main;
  const top = M.height > 60 ? p.y - M.height + p.h * 0.6 : p.y - 6 + (M.height < 30 ? 14 : 0);
  return { x: p.face > 0 ? cx - (M.height > 60 ? 20 : 0) : cx - M.reach + (M.height > 60 ? 20 : 0), y: top, w: M.reach, h: M.height };
}
const RANGED_GRAVITY = (k: RangedId) => ({ sling: 1250, slingshot: 700, blowpipe: 0, boomerang: 0, bow: 500 })[k];

/** What brought Sprig down, for the defeat vignettes: a fall, thorns, a shockwave, a root spike or what was thrown, or the boss whose fight it was. */
function die(w: World, cause = 'thorn') {
  w.deaths++;
  const b0 = w.boss, fight = b0 && b0.closed && b0.state !== 'fallen' && b0.state !== 'asleep';
  w.events.push({ kind: 'die', x: w.player.x, y: w.player.y, id: fight && cause !== 'pit' ? `boss:${b0.kind}` : cause });
  w.spikes = [];
  const face = w.player.face;
  // a lost fight starts over: the walls open, the boss is whole again, what it called up and threw is gone
  if (w.boss && w.boss.state !== 'asleep' && w.boss.state !== 'fallen') {
    const b = w.boss, a = b.arena, K = BOSSES[b.kind];
    w.foes = w.foes.filter((f) => !(f.kind === K.summon && !f.native && f.x > a.x0 - 40 && f.x < a.x1 + 40));
    // whole again at this level's strength, not the first level's
    w.boss = newBoss(b.kind, a, b.homeX); w.boss.hp = w.boss.maxHp = b.maxHp; w.foeShots = []; w.waves = [];
    // Old Gnarl's freed doors go back on his back
    w.solids = w.solids.filter((q) => !q.door);
  }
  w.player = newPlayer(w.spawn, w.stats);
  w.player.face = face;
  w.player.invuln = 1;
}

/** The Bulb Mother drops a bud beside her every so often while Sprig is near, keeping only a few alive. */
function bulbBuds(w: World, f: Foe, dt: number) {
  const B = P.bulb, p = w.player;
  void dt;
  if (Math.abs(p.x - f.x) > B.near || f.actT < B.every || (f.spawned ?? 0) >= B.total) return;
  if (w.foes.filter((b) => b.mother === f.id && b.deadT === 0).length >= B.keep) return;
  f.actT = 0; f.spawned = (f.spawned ?? 0) + 1;
  const bud = makeFoe(Math.max(0, ...w.foes.map((x) => x.id)) + 1, 'bud', f.x + (p.x < f.x ? -14 : f.w), f.y + f.h, f.minX - 260, f.maxX);
  bud.mother = f.id; bud.dir = p.x < f.x ? -1 : 1; bud.vy = -300; bud.onGround = false;
  w.foes.push(bud);
  w.events.push({ kind: 'bud', x: bud.x, y: bud.y });
}

function stepFoe(w: World, f: Foe, dt: number) {
  f.bob += dt * (f.kind === 'hound' ? 9 : 5);
  if (f.deadT > 0) { f.deadT += dt; f.vy = Math.min(P.fallMax, f.vy + P.gravity * dt); f.y += f.vy * dt; return; }
  f.hurtT = Math.max(0, f.hurtT - dt);
  if (f.hurtT === 0) f.asleep = false;
  if (f.asleep) { f.vx = 0; f.bob -= dt * 5; }
  f.leapCd = Math.max(0, f.leapCd - dt);
  const p = w.player;
  f.actT += dt;
  if (f.dummy) {
    // a dummy: stands where it was set (the armoured one turns its shield to Sprig), or paces its stretch
    if (f.onGround && f.hurtT === 0) {
      if (f.dummy === 'mover') { if (f.x <= f.minX) f.dir = 1; else if (f.x + f.w >= f.maxX) f.dir = -1; f.vx = f.dir * 90; }
      else { f.vx = 0; if (f.dummy === 'armour') f.dir = p.x + p.w / 2 > f.x + f.w / 2 ? 1 : -1; }
    }
    f.vy = Math.min(P.fallMax, f.vy + P.gravity * dt);
    moveBody(w, f, dt, false);
    if (f.x < f.minX - 30) { f.x = f.minX - 30; f.vx = 0; }
    if (f.x + f.w > f.maxX + 30) { f.x = f.maxX + 30 - f.w; f.vx = 0; }
    return;
  }
  if (f.kind === 'bulb' && !f.asleep) bulbBuds(w, f, dt);
  if (f.hurtT === 0 && f.onGround) {
    let speed = P[f.kind].speed;
    const dx = p.x + p.w / 2 - (f.x + f.w / 2);
    if (f.kind === 'runner' && Math.abs(dx) < P.runner.sees && Math.abs(p.y - f.y) < 120) {
      // dashes at Sprig, and hops
      f.dir = dx > 0 ? 1 : -1;
      if (f.leapCd === 0) { f.vy = -P.runner.hopV; f.onGround = false; f.leapCd = P.runner.hopCd; }
    }
    if (f.kind === 'lancer') {
      const ahead = Math.sign(dx) === f.dir || Math.abs(dx) < 20;
      if (Math.abs(dx) < P.lancer.reach && Math.abs(p.y + p.h - (f.y + f.h)) < 90) {
        f.dir = dx > 0 ? 1 : -1;
        if (ahead && f.leapCd === 0) {
          // a throw: the lance arcs a little toward where Sprig is
          w.foeShots.push({ x: f.x + f.w / 2 + f.dir * 12, y: f.y + 12, vx: f.dir * P.lancer.lanceV, vy: -P.lancer.lanceLift + (p.y - f.y) * 0.6, t: 0 });
          f.leapCd = P.lancer.cd; f.actT = 0; f.vx = 0;
          w.events.push({ kind: 'throw', x: f.x, y: f.y });
        }
      }
      if (f.actT < 0.5) speed = 0; // stands a moment after throwing
    }
    if (f.kind === 'hound') {
      const dx = p.x - f.x, near = Math.abs(dx) < P.hound.sees && Math.abs(p.y - f.y) < 140 && p.x > f.minX - 40 && p.x < f.maxX + 40;
      if (near) {
        f.dir = dx > 0 ? 1 : -1; speed = P.hound.chase;
        // a leap when close, or when Sprig is above
        if (f.leapCd === 0 && (Math.abs(dx) < 150 || p.y + p.h < f.y - 20)) { f.vy = -P.hound.leapV; f.onGround = false; f.leapCd = P.hound.leapCd; }
      }
    }
    if (f.x <= f.minX) f.dir = 1; else if (f.x + f.w >= f.maxX) f.dir = -1;
    if (f.kind === 'pincushion') {
      // turns its shield to face Sprig, but slowly: jump over it and there is a moment to strike its back
      const want = dx > 0 ? 1 : -1;
      if (want === f.dir) f.actT = 0; else if (f.actT > P.pincushion.turn) { f.dir = want; f.actT = 0; }
    }
    if (f.kind === 'pincushion' && ((f.dir < 0 && f.x <= f.minX) || (f.dir > 0 && f.x + f.w >= f.maxX))) speed = 0;
    f.vx = f.dir * speed;
  }
  f.vy = Math.min(P.fallMax, f.vy + P.gravity * dt);
  moveBody(w, f, dt, false);
  // stay on their own stretch even when knocked
  if (f.x < f.minX - 30) { f.x = f.minX - 30; f.vx = 0; }
  if (f.x + f.w > f.maxX + 30) { f.x = f.maxX + 30 - f.w; f.vx = 0; }
  if (f.y > w.height + 60) f.deadT = 1;
}

/** The bramble walls of the arena, while the fight is on. */
export function arenaWalls(b: Boss): Rect[] {
  if (!b.closed || b.state === 'fallen') return [];
  const h = b.arena.wallH ?? 260;
  return [{ x: b.arena.x0 - 24, y: b.arena.floor - h, w: 24, h }, { x: b.arena.x1, y: b.arena.floor - h, w: 24, h }];
}

function hitBoss(w: World, b: Boss, dmg: number) {
  const H = P.hunt;
  if ((b.phaseT ?? 0) > 0 || b.state === 'rise') { w.events.push({ kind: 'block', x: b.x + b.w / 2, y: b.y + 20 }); return; }
  const weak = b.state === 'horn' || b.state === 'winded' || b.state === 'stuck';
  b.hp -= dmg * (weak ? H.weakMul : 1); b.hurtT = H.hurtT;
  // Old Gnarl: blows wear him down only as far as the next door; the doors themselves must be freed
  if (b.kind === 'gnarl') b.hp = Math.max(b.hp, b.maxHp * (1 - ((b.doors ?? 0) + 1) / GNARL.doors) + 0.5);
  w.events.push({ kind: 'bossHit', x: b.x + b.w / 2, y: b.y, v: dmg * (weak ? H.weakMul : 1) });
  bossDown(w, b);
}
/** Free the door hanging loose on Old Gnarl's stuck arm: a third of him, a ledge where it falls, and the fight moves on. */
function freeDoor(w: World, b: Boss) {
  const r = gnarlDoor(b);
  if (!r) return;
  const n = (b.doors ?? 0) + 1;
  b.doors = n; b.hp = Math.max(0, b.maxHp * (1 - n / GNARL.doors) - 1e-6); // (just under: the phase turns on it) b.hurtT = P.hunt.hurtT;
  w.events.push({ kind: 'door', x: r.x + r.w / 2, y: r.y, n, id: String(GNARL.numbers[n - 1]) });
  w.floats.push({ x: r.x + r.w / 2, y: r.y - 10, text: `Door No. ${GNARL.numbers[n - 1]} is free!`, t: 0, gold: true });
  // it lies where it lands: at one end of the arena, then the other, as a ledge to keep above his shockwaves
  if (n < GNARL.doors) {
    const a = b.arena, x = n === 1 ? a.x0 + 50 : a.x1 - 50 - 92;
    w.solids.push({ kind: 'ledge', x, y: a.floor - 104, w: 92, h: 14, door: GNARL.numbers[n - 1] });
  }
  setBoss(b, 'winded'); b.t = P.hunt.winded * 0.4;
  bossDown(w, b);
}
/** The boss is down when its hearts are gone: everything that follows. */
function bossDown(w: World, b: Boss) {
  const H = P.hunt, K = BOSSES[b.kind];
  if (b.hp <= 0 && b.state !== 'fallen') {
    b.hp = 0; b.state = 'fallen'; b.t = 0; b.vx = 0; w.spikes = [];
    // what it called up runs off, and the Gilded Leaves it hoarded spill out
    for (const f of w.foes) if (f.deadT === 0 && !f.native && f.x > b.arena.x0 - 40 && f.x < b.arena.x1 + 40 && f.kind === K.summon) f.deadT = 0.0001;
    w.foeShots = w.foeShots.filter((l) => !l.kind || l.kind === 'lance'); w.waves = [];
    const n = b.kind === 'huntmaster' ? H.leaves : bossLeaves(b.kind, w.tier);
    for (let i = 0; i < n; i++) w.leaves.push({ x: Math.max(b.arena.x0 + 20, Math.min(b.arena.x1 - 20, b.x + b.w / 2 + (i - (n - 1) / 2) * 26)), y: b.arena.floor - 60 - (i % 3) * 30, got: false, t: i });
    const sap = Math.round(K.sap * w.stats.sapMul * tierScale(w.tier).pay);
    if (b.kind !== 'huntmaster') openRoadHome(w, b.arena);
    w.events.push({ kind: 'bossFell', x: b.x + b.w / 2, y: b.y, sap, id: b.kind });
    w.floats.push({ x: b.x + b.w / 2, y: b.y - 10, text: `+${sap} sap`, t: 0, gold: true });
  }
}

/** The set-piece phases: the roar between them (true while it holds the boss still), then spikes and rain. */
function phaseStep(w: World, b: Boss, dt: number): boolean {
  const PH = BOSS_PHASES[b.kind];
  if (!PH) return false;
  const phase = b.phase ?? 1, p = w.player;
  if (phase - 1 < PH.at.length && b.hp <= b.maxHp * PH.at[phase - 1]) {
    // a big blow can carry it past more than one threshold: it goes straight to the deepest
    let next = phase + 1;
    while (next - 1 < PH.at.length && b.hp <= b.maxHp * PH.at[next - 1]) next++;
    b.phase = next; b.phaseT = SPIKE.roar; b.spikeT = 1.2; b.rainT = 1.5; b.vx = 0;
    w.foeShots = w.foeShots.filter((l) => !l.kind || l.kind === 'lance');
    w.events.push({ kind: 'phase', x: b.x + b.w / 2, y: b.y, n: next, id: PH.roar[next - 2] });
  }
  if ((b.phaseT ?? 0) > 0) {
    b.phaseT = Math.max(0, b.phaseT! - dt); b.vx = 0;
    b.vy = Math.min(P.fallMax, b.vy + P.gravity * dt); moveBody(w, b, dt, false);
    return true;
  }
  const i = (b.phase ?? 1) - 2;
  if (i < 0) return false;
  const a = b.arena;
  if (PH.spike[i]) {
    b.spikeT = (b.spikeT ?? 0) - dt;
    if (b.spikeT <= 0) { b.spikeT = PH.spike[i]; w.spikes.push({ x: Math.max(a.x0 + 20, Math.min(a.x1 - 20, p.x + p.w / 2)), floor: a.floor, t: 0 }); w.events.push({ kind: 'spike', x: p.x, y: a.floor }); }
  }
  if (PH.rain[i]) {
    b.rainT = (b.rainT ?? 0) - dt;
    if (b.rainT <= 0) {
      b.rainT = PH.rain[i];
      // falls straight down from the canopy, a little off where Sprig is (never right on him: he gets to see it come)
      const off = (Math.sin(w.time * 7.3) > 0 ? 1 : -1) * (60 + Math.abs(Math.sin(w.time * 3.1)) * 160);
      w.foeShots.push({ kind: PH.rainShot, x: Math.max(a.x0 + 20, Math.min(a.x1 - 20, p.x + p.w / 2 + off)), y: a.floor - 520, vx: 0, vy: 0, t: 0 });
    }
  }
  return false;
}

function setBoss(b: Boss, s: BossState) { b.state = s; b.t = 0; b.thrown = 0; }

function stepBoss(w: World, b: Boss, dt: number) {
  const H = P.hunt, K = BOSSES[b.kind], p = w.player, ROUND = K.round;
  b.t += dt; b.hurtT = Math.max(0, b.hurtT - dt);
  if (b.state === 'fallen') { b.vx = 0; b.vy = Math.min(P.fallMax, b.vy + P.gravity * dt); moveBody(w, b, dt, false); return; }
  // waits until Sprig steps into the arena; then the walls close behind him
  if (b.state === 'asleep') {
    const inside = p.x > b.arena.x0 + 20 && p.x + p.w < b.arena.x1 - 20;
    // the chapter's work comes first: the boss will not face Sprig until it is done
    const o = w.objective;
    if (inside && o && o.got < o.need) {
      if (w.lockT === 0) { w.floats.push({ x: p.x + p.w / 2, y: p.y - 16, text: `First: ${o.what.toLowerCase()} ${o.got} of ${o.need}`, t: 0 }); w.lockT = 2.5; }
      return;
    }
    if (inside) { b.closed = true; setBoss(b, b.kind === 'gnarl' ? 'rise' : 'stalk'); b.step = 0; w.events.push({ kind: 'arena', x: b.x, y: b.y, id: b.kind }); }
    return;
  }
  if (phaseStep(w, b, dt)) return;
  const angry = b.hp <= b.maxHp / 2;
  const speed = K.speed * (angry ? H.angry.speed : 1);
  const dx = p.x + p.w / 2 - (b.x + b.w / 2);
  const next = () => {
    if (b.state === 'horn') { setBoss(b, 'winded'); return; }
    if (b.state === 'winded') { b.step = 0; setBoss(b, ROUND[0]); return; }
    b.step = (b.step + 1) % ROUND.length; setBoss(b, ROUND[b.step]);
  };
  if (b.onGround && b.state !== 'leap' && b.state !== 'slam' && b.state !== 'stuck') b.dir = dx > 0 ? 1 : -1;
  switch (b.state) {
    case 'rise':
      // up out of the channel: nothing can touch him yet
      b.vx = 0;
      if (b.t > GNARL.rise) { setBoss(b, 'stalk'); b.step = 0; }
      break;
    case 'slam': {
      // the arm goes up and shakes (where it will land is marked on the ground), then comes down: waves both ways
      b.vx = 0;
      if (b.thrown === 0) {
        const front = b.dir > 0 ? b.x + b.w : b.x, want = p.x + p.w / 2;
        b.strikeX = Math.max(b.arena.x0 + 20, Math.min(b.arena.x1 - 20, b.dir > 0 ? Math.min(front + GNARL.reach, Math.max(front + 40, want)) : Math.max(front - GNARL.reach, Math.min(front - 40, want))));
        b.thrown = 1;
      }
      if (b.t > GNARL.tele / (angry ? 1.15 : 1)) {
        for (const d of [-1, 1] as const) w.waves.push({ x: b.strikeX! + d * 20, dir: d, t: 0, floor: b.arena.floor });
        w.events.push({ kind: 'stomp', x: b.strikeX!, y: b.arena.floor });
        const sx = b.strikeX; setBoss(b, 'stuck'); b.strikeX = sx;
        w.events.push({ kind: 'stuck', x: sx!, y: b.arena.floor, n: (b.doors ?? 0) + 1 });
      }
      break;
    }
    case 'stuck':
      // the arm is fast in the bank: he heaves at it, open to blows, and the door on his back hangs loose by it
      b.vx = 0;
      if (b.t > (angry ? GNARL.stuckAngry : GNARL.stuck)) next();
      break;
    case 'stalk':
      b.vx = Math.abs(dx) > 110 ? b.dir * speed : 0;
      if (b.t > H.stalk / (angry ? H.angry.speed : 1)) next();
      break;
    case 'spear': {
      b.vx = 0;
      const n = b.kind === 'huntmaster' ? (angry ? H.angry.spears : H.spears) : K.shots + (angry ? 1 : 0);
      const wind = STRAIGHT.has(K.shot) ? 0.5 : 0.35;
      if (b.thrown < n && b.t > wind + b.thrown * H.spearGap) {
        // thrown in a high arc to land where Sprig is (a boar-spear, an acorn, a seed, a wisp, a quill)
        const fly = Math.max(0.55, Math.min(1.1, Math.abs(dx) / H.spearV));
        const from = Math.min(16, b.h * 0.3), spread = b.kind === 'huntmaster' ? 0 : (b.thrown - (n - 1) / 2) * 40;
        const x0 = b.x + b.w / 2 + b.dir * 20, y0 = b.y + from;
        if (STRAIGHT.has(K.shot)) {
          // a flat shot (a scale, a dart, a drip of wax) skims along at knee height from its front edge: a timed jump clears it, even up close
          w.foeShots.push({ kind: K.shot, x: b.dir > 0 ? b.x + b.w : b.x, y: b.arena.floor - 26, vx: b.dir * H.flatV, vy: 0, t: 0 });
        } else w.foeShots.push({ kind: K.shot, x: x0, y: y0, vx: (dx + spread) / fly, vy: (p.y + p.h / 2 - y0) / fly - 0.5 * shotGravity(K.shot) * fly, t: 0 });
        b.thrown++;
        w.events.push({ kind: 'throw', x: b.x, y: b.y });
      }
      if (b.t > wind + n * H.spearGap + 0.3) next();
      break;
    }
    case 'leap':
      if (b.thrown === 0) {
        // crouch first (still on the ground), then spring at where Sprig is
        b.vx = 0;
        if (b.t > H.crouch) {
          b.fromX = b.x; b.toX = Math.max(b.arena.x0 + 10, Math.min(b.arena.x1 - b.w - 10, p.x + p.w / 2 - b.w / 2));
          b.vx = (b.toX - b.fromX) / H.leapT; b.vy = -Math.sqrt(2 * P.gravity * H.leapH); b.onGround = false; b.thrown = 1;
        }
      } else if (b.onGround) {
        // landed: shockwaves run out both ways along the ground
        for (const d of [-1, 1] as const) w.waves.push({ x: b.x + b.w / 2 + d * 30, dir: d, t: 0, floor: b.arena.floor });
        w.events.push({ kind: 'stomp', x: b.x + b.w / 2, y: b.y + b.h });
        b.vx = 0; next();
      }
      break;
    case 'horn':
      b.vx = 0;
      if (b.thrown === 0 && b.t > H.horn * 0.6) {
        // the call: creeps leap in from the arena's ends (war dogs to the horn, runners to the oak, buds, the barrow dead)
        const n = b.kind === 'huntmaster' ? (angry ? H.angry.dogs : H.dogs) : K.summons + (angry ? 1 : 0);
        for (let i = 0; K.summon && i < n; i++) {
          const side = i % 2 === 0 ? (dx > 0 ? 1 : -1) : (dx > 0 ? -1 : 1);
          const x = side > 0 ? b.arena.x1 - 60 - i * 20 : b.arena.x0 + 20 + i * 20;
          const dog = makeFoe(Math.max(0, ...w.foes.map((f) => f.id)) + 1, K.summon, x, b.arena.floor, b.arena.x0 + 10, b.arena.x1 - 10);
          dog.dir = side > 0 ? -1 : 1; dog.vy = -380; dog.onGround = false;
          w.foes.push(dog);
        }
        // the Old Pincushion calls nothing up: it bristles, and a ring of quills flies out both ways
        if (!K.summon) for (let i = 0, ring = 5 + (angry ? 2 : 0); i < ring; i++) {
          const a = -Math.PI / 2 + ((i + 0.5) / ring - 0.5) * 2.6;
          w.foeShots.push({ kind: K.shot, x: b.x + b.w / 2, y: b.y + 10, vx: Math.cos(a) * 420, vy: Math.sin(a) * 520, t: 0 });
        }
        b.thrown = 1;
        w.events.push({ kind: 'horn', x: b.x, y: b.y });
      }
      if (b.t > H.horn) next();
      break;
    case 'winded':
      b.vx = 0;
      if (b.t > H.winded) next();
      break;
    default: break;
  }
  b.vy = Math.min(P.fallMax, b.vy + P.gravity * dt);
  moveBody(w, b, dt, false);
  b.x = Math.max(b.arena.x0, Math.min(b.arena.x1 - b.w, b.x));
}

/** The wild towers: each fires on Sprig while he is in its reach, until he breaks it. */
function stepTurrets(w: World, dt: number) {
  const p = w.player, rate = tierScale(w.tier).rate;
  for (const tw of w.turrets) {
    if (tw.broken) { tw.broken += dt; continue; }
    tw.hurtT = Math.max(0, tw.hurtT - dt);
    tw.cd -= dt;
    const T = TURRETS[tw.kind], cx = tw.x + tw.w / 2, top = tw.y + 22;
    const px = p.x + p.w / 2, py = p.y + p.h / 2, dx = px - cx, dy = py - top;
    if (tw.cd > 0 || Math.abs(dx) > T.reach || Math.abs(dy) > 320) continue;
    tw.cd = T.cd * rate;
    if (T.shot === 'toll') {
      // the bell tolls: a ring of sound runs out along the ground both ways (jump it)
      for (const d of [-1, 1] as const) w.waves.push({ x: cx + d * 30, dir: d, t: 0, floor: tw.y + tw.h, free: true });
      w.events.push({ kind: 'stomp', x: cx, y: tw.y + tw.h });
    } else if (STRAIGHT.has(T.shot)) {
      const d = Math.hypot(dx, dy) || 1;
      w.foeShots.push({ kind: T.shot, x: cx + Math.sign(dx) * 14, y: top, vx: (dx / d) * T.speed, vy: (dy / d) * T.speed, t: 0 });
    } else {
      // lobbed in a high arc to land where Sprig stands
      const fly = Math.max(0.6, Math.min(1.2, Math.abs(dx) / 480));
      w.foeShots.push({ kind: T.shot, x: cx, y: top - 8, vx: dx / fly, vy: (py - (top - 8)) / fly - 0.5 * 900 * fly, t: 0 });
    }
    w.events.push({ kind: 'throw', x: cx, y: top });
  }
}
function hitTurret(w: World, tw: Turret, dmg: number) {
  tw.hp -= dmg; tw.hurtT = 0.2;
  const cx = tw.x + tw.w / 2;
  w.events.push({ kind: 'hit', x: cx, y: tw.y + 30 });
  if (tw.hp > 0) return;
  tw.hp = 0; tw.broken = 0.0001;
  const sap = Math.round(6 * w.stats.sapMul * tierScale(w.tier).pay);
  const n = 1 + Math.ceil(w.tier / 2);
  for (let i = 0; i < n; i++) w.leaves.push({ x: cx + (i - (n - 1) / 2) * 24, y: tw.y + tw.h - 50 - (i % 2) * 24, got: false, t: i });
  w.events.push({ kind: 'tower', x: cx, y: tw.y, sap, id: tw.kind });
  w.floats.push({ x: cx, y: tw.y - 10, text: `${TURRETS[tw.kind].name} falls · +${sap} sap`, t: 0, gold: true });
}
/** Once a level's boss is down, the road home to Hollow Green opens in the middle of its arena. */
export function openRoadHome(w: World, a: Arena) {
  if (w.exits.some((e) => e.home)) return;
  const x = (a.x0 + a.x1) / 2;
  w.exits.push({ x: x - 34, y: a.floor - 130, w: 68, h: 130, to: 'green', entry: 'start', label: 'take the road home to Hollow Green', door: true, home: true });
}

/** Move a body by its velocity, x then y, against ground (all sides), ledges and movers (from above only). */
function moveBody(w: World, b: Rect & { vx: number; vy: number; onGround: boolean; riding?: Mover | null }, dt: number, isPlayer: boolean) {
  b.x += b.vx * dt;
  const walls: Solid[] = [...(w.boss ? arenaWalls(w.boss) : []), ...w.gates.filter((g) => !g.broken)].map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, kind: 'ground' as const }));
  for (const s of walls.length ? [...w.solids, ...walls] : w.solids) {
    if (s.kind !== 'ground' || !overlap(b, s)) continue;
    if (b.vx > 0) b.x = s.x - b.w; else if (b.vx < 0) b.x = s.x + s.w;
    else b.x = b.x + b.w / 2 < s.x + s.w / 2 ? s.x - b.w : s.x + s.w;
    b.vx = 0;
  }
  const prevBottom = b.y + b.h;
  b.y += b.vy * dt;
  b.onGround = false;
  if (isPlayer) (b as Player).riding = null;
  for (const s of w.solids) {
    if (!overlap(b, s)) continue;
    if (s.kind === 'ledge') {
      if (b.vy >= 0 && prevBottom <= s.y + 1) { b.y = s.y - b.h; b.vy = 0; b.onGround = true; }
      continue;
    }
    if (b.vy > 0) { b.y = s.y - b.h; b.vy = 0; b.onGround = true; }
    else if (b.vy < 0) {
      // Sprig's head clipping a ceiling's corner slides him past it rather than stopping the jump
      if (isPlayer) {
        const l = b.x + b.w - s.x, r = s.x + s.w - b.x, nudge = l <= P.corner ? -l : r <= P.corner ? r : 0;
        if (nudge && !w.solids.some((q) => q !== s && q.kind === 'ground' && overlap({ x: b.x + nudge, y: b.y, w: b.w, h: b.h }, q))) { b.x += nudge; continue; }
      }
      b.y = s.y + s.h; b.vy = 0;
    }
  }
  for (const s of rootLedges(w)) {
    if (overlap(b, s) && b.vy >= 0 && prevBottom <= s.y + 1) { b.y = s.y - b.h; b.vy = 0; b.onGround = true; }
  }
  for (const m of w.movers) {
    if (!overlap(b, m)) continue;
    if (b.vy >= 0 && prevBottom <= m.y + 2 + Math.abs(m.dx) + Math.abs(m.lift?.dy ?? 0) + 4) { b.y = m.y - b.h; b.vy = 0; b.onGround = true; if (isPlayer) (b as Player).riding = m; }
  }
}

/** A protea pad fires when Sprig comes down onto its crown from above. */
function bloomBounce(w: World, p: Player, prevFeet: number, held: boolean) {
  const feet = p.y + p.h;
  for (const b of w.blooms) {
    if (prevFeet > b.y + 2 || feet < b.y || p.x + p.w < b.x || p.x > b.x + b.w) continue;
    if (!p.onGround && p.vy <= 0) continue;
    p.y = b.y - p.h; p.vy = -w.stats.jumpV * (held ? P.bounce.held : P.bounce.v); p.onGround = false; p.riding = null; p.coyote = 0;
    p.airJumps = w.stats.doubleJump ? 1 : 0; b.t = 0; p.launch = true; p.airDash = false;
    w.events.push({ kind: 'bounce', x: b.x + b.w / 2, y: b.y });
    return;
  }
}

/** Planks: once trodden on, each holds a moment, then falls away. */
function crumbleStep(w: World, p: Player, dt: number) {
  if (!w.crumbles.length) return;
  const C = P.crumble, feet = p.y + p.h;
  for (const c of w.crumbles) {
    if (c.t < 0) {
      if (p.onGround && Math.abs(feet - c.y) < 2 && p.x + p.w > c.x && p.x < c.x + c.w) { c.t = 0; w.events.push({ kind: 'crumble', x: c.x + c.w / 2, y: c.y }); }
      continue;
    }
    c.t += dt;
    if (c.t > C.hold) { c.vy += C.g * dt; c.dy += c.vy * dt; }
  }
  w.crumbles = w.crumbles.filter((c) => c.dy < 900);
}

/** The hunter behind: always close, faster the further ahead he gets; it catches him only if he dawdles. */
function chaseStep(w: World, p: Player, dt: number) {
  const c = w.chase, H = P.chase;
  if (!c || !c.on || c.gone) return;
  if (c.leapT > 0) {
    // the leap at a gap it cannot cross: out over it, jaws snapping at the top, and down just short of the far side
    const before = c.leapT;
    c.leapT += dt;
    const k = Math.min(1, c.leapT / H.leap), x0 = c.leapX ?? c.x, x1 = c.fall ?? x0 + 200;
    c.x = x0 + (x1 - x0) * Math.sin(k * Math.PI / 2);
    if (before < H.leap * 0.6 && c.leapT >= H.leap * 0.6) w.events.push({ kind: 'snap', x: c.x + 40, y: p.y + p.h / 2 });
    if (c.leapT > H.leap + 0.5) { c.gone = true; w.events.push({ kind: 'lost', x: c.x, y: 620 }); }
    return;
  }
  const gap = p.x - c.x;
  c.speed = (c.base ?? H.base) + Math.min(H.boost, Math.max(0, (gap - H.lead) * H.pull));
  c.x += c.speed * dt;
  if (c.edge !== undefined && c.x >= c.edge) {
    // it will not run off its edge; once he is safely across, it throws itself after him and falls short
    c.x = c.edge;
    if (p.x < c.edge + 60 || !p.onGround) { if (gap < H.bite && !p.burrow) caught(w, p, c); return; }
    c.leapT = 0.0001; c.leapX = c.x;
    w.events.push({ kind: 'leap', x: c.x, y: p.y + p.h / 2 });
    return;
  }
  if (gap < H.bite && !p.burrow) caught(w, p, c);
}
/** Caught: shaken loose back at the last firm ground, the hunter thrown back a way. */
function caught(w: World, p: Player, c: Chase) {
  c.caught++;
  if (p.safe) { p.x = p.safe.x; p.y = p.safe.y; }
  p.vx = 0; p.vy = 0; p.onGround = false; p.invuln = Math.max(p.invuln, 0.8);
  c.x = p.x - P.chase.reset;
  w.events.push({ kind: 'caught', x: p.x, y: p.y });
}

/** Seed platforms, the standing parts of living bridges and planks that have not yet fallen, as ledges. */
export function rootLedges(w: World): Rect[] {
  if (!w.sprouts.length && !w.bridges.length && !w.crumbles.length) return [];
  const out: Rect[] = w.sprouts.map((s) => ({ x: s.x, y: s.y, w: s.w, h: 10 }));
  for (const c of w.crumbles) if (c.t <= P.crumble.hold) out.push({ x: c.x, y: c.y, w: c.w, h: 12 });
  for (const b of w.bridges) { const [x0, x1] = bridgeSpan(b); if (x1 > x0) out.push({ x: x0, y: b.y, w: x1 - x0, h: 10 }); }
  return out;
}
/** Where a bridge stands now: grown out from its socket, crumbling back from the root end once it wilts. */
export function bridgeSpan(b: Bridge): [number, number] {
  const grown = Math.min(b.len, b.t * P.bridge.grow), gone = Math.min(grown, b.gone);
  return b.dir > 0 ? [b.x + gone, b.x + grown] : [b.x - grown, b.x - gone];
}

function ageRoots(w: World, dt: number) {
  const p = w.player, B = P.bridge;
  p.seedCd = Math.max(0, (p.seedCd ?? 0) - dt);
  // standing on real ground gives back the mid-air seed (standing on a seed does not, or he could climb a stair of them)
  if (p.onGround && !w.sprouts.some((s) => Math.abs(p.y + p.h - s.y) < 2 && p.x + p.w > s.x && p.x < s.x + s.w)) p.airSeed = false;
  for (const s of w.sprouts) s.t += dt;
  w.sprouts = w.sprouts.filter((s) => s.t < P.seed.life);
  for (const b of w.bridges) {
    b.t += dt;
    if (b.t > b.len / B.grow + B.hold) b.gone += B.crumble * dt;
    if (b.gone >= b.len) w.sockets[b.socket].cd = 1;
  }
  w.bridges = w.bridges.filter((b) => b.gone < b.len);
  for (const k of w.sockets) if (k.cd > 0 && k.cd < 99) k.cd = Math.max(0, k.cd - dt);
}

/** The root key: at a socket, grow a bridge across the gap; otherwise plant a seed (under his feet in the air, ahead and up on the ground). */
function plantRoot(w: World, p: Player) {
  const S = w.stats, cx = p.x + p.w / 2, feet = p.y + p.h;
  if (S.bridge && p.onGround) {
    for (let i = 0; i < w.sockets.length; i++) {
      const k = w.sockets[i];
      if (k.cd > 0 || Math.abs(k.x - cx) > P.bridge.near || Math.abs(k.y - feet) > 4) continue;
      w.bridges.push({ x: k.x, y: k.y, dir: k.dir, len: k.len, t: 0, gone: 0, socket: i }); k.cd = 999;
      w.events.push({ kind: 'bridge', x: k.x, y: k.y });
      return;
    }
  }
  if (!S.seeds || (p.seedCd ?? 0) > 0) return;
  const G = P.seed;
  if (!p.onGround) {
    if (p.airSeed || p.climbing) return;
    p.airSeed = true;
    w.sprouts.push({ x: cx - G.w / 2, y: feet + 2, w: G.w, t: 0 });
  } else w.sprouts.push({ x: cx + p.face * G.ahead - G.w / 2, y: feet - G.up, w: G.w, t: 0 });
  if (w.sprouts.length > G.keep) w.sprouts.shift();
  p.seedCd = G.cd;
  const sp = w.sprouts[w.sprouts.length - 1];
  w.events.push({ kind: 'sprout', x: sp.x + sp.w / 2, y: sp.y });
}

/** The soil patch under his feet, if any. */
export function onSoil(w: World, p: Player): number {
  const cx = p.x + p.w / 2, feet = p.y + p.h;
  return w.soils.findIndex((s) => cx >= s.x0 + 4 && cx <= s.x1 - 4 && Math.abs(feet - s.y) < 3);
}
function startBurrow(w: World, p: Player) {
  p.burrow = { soil: onSoil(w, p) }; p.vx = 0; p.bark = 0; p.barkHold = 0; p.lashT = 0; p.atk = null; p.draw = 0;
  w.events.push({ kind: 'burrow', x: p.x + p.w / 2, y: p.y + p.h });
}
/** Through the soil: left and right within the patch, and up out of it with a jump (unless something stands overhead). */
function burrowStep(w: World, p: Player, want: number, jumpPressed: boolean, dt: number): boolean {
  const so = w.soils[p.burrow!.soil];
  if (want) p.face = want > 0 ? 1 : -1;
  p.vx = want * P.burrow.speed;
  p.x = clamp(p.x + p.vx * dt, so.x0, so.x1 - p.w); p.y = so.y - p.h; p.vy = 0; p.onGround = true; p.riding = null;
  p.stride += Math.abs(p.vx) * dt * 0.06;
  if (jumpPressed) {
    const blocked = w.solids.some((s) => s.kind === 'ground' && s.y < so.y - 2 && overlap(p, s)) || w.gates.some((g) => !g.broken && overlap(p, g))
      || (w.boss ? arenaWalls(w.boss).some((r) => overlap(p, r)) : false);
    if (!blocked) {
      p.burrow = null; p.vy = -P.burrow.pop; p.onGround = false; p.launch = true;
      w.events.push({ kind: 'unburrow', x: p.x + p.w / 2, y: so.y });
    }
  }
  return true;
}

/** Bark: hold down on firm ground (not soft soil, not at a ladder) to raise it; it falls when down is let go or it has lasted long enough. */
function barkStep(w: World, p: Player, input: Input, dt: number) {
  const B = P.bark, S = w.stats;
  p.barkCd = Math.max(0, (p.barkCd ?? 0) - dt);
  if (p.bark) {
    p.bark += dt;
    if (!input.down || p.bark > B.max) { p.bark = 0; p.barkCd = B.cd; p.barkHold = 0; w.events.push({ kind: 'unbark', x: p.x, y: p.y }); }
    return;
  }
  const ladder = w.ladders.some((l) => overlap({ x: p.x + p.w / 2 - 2, y: p.y, w: 4, h: p.h + 6 }, l));
  const can = S.bark && p.onGround && !!input.down && !ladder && !(S.burrow && onSoil(w, p) >= 0);
  p.barkHold = can ? (p.barkHold ?? 0) + dt : 0;
  if (p.barkHold >= B.hold && p.barkCd === 0) { p.bark = 0.0001; w.events.push({ kind: 'bark', x: p.x, y: p.y }); }
}

/** The nearest anchor the vine can reach: above Sprig, and within reach. */
/** Which side a wall of solid ground touches Sprig (tall enough to push off; ledges and arena brambles are not walls). */
export function wallSide(w: World, p: Player): -1 | 0 | 1 {
  const m = P.wall.minH * 0.5;
  for (const s of w.solids) {
    if (s.kind !== 'ground' || s.h < P.wall.minH) continue;
    if (p.y + p.h - 6 <= s.y || p.y + 6 >= s.y + s.h) continue;
    // most of him alongside it
    if (Math.min(p.y + p.h, s.y + s.h) - Math.max(p.y, s.y) < m) continue;
    if (Math.abs(p.x + p.w - s.x) < 1.5) return 1;
    if (Math.abs(s.x + s.w - p.x) < 1.5) return -1;
  }
  return 0;
}

export type HookTarget =
  | { kind: 'anchor'; x: number; y: number; i: number }
  | { kind: 'foe'; x: number; y: number; f: Foe; heavy: boolean }
  | { kind: 'boss'; x: number; y: number }
  | { kind: 'turret'; x: number; y: number; id: number }
  | { kind: 'latch'; x: number; y: number; i: number }
  | { kind: 'drop'; x: number; y: number; d: Drop };

/** Nothing of solid ground between two points (sampled every 16 px). */
function clearLine(w: World, x0: number, y0: number, x1: number, y1: number) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 16);
  for (let i = 1; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    if (w.solids.some((s) => s.kind === 'ground' && x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h)) return false;
  }
  return true;
}

/** What the grapple would catch now: the nearest thing in reach ahead of him (with Up held, knots above count for more). */
export function grappleTarget(w: World, p: Player, up = false): HookTarget | null {
  const G = P.grapple, cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  const all: { t: HookTarget; score: number }[] = [];
  const consider = (t: HookTarget, mul: number, behind = 24) => {
    const dx = t.x - cx, dy = t.y - cy, d = Math.hypot(dx, dy);
    if (d > G.reach || dx * p.face < -behind) return;
    all.push({ t, score: d * mul });
  };
  w.anchors.forEach((a, i) => { if ((w.stats.vine || a.free) && a.y < cy - 20) consider({ kind: 'anchor', x: a.x, y: a.y, i }, up ? 0.6 : 1.1, 80); });
  w.latches.forEach((l, i) => { if (!l.pulled) consider({ kind: 'latch', x: l.x, y: l.y, i }, 0.9); });
  for (const f of w.foes) if (f.deadT === 0) consider({ kind: 'foe', x: f.x + f.w / 2, y: f.y + f.h / 2, f, heavy: (WEIGHT[f.kind] ?? 0) > 0 }, up ? 1.2 : 0.85);
  const b = w.boss;
  if (b && b.state !== 'asleep' && b.state !== 'fallen') consider({ kind: 'boss', x: b.x + b.w / 2, y: b.y + b.h * 0.4 }, 1);
  for (const tw of w.turrets) if (!tw.broken) consider({ kind: 'turret', x: tw.x + tw.w / 2, y: tw.y + tw.h / 2, id: tw.id }, 1);
  for (const d of w.drops) if (d.t > 0.3) consider({ kind: 'drop', x: d.x + d.w / 2, y: d.y + d.h / 2, d }, 1.3, 200);
  all.sort((a, b2) => a.score - b2.score);
  for (const { t } of all) if (clearLine(w, cx, cy, t.x, t.y)) return t;
  return null;
}

/** R: throw the line. A knot swings him (reeled in to the vine's length); a light creep is yanked to him; something
 *  heavy (a warden, a bulb, a boss, a tower) pulls him to it instead; a latch hauls its bramble gate up; a dropped leaf
 *  or nectar is pulled in. With nothing in reach the line is thrown and comes back empty. */
function throwGrapple(w: World, p: Player, input: Input) {
  const G = P.grapple, t = grappleTarget(w, p, !!input.up), cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  p.grappleCd = G.cd;
  if (!t) {
    p.hook = { x: cx + p.face * G.reach * 0.7, y: cy - 40, t: 0, kind: 'drop' };
    w.events.push({ kind: 'grapple', x: cx, y: cy, id: 'miss' });
    return;
  }
  if (p.atk) endAttack(p);
  p.dash = null; p.draw = 0;
  p.hook = { x: t.x, y: t.y, t: 0, kind: t.kind };
  w.events.push({ kind: 'grapple', x: t.x, y: t.y, id: t.kind });
  if (t.kind === 'anchor') {
    const len = Math.max(P.vine.min, Math.hypot(cx - t.x, cy - t.y)), ang = Math.atan2(cx - t.x, cy - t.y);
    const av = (p.vx * Math.cos(ang) - p.vy * Math.sin(ang)) / len;
    p.swing = { a: t.i, len, ang, av, by: 'grapple' }; p.lashT = 0; p.airDash = false; p.onGround = false; p.riding = null;
    if (w.hookRun && w.hookRun.state === 'idle' && w.hookRun.anchors[0] === t.i) w.hookRun.state = 'on';
  } else if (t.kind === 'foe' && !t.heavy) {
    const f = t.f;
    f.vx = Math.sign(cx - (f.x + f.w / 2)) * G.yank; f.vy = -G.yankUp; f.onGround = false; f.hurtT = Math.max(f.hurtT, 0.6);
    w.events.push({ kind: 'yank', x: f.x + f.w / 2, y: f.y, foe: f.kind });
    token(w, 'hook');
  } else if (t.kind === 'latch') {
    const l = w.latches[t.i]; l.pulled = true;
    const g = w.gates.find((q) => q.id === l.gate);
    if (g && !g.broken) { g.broken = true; w.events.push({ kind: 'gate', x: g.x, y: g.y, id: g.id }); }
    w.events.push({ kind: 'latch', x: l.x, y: l.y, id: l.gate });
    w.floats.push({ x: l.x, y: l.y - 16, text: 'the latch gives: the bramble is hauled up', t: 0, gold: true });
  } else if (t.kind === 'drop') {
    const d = t.d; d.x = cx - d.w / 2; d.y = cy - d.h / 2; d.t = 0.26;
  } else {
    // something heavy: he is pulled to it
    p.zip = { t: 0, x: t.x, y: t.y, foe: t.kind === 'foe' ? t.f.id : undefined, boss: t.kind === 'boss' };
    p.onGround = false; p.riding = null;
    token(w, 'hook');
  }
}

/** The line of knots: begun by hooking its first, lost by touching the ground, won at the ring past its last. */
function hookRunStep(w: World, p: Player) {
  const r = w.hookRun;
  if (!r || r.state !== 'on') return;
  if (p.onGround || p.climbing) {
    r.state = 'idle';
    w.events.push({ kind: 'hookFail', x: p.x, y: p.y });
    w.floats.push({ x: p.x + p.w / 2, y: p.y - 14, text: 'touched the ground: hook the first knot to try again', t: 0 });
  } else if (overlap(p, r.ring)) {
    r.state = 'done';
    w.events.push({ kind: 'hookRun', x: r.ring.x + r.ring.w / 2, y: r.ring.y, sap: r.sap });
    w.floats.push({ x: r.ring.x + r.ring.w / 2, y: r.ring.y - 10, text: 'across without touching the ground!', t: 0, gold: true });
  }
}

/** Pulled along the line to something heavy: straight at it, no gravity, until he arrives (or meets a wall, or it takes too long). */
function zipStep(w: World, p: Player, dt: number): boolean {
  const z = p.zip!, G = P.grapple;
  z.t += dt;
  // follow it if it moves
  const f = z.foe !== undefined ? w.foes.find((q) => q.id === z.foe && q.deadT === 0) : undefined;
  if (f) { z.x = f.x + f.w / 2; z.y = f.y + f.h / 2; }
  else if (z.boss && w.boss) { z.x = w.boss.x + w.boss.w / 2; z.y = w.boss.y + w.boss.h * 0.4; }
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2, dx = z.x - cx, dy = z.y - cy, d = Math.hypot(dx, dy) || 1;
  const half = f ? f.w / 2 + p.w / 2 : z.boss && w.boss ? w.boss.w / 2 + p.w / 2 : p.w;
  const done = () => {
    p.zip = null; p.hook = null;
    // something heavy stops him dead: a little bounce back off it, and a hop, ready to strike
    p.vx = (dx > 0 ? -1 : 1) * 60; p.vy = Math.min(p.vy * 0.3, -200); p.airDash = false; p.airAtk = 0; p.launch = true;
    w.events.push({ kind: 'zipped', x: cx, y: cy });
    return false;
  };
  if (Math.abs(dx) < half + G.stop || d < G.stop || z.t > G.zipMax || (z.foe !== undefined && !f)) return done();
  p.vx = (dx / d) * G.zip; p.vy = (dy / d) * G.zip;
  if (p.hook) { p.hook.x = z.x; p.hook.y = z.y; p.hook.t = 0; }
  const ox = p.x, oy = p.y;
  moveBody(w, p, dt, true);
  if (Math.hypot(p.x - ox, p.y - oy) < G.zip * dt * 0.3) return done(); // stopped by a wall or the ground
  p.face = dx > 0 ? 1 : -1;
  return true;
}

export function vineTarget(w: World, p: Player): number {
  if (!w.stats.vine || p.onGround || p.climbing) return -1;
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  let best = -1, bd = P.vine.reach;
  w.anchors.forEach((a, i) => { const d = Math.hypot(a.x - cx, a.y - cy); if (a.y < cy - 20 && d < bd) { bd = d; best = i; } });
  return best;
}

function grabVine(w: World, p: Player): boolean {
  const i = vineTarget(w, p);
  if (i < 0) return false;
  const a = w.anchors[i], cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  const len = clamp(Math.hypot(cx - a.x, cy - a.y), P.vine.min, P.vine.max);
  const ang = Math.atan2(cx - a.x, cy - a.y);
  // keep the speed he came in with, turned along the swing
  const av = (p.vx * Math.cos(ang) - p.vy * Math.sin(ang)) / len;
  p.swing = { a: i, len, ang, av }; p.lashT = 0; p.atk = null; p.airDash = false; p.dash = null;
  w.events.push({ kind: 'vine', x: a.x, y: a.y });
  return true;
}

/** One step of the swing; false once he has let go (or struck something), leaving his speed with him. */
function swingVine(w: World, p: Player, input: Input, want: number, jumpPressed: boolean, dt: number): boolean {
  const sw = p.swing!, a = w.anchors[sw.a], V = P.vine;
  const letGo = () => { p.swing = null; p.hook = null; p.launch = true; p.airJumps = w.stats.doubleJump ? 1 : 0; w.events.push({ kind: 'unvine', x: p.x, y: p.y }); };
  if (sw.by === 'grapple' && sw.len > V.max) sw.len = Math.max(V.max, sw.len - P.grapple.reel * dt);
  if (!(sw.by === 'grapple' ? input.grapple : input.lash) || jumpPressed) {
    if (jumpPressed) { p.vy = Math.min(p.vy, 0) - V.kick; w.events.push({ kind: 'jump', x: p.x, y: p.y }); }
    letGo(); return false;
  }
  if (want) p.face = want > 0 ? 1 : -1;
  const acc = -(P.gravity / sw.len) * Math.sin(sw.ang) + want * V.push * Math.cos(sw.ang);
  sw.av += acc * dt; sw.av *= Math.exp(-V.damp * dt);
  sw.ang = clamp(sw.ang + sw.av * dt, -1.5, 1.5);
  if (Math.abs(sw.ang) >= 1.5) sw.av = 0;
  const tx = a.x + Math.sin(sw.ang) * sw.len - p.w / 2, ty = a.y + Math.cos(sw.ang) * sw.len - p.h / 2;
  p.vx = (tx - p.x) / dt; p.vy = (ty - p.y) / dt;
  const ox = p.x, oy = p.y;
  moveBody(w, p, dt, true);
  // struck a wall or set down on the ground: the vine lets go
  if (p.onGround || Math.abs(p.x - tx) > 1 || Math.abs(p.y - ty) > 1) {
    p.vx = (p.x - ox) / dt; p.vy = Math.max(-400, (p.y - oy) / dt);
    letGo(); return true;
  }
  // his speed along the swing, so letting go keeps the momentum
  p.vx = Math.cos(sw.ang) * sw.av * sw.len; p.vy = -Math.sin(sw.ang) * sw.av * sw.len;
  p.stride += dt * 4;
  return true;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const approach = (v: number, to: number, d: number) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));
export const leafCount = (w: World) => w.leaves.filter((l) => l.got).length;
