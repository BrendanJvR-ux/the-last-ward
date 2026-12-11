import { describe, it, expect } from 'vitest';
import { step, type Input, type World } from '../src/sprig/world';
import { enterArea } from '../src/sprig/areas';
import { newSave, statsOf } from '../src/sprig/rpg';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const left: Input = { ...none, left: true };
const run = (w: World, secs: number, inp = none) => { for (let t = 0; t < secs; t += DT) step(w, inp, DT); };

/** The Old Wood, come into from Hollow Green at its east end, with its creeps cleared away. */
function wood() {
  const w = enterArea(statsOf(newSave()), 'wood', 'east', newSave());
  w.foes = [];
  return w;
}

describe('Sprig: falling into a pit', () => {
  it('walking off the edge into the Old Wood pit costs a heart and puts him back beside it, not at the far end', () => {
    const w = wood();
    w.player.x = 900; w.player.y = 620 - w.player.h; w.player.onGround = true;
    const hearts = w.player.hp;
    run(w, 0.1);
    for (let t = 0; t < 3 && w.player.y < 640; t += DT) step(w, left, DT);
    run(w, 1);
    expect(w.deaths).toBe(0);
    expect(w.player.hp).toBe(hearts - w.hurt);
    expect(w.player.x).toBeGreaterThan(860);
    expect(w.player.x).toBeLessThan(1100);
    expect(w.player.y).toBeLessThan(w.height);
  });

  it('a fall on his last heart is a death, back to where he came in', () => {
    const w = wood();
    w.player.x = 780; w.player.y = 700; w.player.hp = 1; w.player.safe = { x: 900, y: 580 };
    run(w, 0.5);
    expect(w.deaths).toBe(1);
    expect(w.player.x).toBe(w.spawn.x);
  });

  it('lanterns light in a level walked east to west, so a death goes back to the lantern, not the entrance', () => {
    const w = wood();
    const lantern = w.checkpoints[0];
    expect(lantern.x).toBeLessThan(w.from);
    w.player.x = lantern.x + 40; w.player.y = lantern.y - w.player.h; w.player.onGround = true;
    run(w, 0.1, left);
    expect(lantern.lit).toBe(true);
    expect(w.spawn.x).toBe(lantern.x - 10);
  });
});
