// How tense the moment is, for the music: chased, in a boss fight, down to the last heart, a creep near, or
// exploring. Pure; the hold keeps "danger" from flickering when a creep wanders in and out of range.
import type { Intensity } from '../audio';
import type { World } from './world';

export const MOOD = { near: 420, hold: 2.5 };

export class MoodTracker {
  private danger = 0;
  current: Intensity = 'explore';

  update(w: World, dt: number): Intensity {
    const p = w.player, cx = p.x + p.w / 2;
    const close = w.foes.some((f) => f.deadT === 0 && !f.asleep && Math.abs(f.x + f.w / 2 - cx) < MOOD.near)
      || w.foeShots.some((s) => Math.abs(s.x - cx) < MOOD.near * 0.7)
      || w.turrets.some((t) => t.hp > 0 && Math.abs(t.x - cx) < MOOD.near * 0.8);
    this.danger = close ? MOOD.hold : Math.max(0, this.danger - dt);
    const b = w.boss;
    this.current =
      w.chase && w.chase.on && !w.chase.gone ? 'chase'
        : b && b.closed && b.state !== 'fallen' ? 'boss'
          : p.hp <= 1 && w.stats.hearts > 1 && w.state === 'play' ? 'low'
            : this.danger > 0 ? 'danger'
              : 'explore';
    return this.current;
  }
}
