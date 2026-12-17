import { describe, it, expect } from 'vitest';
import { step, type Input, type World } from '../src/sprig/world';
import { newSave, statsOf } from '../src/sprig/rpg';
import { prologueWorld, Prologue, PRO, BRIDGE } from '../src/sprig/prologue';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const keys = { move: '← / →', jump: 'Space', root: 'F' };

/** Step the world and the director together, as the game does. */
function tick(w: World, run: Prologue, inp: Input) {
  step(w, inp, DT); run.events(w); run.update(w, DT);
}

/**
 * A player who knows the way: runs right, jumps the hop and the gaps, and at the ravine jumps, plants the seed at the
 * top of the jump, lands on it and jumps again. useSeed = false tries the ravine with a plain jump.
 */
function playThrough(useSeed = true, secs = 40, useKnot = false) {
  const w = prologueWorld(statsOf(newSave())), run = new Prologue(keys);
  run.wake();
  let seeded = false, onSeed = false, t = 0;
  const [r0] = PRO.ravine;
  for (; t < secs && !w.exitTo; t += DT) {
    const p = w.player, front = p.x + p.w, inp: Input = { ...none, right: true };
    // jump at the lip of a gap, or at a step up ahead
    const feet = p.y + p.h, tops = [...w.solids.filter((q) => q.kind === 'ground'), ...w.crumbles.filter((k) => k.t < 0)];
    const under = (x: number) => tops.some((q) => x >= q.x && x <= q.x + q.w && q.y >= feet - 2 && q.y <= feet + 40);
    const wall = w.solids.some((q) => q.kind === 'ground' && q.x >= front - 2 && q.x - front < 22 && q.y < feet - 4);
    // a bramble across the path: whip it (a press at a time)
    const bramble = w.gates.some((g) => !g.broken && g.x >= front - 4 && g.x - front < 60);
    if (bramble) { inp.right = false; inp.lash = !w.held.lash; }
    else if (p.onGround && (wall || !under(front + 12))) inp.jump = true;
    // the knot over the ravine: jump at the lip, throw the grapple near the top, hold, and let go past the bottom of the swing
    if (useKnot) {
      if (p.swing) { inp.grapple = true; inp.jump = false; if (p.swing.ang > 0.5 && p.swing.av > 0) inp.grapple = false; }
      else if (!p.onGround && p.x > r0 - 200 && p.x < r0 + 60 && !p.hook) inp.grapple = !w.held.grapple;
    }
    if (!p.onGround && p.vy < 0 && !p.swing) inp.jump = true; // hold for full height (not on a swing: jump lets go)
    if (useSeed && !seeded && w.stats.seeds && !p.onGround && p.x > r0 - 40 && p.vy > -60) { inp.root = true; seeded = true; }
    if (seeded && !onSeed && p.onGround && p.x > r0 && p.x < PRO.ravine[1]) { inp.jump = true; onSeed = true; }
    tick(w, run, inp);
  }
  return { w, run, t };
}

describe('the prologue', () => {
  it('can be run through in about a minute: the seed is found, the ravine crossed, and it ends at the edge of the wood', () => {
    const { w, run, t } = playThrough(true);
    expect(w.gift!.got).toBe(true);
    expect(w.exitTo).toEqual({ to: 'green', entry: 'start' });
    expect(run.done).toBe(true);
    expect(t).toBeLessThan(40);
    expect(w.chase!.gone).toBe(true);
    expect(w.chase!.caught).toBe(0);
    expect(t).toBeGreaterThan(15);
  });

  it('the Root Whip is needed for the bramble, and the first levy stands before it', () => {
    const w = prologueWorld(statsOf(newSave()));
    expect(w.gates[0]).toMatchObject({ x: PRO.bramble, broken: false });
    expect(w.foes[0].kind).toBe('levy');
    expect(w.foes[0].x).toBeLessThan(PRO.bramble);
  });

  it('the ravine can also be swung across on the hunters’ hook-knot with the grapple, before the vine is learned', () => {
    const { w } = playThrough(false, 45, true);
    expect(w.stats.vine).toBe(false);
    expect(w.anchors.some((a) => a.free)).toBe(true);
    expect(w.exitTo).toEqual({ to: 'green', entry: 'start' });
  });

  it('a plain jump falls short at the ravine: the seed (or the knot) is needed', () => {
    const { w } = playThrough(false, 30);
    expect(w.exitTo).toBeNull();
    expect(w.player.x).toBeLessThan(PRO.ravine[1]);
  });

  it('begins with none of the roots learned later, whatever the save', () => {
    const s = newSave(); s.bosses.push('gnarl', 'pincushion', 'burrow', 'wight', 'vine');
    const w = prologueWorld(statsOf(s));
    expect([w.stats.vine, w.stats.seeds, w.stats.burrow, w.stats.bark, w.stats.bridge]).toEqual([false, false, false, false, false]);
  });

  it('the hound catches a dawdler, but only shakes him loose a way back: no hearts lost, never a death', () => {
    const w = prologueWorld(statsOf(newSave())), run = new Prologue(keys);
    run.wake();
    for (let t = 0; t < 3; t += DT) tick(w, run, { ...none, right: true });
    expect(w.chase!.on).toBe(true);
    for (let t = 0; t < 12; t += DT) tick(w, run, none);
    expect(w.chase!.caught).toBeGreaterThan(0);
    expect(w.state).toBe('play');
    expect(w.player.hp).toBe(w.stats.hearts);
    expect(w.chase!.x).toBeLessThan(w.player.x);
  });

  it('the bridge planks fall once trodden on, and are laid again if he falls through and is put back', () => {
    const w = prologueWorld(statsOf(newSave())), run = new Prologue(keys);
    run.wake();
    const k = w.crumbles.find((c) => c.x >= BRIDGE[0])!;
    w.player.x = k.x + 4; w.player.y = k.y - w.player.h; w.player.vy = 0;
    for (let t = 0; t < 1.5; t += DT) tick(w, run, none);
    expect(w.player.x).toBeLessThan(BRIDGE[0]); // fell through, put back on the near bank
    for (let t = 0; t < 1; t += DT) tick(w, run, none);
    expect(w.crumbles.filter((c) => c.x >= BRIDGE[0] && c.x < BRIDGE[1]).length).toBe(10);
    expect(w.crumbles.every((c) => c.t < 0)).toBe(true);
  });
});
