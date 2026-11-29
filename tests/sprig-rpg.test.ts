import { describe, it, expect } from 'vitest';
import {
  newSave, gainSap, LEVEL_SAP, GROWTH, formOf, offerUpgrades, chooseUpgrade, UPGRADES, needsPath, choosePath,
  buy, canBuy, equip, statsOf, MAINS, RANGEDS, picksOf, type Save,
} from '../src/sprig/rpg';
import { newWorld, step, type Input, type World } from '../src/sprig/world';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const run = (w: World, secs: number, inp: Partial<Input> = {}) => { for (let t = 0; t < secs; t += DT) step(w, { ...none, ...inp }, DT); };
const atLevel = (n: number): Save => { const s = newSave(); gainSap(s, LEVEL_SAP[n]); return s; };

describe('growth', () => {
  it('sap raises levels, each one a choice to make', () => {
    const s = newSave();
    expect(gainSap(s, LEVEL_SAP[2] - 1)).toBe(0);
    expect(gainSap(s, 1)).toBe(1);
    expect(s.level).toBe(2); expect(s.pending).toBe(1);
    expect(gainSap(s, LEVEL_SAP[4] - s.sap)).toBe(2);
    expect(s.pending).toBe(3);
  });

  it('Little Sprig grows into Sprig, chooses a path, and comes into bloom', () => {
    expect(formOf(atLevel(1))).toBe('little');
    expect(formOf(atLevel(GROWTH.sprig))).toBe('sprig');
    const s = atLevel(GROWTH.path);
    expect(needsPath(s)).toBe(true);
    expect(formOf(s)).toBe('sprig');
    choosePath(s, 'knight');
    expect(formOf(s)).toBe('knight');
    expect(s.owned.main).toContain('hammer'); // the Knight brings his hammer
    gainSap(s, LEVEL_SAP[GROWTH.bloom] - s.sap);
    expect(formOf(s)).toBe('bloom');
  });

  it('offers three different upgrades open at this level, and never past their limit', () => {
    const s = atLevel(5);
    let x = 3; const rand = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
    const o = offerUpgrades(s, rand);
    expect(new Set(o).size).toBe(3);
    for (const id of o) expect(s.level).toBeGreaterThanOrEqual(UPGRADES[id].minLevel);
    s.pending = 10;
    for (let i = 0; i < 3; i++) chooseUpgrade(s, 'heart');
    expect(picksOf(s, 'heart')).toBe(3);
    for (let k = 0; k < 20; k++) expect(offerUpgrades(s, rand)).not.toContain('heart');
  });

  it('upgrades and forms change what Sprig can do', () => {
    const s = atLevel(GROWTH.sprig);
    const base = statsOf(s);
    s.pending = 3; chooseUpgrade(s, 'heart'); chooseUpgrade(s, 'swift'); chooseUpgrade(s, 'reach');
    const up = statsOf(s);
    expect(up.hearts).toBe(base.hearts + 1);
    expect(up.runMax).toBeCloseTo(base.runMax * 1.08);
    expect(up.main.reach).toBeCloseTo(base.main.reach * 1.15);
    expect(statsOf(atLevel(1)).body.h).toBeLessThan(base.body.h); // Little Sprig is small
    const scout = atLevel(GROWTH.path); choosePath(scout, 'scout');
    expect(statsOf(scout).doubleJump).toBe(true);
    expect(statsOf(scout).shots).toBe(2);
  });
});

describe('gear', () => {
  it('leaves buy what the level allows, and bought gear is carried at once', () => {
    const s = atLevel(2);
    s.leaves = 100;
    expect(canBuy(s, 'main', 'hammer').ok).toBe(false); // from level 4
    expect(buy(s, 'main', 'pike')).toBe(true);
    expect(s.leaves).toBe(100 - MAINS.pike.price);
    expect(s.equip.main).toBe('pike');
    expect(buy(s, 'main', 'pike')).toBe(false); // already owned
    equip(s, 'main', 'whip');
    expect(s.equip.main).toBe('whip');
    s.leaves = 3;
    expect(canBuy(s, 'ranged', 'slingshot').reason).toMatch(/more leaves/);
  });

  it('the hammer hits for two, so a levy falls to one blow', () => {
    const s = atLevel(4); s.leaves = 99; buy(s, 'main', 'hammer');
    const w = newWorld(statsOf(s));
    const f = w.foes[0]; w.foes = [f];
    w.player.x = f.x - 40; w.player.y = 600 - w.player.h; w.player.face = 1; run(w, 0.1);
    f.vx = 0; f.minX = f.x - 1; f.maxX = f.x + f.w + 1;
    run(w, 0.05, { lash: true }); run(w, 0.6);
    expect(f.hp).toBeLessThanOrEqual(0);
  });

  it('the blowpipe puts a war dog to sleep; the boomerang comes back to the hand', () => {
    const s = atLevel(4); s.leaves = 99; buy(s, 'ranged', 'blowpipe');
    const w = newWorld(statsOf(s));
    const dog = w.foes.find((f) => f.kind === 'hound')!; w.foes = [dog];
    dog.hp = 9; dog.x = 820; dog.y = 600 - dog.h; dog.minX = 0; dog.maxX = 2000; dog.leapCd = 99;
    w.player.x = 560; w.player.y = 600 - w.player.h; w.player.face = 1; run(w, 0.1);
    dog.x = 820; dog.y = 600 - dog.h;
    run(w, 0.05, { sling: true }); run(w, 0.4);
    expect(dog.asleep).toBe(true);
    const x0 = dog.x; run(w, 1);
    expect(Math.abs(dog.x - x0)).toBeLessThan(2);

    const b = atLevel(4); b.leaves = 99; buy(b, 'ranged', 'boomerang');
    const v = newWorld(statsOf(b)); v.foes = [];
    run(v, 0.4); run(v, 0.05, { sling: true });
    let far = 0; for (let t = 0; t < 3 && v.seeds.length; t += DT) { step(v, none, DT); if (v.seeds[0]) far = Math.max(far, v.seeds[0].x - v.player.x); }
    expect(far).toBeGreaterThan(150);
    expect(v.seeds).toHaveLength(0); // caught again
    expect(RANGEDS.boomerang.returns).toBe(true);
  });

  it('the acorn cap keeps thorns from hurting', () => {
    const s = atLevel(2); s.leaves = 99; buy(s, 'charm', 'acorn');
    const w = newWorld(statsOf(s)); w.foes = [];
    const t = w.thorns[0];
    w.player.x = t.x + 10; w.player.y = t.y - w.player.h + 4; step(w, none, DT);
    expect(w.player.hp).toBe(statsOf(s).hearts);
  });
});
