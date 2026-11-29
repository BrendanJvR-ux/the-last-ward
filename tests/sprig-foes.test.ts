import { describe, it, expect } from 'vitest';
import { newWorld, step, makeFoe, P, type Input, type World, type FoeKind } from '../src/sprig/world';
import { statsOf, newSave, LEVEL_SAP, gainSap, buy } from '../src/sprig/rpg';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const run = (w: World, secs: number, inp: Partial<Input> = {}) => { for (let t = 0; t < secs; t += DT) step(w, { ...none, ...inp }, DT); };
/** Sprig on the first stretch of ground with one foe ahead of him. */
function duel(kind: FoeKind, gap = 60, w = newWorld()) {
  const f = makeFoe(900, kind, 400, 600, 100, 860);
  w.foes = [f];
  f.x = w.player.x + w.player.w + gap; f.y = 600 - f.h;
  w.player.y = 600 - w.player.h; w.player.face = 1;
  run(w, 0.05);
  return { w, f };
}

describe('the later creeps of the downs', () => {
  it('every new kind is on the stage', () => {
    const kinds = new Set(newWorld().foes.map((f) => f.kind));
    for (const k of ['runner', 'pincushion', 'lancer', 'bulb'] as const) expect(kinds.has(k)).toBe(true);
  });

  it('a Restio Runner dashes and hops at Sprig, and falls to one blow', () => {
    const { w, f } = duel('runner', 180);
    const x0 = f.x;
    let hopped = false;
    for (let t = 0; t < 0.6; t += DT) { step(w, none, DT); if (!f.onGround) hopped = true; }
    expect(f.x).toBeLessThan(x0);
    expect(hopped).toBe(true);
    expect(P.runner.hp).toBe(1);
  });

  it("a Pincushion Warden's shield turns a whip from the front, but not from behind", () => {
    const { w, f } = duel('pincushion', 30);
    f.leapCd = 99;
    run(w, 0.05, { lash: true }); run(w, 0.4);
    expect(f.hp).toBe(P.pincushion.hp); // blocked
    // now from behind: Sprig on its far side, striking its back before it can turn
    w.player.x = f.x - w.player.w - 10; w.player.y = 600 - w.player.h; w.player.face = 1;
    f.dir = -1; f.actT = 0; // facing away from him
    w.player.x = f.x + f.w + 10; w.player.face = -1;
    let hit = false;
    step(w, { ...none, lash: true }, DT);
    for (let t = 0; t < 0.3; t += DT) { step(w, none, DT); hit ||= w.events.some((e) => e.kind === 'hit'); }
    expect(hit).toBe(true);
    expect(f.hp).toBeLessThan(P.pincushion.hp);
  });

  it('heavy blows break through the shield', () => {
    const s = newSave(); gainSap(s, LEVEL_SAP[4]); s.leaves = 99; buy(s, 'main', 'hammer');
    const { w, f } = duel('pincushion', 20, newWorld(statsOf(s)));
    run(w, 0.05, { lash: true }); run(w, 0.6);
    expect(f.hp).toBeLessThan(P.pincushion.hp);
  });

  it('a Cone-Bush Lancer throws its lance at Sprig from range, and it hurts', () => {
    const { w, f } = duel('lancer', 220);
    f.dir = -1;
    let thrown = false;
    const hp = w.player.hp;
    for (let t = 0; t < 2 && w.player.hp === hp; t += DT) { step(w, none, DT); if (w.foeShots.length) thrown = true; }
    expect(thrown).toBe(true);
    expect(w.player.hp).toBe(hp - 1);
  });

  it('a Bulb Mother drops buds while Sprig is near, keeping only a few alive', () => {
    const { w, f } = duel('bulb', 300);
    run(w, P.bulb.every * (P.bulb.keep + 3));
    const buds = w.foes.filter((b) => b.kind === 'bud' && b.mother === f.id);
    expect(buds.length).toBeGreaterThan(0);
    expect(buds.length).toBeLessThanOrEqual(P.bulb.keep);
  });
});
