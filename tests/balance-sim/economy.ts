// Economy audit: what one clean pass of each chapter pays, against what the next chapter asks.
import { enterArea, ENTRIES } from '../../src/sprig/areas';
import { newSave, statsOf, gainSap, LEVELS, LEVEL_SUGGEST, LEVEL_SAP, SAP, LEVEL_BOSS } from '../../src/sprig/rpg';
import { P, BOSSES, bossLeaves, tierScale } from '../../src/sprig/world';
import { CHAPTERS, tokenIds } from '../../src/sprig/story';

const s = newSave();
let leaves = 0;
const rows: string[] = [];
for (const area of LEVELS) {
  const ns = { ...s, tokens: CHAPTERS.flatMap((c) => tokenIds(c.area)) };
  const w = enterArea(statsOf(ns), area, Object.keys(ENTRIES[area])[0], ns);
  const k = tierScale(w.tier);
  const startLv = s.level;
  let sap = 0, lv = 0, kinds: Record<string, number> = {};
  for (const f of w.foes) { kinds[f.kind] = (kinds[f.kind] ?? 0) + 1; sap += Math.max(1, Math.round(SAP[f.kind] * k.pay)); lv += (P.spoils.leaf[f.kind] ?? 0) * (P.spoils.leaves[f.kind] ?? 1); }
  const tur = w.turrets.length; sap += tur * Math.round(6 * k.pay);
  const pick = w.leaves.length; sap += pick * SAP.leaf; lv += pick;
  const chests = w.items.filter((i) => i.kind === 'chest').length;
  const b = LEVEL_BOSS[area]!; const bs = Math.round(BOSSES[b].sap * k.pay); sap += bs;
  const bl = b === 'huntmaster' ? P.hunt.leaves : bossLeaves(b, w.tier); lv += bl;
  gainSap(s, sap); leaves += lv;
  const hpSum = w.foes.reduce((a, f) => a + f.hp, 0);
  rows.push(`${String(w.tier).padStart(2)} ${area.padEnd(9)} want L${String(LEVEL_SUGGEST[area]!.level).padStart(2)} have L${String(startLv).padStart(2)} | foes ${String(w.foes.length).padStart(2)} (hp ${String(hpSum).padStart(3)}) tow ${tur} leafs ${String(pick).padStart(2)} chest ${chests} | sap +${String(sap).padStart(4)} (boss ${bs}) -> L${s.level} | leaves +${Math.round(lv)} (cum ${Math.round(leaves)}) | bossHP ${w.boss?.maxHp} hurt ${w.hurt} ${JSON.stringify(kinds)}`);
}
console.log(rows.join('\n'));
console.log('final sap', s.sap, 'level', s.level, 'max sap table', LEVEL_SAP.at(-1));
