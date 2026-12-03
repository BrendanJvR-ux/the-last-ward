import { describe, it, expect } from 'vitest';
import { step, TURRETS, type Input, type World } from '../src/sprig/world';
import { enterArea, ENTRIES, TOWERS } from '../src/sprig/areas';
import { newSave, statsOf, gainSap, LEVEL_SAP, GROWTH, LEVELS, levelOpen, tierOf, type AreaId } from '../src/sprig/rpg';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const run = (w: World, secs: number, inp: Partial<Input> = {}) => { for (let t = 0; t < secs && !w.exitTo; t += DT) step(w, { ...none, ...inp }, DT); };
const save = () => { const s = newSave(); gainSap(s, LEVEL_SAP[GROWTH.sprig]); s.pending = 0; return s; };
const enter = (a: AreaId, s = save()) => enterArea(statsOf(s), a, Object.keys(ENTRIES[a])[0], s);

describe('the levels, one after another', () => {
  it('run the fifteen chapters in order, each opening when the boss before falls', () => {
    expect(LEVELS).toEqual(['wood', 'mountain', 'tunnel', 'barrows', 'downs', 'vines', 'vlei', 'fourteen', 'pans', 'pass', 'light', 'gorge', 'kite', 'ward', 'keep']);
    const s = save();
    expect(LEVELS.map((a) => levelOpen(s, a))).toEqual(LEVELS.map((_, i) => i === 0));
    s.bosses.push('gnarl');
    expect(levelOpen(s, 'mountain')).toBe(true);
    s.bosses.push('pincushion', 'burrow');
    expect(levelOpen(s, 'barrows')).toBe(true);
    expect(levelOpen(s, 'downs')).toBe(false);
    s.bosses.push('wight');
    expect(levelOpen(s, 'downs')).toBe(true);
    expect(levelOpen(s, 'vines')).toBe(false);
    s.bossBeaten = true;
    expect(levelOpen(s, 'vines')).toBe(true);
    expect(levelOpen(s, 'green')).toBe(true);
    expect(levelOpen(s, 'vlei')).toBe(false);
    s.bosses.push('vine');
    expect(levelOpen(s, 'vlei')).toBe(true);
  });

  it('a way into a level not yet open turns Sprig back and says why', () => {
    const w = enter('green'); w.foes = [];
    w.player.x = 2300; run(w, 3, { right: true });
    expect(w.exitTo).toBeNull();
    expect(w.events.length >= 0 && w.floats.some((f) => /Not yet: clear The Barrows first/.test(f.text))).toBe(true);
    const v = enter('green'); v.player.x = 300; run(v, 4, { left: true });
    expect(v.exitTo).toEqual({ to: 'wood', entry: 'east' });
  });

  it('the Waystone opens the list of roads instead of leading anywhere', () => {
    const w = enter('green'); w.foes = [];
    const stone = w.exits.find((e) => e.waystone)!;
    w.player.x = stone.x + 10; run(w, 0.2);
    let read = false;
    step(w, { ...none, interact: true }, DT); read = w.events.some((e) => e.kind === 'waystone');
    expect(read).toBe(true);
    expect(w.exitTo).toBeNull();
  });

  it('foes grow tougher, and hit harder, the further the level', () => {
    const levy = (a: AreaId) => enter(a).foes.find((f) => f.kind === 'levy')!.hp;
    expect(levy('tunnel')).toBeGreaterThan(levy('wood'));
    expect(levy('barrows')).toBeGreaterThan(levy('tunnel'));
    expect(enter('wood').hurt).toBe(1);
    expect(enter('barrows').hurt).toBe(2);
    expect(enter('downs').boss!.maxHp).toBeGreaterThan(enter('wood').boss!.maxHp);
    expect(enter('green').tier).toBe(0);
    expect(tierOf('downs')).toBe(5);
    expect(tierOf('vines')).toBe(6);
    expect(enter('vines').boss!.maxHp).toBeGreaterThan(enter('downs').boss!.maxHp);
  });

  it('a level whose boss is down keeps its road home, and the road leads to Hollow Green', () => {
    const s = save(); s.bosses.push('gnarl');
    const w = enter('wood', s); w.foes = []; w.turrets = [];
    const home = w.exits.find((e) => e.home)!;
    expect(home).toBeDefined();
    w.player.x = home.x + 10; w.player.y = home.y + home.h - w.player.h; run(w, 0.2);
    step(w, { ...none, interact: true }, DT);
    expect(w.exitTo).toEqual({ to: 'green', entry: 'start' });
  });
});

describe('the wild towers', () => {
  it('stand in every level, every one on solid ground (none skipped), and none in Hollow Green', () => {
    for (const a of LEVELS) {
      const w = enter(a);
      expect(w.turrets.map((t) => t.kind), a).toEqual((TOWERS[a] ?? []).map(([k]) => k));
    }
    expect(enter('green').turrets).toHaveLength(0);
  });

  it('fire on Sprig in reach: thorns, coals, tolls along the ground', () => {
    for (const a of ['wood', 'mountain'] as AreaId[]) {
      const w = enter(a); w.foes = []; w.boss = null;
      for (const tw of w.turrets) {
        const T = TURRETS[tw.kind];
        w.foeShots = []; w.waves = []; w.player.invuln = 99; w.player.hp = 99;
        w.player.x = tw.x + tw.w / 2 + 160; w.player.y = tw.y + tw.h - w.player.h; tw.cd = 0;
        step(w, none, DT);
        if (T.shot === 'toll') expect(w.waves.filter((v) => v.free).length, tw.kind).toBe(2);
        else expect(w.foeShots.some((l) => l.kind === T.shot), tw.kind).toBe(true);
      }
    }
  });

  it('break under blows, spilling leaves and sap, and stop firing', () => {
    const w = enter('wood'); w.foes = []; w.boss = null;
    const tw = w.turrets[0], leaves = w.leaves.length;
    w.player.x = tw.x - w.player.w - 4; w.player.y = tw.y + tw.h - w.player.h; w.player.face = 1; w.player.hp = 99;
    let fell = false;
    for (let i = 0; i < 30 && !fell; i++) {
      w.player.lashCd = 0; w.player.lashT = 0; w.player.invuln = 99;
      step(w, { ...none, lash: true }, DT);
      for (let j = 0; j < 40; j++) { step(w, none, DT); fell ||= w.events.some((e) => e.kind === 'tower'); }
      w.player.x = tw.x - w.player.w - 4;
    }
    expect(fell).toBe(true);
    expect(tw.broken).toBeGreaterThan(0);
    expect(w.leaves.length).toBeGreaterThan(leaves);
    w.foeShots = []; tw.cd = 0; w.player.x = tw.x + 200; step(w, none, DT);
    expect(w.foeShots).toHaveLength(0);
  });

  it('stand in open air, never inside rock or under a roof', () => {
    for (const a of LEVELS) {
      const w = enter(a);
      for (const t of w.turrets) {
        const inRock = w.solids.some((g) => g.kind === 'ground' && g.x < t.x + t.w && g.x + g.w > t.x && g.y < t.y + t.h - 1 && g.y + g.h > t.y);
        expect(inRock, `${a}: ${t.kind} at ${Math.round(t.x)}`).toBe(false);
        expect(w.solids.some((g) => g.kind === 'ground' && t.y + t.h === g.y && g.x <= t.x && g.x + g.w >= t.x + t.w), `${a}: ${t.kind} stands on ground`).toBe(true);
      }
    }
  });

  it('are tougher in later levels', () => {
    const hp = (a: AreaId) => enter(a).turrets.find((t) => t.kind === 'bell')!.maxHp;
    expect(hp('barrows')).toBeGreaterThan(hp('mountain'));
  });
});
