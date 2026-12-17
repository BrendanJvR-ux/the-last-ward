// Old Gnarl's fight, as Chapter 1 tells it: he rises out of the channel, slams an arm down (shockwaves both ways),
// the arm sticks, the numbered door on his back hangs loose, and the Root Whip frees it. Three doors, and he weeps.
import { describe, it, expect } from 'vitest';
import { step, GNARL, gnarlDoor, BOSSES, type Input, type World } from '../src/sprig/world';
import { enterArea, ENTRIES } from '../src/sprig/areas';
import { newSave, statsOf, gainSap, LEVEL_SAP, GROWTH } from '../src/sprig/rpg';
import { CHAPTERS, tokenIds } from '../src/sprig/story';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const save = () => { const s = newSave(); gainSap(s, LEVEL_SAP[GROWTH.sprig]); s.pending = 0; s.tokens = CHAPTERS.flatMap((c) => tokenIds(c.area)); return s; };
function inArena(): World {
  const s = save(), w = enterArea(statsOf(s), 'wood', Object.keys(ENTRIES.wood)[0], s);
  w.foes = [];
  const a = w.boss!.arena;
  w.player.x = (a.x0 + a.x1) / 2 - (w.boss!.x > (a.x0 + a.x1) / 2 ? 120 : -120); w.player.y = a.floor - w.player.h;
  step(w, none, DT); w.player.hp = 99;
  return w;
}
const run = (w: World, secs: number, inp: Input = none) => { const ev: World['events'] = []; for (let t = 0; t < secs; t += DT) { step(w, inp, DT); ev.push(...w.events); w.player.hp = 99; } return ev; };
/** Put Sprig beside him, facing him, and lash once; what happened. */
function lashAt(w: World) {
  const b = w.boss!, p = w.player;
  p.x = b.x - p.w - 4; p.y = b.arena.floor - p.h; p.face = 1; p.lashCd = 0; p.lashT = 0; p.atk = null;
  step(w, { ...none, lash: true }, DT);
  return run(w, 0.3);
}

describe('Old Gnarl', () => {
  it('rises out of the channel, untouchable until he is up', () => {
    const w = inArena(), b = w.boss!;
    expect(b.state).toBe('rise');
    const hp = b.hp, ev = lashAt(w);
    expect(b.hp).toBe(hp);
    expect(ev.some((e) => e.kind === 'block')).toBe(true);
    run(w, GNARL.rise);
    expect(b.state).not.toBe('rise');
  });

  it('slams: a telegraph first, then shockwaves both ways, and the arm sticks', () => {
    const w = inArena(), b = w.boss!;
    run(w, GNARL.rise + 0.1);
    b.state = 'slam'; b.t = 0; b.thrown = 0;
    run(w, GNARL.tele * 0.5);
    expect(w.waves).toHaveLength(0);
    expect(b.strikeX).toBeDefined();
    const ev = run(w, GNARL.tele);
    expect(ev.some((e) => e.kind === 'stomp')).toBe(true);
    expect(ev.some((e) => e.kind === 'stuck')).toBe(true);
    expect(b.state).toBe('stuck');
    expect(new Set(w.waves.map((v) => v.dir))).toEqual(new Set([-1, 1]));
    expect(gnarlDoor(b)).not.toBeNull();
  });

  it('a shockwave can be jumped', () => {
    const w = inArena(), b = w.boss!, p = w.player;
    run(w, GNARL.rise + 0.1);
    p.x = b.x - 260; p.y = b.arena.floor - p.h; p.vx = 0;
    b.dir = -1; b.state = 'slam'; b.t = 0; b.thrown = 0;
    const hp = 99;
    let hurt = false, jumped = false;
    for (let t = 0; t < 3; t += DT) {
      const v = w.waves.find((x) => x.dir === -1), near = v && Math.abs(v.x - (p.x + p.w / 2)) < 70;
      const press = !!near && p.onGround && !jumped;
      if (press) jumped = true;
      step(w, { ...none, jump: press || (jumped && !p.onGround && p.vy < 0) }, DT);
      hurt ||= w.events.some((e) => e.kind === 'hurt');
      w.player.hp = hp;
    }
    expect(jumped).toBe(true);
    expect(hurt).toBe(false);
  });

  it('blows alone cannot carry him past the next door', () => {
    const w = inArena(), b = w.boss!;
    run(w, GNARL.rise + 0.1);
    for (let i = 0; i < 40; i++) { b.state = 'winded'; b.t = 0; lashAt(w); }
    expect(b.hp).toBeGreaterThan(b.maxHp * (2 / 3));
    expect(b.state).not.toBe('fallen');
  });

  it('whipping the loose door frees it: a third of him, a door to stand on, and the fight moves on', () => {
    const w = inArena(), b = w.boss!;
    run(w, GNARL.rise + 0.1);
    const ledges = w.solids.filter((s) => s.door).length;
    b.dir = -1; b.state = 'stuck'; b.t = 0; b.strikeX = b.x - 90;
    const ev = lashAt(w);
    expect(ev.some((e) => e.kind === 'door' && e.n === 1)).toBe(true);
    expect(b.doors).toBe(1);
    expect(b.hp).toBeCloseTo(b.maxHp * (2 / 3), 5);
    expect(w.solids.filter((s) => s.door).length).toBe(ledges + 1);
    run(w, 2.5);
    expect(b.phase).toBe(2);
  });

  it('the third door ends it: he sits down and weeps, and the road home opens', () => {
    const w = inArena(), b = w.boss!;
    run(w, GNARL.rise + 0.1);
    let fell = false;
    for (let d = 0; d < GNARL.doors; d++) {
      b.dir = -1; b.state = 'stuck'; b.t = 0; b.strikeX = b.x - 90; b.phaseT = 0;
      fell ||= lashAt(w).some((e) => e.kind === 'bossFell');
    }
    expect(b.doors).toBe(3);
    expect(fell).toBe(true);
    expect(b.state).toBe('fallen');
    expect(BOSSES.gnarl.fall).toMatch(/weep/);
    expect(w.exits.some((e) => e.home)).toBe(true);
  });
});
