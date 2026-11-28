// The bookmark's wave forecast: read from the wave's own groups, said in the map's road names,
// with enough to choose towers by ("Mill Road infantry first · King's Road hounds later") and no exact times.
import type { EnemyType, LaneId, WaveDef } from './balance';

export type ForecastWhen = 'first' | 'with' | 'then' | 'later';
export interface ForecastItem {
  lane: LaneId;
  road: string;
  /** The enemy kind the item is about (a giant stands for its bearer too). */
  type: EnemyType;
  /** A plain word for the kind: infantry, hounds, a giant. */
  kind: string;
  /** A vague size: a few, a column, a host, a pack. */
  size: string;
  when: ForecastWhen;
}

/** How soon after the one before counts as "with", "then" and "later" (seconds of wave time). */
export const FORECAST_GAPS = { with: 5, then: 14 };

function kindOf(type: EnemyType): string {
  if (type === 'runner') return 'reed-runners';
  if (type === 'pincushion') return 'shield-wardens';
  if (type === 'bulb') return 'a Bulb Mother';
  if (type === 'lancer') return 'lancers';
  return type === 'hound' ? 'hounds' : type === 'cairn' || type === 'bearer' ? 'a giant' : 'infantry';
}
function sizeOf(type: EnemyType, n: number): string {
  if (type === 'cairn' || type === 'bearer') return n > 1 ? `${n} giants` : 'a giant';
  if (type === 'bulb') return n > 1 ? `${n} Bulb Mothers` : 'a Bulb Mother';
  if (type === 'pincushion' || type === 'lancer' || type === 'runner') return n <= 3 ? 'a few' : n <= 8 ? 'a band of' : 'a host of';
  if (type === 'hound') return n <= 5 ? 'a few' : n <= 12 ? 'a pack' : 'a great pack';
  return n <= 6 ? 'a few' : n <= 15 ? 'a column of' : 'a host of';
}

/** The wave's groups in the order they come, merged where the same kind follows on the same road. */
export function forecast(wave: WaveDef, roadName: (lane: LaneId) => string): ForecastItem[] {
  const groups = [...wave.groups].filter((g) => g.type !== 'bearer').sort((a, b) => a.start - b.start);
  const out: (ForecastItem & { start: number; n: number })[] = [];
  let prevStart = -Infinity;
  for (const g of groups) {
    const n = g.count * (g.abreast ?? 1);
    const last = out[out.length - 1];
    if (last && last.lane === g.lane && last.type === g.type && g.start - prevStart < FORECAST_GAPS.then) {
      last.n += n; last.size = sizeOf(g.type, last.n); prevStart = g.start; continue;
    }
    const gap = g.start - prevStart;
    const when: ForecastWhen = !out.length ? 'first' : gap < FORECAST_GAPS.with ? 'with' : gap < FORECAST_GAPS.then ? 'then' : 'later';
    out.push({ lane: g.lane, road: roadName(g.lane), type: g.type, kind: kindOf(g.type), size: sizeOf(g.type, n), when, start: g.start, n });
    prevStart = g.start;
  }
  return out.map(({ start, n, ...item }) => { void start; void n; return item; });
}

/** One short line: "Mill Road infantry first · King's Road hounds later". */
export function forecastLine(items: ForecastItem[]): string {
  return items.map((i) => `${i.road} ${i.kind}${i.when === 'first' ? ' first' : i.when === 'with' ? ' alongside' : i.when === 'then' ? ' next' : ' later'}`).join(' · ');
}
