import { describe, it, expect } from 'vitest';
import { step, type Input } from '../src/sprig/world';
import { newSave, statsOf, newGamePlus, ngpScale } from '../src/sprig/rpg';
import { enterArea } from '../src/sprig/areas';
import { chaseWorld, courseFor, botInput, TrialRun, GhostTape, GhostPlayer, floorFor, climbInput, ascentFloor, ASCENT, noteRun, loadRecords, recordKey } from '../src/sprig/trials';
import { FEATS, earned, wardrobe } from '../src/sprig/feats';

const DT = 1 / 120, st = () => statsOf(newSave());
const idle: Input = { left: false, right: false, jump: false, lash: false };
const mem = () => { const store: Record<string, string> = {}; (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } }; };

describe('ghost races', () => {
  it('a recorded run replayed in a fresh world retraces it exactly, to the same finish', () => {
    const seed = 321, v = courseFor(seed, st()).variant;
    const w = chaseWorld(st(), seed, v), run = new TrialRun('chase', seed, v), tape = new GhostTape();
    const path: number[] = [];
    for (let i = 0; i < 90 / DT && !run.over; i++) { const inp = run.count > 0 ? idle : botInput(w); step(w, inp, DT); tape.push(inp); run.events(w); run.update(w, DT); path.push(w.player.x); }
    expect(run.won).toBe(true);
    expect(tape.data.length).toBeLessThan(path.length / 4); // run-length coding keeps it small
    const g = chaseWorld(st(), seed, v), gp = new GhostPlayer(tape.data);
    for (let i = 0; i < path.length; i++) { step(g, gp.next()!, DT); expect(g.player.x).toBe(path[i]); }
    expect(gp.next()).toBeNull();
  });
});

describe('Endless Ascent', () => {
  it('every floor offered is climbed by the bot before the thorn arrives (seeds 1-4, floors 0-12)', () => {
    for (let seed = 1; seed <= 4; seed++) for (let floor = 0; floor <= 12; floor += 3) {
      const w = floorFor(st(), seed, floor), run = new TrialRun('ascent', seed, 0);
      run.count = DT; run.floor = floor;
      for (let i = 0; i < 40 / DT && !run.over && !run.cleared; i++) { step(w, climbInput(w), DT); run.events(w); run.update(w, DT); }
      expect(run.cleared, `seed ${seed} floor ${floor}`).toBe(true);
    }
  });

  it('a floor has five rows to the top, walls each side, and the thorn rises faster on later floors; standing still is caught', () => {
    const w = ascentFloor(st(), 9, 0);
    expect(w.solids.filter((q) => q.kind === 'ledge').length).toBeGreaterThanOrEqual(ASCENT.rows - (w.crumbles.length ? 1 : 0));
    expect(ASCENT.speed(8)).toBeGreaterThan(ASCENT.speed(0));
    const run = new TrialRun('ascent', 9, 0); run.count = DT;
    for (let i = 0; i < 60 / DT && !run.over; i++) { step(w, idle, DT); run.events(w); run.update(w, DT); }
    expect(run.why).toBe('thorn');
    run.nextFloor(); expect([run.floor, run.floors, run.cleared]).toEqual([1, 1, false]);
  });

  it('the climb is scored by floors, more is better', () => {
    mem();
    expect(noteRun('ascent', 5, true, 3)).toBe(true);
    expect(noteRun('ascent', 5, true, 2)).toBe(false);
    expect(noteRun('ascent', 5, true, 7)).toBe(true);
    expect(loadRecords()[recordKey('ascent', 5)].best).toBe(7);
  });
});

describe('the boss rush rules', () => {
  it('a death ends the rush; hearts are not refilled; the clock has no limit', () => {
    const s = newSave(), w = enterArea(statsOf(s), 'green', 'start', s), run = new TrialRun('rush', 1, 0);
    run.count = DT;
    w.player.hp = 2;
    for (let i = 0; i < 130 / DT && !run.over; i++) { step(w, idle, DT); run.events(w); run.update(w, DT); }
    expect(run.over).toBe(false);
    expect(w.player.hp).toBe(2);
    w.player.hp = 1; w.player.safe = null as never; w.player.y = w.height + 100;
    step(w, idle, DT); run.events(w); run.update(w, DT);
    expect([run.over, run.won, run.why]).toEqual([true, false, 'fell']);
  });
});

describe('New Game Plus, feats and the wardrobe', () => {
  it('New Game Plus keeps growth, gear, purse and finds, starts the story over, and toughens the wild', () => {
    const s = newSave(); s.level = 14; s.leaves = 99; s.bosses = ['gnarl', 'keeper']; s.tokens = ['a']; s.secrets = ['secret:wood']; s.equip.main = 'pike'; s.owned.main.push('pike'); s.corruption = 60;
    const n = newGamePlus(s);
    expect([n.level, n.leaves, n.equip.main, n.secrets, n.ngp]).toEqual([14, 99, 'pike', ['secret:wood'], 1]);
    expect([n.bosses, n.tokens, n.area, n.corruption]).toEqual([[], [], 'green', 0]);
    const plain = enterArea(statsOf(s), 'wood', 'east', newSave()), plus = enterArea(statsOf(n), 'wood', 'east', n);
    expect(plus.boss!.maxHp).toBe(Math.round(plain.boss!.maxHp * ngpScale(n)));
  });

  it('feats come from what was done, and each unlocks what it says', () => {
    const s = newSave(), c = { save: s, endings: [], records: {}, prologue: false };
    expect(earned(c)).toEqual([]);
    s.bosses = ['gnarl', 'keeper']; s.corruption = 10; s.secrets = ['secret:a', 'secret:b', 'secret:c', 'secret:d', 'secret:e'];
    const got = earned({ ...c, prologue: true, records: { 'oneleaf:3': { best: 30, runs: 1, wins: 1, last: '' }, 'ascent:9': { best: 6, runs: 1, wins: 1, last: '' } } });
    expect(got).toEqual(expect.arrayContaining(['awake', 'gnarl', 'home', 'green', 'florist', 'oneleaf', 'climber']));
    expect(got).not.toContain('escape');
    const W = wardrobe(got);
    expect([...W.scarf]).toEqual(expect.arrayContaining(['none', 'red', 'gold']));
    expect(W.crown.has('daisy') && W.crown.has('acorn') && !W.crown.has('thorn')).toBe(true);
    expect(W.trail.has('petals')).toBe(true);
    expect(new Set(FEATS.map((f) => f.id)).size).toBe(FEATS.length);
  });
});
