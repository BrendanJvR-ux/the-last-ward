import { describe, it, expect } from 'vitest';
import { CHAPTERS, chapterOf, tokenIds } from '../src/sprig/story';
import { LEVELS, LEVEL_BOSS, newSave, statsOf, type AreaId } from '../src/sprig/rpg';
import { enterArea, ENTRIES } from '../src/sprig/areas';
import { BOSSES } from '../src/sprig/world';

const enter = (a: AreaId, s = newSave()) => enterArea(statsOf(s), a, Object.keys(ENTRIES[a])[0], s);

describe('The Last Ward, chapter by chapter', () => {
  it('has fifteen chapters, one to each level, in the order of the levels', () => {
    expect(CHAPTERS.map((c) => c.area)).toEqual(LEVELS);
    expect(CHAPTERS.map((c) => c.n)).toEqual(LEVELS.map((_, i) => i + 1));
  });

  it('each chapter is told in full, and names its boss as the level does', () => {
    for (const c of CHAPTERS) {
      expect(c.prose.length, c.title).toBeGreaterThan(2);
      // the hero is Sprig throughout, as in the game
      expect(c.prose.join(' '), c.title).not.toMatch(/\bSpring\b/);
      expect(c.boss.toLowerCase(), c.title).toContain(BOSSES[LEVEL_BOSS[c.area]!].name.replace(/^The /, '').toLowerCase().split(' ')[0]);
    }
  });

  it('every chapter lays out all its objective pieces on solid ground, outside the boss arena', () => {
    for (const c of CHAPTERS) {
      const w = enter(c.area), pieces = w.items.filter((i) => i.kind === 'token');
      expect(pieces.map((p) => p.id), c.title).toEqual(tokenIds(c.area));
      expect(w.objective, c.title).toMatchObject({ need: c.token.need, got: 0 });
      const arena = w.boss?.arena;
      for (const p of pieces) if (arena) expect(p.x + p.w < arena.x0 || p.x > arena.x1, `${c.title}: ${p.id}`).toBe(true);
    }
  });

  it('pieces already found stay found', () => {
    const s = newSave(); s.tokens = [tokenIds('wood')[0]];
    const w = enter('wood', s);
    expect(w.objective!.got).toBe(1);
    expect(w.items.find((i) => i.id === tokenIds('wood')[0])!.got).toBe(true);
  });

  it('the epilogue is a quiet street: no boss, no creeps, and Nell at the end of it', () => {
    const w = enter('lane');
    expect(w.boss).toBeNull();
    expect(w.foes).toHaveLength(0);
    expect(w.npcs.map((n) => n.id)).toContain('nell');
    expect(chapterOf('lane')).toBeUndefined();
  });
});
