// Which living-root pieces each chapter has: knots, pads, bridge sockets, soft soil (and where the boss arena is).
import { enterArea, ENTRIES } from '../../src/sprig/areas';
import { newSave, statsOf, LEVELS } from '../../src/sprig/rpg';
const s = newSave();
for (const a of LEVELS) {
  const w = enterArea(statsOf(s), a, Object.keys(ENTRIES[a])[0], s);
  const f = (o: any) => JSON.stringify(o);
  console.log(a.padEnd(9), 'knots', f(w.anchors.map((k) => [Math.round(k.x), k.y])), 'pads', f(w.blooms.map((b) => b.x)), 'socket', f(w.sockets.map((k) => [k.x, k.len])), 'soil', f(w.soils.map((k) => k.x0)), 'arena', w.boss ? [w.boss.arena.x0, w.boss.arena.x1] : '-');
}
