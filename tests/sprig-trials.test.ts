import { describe, it, expect } from 'vitest';
import { step, type Input } from '../src/sprig/world';
import { newSave, statsOf } from '../src/sprig/rpg';
import { chaseWorld, courseFor, validate, botInput, TrialRun, parseChallenge, challengeLink, dailySeed, weeklySeed, noteRun, loadRecords, recordKey, rngOf, TRIAL_VERSION, finishOf } from '../src/sprig/trials';

const DT = 1 / 120, st = () => statsOf(newSave());
const idle: Input = { left: false, right: false, jump: false, lash: false };

describe("Sprig's Trials: the Great Chase", () => {
  it('a seed always makes the same course, and different seeds make different ones', () => {
    const a = chaseWorld(st(), 4242), b = chaseWorld(st(), 4242), c = chaseWorld(st(), 4243);
    expect(a.solids.map((q) => [q.x, q.y, q.w])).toEqual(b.solids.map((q) => [q.x, q.y, q.w]));
    expect(a.solids.map((q) => [q.x, q.y, q.w])).not.toEqual(c.solids.map((q) => [q.x, q.y, q.w]));
    expect(rngOf(7)()).toBe(rngOf(7)());
  });

  it('every course offered is proven: the validator bot finishes it uncaught (30 seeds)', () => {
    for (let seed = 100; seed < 130; seed++) {
      const c = courseFor(seed, st());
      const r = validate(seed, c.variant, st());
      expect(r.ok, `seed ${seed}`).toBe(true);
      expect(r.t).toBeGreaterThan(15);
      expect(r.t).toBeLessThan(60);
    }
  });

  it('the validator rejects a course that cannot be escaped (a hound too fast to outrun)', () => {
    const w = chaseWorld(st(), 77, 0, 400), run = new TrialRun('chase', 77, 0);
    run.count = DT;
    for (let i = 0; i < 60 / DT && !run.over; i++) { step(w, botInput(w), DT); run.events(w); run.update(w, DT); }
    expect(run.over).toBe(true);
    expect(run.won).toBe(false);
    expect(run.why).toBe('caught');
  });

  it('standing still after the count-in gets Sprig caught; the count-in itself is safe', () => {
    const w = chaseWorld(st(), 5), run = new TrialRun('chase', 5, 0);
    for (let i = 0; i < 2 / DT; i++) { step(w, idle, DT); run.events(w); run.update(w, DT); }
    expect(run.over).toBe(false);
    expect(run.t).toBe(0);
    for (let i = 0; i < 10 / DT && !run.over; i++) { step(w, idle, DT); run.events(w); run.update(w, DT); }
    expect(run.why).toBe('caught');
  });

  it('the clock runs from the release, and a finished run is won past the finish line', () => {
    const c = courseFor(9, st()), w = chaseWorld(st(), 9, c.variant), run = new TrialRun('chase', 9, c.variant);
    for (let i = 0; i < 90 / DT && !run.over; i++) { step(w, run.count > 0 ? idle : botInput(w), DT); run.events(w); run.update(w, DT); }
    expect(run.won).toBe(true);
    expect(w.player.x).toBeGreaterThanOrEqual(finishOf(w));
  });
});

describe('daily seeds, links and records', () => {
  it('the daily seed is the date, the weekly the year and week', () => {
    expect(dailySeed(new Date(2026, 11, 16))).toBe(20261216);
    expect(weeklySeed(new Date(2026, 11, 16))).toBe(202651);
    expect(weeklySeed(new Date(2026, 11, 14))).toBe(weeklySeed(new Date(2026, 11, 20)));
    expect(weeklySeed(new Date(2026, 11, 13))).not.toBe(weeklySeed(new Date(2026, 11, 14)));
  });

  it('a challenge link round-trips; malformed ones are ignored; other versions are flagged', () => {
    const link = challengeLink('https://example.test/sprig.html', 'chase', 31337);
    expect(parseChallenge(new URL(link).search)).toEqual({ kind: 'chase', seed: 31337, v: TRIAL_VERSION, note: undefined });
    for (const bad of ['?trial=chase', '?trial=chase&seed=-4', '?trial=chase&seed=1.5', '?trial=nope&seed=4', '?trial=chase&seed=abc', '?trial=chase&seed=99999999999', '?trial=chase&seed=4&v=0'])
      expect(parseChallenge(bad), bad).toBeNull();
    expect(parseChallenge(`?trial=chase&seed=4&v=${TRIAL_VERSION + 1}`)!.note).toMatch(/newer/);
  });

  it('records keep the best time of escaped runs only, locally', () => {
    const store: Record<string, string> = {};
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } };
    expect(noteRun('chase', 12, false, 9)).toBe(false);
    expect(noteRun('chase', 12, true, 30.123)).toBe(true);
    expect(noteRun('chase', 12, true, 31)).toBe(false);
    expect(noteRun('chase', 12, true, 29)).toBe(true);
    const r = loadRecords()[recordKey('chase', 12)];
    expect(r).toMatchObject({ best: 29, runs: 4, wins: 3 });
  });
});
