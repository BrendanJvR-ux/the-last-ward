// A simple scripted runner for Sprig's stage, used to prove it can be crossed and to time it.
// It runs right, jumps gaps and steps it can reach, waits for rafts and the lift, and (if asked) fights what is in its way.
import type { World, Input, Mover } from '../src/sprig/world';

const JUMP_X = 175, JUMP_UP = 115;
/** Set when hopping onto a raft: a short tap, not a full held jump, so it does not overshoot. */
let tap = false;

export function botInput(w: World, t: number, fight = true): Input {
  const p = w.player, feet = p.y + p.h, front = p.x + p.w;
  const inp: Input = { left: false, right: true, jump: false, lash: false, sling: false };
  const tops = [
    ...w.solids.map((s) => ({ x0: s.x, x1: s.x + s.w, y: s.y, m: null as Mover | null })),
    ...w.movers.map((m) => ({ x0: m.x, x1: m.x + m.w, y: m.y, m })),
  ];
  const under = (x: number) => tops.some((s) => x >= s.x0 && x <= s.x1 && s.y >= feet - 2 && s.y <= feet + 26);
  if (p.onGround) tap = false;
  const holdJump = !p.onGround && p.vy < 0 && !tap;

  // a wall just ahead: hop it if low enough
  const wall = w.solids.find((s) => s.kind === 'ground' && s.x >= front - 2 && s.x - front < 24 && s.y < feet - 4);
  if (wall && p.onGround) {
    if (feet - wall.y <= JUMP_UP) inp.jump = true;
    else {
      // too high: wait for a lift beside it
      const lift = w.movers.find((m) => m.lift && Math.abs(m.x + m.w - wall.x) < 30);
      if (lift) { inp.right = false; if (lift.y >= feet - 30 && lift.dir === -1) inp.jump = true; }
    }
  }
  if (p.riding) {
    const m = p.riding;
    // ride until somewhere to step off is in reach, then go for it
    const land = tops.find((s) => !s.m && s.x0 > p.x && s.x0 - front < (m.lift ? 20 : 90) && s.y >= feet - (m.lift ? 24 : JUMP_UP) && s.y <= feet + 260);
    const next = w.movers.find((n) => n !== m && !n.lift && n.x > p.x && n.x - front < 40 && Math.abs(n.y - feet) < 60);
    inp.right = !!land || !!next;
    if ((land || next) && !m.lift && !under(front + 14)) { inp.jump = true; tap = !!next && !land; }
  } else if (p.onGround && !under(front + 10)) {
    // the edge of a gap: jump if there is somewhere to land in reach, else wait for a raft
    const land = tops.filter((s) => !s.m && s.x0 > front && s.x0 - front < JUMP_X && s.y >= feet - JUMP_UP && s.y <= feet + 300).sort((a, b) => a.x0 - b.x0)[0];
    // a raft only once it is right at the edge, with most of it ahead
    const raft = w.movers.find((m) => !m.lift && m.x <= front + 4 && m.x + m.w > front + 50 && m.y >= feet - JUMP_UP && m.y <= feet + 60);
    // ground below the edge (and no thorns on it): just step down
    const below = w.solids.some((s) => front + 12 >= s.x && front + 12 <= s.x + s.w && s.y > feet && s.y < feet + 320)
      && !w.thorns.some((th) => front + 12 >= th.x && front + 12 <= th.x + th.w);
    if (below) { /* walk off */ }
    else if (land) { inp.jump = true; tap = land.x0 - front < 90 && land.y >= feet - 4; } // a short hop for a near stone
    else if (raft) { inp.jump = true; tap = true; }
    else inp.right = false;
  }
  // thorns just ahead on the ground: jump them
  if (p.onGround && w.thorns.some((th) => th.x > front - 4 && th.x - front < 34 && Math.abs(th.y + th.h - feet) < 20)) inp.jump = true;
  if (holdJump) inp.jump = true;
  // in the air over somewhere to land, with nothing just beyond it: stop pushing on, and drop onto it
  if (!p.onGround && p.vy > 0) {
    const cx = p.x + p.w / 2;
    const below = tops.find((s) => cx >= s.x0 + 6 && cx <= s.x1 - 6 && s.y >= feet && s.y <= feet + 90);
    if (below && !tops.some((s) => s !== below && s.x0 <= below.x1 + 60 && s.x0 > below.x1 && Math.abs(s.y - below.y) < 120)) inp.right = false;
  }

  if (fight) {
    const foe = w.foes.find((f) => f.deadT === 0 && f.x + f.w > p.x - 10 && f.x - front < 80 && Math.abs(f.y + f.h - feet) < 60);
    if (foe) {
      if (foe.kind === 'pincushion') { if (p.onGround) inp.jump = true; }
      else { inp.right = false; inp.lash = Math.floor(t * 120) % 40 < 3; }
    }
    inp.sling = Math.floor(t * 120) % 90 === 0;
  }
  return inp;
}
