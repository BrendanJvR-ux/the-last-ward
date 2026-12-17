// Phase 6, quality assurance: the brief's checklist, as far as it can be checked in the simulation. Every named
// combination executed by inputs alone; a close seed that hits; a lost Gnarl fight that is whole again; and a long
// stretch of random play in every place: never inside solid ground, nothing left piling up, nothing gone to NaN.
import { describe, it, expect } from 'vitest';
import { step, makeFoe, type Input, type World, type Foe } from '../src/sprig/world';
import { enterArea, ENTRIES } from '../src/sprig/areas';
import { newSave, statsOf, gainSap, LEVEL_SAP, GROWTH, type AreaId } from '../src/sprig/rpg';
import { ATTACKS, total, COMBAT } from '../src/sprig/combat';
import { COMBOS, COMBO_TIMING, type Token } from '../src/sprig/style';
import { CHAPTERS, tokenIds } from '../src/sprig/story';
import { newCloth, clothStep, CLOTH } from '../src/sprig/cloth';

const DT = 1 / 120, G = 620;
const none: Input = { left: false, right: false, jump: false, lash: false };

// ── every combination, by inputs alone ──
function flat(): World {
  const s = newSave(); s.level = 9; s.owned.spell.push('gust'); s.equip.spell = 'gust';
  const w = enterArea(statsOf(s), 'vlei', 'start', s);
  w.solids = [{ kind: 'ground', x: -400, y: G, w: 4000, h: 300 }];
  w.foes = []; w.boss = null; w.thorns = []; w.blooms = []; w.anchors = []; w.sockets = []; w.soils = []; w.movers = []; w.gates = []; w.ladders = []; w.exits = []; w.turrets = []; w.foeShots = []; w.decor = []; w.items = []; w.npcs = []; w.checkpoints = []; w.leaves = [];
  w.stats.seeds = true;
  const p = w.player; p.x = 300; p.y = G - p.h; p.face = 1;
  for (let i = 0; i < 6; i++) step(w, none, DT);
  return w;
}
function go(w: World, secs: number, inp: Partial<Input>, seen: string[]) { for (let t = 0; t < secs - 1e-9; t += DT) { step(w, { ...none, ...inp }, DT); for (const e of w.events) if (e.kind === 'combo') seen.push(e.id!); } }
/** Set the creep just ahead of Sprig (it stands in for the player's own footwork in closing the distance). */
function near(w: World, f: Foe, dy = 0, dx = 0) { const p = w.player; f.x = p.x + (p.face > 0 ? p.w + 6 + dx : -f.w - 6 - dx); f.y = p.y + p.h - f.h + dy; f.vx = 0; }
/** The inputs for one step of a combination, as a player would press them. */
function perform(w: World, f: Foe, tok: Token, seen: string[]) {
  const p = w.player, g = (s: number, i: Partial<Input> = {}) => go(w, s, i, seen);
  const att = (id: keyof typeof ATTACKS, inp: Partial<Input>) => { near(w, f); g(DT, inp); g(total(ATTACKS[id]) + 0.01); };
  switch (tok) {
    case 'lash1': case 'lash2': case 'lash3': att(tok, { lash: true }); break;
    case 'rise': att('rise', { up: true, lash: true }); break;
    case 'sweep': att('sweep', { down: true, lash: true }); break;
    case 'retreat': att('lash1', { lash: true }); near(w, f); g(DT, { left: true, lash: true }); g(total(ATTACKS.retreat) + 0.01); p.face = 1; break;
    case 'air': if (p.onGround) g(0.12, { jump: true }); near(w, f); g(DT, { lash: true }); g(total(ATTACKS.air) * 0.6); break;
    case 'sky': if (p.onGround) g(0.12, { jump: true }); near(w, f, -50); g(DT, { up: true, lash: true }); for (let i = 0; i < 20; i++) { near(w, f, -50); g(DT); } break;
    case 'plunge': if (p.onGround) g(0.25, { jump: true }); g(DT, { down: true, lash: true }); for (let i = 0; i < 240 && !p.onGround; i++) { f.x = p.x + p.w + 30; f.y = G - f.h; f.vy = 0; g(DT); } g(0.1); break;
    case 'bounce':
      if (p.onGround) g(0.25, { jump: true });
      g(DT, { down: true, lash: true });
      for (let i = 0; i < 120; i++) { f.x = p.x + p.w / 2 - f.w / 2; f.y = G - f.h; f.vy = 0; g(DT); if (p.vy < 0) break; }
      g(0.12);
      break;
    case 'dash': g(DT, { dash: true, right: true }); g(0.12); break;
    case 'seed': case 'aimed': near(w, f, 0, 60); g(DT, { sling: true }); g(0.3); break;
    case 'pierce': near(w, f, 0, 70); g(COMBAT.charge.delay + COMBAT.charge.full + 0.05, { lash: true }); near(w, f, 0, 70); g(ATTACKS.pierce.startup + ATTACKS.pierce.active + 0.02); break;
    case 'spell': near(w, f); g(DT, { cast: true }); g(0.4); break;
    default: throw new Error(`no inputs for ${tok}`);
  }
}

describe('every named combination can be executed', () => {
  for (const c of COMBOS) {
    it(`${c.name} (${c.input})`, () => {
      const w = flat(), seen: string[] = [];
      const f = makeFoe(900, c.seq.includes('rise') ? 'runner' : 'levy', w.player.x + 40, G, -1000, 4000);
      f.hp = 999; f.native = false; f.dir = -1; w.foes.push(f);
      for (const s of c.seq) perform(w, f, (Array.isArray(s) ? s[0] : s) as Token, seen);
      expect(seen).toContain(c.id);
    });
  }
  it('the gap allowed before a Piercing Vine covers a full draw', () => {
    expect(COMBO_TIMING.draw).toBeGreaterThanOrEqual(COMBAT.charge.delay + COMBAT.charge.full);
  });
});

describe('found and fixed in Phase 6', () => {
  it('a seed tapped at a small creep standing close hits it (a lob would sail over its head)', () => {
    for (const kind of ['levy', 'hound', 'bud', 'runner'] as Foe['kind'][]) {
      const w = flat(), p = w.player, f = makeFoe(900, kind, p.x + p.w + 50, G, -1000, 4000);
      f.hp = 999; f.hurtT = 2; w.foes.push(f); // standing (a hound would otherwise leap at him)
      step(w, { ...none, sling: true }, DT);
      for (let i = 0; i < 60; i++) step(w, none, DT);
      expect(f.hp, kind).toBeLessThan(999);
    }
  });
  it('a dash with a direction held, in the recovery of an attack, does not throw (it used to stop the game)', () => {
    for (const id of ['lash1', 'lash2', 'lash3', 'rise', 'sweep'] as const) {
      const w = flat(), A = ATTACKS[id];
      const inp: Partial<Input> = id === 'rise' ? { up: true } : id === 'sweep' ? { down: true } : {};
      if (id !== 'lash1') { for (const pre of id === 'lash3' ? ['lash1', 'lash2'] : ['lash1']) { void pre; step(w, { ...none, lash: true }, DT); for (let t = 0; t < 0.42; t += DT) step(w, none, DT); } }
      step(w, { ...none, ...inp, lash: true }, DT);
      // into the recovery, then dash while running on
      for (let t = 0; t < (A.startup + A.active) + 0.12; t += DT) step(w, none, DT);
      expect(() => { for (let i = 0; i < 30; i++) step(w, { ...none, right: true, dash: i === 0 }, DT); }, id).not.toThrow();
    }
  });
  it('a far throw still lobs', () => {
    const w = flat(), p = w.player;
    step(w, { ...none, sling: true }, DT);
    const y0 = w.seeds[0].y;
    for (let i = 0; i < 6; i++) step(w, none, DT);
    expect(w.seeds[0].y).toBeLessThan(y0);
    void p;
  });
  it('a lost fight with Old Gnarl puts his doors back: no door ledges are left lying about', () => {
    const s = newSave(); gainSap(s, LEVEL_SAP[GROWTH.sprig]); s.pending = 0; s.tokens = CHAPTERS.flatMap((c) => tokenIds(c.area));
    const w = enterArea(statsOf(s), 'wood', Object.keys(ENTRIES.wood)[0], s), b = w.boss!, a = b.arena;
    w.foes = [];
    w.player.x = (a.x0 + a.x1) / 2; w.player.y = a.floor - w.player.h;
    for (let i = 0; i < 300; i++) { step(w, none, DT); w.player.hp = 99; }
    b.dir = -1; b.state = 'stuck'; b.t = 0; b.strikeX = b.x - 90;
    const p = w.player; p.x = b.x - p.w - 4; p.y = a.floor - p.h; p.face = 1; p.lashCd = 0; p.atk = null;
    step(w, { ...none, lash: true }, DT);
    for (let i = 0; i < 30; i++) step(w, none, DT);
    expect(w.solids.filter((q) => q.door)).toHaveLength(1);
    // he wins: down a pit with Sprig
    w.player.hp = 1; w.player.y = 5000;
    for (let i = 0; i < 30; i++) step(w, none, DT);
    expect(w.boss!.doors ?? 0).toBe(0);
    expect(w.solids.filter((q) => q.door)).toHaveLength(0);
  });
});

// ── long random play everywhere ──
/** A small repeatable random source. */
function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const PLACES = Object.keys(ENTRIES) as AreaId[];

describe('random play in every place', () => {
  for (const area of PLACES) {
    it(`${area}: never inside solid ground, nothing piling up, nothing NaN`, () => {
      const s = newSave(); gainSap(s, LEVEL_SAP[GROWTH.sprig]); s.pending = 0;
      const w = enterArea(statsOf(s), area, Object.keys(ENTRIES[area])[0], s), R = rng(area.length * 7919 + area.charCodeAt(0));
      let inp: Input = { ...none }, worst = 0, peak = { shots: 0, seeds: 0, floats: 0, waves: 0, spikes: 0 };
      for (let t = 0; t < 20; t += DT) {
        // a new held set of buttons every quarter second or so, mostly running right and jumping
        if (R() < DT * 4) inp = { left: R() < 0.25, right: R() < 0.7, jump: R() < 0.35, lash: R() < 0.4, up: R() < 0.15, down: R() < 0.15, dash: R() < 0.1, sling: R() < 0.1, grapple: R() < 0.08, cast: R() < 0.03 };
        step(w, inp, DT);
        const p = w.player;
        expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.vx) && Number.isFinite(p.vy), `${area} at ${t.toFixed(2)}s`).toBe(true);
        if (!p.burrow) for (const q of w.solids) {
          if (q.kind !== 'ground') continue;
          const ox = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), oy = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
          if (ox > 0 && oy > 0) worst = Math.max(worst, Math.min(ox, oy));
        }
        peak = { shots: Math.max(peak.shots, w.foeShots.length), seeds: Math.max(peak.seeds, w.seeds.length), floats: Math.max(peak.floats, w.floats.length), waves: Math.max(peak.waves, w.waves.length), spikes: Math.max(peak.spikes, w.spikes.length) };
      }
      expect(worst, `${area}: deepest overlap with ground`).toBeLessThan(6);
      expect(peak.shots, area).toBeLessThan(80);
      expect(peak.seeds, area).toBeLessThan(40);
      expect(peak.floats, area).toBeLessThan(60);
      expect(peak.waves, area).toBeLessThan(20);
      expect(peak.spikes, area).toBeLessThan(20);
    });
  }
});

// ── the parts drawn each frame, at any frame rate ──
describe('frame rates', () => {
  it('the scarf comes to the same rest at 30, 60 and 144 frames a second, every link its length', () => {
    const ends = [30, 60, 144].map((fps) => {
      const c = newCloth(100, 100, CLOTH.n, CLOTH.seg);
      let x = 100;
      for (let t = 0; t < 2; t += 1 / fps) { x += 160 / fps; clothStep(c, x, 100, 1 / fps, t); }
      for (let t = 2; t < 4; t += 1 / fps) clothStep(c, x, 100, 1 / fps, t);
      for (let i = 1; i < c.pts.length; i++) expect(Math.hypot(c.pts[i].x - c.pts[i - 1].x, c.pts[i].y - c.pts[i - 1].y)).toBeLessThan(CLOTH.seg * 1.3);
      const e = c.pts[c.pts.length - 1];
      return [e.x - x, e.y - 100];
    });
    for (const e of ends) { expect(Math.abs(e[0] - ends[1][0])).toBeLessThan(4); expect(Math.abs(e[1] - ends[1][1])).toBeLessThan(4); }
  });
});
