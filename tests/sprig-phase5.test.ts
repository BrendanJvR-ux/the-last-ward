// Combat Phase 5: the chapter pages told in order (nothing before it is played), the Chapter 1 storybook, the training
// yard, the next-chapter objective, and the save fields that carry storybooks and combinations found.
import { describe, it, expect } from 'vitest';
import { step, type Input } from '../src/sprig/world';
import { enterArea } from '../src/sprig/areas';
import { newSave, statsOf, migrate } from '../src/sprig/rpg';
import { CHAPTERS, OPENS, openingOf, conclusionOf, nextChapter, campaignGoal } from '../src/sprig/story';
import { BOOK_ONE, bookLength, sceneAt, BOOK_END } from '../src/sprig/storybook';
import { yardWorld, YardLog, DUMMIES, KNOTS } from '../src/sprig/yard';
import { COMBOS } from '../src/sprig/style';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };

describe('the chapter pages, told in order', () => {
  it('every chapter has an opening and something kept back for after its boss', () => {
    for (const c of CHAPTERS) {
      expect(OPENS[c.n], `chapter ${c.n}`).toBeGreaterThan(0);
      expect(openingOf(c).length, `chapter ${c.n}`).toBeGreaterThan(0);
      expect(conclusionOf(c).length, `chapter ${c.n}`).toBeGreaterThan(0);
      expect([...openingOf(c), ...conclusionOf(c)]).toEqual(c.prose);
    }
  });
  it('the Chapter 1 opening does not tell how the fight with Old Gnarl ends', () => {
    const c = CHAPTERS.find((x) => x.area === 'wood')!;
    const open = openingOf(c).join(' ');
    expect(open).toMatch(/knocked from inside a loaf/);
    expect(open).not.toMatch(/weep/i);
  });
});

describe('the Chapter 1 storybook', () => {
  it('every line beneath a picture is the chapter’s own writing, unchanged', () => {
    const c = CHAPTERS.find((x) => x.area === 'wood')!, all = c.prose.join(' ');
    for (const sc of BOOK_ONE.scenes) expect(all, sc.text).toContain(sc.text);
  });
  it('only the opening is told in it', () => {
    const c = CHAPTERS.find((x) => x.area === 'wood')!, open = openingOf(c).join(' ');
    for (const sc of BOOK_ONE.scenes) expect(open).toContain(sc.text);
  });
  it('runs its six pictures in order, then the closing card, then ends', () => {
    expect(BOOK_ONE.scenes).toHaveLength(6);
    let last = -1;
    for (let t = 0; t < bookLength(BOOK_ONE) - 0.01; t += 0.25) { const s = sceneAt(BOOK_ONE, t)!; expect(s.i).toBeGreaterThanOrEqual(last); last = s.i; }
    expect(last).toBe(6);
    expect(sceneAt(BOOK_ONE, bookLength(BOOK_ONE) + 0.01)).toBeNull();
    expect(bookLength(BOOK_ONE)).toBeCloseTo(BOOK_ONE.scenes.reduce((s, c) => s + c.dur, 0) + BOOK_END);
  });
});

describe('saves', () => {
  it('a new save has no storybooks watched and no combinations found', () => {
    const s = newSave();
    expect(s.books).toEqual([]); expect(s.combos).toEqual({});
  });
  it('an old save without them gains them, and keeps everything else', () => {
    const old = JSON.parse(JSON.stringify(newSave())) as Record<string, unknown>;
    delete old.books; delete old.combos; old.leaves = 41;
    const s = migrate(old);
    expect(s.books).toEqual([]); expect(s.combos).toEqual({}); expect(s.leaves).toBe(41);
  });
  it('a bad combos field is set right', () => {
    const old = JSON.parse(JSON.stringify(newSave())) as Record<string, unknown>;
    old.combos = ['x'];
    expect(migrate(old).combos).toEqual({});
  });
});

describe('the next chapter', () => {
  it('a new adventure points west to the Old Wood, and says nothing of the Hunt-Master', () => {
    const s = newSave();
    expect(nextChapter(s)?.area).toBe('wood');
    const goal = campaignGoal(s, 'green')!;
    expect(goal).toMatch(/Old Wood|mill/);
    expect(goal).not.toMatch(/Hunt/);
  });
  it('Hollow Green has a gate to the training yard', () => {
    const s = newSave(), w = enterArea(statsOf(s), 'green', 'start', s);
    expect(w.exits.some((e) => e.yard && e.door)).toBe(true);
  });
});

describe('the training yard', () => {
  const yard = () => yardWorld(statsOf(newSave()));
  it('has each kind of dummy, a tower to parry, and knots to swing from', () => {
    const w = yard();
    expect(w.foes.map((f) => f.dummy).sort()).toEqual(DUMMIES.map((d) => d.dummy).sort());
    expect(w.turrets).toHaveLength(1);
    expect(w.anchors.filter((a) => a.free)).toHaveLength(KNOTS.length);
  });
  it('dummies take blows but never fall, and never walk off', () => {
    const w = yard(), log = new YardLog(), post = w.foes.find((f) => f.dummy === 'post')!, p = w.player;
    for (let i = 0; i < 30; i++) {
      p.x = post.x - p.w - 6; p.y = post.y + post.h - p.h; p.face = 1; p.lashCd = 0; p.lashT = 0; p.atk = null;
      step(w, { ...none, lash: true }, DT); log.observe(w, DT);
      for (let j = 0; j < 40; j++) { step(w, none, DT); log.observe(w, DT); }
    }
    expect(post.deadT).toBe(0);
    expect(w.foes).toContain(post);
    expect(Math.abs(post.x - DUMMIES[0].x)).toBeLessThan(120);
    expect(log.total).toBeGreaterThan(0);
    expect(log.best).toBeGreaterThan(0);
  });
  it('the mover paces its stretch', () => {
    const w = yard(), m = w.foes.find((f) => f.dummy === 'mover')!, xs: number[] = [];
    for (let t = 0; t < 8; t += DT) { step(w, none, DT); xs.push(m.x); }
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(200);
  });
  it('the armoured dummy keeps its shield to Sprig', () => {
    const w = yard(), a = w.foes.find((f) => f.dummy === 'armour')!;
    w.player.x = a.x + 200; step(w, none, DT); step(w, none, DT);
    expect(a.dir).toBe(1);
    w.player.x = a.x - 200; step(w, none, DT); step(w, none, DT);
    expect(a.dir).toBe(-1);
  });
  it('keeps count: chains, combinations, dodges, parries, the last buttons; and ticks off drills', () => {
    const w = yard(), log = new YardLog();
    w.events = [{ kind: 'chain', x: 0, y: 0, n: 3 }, { kind: 'combo', x: 0, y: 0, id: COMBOS[0].id }, { kind: 'perfect', x: 0, y: 0 }, { kind: 'perfect', x: 0, y: 0 }, { kind: 'perfect', x: 0, y: 0 }, { kind: 'parry', x: 0, y: 0 }];
    log.observe(w, DT);
    expect(log.bestChain).toBe(3);
    expect(log.combos[0]).toBe(COMBOS[0].name);
    expect(log.perfect).toBe(3); expect(log.parry).toBe(1);
    const done = Object.fromEntries(log.drills.map((d) => [d.id, d.done]));
    expect(done).toMatchObject({ chain: true, combo: true, perfect: true, parry: false });
    for (let i = 0; i < 14; i++) log.press(`K${i}`);
    expect(log.presses).toHaveLength(10); expect(log.presses[0]).toBe('K13');
  });
});
