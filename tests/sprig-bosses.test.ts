import { describe, it, expect } from 'vitest';
import { step, arenaWalls, BOSSES, bossLeaves, type Input, type World, type BossKind } from '../src/sprig/world';
import { enterArea, ENTRIES } from '../src/sprig/areas';
import { newSave, statsOf, gainSap, LEVEL_SAP, GROWTH, tierOf, type AreaId } from '../src/sprig/rpg';
import { CHAPTERS, tokenIds } from '../src/sprig/story';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
/** A save with every chapter's work done, so each boss will face Sprig. */
const save = () => { const s = newSave(); gainSap(s, LEVEL_SAP[GROWTH.sprig]); s.pending = 0; s.tokens = CHAPTERS.flatMap((c) => tokenIds(c.area)); return s; };
const WHERE: [AreaId, BossKind][] = [['wood', 'gnarl'], ['tunnel', 'burrow'], ['barrows', 'wight'], ['mountain', 'pincushion'], ['vines', 'vine'],
  ['vlei', 'pelican'], ['fourteen', 'silverfish'], ['pans', 'ram'], ['pass', 'dassie'], ['light', 'moth'], ['gorge', 'spanback'], ['kite', 'kite'], ['ward', 'coat'], ['keep', 'keeper']];

/** Sprig stepped into the middle of an area's arena, with only the boss for company. */
function inArena(area: AreaId, s = save()) {
  const w = enterArea(statsOf(s), area, Object.keys(ENTRIES[area])[0], s);
  w.foes = [];
  const a = w.boss!.arena;
  w.player.x = (a.x0 + a.x1) / 2 - (w.boss!.x > (a.x0 + a.x1) / 2 ? 120 : -120); w.player.y = a.floor - w.player.h;
  step(w, none, DT);
  w.player.hp = 99;
  return w;
}
const run = (w: World, secs: number) => { for (let t = 0; t < secs; t += DT) step(w, none, DT); };

describe('a boss in every wild place', () => {
  it('each wild place has its own boss; Hollow Green has none', () => {
    for (const [area, kind] of WHERE) expect(enterArea(statsOf(save()), area, Object.keys(ENTRIES[area])[0], save()).boss?.kind).toBe(kind);
    expect(enterArea(statsOf(save()), 'downs', 'start', save()).boss?.kind).toBe('huntmaster');
    expect(enterArea(statsOf(save()), 'green', 'start', save()).boss).toBeNull();
  });

  it('each waits asleep until Sprig steps into its arena, then the bramble closes', () => {
    for (const [area] of WHERE) {
      const w = enterArea(statsOf(save()), area, Object.keys(ENTRIES[area])[0], save());
      expect(w.boss!.state, area).toBe('asleep');
      step(w, none, DT);
      expect(w.boss!.state, `${area}: not on arrival`).toBe('asleep');
      const v = inArena(area);
      expect(v.boss!.state, area).not.toBe('asleep');
      expect(arenaWalls(v.boss!), area).toHaveLength(2);
      expect(v.events.some((e) => e.kind === 'arena' && e.id === v.boss!.kind)).toBe(true);
    }
  });

  it('each works through its round: it throws, calls (or bristles), and is winded', () => {
    for (const [area, kind] of WHERE) {
      const w = inArena(area), K = BOSSES[kind];
      const seen = new Set<string>(); let shots = 0, called = 0;
      for (let t = 0; t < 16; t += DT) {
        step(w, none, DT); w.player.hp = 99;
        seen.add(w.boss!.state);
        shots = Math.max(shots, w.foeShots.filter((l) => l.kind === K.shot).length);
        if (K.summon) called = Math.max(called, w.foes.filter((f) => f.kind === K.summon).length);
      }
      for (const s of K.round) expect(seen.has(s), `${kind} ${s}`).toBe(true);
      expect(seen.has('winded'), kind).toBe(true);
      expect(shots, kind).toBeGreaterThan(0);
      if (K.summon && K.summons) expect(called, kind).toBeGreaterThan(0);
    }
  });

  it('waits, asleep, until the chapter\u2019s work is done, and says what is left', () => {
    const s = newSave(); s.tokens = [];
    const w = enterArea(statsOf(s), 'vlei', 'west', s); w.foes = []; w.turrets = [];
    const a = w.boss!.arena;
    w.player.x = (a.x0 + a.x1) / 2; w.player.y = a.floor - w.player.h; step(w, none, DT);
    expect(w.boss!.state).toBe('asleep');
    expect(w.floats.some((f) => /First: reed channels crossed 0 of 3/.test(f.text))).toBe(true);
    for (const it of w.items.filter((i) => i.kind === 'token')) { w.player.x = it.x; w.player.y = it.y + it.h - w.player.h; step(w, none, DT); }
    expect(w.objective).toMatchObject({ got: 3, need: 3 });
    w.player.x = (a.x0 + a.x1) / 2; w.player.y = a.floor - w.player.h; w.lockT = 0; step(w, none, DT);
    expect(w.boss!.state).not.toBe('asleep');
  });

  it('the Keeper calls up a lancer only once she is angry', () => {
    const w = inArena('keep'), b = w.boss!;
    b.hp = Math.floor(b.maxHp / 2);
    let called = 0;
    for (let t = 0; t < 16; t += DT) { step(w, none, DT); w.player.hp = 99; called = Math.max(called, w.foes.filter((f) => f.kind === 'lancer').length); }
    expect(called).toBeGreaterThan(0);
  });

  it('a boss that wins comes back at this level\u2019s strength, not the first level\u2019s', () => {
    const w = inArena('keep'), full = w.boss!.maxHp;
    expect(full).toBeGreaterThan(BOSSES.keeper.hp);
    w.player.hp = 1; w.player.y = w.height + 100; step(w, none, DT);
    expect(w.deaths).toBe(1);
    expect(w.boss!.maxHp).toBe(full); expect(w.boss!.hp).toBe(full);
  });

  it('flat shots skim at knee height, so a jump clears them', () => {
    for (const area of ['fourteen', 'light', 'kite'] as AreaId[]) {
      const w = inArena(area), a = w.boss!.arena;
      let seen = 0;
      for (let t = 0; t < 12; t += DT) {
        step(w, none, DT); w.player.hp = 99;
        if (w.boss!.state === 'spear') for (const l of w.foeShots.filter((l) => l.kind === BOSSES[w.boss!.kind].shot && l.t < 0.05)) { seen++; expect(l.vy, area).toBe(0); expect(l.y, area).toBe(a.floor - 26); }
      }
      expect(seen, area).toBeGreaterThan(0);
    }
  });

  it('the Burrow Mother never leaps into the tunnel roof', () => expect(BOSSES.burrow.round).not.toContain('leap'));

  it('brought down, each spills its leaves, pays sap, and the walls open', () => {
    for (const [area, kind] of WHERE) {
      const w = inArena(area), b = w.boss!, leaves = w.leaves.length;
      b.state = 'winded'; b.t = 0; b.hp = 1;
      // Old Gnarl's last third is his last door: two already freed
      if (kind === 'gnarl') b.doors = 2;
      w.player.x = b.x - w.player.w - 4; w.player.face = 1; w.player.y = b.arena.floor - w.player.h;
      let fell = false;
      for (let i = 0; i < 40 && !fell; i++) {
        w.player.lashCd = 0; w.player.lashT = 0; b.state = 'winded'; b.t = 0;
        // Old Gnarl falls only to the last door, loose by his arm stuck in the bank
        if (kind === 'gnarl') { b.state = 'stuck'; b.dir = -1; b.strikeX = b.x - 90; }
        step(w, { ...none, lash: true }, DT); for (let j = 0; j < 30; j++) { step(w, none, DT); fell ||= w.events.some((e) => e.kind === 'bossFell' && e.id === kind); }
        w.player.x = b.x - w.player.w - 4;
      }
      expect(fell, kind).toBe(true);
      expect(b.state).toBe('fallen');
      expect(w.leaves.length - leaves).toBe(bossLeaves(kind, tierOf(area)));
      expect(w.exits.some((e) => e.home && e.to === 'green'), `${kind}: the road home`).toBe(true);
      expect(arenaWalls(b)).toHaveLength(0);
    }
  });

  it('a boss brought down stays down', () => {
    const s = save(); s.bosses.push('gnarl', 'wight');
    expect(enterArea(statsOf(s), 'wood', 'east', s).boss).toBeNull();
    expect(enterArea(statsOf(s), 'barrows', 'west', s).boss).toBeNull();
    expect(enterArea(statsOf(s), 'mountain', 'east', s).boss?.kind).toBe('pincushion');
  });

  it('falling in the fight sets the boss back, whole and asleep, and clears what it called up', () => {
    const w = inArena('wood'); const home = w.boss!.homeX;
    run(w, 12);
    w.boss!.hp = 5; w.boss!.phase = 3; w.player.hp = 1; w.player.invuln = 0;
    // a hurt that ends him
    w.foeShots.push({ kind: 'acorn', x: w.player.x + w.player.w / 2, y: w.player.y + w.player.h / 2, vx: 0, vy: 0, t: 0 });
    step(w, none, DT);
    expect(w.deaths).toBe(1);
    expect(w.boss!.state).toBe('asleep');
    expect(w.boss!.hp).toBe(BOSSES.gnarl.hp);
    expect(w.boss!.x).toBe(home);
    expect(w.foes.filter((f) => f.kind === 'runner' && !f.native)).toHaveLength(0);
  });

  it("the Old Pincushion guards Mevrou Hadeda's rockfall egg", () => {
    const w = enterArea(statsOf(save()), 'mountain', 'east', save());
    const egg = w.items.find((i) => i.id === 'egg_rockfall')!, a = w.boss!.arena;
    expect(egg.x).toBeGreaterThanOrEqual(a.x0); expect(egg.x + egg.w).toBeLessThanOrEqual(a.x1);
  });
});
