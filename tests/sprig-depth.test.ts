import { describe, it, expect } from 'vitest';
import { enterArea, ENTRIES } from '../src/sprig/areas';
import { newSave, statsOf, loadSave, gainSap, LEVEL_SAP, GROWTH, type AreaId } from '../src/sprig/rpg';
import { CHAPTERS, tokenIds } from '../src/sprig/story';
import { step, BOSS_PHASES, type Input } from '../src/sprig/world';
import { shiftBlight, bandOf, reaction, ENDING_LINE, BLIGHT } from '../src/sprig/blight';
import { SECRET_AREAS, HADEDA_AREAS, secretId, hadedaId } from '../src/sprig/secrets';

const DT = 1 / 120;
const idle: Input = { left: false, right: false, jump: false, lash: false };
const entry = (a: AreaId) => Object.keys(ENTRIES[a])[0];

describe('the thorn in Sprig', () => {
  it('rises and eases in steps, and says so plainly at each line it crosses', () => {
    const s = { corruption: 0 };
    expect(shiftBlight(s, 20)).toBeNull();
    expect(shiftBlight(s, BLIGHT.die)).toMatch(/25%/);
    expect(shiftBlight(s, 30)).toMatch(/50%/);
    expect(shiftBlight(s, 30)).toMatch(/75%/);
    expect(s.corruption).toBe(86);
    expect(shiftBlight(s, 500)).toBeNull();
    expect(s.corruption).toBe(100);
    expect(shiftBlight(s, -40)).toMatch(/eases/);
    expect(shiftBlight(s, -500)).toMatch(/green again/);
    expect(s.corruption).toBe(0);
  });

  it('half way it strikes harder; three quarters costs a heart; the look and the last page follow the band', () => {
    const s = newSave(), base = statsOf(s);
    s.corruption = 50; expect(statsOf(s).main.damage).toBe(base.main.damage + 1); expect(statsOf(s).hearts).toBe(base.hearts);
    s.corruption = 80; expect(statsOf(s).hearts).toBe(base.hearts - 1); expect(statsOf(s).blight).toBe(80);
    expect([0, 30, 60, 90].map(bandOf)).toEqual([0, 1, 2, 3]);
    expect(reaction(0, 'wizard')).toBeNull();
    expect(reaction(2, 'wizard')).toMatch(/spurs/);
    expect(reaction(3, 'someone')).toBeTruthy();
    expect(new Set(ENDING_LINE).size).toBe(4);
  });

  it('bramble thorns that prick him are named, so the thorn knows to grow', () => {
    const s = newSave(), w = enterArea(statsOf(s), 'green', 'start', s);
    w.thorns.push({ x: w.player.x - 10, y: w.player.y, w: w.player.w + 20, h: w.player.h });
    step(w, idle, DT);
    expect(w.events.find((e) => e.kind === 'hurt')?.id).toBe('thorn');
  });

  it('an old save with no thorn or secrets loads clean, at 0 and none', () => {
    const old = newSave() as Partial<ReturnType<typeof newSave>>; delete old.corruption; delete old.secrets; old.level = 4;
    const store: Record<string, string> = { 'sprig.save': JSON.stringify(old) };
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: () => {} };
    const s = loadSave();
    expect(s.level).toBe(4);
    expect(s.corruption).toBe(0);
    expect(s.secrets).toEqual([]);
  });
});

describe('secrets and hadedas', () => {
  it('every place with a secret has exactly one, standing on something, and found ones stay found', () => {
    for (const a of SECRET_AREAS) {
      const s = newSave(), w = enterArea(statsOf(s), a, entry(a), s);
      expect(w.secrets, a).toHaveLength(1);
      const sc = w.secrets[0];
      expect(w.solids.some((q) => sc.x >= q.x && sc.x <= q.x + q.w && Math.abs(q.y - sc.y) < 2), `${a} secret on a surface`).toBe(true);
      s.secrets.push(secretId(a));
      expect(enterArea(statsOf(s), a, entry(a), s).secrets[0].got).toBe(true);
    }
  });

  it('touching a secret finds it once', () => {
    const s = newSave(), w = enterArea(statsOf(s), 'wood', entry('wood'), s), sc = w.secrets[0];
    w.player.x = sc.x - w.player.w / 2; w.player.y = sc.y - w.player.h; w.player.vy = 0;
    step(w, idle, DT);
    const n = () => w.events.filter((e) => e.kind === 'secret').length;
    expect(sc.got).toBe(true);
    expect(n()).toBe(1);
    step(w, idle, DT);
    expect(n()).toBe(0);
  });

  it('a hadeda feeds in every hadeda place, and startling one names the place', () => {
    for (const a of HADEDA_AREAS) {
      const s = newSave(), w = enterArea(statsOf(s), a, entry(a), s);
      const d = w.decor.find((x) => x.kind === 'hadeda');
      expect(d, a).toBeTruthy();
      w.player.x = d!.x - 60; w.player.y = d!.y - w.player.h;
      step(w, idle, DT);
      expect(w.events.find((e) => e.kind === 'hadeda')?.id, a).toBe(a);
    }
    expect(hadedaId('wood')).toBe('hadeda:wood');
  });
});

describe('more bosses with phases', () => {
  const save = () => { const s = newSave(); gainSap(s, LEVEL_SAP[GROWTH.sprig]); s.pending = 0; s.tokens = CHAPTERS.flatMap((c) => tokenIds(c.area)); return s; };
  for (const [area, kind] of [['tunnel', 'burrow'], ['barrows', 'wight']] as const) {
    it(`${kind} roars into its second phase at half its hearts`, () => {
      const s = save(), w = enterArea(statsOf(s), area, entry(area), s), a = w.boss!.arena;
      w.foes = []; w.player.x = (a.x0 + a.x1) / 2 - (w.boss!.x > (a.x0 + a.x1) / 2 ? 120 : -120); w.player.y = a.floor - w.player.h;
      step(w, idle, DT);
      expect(w.boss!.closed).toBe(true);
      w.boss!.hp = w.boss!.maxHp * 0.45; w.player.invuln = 99;
      step(w, idle, DT);
      expect(w.boss!.phase).toBe(2);
      expect(w.events.find((e) => e.kind === 'phase')?.id).toBe(BOSS_PHASES[kind]!.roar[0]);
    });
  }
});
