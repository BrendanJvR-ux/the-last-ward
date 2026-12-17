// Sprig's Trials: the Great Chase, a run through the wood at night with the hunt's hound behind, on a course made
// from a seed; the Daily Escape, the same with the day's date as the seed; and the other trials built on them.
//
// Every course is proven before it is played: the validator runs a plain bot (run right, jump at a lip or a step,
// hold the jump) through it in the real simulation, and a course the bot cannot finish without being caught is
// never offered: the next variant of the seed is tried instead. So every seed, in a link or the day's, gives a course
// that can be finished.
//
// Records are kept in this browser only. Nothing is sent anywhere: a result card or a clip is only saved, copied or
// shared when the player presses the button for it.
import { blankWorld, step, P, type World, type Input, type Crumble } from './world';
import type { Stats } from './rpg';

/** Bump when a seed would make a different course: links made with another version say so. */
export const TRIAL_VERSION = 1;
export type TrialKind = 'chase' | 'daily' | 'weekly' | 'oneleaf' | 'ascent' | 'rush';
export const TRIAL_NAME: Record<TrialKind, string> = { chase: 'The Great Chase', daily: 'Daily Escape', weekly: 'Weekly Trial', oneleaf: 'One Leaf', ascent: 'Endless Ascent', rush: 'Boss Rush' };
/** Kinds scored by height climbed (more is better) rather than by time (less is better). */
export const byScore = (k: TrialKind) => k === 'ascent';

const G = 620;
const ASCENT_THORN0 = 760;
export const COURSE = { start: 700, finishRun: 520, pieces: [11, 15] as [number, number], loose: 600, count: 2.2, limit: 120 };

/** A small, fast seeded random (mulberry32). */
export function rngOf(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const validSeed = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0 && n < 2 ** 31;
export const randomSeed = () => 1 + Math.floor(Math.random() * 999999);
const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** The Daily Escape's seed: the local date, as a number (2026-12-16 is 20261216). */
export const dailySeed = (d: Date) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
/** The Weekly Trial's seed: the year and the week (weeks begin on Monday). */
export function weeklySeed(d: Date) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - day + 3);
  const y = t.getUTCFullYear(), first = new Date(Date.UTC(y, 0, 4));
  const week = 1 + Math.round(((t.getTime() - first.getTime()) / 86400000 - 3 + ((first.getUTCDay() + 6) % 7)) / 7);
  return y * 100 + week;
}

export interface Course { seed: number; variant: number; width: number; finish: number; pieces: string[] }

const ground = (x0: number, x1: number, top: number) => ({ kind: 'ground' as const, x: x0, y: top, w: x1 - x0, h: 920 - top });

/** Lay out a course from a seed (one variant of it): ground, gaps, steps, logs and crumbling bridges. */
function layCourse(seed: number, variant: number) {
  const R = rngOf(seed * 31 + variant * 7919), solids: ReturnType<typeof ground>[] = [], crumbles: Crumble[] = [], names: string[] = [];
  let x = COURSE.start, y = G;
  solids.push(ground(-200, x, y));
  const n = COURSE.pieces[0] + Math.floor(R() * (COURSE.pieces[1] - COURSE.pieces[0] + 1));
  const run = (len: number, top = y) => { solids.push(ground(x, x + len, top)); x += len; y = top; };
  const clampY = (v: number) => Math.max(G - 160, Math.min(G + 60, v));
  for (let i = 0; i < n; i++) {
    const r = R();
    if (r < 0.26) { // a gap, the floor beyond a little up or down
      const gap = 80 + R() * 70; x += gap; names.push('gap');
      run(220 + R() * 260, clampY(y + (R() < 0.5 ? -1 : 1) * Math.round(R() * 40)));
    } else if (r < 0.44) { // a step up or down, and on
      names.push('step');
      run(240 + R() * 220, clampY(y + (R() < 0.55 ? -1 : 1) * (30 + Math.round(R() * 30))));
    } else if (r < 0.6) { // a fallen log to vault
      names.push('log');
      run(160 + R() * 120); const h = 40 + Math.round(R() * 20);
      solids.push(ground(x, x + 60, y - h)); x += 60;
      run(200 + R() * 160);
    } else if (r < 0.78) { // an old bridge whose planks fall once trodden on
      names.push('bridge');
      const len = 300 + Math.round(R() * 4) * 60, by = y - 10;
      for (let k = 0; k < len / 60; k++) crumbles.push({ x: x + k * 60 + 2, y: by, w: 56, t: -1, dy: 0, vy: 0 });
      x += len; run(260 + R() * 200, clampY(y + Math.round((R() - 0.5) * 40)));
    } else if (r < 0.9) { // two short gaps in a row, with a stepping stone
      names.push('hops');
      x += 70 + R() * 40; run(110 + R() * 40, clampY(y - 20 + Math.round(R() * 40)));
      x += 70 + R() * 40; run(240 + R() * 160, clampY(y - 20 + Math.round(R() * 40)));
    } else { // a long flat sprint
      names.push('sprint'); run(500 + R() * 300);
    }
  }
  const finish = x + 120;
  run(COURSE.finishRun);
  return { solids, crumbles, finish, width: x + 200, names };
}

/** The world for one course: a fresh root-walker (no roots), the hound waiting off to the left. */
export function chaseWorld(stats: Stats, seed: number, variant = 0, houndBase = P.chase.base + 10): World {
  const st: Stats = { ...stats, vine: false, seeds: false, burrow: false, bark: false, bridge: false };
  const c = layCourse(seed, variant);
  const w = blankWorld(st, 'wood', 'wood', c.width, { x: 160, y: G - st.body.h });
  w.solids.push(...c.solids);
  w.crumbles = c.crumbles;
  w.chase = { x: -2000, speed: 0, on: false, leapT: 0, gone: false, caught: 0, base: houndBase };
  w.night = true; w.player.face = 1;
  const floorAt = (x: number) => w.solids.filter((q) => x >= q.x && x < q.x + q.w).reduce((m, q) => Math.min(m, q.y), 9999);
  for (let tx = 80; tx < c.width; tx += 380 + ((tx * 7) % 160)) { const fy = floorAt(tx); if (fy < 900) w.decor.push({ kind: 'tree', x: tx, y: fy, h: 1.2 + ((tx / 380) % 3) * 0.25 }); }
  w.finish = c.finish;
  return w;
}
export const finishOf = (w: World) => w.finish ?? w.width;

const NONE: Input = { left: false, right: false, jump: false, lash: false, sling: false, interact: false, cast: false };
/** The plain bot: runs right, jumps at a lip or a step ahead, holds the jump while rising. */
export function botInput(w: World): Input {
  const p = w.player, front = p.x + p.w, feet = p.y + p.h, inp: Input = { ...NONE, right: true };
  const tops = [...w.solids.filter((q) => q.kind === 'ground'), ...w.crumbles.filter((k) => k.t < 0)];
  const under = (x: number) => tops.some((q) => x >= q.x && x <= q.x + q.w && q.y >= feet - 2 && q.y <= feet + 70);
  const wall = w.solids.some((q) => q.kind === 'ground' && q.x >= front - 2 && q.x - front < 22 && q.y < feet - 4);
  if (p.onGround && (wall || !under(front + 12))) inp.jump = true;
  if (!p.onGround && p.vy < 0) inp.jump = true;
  return inp;
}

/** Proof that a course can be finished: the bot, run through it in the simulation, reaches the end uncaught. */
export function validate(seed: number, variant: number, stats: Stats): { ok: boolean; t: number; margin: number } {
  const w = chaseWorld(stats, seed, variant), run = new TrialRun('chase', seed, variant);
  run.count = 1 / 240; // no count-in: loose the hound at once
  let margin = Infinity;
  for (let i = 0; i < COURSE.limit / (1 / 120) && !run.over; i++) {
    step(w, botInput(w), 1 / 120); run.events(w); run.update(w, 1 / 120);
    if (w.chase!.on) margin = Math.min(margin, w.player.x - w.chase!.x);
  }
  return { ok: run.won, t: run.t, margin };
}

/** The course a seed gives: its first variant that the validator passes (each is cached for the session). */
const proven = new Map<number, Course>();
export function courseFor(seed: number, stats: Stats): Course {
  const have = proven.get(seed);
  if (have) return have;
  for (let v = 0; v < 24; v++) {
    const r = validate(seed, v, stats);
    if (r.ok) { const c = layCourse(seed, v), out = { seed, variant: v, width: c.width, finish: c.finish, pieces: c.names }; proven.set(seed, out); return out; }
  }
  throw new Error(`no finishable course for seed ${seed}`);
}

/**
 * One run of a trial over its world: a short count-in (the hound waits), then the hound is loosed; caught, or
 * fallen with One Leaf, the run is over; past the finish, it is won. The clock runs from the hound's release.
 */
export class TrialRun {
  t = 0;
  count = COURSE.count;
  over = false;
  won = false;
  /** Why a lost run was lost: 'caught' or 'fell'. */
  why: 'caught' | 'fell' | 'thorn' | null = null;
  /** Endless Ascent: which floor, where the rising thorn is, whether this floor is climbed, and the floors done. */
  floor = 0; thornY: number = ASCENT_THORN0; cleared = false; floors = 0;
  /** What a run scores: its time, or for the climb the floors done (with how far up this one). */
  get score() { return this.kind === 'ascent' ? this.floors : this.t; }
  constructor(readonly kind: TrialKind, readonly seed: number, readonly variant: number) {}
  /** On to the next floor of the climb (the world is swapped by whoever runs it). */
  nextFloor() { this.floor++; this.floors++; this.cleared = false; this.thornY = ASCENT_THORN0; }

  update(w: World, dt: number) {
    if (this.over) return;
    const p = w.player, c = w.chase;
    if (this.count > 0) {
      this.count = Math.max(0, this.count - dt);
      if (this.count === 0 && c) { c.on = true; c.x = p.x - COURSE.loose; }
      return;
    }
    this.t += dt;
    if (this.kind === 'ascent') {
      this.thornY -= ASCENT.speed(this.floor) * dt;
      if (p.y + p.h > this.thornY + 6) { this.over = true; this.why = 'thorn'; }
      else if (p.onGround && p.y + p.h <= finishOf(w) + 2) this.cleared = true;
      // the climb is never won, only scored; a long enough climb ends it kindly
      if (this.floors >= 99) { this.over = true; this.won = true; }
      return;
    }
    // in the plain trials a fall costs only time (the hound gains); in One Leaf there are no second chances
    if (this.kind !== 'oneleaf' && this.kind !== 'rush') p.hp = w.stats.hearts;
    if (this.kind !== 'rush' && p.x >= finishOf(w)) { this.over = true; this.won = true; }
    if (this.kind === 'rush') return;
    if (this.t > COURSE.limit) { this.over = true; this.why = 'caught'; }
  }

  events(w: World) {
    for (const e of w.events) {
      if (e.kind === 'caught' && !this.over) { this.over = true; this.why = 'caught'; }
      if ((e.kind === 'hurt' || e.kind === 'die') && this.kind === 'oneleaf' && !this.over && this.count === 0) { this.over = true; this.why = 'fell'; }
      if (e.kind === 'die' && this.kind === 'rush' && !this.over) { this.over = true; this.why = 'fell'; }
    }
  }
}

// ── Records, kept in this browser ──

export interface Record_ { best: number | null; runs: number; wins: number; last: string }
const REC_KEY = 'sprig.trials';
export function loadRecords(): Record<string, Record_> {
  try { const v = JSON.parse(localStorage.getItem(REC_KEY) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
export const recordKey = (kind: TrialKind, seed: number) => `${kind}:${seed}`;
/** Note a run; returns whether it was a new personal best. */
export function noteRun(kind: TrialKind, seed: number, won: boolean, t: number, now = new Date()): boolean {
  const all = loadRecords(), k = recordKey(kind, seed), r = all[k] ?? { best: null, runs: 0, wins: 0, last: '' };
  r.runs++; r.last = dateKey(now);
  let pb = false;
  if (won) { r.wins++; if (r.best === null || (byScore(kind) ? t > r.best : t < r.best)) { r.best = Math.round(t * 100) / 100; pb = true; } }
  all[k] = r;
  try { localStorage.setItem(REC_KEY, JSON.stringify(all)); } catch { /* fine */ }
  return pb;
}

// ── Challenge links ──

export interface Challenge { kind: TrialKind; seed: number; v: number; note?: string }
/** Read a challenge from a page address (?trial=chase&seed=123&v=1). Anything malformed is ignored. */
export function parseChallenge(search: string): Challenge | null {
  const q = new URLSearchParams(search), kind = q.get('trial');
  if (kind !== 'chase' && kind !== 'daily' && kind !== 'weekly' && kind !== 'oneleaf' && kind !== 'ascent') return null;
  const seed = Number(q.get('seed')), v = Number(q.get('v') ?? TRIAL_VERSION);
  if (!validSeed(seed) || !Number.isInteger(v) || v < 1) return null;
  const note = v > TRIAL_VERSION ? 'This link was made with a newer Sprig: the course here may not match it.'
    : v < TRIAL_VERSION ? 'This link was made with an older Sprig: the course may have changed since.' : undefined;
  return { kind, seed, v, note };
}
export const challengeLink = (base: string, kind: TrialKind, seed: number) => `${base}?trial=${kind}&seed=${seed}&v=${TRIAL_VERSION}`;
export const fmtTime = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

// ── The result card ──

type C = CanvasRenderingContext2D;
/** An illustrated card of a run, 1200 by 630, for saving or sharing. */
export function drawResultCard(ctx: C, r: { kind: TrialKind; seed: number; won: boolean; t: number; best: number | null; pb: boolean; date: string; why: string | null }) {
  const W = 1200, H = 630;
  ctx.fillStyle = '#efe4c8'; ctx.fillRect(0, 0, W, H);
  // paper grain
  const R = rngOf(r.seed);
  ctx.fillStyle = 'rgba(120,90,50,0.06)'; for (let i = 0; i < 900; i++) ctx.fillRect(R() * W, R() * H, 2, 2);
  ctx.strokeStyle = '#3a2212'; ctx.lineWidth = 3; ctx.strokeRect(24, 24, W - 48, H - 48); ctx.lineWidth = 1; ctx.strokeRect(34, 34, W - 68, H - 68);
  // the night wood along the bottom, the hound behind, Sprig running
  ctx.fillStyle = '#2a2620'; ctx.beginPath(); ctx.moveTo(34, H - 34);
  for (let x = 34; x <= W - 34; x += 20) ctx.lineTo(x, H - 150 - Math.sin(x * 0.02) * 16 - (R() * 24));
  ctx.lineTo(W - 34, H - 34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a3038'; ctx.beginPath(); ctx.ellipse(r.won ? 250 : 760, H - 96, 70, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(r.won ? 315 : 825, H - 114, 26, 18, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c03020'; ctx.beginPath(); ctx.arc(r.won ? 326 : 836, H - 120, 3, 0, Math.PI * 2); ctx.fill();
  const sx = r.won ? 820 : 880;
  ctx.fillStyle = '#9fb56a'; ctx.strokeStyle = '#efe4c8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(sx, H - 116, 18, 24, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx, H - 140); ctx.quadraticCurveTo(sx + 6, H - 160, sx + 16, H - 164); ctx.stroke();
  // the words
  ctx.textAlign = 'left'; ctx.fillStyle = '#9a2a1a'; ctx.font = 'italic 26px Georgia, serif';
  ctx.fillText(`SPRIG'S TRIALS · ${TRIAL_NAME[r.kind].toUpperCase()}`, 70, 96);
  ctx.fillStyle = '#3a2212'; ctx.font = 'bold 120px Georgia, serif';
  const score = (v: number) => (byScore(r.kind) ? `${v} floor${v === 1 ? '' : 's'}` : fmtTime(v));
  ctx.fillText(r.won ? score(r.t) : r.why === 'fell' ? 'Fell' : 'Caught!', 66, 230);
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText(r.won ? (r.pb ? 'A new personal best.' : r.best !== null ? `Personal best ${score(r.best)}` : r.kind === 'rush' ? 'Every boss, back to back.' : 'Escaped the hound.') : r.kind === 'rush' ? `after ${fmtTime(r.t)}. The bosses send their regards.` : `after ${fmtTime(r.t)}. The hound sends its regards.`, 70, 286);
  ctx.font = '24px Georgia, serif'; ctx.fillStyle = 'rgba(58,34,18,0.8)';
  ctx.fillText(r.kind === 'rush' ? r.date : `Seed ${r.seed} · course v${TRIAL_VERSION} · ${r.date}`, 70, 330);
}

// ── Ghosts: a best run's inputs, replayed in a second world beside the live one ──

/** Inputs packed as bits (left, right, jump, dash, down, lash, up, grapple: everything that moves Sprig) and run-length coded: [bits, steps, bits, steps, ...]. */
export class GhostTape {
  data: number[] = [];
  push(i: Input) {
    const b = (i.left ? 1 : 0) | (i.right ? 2 : 0) | (i.jump ? 4 : 0) | (i.dash ? 8 : 0) | (i.down ? 16 : 0) | (i.lash ? 32 : 0) | (i.up ? 64 : 0) | (i.grapple ? 128 : 0), n = this.data.length;
    if (n && this.data[n - 2] === b && this.data[n - 1] < 60000) this.data[n - 1]++;
    else this.data.push(b, 1);
  }
}
export class GhostPlayer {
  private i = 0; private left = 0;
  constructor(private data: number[]) { this.left = data[1] ?? 0; }
  next(): Input | null {
    if (this.i >= this.data.length) return null;
    const b = this.data[this.i];
    if (--this.left <= 0) { this.i += 2; this.left = this.data[this.i + 1] ?? 0; }
    return { ...NONE, left: !!(b & 1), right: !!(b & 2), jump: !!(b & 4), dash: !!(b & 8), down: !!(b & 16), lash: !!(b & 32), up: !!(b & 64), grapple: !!(b & 128) };
  }
}
const GHOST_KEY = 'sprig.ghosts';
export function loadGhost(kind: TrialKind, seed: number): number[] | null {
  try { const all = JSON.parse(localStorage.getItem(GHOST_KEY) ?? '{}'); const d = all[recordKey(kind, seed)]; return Array.isArray(d) ? d : null; } catch { return null; }
}
/** Keep a best run's tape (only the ten most recent courses, to stay small). */
export function saveGhost(kind: TrialKind, seed: number, tape: GhostTape) {
  try {
    const all = JSON.parse(localStorage.getItem(GHOST_KEY) ?? '{}') as Record<string, number[]>;
    delete all[recordKey(kind, seed)]; all[recordKey(kind, seed)] = tape.data;
    const keys = Object.keys(all); for (const k of keys.slice(0, Math.max(0, keys.length - 10))) delete all[k];
    localStorage.setItem(GHOST_KEY, JSON.stringify(all));
  } catch { /* fine */ }
}

// ── Endless Ascent: floor after floor to climb, the thorn rising from below ──

export const ASCENT = { width: 1000, rowGap: 108, rows: 5, reach: 150, thorn0: 760, speed: (floor: number) => 22 + 7 * Math.min(floor, 14) };
/** One floor of the climb, from the ground to the top ledge, made from the seed and the floor's number. */
export function ascentFloor(stats: Stats, seed: number, floor: number, variant = 0, diff = floor): World {
  const st: Stats = { ...stats, vine: false, seeds: false, burrow: false, bark: false, bridge: false };
  const R = rngOf(seed * 131 + floor * 977 + variant * 7919);
  const w = blankWorld(st, 'gorge', 'gorge', ASCENT.width, { x: 120, y: G - st.body.h });
  w.solids.push(ground(-200, ASCENT.width + 200, G));
  w.solids.push({ kind: 'ground', x: -40, y: -400, w: 40, h: 1400 }, { kind: 'ground', x: ASCENT.width, y: -400, w: 40, h: 1400 });
  let prev = [{ x: 0, w: ASCENT.width }];
  const narrow = Math.min(60, diff * 5);
  for (let r = 1; r <= ASCENT.rows; r++) {
    const y = G - r * ASCENT.rowGap, row: { x: number; w: number }[] = [];
    const count = r === ASCENT.rows ? 1 : R() < 0.5 ? 1 : 2;
    for (let k = 0; k < count; k++) {
      // within reach of some ledge below: its nearer edge no more than ASCENT.reach across from it
      const from = prev[Math.floor(R() * prev.length)], wd = 170 - narrow - R() * 40;
      const lo = Math.max(30, from.x - ASCENT.reach - wd + 40), hi = Math.min(ASCENT.width - 30 - wd, from.x + from.w + ASCENT.reach - 40);
      const x = Math.round(lo + R() * Math.max(0, hi - lo));
      if (diff >= 3 && r < ASCENT.rows && R() < 0.2) for (let q = 0; q < Math.floor(wd / 56); q++) w.crumbles.push({ x: x + q * 56 + 2, y, w: 52, t: -1, dy: 0, vy: 0 });
      else w.solids.push({ kind: 'ledge', x, y, w: wd, h: 14 });
      row.push({ x, w: wd });
    }
    prev = row;
  }
  w.finish = G - ASCENT.rows * ASCENT.rowGap; // reaching the top ledge's height clears the floor
  w.player.face = 1;
  return w;
}

/** The climbing bot: picks the nearest ledge a row up while standing, keeps it through the jump, jumps under its edge. */
const aim = new WeakMap<World, { x: number; y: number; w: number }>();
export function climbInput(w: World): Input {
  const p = w.player, feet = p.y + p.h, cx = p.x + p.w / 2;
  const tops = [...w.solids.filter((q) => q.kind === 'ledge'), ...w.crumbles.filter((k) => k.t < 0)];
  if (p.onGround) {
    const above = tops.filter((q) => q.y < feet - 20 && q.y > feet - ASCENT.rowGap - 30);
    const best = above.sort((a, b) => Math.abs(a.x + a.w / 2 - cx) - Math.abs(b.x + b.w / 2 - cx))[0];
    if (best) aim.set(w, best); else aim.delete(w);
  }
  const tgt = aim.get(w), inp: Input = { ...NONE };
  if (!tgt) return inp;
  const near = Math.max(tgt.x + 12, Math.min(tgt.x + tgt.w - 12, cx)), dx = near - cx;
  if (Math.abs(dx) > 6) { inp.right = dx > 0; inp.left = dx < 0; }
  // jump when under the target's edge, or at the lip of the ledge he stands on (never walk off it)
  const standing = tops.find((q) => Math.abs(q.y - feet) < 3 && cx >= q.x - 4 && cx <= q.x + q.w + 4);
  const lip = standing && (inp.right ? standing.x + standing.w - cx < 14 : inp.left ? cx - standing.x < 14 : false);
  if (p.onGround && (Math.abs(dx) < 120 || lip)) inp.jump = true;
  if (!p.onGround && p.vy < 0) inp.jump = true;
  return inp;
}
/** A floor is offered only if the bot can climb it before the thorn reaches it. */
export function validateFloor(stats: Stats, seed: number, floor: number, variant: number, diff = floor): boolean {
  const w = ascentFloor(stats, seed, floor, variant, diff), run = new TrialRun('ascent', seed, variant);
  run.count = 1 / 240; run.floor = floor;
  for (let i = 0; i < 40 / (1 / 120) && !run.over && !run.cleared; i++) { step(w, climbInput(w), 1 / 120); run.events(w); run.update(w, 1 / 120); }
  return run.cleared;
}
const provenFloors = new Map<string, [number, number]>();
/** A floor the bot has climbed: the first variant that passes; if none at this difficulty, a little easier. */
export function floorFor(stats: Stats, seed: number, floor: number): World {
  const key = `${seed}:${floor}`;
  let got = provenFloors.get(key);
  for (let diff = floor; !got && diff >= 0; diff--) for (let v = 0; v < 20 && !got; v++) if (validateFloor(stats, seed, floor, v, diff)) got = [v, diff];
  got ??= [0, 0];
  provenFloors.set(key, got);
  return ascentFloor(stats, seed, floor, got[0], got[1]);
}
