// Feel: everything that only makes the game look and feel alive, kept out of the simulation.
// Pooled ink particles (dust, leaves, petals, splats), screen shake from trauma, brief hit-stops,
// Sprig's squash and stretch, and his idle life (breathing, looking about, a butterfly, falling asleep).
// None of it changes gameplay: the world steps exactly the same with or without it.
import { INK } from '../ink';
import type { World } from './world';
import { Stir } from './stir';
/** The squash spring is stepped no coarser than this (seconds). */
const SQ_STEP = 1 / 120;

type C = CanvasRenderingContext2D;

/** Comfort settings, kept apart from the save. */
/** life: how much drifts in the background (motes, fog, swaying grass): full, less, or none. */
export interface Prefs { shake: 0 | 0.5 | 1; flash: boolean; camera: 0.5 | 1; life: 0 | 0.5 | 1; /** The speedrun clock on screen. */ timer: boolean;
  /** High-contrast cues: hazards outlined in yellow and black, a halo round Sprig. */ contrast: boolean;
  /** Touch pad: run buttons on the left (std) or the right (swap), and how big. */ touch: 'std' | 'swap'; big: boolean;
  /** Up also jumps (as it once always did); off, Up aims. */ upJump: boolean;
  /** Performance mode: fewer particles, no background life, no moving grass, the scarf drawn rather than simulated. */ perf?: boolean;
  /** Particles: all, or fewer (most bursts thinned to a share). */ bits: 1 | 0.4;
  /** Numbers for the damage each blow does (off by default). */ numbers: boolean;
  /** The style rank on screen, and the names of combos as they land. */ style: boolean;
  /** A moment of slow motion on a perfect dodge. */ slow: boolean }
const PREFS_KEY = 'sprig.prefs';
export function loadPrefs(): Prefs {
  const d: Prefs = { shake: 1, flash: true, camera: 1, life: 1, timer: false, contrast: false, touch: 'std', big: false, upJump: false, bits: 1, numbers: false, style: true, slow: true };
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}');
    if ([0, 0.5, 1].includes(raw.shake)) d.shake = raw.shake;
    if (typeof raw.flash === 'boolean') d.flash = raw.flash;
    if ([0.5, 1].includes(raw.camera)) d.camera = raw.camera;
    if ([0, 0.5, 1].includes(raw.life)) d.life = raw.life;
    if (typeof raw.timer === 'boolean') d.timer = raw.timer;
    if (typeof raw.contrast === 'boolean') d.contrast = raw.contrast;
    if (raw.touch === 'swap') d.touch = 'swap';
    if (typeof raw.big === 'boolean') d.big = raw.big;
    if (typeof raw.upJump === 'boolean') d.upJump = raw.upJump;
    if (raw.bits === 0.4) d.bits = 0.4;
    if (typeof raw.numbers === 'boolean') d.numbers = raw.numbers;
    if (typeof raw.style === 'boolean') d.style = raw.style;
    if (typeof raw.slow === 'boolean') d.slow = raw.slow;
    if (typeof raw.perf === 'boolean') d.perf = raw.perf;
  } catch { /* defaults */ }
  // someone who asked their system for less motion starts gentle
  try { if (localStorage.getItem(PREFS_KEY) === null && matchMedia('(prefers-contrast: more)').matches) d.contrast = true; } catch { /* fine */ }
  try { if (localStorage.getItem(PREFS_KEY) === null && matchMedia('(prefers-reduced-motion: reduce)').matches) { d.shake = 0; d.camera = 0.5; d.life = 0.5; d.bits = 0.4; d.slow = false; } } catch { /* fine */ }
  return d;
}
export function savePrefs(p: Prefs) { try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* fine */ } }

type Kind = 'dust' | 'leaf' | 'petal' | 'ink' | 'spark' | 'z' | 'chip' | 'streak' | 'ring';
interface Bit { kind: Kind; x: number; y: number; vx: number; vy: number; t: number; life: number; size: number; spin: number; a: number; tint: string }

/** How Sprig should be drawn this frame, beyond what the world says. */
export interface Look {
  sx: number; sy: number;
  /** Seconds standing still (drives breathing, looking about, sleep). */
  idle: number;
  /** Facing to draw (he looks about while idle), or 0 to use his own. */
  face: 0 | 1 | -1;
  asleep: boolean;
  /** Draw the hurt blink as a fade rather than a flicker. */
  gentle: boolean;
  /** The butterfly that comes to bother him, in world space, or null. */
  fly: { x: number; y: number; flap: number } | null;
  /** Seconds of celebrating left (arms up, a little hop). */
  cheer: number;
  /** A reaction pose: ready for a fight near a creep, startled back after a perfect dodge, proud after a named combo. */
  react?: 'ready' | 'whoa' | 'proud' | null;
}

const MAX = 260;
/** Reaction poses: how close (px) a creep must be for the ready stance, and how long the others are held (s). */
export const REACT = { ready: 300, whoa: 0.5, proud: 1.1 };

export class Juice {
  prefs: Prefs;
  private bits: Bit[] = [];
  private free: Bit[] = [];
  trauma = 0;
  /** Seconds of hit-stop left: the world holds still while this runs. */
  stop = 0;
  /** A red edge after a hurt (off with flashes off). */
  hurtGlow = 0;
  private sq = { s: 0, v: 0 };
  private idle = 0;
  private wake = 0;
  private trail = 0;
  private drip = 0;
  private seed = 1;
  /** The grass answering blows and landings (drawn by draw.ts). */
  stir = new Stir();
  /** The camera leaning in on a finisher: how much closer (0.06 is six per cent), toward where, and for how long. */
  private focus = { x: 0, y: 0, z: 0, t: 1, life: 1 };
  emphasise(x: number, y: number, z: number, life: number) {
    const now = this.zoom().k - 1;
    if (z * this.prefs.camera <= now) return; // never cut a bigger one short
    this.focus = { x, y, z: z * this.prefs.camera, t: 0, life };
  }
  /** The camera's lean-in now: a scale k about the world point (x, y). Quick in, slow out. */
  zoom(): { k: number; x: number; y: number } {
    const f = this.focus;
    if (f.t >= f.life || f.z <= 0) return { k: 1, x: f.x, y: f.y };
    const IN = 0.08, u = f.t < IN ? f.t / IN : 1 - (f.t - IN) / (f.life - IN), e = u * u * (3 - 2 * u);
    return { k: 1 + f.z * e, x: f.x, y: f.y };
  }
  /** Leaves shaken down out of any tree near a heavy blow (the trees stand at their roots; the crowns are high above). */
  private shakeTrees(w: World, x: number, n: number) {
    for (const d of w.decor) if (d.kind === 'tree' && Math.abs(d.x - x) < 320) {
      const h = d.h ?? 1;
      for (let i = 0; i < n; i++) this.add('leaf', d.x + (this.rnd() - 0.5) * 120 * h, d.y - (120 + this.rnd() * 110) * h, (this.rnd() - 0.5) * 40, 10 + this.rnd() * 30, 3 + this.rnd() * 1.5, 3.5 + this.rnd() * 2, this.rnd() < 0.5 ? '#7d9440' : '#a39a4a');
    }
  }
  /** Start a reaction pose for a while (a newer one replaces it). */
  react(kind: 'whoa' | 'proud', secs: number) { this.reactKind = kind; this.reactT = secs; }
  look: Look = { sx: 1, sy: 1, idle: 0, face: 0, asleep: false, gentle: false, fly: null, cheer: 0, react: null };
  private reactKind: 'whoa' | 'proud' | null = null;
  private reactT = 0;
  private cheer = 0;

  constructor(prefs: Prefs) { this.prefs = prefs; }

  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return (this.seed - 1) / 2147483646; }

  private add(kind: Kind, x: number, y: number, vx: number, vy: number, life: number, size: number, tint = '') {
    // fewer particles: thin every burst (rings, which carry meaning, always stay)
    if (this.prefs.bits < 1 && kind !== 'ring' && this.rnd() > this.prefs.bits) return;
    let b = this.free.pop();
    if (!b) { if (this.bits.length >= MAX) return; b = {} as Bit; }
    Object.assign(b, { kind, x, y, vx, vy, t: 0, life, size, spin: (this.rnd() - 0.5) * 8, a: this.rnd() * 6.28, tint });
    this.bits.push(b);
  }

  private puff(x: number, y: number, n: number, spread: number, up: number) {
    for (let i = 0; i < n; i++) this.add('dust', x + (this.rnd() - 0.5) * spread, y - 2, (this.rnd() - 0.5) * 140, -this.rnd() * up, 0.35 + this.rnd() * 0.3, 4 + this.rnd() * 5);
  }
  private leaves(x: number, y: number, n: number, tint = '#6f8a3a') {
    for (let i = 0; i < n; i++) this.add('leaf', x, y, (this.rnd() - 0.5) * 160, -60 - this.rnd() * 120, 1.2 + this.rnd(), 4 + this.rnd() * 2, tint);
  }
  private splat(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) { const a = this.rnd() * 6.28, v = 120 + this.rnd() * 260; this.add('ink', x, y, Math.cos(a) * v, Math.sin(a) * v - 60, 0.25 + this.rnd() * 0.2, 1.5 + this.rnd() * 2.5); }
  }

  shake(amount: number) { this.trauma = Math.min(1, this.trauma + amount); }
  /** A push of the camera in the direction a blow travelled: it springs back at once. */
  private kickV = { x: 0, y: 0 };
  kick(x: number, y: number) { this.kickV.x = Math.max(-9, Math.min(9, this.kickV.x + x)); this.kickV.y = Math.max(-9, Math.min(9, this.kickV.y + y)); }
  /** Bits alive now (for the debug overlay and the budget). */
  get count() { return this.bits.length; }
  /** Splinters of wood and bark flung from a heavy blow. */
  private chips(x: number, y: number, n: number, dir: number) {
    for (let i = 0; i < n; i++) this.add('chip', x, y, dir * (80 + this.rnd() * 260) + (this.rnd() - 0.5) * 80, -80 - this.rnd() * 240, 0.5 + this.rnd() * 0.4, 2 + this.rnd() * 2.5, i % 2 ? '#8a6a44' : '#5b4128');
  }
  /** A brush-stroke of ink along a swing or a dash. */
  private streak(x: number, y: number, len: number, dir: number, n = 3) {
    for (let i = 0; i < n; i++) this.add('streak', x - dir * i * 10, y + (i - (n - 1) / 2) * 7, -dir * 40, 0, 0.18 + i * 0.03, len * (1 - i * 0.18), dir > 0 ? '1' : '-1');
  }
  /** Put him to sleep where he stands (the prologue opens on him asleep). */
  doze() { this.idle = 30; }

  /** Hold the world still a moment, so a blow lands. Short enough never to eat an input. */
  hitStop(secs: number) { this.stop = Math.max(this.stop, Math.min(0.09, secs)); }
  private squash(amount: number) { this.sq.s = amount; this.sq.v = 0; }

  /** React to what the world did this step. */
  events(w: World) {
    const p = w.player;
    // sliding down a wall: a little bark dust from where his hands drag
    if (p.wall && !p.onGround && p.vy > 100 && this.rnd() < 0.25) this.add('dust', p.wall > 0 ? p.x + p.w : p.x, p.y + 10, -p.wall * 20, -20, 0.3, 2.5);
    for (const e of w.events) {
      switch (e.kind) {
        case 'jump': this.squash(0.2); this.puff(p.x + p.w / 2, p.y + p.h, 4, 14, 40); break;
        case 'land': {
          if ((e.n ?? 0) > 500) this.stir.add(p.x + p.w / 2, p.y + p.h, Math.min(1.2, ((e.n ?? 0) - 400) / 500));
          const hard = Math.min(1, Math.max(0, ((e.n ?? 0) - 250) / 700));
          this.squash(-0.12 - hard * 0.2); this.puff(p.x + p.w / 2, p.y + p.h, 4 + Math.round(hard * 8), 20, 60 + hard * 80);
          if (hard > 0.6) this.shake(0.12 * hard);
          break;
        }
        case 'skid': this.puff(e.x, e.y, 6, 10, 50); break;
        case 'bounce': this.squash(0.32); for (let i = 0; i < 10; i++) this.add('petal', e.x + (this.rnd() - 0.5) * 30, e.y, (this.rnd() - 0.5) * 260, -120 - this.rnd() * 220, 1 + this.rnd() * 0.6, 4 + this.rnd() * 3, '#d98a8a'); this.shake(0.08); break;
        case 'vine': this.leaves(e.x, e.y, 4, '#7d9440'); break;
        case 'unvine': this.squash(0.1); break;
        case 'hit': {
          // the weight of the blow decides how hard it lands: a light lash, a heavy one, or a finisher (never stacked:
          // several struck at once hold the world only as long as the heaviest)
          const hv = e.n ?? 0, dir = Math.sign(e.x - (p.x + p.w / 2)) || p.face;
          this.splat(e.x, e.y, [7, 11, 16][hv]); this.hitStop([0.04, 0.07, 0.09][hv]); this.shake([0.07, 0.13, 0.22][hv]);
          this.kick(dir * [2, 4, 7][hv], hv === 2 ? 3 : 1);
          if (hv) { this.chips(e.x, e.y + 8, 3 + hv * 3, dir); this.leaves(e.x, e.y, hv * 2, '#7d8a45'); }
          if (hv === 2) { this.add('ring', e.x, e.y + 14, 0, 0, 0.32, 26); this.emphasise(e.x, e.y, 0.035, 0.3); this.shakeTrees(w, e.x, 1); }
          if (hv) this.stir.add(e.x, e.y + 24, 0.5 * hv);
          break;
        }
        case 'bossHit': { const dir = Math.sign(e.x - (p.x + p.w / 2)) || p.face; this.stir.add(e.x, e.y + 40, 0.6); this.splat(e.x, e.y, 12); this.hitStop(0.06); this.shake(0.18); this.kick(dir * 4, 1); this.chips(e.x, e.y + 20, 4, dir); break; }
        case 'lash': { const hv = e.n ?? 0; if (hv === 2) this.squash(-0.1); if (e.id === 'pierce') this.streak(p.x + p.w / 2 + p.face * 40, p.y + 18, 40, p.face, 2); break; }
        case 'dash':
          this.squash(0.14); this.streak(p.x + p.w / 2, p.y + p.h * 0.5, 34, e.n ?? p.face, 4);
          if (e.id === 'ground') this.puff(e.x, e.y, 5, 16, 30);
          this.leaves(e.x, e.y - 20, 2, '#7d9440');
          break;
        case 'plunge': {
          // the ground takes the dive: a ring of ink, dust and leaves thrown out, harder for a longer drop
          const k = Math.min(1, (e.n ?? 0) / 360);
          this.squash(-0.22); this.shake(0.18 + 0.22 * k); this.hitStop(0.05 + 0.03 * k); this.kick(0, 4 + 3 * k);
          this.puff(e.x, e.y, 10 + Math.round(8 * k), 60, 90); this.leaves(e.x, e.y - 6, 4 + Math.round(4 * k), '#7d8a45');
          for (let i = 0; i < 10; i++) { const a = Math.PI + (i / 9) * Math.PI, v = 160 + this.rnd() * 200; this.add('ink', e.x, e.y - 2, Math.cos(a) * v, Math.sin(a) * v * 0.6, 0.35, 2 + this.rnd() * 2); }
          this.add('ring', e.x, e.y, 0, 0, 0.36, 40 + 40 * k);
          this.stir.add(e.x, e.y, 1.2 + k); this.shakeTrees(w, e.x, 2 + Math.round(3 * k));
          if (k > 0.5) this.emphasise(e.x, e.y - 30, 0.04, 0.35);
          break;
        }
        case 'grapple': if (e.id !== 'miss') for (let i = 0; i < 4; i++) this.add('spark', e.x, e.y, (this.rnd() - 0.5) * 120, -this.rnd() * 80, 0.25, 2.5); break;
        case 'yank': this.chips(e.x, e.y + 10, 3, 0); this.hitStop(0.03); break;
        case 'zipped': this.puff(e.x, e.y + 20, 5, 16, 40); this.squash(0.15); break;
        case 'latch': this.shake(0.2); this.puff(e.x, e.y + 40, 10, 40, 80); this.leaves(e.x, e.y, 5, '#6f7d43'); break;
        case 'wallJump': this.puff(e.x, e.y + 10, 5, 8, 60); this.squash(0.18); break;
        case 'hookRun': this.cheer = 1.2; for (let i = 0; i < 18; i++) this.add('spark', e.x + (this.rnd() - 0.5) * 60, e.y + this.rnd() * 120, (this.rnd() - 0.5) * 200, -this.rnd() * 220, 1, 3 + this.rnd() * 3); break;
        case 'perfect': { this.react('whoa', REACT.whoa);
          // an ink ring out from him, and leaves thrown wide
          this.add('ring', e.x, e.y + 10, 0, 0, 0.5, 70); this.add('ring', e.x, e.y + 10, 0, 0, 0.3, 36);
          this.leaves(e.x, e.y, 6, '#7d9440'); this.hitStop(0.05); break;
        }
        case 'parry': { this.emphasise(e.x, e.y, 0.05, 0.4);
          for (let i = 0; i < 10; i++) this.add('spark', e.x, e.y, (this.rnd() - 0.5) * 260, (this.rnd() - 0.5) * 200, 0.35, 3 + this.rnd() * 2);
          this.add('ring', e.x, e.y, 0, 0, 0.25, 18); this.hitStop(0.07); this.shake(0.1); this.kick(p.face * 3, 0); break;
        }
        case 'combo': this.add('ring', e.x, e.y + 30, 0, 0, 0.4, 34); this.react('proud', REACT.proud); this.emphasise(p.x + p.w / 2, p.y + p.h / 2, 0.06, 0.5); break;
        case 'aimed': this.streak(p.x + p.w / 2 + p.face * 20, p.y + 10, 30, p.face, 1); this.squash(-0.08); break;
        case 'thornBounce': this.squash(0.28); this.splat(e.x, e.y, 6); this.chips(e.x, e.y, 4, 0); this.hitStop(0.04); break;
        case 'drawn': for (let i = 0; i < 8; i++) this.add('spark', p.x + p.w / 2 - p.face * 10, p.y + 14, (this.rnd() - 0.5) * 90, -this.rnd() * 90, 0.45, 3); break;
        case 'block': this.add('spark', e.x, e.y, 0, -40, 0.25, 8); this.hitStop(0.03); break;
        case 'fell': this.splat(e.x, e.y, 10); this.leaves(e.x, e.y, 3, '#8a7056'); break;
        case 'hurt': this.hitStop(0.07); this.shake(0.35); this.squash(-0.15); this.leaves(p.x + p.w / 2, p.y + 10, 5); this.hurtGlow = 1; break;
        case 'stomp': this.shake(0.4); this.puff(e.x, e.y, 14, 80, 120); this.stir.add(e.x, e.y, 2); this.shakeTrees(w, e.x, 4); break;
        case 'die': this.leaves(e.x + p.w / 2, e.y + 10, 12); break;
        case 'sprout': this.leaves(e.x, e.y, 3, '#8a9a5a'); this.puff(e.x, e.y + 4, 3, 30, 20); break;
        case 'bridge': for (let i = 0; i < 6; i++) this.add('leaf', e.x + i * 12, e.y, 30 + this.rnd() * 60, -60 - this.rnd() * 60, 1.1, 4, '#7d9440'); this.shake(0.06); break;
        case 'burrow': case 'unburrow': this.puff(e.x, e.y, 10, 26, 110); for (let i = 0; i < 6; i++) this.add('ink', e.x + (this.rnd() - 0.5) * 20, e.y - 4, (this.rnd() - 0.5) * 160, -100 - this.rnd() * 160, 0.5, 2.2); break;
        case 'bark': this.squash(-0.1); this.puff(p.x + p.w / 2, p.y + p.h, 5, 20, 30); break;
        case 'unbark': for (let i = 0; i < 5; i++) this.add('leaf', p.x + p.w / 2, p.y + 20, (this.rnd() - 0.5) * 140, -80, 0.9, 3.5, '#9c8466'); break;
        case 'token': case 'chest': case 'clear': this.cheer = 1.1; break;
        case 'crumble': this.puff(e.x, e.y + 8, 4, 24, 30); for (let i = 0; i < 3; i++) this.add('ink', e.x + (this.rnd() - 0.5) * 40, e.y + 10, (this.rnd() - 0.5) * 40, 40, 0.8, 2); break;
        case 'caught': this.shake(0.45); this.hitStop(0.08); this.hurtGlow = 1; for (let i = 0; i < 8; i++) this.add('leaf', e.x + 10, e.y + 20, (this.rnd() - 0.5) * 260, -100 - this.rnd() * 160, 1.2, 4, '#6f7d43'); break;
        case 'snap': this.shake(0.5); this.hitStop(0.09); break;
        case 'gift': this.cheer = 1.2; for (let i = 0; i < 16; i++) this.add('spark', e.x + (this.rnd() - 0.5) * 30, e.y, (this.rnd() - 0.5) * 160, -this.rnd() * 200, 1, 3 + this.rnd() * 3); break;
        case 'bossFell': this.cheer = 1.6; this.shake(0.5); this.emphasise(e.x, e.y - 40, 0.1, 1.1); this.stir.add(e.x, e.y + 40, 2); this.shakeTrees(w, e.x, 5); for (let i = 0; i < 24; i++) this.add('spark', e.x + (this.rnd() - 0.5) * 120, e.y - this.rnd() * 80, (this.rnd() - 0.5) * 200, -this.rnd() * 200, 1.2, 5 + this.rnd() * 4); break;
        case 'leaf': for (let i = 0; i < 5; i++) this.add('spark', e.x, e.y, (this.rnd() - 0.5) * 120, -this.rnd() * 120, 0.5, 3); break;
        case 'lantern': this.cheer = 0.9; for (let i = 0; i < 8; i++) this.add('spark', e.x, e.y - 50, (this.rnd() - 0.5) * 60, -this.rnd() * 80, 1, 3); break;
        case 'gate': case 'tower': this.shake(0.25); this.puff(e.x + 20, e.y + 100, 12, 60, 100); break;
      }
    }
  }

  /** Advance the effects by real time (not world time: they settle during a hit-stop too). */
  update(dt: number, w: World, playing: boolean) {
    const p = w.player;
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const kd = Math.exp(-dt * 16); this.kickV.x *= kd; this.kickV.y *= kd;
    this.hurtGlow = Math.max(0, this.hurtGlow - dt * 2.2);
    // squash and stretch: a damped spring back to round
    // (in small steps: one long frame, a hidden tab or a slow machine, must not let it run away)
    for (let left = dt; left > 1e-6; left -= SQ_STEP) {
      const h = Math.min(SQ_STEP, left);
      this.sq.v += (-this.sq.s * 260 - this.sq.v * 18) * h; this.sq.s += this.sq.v * h;
    }
    if (!Number.isFinite(this.sq.s) || !Number.isFinite(this.sq.v)) { this.sq.s = 0; this.sq.v = 0; }
    this.sq.s = Math.max(-0.5, Math.min(0.5, this.sq.s));
    const air = !p.onGround && !p.climbing;
    const stretch = this.sq.s + (air && !p.swing ? Math.max(-0.08, Math.min(0.1, -p.vy / 6000)) : 0);
    // idle: standing still on the ground, doing nothing
    const still = playing && p.onGround && Math.abs(p.vx) < 2 && p.lashT === 0 && p.slingT > 0.5 && !p.swing;
    if (still) this.idle += dt;
    else { if (this.idle > 14) { this.wake = 0.6; this.add('z', p.x + p.w, p.y - 18, 0, -40, 0.7, 14, '!'); } this.idle = 0; }
    this.wake = Math.max(0, this.wake - dt);
    const breath = still ? Math.sin(this.idle * 2.4) * 0.02 : 0;
    const asleep = this.idle > 14;
    // looking about: after a few seconds still he glances behind him now and then
    const lookPhase = this.idle > 3 && !asleep ? Math.floor((this.idle - 3) / 1.6) % 3 : 0;
    // a butterfly drifts in to bother him while he waits, and leaves when he sleeps or moves
    let fly: Look['fly'] = null;
    if (this.idle > 6 && !asleep) {
      const k = this.idle - 6, cx = p.x + p.w / 2, cy = p.y - 10;
      fly = { x: cx + Math.sin(k * 1.3) * 34 + (k < 1 ? (1 - k) * 160 : 0), y: cy - 16 + Math.sin(k * 2.7) * 12 - (k < 1 ? (1 - k) * 80 : 0), flap: k * 22 };
    }
    this.cheer = Math.max(0, this.cheer - dt);
    this.reactT = Math.max(0, this.reactT - dt);
    this.stir.step(dt); this.focus.t += dt;
    if (this.reactT === 0) this.reactKind = null;
    // ready: standing near a creep or a boss that is up, he sets his feet and brings his hands up (and does not doze)
    const cx = p.x + p.w / 2;
    const foeNear = w.foes.some((f) => f.deadT === 0 && Math.abs(f.x + f.w / 2 - cx) < REACT.ready && Math.abs(f.y - p.y) < 160)
      || (!!w.boss && w.boss.state !== 'fallen' && Math.abs(w.boss.x + w.boss.w / 2 - cx) < REACT.ready * 1.6);
    const ready = playing && foeNear && p.onGround && Math.abs(p.vx) < 30 && !p.atk;
    if (ready) this.idle = Math.min(this.idle, 2.9);
    this.look = {
      sx: 1 - stretch * 0.6, sy: 1 + stretch + breath - (asleep ? 0.08 : 0) - (this.wake > 0 ? -0.06 : 0),
      idle: this.idle, face: lookPhase === 1 ? (-p.face as 1 | -1) : fly ? (fly.x > p.x + p.w / 2 ? 1 : -1) : 0, asleep,
      gentle: !this.prefs.flash, fly, cheer: this.cheer, react: this.reactKind ?? (ready ? 'ready' : null),
    };
    if (asleep && playing) { this.trail += dt; if (this.trail > 1.1) { this.trail = 0; this.add('z', p.x + p.w / 2 + 10, p.y - 4, 18, -26, 2, 10 + this.rnd() * 4, 'z'); } }
    // leaves shed as he runs flat out, and drip from him when he is badly hurt
    if (playing && p.onGround && Math.abs(p.vx) > w.stats.runMax * 0.9) { this.trail += dt; if (this.trail > 0.22) { this.trail = 0; this.add('leaf', p.x + p.w / 2 - p.face * 8, p.y + 14, -p.face * 30, -20, 0.9, 3.5, '#7d9440'); } }
    const low = p.hp <= Math.max(1, Math.floor(w.stats.hearts / 3));
    if (playing && low) { this.drip += dt; if (this.drip > 0.9) { this.drip = 0; this.add('leaf', p.x + p.w / 2 + (this.rnd() - 0.5) * 14, p.y + 6, (this.rnd() - 0.5) * 30, 10, 2.2, 4, '#9a8a4a'); } }
    // the bits themselves
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.t += dt;
      if (b.t >= b.life) { this.bits.splice(i, 1); this.free.push(b); continue; }
      if (b.kind === 'leaf' || b.kind === 'petal') { b.vy = Math.min(70, b.vy + 260 * dt); b.vx *= Math.exp(-2 * dt); b.x += Math.sin(b.t * 5 + b.a) * 30 * dt; }
      else if (b.kind === 'dust') { b.vx *= Math.exp(-6 * dt); b.vy *= Math.exp(-5 * dt); }
      else if (b.kind === 'ink') b.vy += 900 * dt;
      else if (b.kind === 'spark') { b.vy += 120 * dt; b.vx *= Math.exp(-2 * dt); }
      else if (b.kind === 'chip') { b.vy += 1100 * dt; b.vx *= Math.exp(-1.5 * dt); }
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt;
    }
  }

  /** How far to throw the camera this frame. */
  offset(t: number): { x: number; y: number } {
    const k = this.trauma * this.trauma * this.prefs.shake * 14, kx = this.kickV.x * this.prefs.shake, ky = this.kickV.y * this.prefs.shake;
    if (k < 0.05) return { x: kx, y: ky };
    return { x: Math.sin(t * 61.3) * k + Math.sin(t * 23.1) * k * 0.5 + kx, y: Math.cos(t * 53.7) * k * 0.8 + ky };
  }

  /** The bits, in world space (the caller has the camera applied). */
  draw(ctx: C) {
    for (const b of this.bits) {
      const k = 1 - b.t / b.life;
      ctx.save(); ctx.translate(b.x, b.y);
      switch (b.kind) {
        case 'dust':
          ctx.globalAlpha = 0.45 * k; ctx.fillStyle = '#cdb994'; ctx.beginPath(); ctx.arc(0, 0, b.size * (1.4 - k * 0.6), 0, 6.28); ctx.fill();
          ctx.globalAlpha = 0.25 * k; ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke(); break;
        case 'leaf': case 'petal':
          ctx.globalAlpha = Math.min(1, k * 2); ctx.rotate(b.a); ctx.fillStyle = b.tint; ctx.beginPath(); ctx.ellipse(0, 0, b.size, b.size * 0.42, 0, 0, 6.28); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke(); ctx.beginPath(); ctx.moveTo(-b.size, 0); ctx.lineTo(b.size, 0); ctx.stroke(); break;
        case 'ink':
          ctx.globalAlpha = k; ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, b.size * k + 0.5, 0, 6.28); ctx.fill(); break;
        case 'spark':
          ctx.globalAlpha = k; ctx.strokeStyle = '#c9a23a'; ctx.lineWidth = 1.2; ctx.rotate(b.a);
          ctx.beginPath(); ctx.moveTo(-b.size, 0); ctx.lineTo(b.size, 0); ctx.moveTo(0, -b.size); ctx.lineTo(0, b.size); ctx.stroke(); break;
        case 'chip':
          ctx.globalAlpha = Math.min(1, k * 2); ctx.rotate(b.a); ctx.fillStyle = b.tint; ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
          ctx.beginPath(); ctx.moveTo(-b.size, -b.size * 0.4); ctx.lineTo(b.size, -b.size * 0.2); ctx.lineTo(b.size * 0.6, b.size * 0.5); ctx.lineTo(-b.size * 0.8, b.size * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
        case 'streak': {
          // a dry-brush stroke: thick at the head, thinning behind
          const d = b.tint === '-1' ? -1 : 1, L = b.size * (0.6 + 0.4 * k);
          ctx.globalAlpha = 0.55 * k; ctx.strokeStyle = INK; ctx.lineCap = 'round';
          for (let i = 0; i < 3; i++) { ctx.lineWidth = 2.2 - i * 0.6; ctx.beginPath(); ctx.moveTo(0, i * 1.6 - 1.6); ctx.lineTo(-d * L * (1 - i * 0.2), i * 1.6 - 1.6); ctx.stroke(); }
          break;
        }
        case 'ring':
          ctx.globalAlpha = 0.6 * k; ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * k + 0.4;
          ctx.beginPath(); ctx.ellipse(0, 0, b.size * (1.2 - k * 0.7) + 6, (b.size * (1.2 - k * 0.7) + 6) * 0.32, 0, 0, 6.28); ctx.stroke(); break;
        case 'z':
          ctx.globalAlpha = Math.min(1, k * 1.5); ctx.fillStyle = b.tint === '!' ? '#a3201f' : INK; ctx.font = `italic 600 ${b.size}px Palatino, Georgia, serif`; ctx.textAlign = 'center';
          ctx.fillText(b.tint, 0, 0); break;
      }
      ctx.restore();
    }
    const f = this.look.fly;
    if (f) butterfly(ctx, f.x, f.y, f.flap);
  }
}

function butterfly(ctx: C, x: number, y: number, flap: number) {
  const o = Math.abs(Math.sin(flap)) * 0.8 + 0.2;
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = INK; ctx.lineWidth = 0.7; ctx.fillStyle = '#e0b84a';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(s * 4 * o, -2, 4.5 * o, 3.4, s * 0.4, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(s * 3 * o, 2.5, 3 * o, 2.2, -s * 0.3, 0, 6.28); ctx.fill(); ctx.stroke();
  }
  ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 4); ctx.stroke();
  ctx.restore();
}
