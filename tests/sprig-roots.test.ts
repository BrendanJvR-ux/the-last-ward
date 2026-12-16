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
