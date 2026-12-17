import { describe, it, expect } from 'vitest';
import { step, type Input, type World } from '../src/sprig/world';
import { enterArea, ENTRIES } from '../src/sprig/areas';
import { newSave, statsOf, gainSap, LEVEL_SAP, buy, canBuy, GROWTH, type AreaId } from '../src/sprig/rpg';
import { talk, marks } from '../src/sprig/talk';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const run = (w: World, secs: number, inp: Partial<Input> = {}) => { for (let t = 0; t < secs && !w.exitTo; t += DT) step(w, { ...none, ...inp }, DT); };
const AREAS: AreaId[] = ['green', 'downs', 'tunnel', 'wood', 'barrows', 'mountain'];
/** A save with every level open (the bosses before the Downs brought down), so any way can be walked. */
const save = () => { const s = newSave(); gainSap(s, LEVEL_SAP[GROWTH.sprig]); s.pending = 0; s.bosses.push('gnarl', 'pincushion', 'burrow', 'wight'); return s; };
const at = (area: AreaId, entry: string, s = save()) => { const w = enterArea(statsOf(s), area, entry, s); w.foes = []; w.boss = null; run(w, 0.3); return w; };

describe('the world, side-on', () => {
  it('every way out leads to a real area and a real way in', () => {
    for (const a of AREAS) {
      const w = enterArea(statsOf(save()), a, Object.keys(ENTRIES[a])[0], save());
      for (const e of w.exits) expect(ENTRIES[e.to][e.entry], `${a} -> ${e.to}.${e.entry}`).toBeDefined();
    }
  });

  it('every area can be reached from Hollow Green', () => {
    const seen = new Set<AreaId>(['green']), todo: AreaId[] = ['green'];
    while (todo.length) {
      const a = todo.pop()!;
      for (const e of enterArea(statsOf(save()), a, Object.keys(ENTRIES[a])[0], save()).exits) if (!seen.has(e.to)) { seen.add(e.to); todo.push(e.to); }
    }
    expect([...seen].sort()).toEqual([...AREAS].sort());
  });

  it('walking off the green east leads to the downs, and west to the wood', () => {
    const w = at('green', 'start');
    run(w, 12, { right: true });
    expect(w.exitTo).toEqual({ to: 'downs', entry: 'start' });
    const v = at('green', 'start');
    run(v, 12, { left: true });
    expect(v.exitTo).toEqual({ to: 'wood', entry: 'east' });
  });

  it('the Old Wood leads west to the Mountain Road, and back', () => {
    const w = at('wood', 'east'); w.player.x = 60; run(w, 4, { left: true });
    expect(w.exitTo).toEqual({ to: 'mountain', entry: 'east' });
    const m = at('mountain', 'east'); run(m, 4, { right: true });
    expect(m.exitTo).toEqual({ to: 'wood', entry: 'west' });
  });

  it('the Mountain Road ends at a rockfall in the west', () => {
    const m = at('mountain', 'east'); m.player.x = 200; m.player.y = 620 - m.player.h; run(m, 3, { left: true });
    expect(m.exitTo).toBeNull();
    expect(m.player.x).toBeGreaterThanOrEqual(-2);
  });

  it('hadedas feed until Sprig comes close, then take off calling', () => {
    const m = at('mountain', 'east');
    const birds = m.decor.filter((d) => d.kind === 'hadeda');
    expect(birds.length).toBeGreaterThan(2);
    expect(birds.every((d) => d.flown === undefined)).toBe(true);
    const b = birds[0]; m.player.x = b.x + 100; m.player.y = b.y - m.player.h;
    let called = false;
    for (let t = 0; t < 0.2; t += 1 / 120) { step(m, none, 1 / 120); called ||= m.events.some((e) => e.kind === 'hadeda'); }
    expect(called).toBe(true);
    expect(b.flown).toBeGreaterThan(0);
  });

  it('the well is a door: walking past it does nothing, pressing E beside it climbs down', () => {
    const w = at('green', 'well');
    run(w, 0.3);
    expect(w.exitTo).toBeNull();
    w.player.x = 1318; run(w, 0.1);
    expect(w.doorHere).not.toBeNull();
    step(w, { ...none, interact: true }, DT);
    expect(w.exitTo).toEqual({ to: 'tunnel', entry: 'shaft' });
  });

  it('in the tunnel, the ladder climbs back up to the green', () => {
    const w = at('tunnel', 'shaft');
    run(w, 1.5); // falls to the foot of the ladder
    expect(w.player.onGround).toBe(true);
    run(w, 4, { up: true });
    expect(w.exitTo).toEqual({ to: 'green', entry: 'well' });
  });

  it('the bramble wall in the tunnel turns a whip but breaks under a hammer', () => {
    const strikeWall = (s = save()) => {
      const w = at('tunnel', 'east', s);
      const g = w.gates[0];
      w.player.x = g.x + g.w + 6; w.player.face = -1; run(w, 0.2);
      for (let i = 0; i < 4; i++) { w.player.lashCd = 0; w.player.lashT = 0; step(w, { ...none, lash: true }, DT); run(w, 0.6); }
      return g;
    };
    expect(strikeWall().broken).toBe(false);
    const s = save(); gainSap(s, LEVEL_SAP[4] - s.sap); s.pending = 0; s.leaves = 99; buy(s, 'main', 'hammer');
    expect(strikeWall(s).broken).toBe(true);
  });

  it('a broken gate stays broken, and a found sail stays found', () => {
    const s = save(); s.gates.push('gate_tunnel'); s.sails.push('sail_wood');
    expect(enterArea(statsOf(s), 'tunnel', 'shaft', s).gates[0].broken).toBe(true);
    expect(enterArea(statsOf(s), 'wood', 'east', s).items.find((i) => i.id === 'sail_wood')!.got).toBe(true);
  });

  it('a chest opens when Sprig reaches it and gives up its sail', () => {
    const w = at('tunnel', 'shaft');
    const c = w.items.find((i) => i.kind === 'chest')!;
    w.player.x = c.x - 4; w.player.y = c.y + c.h - w.player.h; step(w, none, DT);
    expect(c.got).toBe(true);
    const sail = w.items.find((i) => i.id === 'sail_tunnel')!;
    w.player.x = sail.x; w.player.y = sail.y; let got = false;
    for (let t = 0; t < 0.2; t += DT) { step(w, none, DT); got ||= w.events.some((e) => e.kind === 'item' && e.id === 'sail_tunnel'); }
    expect(got).toBe(true);
  });

  it('people can be talked to when Sprig is close', () => {
    const w = at('green', 'start');
    const miller = w.npcs.find((n) => n.id === 'miller')!;
    w.player.x = miller.x + 20; run(w, 0.1);
    expect(w.talkTo).toBe('miller');
    step(w, { ...none, interact: true }, DT);
    expect(w.events.some((e) => e.kind === 'talk' && e.id === 'miller')).toBe(true);
  });
});

describe('quests', () => {
  it("the Miller's sails: given, counted, and handed in for a reward and a turning mill", () => {
    const s = save();
    expect(marks(s).miller).toBe('!');
    talk(s, 'miller').choices[0].act!(s);
    expect(s.quests.sails).toBe('active');
    s.sails.push('sail_tunnel', 'sail_wood', 'sail_downs');
    expect(talk(s, 'miller').lines[0]).toMatch(/3 of 4/);
    s.sails.push('sail_barrows');
    expect(marks(s).miller).toBe('?');
    const leaves = s.leaves;
    talk(s, 'miller').choices[0].act!(s);
    expect(s.quests.sails).toBe('done');
    expect(s.leaves).toBe(leaves + 30);
    expect(s.owned.charm).toContain('protea');
  });

  it("Gander's collars: war dogs drop collars only while his quest is on", () => {
    const off = enterArea(statsOf(save()), 'wood', 'east', save());
    expect(off.wantCollars).toBe(false);
    const s = save(); talk(s, 'gander').choices[0].act!(s);
    expect(enterArea(statsOf(s), 'wood', 'east', s).wantCollars).toBe(true);
    s.collars = 5;
    talk(s, 'gander').choices[0].act!(s);
    expect(s.quests.collars).toBe('done');
    expect(s.picks).toContain('double');
  });

  it('the Hunt: the wizard sends Sprig (once the Downs are open), and pays out once the Hunt-Master has fallen', () => {
    const s = save();
    s.bosses = ['gnarl', 'pincushion', 'burrow', 'wight'];
    talk(s, 'wizard').choices[0].act!(s);
    expect(s.quests.hunt).toBe('active');
    expect(talk(s, 'wizard').lines[0]).toMatch(/Barrow Lift/);
    s.bossBeaten = true;
    expect(marks(s).wizard).toBe('?');
    talk(s, 'wizard').choices[0].act!(s);
    expect(s.quests.hunt).toBe('done');
    expect(enterArea(statsOf(s), 'downs', 'start', s).boss).toBeNull();
  });

  it("Mevrou Hadeda's eggs: three on the Mountain Road, picked up, kept, and handed in for a gift", () => {
    const s = save();
    expect(marks(s).hadeda).toBe('!');
    talk(s, 'hadeda').choices[0].act!(s);
    expect(s.quests.eggs).toBe('active');
    const w = enterArea(statsOf(s), 'mountain', 'east', s); w.foes = [];
    const eggs = w.items.filter((i) => i.kind === 'egg');
    expect(eggs).toHaveLength(3);
    const e = eggs[0]; w.player.x = e.x; w.player.y = e.y + e.h - w.player.h;
    step(w, none, DT);
    expect(w.events.some((ev) => ev.kind === 'item' && ev.id === e.id)).toBe(true);
    s.eggs.push(e.id);
    expect(enterArea(statsOf(s), 'mountain', 'east', s).items.find((i) => i.id === e.id)!.got).toBe(true);
    expect(talk(s, 'hadeda').lines[0]).toMatch(/1 of 3/);
    s.eggs.push('egg_shelf', 'egg_rockfall');
    expect(marks(s).hadeda).toBe('?');
    talk(s, 'hadeda').choices[0].act!(s);
    expect(s.quests.eggs).toBe('done');
    expect(s.owned.charm).toContain('quill');
    expect(canBuy(save(), 'charm', 'quill').ok).toBe(false);
    s.equip.charm = 'quill';
    expect(statsOf(s).runMax).toBeGreaterThan(statsOf({ ...s, equip: { ...s.equip, charm: 'none' } }).runMax);
  });

  it('the heron opens her stall', () => {
    expect(talk(save(), 'heron').choices.some((c) => c.shop)).toBe(true);
  });
});
