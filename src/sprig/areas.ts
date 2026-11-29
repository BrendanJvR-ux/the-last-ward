// The world of Sprig, side-on: areas joined at their edges, doors and shafts.
// Hollow Green is the village in the middle. West lies the Old Wood, east the Downs (the long road to the
// Hunt-Master and Goosebridge), and under the green the Old Tunnel runs to the Barrows, past a bramble wall.
// Each wild place has a boss waiting in an arena of bramble: the Hunt-Master on the downs, Old Gnarl in the wood,
// the Burrow Mother in the tunnel, the Barrow-Wight on the barrows and the Old Pincushion at the rockfall.
// Past the Old Wood, the Mountain Road climbs the fynbos slopes under Table Mountain, where the hadedas feed.
// Last of all, beyond the downs, the long road runs out to the Winelands: vineyards under the fold mountains,
// a white-gabled homestead, and the Old Vine at the end of the rows.
import { newWorld, blankWorld, makeFoe, newPlayer, newBoss, makeTurret, openRoadHome, tierScale, type TurretKind, type World, type Solid, type FoeKind, type Foe } from './world';
import { tierOf, levelOpen, LEVELS, AREA_NAME, type Stats, type Save, type AreaId } from './rpg';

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
  }
}

/** Build an area for Sprig to enter, with what the save says is already found, opened or done. */
export function enterArea(stats: Stats, area: AreaId, entry: string, save: Save, hp?: number): World {
  const w = build(area, stats);
  // the level: how hard it is here
  const tier = Math.max(1, tierOf(area)), k = tierScale(tier);
  w.tier = tierOf(area); w.hurt = k.hurt;
  for (const f of w.foes) f.hp = Math.ceil(f.hp * k.hp);
  if (w.boss) { w.boss.hp = w.boss.maxHp = Math.round(w.boss.maxHp * k.boss); }
  let tid = 1;
  for (const [kind, x] of TOWERS[area] ?? []) {
    const g = groundAt(w, x); if (g === null) continue;
    const t = makeTurret(tid++, kind, x, g); t.hp = t.maxHp = Math.ceil(t.maxHp * k.hp); w.turrets.push(t);
  }
  // ways into levels not yet open are shut, and say which level must be cleared first
  for (const e of w.exits) if (!levelOpen(save, e.to)) e.locked = `Not yet: clear ${AREA_NAME[LEVELS[LEVELS.indexOf(e.to) - 1]]} first`;
  const at = ENTRIES[area][entry] ?? Object.values(ENTRIES[area])[0];
  w.player = newPlayer({ x: at.x, y: at.y - stats.body.h }, stats);
  w.player.face = at.face;
  if (hp !== undefined) w.player.hp = Math.max(1, Math.min(stats.hearts, hp));
  w.spawn = { x: at.x, y: at.y - stats.body.h };
  for (const it of w.items) if (save.sails.includes(it.id) || save.eggs.includes(it.id) || save.chests.includes(it.id)) it.got = true;
  for (const g of w.gates) if (save.gates.includes(g.id)) g.broken = true;
  if (area === 'downs' && save.bossBeaten) w.boss = null;
  if (w.boss && save.bosses.includes(w.boss.kind)) { openRoadHome(w, w.boss.arena); w.boss = null; }
  w.wantCollars = save.quests.collars === 'active';
  return w;
}
