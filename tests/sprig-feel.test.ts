import { describe, it, expect } from 'vitest';
import { newCloth, clothStep, CLOTH } from '../src/sprig/cloth';
import { Stir, STIR, grassy } from '../src/sprig/stir';
import { surfaceUnder } from '../src/sprig/surface';
import { Juice, loadPrefs, REACT } from '../src/sprig/juice';
import { loadStyle, wardrobe } from '../src/sprig/feats';
import { enterArea } from '../src/sprig/areas';
import { makeFoe, type World } from '../src/sprig/world';
import { newSave, statsOf, type AreaId } from '../src/sprig/rpg';

const F = 1 / 60;
const tip = (c: ReturnType<typeof newCloth>) => c.pts[c.pts.length - 1];

describe('the scarf as cloth', () => {
  it('at rest it hangs down and drapes behind him; every link keeps its length', () => {
    const c = newCloth(100, 100);
    for (let i = 0; i < 240; i++) clothStep(c, 100, 100, F, i * F, -1);
    expect(tip(c).y).toBeGreaterThan(100 + CLOTH.seg * (CLOTH.n - 1) * 0.8);
    expect(tip(c).x).toBeLessThan(100); // behind him (he faces right)
    for (let i = 1; i < c.pts.length; i++) expect(Math.hypot(c.pts[i].x - c.pts[i - 1].x, c.pts[i].y - c.pts[i - 1].y)).toBeCloseTo(CLOTH.seg, 0);
  });
  it('running, it streams out behind and lifts; turning round, it swings to the other side', () => {
    const c = newCloth(100, 100);
    let x = 100;
    for (let i = 0; i < 120; i++) { x += 300 * F; clothStep(c, x, 100, F, i * F, -1); }
    expect(tip(c).x).toBeLessThan(x - CLOTH.seg * 3);
    expect(tip(c).y - 100).toBeLessThan(CLOTH.seg * 3);
    for (let i = 0; i < 120; i++) { x -= 300 * F; clothStep(c, x, 100, F, i * F, 1); }
    expect(tip(c).x).toBeGreaterThan(x + CLOTH.seg * 3);
  });
  it('falling fast, it flies up above his neck', () => {
    const c = newCloth(100, 100);
    let y = 100;
    for (let i = 0; i < 40; i++) { y += 700 * F; clothStep(c, 100, y, F, i * F, -1); }
    expect(tip(c).y).toBeLessThan(y);
  });
  it('is laid out afresh when he jumps a long way at once (a door, a respawn)', () => {
    const c = newCloth(100, 100);
    clothStep(c, 900, 300, F, 0, -1);
    expect(c.pts[0].x).toBe(900); expect(tip(c).x).toBe(900);
  });
  it('the original drawn scarf stays in the wardrobe; flowing is the default', () => {
    expect(loadStyle().cloth).toBe('flowing');
    expect([...wardrobe([]).cloth]).toEqual(['flowing', 'classic']);
  });
});

describe('the grass answering a fight', () => {
  it('a blow throws the blades out on both sides, then they spring back and settle', () => {
    const s = new Stir();
    s.add(500, 600, 1);
    expect(s.bendAt(540, 600)).toBeGreaterThan(3);
    expect(s.bendAt(460, 600)).toBeLessThan(-3);
    expect(s.bendAt(500 + STIR.reach + 10, 600)).toBe(0);
    expect(s.bendAt(540, 400)).toBe(0); // not grass on another floor
    for (let t = 0; t < STIR.life + 0.1; t += F) s.step(F);
    expect(s.pulses).toHaveLength(0);
    expect(s.bendAt(540, 600)).toBe(0);
  });
  it('it parts around him where he stands, and leans with him as he runs', () => {
    const w = world('downs'), p = w.player, s = new Stir();
    p.onGround = true; p.vx = 0;
    const cx = p.x + p.w / 2, y = p.y + p.h;
    expect(s.bendAt(cx + 10, y, p)).toBeGreaterThan(0);
    expect(s.bendAt(cx - 10, y, p)).toBeLessThan(0);
    p.vx = 300;
    expect(s.bendAt(cx - 10, y, p)).toBeGreaterThan(0);
    expect(s.bendAt(cx + 200, y, p)).toBe(0);
  });
  it('is only in green places', () => {
    expect(grassy(world('downs'))).toBe(true);
    expect(grassy(world('vlei'))).toBe(true);
    expect(grassy(world('pass'))).toBe(false);
    expect(grassy(world('pans'))).toBe(false);
  });
});

describe('what his feet sound on', () => {
  it('earth, stone, sand and wet ground by the level; wood on ledges and planks anywhere', () => {
    expect(surfaceUnder(standing(world('downs')))).toBe('earth');
    expect(surfaceUnder(standing(world('pass')))).toBe('stone');
    expect(surfaceUnder(standing(world('pans')))).toBe('sand');
    expect(surfaceUnder(standing(world('vlei')))).toBe('wet');
    const w = standing(world('downs')), p = w.player;
    w.solids.push({ kind: 'ledge', x: p.x - 20, y: p.y + p.h, w: 80, h: 16 });
    expect(surfaceUnder(w)).toBe('wood');
  });
});

describe('poses and the camera', () => {
  const juice = () => { const j = new Juice({ ...loadPrefs(), camera: 1 }); return j; };
  const fire = (j: Juice, w: World, e: World['events'][number]) => { w.events = [e]; j.events(w); w.events = []; };
  it('a named combo: a proud pose, and the camera leans in, then eases back', () => {
    const w = standing(world('downs')), j = juice();
    fire(j, w, { kind: 'combo', x: 400, y: 500, id: 'bramble' });
    j.update(F, w, true);
    expect(j.look.react).toBe('proud');
    for (let i = 0; i < 4; i++) j.update(F, w, true);
    expect(j.zoom().k).toBeGreaterThan(1.03);
    for (let t = 0; t < REACT.proud + 0.1; t += F) j.update(F, w, true);
    expect(j.look.react ?? null).toBeNull();
    expect(j.zoom().k).toBe(1);
  });
  it('with the camera turned down in comfort settings the lean-in is halved', () => {
    const w = standing(world('downs')), a = juice(), b = new Juice({ ...loadPrefs(), camera: 0.5 });
    for (const j of [a, b]) { fire(j, w, { kind: 'combo', x: 400, y: 500 }); for (let i = 0; i < 6; i++) j.update(F, w, true); }
    expect(b.zoom().k - 1).toBeCloseTo((a.zoom().k - 1) / 2, 3);
  });
  it('a perfect dodge startles him back; standing near a creep, he is ready for it (and never dozes)', () => {
    const w = standing(world('downs')), j = juice();
    fire(j, w, { kind: 'perfect', x: 400, y: 500 });
    j.update(F, w, true);
    expect(j.look.react).toBe('whoa');
    for (let t = 0; t < REACT.whoa + 0.1; t += F) j.update(F, w, true);
    const p = w.player, f = makeFoe(99, 'levy', p.x + 150, p.y + p.h, -1000, 9000); w.foes.push(f);
    for (let t = 0; t < 20; t += F) j.update(F, w, true);
    expect(j.look.react).toBe('ready');
    expect(j.look.asleep).toBe(false);
    w.foes = [];
    j.update(F, w, true);
    expect(j.look.react ?? null).toBeNull();
  });
  it('a plunge flattens the grass and shakes leaves out of a tree near it', () => {
    const w = standing(world('downs')), j = juice(), p = w.player;
    w.decor = [{ kind: 'tree', x: p.x + 100, y: p.y + p.h, h: 1 }];
    const before = j.count;
    fire(j, w, { kind: 'plunge', x: p.x, y: p.y + p.h, n: 400 });
    expect(j.stir.pulses.length).toBe(1);
    expect(j.count).toBeGreaterThan(before + 20);
  });
});

function world(area: AreaId): World {
  const s = newSave(); s.level = 10;
  const w = enterArea(statsOf(s), area, 'west', s);
  w.foes = []; w.boss = null; w.turrets = [];
  return w;
}
/** Put him on the first floor under him, still. */
function standing(w: World): World {
  const p = w.player;
  const floor = w.solids.filter((s) => s.kind === 'ground' && s.x < p.x && s.x + s.w > p.x + p.w).sort((a, b) => a.y - b.y)[0];
  p.y = floor.y - p.h; p.vx = 0; p.vy = 0; p.onGround = true;
  w.solids = w.solids.filter((s) => s.kind !== 'ledge' || s.y < p.y - 200);
  w.crumbles = []; w.movers = []; w.bridges = [];
  return w;
}

describe('squash and stretch', () => {
  it('settles even when frames come slowly (a hidden tab, a slow machine)', () => {
    const s = newSave(), w = enterArea(statsOf(s), 'green', 'start', s), j = new Juice({ ...loadPrefs(), camera: 1 });
    w.events = [{ kind: 'land', x: w.player.x, y: w.player.y, n: 900 }];
    j.events(w);
    for (let i = 0; i < 200; i++) j.update(0.1, w, true);
    expect(Number.isFinite(j.look.sx)).toBe(true);
    expect(Math.abs(j.look.sx - 1)).toBeLessThan(0.05);
    expect(Math.abs(j.look.sy - 1)).toBeLessThan(0.05);
  });
});
