// The training yard behind Hollow Green: dummies to practise on (a post, an armoured one, a light one to launch and
// one that paces), a slow bramble tower to practise parries and perfect dodges against, and knots to swing from.
// Nothing here can hurt Sprig for long or be lost; the yard keeps count of damage per second, the longest chain, the
// combinations landed and the last few buttons pressed, and a short list of drills. Backspace sets it all back.

import { blankWorld, makeFoe, makeTurret, type World, type Foe } from './world';
import type { Stats } from './rpg';
import { COMBOS } from './style';

export const YARD = { width: 2700, G: 600, window: 5, history: 10 };
const G = YARD.G;
const ground = (x0: number, x1: number, top: number) => ({ kind: 'ground' as const, x: x0, y: top, w: x1 - x0, h: 920 - top });
const ledge = (x: number, y: number, w: number) => ({ kind: 'ledge' as const, x, y, w, h: 14 });

/** The dummies, where they stand, and what each is for. */
export const DUMMIES: { kind: Foe['kind']; dummy: NonNullable<Foe['dummy']>; x: number; span?: [number, number]; label: string }[] = [
  { kind: 'levy', dummy: 'post', x: 560, label: 'a post: chains and combinations' },
  { kind: 'pincushion', dummy: 'armour', x: 840, label: 'armoured: its shield turns to face you (go over it, or hit hard)' },
  { kind: 'runner', dummy: 'launch', x: 1120, label: 'light: launch it and follow it up' },
  { kind: 'hound', dummy: 'mover', x: 1420, span: [1330, 1760], label: 'a mover: catch it' },
];
export const TOWER_X = 2560;
export const KNOTS = [{ x: 1980, y: G - 250 }, { x: 2200, y: G - 270 }];

export function yardWorld(stats: Stats): World {
  const w = blankWorld(stats, 'green', 'green', YARD.width, { x: 260, y: G - stats.body.h });
  w.solids.push(ground(-200, 1900, G), ground(2300, YARD.width + 200, G), ledge(700, G - 140, 120), ledge(1240, G - 170, 110));
  // the gap under the knots: swing it, or fall and come back up the steps
  w.solids.push(ground(1900, 2300, G + 80), ledge(2100, G - 20, 60));
  DUMMIES.forEach((d, i) => {
    const [a, b] = d.span ?? [d.x - 60, d.x + 60];
    const f = makeFoe(9000 + i, d.kind, d.x, G, a, b);
    f.dummy = d.dummy; f.hp = 9999; f.dir = -1;
    w.foes.push(f);
  });
  w.turrets.push(makeTurret(9100, 'bramble', TOWER_X, G));
  for (const k of KNOTS) w.anchors.push({ x: k.x, y: k.y, free: true });
  w.exits.push({ x: -200, y: 300, w: 30, h: 320, to: 'green', entry: 'start', label: 'back to Hollow Green' });
  w.decor.push(
    { kind: 'sign', x: 120, y: G, text: ['← Hollow Green'] },
    { kind: 'sign', x: 2430, y: G, text: ['parry the thorns', 'or dodge them late'] },
    { kind: 'tree', x: 40, y: G, h: 1.1 }, { kind: 'tree', x: 1850, y: G, h: 0.9 },
  );
  w.player.face = 1;
  return w;
}

/** A drill: something to do in the yard, and whether it is done. */
export interface Drill { id: string; text: string; done: boolean }
const DRILLS: [string, string][] = [
  ['chain', 'Land a three-hit chain on the post'],
  ['armour', 'Get a blow past the armoured dummy’s shield'],
  ['juggle', 'Launch the light dummy and hit it again in the air'],
  ['combo', 'Land any named combination'],
  ['perfect', 'Perfect-dodge a thorn three times'],
  ['parry', 'Parry a thorn back at the tower three times'],
  ['swing', 'Swing from a knot across the gap'],
];

/** What the yard keeps count of. Fed the world's events each step; pure, so it can be tested. */
export class YardLog {
  hits: { t: number; v: number }[] = [];
  t = 0;
  total = 0;
  best = 0;
  chain = 0;
  bestChain = 0;
  combos: string[] = [];
  perfect = 0;
  parry = 0;
  presses: string[] = [];
  drills: Drill[] = DRILLS.map(([id, text]) => ({ id, text, done: false }));
  private hp = new Map<number, number>();

  /** Read one step's happenings. */
  observe(w: World, dt: number) {
    this.t += dt;
    // damage: what the dummies lost this step (they never fall, so this is every blow that landed)
    for (const f of w.foes) {
      if (!f.dummy) continue;
      const was = this.hp.get(f.id) ?? f.hp, lost = was - f.hp;
      if (lost > 0) {
        this.hits.push({ t: this.t, v: lost }); this.total += lost;
        if (f.dummy === 'armour') this.tick('armour');
        if (f.dummy === 'launch' && !f.onGround && (f.juggle ?? 0) >= 1 && this.hits.length > 1) this.tick('juggle');
      }
      this.hp.set(f.id, f.hp);
    }
    this.hits = this.hits.filter((h) => this.t - h.t <= YARD.window);
    this.best = Math.max(this.best, this.dps());
    for (const e of w.events) {
      if (e.kind === 'chain') { this.chain = e.n ?? 0; this.bestChain = Math.max(this.bestChain, this.chain); if ((e.n ?? 0) >= 3) this.tick('chain'); }
      else if (e.kind === 'combo' && e.id) { this.combos.unshift(COMBOS.find((c) => c.id === e.id)?.name ?? e.id); this.combos.length = Math.min(this.combos.length, 6); this.tick('combo'); }
      else if (e.kind === 'perfect') { if (++this.perfect >= 3) this.tick('perfect'); }
      else if (e.kind === 'parry') { if (++this.parry >= 3) this.tick('parry'); }
    }
    // the swing: hanging from a knot, out over the gap
    const p = w.player;
    if (p.swing && p.x > 1920 && p.x < 2280) this.tick('swing');
  }
  /** Damage per second, over the last few seconds. */
  dps() { return this.hits.reduce((s, h) => s + h.v, 0) / YARD.window; }
  /** A button pressed, for the input history. */
  press(label: string) { this.presses.unshift(label); this.presses.length = Math.min(this.presses.length, YARD.history); }
  private tick(id: string) { const d = this.drills.find((x) => x.id === id); if (d) d.done = true; }
}
