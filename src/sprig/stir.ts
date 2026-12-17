// The ground answering a fight: grass that parts around Sprig as he runs through it and is flattened, then springs
// back, by blows, shockwaves and landings. Presentation only; the blades are drawn by draw.ts from bendAt().

import type { World, Player } from './world';
import { lifeOf } from './ambient';

export interface Pulse { x: number; y: number; power: number; t: number }

export const STIR = {
  /** how far a pulse reaches (px), how long it lasts (s), and how far a blade bends at most (px at its tip) */
  reach: 110, life: 1.2, bend: 12,
  /** the springing back: how fast it rocks, and how fast it settles */
  rock: 11, settle: 3.2,
  /** how close (px) he must be to part the grass, and how far it leans from him at a run */
  part: 26, lean: 7,
  /** the most pulses kept at once */
  max: 24,
};

/** Which grass the level has, if any (stone, salt pans and rooms have none). */
export function grassy(w: World): boolean {
  const f = lifeOf(w.theme).fringe;
  return f === 'grass' || f === 'fern' || f === 'reed';
}

export class Stir {
  pulses: Pulse[] = [];
  /** A push outward from (x, y): power 1 is a heavy blow, 2 a shockwave. */
  add(x: number, y: number, power: number) {
    this.pulses.push({ x, y, power, t: 0 });
    if (this.pulses.length > STIR.max) this.pulses.shift();
  }
  step(dt: number) {
    for (const p of this.pulses) p.t += dt;
    this.pulses = this.pulses.filter((p) => p.t < STIR.life);
  }
  /** How far (px, + to the right) the tip of a blade rooted at (x, y) leans now. */
  bendAt(x: number, y: number, me?: Player): number {
    let b = 0;
    for (const p of this.pulses) {
      const dx = x - p.x, dy = Math.abs(y - p.y);
      if (dy > 80 || Math.abs(dx) > STIR.reach) continue;
      const near = 1 - Math.abs(dx) / STIR.reach;
      // out from the blow, then rocking back and settling
      const rock = Math.cos(p.t * STIR.rock) * Math.exp(-p.t * STIR.settle);
      b += Math.sign(dx || 1) * p.power * near * rock * STIR.bend;
    }
    if (me && me.onGround) {
      const cx = me.x + me.w / 2, dx = x - cx;
      if (Math.abs(dx) < STIR.part && Math.abs(me.y + me.h - y) < 6) {
        const k = 1 - Math.abs(dx) / STIR.part;
        // the blades he stands among lean away from him, and with him when he runs
        b += Math.sign(dx || 1) * k * STIR.lean * 0.6 + Math.max(-1, Math.min(1, me.vx / 300)) * k * STIR.lean;
      }
    }
    return Math.max(-STIR.bend * 1.4, Math.min(STIR.bend * 1.4, b));
  }
}
