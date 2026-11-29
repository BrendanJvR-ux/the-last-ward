// What Sprig is told as he walks between places: a card on arrival naming the place and what waits there,
// and a word on the dark screen as he leaves. Pure, so the wording can be tested.
import { BOSSES } from './world';
import { AREA_NAME, LEVELS, LEVEL_BOSS, LEVEL_SUGGEST, levelCleared, tierOf, type AreaId, type Save } from './rpg';

/** A line or so on each place, as Little Burr might put it. */
export const AREA_BLURB: Record<AreaId, string> = {
  green: 'Home, and safe: the stall, the Miller, and the Waystone by the signpost.',
  wood: 'Briar paths under the old oaks, where the creepers first stir.',
  mountain: 'Cold ledges climbing above the trees. Mind the long falls.',
  tunnel: 'A dark way under the hill, where bramble walls bar the deeper halls.',
  barrows: 'Grave-mounds in the mist. The old dead still keep watch here.',
  downs: 'Wide hills and the long hunt, all the way to the castle gate.',
  vines: 'Vine rows under the blue mountains, and white gables among the oaks.',
};

export interface Arrival { eyebrow: string; title: string; lines: string[] }

/** The card shown on arriving at `to` from `from`. */
export function arrivalCard(s: Save, to: AreaId, from: AreaId): Arrival {
  const tier = tierOf(to);
  if (!tier) {
    const back = tierOf(from) ? from : null;
    if (!back) return { eyebrow: 'Home', title: AREA_NAME.green, lines: [AREA_BLURB.green] };
    const boss = BOSSES[LEVEL_BOSS[back]!].name;
    if (!levelCleared(s, back)) return { eyebrow: `Back from ${AREA_NAME[back]}`, title: AREA_NAME.green, lines: [`${boss} still waits at the end of that road.`, 'Grow, and visit Mistress Heron’s stall, before you set out again.'] };
    const next = LEVELS.find((a) => !levelCleared(s, a));
    return { eyebrow: `Back from ${AREA_NAME[back]}`, title: AREA_NAME.green, lines: [`${boss} is down, and the road is yours.`, next ? `The Waystone now opens Level ${tierOf(next)}: ${AREA_NAME[next]}.` : 'Every road is cleared. The Green is safe.'] };
  }
  const boss = BOSSES[LEVEL_BOSS[to]!].name, sg = LEVEL_SUGGEST[to]!;
  const lines = [AREA_BLURB[to]];
  if (levelCleared(s, to)) lines.push(`Cleared: ${boss} is down, and the road home stands open.`);
  else lines.push(`At its end: ${boss}. Best met at Sprig level ${sg.level}+${s.level < sg.level ? ` (you are ${s.level})` : ''}.`);
  return { eyebrow: `Level ${tier} of ${LEVELS.length}`, title: AREA_NAME[to], lines };
}

/** The word on the dark screen while Sprig walks out of `from`. */
export function leavingLine(from: AreaId, to: AreaId): string {
  if (!tierOf(from)) return `Setting out from ${AREA_NAME.green}…`;
  if (!tierOf(to)) return `Leaving ${AREA_NAME[from]} for home…`;
  return `Leaving ${AREA_NAME[from]}…`;
}
