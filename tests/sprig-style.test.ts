import { describe, it, expect } from 'vitest';
import { step, makeFoe, slingShot, P, type Input, type World, type Foe } from '../src/sprig/world';
import { enterArea } from '../src/sprig/areas';
import { newSave, statsOf } from '../src/sprig/rpg';
import { ATTACKS, DEFENCE, SLING, total } from '../src/sprig/combat';
import { COMBOS, COMBO_TIMING, STYLE, RANKS, matchCombo, newStyle, noteToken, rankOf, styleHurt, styleSap, styleStep, worthOf, type Token } from '../src/sprig/style';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const G = 620;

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
function tap(w: World, inp: Partial<Input> = {}) { step(w, { ...none, ...inp }, DT); }
function dummy(w: World, gap = 20, hp = 100, kind: Foe['kind'] = 'levy'): Foe {
  const p = w.player, f = makeFoe(900 + w.foes.length, kind, p.x + p.w + gap, G, -1000, 4000);
  f.hp = hp; f.dir = -1; f.native = false; w.foes.push(f);
  return f;
}
/** Every event of these kinds over a stretch of steps. */
function collect(w: World, secs: number, kinds: string[], inp: Partial<Input> = {}) {
  const out: World['events'] = [];
  for (let t = 0; t < secs - 1e-9; t += DT) { step(w, { ...none, ...inp }, DT); out.push(...w.events.filter((e) => kinds.includes(e.kind))); }
  return out;
}
/** A lance on its way to Sprig from the right, arriving in about `secs`. */
function lanceAt(w: World, secs: number, kind?: World['foeShots'][number]['kind']) {
  const p = w.player, v = 480;
  w.foeShots.push({ x: p.x + p.w / 2 + v * secs, y: p.y + p.h / 2, vx: -v, vy: 0, t: 0, kind });
}

describe('named combos', () => {
  const at = (toks: Token[], gap = 0.3) => toks.map((tok, i) => ({ tok, t: i * gap }));
  it('there are twelve, each with a different sequence', () => {
    expect(COMBOS).toHaveLength(12);
    expect(new Set(COMBOS.map((c) => JSON.stringify(c.seq))).size).toBe(12);
  });
  it('each is named by its own sequence', () => {
    for (const c of COMBOS) {
      const toks = c.seq.map((x) => (Array.isArray(x) ? x[0] : x));
      expect(matchCombo(at(toks, 0.2))?.id).toBe(c.id);
    }
  });
  it('the longest match wins (Uproot over a bare chain start), and alternatives count', () => {
    expect(matchCombo(at(['lash1', 'lash2', 'rise']))?.id).toBe('uproot');
    expect(matchCombo(at(['rise', 'air', 'bounce']))?.id).toBe('autumn');
    expect(matchCombo(at(['aimed', 'pierce']))?.id).toBe('seedThorn');
  });
  it('a step that comes too late breaks it; a dash must be followed sooner', () => {
    expect(matchCombo(at(['lash1', 'lash2', 'lash3'], COMBO_TIMING.gap + 0.05))).toBeNull();
    expect(matchCombo([{ tok: 'dash', t: 0 }, { tok: 'lash1', t: COMBO_TIMING.dashGap + 0.05 }, { tok: 'lash2', t: 0.9 }])).toBeNull();
    expect(matchCombo([{ tok: 'dash', t: 0 }, { tok: 'lash1', t: 0.2 }, { tok: 'lash2', t: 0.7 }])?.id).toBe('briar');
  });
  it('X, X, X on a foe names Bramble in the world', () => {
    const w = flat(); dummy(w, 10);
    const got: string[] = [];
    for (let i = 0; i < 3; i++) {
      w.foes[0].x = w.player.x + w.player.w + 10; w.foes[0].y = G - w.foes[0].h;
      tap(w, { lash: true });
      got.push(...collect(w, total(ATTACKS[(['lash1', 'lash2', 'lash3'] as const)[i]]) + 0.01, ['combo']).map((e) => e.id!));
    }
    expect(got).toEqual(['bramble']);
    expect(w.style.combos.bramble).toBe(1);
  });
  it('swinging at the air lands nothing, so it names nothing', () => {
    const w = flat();
    const got = collect(w, 2, ['combo'], { lash: true });
    expect(got).toHaveLength(0);
  });
});

describe('style ranks', () => {
  it('runs Bud to Ancient Root, each needing more', () => {
    expect(RANKS[0]).toBe('Bud'); expect(RANKS.at(-1)).toBe('Ancient Root');
    for (let i = 1; i < STYLE.need.length; i++) expect(STYLE.need[i]).toBeGreaterThan(STYLE.need[i - 1]);
    expect(rankOf(0)).toBe(0); expect(rankOf(STYLE.cap)).toBe(RANKS.length - 1);
  });
  it('the same move again is worth less each time; a different one is worth its full value', () => {
    expect(worthOf('lash1', ['lash1', 'lash1'])).toBeCloseTo(STYLE.worth.lash1 * STYLE.fade ** 2);
    expect(worthOf('rise', ['lash1', 'lash1'])).toBe(STYLE.worth.rise);
    // mashing one move tops out low; mixing them climbs
    const mash = newStyle(), mix = newStyle();
    for (let i = 0; i < 30; i++) noteToken(mash, 'lash1', i * 0.3);
    const order: Token[] = ['lash1', 'lash2', 'lash3', 'rise', 'air', 'plunge', 'sweep', 'pierce', 'seed', 'dash'];
    for (let i = 0; i < 30; i++) noteToken(mix, order[i % order.length], i * 0.3);
    expect(rankOf(mash.pts)).toBeLessThanOrEqual(1);
    expect(rankOf(mix.pts)).toBeGreaterThanOrEqual(3);
  });
  it('drains after a lull, and a hurt drops a whole rank', () => {
    const s = newStyle(); s.pts = STYLE.need[3] + 50; s.idle = 0;
    styleStep(s, STYLE.idle - 0.1); expect(s.pts).toBe(STYLE.need[3] + 50);
    styleStep(s, 0.5); expect(s.pts).toBeLessThan(STYLE.need[3] + 50);
    expect(rankOf(s.pts)).toBe(3);
    styleHurt(s); expect(rankOf(s.pts)).toBe(2);
  });
  it('the sap bonus is small and capped', () => {
    expect(styleSap(0, 10)).toBe(0);
    expect(styleSap(STYLE.cap, 10)).toBe(Math.floor(10 * STYLE.sap.at(-1)!));
    expect(Math.max(...STYLE.sap)).toBeLessThanOrEqual(0.2);
  });
  it('a hurt in the world drops the rank', () => {
    const w = flat(); w.style.pts = STYLE.need[4] + 5; w.style.idle = 0;
    lanceAt(w, 0.05); run(w, 0.2);
    expect(w.player.hp).toBeLessThan(w.stats.hearts);
    expect(rankOf(w.style.pts)).toBe(3);
  });
});

describe('the perfect dodge', () => {
  it('a throw that meets him inside the dash’s dodge is a perfect dodge: a counter window, and the dash is ready again', () => {
    const w = flat(), p = w.player, hp = p.hp;
    lanceAt(w, 0.04);
    const ev = collect(w, 0.15, ['perfect'], { dash: true });
    expect(ev).toHaveLength(1);
    expect(p.hp).toBe(hp);
    expect(p.counter).toBeGreaterThan(0.5);
    run(w, 0.1);
    expect(p.dashCd).toBe(0);
  });
  it('only once a dash, and not without a dodge (then it simply hurts)', () => {
    const w = flat();
    lanceAt(w, 0.03); lanceAt(w, 0.06);
    expect(collect(w, 0.15, ['perfect'], { dash: true })).toHaveLength(1);
    const v = flat(), hp = v.player.hp;
    lanceAt(v, 0.05);
    expect(collect(v, 0.2, ['perfect'])).toHaveLength(0);
    expect(v.player.hp).toBeLessThan(hp);
  });
  it('the counter makes the next blow hit half as hard again, then it is spent', () => {
    const w = flat(), p = w.player, f = dummy(w, 10);
    p.counter = DEFENCE.perfect.counter;
    tap(w, { lash: true }); run(w, total(ATTACKS.lash1));
    expect(100 - f.hp).toBeCloseTo(w.stats.main.damage * DEFENCE.perfect.mul);
    expect(p.counter).toBe(0);
  });
});

describe('the parry', () => {
  it('a live swing turns a lance back, faster, and it strikes the foe that threw it', () => {
    const w = flat(), p = w.player, hp = p.hp;
    const f = dummy(w, 260, 100, 'levy');
    tap(w, { lash: true });
    // the lance arrives as the swing is live
    run(w, ATTACKS.lash1.startup * 0.5);
    w.foeShots.push({ x: p.x + p.w + 30, y: p.y + 20, vx: -480, vy: 0, t: 0 });
    const parried = collect(w, 0.15, ['parry']);
    expect(parried).toHaveLength(1);
    const l = w.foeShots[0];
    expect(l?.ref ?? true).toBe(true);
    run(w, 1);
    expect(p.hp).toBe(hp);
    expect(f.hp).toBeLessThan(100);
  });
  it('it flies back at the nearest foe ahead, even one far off and above', () => {
    const w = flat(), p = w.player;
    const f = dummy(w, 520, 100, 'levy'); f.y -= 120; f.vy = 0; f.onGround = false;
    const y0 = f.y;
    tap(w, { lash: true }); run(w, ATTACKS.lash1.startup * 0.5);
    w.foeShots.push({ x: p.x + p.w + 30, y: p.y + 20, vx: -480, vy: 0, t: 0 });
    for (let t = 0; t < 1.6; t += DT) { step(w, none, DT); f.y = y0; f.vy = 0; f.vx = 0; }
    expect(f.hp).toBeLessThan(100);
  });
  it('a heavy stone is not turned', () => {
    const w = flat(), p = w.player;
    tap(w, { lash: true }); run(w, ATTACKS.lash1.startup * 0.5);
    w.foeShots.push({ x: p.x + p.w + 30, y: p.y + 20, vx: -480, vy: 0, t: 0, kind: 'stone' });
    expect(collect(w, 0.15, ['parry'])).toHaveLength(0);
  });
});

describe('the Seed Sling', () => {
  it('a tap throws at once, ahead', () => {
    const w = flat();
    tap(w, { sling: true });
    expect(w.seeds).toHaveLength(1);
    expect(w.seeds[0].vx).toBeGreaterThan(0);
    expect(w.seeds[0].mul).toBeUndefined();
  });
  it('Up + C throws nearly straight up', () => {
    const w = flat();
    tap(w, { sling: true, up: true });
    const sd = w.seeds[0];
    expect(Math.abs(sd.vy)).toBeGreaterThan(Math.abs(sd.vx) * 3);
    expect(sd.vy).toBeLessThan(0);
  });
  it('Down + C in the air throws down and ahead with a hop, once a jump', () => {
    const w = flat(), p = w.player;
    p.y = -2000; p.onGround = false; p.vy = 300; // high enough not to land meanwhile
    tap(w, { sling: true, down: true });
    expect(w.seeds[0].vy).toBeGreaterThan(0);
    expect(p.vy).toBeLessThan(-SLING.down.hop + 20);
    run(w, w.stats.ranged.cd + 0.02);
    p.vy = 300; tap(w, { sling: true, down: true });
    expect(w.seeds.at(-1)!.vy).toBeLessThan(0); // the second is an ordinary throw
    expect(p.vy).toBeGreaterThan(0);
  });
  it('held, it aims (Up tilts it higher) and looses a harder seed on release', () => {
    const w = flat(), p = w.player;
    tap(w, { sling: true });
    const tapSpeed = Math.hypot(w.seeds[0].vx, w.seeds[0].vy);
    run(w, w.stats.ranged.cd + 0.05, { sling: true });
    expect(p.slingHold).toBeGreaterThan(SLING.aim.hold);
    const flat0 = slingShot(p, w.stats, 'aimed');
    run(w, 0.3, { sling: true, up: true });
    const high = slingShot(p, w.stats, 'aimed');
    expect(high.vy).toBeLessThan(flat0.vy);
    tap(w);
    const sd = w.seeds.at(-1)!;
    expect(sd.mul).toBe(SLING.aim.dmg);
    expect(Math.hypot(sd.vx, sd.vy)).toBeGreaterThan(tapSpeed);
  });
  it('an aimed seed does twice the damage', () => {
    const w = flat(), p = w.player, f = dummy(w, 140);
    p.slingHold = SLING.aim.hold + 0.1; p.aim = 0.3; p.slingCd = 0;
    tap(w);
    run(w, 1);
    expect(100 - f.hp).toBeCloseTo(w.stats.ranged.damage * SLING.aim.dmg);
  });
});

describe('nothing else moved', () => {
  it('the dash still dodges and a whiff still costs nothing', () => {
    const w = flat();
    expect(P.dash.cd).toBeGreaterThan(0.5);
    run(w, 1, { lash: true });
    expect(w.player.hp).toBe(w.stats.hearts);
  });
});
