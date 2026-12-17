import { describe, it, expect } from 'vitest';
import { step, makeFoe, newBoss, P, type Input, type World, type Foe } from '../src/sprig/world';
import { enterArea } from '../src/sprig/areas';
import { newSave, statsOf } from '../src/sprig/rpg';
import { ATTACKS, COMBAT, chooseAttack, bounceAt, liftFor, pierceAt, plungeBonus, total, canBuffer, canLink } from '../src/sprig/combat';
import { GhostTape, GhostPlayer } from '../src/sprig/trials';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const G = 620;

/** A long flat floor with nothing on it, Sprig standing at x 300 facing right. */
function flat(): World {
  const s = newSave(); s.level = 5;
  const w = enterArea(statsOf(s), 'vlei', 'start', s);
  w.solids = [{ kind: 'ground', x: -400, y: G, w: 4000, h: 300 }];
  w.foes = []; w.boss = null; w.thorns = []; w.blooms = []; w.anchors = []; w.sockets = []; w.soils = []; w.movers = []; w.gates = []; w.ladders = []; w.exits = []; w.turrets = []; w.foeShots = []; w.decor = []; w.items = []; w.npcs = []; w.checkpoints = []; w.leaves = [];
  const p = w.player; p.x = 300; p.y = G - p.h; p.vx = 0; p.vy = 0; p.onGround = true; p.face = 1;
  run(w, 0.05);
  return w;
}
function run(w: World, secs: number, inp: Partial<Input> = {}) { for (let t = 0; t < secs - 1e-9; t += DT) step(w, { ...none, ...inp }, DT); }
/** A press: down for one step, then released. */
function tap(w: World, inp: Partial<Input> = {}) { step(w, { ...none, ...inp }, DT); }
/** A foe standing just in front of Sprig, tough enough not to fall. */
function dummy(w: World, kind: Foe['kind'] = 'levy', gap = 20, hp = 100): Foe {
  const p = w.player, f = makeFoe(900, kind, p.x + p.w + gap, G, -1000, 4000);
  f.hp = hp; f.dir = -1; f.native = false; w.foes = [f];
  return f;
}
/** Each attack the world began, in order (from its 'lash' events). */
function attacksDuring(w: World, secs: number, inputs: (i: number) => Partial<Input>): string[] {
  const out: string[] = [];
  for (let i = 0; i * DT < secs; i++) { step(w, { ...none, ...inputs(i) }, DT); for (const e of w.events) if (e.kind === 'lash') out.push(e.id!); }
  return out;
}

describe('the Root Whip: the three-hit chain', () => {
  it('X, X, X makes Root Lash, Returning Thorn and Bramble Breaker, for 1, 1.2 and 1.8 times the damage', () => {
    const w = flat(), f = dummy(w);
    const seen: { id: string; dmg: number }[] = [];
    for (const id of ['lash1', 'lash2', 'lash3']) {
      // set the foe back in front each time (the blows knock it away), then press
      f.x = w.player.x + w.player.w + 10; f.y = G - f.h; f.vx = 0; f.vy = 0; f.onGround = true; f.hurtT = 0;
      const hp = f.hp;
      tap(w, { lash: true });
      expect(w.player.atk?.id).toBe(id);
      run(w, total(ATTACKS[id as 'lash1']) + 0.01);
      seen.push({ id, dmg: Math.round((hp - f.hp) * 100) / 100 });
    }
    expect(seen).toEqual([{ id: 'lash1', dmg: 1 }, { id: 'lash2', dmg: 1.2 }, { id: 'lash3', dmg: 1.8 }]);
  });

  it('the chain starts over once the window has passed', () => {
    const w = flat();
    tap(w, { lash: true }); run(w, total(ATTACKS.lash1) + 0.02);
    tap(w, { lash: true }); expect(w.player.atk?.id).toBe('lash2');
    run(w, total(ATTACKS.lash2) + COMBAT.window + 0.05);
    tap(w, { lash: true }); expect(w.player.atk?.id).toBe('lash1');
  });

  it('mashing does not swing faster: presses in the first half of a swing are dropped, so the chain keeps its pace', () => {
    const w = flat();
    // pressed and released every other step (60 presses a second) for 1.2 s
    const got = attacksDuring(w, 1.2, (i) => ({ lash: i % 2 === 0 }));
    const fastest = total(ATTACKS.lash1) * ATTACKS.lash1.link; void fastest;
    expect(got.slice(0, 3)).toEqual(['lash1', 'lash2', 'lash3']);
    // never more than the chain allows in that time (each must reach its link point first)
    const minChain = ['lash1', 'lash2'].reduce((t, id) => { const A = ATTACKS[id as 'lash1']; return t + A.startup + A.active + A.recovery * A.link; }, 0);
    expect(got.length).toBeLessThanOrEqual(1 + Math.floor(1.2 / (minChain / 2)));
    expect(got.length).toBeLessThan(6);
  });

  it('a press late in the swing is kept, and the next attack begins as soon as it may', () => {
    const w = flat(), A = ATTACKS.lash1;
    tap(w, { lash: true });
    // a press a little before the next attack may begin is kept
    run(w, A.startup + A.active + A.recovery * A.link - COMBAT.buffer * 0.7);
    expect(canBuffer(A, w.player.atk!.t, 1)).toBe(true);
    tap(w, { lash: true });
    expect(w.player.atk?.id).toBe('lash1');
    let began = -1;
    for (let i = 0; i < 60 && began < 0; i++) { step(w, none, DT); if (w.player.atk?.id === 'lash2') began = i; }
    expect(began).toBeGreaterThanOrEqual(0);
    const at = A.startup + A.active + A.recovery * A.link;
    expect(canLink(A, at, 1)).toBe(true);
  });

  it('a press in the wind-up is ignored', () => {
    const w = flat();
    tap(w, { lash: true }); tap(w, { lash: true });
    expect(w.player.abuf ?? null).toBeNull();
  });

  it('each swing strikes each target once, however long it overlaps', () => {
    const w = flat(), f = dummy(w, 'bulb', 4);
    f.actT = -999; // no buds meanwhile
    let hits = 0;
    tap(w, { lash: true });
    for (let i = 0; i < 60; i++) { step(w, none, DT); hits += w.events.filter((e) => e.kind === 'hit').length; }
    expect(hits).toBe(1);
    expect(f.hp).toBe(99);
  });

  it('while a ground attack swings, Sprig keeps facing where he struck; running cuts the recovery short once it may', () => {
    const w = flat();
    tap(w, { lash: true });
    run(w, 0.08, { left: true });
    expect(w.player.face).toBe(1);
    expect(w.player.atk).toBeTruthy();
    run(w, 0.3, { left: true });
    expect(w.player.face).toBe(-1);
    expect(w.player.atk ?? null).toBeNull();
  });
});

describe('directional attacks', () => {
  it('Up + X is Rising Root: it throws a light creep into the air, a heavy one not at all', () => {
    const w = flat(), f = dummy(w, 'levy', 0);
    tap(w, { lash: true, up: true });
    expect(w.player.atk?.id).toBe('rise');
    expect(w.player.onGround).toBe(true); // Up aims: it does not jump
    let lift = 0;
    for (let i = 0; i < 24; i++) { step(w, none, DT); lift = Math.min(lift, f.vy); }
    expect(lift).toBeLessThan(-500);
    const w2 = flat(), b = dummy(w2, 'bulb', 0);
    tap(w2, { lash: true, up: true }); run(w2, 0.2);
    expect(b.vy).toBeGreaterThanOrEqual(0);
  });

  it('juggling lifts less each time, and not at all after a few', () => {
    const A = ATTACKS.rise;
    const lifts = [0, 1, 2, 3, 4, 5].map((n) => liftFor(A, 0, n));
    for (let i = 1; i < lifts.length - 1; i++) expect(lifts[i]).toBeLessThan(lifts[i - 1]);
    expect(lifts[COMBAT.juggle.max]).toBe(0);
    expect(liftFor(A, 2, 0)).toBe(0);
    expect(liftFor(A, 1, 0)).toBeLessThan(liftFor(A, 0, 0));
  });

  it('a boss is never thrown about, whatever strikes it', () => {
    const w = flat(), p = w.player;
    const b = newBoss('gnarl', { x0: 0, x1: 2000, floor: G }, p.x + 40); b.state = 'stalk'; b.y = G - b.h; w.boss = b;
    const x = b.x;
    tap(w, { lash: true, up: true }); run(w, 0.2);
    expect(b.x).toBe(x);
    expect(b.hp).toBeLessThan(b.maxHp);
  });

  it('Down + X is Thorn Sweep, low along the ground, and staggers a creep longer', () => {
    const w = flat(), f = dummy(w, 'levy', 0);
    tap(w, { lash: true, down: true });
    expect(w.player.atk?.id).toBe('sweep');
    run(w, 0.1);
    expect(f.hurtT).toBeGreaterThan(0.5);
  });

  it('holding X draws a Piercing Vine; let go and it runs out far: full draw breaks bramble a plain lash cannot', () => {
    const w = flat(), p = w.player;
    w.gates = [{ id: 'g', x: p.x + p.w + 80, y: G - 160, w: 30, h: 160, hp: 2, broken: false, need: 2 }];
    // a plain lash out of reach, then held until fully drawn
    run(w, 0.2 + COMBAT.charge.delay + COMBAT.charge.full + 0.05, { lash: true });
    expect(p.draw).toBe(1);
    tap(w);
    expect(p.atk?.id).toBe('pierce');
    run(w, 0.3);
    expect(w.gates[0].broken).toBe(true);
    expect(pierceAt(1).mul).toBeCloseTo(ATTACKS.pierce.mul);
    expect(pierceAt(0.2).mul).toBeLessThan(2);
  });

  it('a short draw (released too soon) is nothing', () => {
    const w = flat();
    // the first lash ends (0.2 s), then barely drawn before it is let go
    run(w, 0.25, { lash: true });
    expect(w.player.draw).toBeGreaterThan(0);
    tap(w);
    expect(w.player.atk ?? null).toBeNull();
  });

  it('back + X during a chain is the Retreating Lash: he hops away, still facing the foe', () => {
    const w = flat(), p = w.player;
    tap(w, { lash: true });
    // pulling back during the recovery turns him (and cuts it short), but the chain is still open
    run(w, 0.3, { left: true });
    expect(p.face).toBe(-1);
    tap(w, { lash: true, left: true });
    expect(p.atk?.id).toBe('retreat');
    expect(p.face).toBe(1);
    expect(p.vx).toBeLessThan(0);
    expect(p.onGround).toBe(false);
  });

  it('the attack a press makes follows a clear order', () => {
    const c = (o: Partial<Parameters<typeof chooseAttack>[0]>) => chooseAttack({ air: false, climbing: false, intent: { up: false, down: false, back: false }, chain: -1, window: 0, airCount: 0, ...o });
    expect(c({ climbing: true, intent: { up: true, down: false, back: false } })).toBe('lash1');
    expect(c({ air: true, intent: { up: true, down: true, back: false } })).toBe('plunge');
    expect(c({ air: true, airCount: COMBAT.air.max })).toBeNull();
    expect(c({ intent: { up: false, down: false, back: true } })).toBe('lash1'); // back with no chain open: a turn, not a retreat
    expect(c({ chain: 2, window: 0.2 })).toBe('lash1');
  });
});

describe('aerial attacks', () => {
  it('an Air Lash checks the fall; a second in the same jump checks it less', () => {
    const w = flat(), p = w.player;
    p.y = 200; p.onGround = false; p.vy = 600;
    tap(w, { lash: true });
    expect(p.atk?.id).toBe('air');
    expect(p.vy).toBeLessThanOrEqual(121);
    run(w, total(ATTACKS.air) + 0.01);
    p.vy = 600; tap(w, { lash: true });
    expect(p.vy).toBeGreaterThan(121);
  });

  it('Root Plunge dives fast and lands in a shockwave that grows with the drop (capped)', () => {
    const w = flat(), p = w.player;
    p.y = G - p.h - 300; p.onGround = false; p.vy = 0;
    const f = dummy(w, 'levy', 60); f.x = p.x + 70;
    tap(w, { lash: true, down: true });
    expect(p.atk?.id).toBe('plunge');
    let landed: number | undefined;
    for (let i = 0; i < 120 && landed === undefined; i++) { step(w, none, DT); landed = w.events.find((e) => e.kind === 'plunge')?.n; }
    expect(landed).toBeGreaterThan(250);
    expect(f.hp).toBeLessThan(100 - 1.5);
    expect(plungeBonus(10000)).toBeCloseTo(1 + COMBAT.plunge.bonus);
  });

  it('a plunge onto a creep bounces Sprig up (Thorn Bounce), weaker each time, until it no longer bounces', () => {
    const w = flat(), p = w.player;
    const f = dummy(w, 'bulb', 0); f.x = p.x - 10; // right under him
    p.y = f.y - p.h - 120; p.onGround = false; p.vy = 0;
    tap(w, { lash: true, down: true });
    let bounced = false;
    for (let i = 0; i < 80 && !bounced; i++) { step(w, none, DT); bounced = w.events.some((e) => e.kind === 'thornBounce'); }
    expect(bounced).toBe(true);
    expect(p.vy).toBeLessThan(-400);
    const ks = [0, 1, 2, 3, 4, 5, 6].map(bounceAt);
    for (let i = 1; i < ks.length; i++) expect(ks[i]).toBeLessThanOrEqual(ks[i - 1]);
    expect(ks.at(-1)).toBe(0);
  });

  it('down + X near a vine anchor still dives (Up or plain X catches the vine)', () => {
    const w = flat(), p = w.player;
    w.stats = { ...w.stats, vine: true }; w.anchors = [{ x: p.x + 20, y: p.y - 140 }];
    p.y -= 60; p.onGround = false; p.vy = -10;
    tap(w, { lash: true, down: true });
    expect(p.swing ?? null).toBeNull();
    expect(p.atk?.id).toBe('plunge');
  });
});

describe('the dash', () => {
  it('Shift sends him in a burst far quicker than a run, then he carries on at running pace', () => {
    const w = flat(), p = w.player, x0 = p.x;
    tap(w, { dash: true });
    expect(p.dash).toBeTruthy();
    run(w, P.dash.t + 0.01);
    expect(p.x - x0).toBeGreaterThan(P.dash.v * P.dash.t * 0.85);
    expect(p.dash ?? null).toBeNull();
    expect(Math.abs(p.vx)).toBeLessThanOrEqual(w.stats.runMax + 1);
  });

  it('waits out its cooldown, and in the air only once before landing', () => {
    const w = flat(), p = w.player;
    tap(w, { dash: true }); run(w, P.dash.t + 0.02);
    tap(w, { dash: true }); expect(p.dash ?? null).toBeNull();
    run(w, P.dash.cd);
    p.y = -1500; p.onGround = false; p.vy = 0; // high enough not to land meanwhile
    tap(w, { dash: true }); expect(p.dash?.air).toBe(true);
    run(w, P.dash.cd + 0.05);
    tap(w, { dash: true }); expect(p.dash ?? null).toBeNull();
  });

  it('what foes throw passes through him in the dodge, but bramble thorns still sting', () => {
    const w = flat(), p = w.player, hp = p.hp;
    w.foeShots = [{ x: p.x + p.w + 30, y: p.y + 20, vx: -500, vy: 0, t: 0, kind: 'thorn' }];
    tap(w, { dash: true }); run(w, 0.08);
    expect(p.hp).toBe(hp);
    const w2 = flat(), p2 = w2.player;
    w2.thorns = [{ x: p2.x + p2.w + 20, y: G - 20, w: 60, h: 20 }];
    tap(w2, { dash: true }); run(w2, 0.1);
    expect(p2.hp).toBeLessThan(hp);
  });

  it('a dash cuts an attack short only once its recovery may be', () => {
    const w = flat(), p = w.player;
    tap(w, { lash: true }); tap(w, { dash: true });
    expect(p.dash ?? null).toBeNull(); // too early: kept a moment instead
    run(w, 0.3);
    expect(p.dash || (p.dashCd ?? 0) > 0).toBeTruthy();
  });
});

describe('the rest stays as it was', () => {
  it('a fall resets the whole fight state', () => {
    const w = flat(), p = w.player;
    tap(w, { lash: true }); p.draw = 0.5; p.comboWin = 0.3;
    p.hp = 1; p.y = w.height + 100; p.safe = undefined;
    step(w, none, DT);
    expect(w.player.atk ?? null).toBeNull();
    expect(w.player.draw ?? 0).toBe(0);
    expect(w.player.dash ?? null).toBeNull();
  });

  it('a head clipping a ceiling corner slides past it', () => {
    const w = flat(), p = w.player;
    w.solids.push({ kind: 'ground', x: p.x + p.w - 5, y: p.y - 90, w: 200, h: 20 });
    tap(w, { jump: true }); run(w, 0.25, { jump: true });
    expect(p.y).toBeLessThan(G - p.h - 100);
  });

  it('on a ladder X is the plain lash, whatever is held', () => {
    const w = flat(), p = w.player;
    w.ladders = [{ x: p.x - 10, y: G - 300, w: 40, h: 300 }];
    run(w, 0.1, { up: true });
    expect(p.climbing).toBe(true);
    tap(w, { lash: true, up: true });
    expect(p.atk?.id).toBe('lash1');
  });

  it('ghost tapes keep the dash and the attacks, so a replay retraces a run that used them', () => {
    const t = new GhostTape();
    t.push({ ...none, right: true, dash: true }); t.push({ ...none, lash: true, down: true }); t.push({ ...none, up: true, lash: true });
    const g = new GhostPlayer(t.data);
    expect(g.next()).toMatchObject({ right: true, dash: true });
    expect(g.next()).toMatchObject({ lash: true, down: true });
    expect(g.next()).toMatchObject({ lash: true, up: true });
  });
});
