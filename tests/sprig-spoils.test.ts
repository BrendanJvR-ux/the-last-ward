import { describe, it, expect } from 'vitest';
import { newWorld, step, makeFoe, P, type Input, type World } from '../src/sprig/world';
import { SAP } from '../src/sprig/rpg';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const run = (w: World, secs: number, inp: Partial<Input> = {}) => { for (let t = 0; t < secs; t += DT) step(w, { ...none, ...inp }, DT); };
/** Bring down a creep of this kind right in front of Sprig with one blow (its health set to 1); returns what happened. */
function felled(w: World, kind: Parameters<typeof makeFoe>[1]) {
  const f = makeFoe(800 + w.foes.length + w.kills * 10 + Math.floor(Math.random() * 1e6), kind, 0, 600, 100, 860);
  f.native = true; f.hp = 1; f.spawned = 99; /* no buds, so only this creep falls */ f.x = w.player.x + w.player.w + 20; f.y = 600 - f.h; f.minX = f.x - 1; f.maxX = f.x + f.w + 1; f.dir = 1;
  w.foes.push(f);
  w.player.invuln = 5; w.player.lashCd = 0; w.player.lashT = 0;
  w.player.atk = undefined; w.player.abuf = undefined; w.player.comboWin = 0; w.player.chain = -1; // each a fresh Root Lash
  const events: World['events'] = [];
  step(w, { ...none, lash: true }, DT); events.push(...w.events);
  for (let t = 0; t < 0.3; t += DT) { step(w, none, DT); events.push(...w.events); }
  return events;
}
function fresh() { const w = newWorld(); w.foes = []; w.boss = null; w.player.y = 600 - w.player.h; w.player.face = 1; run(w, 0.05); return w; }

describe('why bring creeps down', () => {
  it('a Bulb Mother always leaves leaves and nectar, and they can be picked up', () => {
    const w = fresh();
    w.player.hp = 1;
    const events = felled(w, 'bulb');
    // walk over where they fell: near ones are drawn in to him
    for (let t = 0; t < 2.5; t += DT) { step(w, { ...none, right: t < 0.6, left: t > 1.2 && t < 2 }, DT); events.push(...w.events); }
    expect(events.filter((e) => e.kind === 'leaf')).toHaveLength(P.spoils.leaves.bulb);
    expect(events.some((e) => e.kind === 'nectar')).toBe(true);
    expect(w.player.hp).toBe(2);
  });

  it('quick kills build a hunt chain that doubles, then triples, the sap', () => {
    const w = fresh();
    const saps: number[] = [];
    for (let i = 0; i < 6; i++) saps.push(...felled(w, 'levy').filter((e) => e.kind === 'fell').map((e) => e.sap!));
    expect(saps).toHaveLength(6);
    expect(saps[0]).toBe(SAP.levy);
    expect(saps[2]).toBe(SAP.levy * 2);
    expect(saps[5]).toBe(SAP.levy * 3);
    expect(w.chain.best).toBe(6);
  });

  it('the chain lapses if Sprig waits too long', () => {
    const w = fresh();
    felled(w, 'levy');
    run(w, P.spoils.chainT + 0.2);
    expect(w.chain.n).toBe(0);
  });

  it('every one of the stage’s creeps brought down is a clean sweep at the gate', () => {
    const w = newWorld(); w.boss = null;
    expect(w.foesTotal).toBe(w.foes.length);
    w.kills = w.foesTotal;
    w.player.x = w.goal.x + 10; w.player.y = w.goal.y + 40; step(w, none, DT);
    expect(w.events.some((e) => e.kind === 'sweep' && e.n === P.spoils.sweepLeaves)).toBe(true);
    const v = newWorld(); v.boss = null; v.kills = v.foesTotal - 1;
    v.player.x = v.goal.x + 10; v.player.y = v.goal.y + 40; step(v, none, DT);
    expect(v.events.some((e) => e.kind === 'sweep')).toBe(false);
  });
});
