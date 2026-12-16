import { describe, it, expect } from 'vitest';
import { step, vineTarget, P, type Input, type World } from '../src/sprig/world';
import { enterArea } from '../src/sprig/areas';
import { newSave, statsOf } from '../src/sprig/rpg';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const run = (w: World, secs: number, inp = none) => { for (let t = 0; t < secs; t += DT) step(w, inp, DT); };

function area(id: 'wood' | 'mountain', vine = true) {
  const s = newSave(); if (vine) s.bosses.push('gnarl');
  const w = enterArea(statsOf(s), id, 'east', s);
  w.foes = []; w.boss = null;
  return w;
}

describe('Sprig: protea pads', () => {
  it('landing on a pad throws him far higher than a jump, and higher still with jump held', () => {
    const peak = (held: boolean) => {
      const w = area('wood'), b = w.blooms[0];
      w.player.x = b.x + b.w / 2 - w.player.w / 2; w.player.y = b.y - 120; w.player.vy = 0;
      let top = Infinity, fired = false;
      for (let t = 0; t < 2; t += DT) { step(w, { ...none, jump: held }, DT); if (w.events.some((e) => e.kind === 'bounce')) fired = true; top = Math.min(top, w.player.y); }
      expect(fired).toBe(true);
      return b.y - (top + w.player.h);
    };
    const jumpH = (P.jumpV * P.jumpV) / (2 * P.gravity);
    expect(peak(false)).toBeGreaterThan(jumpH * 1.5);
    expect(peak(true)).toBeGreaterThan(peak(false) + 40);
  });

  it('walking across a pad on the ground does not fire it', () => {
    const w = area('wood'), b = w.blooms[0];
    w.player.x = b.x - 60; w.player.y = 620 - w.player.h; w.player.onGround = true;
    let fired = false;
    for (let t = 0; t < 1; t += DT) { step(w, { ...none, right: true }, DT); if (w.events.some((e) => e.kind === 'bounce')) fired = true; }
    expect(fired).toBe(false);
    expect(w.player.x).toBeGreaterThan(b.x + b.w);
  });
});

describe('Sprig: the vine', () => {
  /** In the air just right of the Mountain Road pit's anchor and below it, rising a little. */
  const underAnchor = (w: World) => { const a = w.anchors[0]; w.player.x = a.x + 70; w.player.y = a.y + 110; w.player.vx = 0; w.player.vy = -50; w.player.onGround = false; return a; };

  it('cannot be used before Old Gnarl falls', () => {
    const w = area('mountain', false); underAnchor(w);
    expect(vineTarget(w, w.player)).toBe(-1);
    step(w, { ...none, lash: true }, DT);
    expect(w.player.swing ?? null).toBe(null);
  });

  it('catches an anchor with the whip in mid-air and swings under it while held', () => {
    const w = area('mountain'); const a = underAnchor(w);
    step(w, { ...none, lash: true }, DT);
    expect(w.player.swing).toBeTruthy();
    expect(w.player.lashT).toBe(0); // a catch, not a blow
    let minX = Infinity, maxX = -Infinity;
    for (let t = 0; t < 2; t += DT) { step(w, { ...none, lash: true }, DT); const cx = w.player.x + w.player.w / 2; minX = Math.min(minX, cx); maxX = Math.max(maxX, cx); }
    expect(w.player.swing).toBeTruthy();
    expect(minX).toBeLessThan(a.x - 30); // swung through to the far side
    expect(maxX).toBeGreaterThan(a.x + 30);
    const d = Math.hypot(w.player.x + w.player.w / 2 - a.x, w.player.y + w.player.h / 2 - a.y);
    expect(Math.abs(d - w.player.swing!.len)).toBeLessThan(2);
  });

  it('letting go at the bottom of the swing keeps the speed, and a jump off it adds lift', () => {
    const w = area('mountain'); underAnchor(w);
    step(w, { ...none, lash: true }, DT);
    // ride it down to the bottom of the arc
    for (let t = 0; t < 3 && Math.abs(w.player.swing!.ang) > 0.08 || Math.abs(w.player.swing!.av) < 0.5; t += DT) step(w, { ...none, lash: true }, DT);
    const vx = w.player.vx;
    expect(Math.abs(vx)).toBeGreaterThan(200);
    step(w, { ...none, lash: true, jump: true }, DT);
    expect(w.player.swing ?? null).toBe(null);
    expect(Math.sign(w.player.vx)).toBe(Math.sign(vx));
    expect(Math.abs(w.player.vx)).toBeGreaterThan(Math.abs(vx) * 0.9);
    expect(w.player.vy).toBeLessThan(-P.vine.kick * 0.9);
  });

  it('a whip far from any anchor is still a whip', () => {
    const w = area('mountain'); w.player.x = 2800; w.player.y = 300; w.player.onGround = false;
    step(w, { ...none, lash: true }, DT);
    expect(w.player.swing ?? null).toBe(null);
    expect(w.player.lashT).toBeGreaterThan(0);
  });
});

describe('Sprig: movement feel', () => {
  it('holding jump hangs a moment at the top: a held jump stays airborne longer than the plain arc', () => {
    const w = area('wood'); w.player.x = 2000; w.player.y = 620 - w.player.h; w.player.onGround = true;
    step(w, none, DT);
    let air = 0;
    for (let t = 0; t < 2; t += DT) { step(w, { ...none, jump: true }, DT); if (!w.player.onGround) air += DT; else if (air > 0) break; }
    expect(air).toBeGreaterThan((2 * P.jumpV) / P.gravity + 0.02);
  });

  it('turning about at speed skids, and stops him sooner than coasting', () => {
    const w = area('wood'); w.player.x = 1900; w.player.y = 620 - w.player.h; w.player.onGround = true;
    run(w, 0.6, { ...none, right: true });
    let skid = false, t = 0;
    for (; t < 1 && w.player.vx > 0; t += DT) { step(w, { ...none, left: true }, DT); if (w.events.some((e) => e.kind === 'skid')) skid = true; }
    expect(skid).toBe(true);
    expect(t).toBeLessThan(w.stats.runMax / P.accelGround);
  });
});

/** A plain test floor: ground from 0 to 600, a 200 px gap, ground again from 800, with every root learned (or none). */
function flat(learned = true) {
  const s = newSave(); if (learned) s.bosses.push('gnarl', 'pincushion', 'burrow', 'wight', 'vine');
  const w = enterArea(statsOf(s), 'vlei', 'start', s);
  const G = 620, floor = (x0: number, x1: number) => ({ kind: 'ground' as const, x: x0, y: G, w: x1 - x0, h: 300 });
  w.solids = [floor(-200, 600), floor(800, 2000)];
  w.foes = []; w.boss = null; w.thorns = []; w.blooms = []; w.anchors = []; w.sockets = []; w.soils = []; w.movers = []; w.gates = []; w.ladders = []; w.exits = []; w.turrets = []; w.foeShots = [];
  w.player.x = 300; w.player.y = G - w.player.h; w.player.vx = 0; w.player.vy = 0; w.player.onGround = true;
  run(w, 0.1);
  return w;
}
const tap = (w: World, inp: Partial<Input>) => { step(w, { ...none, ...inp }, DT); step(w, none, DT); };

describe('Sprig: seed platforms', () => {
  it('in the air, the root key plants a ledge under his feet that he can stand on, and it wilts away', () => {
    const w = flat();
    run(w, 0.3, { ...none, jump: true });
    expect(w.player.onGround).toBe(false);
    tap(w, { root: true });
    expect(w.sprouts.length).toBe(1);
    run(w, 0.6);
    const sp = w.sprouts[0];
    expect(w.player.onGround).toBe(true);
    expect(w.player.y + w.player.h).toBeCloseTo(sp.y, 0);
    run(w, P.seed.life);
    expect(w.sprouts.length).toBe(0);
    run(w, 1);
    expect(w.player.y + w.player.h).toBeCloseTo(620, 0);
  });

  it('only one seed per jump, and none before the Pincushion falls', () => {
    const w = flat();
    run(w, 0.2, { ...none, jump: true });
    tap(w, { root: true });
    expect(w.sprouts.length).toBe(1);
    run(w, P.seed.cd + 0.3); // he lands on his seed: that does not give the seed back
    run(w, 0.2, { ...none, jump: true });
    tap(w, { root: true });
    expect(w.sprouts.length).toBe(1);
    const none2 = flat(false);
    run(none2, 0.2, { ...none, jump: true }); tap(none2, { root: true });
    expect(none2.sprouts.length).toBe(0);
  });

  it('a seed in the air lets him cross a gap a plain jump falls short of', () => {
    const cross = (seed: boolean) => {
      const w = flat(); w.solids[1].x = 900; w.solids[1].w = 1100;
      // run, jump at the edge, and at the top of the jump plant a seed, land on it, and jump again
      let planted = false, jumps = 0, wasDown = true; void wasDown;
      for (let t = 0; t < 3; t += DT) {
        const p = w.player, inp: Input = { ...none, right: true };
        if (p.x > 545 && jumps === 0) { inp.jump = true; if (!p.onGround) jumps = 1; }
        else if (jumps === 1 && p.vy < 0) inp.jump = true;
        if (seed && !planted && jumps === 1 && p.vy > 0 && !p.onGround) { inp.root = true; planted = true; }
        if (planted && p.onGround && p.x < 800 && jumps === 1) { inp.jump = true; jumps = 2; }
        else if (jumps === 2 && p.vy < 0) inp.jump = true;
        wasDown = p.onGround;
        step(w, inp, DT);
        if (w.state !== 'play' || w.player.y > 700) return false;
      }
      return w.player.x > 900;
    };
    expect(cross(false)).toBe(false);
    expect(cross(true)).toBe(true);
  });
});

describe('Sprig: living bridges', () => {
  it('at a socket the root key grows a bridge across the gap he can walk over, which then crumbles', () => {
    const w = flat();
    w.sockets.push({ x: 600, y: 620, dir: 1, len: 224, cd: 0 });
    w.player.x = 580 - w.player.w;
    tap(w, { root: true });
    expect(w.bridges.length).toBe(1);
    expect(w.sprouts.length).toBe(0);
    for (let t = 0; t < 2.2; t += DT) step(w, { ...none, right: true }, DT);
    expect(w.state).toBe('play');
    expect(w.player.x).toBeGreaterThan(820);
    run(w, P.bridge.hold + 224 / P.bridge.crumble + 0.5);
    expect(w.bridges.length).toBe(0);
    run(w, 1.2);
    expect(w.sockets[0].cd).toBe(0);
  });
});

describe('Sprig: burrowing', () => {
  it('down on soft soil takes him under, where thorns and shots cannot reach him; jump pops him out', () => {
    const w = flat();
    w.soils.push({ x0: 200, x1: 560, y: 620 });
    w.thorns.push({ x: 380, y: 606, w: 80, h: 14 });
    tap(w, { down: true });
    expect(w.player.burrow).toBeTruthy();
    const hp = w.player.hp;
    for (let t = 0; t < 1.2; t += DT) step(w, { ...none, right: true }, DT);
    expect(w.player.hp).toBe(hp);
    expect(w.player.x + w.player.w).toBeCloseTo(560, 0); // held at the soil's end
    tap(w, { jump: true });
    expect(w.player.burrow).toBeFalsy();
    expect(w.player.vy).toBeLessThan(-400);
  });
});

describe('Sprig: bark', () => {
  it('holding down raises bark: thorns do nothing, shots glance off, and he goes slowly', () => {
    const w = flat();
    w.thorns.push({ x: 330, y: 606, w: 80, h: 14 });
    w.player.x = 250;
    const hp = w.player.hp;
    let blocked = false;
    for (let t = 0; t < 1.5; t += DT) {
      if (Math.abs(t - 0.6) < DT / 2) w.foeShots.push({ x: w.player.x + 30, y: w.player.y + 20, vx: -300, vy: 0, t: 0 } as never);
      step(w, { ...none, down: true, right: true }, DT);
      if (w.events.some((e) => e.kind === 'block')) blocked = true;
    }
    expect(w.player.bark).toBeGreaterThan(0);
    expect(w.player.hp).toBe(hp);
    expect(blocked).toBe(true);
    expect(Math.abs(w.player.vx)).toBeLessThanOrEqual(w.stats.runMax * P.bark.slow + 1);
  });

  it('bark falls after a while and must wait before rising again, and is not there before the Wight falls', () => {
    const w = flat();
    run(w, P.bark.max + 0.5, { ...none, down: true });
    expect(w.player.bark).toBe(0);
    const b = flat(false);
    run(b, 0.5, { ...none, down: true });
    expect(b.player.bark ?? 0).toBe(0);
  });
});
