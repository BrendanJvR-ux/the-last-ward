// What Sprig is standing on, for the sound of his feet: earth and grass, stone, wood, wet ground or sand.

import type { World } from './world';
import { lifeOf } from './ambient';

export type Surface = 'earth' | 'stone' | 'wood' | 'wet' | 'sand';

/** The surface under his feet now (or 'earth' in the air). */
export function surfaceUnder(w: World): Surface {
  const p = w.player, feet = p.y + p.h, l = p.x + 2, r = p.x + p.w - 2;
  const on = (o: { x: number; y: number; w: number }) => r > o.x && l < o.x + o.w && Math.abs(o.y - feet) < 4;
  // planks, rafts, bridges and ledges are wood whatever the level
  if (w.crumbles.some((k) => k.dy < 4 && on(k)) || w.movers.some(on) || w.solids.some((s) => s.kind === 'ledge' && on(s))) return 'wood';
  if (w.bridges.some((b) => { const a = b.dir > 0 ? b.x : b.x - b.len; return Math.abs(b.y - feet) < 6 && l < a + b.len && r > a; })) return 'wood';
  if (w.theme === 'pans') return 'sand';
  const f = lifeOf(w.theme).fringe;
  return f === 'stone' ? 'stone' : f === 'reed' ? 'wet' : f === null ? 'wood' : 'earth';
}

/** The sound of a footfall on each: the noise band (Hz), its length (s), its loudness, and an optional knock (Hz). */
export const STEP_SOUND: Record<Surface, { f: number; dur: number; gain: number; knock?: number }> = {
  earth: { f: 420, dur: 0.05, gain: 0.035 },
  stone: { f: 2200, dur: 0.03, gain: 0.03, knock: 900 },
  wood: { f: 700, dur: 0.04, gain: 0.03, knock: 190 },
  wet: { f: 900, dur: 0.08, gain: 0.03 },
  sand: { f: 3200, dur: 0.07, gain: 0.022 },
};
