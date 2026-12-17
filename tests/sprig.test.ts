import { describe, it, expect } from 'vitest';
import { newWorld, step, P, ARENA, type World, type Input } from '../src/sprig/world';
import { botInput } from './sprig-bot';

const none: Input = { left: false, right: false, jump: false, lash: false };
const DT = 1 / 120;
const run = (w: World, secs: number, inp: Partial<Input> = {}) => { for (let t = 0; t < secs; t += DT) step(w, { ...none, ...inp }, DT); };
/** A world with no foes, so movement can be watched alone. */
const quiet = () => { const w = newWorld(); w.foes = []; w.boss = null; return w; };

describe('Sprig: moving', () => {
  it('falls onto the ground and stands there', () => {
    const w = quiet();
    run(w, 1);
    expect(w.player.onGround).toBe(true);
    expect(w.player.y + w.player.h).toBeCloseTo(600, 0);
  });

  it('runs up to full speed, and a held jump goes higher than a tap', () => {
    const w = quiet(); run(w, 0.5);
    run(w, 0.6, { right: true });
    expect(w.player.vx).toBeCloseTo(P.runMax, 0);
    const peak = (hold: number) => {
      const v = quiet(); run(v, 0.5);
      let top = v.player.y;
      for (let t = 0; t < 1; t += DT) { step(v, { ...none, jump: t < hold }, DT); top = Math.min(top, v.player.y); }
      return v.player.y - top + 0 * top;
    };
    expect(peak(0.5)).toBeGreaterThan(peak(0.03) * 1.6);
  });

  it('can still jump just after running off an edge, but not long after', () => {
    const late = (delay: number) => {
      const w = quiet();
      w.player.x = 860; w.player.y = 600 - w.player.h; w.player.onGround = true;
      // run off the edge of the first ground (it ends at x = 900)
      let left = -1;
      for (let t = 0; t < 1; t += DT) {
        const off = w.player.x > 900;
        if (off && left < 0) left = t;
        const press = left >= 0 && t >= left + delay && t < left + delay + 0.05;
        step(w, { ...none, right: true, jump: press }, DT);
        if (w.events.some((e) => e.kind === 'wallJump')) return false; // off the far wall of the gap: not a late jump from the edge
        if (w.player.vy < -P.jumpV * 0.5) return true;
        if (left >= 0 && w.player.onGround) return false; // landed below: a jump from here is not a late one
      }
      return false;
    };
    expect(late(0.05)).toBe(true);
    expect(late(0.3)).toBe(false);
  });

  it('cannot walk through a raised block, and can land on a ledge from below', () => {
    const w = quiet();
    w.player.x = 2150; w.player.y = 540 - w.player.h; run(w, 0.2);
    run(w, 1.5, { right: true });
    expect(w.player.x + w.player.w).toBeLessThanOrEqual(2250.01); // the stone at x 2250
    const v = quiet();
    v.player.x = 1230; v.player.y = 600 - v.player.h; run(v, 0.2);
    run(v, 0.15, { jump: true }); run(v, 1, { jump: true });
    expect(v.player.onGround).toBe(true);
    expect(v.player.y + v.player.h).toBeCloseTo(480, 0); // stood on the ledge at y 480
  });

  it('rides the drifting raft', () => {
    const w = quiet();
    const m = w.movers[0];
    w.player.x = m.x + 40; w.player.y = m.y - w.player.h - 1; run(w, 0.2);
    expect(w.player.riding).toBe(m);
    const before = w.player.x - m.x;
    run(w, 1);
    expect(w.player.x - m.x).toBeCloseTo(before, 0);
  });
});

describe('Sprig: fighting', () => {
  it('two lashes bring down a Fen Levy; it pays nothing but falls away', () => {
    const w = newWorld();
    const f = w.foes[0];
    w.foes = [f];
    w.player.x = f.x - 60; w.player.y = 600 - w.player.h; w.player.face = 1; run(w, 0.1);
    f.vx = 0; f.minX = f.x - 1; f.maxX = f.x + f.w + 1;
    for (let k = 0; k < 2; k++) { run(w, 0.05, { lash: true }); run(w, 0.45); w.player.x = f.x - 60; }
    expect(f.hp).toBeLessThanOrEqual(0);
    run(w, 1.2);
    expect(w.foes).toHaveLength(0);
  });

  it('running into a foe does no harm', () => {
    const w = newWorld();
    const f = w.foes[0]; w.foes = [f];
    w.player.x = f.x - w.player.w + 4; w.player.y = f.y + f.h - w.player.h;
    run(w, 0.5, { right: true });
    expect(w.player.hp).toBe(P.hp);
    expect(w.events.some((e) => e.kind === 'hurt')).toBe(false);
  });

  it('a thrown lance costs a heart, knocks you back and gives a moment of grace', () => {
    const w = newWorld(); w.foes = [];
    const p = w.player;
    w.foeShots.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, vx: -200, vy: 0, t: 0 });
    step(w, none, DT);
    expect(p.hp).toBe(P.hp - 1);
    expect(p.invuln).toBeGreaterThan(0);
    w.foeShots.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, vx: -200, vy: 0, t: 0 });
    step(w, none, DT);
    expect(p.hp).toBe(P.hp - 1); // no second hit while flashing
  });

  it('a fall into a pit costs a heart and puts you back on the ground you fell from', () => {
    const w = quiet();
    w.player.x = 2010; w.player.y = 540 - w.player.h; run(w, 0.2); // past the first lantern, standing on firm ground
    const safe = w.player.safe!;
    w.player.x = 2700; w.player.y = 300; w.player.vy = 0; // over the long gap, raft elsewhere
    w.movers = [];
    run(w, 2);
    expect(w.deaths).toBe(0);
    expect(w.player.hp).toBe(P.hp - w.hurt);
    expect(w.player.x).toBe(safe.x);
  });

  it('a fall on the last heart sends you back to the last lit lantern', () => {
    const w = quiet();
    w.player.x = 2010; w.player.y = 540 - w.player.h; run(w, 0.2); // past the first lantern
    expect(w.checkpoints[0].lit).toBe(true);
    w.player.x = 2700; w.player.y = 300; w.player.vy = 0; w.player.hp = 1;
    w.movers = [];
    run(w, 2);
    expect(w.deaths).toBe(1);
    expect(Math.abs(w.player.x - w.checkpoints[0].x)).toBeLessThan(30);
    expect(w.player.hp).toBe(P.hp);
  });

  it('gilded leaves are picked up, and the gate ends the stage', () => {
    const w = quiet();
    const l = w.leaves[0];
    w.player.x = l.x - 11; w.player.y = l.y - 20; step(w, none, DT);
    expect(l.got).toBe(true);
    w.player.x = w.goal.x + 10; w.player.y = w.goal.y + 40; step(w, none, DT);
    expect(w.state).toBe('clear');
  });
});

describe('Sprig: the seed sling', () => {
  it('a seed lobbed from range brings down a war dog in one hit', () => {
    const w = newWorld();
    const dog = w.foes.find((f) => f.kind === 'hound')!;
    w.foes = [dog];
    dog.x = 800; dog.y = 600 - dog.h; dog.minX = 799; dog.maxX = 800 + dog.w + 1; dog.leapCd = 99;
    w.player.x = 560; w.player.y = 600 - w.player.h; w.player.face = 1; run(w, 0.1);
    dog.x = 800; dog.vx = 0;
    run(w, 0.05, { sling: true }); run(w, 0.9);
    expect(dog.hp).toBe(0);
  });

  it('waits between throws, and seeds stop when they hit the ground', () => {
    const w = quiet(); run(w, 0.5);
    run(w, 0.02, { sling: true }); run(w, 0.02); run(w, 0.02, { sling: true });
    expect(w.seeds).toHaveLength(1); // the second press was too soon
    run(w, 2);
    expect(w.seeds).toHaveLength(0);
    run(w, 0.02, { sling: true });
    expect(w.seeds).toHaveLength(1);
  });
});

describe('Sprig: the stage can be crossed', () => {
  it('every gap, raft and the lift can be managed (a scripted run reaches the arena)', () => {
    const w = quiet();
    let t = 0, far = 0;
    for (; t < 300 && w.player.x < ARENA.x0; t += DT) { step(w, botInput(w, t, false), DT); far = Math.max(far, w.player.x); }
    expect(w.deaths, `died; got as far as x ${Math.round(far)}`).toBe(0);
    expect(w.player.x).toBeGreaterThanOrEqual(ARENA.x0);
  });
});
