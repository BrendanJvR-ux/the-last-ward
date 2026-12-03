// Cumulative sap per chapter under a candidate pay curve, and the level table that would put Sprig on the suggested level.
import { enterArea, ENTRIES } from '../../src/sprig/areas';
import { newSave, statsOf, LEVELS, LEVEL_SUGGEST, SAP, LEVEL_BOSS, LEVEL_SAP } from '../../src/sprig/rpg';
import { BOSSES } from '../../src/sprig/world';
import { CHAPTERS, tokenIds } from '../../src/sprig/story';
const pay = (t: number) => 1 + 0.35 * (Math.min(t, 6) - 1) + 0.12 * Math.max(0, t - 6);
const QUEST = [0, 60, 55, 45, 50]; // roughly when the side quests land
const BONUS = 1.15; // chains and the odd lantern
let cum = 0; const out: string[] = [];
LEVELS.forEach((area, i) => {
  const s = newSave(); s.tokens = CHAPTERS.flatMap((c) => tokenIds(c.area));
  const w = enterArea(statsOf(s), area, Object.keys(ENTRIES[area])[0], s), t = i + 1, k = pay(t);
  let sap = w.foes.reduce((a, f) => a + Math.max(1, Math.round(SAP[f.kind] * k)), 0) * BONUS + w.turrets.length * Math.round(6 * k) + w.leaves.length;
  sap += Math.round(BOSSES[LEVEL_BOSS[area]!].sap * k) + (QUEST[i] ?? 0);
  const before = cum; cum += sap;
  const lv = LEVEL_SAP.filter((x: number) => x <= before).length - 1;
  out.push(`${t} ${area.padEnd(9)} want L${LEVEL_SUGGEST[area]!.level} start-sap ${Math.round(before)} (table L${lv}) +${Math.round(sap)}`);
});
console.log(out.join('\n'), '\nend', Math.round(cum));
