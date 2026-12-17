import { describe, it, expect } from 'vitest';
import { step, makeFoe, newBoss, grappleTarget, wallSide, P, type Input, type World, type Foe } from '../src/sprig/world';
import { enterArea, crossable, HOOK_RUN } from '../src/sprig/areas';
import { newSave, statsOf, migrate, LEVELS, tierOf } from '../src/sprig/rpg';
import { defaultBindings } from '../src/sprig/controls';
import { BUTTONS } from '../src/sprig/pad';
import { GhostTape, GhostPlayer } from '../src/sprig/trials';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const G = 620;

function flat(vine = true): World {
  const s = newSave(); s.level = 5; if (vine) s.bosses = ['gnarl'];
  const w = enterArea(statsOf(s), 'vlei', 'start', s);
  w.solids = [{ kind: 'ground', x: -400, y: G, w: 4000, h: 300 }];
  w.foes = []; w.boss = null; w.thorns = []; w.blooms = []; w.anchors = []; w.sockets = []; w.soils = []; w.movers = []; w.gates = []; w.ladders = []; w.exits = []; w.turrets = []; w.foeShots = []; w.decor = []; w.items = []; w.npcs = []; w.checkpoints = []; w.leaves = []; w.latches = []; w.hookRun = null; w.drops = [];
  const p = w.player; p.x = 300; p.y = G - p.h; p.vx = 0; p.vy = 0; p.onGround = true; p.face = 1;
  run(w, 0.05);
  return w;
}
function run(w: World, secs: number, inp: Partial<Input> = {}) { for (let t = 0; t < secs - 1e-9; t += DT) step(w, { ...none, ...inp }, DT); }
function tap(w: World, inp: Partial<Input> = {}) { step(w, { ...none, ...inp }, DT); }
function foeAt(w: World, dx: number, kind: Foe['kind'] = 'levy'): Foe {
  const p = w.player, f = makeFoe(900 + w.foes.length, kind, p.x + p.w + dx, G, -1000, 4000);
  f.hp = 50; f.dir = -1; f.native = false; f.actT = -999; w.foes.push(f);
  return f;
}

describe('the grapple: what it catches', () => {
  it('the nearest thing in reach ahead; nothing behind, nothing out of reach', () => {
    const w = flat();
    const near = foeAt(w, 120), far = foeAt(w, 200);
    expect(grappleTarget(w, w.player)).toMatchObject({ kind: 'foe', f: near });
    near.x = w.player.x - 200; // now behind him
    expect(grappleTarget(w, w.player)).toMatchObject({ kind: 'foe', f: far });
    far.x = w.player.x + P.grapple.reach + 60;
    expect(grappleTarget(w, w.player)).toBeNull();
  });
  it('not through solid ground', () => {
    const w = flat(), p = w.player;
    foeAt(w, 180);
    w.solids.push({ kind: 'ground', x: p.x + p.w + 60, y: G - 200, w: 40, h: 200 });
    expect(grappleTarget(w, p)).toBeNull();
  });
  it('knots only once the vine is learned; with Up held a knot above wins over a creep', () => {
    const w = flat(), p = w.player;
    w.anchors = [{ x: p.x + 90, y: p.y - 180 }];
    foeAt(w, 120);
    expect(grappleTarget(w, p, true)?.kind).toBe('anchor');
    const v = flat(false);
    v.anchors = [{ x: v.player.x + 90, y: v.player.y - 180 }];
    expect(grappleTarget(v, v.player, true)).toBeNull();
  });
});

describe('the grapple: what it does', () => {
  it('a knot: he swings from it (even from the ground), reeled in to the vine’s length, while R is held', () => {
    const w = flat(), p = w.player;
    w.anchors = [{ x: p.x + 120, y: p.y - 230 }];
    tap(w, { grapple: true });
    expect(p.swing?.by).toBe('grapple');
    expect(p.swing!.len).toBeGreaterThan(P.vine.max);
    run(w, 0.5, { grapple: true });
    expect(p.swing?.len).toBe(P.vine.max);
    expect(p.onGround).toBe(false);
    // let go on the forward swing: he keeps the speed
    run(w, 0.3, { grapple: true, right: true });
    const vx = p.vx; tap(w);
    expect(p.swing ?? null).toBeNull();
    expect(Math.abs(p.vx - vx)).toBeLessThan(60);
  });
  it('a light creep is yanked to him and staggered', () => {
    const w = flat(), f = foeAt(w, 200);
    tap(w, { grapple: true });
    expect(f.vx).toBeLessThan(-300);
    expect(f.hurtT).toBeGreaterThan(0.5);
    expect(w.events.some((e) => e.kind === 'yank')).toBe(true);
  });
  it('something heavy pulls him to it instead, and he stops beside it', () => {
    const w = flat(), p = w.player, b = foeAt(w, 220, 'bulb'), bx = b.x, bvx = b.vx;
    tap(w, { grapple: true });
    expect(p.zip).toBeTruthy();
    expect(Math.abs(b.vx - bvx)).toBeLessThan(P.grapple.yank / 4); // not yanked (only its own amble)
    expect(Math.abs(b.x - bx)).toBeLessThan(2);
    run(w, 0.6);
    expect(p.zip ?? null).toBeNull();
    expect(b.x - (p.x + p.w)).toBeLessThan(40);
    expect(b.x - (p.x + p.w)).toBeGreaterThan(-10);
  });
  it('a boss pulls him in too, and is never moved', () => {
    const w = flat(), p = w.player;
    const b = newBoss('gnarl', { x0: 0, x1: 3000, floor: G }, p.x + 260); b.state = 'stalk'; b.y = G - b.h; w.boss = b;
    tap(w, { grapple: true });
    expect(p.zip?.boss).toBe(true);
    run(w, 0.6);
    expect(Math.abs(b.x - (p.x + p.w))).toBeLessThan(60);
  });
  it('a latch hauls its bramble gate up', () => {
    const w = flat(), p = w.player;
    w.gates = [{ id: 'g1', x: p.x + 200, y: G - 300, w: 40, h: 300, hp: 4, broken: false, need: 2 }];
    w.latches = [{ x: p.x + 220, y: G - 120, gate: 'g1', pulled: false }];
    tap(w, { grapple: true });
    expect(w.gates[0].broken).toBe(true);
    expect(w.events.some((e) => e.kind === 'gate' && e.id === 'g1')).toBe(true);
  });
  it('a dropped leaf is pulled in', () => {
    const w = flat(), p = w.player;
    w.drops = [{ kind: 'leaf', x: p.x + 200, y: G - 16, vx: 0, vy: 0, t: 1, onGround: true, w: 16, h: 16 }];
    tap(w, { grapple: true }); run(w, 0.1);
    expect(w.drops.length).toBe(0);
  });
  it('with nothing in reach the line comes back empty, and there is a short wait', () => {
    const w = flat();
    tap(w, { grapple: true });
    expect(w.events.find((e) => e.kind === 'grapple')?.id).toBe('miss');
    expect(w.player.grappleCd).toBeGreaterThan(0);
  });
});

describe('the line of knots', () => {
  it('begins on the first knot, ends if he touches the ground, and is won at the ring', () => {
    const w = flat(), p = w.player;
    w.anchors = [{ x: p.x + 120, y: G - 260 }];
    w.hookRun = { anchors: [0], ring: { x: p.x + 2000, y: G - 260, w: 100, h: 200 }, state: 'idle', sap: 16 };
    tap(w, { grapple: true });
    expect(w.hookRun.state).toBe('on');
    run(w, 1.2); // let go at once: he drops to the floor
    expect(w.hookRun.state).toBe('idle');
    tap(w, { grapple: true });
    expect(w.hookRun.state).toBe('on');
    p.swing = null; p.x = w.hookRun.ring.x + 20; p.y = w.hookRun.ring.y + 40; p.onGround = false; p.vy = 0;
    tap(w);
    expect(w.hookRun.state).toBe('done');
    expect(w.events.find((e) => e.kind === 'hookRun')?.sap).toBe(16);
  });
  it('is placed only where it can be crossed, in most chapters from the second on', () => {
    let placed = 0;
    for (const area of LEVELS) {
      const s = newSave(); s.level = 10;
      const w = enterArea(statsOf(s), area, 'west', s);
      if (tierOf(area) < 2) { expect(w.hookRun).toBeNull(); continue; }
      if (!w.hookRun) continue;
      placed++;
      expect(w.hookRun.anchors).toHaveLength(HOOK_RUN.knots);
      expect(crossable(w, w.hookRun, w.anchors)).toBe(true);
    }
    expect(placed).toBeGreaterThanOrEqual(6);
  });
  it('saves remember which lines were crossed (and older saves gain the list)', () => {
    expect(newSave().hookRuns).toEqual([]);
    expect(migrate({ version: 2, level: 3 }).hookRuns).toEqual([]);
  });
});

describe('walls', () => {
  /** A tall wall to Sprig's right, him in the air against it. */
  function walled() {
    const w = flat(), p = w.player;
    w.solids.push({ kind: 'ground', x: 400, y: G - 900, w: 60, h: 900 });
    p.x = 400 - p.w; p.y = G - 700; p.onGround = false; p.vy = 0; p.coyote = 0;
    run(w, 0.05, { right: true });
    return w;
  }
  it('knows when he is against one; ledges and short ones are not walls', () => {
    const w = walled();
    expect(wallSide(w, w.player)).toBe(1);
    const v = flat(); v.solids.push({ kind: 'ledge', x: 400, y: G - 500, w: 60, h: 500 });
    v.player.x = 400 - v.player.w; v.player.y = G - 300;
    expect(wallSide(v, v.player)).toBe(0);
    const s = flat(); s.solids.push({ kind: 'ground', x: 400, y: G - 300, w: 60, h: 30 });
    s.player.x = 400 - s.player.w; s.player.y = G - 310;
    expect(wallSide(s, s.player)).toBe(0);
  });
  it('pressed against it while falling, he slides down slowly', () => {
    const w = walled();
    run(w, 0.5, { right: true });
    expect(w.player.vy).toBeLessThanOrEqual(P.wall.slide + 1);
    const v = walled();
    run(v, 0.5);
    expect(v.player.vy).toBeGreaterThan(P.wall.slide * 2);
  });
  it('jump kicks him up and away; not off the same wall again until he lands', () => {
    const w = walled(), p = w.player;
    tap(w, { right: true, jump: true });
    expect(w.events.some((e) => e.kind === 'wallJump')).toBe(true);
    expect(p.vx).toBeLessThan(-200); expect(p.vy).toBeLessThan(-300);
    // steer back onto the same wall and try again: nothing
    p.x = 400 - p.w; p.vx = 0; p.vy = 50; run(w, 0.05, { right: true });
    tap(w, { right: true }); tap(w, { right: true, jump: true });
    expect(w.events.some((e) => e.kind === 'wallJump')).toBe(false);
  });
  it('two walls close together can be climbed by kicking from one to the other', () => {
    const w = flat(), p = w.player;
    w.solids.push({ kind: 'ground', x: 200, y: G - 700, w: 40, h: 700 }, { kind: 'ground', x: 340, y: G - 700, w: 40, h: 700 });
    p.x = 240; p.y = G - p.h - 1; p.onGround = true;
    const y0 = p.y;
    // jump (held), then each time he meets a wall, press jump again (held a moment) to kick off toward the other
    let hold = 24;
    for (let i = 0; i < 360; i++) {
      const toward = p.vx > 0 ? 1 : p.vx < 0 ? -1 : 1;
      let jump = hold > 0;
      if (hold > 0) hold--;
      else if (p.wall && !w.held.jump) { jump = true; hold = 14; }
      step(w, { ...none, right: toward > 0, left: toward < 0, jump }, DT);
    }
    expect(p.y).toBeLessThan(y0 - 250);
  });
});

describe('controls', () => {
  it('R grapples by default (O as the spare), LT on a pad, and the ghost tape keeps it', () => {
    expect(defaultBindings().grapple).toEqual(['KeyR', 'KeyO']);
    expect(BUTTONS[6]).toBe('grapple');
    expect(BUTTONS[7]).toBe('dash');
    const t = new GhostTape(); t.push({ ...none, grapple: true, right: true });
    expect(new GhostPlayer(t.data).next()).toMatchObject({ grapple: true, right: true });
  });
});
