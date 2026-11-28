// The rare creature casebook: when each rare creature was first seen, and how often seen and caught.
// Kept in this browser (localStorage) alongside the rewards.
import type { LevelId, RareType } from './balance';

export interface CaseEntry {
  seen: number;
  caught: number;
  escaped: number;
  /** When, where and in which wave it was first seen (ISO date). */
  first?: { date: string; level: LevelId; wave: number };
  lastSeen?: string;
}

const KEY = 'goosebridge.casebook';
type Book = Partial<Record<RareType, CaseEntry>>;

function load(): Book {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) as Book; } catch { /* private mode: start empty */ }
  return {};
}
let book = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch { /* keep in memory */ } }

export const entry = (t: RareType): CaseEntry | undefined => book[t];
export const recordedCount = () => Object.values(book).filter((e) => e && e.seen > 0).length;

export function record(t: RareType, event: 'seen' | 'caught' | 'escaped', level: LevelId, wave: number, now = new Date()) {
  const e = book[t] ?? { seen: 0, caught: 0, escaped: 0 };
  if (event === 'seen') {
    e.seen += 1;
    e.lastSeen = now.toISOString();
    if (!e.first) e.first = { date: now.toISOString(), level, wave };
  } else if (event === 'caught') e.caught += 1;
  else e.escaped += 1;
  book[t] = e;
  save();
}

/** For tests and the debug hook. */
export function resetCasebook() { book = {}; save(); }

// ── Spellbook feats: one for each spellbook rule, earned by something the game can check ──
import type { FeatId } from './game';

export const FEATS: { id: FeatId; spell: 'patience' | 'echo'; name: string; clue: string; text: string }[] = [
  { id: 'patientInk', spell: 'patience', name: 'Patient Ink',
    clue: 'Write Patience into the spellbook, hold the shared pulse until its ring is nearly full, then catch eight or more with it.',
    text: 'You held the pulse until the ink was heavy, and it caught a whole column at once.' },
  { id: 'echoSnare', spell: 'echo', name: 'The Echo Snare',
    clue: 'Write Echo into the spellbook, and let the answering tower strike three or more of the enemies the first pulse caught.',
    text: 'The first pulse pinned them, and its echo fell on the very same enemies.' },
];
const FEAT_KEY = 'goosebridge.feats';
type FeatBook = Partial<Record<FeatId, { date: string; level: LevelId; wave: number; times: number }>>;
function loadFeats(): FeatBook {
  try { const raw = localStorage.getItem(FEAT_KEY); if (raw) return JSON.parse(raw) as FeatBook; } catch { /* private mode */ }
  return {};
}
let feats = loadFeats();
export const feat = (id: FeatId) => feats[id];
/** Returns true the first time a feat is earned. */
export function recordFeat(id: FeatId, level: LevelId, wave: number, now = new Date()): boolean {
  const f = feats[id];
  feats[id] = f ? { ...f, times: f.times + 1 } : { date: now.toISOString(), level, wave, times: 1 };
  try { localStorage.setItem(FEAT_KEY, JSON.stringify(feats)); } catch { /* keep in memory */ }
  return !f;
}
export function resetFeats() { feats = {}; try { localStorage.removeItem(FEAT_KEY); } catch { /* ignore */ } }
