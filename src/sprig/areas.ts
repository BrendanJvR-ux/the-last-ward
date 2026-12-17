// The world of Sprig, side-on: areas joined at their edges, doors and shafts.
// Hollow Green is the village in the middle. West lies the Old Wood, east the Downs (the long road to the
// Hunt-Master and Goosebridge), and under the green the Old Tunnel runs to the Barrows, past a bramble wall.
// Each wild place has a boss waiting in an arena of bramble: the Hunt-Master on the downs, Old Gnarl in the wood,
// the Burrow Mother in the tunnel, the Barrow-Wight on the barrows and the Old Pincushion at the rockfall.
// Past the Old Wood, the Mountain Road climbs the fynbos slopes under Table Mountain, where the hadedas feed.
// Last of all, beyond the downs, the long road runs out to the Winelands: vineyards under the fold mountains,
// a white-gabled homestead, and the Old Vine at the end of the rows.
import { newWorld, blankWorld, makeFoe, newPlayer, newBoss, makeTurret, openRoadHome, tierScale, step, grappleTarget, type TurretKind, type World, type Solid, type FoeKind, type Foe, type HookRun, type Anchor, type Input } from './world';
import { tierOf, levelOpen, LEVELS, AREA_NAME, ngpScale, type Stats, type Save, type AreaId } from './rpg';
import { ARENA, type Decor, type BossKind, type Theme } from './world';
import { chapterOf, tokenIds } from './story';
import { placeSecrets } from './secrets';

const ground = (x0: number, x1: number, top: number): Solid => ({ kind: 'ground', x: x0, y: top, w: x1 - x0, h: 920 - top });
const ledge = (x: number, y: number, w: number): Solid => ({ kind: 'ledge', x, y, w, h: 14 });
/** A low ceiling of rock, for the tunnel. */
const roof = (x0: number, x1: number, bottom: number): Solid => ({ kind: 'ground', x: x0, y: -400, w: x1 - x0, h: bottom + 400 });

/** The highest ground at x with open air above it for a tower to stand in (null over a pit). A roof is no floor. */
function groundAt(w: World, x: number, room = 120): number | null {
  const hw = 30, open = (top: number) => !w.solids.some((o) => o.kind === 'ground' && o.x < x + hw && o.x + o.w > x - hw && o.y < top && o.y + o.h > top - room);
  const tops = w.solids.filter((g) => g.kind === 'ground' && x - hw >= g.x && x + hw <= g.x + g.w && g.y > 0 && open(g.y)).map((g) => g.y);
  return tops.length ? Math.min(...tops) : null;
}
/** The wild towers of each level: [kind, x], stood on the ground there. */
export const TOWERS: Partial<Record<AreaId, [TurretKind, number][]>> = {
  wood: [['bramble', 2540], ['bramble', 620]],
  mountain: [['ember', 2860], ['bell', 1720], ['bramble', 1120]],
  tunnel: [['bell', 700], ['gargoyle', 1300], ['bramble', 1800]],
  barrows: [['menhir', 640], ['beacon', 1060], ['bell', 1580], ['gargoyle', 1880]],
  vines: [['ember', 1000], ['bell', 1640], ['gargoyle', 2240], ['beacon', 2620]],
  vlei: [['bell', 880], ['gargoyle', 2200]],
  pans: [['menhir', 600], ['gargoyle', 2100]],
  pass: [['ember', 300], ['bell', 2300]],
  light: [['beacon', 500], ['gargoyle', 1900]],
  gorge: [['bramble', 300], ['menhir', 1750]],
  kite: [['bramble', 800], ['ember', 1620], ['bell', 2300]],
  ward: [['bramble', 900], ['gargoyle', 1800], ['bell', 2420]],
  keep: [['gargoyle', 760], ['beacon', 1560], ['menhir', 2200]],
  downs: [['bramble', 1500], ['ember', 3300], ['gargoyle', 5200], ['menhir', 7600], ['beacon', 9800], ['bell', 11880], ['gargoyle', 12700]],
};

/** Where Sprig arrives, for each way into each area. */
export const ENTRIES: Record<AreaId, Record<string, { x: number; y: number; face: 1 | -1 }>> = {
  green: { start: { x: 1000, y: 600, face: 1 }, east: { x: 2300, y: 600, face: -1 }, west: { x: 90, y: 600, face: 1 }, well: { x: 1420, y: 600, face: 1 } },
  downs: { start: { x: 120, y: 600, face: 1 } },
  tunnel: { shaft: { x: 230, y: 330, face: 1 }, east: { x: 2900, y: 620, face: -1 } },
  wood: { east: { x: 2700, y: 620, face: -1 }, west: { x: 90, y: 620, face: 1 } },
  mountain: { east: { x: 3300, y: 620, face: -1 } },
  barrows: { west: { x: 90, y: 620, face: 1 } },
  vines: { west: { x: 90, y: 620, face: 1 } },
  vlei: { west: { x: 90, y: 620, face: 1 } },
  fourteen: { west: { x: 90, y: 620, face: 1 } },
  pans: { west: { x: 90, y: 620, face: 1 } },
  pass: { west: { x: 90, y: 620, face: 1 } },
  light: { west: { x: 90, y: 620, face: 1 } },
  gorge: { west: { x: 90, y: 620, face: 1 } },
  kite: { west: { x: 90, y: 620, face: 1 } },
  ward: { west: { x: 90, y: 620, face: 1 } },
  keep: { west: { x: 90, y: 620, face: 1 } },
  lane: { west: { x: 90, y: 620, face: 1 } },
};

/** Where each chapter's objective pieces lie (x along the level; they sit on the ground there). */
export const TOKEN_X: Partial<Record<AreaId, number[]>> = {
  wood: [300, 900, 2600], mountain: [3000, 2000, 1050], tunnel: [700, 1300, 1800], barrows: [300, 1200, 1800],
  downs: [ARENA.x0 - 900, ARENA.x0 - 300], vines: [1250, 1960, 2560],
  vlei: [1300, 1750, 2150], fourteen: [700, 1700, 2250], pans: [1000, 1500, 2050], pass: [800, 1300, 2100], light: [950, 1450, 1900],
  gorge: [850, 1300, 2170], kite: [1150, 1500, 2300], ward: [700, 1500, 2300], keep: [600, 1500, 2300],
};

/**
 * The living-root course laid over a chapter, read from its ground: knots for the vine over its gaps, a giant protea
 * under a ledge a plain jump cannot reach, a root socket at its widest gap (from Chapter 7, once bridges are learned),
 * and from Chapter 5 a thorn bed over soft soil (jump it, burrow under it, or walk through it in bark).
 * Levels built by hand keep the pads and knots they have. Nothing here is ever needed to finish a level.
 */
/**
 * Can this line of knots be crossed? Played out on a copy of the level's ground, pads, platforms and planks (no creeps): from the floor before
 * the first knot, hold the grapple, swing forward, let go a little past the bottom of each swing and hook the next,
 * then fly on into the ring. The same simple play a person would use; a line it cannot cross is not placed.
 */
export function crossable(w: World, run: HookRun, anchors: Anchor[]): boolean {
  const t = blankWorld({ ...w.stats, vine: true }, w.areaId, w.theme, w.width, w.spawn);
  t.height = w.height; t.solids = w.solids; t.anchors = anchors; t.hookRun = { ...run, state: 'idle' };
  // what else in the level can catch or throw him (copied, since stepping changes them)
  t.blooms = structuredClone(w.blooms); t.movers = structuredClone(w.movers); t.crumbles = structuredClone(w.crumbles);
  t.ladders = w.ladders; t.thorns = w.thorns;
  const a0 = anchors[run.anchors[0]], DT = 1 / 120, none: Input = { left: false, right: false, jump: false, lash: false };
  const p = t.player = newPlayer({ x: a0.x - 150, y: a0.y + 40 }, t.stats);
  for (let i = 0; i < 60; i++) step(t, none, DT);
  if (!p.onGround) return false;
  let k = 0, held = false;
  for (let i = 0; i < 720 && t.hookRun!.state !== 'done'; i++) {
    const inp: Input = { ...none, right: true };
    const sw = p.swing;
    if (sw) {
      inp.grapple = true; inp.up = true;
      if (sw.ang > 0.55 && sw.av > 0 && sw.len <= 200) { inp.grapple = false; k = run.anchors.indexOf(sw.a) + 1; held = false; }
    } else if (!p.zip && k < run.anchors.length) {
      const g = grappleTarget(t, p, true);
      if (g?.kind === 'anchor' && g.i === run.anchors[k] && !held) { inp.grapple = true; inp.up = true; held = true; } else held = false;
    }
    step(t, inp, DT);
    if (k > 0 && t.hookRun!.state === 'idle') return false;
  }
  return t.hookRun!.state === 'done';
}

/** The optional line of knots: how many, how far apart and how high over the floor, where the ring sits past the
 *  last (its top and bottom above the floor; it only counts during a run, which touching the ground ends), and the sap
 *  for crossing it the first time. */
export const HOOK_RUN = { knots: 4, gap: 250, high: 260, ring: 210, ringW: 100, ringTop: 260, ringBottom: 60, sap: 8 };
export function rootCourse(w: World, chapter: number) {
  const arena = w.boss?.arena;
  const away = (x0: number, x1: number) => !arena || x1 < arena.x0 - 140 || x0 > arena.x1 + 140;
  const floors = w.solids.filter((s) => s.kind === 'ground' && s.y >= 420 && s.w >= 60).sort((a, b) => a.x - b.x);
  const gaps: { a: Solid; b: Solid; x0: number; x1: number }[] = [];
  for (let i = 1; i < floors.length; i++) {
    const a = floors[i - 1], b = floors[i], x0 = a.x + a.w, x1 = b.x;
    if (x1 - x0 >= 100 && away(x0, x1)) gaps.push({ a, b, x0, x1 });
  }
  if (!w.anchors.length && chapter >= 2) {
    for (const g of gaps) {
      const x = (g.x0 + g.x1) / 2, y = Math.min(g.a.y, g.b.y) - 235;
      if (w.solids.some((s) => s.kind === 'ledge' && x > s.x - 30 && x < s.x + s.w + 30 && s.y > y - 20 && s.y < y + 150)) continue;
      w.anchors.push({ x, y });
    }
  }
  if (!w.blooms.length) {
    for (const l of w.solids.filter((s) => s.kind === 'ledge').sort((a, b) => a.y - b.y)) {
      const x = l.x - 80, f = floors.find((s) => x >= s.x + 10 && x + 56 <= s.x + s.w - 10);
      if (!f || f.y - l.y < 120 || f.y - l.y > 300 || !away(x, x + 56)) continue;
      if (w.checkpoints.some((c) => Math.abs(c.x - x) < 90)) continue;
      w.blooms.push({ x, y: f.y - 30, w: 56, t: 9 });
      break;
    }
  }
  // from Chapter 2 (when the vine and the grapple's knots open up): an optional line of knots high over the longest
  // clear stretch of floor, to cross without touching the ground, ending at a ring
  if (chapter >= 2 && !w.hookRun) {
    const H = HOOK_RUN, len = (H.knots - 1) * H.gap + H.ring + 40;
    const lo = w.spawn.x + 300, hi = (arena ? arena.x0 - 200 : w.width - 300) - len;
    const free = (x: number, y: number, r: number) => !w.solids.some((q) => x + r > q.x && x - r < q.x + q.w && y + r > q.y && y - r < q.y + q.h)
      && !w.anchors.some((a) => Math.hypot(a.x - x, a.y - y) < 90) && !w.exits.some((e) => Math.abs(e.x - x) < 200);
    for (let start = lo; start <= hi; start += 50) {
      const xs = Array.from({ length: H.knots }, (_, i) => start + i * H.gap), ringX = xs[H.knots - 1] + H.ring;
      // measured from the highest floor under the line
      const under = floors.filter((f) => f.x < ringX + 40 && f.x + f.w > start - 40);
      if (!under.length) continue;
      const top = Math.min(...under.map((f) => f.y)), y = top - H.high;
      if (!xs.every((x) => free(x, y, 55)) || !free(ringX, top - (H.ringTop + H.ringBottom) / 2, 60)) continue;
      // no solid ground across any swing (a vine's length below each knot, a good way either side) or between the knots
      // (ledges let him pass up through them)
      const body = (x: number, yy: number) => !w.solids.some((q) => q.kind === 'ground' && x + 16 > q.x && x - 16 < q.x + q.w && yy + 28 > q.y && yy - 28 < q.y + q.h);
      const arcs = xs.every((x) => { for (let a = -1; a <= 1.01; a += 0.1) if (!body(x + Math.sin(a) * 200, y + Math.cos(a) * 200)) return false; return true; });
      const lines = xs.every((x, i) => i === 0 || Array.from({ length: 12 }, (_, k) => k / 12).every((f) => body(xs[i - 1] + (x - xs[i - 1]) * f, y + 150 * (1 - f))));
      if (!arcs || !lines) continue;
      const first = w.anchors.length, anchors = [...w.anchors, ...xs.map((x) => ({ x, y }))];
      const run: HookRun = { anchors: xs.map((_, i) => first + i), ring: { x: ringX - H.ringW / 2, y: top - H.ringTop, w: H.ringW, h: H.ringTop - H.ringBottom }, state: 'idle', sap: H.sap * chapter };
      // only a line that can really be crossed (ledges and the like can catch a flight between knots)
      if (!crossable(w, run, anchors)) continue;
      w.anchors = anchors; w.hookRun = run;
      break;
    }
  }
  if (chapter >= 7 && !w.sockets.length) {
    const g = gaps.filter((g) => Math.abs(g.a.y - g.b.y) <= 60).sort((p, q) => (q.x1 - q.x0) - (p.x1 - p.x0))[0];
    if (g) w.sockets.push({ x: g.x0, y: g.a.y, dir: 1, len: g.x1 - g.x0 + 24, cd: 0 });
  }
  if (chapter >= 5 && !w.soils.length) {
    const busy = (x: number) => w.checkpoints.some((c) => Math.abs(c.x - x) < 160) || w.npcs.some((n) => Math.abs(n.x - x) < 160)
      || w.items.some((it) => Math.abs(it.x - x) < 160) || w.exits.some((e) => Math.abs(e.x - x) < 260) || Math.abs(w.spawn.x - x) < 450
      || w.blooms.some((b) => Math.abs(b.x - x) < 200);
    // the part of each floor clear of the arena, widest first
    const spans = floors.filter((f) => f.y >= 480).map((f) => {
      let x0 = Math.max(f.x, -100), x1 = f.x + f.w;
      if (arena && x1 > arena.x0 - 140 && x0 < arena.x1 + 140) { if (x0 < arena.x0 - 140) x1 = arena.x0 - 140; else x0 = Math.max(x0, arena.x1 + 140); }
      return { f, x0, x1 };
    }).filter((s) => s.x1 - s.x0 >= 320).sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0));
    for (const { f, x0, x1 } of spans) {
      const x = (x0 + x1) / 2;
      if (busy(x)) continue;
      w.thorns.push({ x: x - 55, y: f.y - 14, w: 110, h: 14 });
      w.soils.push({ x0: x - 125, x1: x + 125, y: f.y });
      break;
    }
  }
}

/** A later chapter's level: ground and ledges, its people and creeps, a boss arena at the far end, and the road home west. */
interface Spec {
  theme: Theme; width: number; ground: [number, number, number][]; ledges: [number, number, number][];
  foes: [FoeKind, number, number, number, number][]; boss?: [BossKind, number, number, number]; leaves: [number, number][];
  decor: Decor[]; lanterns: [number, number][]; npcs?: { id: 'nell'; x: number; face: 1 | -1 }[];
}
const CH = (x0: number, x1: number, top: number): [number, number, number] => [x0, x1, top];
const G = 620;
const SPECS: Partial<Record<AreaId, Spec>> = {
  vlei: {
    theme: 'vlei', width: 3400,
    ground: [CH(-200, 520, G), CH(640, 1000, 580), CH(1120, 1460, 600), CH(1580, 1900, 560), CH(2020, 2340, 600), CH(2460, 3600, G)],
    ledges: [[530, 520, 90], [1010, 500, 100], [1470, 480, 100], [1910, 470, 100], [2350, 500, 100]],
    foes: [['hound', 820, 660, 990, 580], ['lancer', 1300, 1130, 1450, 600], ['runner', 1720, 1590, 1890, 560], ['levy', 2150, 2030, 2330, 600], ['pincushion', 2520, 2470, 2590, G]],
    boss: ['pelican', 2620, 3320, 3000], leaves: [[575, 480], [1060, 460], [1520, 440], [1960, 430], [2400, 460], [800, 540]],
    decor: [[300, 1.4], [1060, 1.2], [1510, 1], [1960, 1.3], [2400, 1.1], [3360, 1.2]].map(([x, h]) => ({ kind: 'reeds' as const, x, y: 700, h })),
    lanterns: [[1640, 560]],
  },
  fourteen: {
    theme: 'house', width: 3400,
    ground: [CH(-200, 900, G), CH(900, 1400, 580), CH(1400, 2000, G), CH(2000, 2400, 560), CH(2400, 3600, G)],
    ledges: [[500, 480, 120], [1150, 440, 120], [1700, 470, 140], [2200, 420, 120]],
    foes: [['levy', 620, 420, 880, G], ['hound', 1200, 910, 1390, 580], ['runner', 1700, 1410, 1990, G], ['bulb', 2200, 2010, 2390, 560], ['levy', 2480, 2410, 2590, G]],
    boss: ['silverfish', 2620, 3320, 3000], leaves: [[560, 440], [1210, 400], [1770, 430], [2260, 380], [1000, 540]],
    decor: [{ kind: 'stove', x: 140, y: G }], lanterns: [[1450, G]], npcs: [{ id: 'nell', x: 260, face: 1 }],
  },
  pans: {
    theme: 'pans', width: 3500,
    ground: [CH(-200, 760, G), CH(860, 1240, G), CH(1340, 1700, 600), CH(1800, 2200, G), CH(2300, 3700, G)],
    ledges: [[1000, 480, 120], [1950, 470, 120], [770, 560, 80], [1250, 560, 80], [1710, 550, 80], [2210, 560, 80]],
    foes: [['hound', 500, 300, 740, G], ['runner', 1000, 870, 1230, G], ['hound', 1500, 1350, 1690, 600], ['lancer', 2000, 1810, 2190, G], ['pincushion', 2450, 2320, 2580, G]],
    boss: ['ram', 2620, 3360, 3000], leaves: [[1060, 440], [2010, 430], [800, 520], [1280, 520], [1750, 510]],
    decor: [{ kind: 'wheel', x: 3420, y: G, h: 1.3 }], lanterns: [[1850, G]],
  },
  pass: {
    theme: 'pass', width: 3400,
    ground: [CH(-200, 600, G), CH(600, 1000, 560), CH(1100, 1500, 500), CH(1600, 1900, 560), CH(2000, 3600, G)],
    ledges: [[1020, 520, 60], [1520, 470, 70], [1910, 500, 80], [780, 420, 120], [1250, 360, 140]],
    foes: [['levy', 400, 200, 590, G], ['runner', 800, 610, 990, 560], ['lancer', 1300, 1110, 1490, 500], ['hound', 1750, 1610, 1890, 560], ['bulb', 2250, 2050, 2580, G]],
    boss: ['dassie', 2620, 3320, 3000], leaves: [[840, 380], [1320, 320], [1550, 430], [1950, 460], [1040, 480]],
    decor: [250, 1050, 1950, 2900].map((x) => ({ kind: 'pipe' as const, x, y: x === 1050 ? 500 : x === 1950 ? G : x === 250 ? G : G, h: 1 })), lanterns: [[1650, 560]],
  },
  light: {
    theme: 'light', width: 3500,
    ground: [CH(-200, 650, G), CH(780, 1150, 590), CH(1280, 1600, 560), CH(1730, 2050, 600), CH(2180, 3700, G)],
    ledges: [[690, 530, 70], [1180, 500, 80], [1640, 480, 70], [2080, 520, 80], [1400, 400, 120]],
    foes: [['hound', 400, 200, 640, G], ['lancer', 1000, 790, 1140, 590], ['runner', 1400, 1290, 1590, 560], ['levy', 1900, 1740, 2040, 600], ['pincushion', 2350, 2200, 2580, G]],
    boss: ['moth', 2620, 3320, 3000], leaves: [[720, 490], [1215, 460], [1670, 440], [2115, 480], [1460, 360]],
    decor: [{ kind: 'lighthouse', x: 3400, y: G }], lanterns: [[1330, 560]],
  },
  gorge: {
    theme: 'gorge', width: 3400,
    ground: [CH(-200, 560, G), CH(700, 1000, G), CH(1140, 1440, G), CH(1580, 1880, G), CH(2020, 2320, G), CH(2460, 3600, G)],
    ledges: [[595, 560, 70], [1035, 540, 70], [1475, 530, 70], [1915, 540, 70], [2355, 550, 70], [1250, 420, 120]],
    foes: [['levy', 400, 200, 550, G], ['hound', 850, 710, 990, G], ['lancer', 1300, 1150, 1430, G], ['runner', 1700, 1590, 1870, G], ['levy', 2150, 2030, 2310, G], ['bulb', 2520, 2470, 2590, G]],
    boss: ['spanback', 2620, 3320, 3000], leaves: [[630, 520], [1070, 500], [1510, 490], [1950, 500], [2390, 510], [1310, 380]],
    decor: [{ kind: 'arch', x: 740, y: G, w: 220 }, { kind: 'arch', x: 1620, y: G, w: 220 }, { kind: 'arch', x: 3100, y: G, w: 260 }], lanterns: [[1600, G]],
  },
  kite: {
    theme: 'fields', width: 3400,
    ground: [CH(-200, 900, G), CH(900, 1300, 590), CH(1300, 1700, 560), CH(1700, 2000, 600), CH(2100, 3600, G)],
    ledges: [[2010, 540, 80], [1100, 450, 140], [1500, 420, 130]],
    foes: [['hound', 500, 300, 880, G], ['hound', 700, 300, 880, G], ['runner', 1200, 910, 1290, 590], ['lancer', 1550, 1310, 1690, 560], ['levy', 1850, 1710, 1990, 600], ['pincushion', 2400, 2200, 2580, G]],
    boss: ['kite', 2620, 3320, 3000], leaves: [[1170, 410], [1560, 380], [2050, 500], [600, 560], [1400, 520]],
    decor: [[100, 200], [420, 260], [960, 180], [1340, 220], [1760, 160], [2180, 300], [2700, 260], [3100, 240]].map(([x, w]) => ({ kind: 'canola' as const, x, y: x > 900 && x < 1300 ? 590 : x >= 1300 && x < 1700 ? 560 : x >= 1700 && x < 2000 ? 600 : G, w })),
    lanterns: [[1350, 560]],
  },
  ward: {
    theme: 'ward', width: 3400,
    ground: [CH(-200, 1000, G), CH(1000, 1400, 590), CH(1400, 2200, G), CH(2200, 2500, 580), CH(2500, 3600, G)],
    ledges: [[600, 470, 120], [1700, 460, 140]],
    foes: [['levy', 400, 200, 990, G], ['levy', 760, 200, 990, G], ['lancer', 1200, 1010, 1390, 590], ['hound', 1600, 1410, 2190, G], ['runner', 1950, 1410, 2190, G], ['bulb', 2350, 2210, 2490, 580], ['levy', 2540, 2510, 2590, G]],
    boss: ['coat', 2620, 3320, 3000], leaves: [[660, 430], [1770, 420], [1150, 550], [2300, 540]],
    decor: [{ kind: 'leytower', x: 760, y: G }, { kind: 'leytower', x: 1560, y: G }, { kind: 'leytower', x: 2380, y: 580 }, { kind: 'leytower', x: 3360, y: G }], lanterns: [[1450, G]],
  },
  keep: {
    theme: 'keep', width: 3500,
    ground: [CH(-200, 800, G), CH(900, 1300, G), CH(1400, 1800, 580), CH(1900, 3700, G)],
    ledges: [[820, 540, 60], [1320, 520, 60], [1820, 520, 60], [1000, 420, 140], [1550, 400, 140]],
    foes: [['lancer', 500, 300, 790, G], ['hound', 1000, 910, 1290, G], ['levy', 1150, 910, 1290, G], ['runner', 1600, 1410, 1790, 580], ['bulb', 2100, 1920, 2580, G], ['lancer', 2400, 1920, 2580, G]],
    boss: ['keeper', 2620, 3320, 3000], leaves: [[1060, 380], [1610, 360], [850, 500], [1350, 480], [1850, 480]],
    decor: [{ kind: 'wheel', x: 640, y: G }, { kind: 'wheel', x: 1560, y: 580 }, { kind: 'wheel', x: 2360, y: G }, { kind: 'door', x: 3340, y: G }], lanterns: [[1950, G]],
  },
  lane: {
    theme: 'lane', width: 3200,
    ground: [CH(-200, 3400, G)], ledges: [], foes: [], leaves: [],
    decor: Array.from({ length: 14 }, (_, i) => ({ kind: 'house14' as const, x: 160 + i * 210, y: G, w: 180, text: [String(i + 1)], lit: i === 13 })),
    lanterns: [], npcs: [{ id: 'nell', x: 2960, face: -1 }],
  },
};

function build(area: AreaId, stats: Stats): World {
  let id = 1;
  const foe = (kind: FoeKind, x: number, minX: number, maxX: number, g: number): Foe => ({ ...makeFoe(1000 + id++, kind, x, g, minX, maxX), native: true });
  switch (area) {
    case 'downs': return newWorld(stats);

    case 'green': {
      // the village: a flat green between the wood and the downs, with the old well-shaft down to the tunnel
      const G = 600, w = blankWorld(stats, 'green', 'green', 2400, { x: 1000, y: G - stats.body.h });
      w.solids.push(ground(-200, 2600, G));
      w.exits.push(
        { x: -200, y: 300, w: 30, h: 320, to: 'wood', entry: 'east', label: 'the Old Wood' },
        { x: 2370, y: 300, w: 40, h: 320, to: 'downs', entry: 'start', label: 'the Downs, and Goosebridge' },
        { x: 1290, y: 520, w: 80, h: 80, to: 'tunnel', entry: 'shaft', label: 'climb down the well', door: true },
        // the Waystone: the road to every level that is open
        { x: 2160, y: 480, w: 60, h: 120, to: 'green', entry: 'start', label: 'read the Waystone: the roads', door: true, waystone: true },
        // the training yard, through the gate past the well
        { x: 1680, y: 500, w: 60, h: 100, to: 'green', entry: 'start', label: 'the training yard: practise', door: true, yard: true },
      );
      w.npcs.push({ id: 'miller', x: 420, y: G, face: 1 }, { id: 'heron', x: 700, y: G, face: -1 }, { id: 'wizard', x: 1020, y: G, face: -1 }, { id: 'child', x: 1480, y: G, face: -1 }, { id: 'gander', x: 1820, y: G, face: -1 });
      w.decor.push(
        { kind: 'mill', x: 260, y: G },
        { kind: 'cottage', x: 520, y: G, w: 150, h: 116, lit: true },
        { kind: 'stall', x: 760, y: G },
        { kind: 'cottage', x: 860, y: G, w: 180, h: 136, lit: true, text: ['the Inkwell'] },
        { kind: 'well', x: 1330, y: G },
        { kind: 'cottage', x: 1560, y: G, w: 150, h: 112, lit: false },
        { kind: 'cottage', x: 1940, y: G, w: 170, h: 124, lit: true },
        { kind: 'sign', x: 2250, y: G, text: ['the Downs →', 'Goosebridge →'] },
        { kind: 'waystone', x: 2190, y: G },
        { kind: 'sign', x: 120, y: G, text: ['← the Old Wood'] },
        { kind: 'sign', x: 1710, y: G, text: ['Training yard'] },
        { kind: 'tree', x: 40, y: G, h: 1.2 },
        { kind: 'tree', x: 2140, y: G, h: 0.9 },
      );
      w.checkpoints.push({ x: 1100, y: G, lit: false });
      return w;
    }

    case 'tunnel': {
      // under the green: a long low passage, a pit to cross, a chest with a sail, and a bramble wall before the barrows
      const G = 620, w = blankWorld(stats, 'tunnel', 'cave', 3000, { x: 230, y: 330 });
      w.solids.push(
        ground(-200, 980, G), ground(1180, 3200, G),
        ledge(1010, 560, 70), ledge(1110, 520, 60),
        roof(-200, 160, 600), roof(300, 3200, 330),
        { kind: 'ground', x: 1650, y: 330, w: 260, h: 110 }, // the roof dips: duck under
      );
      w.ladders.push({ x: 208, y: 250, w: 44, h: G - 250 });
      w.exits.push({ x: 180, y: 200, w: 100, h: 66, to: 'green', entry: 'well', label: 'up the well' }, { x: 2970, y: 330, w: 40, h: 300, to: 'barrows', entry: 'west', label: 'the Barrows' });
      w.gates.push({ id: 'gate_tunnel', x: 2600, y: 330, w: 60, h: G - 330, hp: 4, broken: false, need: 2 });
      w.items.push({ id: 'chest_tunnel', kind: 'chest', x: 1500, y: G - 40, w: 48, h: 40, got: false, holds: 'sail_tunnel' });
      w.foes.push(
        foe('levy', 600, 400, 960, G), foe('levy', 760, 400, 960, G), foe('runner', 1400, 1200, 1640, G),
        foe('lancer', 900, 820, 960, G), foe('hound', 1300, 1200, 1640, G),
      );
      // the Burrow Mother, a great old bulb rooted in the dark before the bramble wall
      w.boss = newBoss('burrow', { x0: 1960, x1: 2580, floor: G, wallH: G - 330 }, 2380);
      const sleeper = foe('levy', 1580, 1560, 1620, G); sleeper.asleep = true; sleeper.hurtT = 1e9; w.foes.push(sleeper);
      w.foesTotal = w.foes.length;
      w.leaves.push(...[[700, 560], [1045, 500], [1140, 460], [1780, 580], [2300, 560]].map(([x, y]) => ({ x, y, got: false, t: x })));
      w.decor.push({ kind: 'mushrooms', x: 520, y: G }, { kind: 'mushrooms', x: 1300, y: G }, { kind: 'mushrooms', x: 2100, y: G }, { kind: 'roots', x: 900, y: 330 }, { kind: 'roots', x: 2300, y: 330 });
      w.checkpoints.push({ x: 1260, y: G, lit: false });
      return w;
    }

    case 'wood': {
      // west of the green: tall trees, ladders up their trunks, and a sail caught in the highest crown
      const G = 620, w = blankWorld(stats, 'wood', 'wood', 2800, { x: 2700, y: G - stats.body.h });
      w.solids.push(
        ground(-200, 700, G), ground(860, 2900, G),
        ledge(700, 560, 160),
        // the trees' platforms
        ledge(1220, 440, 160), ledge(1420, 330, 140), ledge(1640, 240, 160), ledge(1900, 170, 180), ledge(2150, 260, 140),
        ledge(400, 430, 180), ledge(180, 300, 140),
      );
      w.ladders.push({ x: 1290, y: 440, w: 34, h: G - 440 }, { x: 460, y: 430, w: 34, h: G - 430 });
      w.exits.push({ x: 2790, y: 300, w: 40, h: 330, to: 'green', entry: 'west', label: 'Hollow Green' }, { x: -200, y: 300, w: 30, h: 330, to: 'mountain', entry: 'east', label: 'the Mountain Road' });
      w.items.push({ id: 'sail_wood', kind: 'sail', x: 1965, y: 110, w: 50, h: 50, got: false });
      w.foes.push(
        foe('runner', 2450, 2280, 2700, G), foe('hound', 1300, 880, 1420, G), foe('hound', 1100, 880, 1420, G),
        foe('lancer', 1000, 880, 1180, G), foe('levy', 300, 40, 680, G), foe('pincushion', 560, 300, 690, G),
      );
      w.foesTotal = w.foes.length;
      w.leaves.push(...[[1290, 400], [1490, 290], [1720, 200], [2220, 220], [250, 260], [480, 390], [780, 520]].map(([x, y]) => ({ x, y, got: false, t: x })));
      // Old Gnarl, the walking oak, among the tallest trees (the walls grow high: the crowns are no way out)
      w.boss = newBoss('gnarl', { x0: 1460, x1: 2260, floor: G, wallH: 900 }, 1700);
      w.decor.push(...[100, 520, 1300, 1700, 2000, 2400].map((x, i) => ({ kind: 'tree' as const, x, y: G, h: 1.4 + (i % 3) * 0.3 })), { kind: 'sign', x: 200, y: G, text: ['← the Mountain Road'] });
      w.checkpoints.push({ x: 2400, y: G, lit: false });
      // giant proteas under the trees: land on one and it throws Sprig up toward the platforms
      w.blooms.push({ x: 1104, y: G - 30, w: 56, t: 9 }, { x: 554, y: G - 30, w: 56, t: 9 });
      // knots high in the crowns, for a vine once he has one (a way up to the sail without the ladders)
      w.anchors.push({ x: 1560, y: 150 }, { x: 1790, y: 70 });
      return w;
    }

    case 'mountain': {
      // under Table Mountain: a sandstone road through the fynbos, a pit, a climb to a lookout, and hadedas on the turf
      const G = 620, w = blankWorld(stats, 'mountain', 'cape', 3400, { x: 3300, y: G - stats.body.h });
      w.solids.push(
        { kind: 'ground', x: -320, y: -400, w: 320, h: 1400 }, // where the road ends at a rockfall
        ground(-200, 820, G), ground(820, 1260, 560), ledge(1300, 520, 90), ground(1420, 2300, G), ground(2300, 2520, 540), ground(2520, 3600, G),
        ledge(1600, 500, 160), ledge(1820, 400, 150), ledge(2040, 300, 170), ledge(2700, 500, 160), ledge(420, 480, 150),
      );
      w.exits.push({ x: 3390, y: 300, w: 40, h: 330, to: 'wood', entry: 'west', label: 'the Old Wood' });
      w.foes.push(
        foe('runner', 2900, 2560, 3250, G), foe('hound', 2100, 1440, 2280, G), foe('hound', 1700, 1440, 2280, G),
        foe('lancer', 1050, 840, 1240, 560), foe('pincushion', 1560, 1440, 1800, G), foe('levy', 2450, 2320, 2500, 540),
      );
      // the Old Pincushion guards the rockfall, and the egg that rolled there
      w.boss = newBoss('pincushion', { x0: 40, x1: 790, floor: G, wallH: 620 }, 260);
      w.foesTotal = w.foes.length;
      w.leaves.push(...[[3000, 560], [2770, 460], [2400, 490], [1680, 460], [1890, 360], [2090, 260], [2150, 260], [1340, 480], [1100, 520], [490, 440], [200, 560]].map(([x, y]) => ({ x, y, got: false, t: x })));
      w.decor.push(
        { kind: 'sign', x: 3180, y: G, text: ['the Old Wood →'] },
        { kind: 'sign', x: 120, y: G, text: ['the bay road: rockfall'] },
        ...[3100, 2650, 2240, 1500, 960, 700, 340].map((x, i) => ({ kind: 'protea' as const, x, y: x > 820 && x < 1260 ? 560 : G, h: 0.9 + (i % 3) * 0.2 })),
        { kind: 'hadeda', x: 2860, y: G, face: -1 }, { kind: 'hadeda', x: 2960, y: G, face: 1 }, { kind: 'hadeda', x: 1980, y: G, face: -1 },
        { kind: 'hadeda', x: 1150, y: 560, face: 1 }, { kind: 'hadeda', x: 640, y: G, face: -1 },
      );
      // Mevrou Hadeda, by the road, and the three eggs the wind rolled away from her nest
      w.npcs.push({ id: 'hadeda', x: 2640, y: G, face: -1 });
      w.items.push(
        { id: 'egg_lookout', kind: 'egg', x: 2180, y: 300 - 30, w: 24, h: 30, got: false },
        { id: 'egg_shelf', kind: 'egg', x: 880, y: 560 - 30, w: 24, h: 30, got: false },
        { id: 'egg_rockfall', kind: 'egg', x: 40, y: G - 30, w: 24, h: 30, got: false },
      );
      w.checkpoints.push({ x: 1900, y: G, lit: false }, { x: 960, y: 560, lit: false });
      // a stone pine leaning over the pit, and a knot under the lookout, for the vine
      w.anchors.push({ x: 1340, y: 290 }, { x: 1975, y: 160 });
      w.blooms.push({ x: 2554, y: 540 - 30, w: 56, t: 9 });
      return w;
    }

    case 'barrows': {
      // past the bramble: the barrow downs at night, a Bulb Mother among the mounds, and a chest with the last sail
      const G = 620, w = blankWorld(stats, 'barrows', 'barrows', 2600, { x: 90, y: G - stats.body.h });
      w.solids.push(ground(-200, 900, G), ground(900, 1500, 560), ground(1500, 2800, G), ledge(1100, 440, 140), ledge(1700, 470, 140));
      w.exits.push({ x: -200, y: 300, w: 30, h: 330, to: 'tunnel', entry: 'east', label: 'the Old Tunnel' });
      w.items.push({ id: 'chest_barrows', kind: 'chest', x: 2380, y: G - 40, w: 48, h: 40, got: false, holds: 'sail_barrows' });
      w.foes.push(
        foe('lancer', 700, 500, 880, G), foe('pincushion', 1200, 920, 1480, 560), foe('runner', 1350, 920, 1480, 560),
        foe('bulb', 1800, 1680, 1920, G), foe('levy', 1600, 1520, 1900, G), foe('hound', 1750, 1520, 1930, G),
      );
      // the Barrow-Wight, risen from the great mound, between Sprig and the last sail
      w.boss = newBoss('wight', { x0: 1990, x1: 2580, floor: G }, 2300);
      w.foesTotal = w.foes.length;
      w.leaves.push(...[[1170, 400], [1770, 430], [600, 560], [2000, 560]].map(([x, y]) => ({ x, y, got: false, t: x })));
      w.decor.push({ kind: 'mound', x: 480, y: G, w: 300 }, { kind: 'mound', x: 1900, y: G, w: 380 }, { kind: 'mound', x: 2450, y: G, w: 260 });
      w.checkpoints.push({ x: 1550, y: G, lit: false });
      return w;
    }

    case 'vines': {
      // the Winelands: a homestead and its cellar, terraced vine rows, a washed-out gully, and the Old Vine at the end
      const G = 620, T = 570, w = blankWorld(stats, 'vines', 'vines', 3700, { x: 90, y: G - stats.body.h });
      w.solids.push(
        ground(-200, 1100, G), ground(1100, 1560, T), ground(1560, 1700, G), ground(1840, 2700, G), ground(2700, 3900, G),
        ledge(1180, 450, 140), ledge(1735, 545, 70), ledge(2050, 480, 160), ledge(2300, 380, 150),
      );
      w.exits.push({ x: -200, y: 300, w: 30, h: 330, to: 'green', entry: 'east', label: 'the long road to Hollow Green' });
      w.foes.push(
        foe('levy', 760, 620, 1080, G), foe('hound', 950, 700, 1080, G), foe('lancer', 1380, 1120, 1540, T),
        foe('pincushion', 2000, 1860, 2300, G), foe('runner', 2200, 1860, 2680, G), foe('bulb', 2500, 2350, 2680, G), foe('levy', 2450, 1880, 2680, G),
      );
      // the Old Vine, grown wild at the end of the oldest rows
      w.boss = newBoss('vine', { x0: 2860, x1: 3620, floor: G }, 3320);
      w.foesTotal = w.foes.length;
      w.leaves.push(...[[620, 560], [1250, 410], [1480, 520], [1770, 500], [2130, 440], [2370, 340], [2420, 340], [2800, 560]].map(([x, y]) => ({ x, y, got: false, t: x })));
      w.decor.push(
        { kind: 'homestead', x: 360, y: G }, { kind: 'casks', x: 740, y: G },
        { kind: 'vinerow', x: 830, y: G, w: 250 }, { kind: 'vinerow', x: 1130, y: T, w: 400 },
        { kind: 'vinerow', x: 1870, y: G, w: 320 }, { kind: 'vinerow', x: 2340, y: G, w: 330 },
        { kind: 'vinerow', x: 2900, y: G, w: 300 }, { kind: 'vinerow', x: 3300, y: G, w: 300 },
        { kind: 'tree', x: 1620, y: G, h: 1.3 }, { kind: 'tree', x: 2760, y: G, h: 1.5 }, { kind: 'tree', x: 60, y: G, h: 1.1 },
        { kind: 'sign', x: 290, y: G, text: ['\u2190 Hollow Green'] },
        { kind: 'hadeda', x: 1630, y: G, face: -1 }, { kind: 'hadeda', x: 2730, y: G, face: 1 }, { kind: 'hadeda', x: 200, y: G, face: -1 },
      );
      w.checkpoints.push({ x: 1900, y: G, lit: false });
      return w;
    }

    default: {
      const S = SPECS[area]!, w = blankWorld(stats, area, S.theme, S.width, { x: 90, y: G - stats.body.h });
      w.solids.push(...S.ground.map(([x0, x1, top]) => ground(x0, x1, top)), ...S.ledges.map(([x, y, wd]) => ledge(x, y, wd)));
      w.exits.push({ x: -200, y: 300, w: 30, h: 330, to: 'green', entry: 'east', label: 'the road home to Hollow Green' });
      w.foes.push(...S.foes.map(([k, x, a, b, g]) => foe(k, x, a, b, g)));
      if (S.boss) { const [kind, x0, x1, at] = S.boss; w.boss = newBoss(kind, { x0, x1, floor: G }, at); }
      w.foesTotal = w.foes.length;
      w.leaves.push(...S.leaves.map(([x, y]) => ({ x, y, got: false, t: x })));
      w.decor.push(...S.decor, { kind: 'sign', x: 260, y: G, text: ['\u2190 Hollow Green'] });
      w.checkpoints.push(...S.lanterns.map(([x, y]) => ({ x, y, lit: false })));
      for (const n of S.npcs ?? []) w.npcs.push({ id: n.id, x: n.x, y: G, face: n.face });
      return w;
    }
  }
}

/** Build an area for Sprig to enter, with what the save says is already found, opened or done. */
export function enterArea(stats: Stats, area: AreaId, entry: string, save: Save, hp?: number): World {
  const w = build(area, stats);
  // the level: how hard it is here
  const tier = Math.max(1, tierOf(area)), k = tierScale(tier);
  w.tier = tierOf(area); w.hurt = k.hurt;
  const plus = ngpScale(save);
  for (const f of w.foes) f.hp = Math.ceil(f.hp * k.hp * plus);
  if (w.boss) { w.boss.hp = w.boss.maxHp = Math.round(w.boss.maxHp * k.boss * plus); }
  let tid = 1;
  for (const [kind, x] of TOWERS[area] ?? []) {
    const g = groundAt(w, x); if (g === null) continue;
    const t = makeTurret(tid++, kind, x, g); t.hp = t.maxHp = Math.ceil(t.maxHp * k.hp); w.turrets.push(t);
  }
  // ways into levels not yet open are shut, and say which level must be cleared first
  for (const e of w.exits) if (!levelOpen(save, e.to)) e.locked = `Not yet: clear ${AREA_NAME[LEVELS[LEVELS.indexOf(e.to) - 1]]} first`;
  if (tierOf(area) >= 1) rootCourse(w, tierOf(area));
  const at = ENTRIES[area][entry] ?? Object.values(ENTRIES[area])[0];
  w.player = newPlayer({ x: at.x, y: at.y - stats.body.h }, stats);
  w.player.face = at.face;
  if (hp !== undefined) w.player.hp = Math.max(1, Math.min(stats.hearts, hp));
  w.spawn = { x: at.x, y: at.y - stats.body.h }; w.from = at.x;
  placeSecrets(w, area, save.secrets ?? []);
  for (const it of w.items) if (save.sails.includes(it.id) || save.eggs.includes(it.id) || save.chests.includes(it.id)) it.got = true;
  for (const g of w.gates) if (save.gates.includes(g.id)) g.broken = true;
  // a latch on each standing bramble gate, low enough for the grapple to reach from the ground
  for (const g of w.gates) if (!g.broken) w.latches.push({ x: g.x + g.w / 2, y: Math.max(g.y + 24, g.y + g.h - 250), gate: g.id, pulled: false });
  if (area === 'downs' && save.bossBeaten) w.boss = null;
  if (w.boss && save.bosses.includes(w.boss.kind)) { openRoadHome(w, w.boss.arena); w.boss = null; }
  w.wantCollars = save.quests.collars === 'active';
  // the chapter's work: its pieces, where they lie, and how many are already done
  const ch = chapterOf(area);
  if (ch) {
    const ids = tokenIds(area), xs = TOKEN_X[area] ?? [];
    ids.forEach((id, i) => {
      let x = xs[i] ?? 400 + i * 600, g = groundAt(w, x);
      for (let k = 0; g === null && k < 20; k++) { x += 40; g = groundAt(w, x); }
      if (g === null) return;
      w.items.push({ id, kind: 'token', x: x - 16, y: g - 56, w: 32, h: 44, got: save.tokens.includes(id), shape: ch.token.shape, label: ch.token.done });
    });
    w.objective = { need: ch.token.need, got: ids.filter((id) => save.tokens.includes(id)).length, what: ch.token.many, one: ch.token.one };
  }
  return w;
}
