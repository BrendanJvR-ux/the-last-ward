import { describe, it, expect } from 'vitest';
import { newWorld, step, P, ARENA, arenaWalls, type Input, type World } from '../src/sprig/world';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const run = (w: World, secs: number, inp: Partial<Input> = {}) => { for (let t = 0; t < secs; t += DT) step(w, { ...none, ...inp }, DT); };
/** Sprig stepping into the arena, with nothing else on the stage. */
function arena() {
  const w = newWorld(); w.foes = [];
  w.player.x = ARENA.x0 + 60; w.player.y = ARENA.floor - w.player.h;
  run(w, 0.05);
  w.player.hp = 99; // (the lantern before the arena refills hearts as he passes it)
  return w;
}

describe('the Hunt-Master', () => {
  it('waits until Sprig steps into the arena, then the bramble walls close', () => {
    const w = newWorld(); w.foes = [];
    expect(w.boss!.state).toBe('asleep');
    expect(arenaWalls(w.boss!)).toHaveLength(0);
    w.player.x = ARENA.x0 + 60; w.player.y = ARENA.floor - w.player.h; run(w, 0.05);
    expect(w.boss!.state).toBe('stalk');
    expect(arenaWalls(w.boss!)).toHaveLength(2);
    expect(w.events.length >= 0).toBe(true);
  });

  it('works through his round: spears, a leap with shockwaves, the horn and its dogs, then winded', () => {
    const w = arena();
    const seen = new Set<string>(); let spears = 0, waves = 0, dogs = 0;
    for (let t = 0; t < 14; t += DT) {
      step(w, none, DT);
      seen.add(w.boss!.state);
      spears = Math.max(spears, w.foeShots.filter((l) => l.kind === 'spear').length);
      waves = Math.max(waves, w.waves.length);
      dogs = Math.max(dogs, w.foes.filter((f) => f.kind === 'hound').length);
    }
    for (const s of ['stalk', 'spear', 'leap', 'horn', 'winded']) expect(seen.has(s)).toBe(true);
    expect(spears).toBeGreaterThan(0);
    expect(waves).toBeGreaterThan(0); // two, unless he lands against a wall
    expect(dogs).toBe(P.hunt.dogs);
  });

  it('takes double damage while winding the horn or winded', () => {
    const w = arena();
    const b = w.boss!;
    const hitOnce = () => {
      w.player.x = b.x - w.player.w - 10; w.player.y = ARENA.floor - w.player.h; w.player.face = 1; w.player.lashCd = 0; w.player.lashT = 0;
      // the same blow each time: a fresh Root Lash, not the next in a chain
      w.player.atk = null; w.player.comboWin = 0; w.player.chain = -1;
      const hp = b.hp; run(w, 0.02, { lash: true }); run(w, 0.25); return hp - b.hp;
    };
    b.state = 'stalk'; b.t = 0;
    const plain = hitOnce();
    b.state = 'winded'; b.t = 0;
    const weak = hitOnce();
    expect(plain).toBeGreaterThan(0);
    expect(weak).toBe(plain * P.hunt.weakMul);
  });

  it('when he falls the walls open, leaves spill out and the gate lets Sprig through', () => {
    const w = arena();
    const b = w.boss!;
    b.hp = 1; b.state = 'winded'; b.t = 0;
    const leaves = w.leaves.length;
    w.player.x = b.x - w.player.w - 10; w.player.face = 1;
    run(w, 0.02, { lash: true }); run(w, 0.3);
    expect(b.state).toBe('fallen');
    expect(arenaWalls(b)).toHaveLength(0);
    expect(w.leaves.length).toBe(leaves + P.hunt.leaves);
    w.player.x = w.goal.x + 10; w.player.y = w.goal.y + 40; step(w, none, DT);
    expect(w.state).toBe('clear');
  });

  it('the gate stays shut while he stands', () => {
    const w = arena();
    w.player.x = w.goal.x + 10; w.player.y = w.goal.y + 40; step(w, none, DT);
    expect(w.state).toBe('play');
  });

  it('losing the fight starts it over from the lantern before the arena', () => {
    const w = arena();
    run(w, 1);
    w.boss!.hp = 5;
    w.player.hp = 1; w.player.invuln = 0;
    w.player.y = w.height + 300; step(w, none, DT); // a fall counts as a loss
    expect(w.boss!.state).toBe('asleep');
    expect(w.boss!.hp).toBe(P.hunt.hp);
    expect(w.foes.filter((f) => f.kind === 'hound')).toHaveLength(0);
  });
});
