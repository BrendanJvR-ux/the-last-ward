// What Sprig is told as he walks between places: a card on arrival naming the place and what waits there,
// and a word on the dark screen as he leaves. Pure, so the wording can be tested.
import { BOSSES } from './world';
import { AREA_NAME, LEVELS, LEVEL_BOSS, LEVEL_SUGGEST, levelCleared, tierOf, type AreaId, type Save } from './rpg';
import { chapterOf } from './story';

/** A line or so on each place, as Little Burr might put it. */
export const AREA_BLURB: Record<AreaId, string> = {
  green: 'Home, and safe: the stall, the Miller, and the Waystone by the signpost.',
  wood: 'Briar paths under the old oaks, where the creepers first stir.',
  mountain: 'Cold ledges climbing above the trees. Mind the long falls.',
  tunnel: 'A dark way under the hill, where bramble walls bar the deeper halls.',
  barrows: 'Grave-mounds in the mist. The old dead still keep watch here.',
  downs: 'Wide hills and the long hunt, all the way to the castle gate.',
  vines: 'Vine rows under the blue mountains, and white gables among the oaks.',
  vlei: 'Drowned rooftops in the reeds, and a ferry that takes buttons.',
  fourteen: 'A dry house under the vlei, where the tide mark creeps across the ceiling.',
  pans: 'Salt so flat the sky lies underfoot.',
  pass: 'A pumping station built inside a kloof, breathing in and out.',
  light: 'A lighthouse on a rock where two oceans argue about the weather.',
  gorge: 'A bridge that ends halfway across a red sandstone gorge.',
  kite: 'Fields of yellow flowers, seen from the tail of a living kite.',
  ward: 'The last dry street of Goosebridge, and the leylines in its gutters.',
  keep: 'The chamber below the keep, and a door held shut for eleven years.',
  lane: 'Fourteen houses, risen at low tide.',
};

export interface Arrival { eyebrow: string; title: string; lines: string[] }

/** The card shown on arriving at `to` from `from`. */
export function arrivalCard(s: Save, to: AreaId, from: AreaId): Arrival {
  const tier = tierOf(to);
  if (to === 'lane') return { eyebrow: 'Epilogue', title: AREA_NAME.lane, lines: [AREA_BLURB.lane, 'Nell is waiting at the far end of the lane.'] };
  if (!tier) {
    const back = tierOf(from) ? from : null;
    if (!back) return { eyebrow: 'Home', title: AREA_NAME.green, lines: [AREA_BLURB.green] };
    const boss = BOSSES[LEVEL_BOSS[back]!].name;
    if (!levelCleared(s, back)) return { eyebrow: `Back from ${AREA_NAME[back]}`, title: AREA_NAME.green, lines: [`${boss} still waits at the end of that road.`, 'Grow, and visit Mistress Heron’s stall, before you set out again.'] };
    const next = LEVELS.find((a) => !levelCleared(s, a));
    return { eyebrow: `Back from ${AREA_NAME[back]}`, title: AREA_NAME.green, lines: [`${boss} is down, and the road is yours.`, next ? `The Waystone now opens Chapter ${tierOf(next)}: ${chapterOf(next)?.title ?? AREA_NAME[next]}.` : 'The Last Ward is open. Lower Apricot Lane waits at the Waystone.'] };
  }
  const boss = BOSSES[LEVEL_BOSS[to]!].name, sg = LEVEL_SUGGEST[to]!;
  const ch = chapterOf(to);
  const lines = [ch ? ch.objective : AREA_BLURB[to]];
  if (levelCleared(s, to)) lines.push(`Cleared: ${boss} is down, and the road home stands open.`);
  else lines.push(`At its end: ${boss}. Best met at Sprig level ${sg.level}+${s.level < sg.level ? ` (you are ${s.level})` : ''}.`);
  return { eyebrow: `Chapter ${tier} of ${LEVELS.length} \u00b7 ${AREA_NAME[to]}`, title: ch?.title ?? AREA_NAME[to], lines };
}

/** The word on the dark screen while Sprig walks out of `from`. */
export function leavingLine(from: AreaId, to: AreaId): string {
  if (!tierOf(from)) return `Setting out from ${AREA_NAME.green}…`;
  if (!tierOf(to)) return `Leaving ${AREA_NAME[from]} for home…`;
  return `Leaving ${AREA_NAME[from]}…`;
}
