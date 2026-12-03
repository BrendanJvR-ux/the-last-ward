declare const process: { argv: string[]; env: Record<string, string | undefined> };
import { BOSSES, type BossKind } from '../../src/sprig/world';
import { LEVEL_SUGGEST, LEVEL_BOSS, type AreaId } from '../../src/sprig/rpg';
import { duel } from './duel';
// usage: matrix.ts <area> '<json list of partial BossKindDef>' [levelOffset]
const area = process.argv[2] as AreaId, K = BOSSES[LEVEL_BOSS[area] as BossKind], base = { ...K };
const variants = JSON.parse(process.argv[3] ?? '[{}]') as Partial<typeof K>[];
const lv = LEVEL_SUGGEST[area]!.level + Number(process.argv[4] ?? 0);
for (const v of variants) {
  Object.assign(K, base, v);
  const rs = Array.from({ length: 10 }, (_, i) => duel(area, lv, 'casual', i + 1));
  console.log(area, `L${lv}`, JSON.stringify(v), `wins ${rs.filter((r) => r.win).length}/10`, 'first-life', rs.filter((r) => r.win && r.deaths === 0).length, 'avg t', Math.round(rs.reduce((a, r) => a + r.t, 0) / 10), 'avg hits', (rs.reduce((a, r) => a + r.hits, 0) / 10).toFixed(1));
}
