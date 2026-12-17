// Named combos and style ranks, as data and small pure functions.
//
// Every move that lands (and a few that need not: the dash, the parry, the perfect dodge) leaves a token. A run of tokens
// that matches a combo's sequence, each soon enough after the last, names the combo. Tokens also feed the style meter:
// each is worth a little, less if it was used just before (so variety pays, repetition does not), more for a named
// combo, and the meter drains when Sprig stops fighting or is hurt. The rank's only reward is a small, capped share of
// extra sap for creeps felled while it holds. Nothing here is needed to finish the game.
import type { AttackId } from './combat';

export type Token = AttackId | 'seed' | 'aimed' | 'dash' | 'bounce' | 'parry' | 'perfect' | 'spell' | 'hook';
export type ComboId = 'bramble' | 'uproot' | 'autumn' | 'harvest' | 'seedThorn' | 'woodpecker' | 'briar' | 'crushing' | 'thornstorm' | 'lastLeaf' | 'wildGrowth' | 'rootWalker';
export interface ComboDef { id: ComboId; name: string; /** Each step: a token, or any of several. */ seq: (Token | Token[])[]; input: string; text: string; worth: number }

/** The twelve named combos. Each step must land within `gap` seconds of the one before (the dash, which lands nothing, within `dashGap`). */
export const COMBOS: ComboDef[] = [
  { id: 'bramble', name: 'Bramble', seq: ['lash1', 'lash2', 'lash3'], input: 'X, X, X', text: 'The whole chain: Root Lash, Returning Thorn, Bramble Breaker.', worth: 40 },
  { id: 'uproot', name: 'Uproot', seq: ['lash1', 'lash2', 'rise'], input: 'X, X, Up + X', text: 'Two lashes, then tear it out of the ground with a Rising Root.', worth: 50 },
  { id: 'harvest', name: 'Harvest', seq: ['sweep', 'rise'], input: 'Down + X, Up + X', text: 'Cut its legs out, then lift it.', worth: 45 },
  { id: 'autumn', name: 'Autumn Fall', seq: ['rise', 'air', ['plunge', 'bounce']], input: 'Up + X, jump, X, Down + X', text: 'Launch it, follow it up, and bring it down with a Root Plunge.', worth: 80 },
  { id: 'wildGrowth', name: 'Wild Growth', seq: ['rise', 'sky'], input: 'Up + X, jump, Up + X', text: 'Launch it, then a Skyward Thorn after it.', worth: 55 },
  { id: 'woodpecker', name: 'Woodpecker', seq: ['air', 'air', 'air'], input: 'X, X, X in the air', text: 'Three Air Lashes before you land.', worth: 60 },
  { id: 'rootWalker', name: 'Root-Walker', seq: ['bounce', 'bounce', 'bounce'], input: 'Down + X onto foes, three times', text: 'Three Thorn Bounces without touching the ground.', worth: 90 },
  { id: 'crushing', name: 'Crushing Root', seq: ['plunge', 'sweep'], input: 'Down + X in the air, then Down + X', text: 'Land a plunge, then sweep what it scattered.', worth: 55 },
  { id: 'briar', name: 'Running Briar', seq: ['dash', 'lash1', 'lash2'], input: 'Shift, X, X', text: 'Strike straight out of a dash.', worth: 50 },
  { id: 'seedThorn', name: 'Seed and Thorn', seq: [['seed', 'aimed'], 'pierce'], input: 'C, then hold and release X', text: 'Pin it with a seed, then run it through with a Piercing Vine.', worth: 60 },
  { id: 'lastLeaf', name: 'Last Leaf', seq: ['retreat', ['seed', 'aimed']], input: 'back + X in a chain, then C', text: 'Hop away and sling a seed before you land.', worth: 55 },
  { id: 'thornstorm', name: 'Thornstorm', seq: ['lash1', 'lash2', 'spell'], input: 'X, X, then your spell', text: 'End a chain with the spell you carry.', worth: 70 },
];
export const COMBO_TIMING = { gap: 1.0, dashGap: 0.45, keep: 8, /** the longest a Piercing Vine is drawn (the hold's delay and full draw) */ draw: 0.75 };

/** Style ranks, lowest first, and the points each needs. */
export const RANKS = ['Bud', 'Sprout', 'Bramble', 'Thicket', 'Old Oak', 'Ancient Root'] as const;
export const STYLE = {
  need: [0, 40, 110, 210, 340, 500],
  cap: 620,
  /** What one token is worth, before the repeat fade. */
  worth: { lash1: 6, lash2: 8, lash3: 12, rise: 12, sweep: 10, pierce: 16, retreat: 10, air: 9, sky: 12, plunge: 14, seed: 6, aimed: 12, dash: 2, bounce: 14, parry: 30, perfect: 30, spell: 12, hook: 8 } as Record<Token, number>,
  /** Each use of the same token among the last few takes this share of its worth off again. */
  fade: 0.55, window: 6,
  /** Fighting stops: after `idle` seconds the meter drains at `drain` points a second. A hurt drops a whole rank. */
  idle: 2.5, drain: 30,
  /** Extra sap for a creep felled at each rank (a share of what it gives), never more than the last. */
  sap: [0, 0, 0.05, 0.1, 0.15, 0.2],
};

export interface StyleState { pts: number; idle: number; recent: Token[]; tokens: { tok: Token; t: number }[]; best: number; combos: Partial<Record<ComboId, number>> }
export const newStyle = (): StyleState => ({ pts: 0, idle: 99, recent: [], tokens: [], best: 0, combos: {} });

export const rankOf = (pts: number) => { let r = 0; for (let i = 0; i < STYLE.need.length; i++) if (pts >= STYLE.need[i]) r = i; return r; };

/** What a token adds now, given the ones used just before it. */
export function worthOf(tok: Token, recent: Token[]) {
  const repeats = recent.slice(-STYLE.window).filter((x) => x === tok).length;
  return STYLE.worth[tok] * Math.pow(STYLE.fade, repeats);
}

/** The combo, if any, that the latest token completes. */
export function matchCombo(tokens: { tok: Token; t: number }[]): ComboDef | null {
  for (const c of [...COMBOS].sort((a, b) => b.seq.length - a.seq.length)) {
    const n = c.seq.length;
    if (tokens.length < n) continue;
    const tail = tokens.slice(-n);
    if (!tail.every((x, i) => { const want = c.seq[i]; return Array.isArray(want) ? want.includes(x.tok) : x.tok === want; })) continue;
    // a Piercing Vine is drawn before it strikes: the draw does not count against the gap before it
    const gap = (prev: Token, next: Token) => (prev === 'dash' ? COMBO_TIMING.dashGap : COMBO_TIMING.gap) + (next === 'pierce' ? COMBO_TIMING.draw : 0);
    if (tail.every((x, i) => i === 0 || x.t - tail[i - 1].t <= gap(tail[i - 1].tok, x.tok))) return c;
  }
  return null;
}

/** Note a token at time `t`: style points, and the combo it completes (whose tokens are then spent). */
export function noteToken(s: StyleState, tok: Token, t: number): ComboDef | null {
  s.pts = Math.min(STYLE.cap, s.pts + worthOf(tok, s.recent));
  s.recent.push(tok); if (s.recent.length > STYLE.window) s.recent.shift();
  if (tok !== 'dash') s.idle = 0;
  s.tokens.push({ tok, t }); if (s.tokens.length > COMBO_TIMING.keep) s.tokens.shift();
  const c = matchCombo(s.tokens);
  if (c) {
    s.pts = Math.min(STYLE.cap, s.pts + c.worth);
    s.combos[c.id] = (s.combos[c.id] ?? 0) + 1;
    s.tokens = [];
  }
  s.best = Math.max(s.best, rankOf(s.pts));
  return c;
}

/** Time passes: after a while without a blow the meter drains. */
export function styleStep(s: StyleState, dt: number) {
  s.idle += dt;
  if (s.idle > STYLE.idle) s.pts = Math.max(0, s.pts - STYLE.drain * dt);
}

/** Sprig is hurt: down a whole rank (to the bottom of the one below). */
export function styleHurt(s: StyleState) {
  const r = rankOf(s.pts);
  s.pts = r > 0 ? STYLE.need[r - 1] : 0;
  s.recent = []; s.tokens = [];
}

/** The extra sap a felled creep gives at this many points. */
export const styleSap = (pts: number, sap: number) => Math.floor(sap * STYLE.sap[rankOf(pts)]);
