import { describe, it, expect } from 'vitest';
import { enterArea, ENTRIES } from '../src/sprig/areas';
import { newSave, statsOf, gainSap, LEVEL_SAP, GROWTH } from '../src/sprig/rpg';
import { CHAPTERS, tokenIds } from '../src/sprig/story';
import { step, SPIKE, BOSS_PHASES, type World, type Input } from '../src/sprig/world';
const DT = 1 / 120;
import { endingFor, ENDINGS } from '../src/sprig/endings';

const idle: Input = { left: false, right: false, jump: false, lash: false, sling: false, interact: false, cast: false };
function gnarlFight(): World {
  const s = newSave(); gainSap(s, LEVEL_SAP[GROWTH.sprig]); s.pending = 0; s.tokens = CHAPTERS.flatMap((c) => tokenIds(c.area));
  const w = enterArea(statsOf(s), 'wood', Object.keys(ENTRIES.wood)[0], s);
  const a = w.boss!.arena;
  w.foes = []; w.turrets = [];
  w.player.x = (a.x0 + a.x1) / 2 - (w.boss!.x > (a.x0 + a.x1) / 2 ? 120 : -120); w.player.y = a.floor - w.player.h;
  step(w, idle, DT);
  return w;
}
const run = (w: World, secs: number, inp = idle) => { const ev: World['events'] = []; for (let i = 0; i < secs / DT; i++) { step(w, inp, DT); ev.push(...w.events); } return ev; };

describe('Old Gnarl, a fight in three phases', () => {
  it('wakes, then roars into each new phase at two thirds and one third, untouchable while it roars', () => {
    const w = gnarlFight(), b = w.boss!;
    expect(b.closed).toBe(true);
    expect(b.phase ?? 1).toBe(1);
    b.hp = b.maxHp * 0.6; w.player.invuln = 99;
    const ev = run(w, 0.1);
    expect(b.phase).toBe(2);
    expect(ev.some((e) => e.kind === 'phase' && e.id === BOSS_PHASES.gnarl!.roar[0])).toBe(true);
    const hp = b.hp;
    w.seeds.push({ kind: 'acorn' as never, x: b.x + 5, y: b.y + 30, vx: 0, vy: 0, t: 0, spin: 0, hit: [], back: false });
    run(w, 0.2);
    expect(b.hp).toBe(hp);
    b.hp = b.maxHp * 0.3;
    run(w, 2);
    expect(b.phase).toBe(3);
    // a blow past both thresholds at once goes straight to the last phase
    const v = gnarlFight(); v.player.invuln = 99; v.boss!.hp = v.boss!.maxHp * 0.2; run(v, 0.05);
    expect(v.boss!.phase).toBe(3);
  });

  it('in phase two, root spikes crack the floor first and only then burst, where Sprig stood', () => {
    const w = gnarlFight(), b = w.boss!;
    b.hp = b.maxHp * 0.6; run(w, SPIKE.roar + 0.1);
    w.player.invuln = 0;
    let first = -1;
    for (let i = 0; i < 4 / DT && first < 0; i++) { step(w, idle, DT); if (w.spikes.length) first = i; }
    expect(first).toBeGreaterThan(-1);
    const k = w.spikes[0];
    expect(Math.abs(k.x - (w.player.x + w.player.w / 2))).toBeLessThan(30);
    const hp = w.player.hp;
    // stepping away during the cracks: no harm from the spike (nothing else is thrown meanwhile)
    for (let i = 0; i < (SPIKE.tele + SPIKE.up) / DT; i++) { w.foeShots = []; w.waves = []; b.state = "winded"; b.t = 0; step(w, { ...idle, right: true }, DT); }
    expect(w.player.hp).toBe(hp);
  });

  it('standing on the cracks is a hit, and dying there is the root spike ending', () => {
    const w = gnarlFight(), b = w.boss!;
    b.hp = b.maxHp * 0.6; run(w, SPIKE.roar + 0.1);
    w.player.invuln = 0; w.player.hp = 1; w.foeShots = [];
    const ev = run(w, 4);
    const die = ev.find((e) => e.kind === 'die');
    expect(die).toBeTruthy();
    expect(die!.id).toBe('boss:gnarl');
    expect(endingFor(die!.id!).title).toMatch(/Gnarl/);
  });

  it('in the last phase acorns fall from the canopy, never straight onto Sprig', () => {
    const w = gnarlFight(), b = w.boss!;
    b.hp = b.maxHp * 0.3; run(w, SPIKE.roar + 0.1);
    expect(b.phase).toBe(3);
    w.foeShots = [];
    const rain: { x: number; px: number }[] = [];
    for (let i = 0; i < 2.5 / DT; i++) { const n = w.foeShots.length; step(w, idle, DT); for (const l of w.foeShots.slice(n)) if (l.vx === 0) rain.push({ x: l.x, px: w.player.x + w.player.w / 2 }); }
    expect(rain.length).toBeGreaterThan(0);
    for (const r of rain) expect(Math.abs(r.x - r.px)).toBeGreaterThan(40);
  });

  it('a lost fight resets the phases, and a death off a ledge is the pit ending', () => {
    const w = gnarlFight(), b = w.boss!;
    b.hp = b.maxHp * 0.6; run(w, 0.1);
    w.player.hp = 1; w.player.safe = null as never; w.player.y = w.height + 100;
    const ev = run(w, 0.05);
    expect(ev.find((e) => e.kind === 'die')!.id).toBe('pit');
    expect(w.boss!.phase ?? 1).toBe(1);
    expect(w.spikes).toEqual([]);
  });
});

describe('the unfortunate endings', () => {
  it('every cause maps to an ending, and every ending has a title and a line', () => {
    for (const c of ['pit', 'thorn', 'wave', 'spike', 'acorn', 'lance', 'quill', 'fish', 'cog', 'caught', 'boss:gnarl', 'boss:keeper']) expect(endingFor(c)).toBeTruthy();
    expect(endingFor('boss:keeper').id).toBe('boss');
    expect(endingFor('brine').id).toBe('wet');
    for (const e of ENDINGS) { expect(e.title.length).toBeGreaterThan(3); expect(e.line.length).toBeGreaterThan(10); }
    expect(new Set(ENDINGS.map((e) => e.id)).size).toBe(ENDINGS.length);
  });

  it('a retry is immediate: the step after dying, Sprig is back at the lantern and can move', () => {
    const w = gnarlFight();
    w.player.hp = 1; w.player.safe = null as never; w.player.y = w.height + 100;
    run(w, DT);
    expect(w.player.hp).toBe(w.stats.hearts);
    const x = w.player.x;
    run(w, 0.3, { ...idle, right: true });
    expect(w.player.x).toBeGreaterThan(x);
  });
});
