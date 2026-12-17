// Sprig's close combat, as data: every attack the Root Whip (or whichever close weapon he carries) can make, how it is
// timed, where it reaches, how hard it lands, and what may follow it. The world (world.ts) runs the state machine with
// these numbers; the drawing, the sounds and the journal read them too. Pure: no world, no DOM.
//
// How an attack runs: startup (wind-up, no hitbox), active (the hitbox is live; each target is struck at most once),
// recovery (the follow-through). A press of the attack button is buffered for BUFFER seconds, but only in the last
// BUFFER seconds before the next attack may begin (so mashing cannot skip recoveries); another attack may begin once `link` of the recovery has
// passed, and a jump, dash or run cancels the rest once `cancel` of it has passed. Ground attacks chain:
// Root Lash, Returning Thorn, Bramble Breaker, while each follows within COMBO_WINDOW of the last.
import type { MainWeapon } from './rpg';

export type AttackId = 'lash1' | 'lash2' | 'lash3' | 'rise' | 'sweep' | 'pierce' | 'retreat' | 'air' | 'sky' | 'plunge';

export interface AttackDef {
  id: AttackId;
  name: string;
  /** What it is for, in the journal's words. */
  text: string;
  /** How to make it, in the journal's words (with X for the attack button). */
  input: string;
  /** Seconds at the Root Whip's pace; slower weapons scale these by their own pace (see `pace`). */
  startup: number; active: number; recovery: number;
  /** Damage, as a multiple of the weapon's. */
  mul: number;
  /** Knock-back on a light foe: away from Sprig, and upward (px/s). */
  knock: [number, number];
  /** How long a struck foe flinches (it cannot act meanwhile). */
  stagger: number;
  /**
   * Where it reaches: forward from Sprig's middle, from and to, in shares of the weapon's reach (negative is behind him);
   * and down from the top of his body, from and to, in pixels. `low` measures the height from his feet instead.
   */
  box: [number, number, number, number];
  low?: boolean;
  /** A step forward as it begins (px/s), or a hop (back, up) for the retreating lash. */
  lunge?: number;
  hop?: [number, number];
  /** Made in the air: it keeps his momentum and does not chain on the ground. */
  air?: boolean;
  /** Gravity while it is active (air attacks hang a moment; less each time in one jump). */
  hang?: number;
  /** Lifts a light foe this fast (less for each hit it has taken in the air, and none for the heavy). */
  launch?: number;
  /** Strikes from above: gets past a shield turned toward Sprig. */
  above?: boolean;
  /** How it feels when it lands: 0 a light blow, 1 heavy, 2 a finisher. */
  weight: 0 | 1 | 2;
  /** Shares of the recovery: when another attack may follow, and when a jump, dash or run cuts it short. */
  link: number; cancel: number;
  /** The whoosh: a noise band (Hz) and its length (s), and a low tone under the heavy ones. */
  sound: { f: number; d: number; tone?: number };
  /** The sweep for the drawing: the whip's angle from and to (0 straight ahead, negative is up), and its length (share of reach). */
  arc: [number, number, number];
}

export const ATTACKS: Record<AttackId, AttackDef> = {
  lash1: { id: 'lash1', name: 'Root Lash', text: 'A quick crack straight ahead. Opens every chain.', input: 'X',
    startup: 0.05, active: 0.09, recovery: 0.26, mul: 1, knock: [220, -180], stagger: 0.3, box: [0, 1, -6, 34], lunge: 120,
    weight: 0, link: 0.85, cancel: 0.3, sound: { f: 2400, d: 0.16 }, arc: [-2.2, 0.15, 1] },
  lash2: { id: 'lash2', name: 'Returning Thorn', text: 'The backhand: a wider arc that catches what the first lash missed.', input: 'X, X',
    startup: 0.06, active: 0.1, recovery: 0.38, mul: 1.2, knock: [260, -200], stagger: 0.35, box: [-0.15, 1.05, -16, 38], lunge: 170,
    weight: 0, link: 0.85, cancel: 0.3, sound: { f: 2000, d: 0.18 }, arc: [0.8, -0.7, 1] },
  lash3: { id: 'lash3', name: 'Bramble Breaker', text: 'A great overhead sweep that throws foes clear. Ends the chain.', input: 'X, X, X',
    startup: 0.1, active: 0.12, recovery: 0.64, mul: 1.8, knock: [480, -320], stagger: 0.55, box: [-0.35, 1.25, -26, 40], lunge: 230,
    weight: 2, link: 1, cancel: 0.4, sound: { f: 1300, d: 0.26, tone: 110 }, arc: [-2.7, 0.9, 1.15] },
  rise: { id: 'rise', name: 'Rising Root', text: 'An upward crack that throws light foes into the air, and reaches fliers. Jump after them.', input: 'Up + X',
    startup: 0.06, active: 0.11, recovery: 0.34, mul: 1.25, knock: [60, -140], stagger: 0.5, box: [-0.15, 0.75, -92, 20], launch: 640,
    weight: 1, link: 0.85, cancel: 0.25, sound: { f: 2900, d: 0.2 }, arc: [0.7, -1.55, 1] },
  sweep: { id: 'sweep', name: 'Thorn Sweep', text: 'Low along the ground: trips small foes and stops them mid-throw.', input: 'Down + X',
    startup: 0.05, active: 0.1, recovery: 0.3, mul: 1.1, knock: [160, -90], stagger: 0.65, box: [-0.25, 1.15, -22, 4], low: true,
    weight: 0, link: 0.85, cancel: 0.3, sound: { f: 1600, d: 0.2 }, arc: [-0.2, 1.25, 1.05] },
  pierce: { id: 'pierce', name: 'Piercing Vine', text: 'Hold X, then let go: the whip runs out far and straight, through every light foe in line. At full draw it breaks shields and bramble.', input: 'hold X',
    startup: 0.04, active: 0.12, recovery: 0.34, mul: 2.2, knock: [380, -120], stagger: 0.5, box: [0, 1.9, 6, 26],
    weight: 1, link: 1, cancel: 0.35, sound: { f: 3400, d: 0.24, tone: 160 }, arc: [0, 0, 1.9] },
  retreat: { id: 'retreat', name: 'Retreating Lash', text: 'Pull back mid-chain and lash: a hop away that still strikes where you were facing. Let go of the direction to turn instead.', input: 'back + X (in a chain)',
    startup: 0.05, active: 0.09, recovery: 0.26, mul: 1, knock: [240, -160], stagger: 0.3, box: [0, 0.95, -6, 34], hop: [240, 260],
    weight: 0, link: 0.85, cancel: 0.25, sound: { f: 2200, d: 0.16 }, arc: [-0.9, 0.35, 1] },
  air: { id: 'air', name: 'Air Lash', text: 'A crack in mid-air that keeps your speed and slows the fall a moment.', input: 'X in the air',
    startup: 0.04, active: 0.09, recovery: 0.22, mul: 1, knock: [220, -200], stagger: 0.3, box: [-0.1, 1, -10, 38], air: true, hang: 0.35,
    weight: 0, link: 0.8, cancel: 0.2, sound: { f: 2600, d: 0.15 }, arc: [-1.1, 0.55, 1] },
  sky: { id: 'sky', name: 'Skyward Thorn', text: 'Straight up from mid-air. A hit lifts you a little higher.', input: 'Up + X in the air',
    startup: 0.05, active: 0.1, recovery: 0.24, mul: 1.1, knock: [80, -220], stagger: 0.35, box: [-0.2, 0.7, -95, 15], air: true, hang: 0.5, launch: 380,
    weight: 0, link: 0.8, cancel: 0.2, sound: { f: 3100, d: 0.17 }, arc: [0.8, -1.65, 1] },
  plunge: { id: 'plunge', name: 'Root Plunge', text: 'Dive whip-first. Strike a foe on the way down to bounce off it; hit the ground for a shockwave that grows with the drop.', input: 'Down + X in the air',
    startup: 0.07, active: 1.2, recovery: 0.2, mul: 1.3, knock: [200, -260], stagger: 0.45, box: [-0.4, 0.4, 0, 0], air: true, above: true,
    weight: 1, link: 0.4, cancel: 0.5, sound: { f: 900, d: 0.3, tone: 90 }, arc: [1.35, 1.6, 0.8] },
};

/** The ground chain, in order. */
/** Phase 2: the perfect dodge, the parry and the Seed Sling's held, upward and downward shots. */
export const DEFENCE = {
  /** A threat that meets Sprig inside a dash's dodge: slow motion (real seconds, at `rate`), and a counter window in
   *  which his next blow does `mul` times as much. The dash's wait is given back. */
  perfect: { slow: 0.45, rate: 0.35, counter: 0.9, mul: 1.5 },
  /** A live swing that meets a parryable shot sends it back, faster, to strike foes for `dmg` times his blow. */
  parry: { speed: 1.25, lift: 140, dmg: 1.5, stop: 0.06, /** How far ahead it seeks out a foe to fly back at. */ reach: 640 },
};
/** What foes throw that a lash can turn back (marked with a gold glint). Heavy things, spirits and fire cannot be. */
export const PARRYABLE = new Set<string>(['lance', 'spear', 'acorn', 'seed', 'quill', 'grape', 'fish', 'salt', 'cog', 'wax', 'dart', 'button', 'thorn', 'shard']);
export const SLING = {
  /** A creep standing nearer than this ahead is thrown at flat, so a lob cannot sail over its head. */
  close: 170,
  /** Held past `hold` seconds, the sling is aimed (Up and Down tilt it, by up to `tilt` radians) and loosed on release:
   *  a faster seed (`speed`) that hits `dmg` times as hard, with a longer wait (`cd`) after. */
  aim: { hold: 0.22, turn: 1.6, tilt: 0.6, speed: 1.3, dmg: 2, cd: 1.6, slow: 0.5 },
  /** Up + C: nearly straight up. Down + C in the air: down and ahead, with a small hop, once a jump. */
  up: { vx: 0.22, vy: 1.15 }, down: { vx: 0.25, vy: 0.9, hop: 260 },
};

export const CHAIN: AttackId[] = ['lash1', 'lash2', 'lash3'];

/** Timing shared by every attack. */
export const COMBAT = {
  /** How long a press waits to be used. */
  buffer: 0.14,
  /** How long after an attack the next press still continues the chain. */
  window: 0.45,
  /** Holding the button: the wait before the draw starts, how long to full draw, and the smallest draw that counts. */
  charge: { delay: 0.18, full: 0.55, min: 0.1, walk: 0.35 },
  /** Piercing Vine grows with the draw: its damage from `mul0` to the full mul, its reach from `reach0` to the full. */
  pierce: { mul0: 1.2, reach0: 1.25 },
  /** Air attacks in one jump: how much less each hangs, and the most there can be before landing. */
  air: { fade: 0.3, max: 4 },
  /** Skyward Thorn's lift on a hit (less each time in one jump). */
  sky: { lift: 300, fade: 0.7 },
  /** Thorn Bounce: a plunge that strikes something throws Sprig up, less each time, until it is too weak to count. */
  bounce: { v: 0.92, fade: 0.82, least: 0.4 },
  /** The plunge: its dive speed, and the shockwave on landing (reach, height, and extra damage for the drop, capped). */
  plunge: { v: 980, reach: 110, tall: 50, drop: 360, bonus: 0.8 },
  /** Juggling: lift lost with each hit a foe takes in the air, and how many lift it at all. */
  juggle: { fade: 0.65, max: 5 },
};

/** Foe weight: light ones (0) are launched and thrown, medium (1) barely, heavy (2) not at all. */
export const WEIGHT: Record<string, 0 | 1 | 2> = { levy: 0, runner: 0, bud: 0, hound: 0, lancer: 0, pincushion: 1, bulb: 2 };
export const KNOCK_BY_WEIGHT = [1, 0.35, 0.15];
export const LIFT_BY_WEIGHT = [1, 0.4, 0];

/** How much slower than the Root Whip a weapon swings (its old swing and wait together): its timings scale by this. */
export const pace = (m: MainWeapon) => (m.dur + m.cd) / 0.44;
export const total = (a: AttackDef) => a.startup + a.active + a.recovery;

/** Where Sprig is in an attack. */
export type Stage = 'startup' | 'active' | 'recovery' | 'done';
export function stageOf(a: AttackDef, t: number, k: number): Stage {
  if (t < a.startup * k) return 'startup';
  if (t < (a.startup + a.active) * k) return 'active';
  if (t < total(a) * k) return 'recovery';
  return 'done';
}
/** Whether a fresh press may be kept for later: only in the last moment before the next attack may begin (and never in
 *  the first half of the swing), so presses that come too early do nothing and mashing cannot hurry the chain. */
export const canBuffer = (a: AttackDef, t: number, k: number) =>
  t >= Math.max((a.startup + a.active * 0.5) * k, (a.startup + a.active + a.recovery * a.link) * k - COMBAT.buffer);
/** Whether another attack may begin now. */
export const canLink = (a: AttackDef, t: number, k: number) => t >= (a.startup + a.active + a.recovery * a.link) * k;
/** Whether a jump, a dash or running may cut the rest short. */
export const canCancel = (a: AttackDef, t: number, k: number) => t >= (a.startup + a.active + a.recovery * a.cancel) * k;

/** What the player is holding as the attack is chosen. */
export interface Intent { up: boolean; down: boolean; back: boolean }
/**
 * Which attack a press makes. Priority: climbing (only the plain lash), then the air (up, down, or straight), then the
 * ground (up, down, back while in a chain, else the next in the chain).
 */
export function chooseAttack(o: { air: boolean; climbing: boolean; intent: Intent; chain: number; window: number; airCount: number }): AttackId | null {
  if (o.climbing) return 'lash1';
  if (o.air) {
    if (o.intent.down) return 'plunge';
    if (o.airCount >= COMBAT.air.max) return null;
    return o.intent.up ? 'sky' : 'air';
  }
  if (o.intent.up) return 'rise';
  if (o.intent.down) return 'sweep';
  if (o.intent.back && o.window > 0) return 'retreat';
  return o.window > 0 ? CHAIN[(o.chain + 1) % CHAIN.length] : CHAIN[0];
}

/** Piercing Vine's damage multiple and reach multiple for a draw (0 to 1). */
export function pierceAt(draw: number): { mul: number; reach: number } {
  const c = Math.max(0, Math.min(1, draw)), A = ATTACKS.pierce;
  return { mul: COMBAT.pierce.mul0 + (A.mul - COMBAT.pierce.mul0) * c, reach: COMBAT.pierce.reach0 + (A.box[1] - COMBAT.pierce.reach0) * c };
}
/** How strongly the next Thorn Bounce throws Sprig up (share of his jump), or 0 if it is too weak to count. */
export function bounceAt(n: number): number {
  const v = COMBAT.bounce.v * Math.pow(COMBAT.bounce.fade, n);
  return v < COMBAT.bounce.least ? 0 : v;
}
/** Gravity during an air attack: the first in a jump hangs most, later ones less. */
export const hangAt = (a: AttackDef, n: number) => Math.min(1, (a.hang ?? 1) + COMBAT.air.fade * n);
/** Lift given to a foe of a weight that has taken `juggled` hits in the air. */
export function liftFor(a: AttackDef, weight: 0 | 1 | 2, juggled: number): number {
  if (!a.launch || juggled >= COMBAT.juggle.max) return 0;
  return a.launch * LIFT_BY_WEIGHT[weight] * Math.pow(COMBAT.juggle.fade, juggled);
}
/** Extra damage for the plunge's landing: grows with the drop, capped. */
export const plungeBonus = (drop: number) => 1 + COMBAT.plunge.bonus * Math.max(0, Math.min(1, drop / COMBAT.plunge.drop));
