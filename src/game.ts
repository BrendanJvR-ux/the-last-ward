// Game state, rules (trace / pulse / bind / build) and the combat simulation.
// Pure logic: no DOM, so it runs in tests and in the browser alike.
import { BALANCE, TOTAL_WAVES, phaseRule, applyBalanceLevel, type EnemyType, type LaneId, type LevelId, type RareType, type TowerType } from './balance';
import {
  LANES, LANE_IDS, NODE, FOUNDATION_IDS, GATE, BRIDGE, dist, nearestOnLane, pointAt, routePolyline,
  polylineLength, pointAlong, setMapLevel, type Vec,
} from './map';

export type Phase = 'prep' | 'combat' | 'victory' | 'defeat';

export interface Tower {
  id: string;
  foundation: string;
  type: TowerType;
  cd: number;
  /** Prepared for the current/upcoming wave by a temporary trace. */
  traced: boolean;
  /** A pulse has been launched at this tower this wave. */
  committed: boolean;
  flash: number;
  /** Was this the royal reinforcement? */
  royal?: boolean;
  /** Bound in gold: its own free pulse every wave, never traced. */
  bound: boolean;
  /** Pinned by a Cone-Bush Lancer's thrown lance: cannot shoot while this runs. */
  pinT?: number;
}

export interface Enemy {
  id: number;
  type: EnemyType;
  lane: LaneId;
  s: number;
  hp: number;
  maxHp: number;
  stun: number;
  hit: number;
  /** Sideways offset: files of levy march abreast; others jitter so bunches stay visible. */
  side: number;
  bob: number;
  /** Armour stripped by Verdigris hits, and how long it lasts. */
  shred: number;
  shredT: number;
  /** Tarnished: no armour and extra damage taken. */
  vulnT: number;
  /** Stained by an Ink Fountain: slowed while this runs. */
  slowT?: number;
  /** Turned to stone by a Gargoyle's gaze (visual; the stun does the work). */
  petrifyT?: number;
  /** Cairn-Born behaviour. */
  mode?: 'follow' | 'march' | 'seek' | 'kneel';
  modeT?: number;
  bearerId?: number;
  stone?: { lane: LaneId; s: number };
  /** A short jolt when a pulse first catches it (visual). */
  jolt?: number;
  /** Walking in the lee of a Pincushion Warden's shield (set each step). */
  shielded?: boolean;
  /** Bulb Mother: seconds to the next bud, and buds dropped so far. */
  budT?: number;
  buds?: number;
  /** Cone-Bush Lancer: has thrown its lance. */
  thrown?: boolean;
  /** Dropped by a Bulb Mother: worth no bounty. */
  budded?: boolean;
}

/** A Cone-Bush Lancer's lance in flight to a tower (visual; the pin lands when it arrives). */
export interface Lance { x: number; y: number; sx: number; sy: number; towerId: string; t: number; dur: number }

/** A defeated enemy, toppling and fading where it fell (visual only). */
export interface Fallen { type: EnemyType; x: number; y: number; dir: number; t: number }

/** A fallen name-stone lying on the road. */
export interface Stone { lane: LaneId; s: number; giantId: number }

export interface Projectile {
  kind: TowerType | 'castle';
  x: number; y: number;
  sx: number; sy: number;
  tx: number; ty: number;
  targetId: number | null;
  speed: number;
  damage: number;
  splash: number;
  shred?: number;
  /** Ink Fountain: seconds of slow on hit. */
  slow?: number;
  /** Arc height for lobbed shots (mangonel boulders). */
  arc?: number;
  /** Boulder Barrage this boulder belongs to. */
  volley?: number;
  t: number;
  dur: number;
}

export interface Hedge { towerId: string; at: Vec; angle: number; stops: { lane: LaneId; s: number }[]; t: number; dur: number; laneName: string; held: number[]; kind?: 'hedge' | 'shield' | 'eels' | 'shell'; pid: number; passed: number }
export interface Fire { towerId: string; ranges: { lane: LaneId; s0: number; s1: number }[]; pts: Vec[]; t: number; dur: number; hit: number[]; pid: number; passed: number }
export interface Ring { x: number; y: number; r: number; t: number; dur: number; kind: 'bell' | 'toll' | 'splash' | 'arrive' | 'spawn' | 'tarnish' | 'corrode' | 'gaze' | 'rally' | 'thud' | 'ink' | 'pages' | 'sleep' | 'dirge' | 'wisp' | 'surge' | 'swarm' | 'flock' }
/** Inkflood: a slowing pool of ink on the road. */
export interface Pool { towerId: string; ranges: { lane: LaneId; s0: number; s1: number }[]; pts: Vec[]; t: number; dur: number; hit: number[]; pid: number; passed: number }
/** What a pulse achieved, shown briefly beside its tower. `note` adds a second, smaller line. */
export interface PulseResult { towerId: string; text: string; note?: string; t: number; dur: number; at?: Vec; miss?: boolean }
/** A Boulder Barrage in flight: counts the distinct enemies its boulders strike. */
export interface Volley { id: number; towerId: string; left: number; hit: number[]; shared: boolean; what?: 'boulders' | 'chandelier' | 'herons' | 'arrows'; pid: number; at: Vec }
/** A shared pulse was just spent: the other prepared towers lose their chance this wave. */
export interface SharedSpend { by: string; others: string[]; t: number; dur: number }
/** Rally: towers near the banner shoot faster for a while. */
export interface Rally { x: number; y: number; r: number; t: number; dur: number }
export interface PulseFlight { towerId: string; path: Vec[]; length: number; s: number; shared: boolean; power: Power }
/** How strongly a pulse lands: plain, grown by Patience, or a weaker Echo pair. */
export interface Power { mode: 'plain' | 'patience' | 'echo1' | 'echo2'; charge: number; parentPid?: number }
export type SpellId = 'patience' | 'echo';
/** Echo: a second tower that will fire on its own once the delay runs out. */
export interface EchoWait { towerId: string; t: number; dur: number; parentPid: number }
/** A group of enemies has just come onto the map at a road's entrance. */
export interface Arrival { lane: LaneId; type: EnemyType; t: number; dur: number }
/** What one pulse caught, for the spellbook feats. Lasting effects keep adding to `ids`. */
export interface PulseRecord { pid: number; towerId: string; ids: number[]; power: Power }
export type FeatId = 'patientInk' | 'echoSnare';
/** War Dogs: a marker at the bridge shortly before the pack arrives there. */
export interface Warning { lane: LaneId; type: EnemyType; from: number; to: number; count: number }
export interface FadingThread { path: Vec[]; t: number; dur: number }
/** A flooded stretch of one road on the fen. */
export interface Flood { lane: LaneId; s0: number; s1: number; pts: Vec[] }

export interface Toast { text: string; kind: 'info' | 'good' | 'bad' | 'gold'; t: number }

export interface Spawn { type: EnemyType; lane: LaneId; at: number; side?: number }

/** A rare creature this game will see (if any), and what happened to it. */
export interface RareVisit { type: RareType; wave: number; lane: LaneId; at: number }
export interface RareEvent { type: RareType; event: 'seen' | 'caught' | 'escaped'; wave: number }
export const RARE_TYPES: RareType[] = ['moth', 'heron', 'tortoise', 'snail', 'hare'];
export const isRare = (t: EnemyType): t is RareType => (RARE_TYPES as EnemyType[]).includes(t);

export interface GameState {
  level: LevelId;
  /** Lances thrown by Cone-Bush Lancers, in flight. */
  lances: Lance[];
  /** The rare creature due in this game, or null (most games). */
  rare: RareVisit | null;
  /** Sightings for the casebook, drained by the page. */
  rareLog: RareEvent[];
  phase: Phase;
  paused: boolean;
  speed: number;
  wave: number;
  castleHp: number;
  /** Castle health at the start (more with the Stout Walls reward). */
  castleMax: number;
  gold: number;
  leaves: number;
  towers: Tower[];
  /** Tower ids in the order they were traced (for undo). */
  traces: string[];
  pulsesLeft: number;
  pendingGrant: boolean;
  enemies: Enemy[];
  projectiles: Projectile[];
  hedges: Hedge[];
  fires: Fire[];
  pools: Pool[];
  rallies: Rally[];
  rings: Ring[];
  flights: PulseFlight[];
  spawns: Spawn[];
  warnings: Warning[];
  stones: Stone[];
  fallen: Fallen[];
  fading: FadingThread[];
  toasts: Toast[];
  pulseResults: PulseResult[];
  volleys: Volley[];
  sharedSpend: SharedSpend | null;
  /** The rule written into the spellbook for this run (from wave 3 on), or null. */
  spell: SpellId | null;
  /** Patience: seconds the shared pulse has been held this wave. */
  patienceT: number;
  echoes: EchoWait[];
  arrivals: Arrival[];
  lastSpawnAt: Record<LaneId, number>;
  records: PulseRecord[];
  /** Feats earned this game, drained by the page into the casebook. */
  featLog: FeatId[];
  /** The fen: the stretch of road under the flood this wave (walkers wade slowly; dogs swim). */
  flood: Flood | null;
  /** The barrows: how dark it has grown this wave, 0 (dusk) to 1 (full night). */
  night: number;
  waveTime: number;
  time: number;
  nextId: number;
  kills: number;
  leaked: number;
  leakLog: string[];
  /** Set for one preparation phase after a wave ends, so the reset is visible. */
  resetBanner: number;
  castleCd: number;
}

/** Distance along the King's lane to its choke point (the bridge on level 1). */
export let BRIDGE_S = 0;

/** Load a level's map and balance. Every new game does this, so levels never leak into each other. */
export function setLevel(level: LevelId) {
  setMapLevel(level);
  applyBalanceLevel(level);
  BRIDGE_S = LANES.king.cum[LANES.king.pts.indexOf(BRIDGE)];
}

/** Bonuses from redeemed rewards, applied at the start of a game. */
export interface Perks { gold?: number; leaves?: number; castle?: number }

/** Roll whether a game meets a rare creature: in which wave, on which road, and which one. */
export function rollRare(random: () => number = Math.random): RareVisit | null {
  const C = BALANCE.rares;
  if (random() >= C.chance) return null;
  const total = RARE_TYPES.reduce((n, t) => n + C.weights[t], 0);
  let pick = random() * total, type: RareType = 'moth';
  for (const t of RARE_TYPES) { pick -= C.weights[t]; if (pick < 0) { type = t; break; } }
  return { type, wave: 2 + Math.floor(random() * (TOTAL_WAVES - 1)), lane: random() < 0.5 ? 'mill' : 'king', at: 6 + random() * 14 };
}

export function newGame(level: LevelId = 'fields', perks: Perks = {}, rares = false): GameState {
  setLevel(level);
  const castle = BALANCE.castleHp + (perks.castle ?? 0);
  const s: GameState = {
    level,
    rare: rares ? rollRare() : null,
    rareLog: [],
    phase: 'prep', paused: false, speed: 1, wave: 1,
    castleHp: castle, castleMax: castle, gold: BALANCE.startGold + (perks.gold ?? 0), leaves: BALANCE.startLeaves + (perks.leaves ?? 0),
    towers: [], traces: [], pulsesLeft: 0, pendingGrant: false, castleCd: 0,
    enemies: [], projectiles: [], hedges: [], fires: [], pools: [], rallies: [], rings: [], flights: [], spawns: [],
    warnings: [], lances: [], stones: [], fallen: [], fading: [], toasts: [], pulseResults: [], volleys: [], sharedSpend: null, spell: null, patienceT: 0, echoes: [], arrivals: [], lastSpawnAt: { mill: -99, king: -99 }, records: [], featLog: [], flood: null, night: 0, waveTime: 0, time: 0, nextId: 1, kills: 0, leaked: 0, leakLog: [], resetBanner: 0,
  };
  for (const t of BALANCE.startingTowers) addTower(s, t.foundation, t.type);
  s.flood = floodFor(s, 1);
  return s;
}

/** The fen floods one road each wave, turn and turn about: the Eel Dyke on odd waves, the Reed Causeway on even. */
export function floodFor(s: GameState, wave: number): Flood | null {
  if (s.level !== 'fen') return null;
  const lane: LaneId = wave % 2 ? 'king' : 'mill';
  const L = LANES[lane], F = BALANCE.fen;
  const s0 = L.junctionS * F.floodFrom, s1 = L.junctionS * F.floodTo;
  const pts: Vec[] = [];
  for (let x = s0; x <= s1; x += 8) pts.push(pointAt(L, x));
  return { lane, s0, s1, pts };
}

/** How far a tower reaches: on the barrows, night shortens it unless a beacon burns nearby. */
export function towerRange(s: GameState, t: Tower): number {
  const r = BALANCE.towers[t.type].range;
  if (s.level !== 'barrows' || s.night <= 0) return r;
  if (litByBeacon(s, posOf(t))) return r;
  return r * (1 - BALANCE.night.rangeLoss * s.night);
}
export function litByBeacon(s: GameState, p: Vec): boolean {
  return s.towers.some((o) => o.type === 'beacon' && dist(posOf(o), p) <= BALANCE.night.lightRadius);
}

function addTower(s: GameState, foundation: string, type: TowerType, royal = false): Tower {
  const t: Tower = { id: `t${s.nextId++}`, foundation, type, cd: 0.4, traced: false, committed: false, flash: 0, royal, bound: false };
  s.towers.push(t);
  return t;
}

export function toast(s: GameState, text: string, kind: Toast['kind'] = 'info') {
  s.toasts.push({ text, kind, t: 0 });
  if (s.toasts.length > 2) s.toasts.shift();
}

// ── Derived values ──────────────────────────────────────────────────────────

export const rule = (s: GameState) => phaseRule(s.wave);
export const builtCount = (s: GameState) => s.towers.length;
export const towerAt = (s: GameState, f: string) => s.towers.find((t) => t.foundation === f);
export const towerById = (s: GameState, id: string) => s.towers.find((t) => t.id === id);
export const posOf = (t: Tower): Vec => ({ x: NODE[t.foundation].x, y: NODE[t.foundation].y });
export const emptyFoundations = (s: GameState) => FOUNDATION_IDS.filter((f) => !towerAt(s, f));

export const unboundCount = (s: GameState) => s.towers.filter((t) => !t.bound).length;
export const boundTowers = (s: GameState) => s.towers.filter((t) => t.bound);

export function towerDamage(_s: GameState, t: Tower): number {
  return BALANCE.towers[t.type].damage;
}

/** Shared pulses < traces < built towers that can be traced (bound towers are never traced). */
export function invariantHolds(s: GameState): boolean {
  const r = rule(s);
  return r.pulses < r.traces && r.traces < unboundCount(s);
}

/** The most traces any remaining wave will demand. */
function maxTracesAhead(s: GameState): number {
  let m = 0;
  for (let w = s.wave; w <= TOTAL_WAVES; w++) m = Math.max(m, phaseRule(w).traces);
  return m;
}

// ── Preparation: tracing ────────────────────────────────────────────────────

export function traceCheck(s: GameState, towerId: string | null): { ok: boolean; reason: string } {
  if (s.phase !== 'prep') return { ok: false, reason: 'Threads can only be traced between waves.' };
  if (s.pendingGrant) return { ok: false, reason: 'Place the royal reinforcement first.' };
  const t = towerId ? towerById(s, towerId) : undefined;
  if (!t) return { ok: false, reason: 'No tower stands there — nothing spent.' };
  if (t.bound) return { ok: false, reason: `${BALANCE.towers[t.type].name} is bound in gold: it has its own pulse every wave — nothing spent.` };
  if (t.traced) return { ok: false, reason: `${BALANCE.towers[t.type].name} is already prepared — nothing spent.` };
  const r = rule(s);
  if (s.traces.length >= r.traces) return { ok: false, reason: `All ${r.traces} traces drawn. Undo one to redraw.` };
  return { ok: true, reason: '' };
}

export function traceTower(s: GameState, towerId: string): boolean {
  const c = traceCheck(s, towerId);
  if (!c.ok) { toast(s, c.reason, 'bad'); return false; }
  const t = towerById(s, towerId)!;
  t.traced = true;
  s.traces.push(t.id);
  s.resetBanner = 0;
  return true;
}

export function untraceTower(s: GameState, towerId: string): boolean {
  if (s.phase !== 'prep') return false;
  const t = towerById(s, towerId);
  if (!t || !t.traced) return false;
  t.traced = false;
  s.traces = s.traces.filter((id) => id !== towerId);
  s.fading.push({ path: routePolyline(t.foundation), t: 0, dur: 0.6 });
  return true;
}

export function undoTrace(s: GameState): boolean {
  const last = s.traces[s.traces.length - 1];
  return last ? untraceTower(s, last) : false;
}

export function clearTraces(s: GameState) {
  for (const id of [...s.traces]) untraceTower(s, id);
}

// ── Preparation: building ───────────────────────────────────────────────────

export function buildCheck(s: GameState, foundation: string, type: TowerType, free = false): { ok: boolean; reason: string } {
  if (s.phase !== 'prep') return { ok: false, reason: 'Building is locked during a wave.' };
  if (!NODE[foundation]?.foundation) return { ok: false, reason: 'That is not a foundation.' };
  if (towerAt(s, foundation)) return { ok: false, reason: 'A tower already stands there.' };
  if (free) return s.pendingGrant ? { ok: true, reason: '' } : { ok: false, reason: 'No reinforcement to place.' };
  if (s.pendingGrant) return { ok: false, reason: 'Place the royal reinforcement first.' };
  const cost = BALANCE.towers[type].cost;
  if (s.gold < cost) return { ok: false, reason: `Needs ${cost} gold.` };
  return { ok: true, reason: '' };
}

export function buildTower(s: GameState, foundation: string, type: TowerType): boolean {
  const c = buildCheck(s, foundation, type);
  if (!c.ok) { toast(s, c.reason, 'bad'); return false; }
  s.gold -= BALANCE.towers[type].cost;
  addTower(s, foundation, type);
  toast(s, `${BALANCE.towers[type].name} raised at ${NODE[foundation].foundation!.name}.`, 'good');
  return true;
}

export function placeGrant(s: GameState, foundation: string, type: TowerType): boolean {
  const c = buildCheck(s, foundation, type, true);
  if (!c.ok) { toast(s, c.reason, 'bad'); return false; }
  addTower(s, foundation, type, true);
  s.pendingGrant = false;
  toast(s, `The Crown’s ${BALANCE.towers[type].name} stands at ${NODE[foundation].foundation!.name}.`, 'gold');
  return true;
}

// ── Preparation: binding ────────────────────────────────────────────────────

export function bindCheck(s: GameState, towerId: string): { ok: boolean; reason: string } {
  if (s.phase !== 'prep') return { ok: false, reason: 'Binding is locked during a wave.' };
  if (s.pendingGrant) return { ok: false, reason: 'Place the royal reinforcement first.' };
  const t = towerById(s, towerId);
  if (!t) return { ok: false, reason: 'No tower there.' };
  if (t.bound) return { ok: false, reason: 'Already bound in gold.' };
  if (s.leaves < BALANCE.bindCost) return { ok: false, reason: `Needs ${BALANCE.bindCost} Gilded Leaves (you have ${s.leaves}).` };
  const need = maxTracesAhead(s) + 1;
  if (unboundCount(s) - 1 < need) {
    const more = need - (unboundCount(s) - 1);
    return { ok: false, reason: `Keep ${need} towers free to trace: build ${more} more tower${more === 1 ? '' : 's'} first.` };
  }
  return { ok: true, reason: '' };
}

export function bindTower(s: GameState, towerId: string): boolean {
  const c = bindCheck(s, towerId);
  if (!c.ok) { toast(s, c.reason, 'bad'); return false; }
  const t = towerById(s, towerId)!;
  if (t.traced) untraceTower(s, t.id);
  s.leaves -= BALANCE.bindCost;
  t.bound = true;
  t.flash = 1;
  toast(s, `${BALANCE.towers[t.type].name} is bound in gold: a free pulse every wave from now on.`, 'gold');
  return true;
}

// ── Starting a wave ─────────────────────────────────────────────────────────

export function canStartWave(s: GameState): { ok: boolean; reason: string } {
  if (s.phase !== 'prep') return { ok: false, reason: '' };
  if (s.pendingGrant) return { ok: false, reason: 'Place the royal reinforcement.' };
  const r = rule(s);
  if (!invariantHolds(s)) return { ok: false, reason: `Needs more than ${r.traces} unbound towers.` };
  if (s.traces.length !== r.traces) return { ok: false, reason: `Trace exactly ${r.traces} towers (${s.traces.length} of ${r.traces}).` };
  return { ok: true, reason: '' };
}

export function waveSpawns(wave: number): Spawn[] {
  const def = BALANCE.waves[wave - 1];
  const out: Spawn[] = [];
  for (const g of def.groups) {
    for (let i = 0; i < g.count; i++) {
      const at = g.start + i * g.interval;
      if (g.type === 'cairn') {
        // The marked bearer goes first; its giant follows at a fixed distance.
        out.push({ type: 'bearer', lane: g.lane, at, side: 0 });
        out.push({ type: 'cairn', lane: g.lane, at: at + BALANCE.cairn.followGap / BALANCE.enemies.bearer.speed, side: 0 });
      } else if (g.abreast && g.abreast > 1) {
        for (let j = 0; j < g.abreast; j++) out.push({ type: g.type, lane: g.lane, at, side: (j - (g.abreast - 1) / 2) * 12 });
      } else out.push({ type: g.type, lane: g.lane, at });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

function houndWarnings(wave: number): Warning[] {
  const out: Warning[] = [];
  for (const g of BALANCE.waves[wave - 1].groups) {
    if (g.type !== 'hound' || g.lane !== 'king') continue;
    const arrive = g.start + BRIDGE_S / BALANCE.enemies.hound.speed;
    out.push({ lane: g.lane, type: 'hound', from: Math.max(0, arrive - BALANCE.houndWarning), to: arrive + g.count * g.interval + 0.8, count: g.count });
  }
  return out;
}

export function startWave(s: GameState): boolean {
  const c = canStartWave(s);
  if (!c.ok) { if (c.reason) toast(s, c.reason, 'bad'); return false; }
  s.phase = 'combat';
  s.pulsesLeft = rule(s).pulses;
  s.waveTime = 0;
  s.patienceT = 0;
  s.echoes = [];
  s.lastSpawnAt = { mill: -99, king: -99 };
  s.spawns = waveSpawns(s.wave);
  if (s.rare && s.rare.wave === s.wave) {
    s.spawns.push({ type: s.rare.type, lane: s.rare.lane, at: s.rare.at, side: 0 });
    s.spawns.sort((a, b) => a.at - b.at);
  }
  s.resetBanner = 0;
  s.warnings = houndWarnings(s.wave);
  s.stones = [];
  for (const t of s.towers) { t.committed = false; t.cd = 0.3; }
  return true;
}

// ── Spellbook: Patience and Echo ────────────────────────────────────────────

/** How much stronger (or weaker) a pulse of this family lands: the multiplier on its key quantity. */
export function keyMul(type: TowerType, power: Power): number {
  const S = BALANCE.spellbook;
  if (power.mode === 'patience') return 1 + S.patience.cap[FAMILY[type]] * Math.min(1, Math.max(0, power.charge));
  if (power.mode === 'echo1') return S.echo.first;
  if (power.mode === 'echo2') return S.echo.second;
  return 1;
}
/** Patience: how full the held shared pulse is, 0 to 1. */
export function patienceCharge(s: GameState): number {
  return s.spell === 'patience' ? Math.min(1, s.patienceT / BALANCE.spellbook.patience.rampSeconds) : 0;
}
/** The power a pulse from this tower would have if fired now. Gilded towers' free pulses are never changed. */
export function powerFor(s: GameState, t: Tower): Power {
  if (t.bound) return { mode: 'plain', charge: 0 };
  if (s.spell === 'patience') return { mode: 'patience', charge: patienceCharge(s) };
  if (s.spell === 'echo') return { mode: 'echo1', charge: 0 };
  return { mode: 'plain', charge: 0 };
}
/**
 * Echo: the tower that answers a shared pulse. It is the next tower in the order you traced them,
 * counting on round from the one that fired, that is still traced and has not pulsed this wave.
 * Gilded towers never echo or answer, and an echo never echoes again.
 */
export function echoPartner(s: GameState, t: Tower): Tower | null {
  if (s.spell !== 'echo' || t.bound) return null;
  const order = s.traces.map((id) => towerById(s, id)).filter((x): x is Tower => !!x && x.traced && !x.bound);
  const i = order.findIndex((x) => x.id === t.id);
  if (i < 0) return null;
  for (let k = 1; k < order.length; k++) {
    const o = order[(i + k) % order.length];
    if (!o.committed && o.id !== t.id) return o;
  }
  return null;
}

// ── Combat: pulses ──────────────────────────────────────────────────────────

export function pulseCheck(s: GameState, towerId: string): { ok: boolean; reason: string } {
  if (s.phase !== 'combat') return { ok: false, reason: '' };
  if (s.paused) return { ok: false, reason: 'Paused.' };
  const t = towerById(s, towerId);
  if (!t) return { ok: false, reason: '' };
  if (t.committed) return { ok: false, reason: 'Already pulsed this wave — no pulse spent.' };
  if (t.bound) return { ok: true, reason: '' };
  if (!t.traced) return { ok: false, reason: `${BALANCE.towers[t.type].name} has no thread this wave — no pulse spent.` };
  if (s.pulsesLeft <= 0) return { ok: false, reason: 'No pulses left this wave.' };
  return { ok: true, reason: '' };
}

/** Launch a pulse. Marks the tower committed immediately so a double-click cannot spend two charges. */
export function pulseTower(s: GameState, towerId: string): boolean {
  const c = pulseCheck(s, towerId);
  if (!c.ok) { if (c.reason) toast(s, c.reason, 'bad'); return false; }
  const t = towerById(s, towerId)!;
  t.committed = true;
  const shared = !t.bound;
  if (shared) {
    s.pulsesLeft -= 1;
    // with the last shared charge gone, every other prepared tower's thread is dry for this wave
    if (s.pulsesLeft === 0) s.sharedSpend = { by: t.id, others: s.towers.filter((o) => o.traced && !o.committed && o.id !== t.id).map((o) => o.id), t: 0, dur: 3.5 };
  }
  const power = powerFor(s, t);
  if (shared && s.spell === 'patience') s.patienceT = 0; // the held ink is spent; Patience starts again
  const path = routePolyline(t.foundation);
  s.flights.push({ towerId, path, length: polylineLength(path), s: 0, shared, power });
  return true;
}

/** Stretches of road within `radius` of a point (and points to draw on them, the shared stretch once). */
function roadNear(p: Vec, radius: number): { ranges: Fire['ranges']; pts: Vec[] } {
  const ranges: Fire['ranges'] = [];
  const pts: Vec[] = [];
  for (const id of LANE_IDS) {
    const L = LANES[id];
    let s0 = -1;
    for (let x = 0; x <= L.length; x += 8) {
      const q = pointAt(L, x);
      const inside = dist(q, p) <= radius;
      if (inside) {
        if (s0 < 0) s0 = x;
        if (id === 'mill' || x < L.junctionS) pts.push(q);
      }
      if ((!inside || x + 8 > L.length) && s0 >= 0) { ranges.push({ lane: id, s0, s1: x }); s0 = -1; }
    }
  }
  return { ranges, pts };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const alive = (e: Enemy) => e.hp > 0 && e.s > 0;
const onRanges = (e: Enemy, ranges: Fire['ranges']) => ranges.some((r) => r.lane === e.lane && e.s >= r.s0 && e.s <= r.s1);

/** Where a Bramble's hedge would grow: the nearest road point; on the shared stretch it blocks both lanes. */
function hedgeSpot(p: Vec): { at: Vec & { angle: number }; stops: Hedge['stops']; laneName: string } {
  let best: { lane: LaneId; s: number; d: number; point: Vec } | null = null;
  for (const id of LANE_IDS) {
    const n = nearestOnLane(LANES[id], p);
    if (!best || n.d < best.d) best = { lane: id, ...n };
  }
  const lane = LANES[best!.lane];
  const stops: Hedge['stops'] = [];
  let laneName = lane.name;
  if (best!.s >= lane.junctionS) {
    const fromGate = lane.length - best!.s;
    for (const id of LANE_IDS) stops.push({ lane: id, s: LANES[id].length - fromGate });
    laneName = 'the shared road by the gate';
  } else stops.push({ lane: best!.lane, s: best!.s });
  return { at: pointAt(lane, best!.s), stops, laneName };
}

/** The point with the most enemies around it (within `splash`), among those within `reach` of `p`. */
function crowdCentre(s: GameState, p: Vec, reach: number, splash: number): Vec | null {
  const near = s.enemies.filter((e) => alive(e) && dist(enemyPos(e), p) <= reach);
  let centre: Vec | null = null, most = -1;
  for (const e of near) {
    const ep = enemyPos(e);
    const n = near.filter((o) => dist(enemyPos(o), ep) <= splash).length;
    if (n > most) { most = n; centre = ep; }
  }
  return centre;
}

/** Show what a pulse did, beside its tower. */
function result(s: GameState, t: Tower, text: string, shared: boolean, note?: string, at?: Vec, miss = false) {
  s.pulseResults = s.pulseResults.filter((r) => r.towerId !== t.id || r.t > 0.2);
  s.pulseResults.push({ towerId: t.id, text, note: note ?? (shared ? 'Shared pulse spent · every tower keeps attacking' : undefined), t: 0, dur: miss ? 4.6 : 3.4, at, miss });
}

/** Seconds until an enemy reaches distance `s` along its road (ignoring hedges). */
function etaTo(e: Enemy, sAt: number): number {
  const v = BALANCE.enemies[e.type].speed * (e.slowT ? BALANCE.pulses.inkSlow : 1);
  return (sAt - e.s) / Math.max(1, v);
}
/**
 * A pulse caught no one: was it early or late? Looks along the roads it covered (each with the stretch
 * [s0, s1]) for the nearest enemies still to come and those already gone past.
 */
export function missVerdict(s: GameState, spans: { lane: LaneId; s0: number; s1: number }[]): { text: string; note: string } {
  let soonest = Infinity, passed = 0;
  for (const e of s.enemies) {
    if (!alive(e) || isRare(e.type)) continue;
    for (const sp of spans) {
      if (sp.lane !== e.lane) continue;
      if (e.s < sp.s0) soonest = Math.min(soonest, etaTo(e, sp.s0));
      else if (e.s > sp.s1) passed++;
    }
  }
  const coming = s.spawns.length > 0;
  if (passed > 0 && soonest === Infinity) return { text: 'Missed: too late', note: `${plural(passed, 'enemy had', 'enemies had')} already gone past` };
  if (soonest < Infinity) return { text: 'Missed: too early', note: `the nearest was still ${Math.max(1, Math.round(soonest))} s away${passed ? ` · ${passed} already past` : ''}` };
  if (coming) return { text: 'Missed: too early', note: 'no one had reached this road yet' };
  return { text: 'Missed', note: 'no enemies were on this road' };
}
/** The span of road around a point, for judging a miss of an area pulse. */
function spansNear(p: Vec, r: number): { lane: LaneId; s0: number; s1: number }[] {
  return roadNear(p, r).ranges;
}

function record(s: GameState, t: Tower, power: Power, ids: number[]): number {
  const pid = s.nextId++;
  s.records.push({ pid, towerId: t.id, ids, power });
  if (s.records.length > 40) s.records.shift();
  return pid;
}
/** Check the spellbook feats once a pulse's effect is complete. */
function judgeFeats(s: GameState, pid: number) {
  const r = s.records.find((x) => x.pid === pid);
  if (!r) return;
  const S = BALANCE.spellbook;
  const n = new Set(r.ids).size;
  if (r.power.mode === 'patience' && r.power.charge >= S.feats.patientCharge && n >= S.feats.patientCount && !s.featLog.includes('patientInk')) s.featLog.push('patientInk');
  if (r.power.mode === 'echo2' && r.power.parentPid !== undefined) {
    const parent = s.records.find((x) => x.pid === r.power.parentPid);
    if (parent) {
      const first = new Set(parent.ids);
      const both = new Set(r.ids.filter((id) => first.has(id))).size;
      if (both >= S.feats.echoCount && !s.featLog.includes('echoSnare')) s.featLog.push('echoSnare');
    }
  }
}
/** Echo: once the first pulse has landed, its partner will fire on its own after a short wait. */
function scheduleEcho(s: GameState, t: Tower, power: Power, pid: number) {
  if (power.mode !== 'echo1') return;
  const partner = echoPartner(s, t);
  if (!partner) return;
  partner.committed = true; // reserved: it cannot be fired by hand as well
  s.echoes.push({ towerId: partner.id, t: 0, dur: BALANCE.spellbook.echo.delay, parentPid: pid });
}

// ── Pulse families: every tower's pulse is one of these effects, tuned per tower ─────────────

export type PulseFamily = 'block' | 'road' | 'pool' | 'stun' | 'slow' | 'vuln' | 'knock' | 'volley' | 'rally';
const FAMILY: Record<TowerType, PulseFamily> = {
  bramble: 'block', armour: 'block', eeltrap: 'block',
  ember: 'road', hearth: 'road', beacon: 'road',
  fountain: 'pool',
  gargoyle: 'stun', menhir: 'stun',
  books: 'slow', chimes: 'slow',
  verdigris: 'vuln', lantern: 'vuln',
  bell: 'knock', wheel: 'knock',
  mangonel: 'volley', chandelier: 'volley', heron: 'volley',
  banner: 'rally', warden: 'rally',
  quiver: 'volley', bastion: 'block', shoal: 'slow', sugarbird: 'knock',
};
export const pulseFamily = (type: TowerType): PulseFamily => FAMILY[type];

/** Hedge-like blocks: how long they stand, what they bite for, and how they read. */
function blockOf(type: TowerType, km = 1) {
  const b = blockBase(type);
  return { ...b, dur: b.dur * km };
}
function blockBase(type: TowerType) {
  const P = BALANCE.pulses;
  if (type === 'armour') return { dur: P.shieldDuration, damage: P.shieldDamage, kind: 'shield' as const, verb: 'Shield wall raised on', noun: 'shield wall' };
  if (type === 'bastion') return { dur: P.shellDuration, damage: P.shellDamage, kind: 'shell' as const, verb: 'The tortoise plods across', noun: 'shell' };
  if (type === 'eeltrap') return { dur: P.snareDuration, damage: P.snareDamage, kind: 'eels' as const, verb: 'Eels coiled across', noun: 'eels' };
  return { dur: P.hedgeDuration, damage: 0, kind: 'hedge' as const, verb: 'Hedge grown across', noun: 'hedge' };
}
function roadRadius(type: TowerType, km = 1) {
  const P = BALANCE.pulses;
  return (type === 'hearth' ? P.draughtRadius : type === 'beacon' ? P.blazeRadius : P.fireRadius) * km;
}
/** Area pulses round the tower: reach, ring and the words for what they do. */
function areaOf(type: TowerType, km = 1) {
  const a = areaBase(type);
  return { ...a, r: a.r * km, knock: a.knock !== undefined ? a.knock * km : undefined };
}
function areaBase(type: TowerType) {
  const P = BALANCE.pulses;
  switch (type) {
    case 'gargoyle': return { r: P.gazeRadius, ring: 'gaze' as const, ringY: -60, verb: 'turned to stone' };
    case 'menhir': return { r: P.sleepRadius, ring: 'sleep' as const, ringY: -50, verb: 'put into a stone sleep' };
    case 'books': return { r: P.stormRadius, ring: 'pages' as const, ringY: -40, verb: 'blinded and slowed by pages', slow: P.stormSlow, damage: P.stormDamage };
    case 'chimes': return { r: P.dirgeRadius, ring: 'dirge' as const, ringY: -40, verb: 'slowed by the dirge', slow: P.dirgeSlow, damage: P.dirgeDamage };
    case 'verdigris': return { r: P.tarnishRadius, ring: 'tarnish' as const, ringY: 0, verb: 'tarnished' };
    case 'lantern': return { r: P.lightsRadius, ring: 'wisp' as const, ringY: -30, verb: 'lit by marsh lights' };
    case 'shoal': return { r: P.swarmRadius, ring: 'swarm' as const, ringY: -40, verb: 'swarmed and slowed by the shoal', slow: P.swarmSlow, damage: P.swarmDamage };
    case 'sugarbird': return { r: P.flockRadius, ring: 'flock' as const, ringY: 0, verb: 'driven back by the flock', knock: P.flockKnockback, stun: P.flockStun, damage: P.flockDamage };
    case 'wheel': return { r: P.surgeRadius, ring: 'surge' as const, ringY: 0, verb: 'washed back by the surge', knock: P.surgeKnockback, stun: P.surgeStun, damage: P.surgeDamage };
    default: return { r: P.tollRadius, ring: 'toll' as const, ringY: 0, verb: 'knocked back and dazed', knock: P.tollKnockback, stun: P.tollStun, damage: P.tollDamage };
  }
}
/** Volleys onto the thickest crowd: boulders, the chandelier, diving herons. */
function volleyOf(type: TowerType, km = 1) {
  const v = volleyBase(type);
  return { ...v, damage: v.damage * km };
}
function volleyBase(type: TowerType) {
  const P = BALANCE.pulses;
  if (type === 'chandelier') return { count: 1, reach: P.fallRadius, damage: P.fallDamage, splash: P.fallSplash, arc: 140, lift: 80, spread: 0, what: 'chandelier' as const, lead: 0.7 };
  if (type === 'quiver') return { count: P.thornCount, reach: P.thornRadius, damage: P.thornDamage, splash: P.thornSplash, arc: 120, lift: 70, spread: 26, what: 'arrows' as const, lead: 1.0 };
  if (type === 'heron') return { count: P.stoopCount, reach: P.stoopRadius, damage: P.stoopDamage, splash: P.stoopSplash, arc: 90, lift: 60, spread: 22, what: 'herons' as const, lead: 0.9 };
  return { count: P.barrageCount, reach: P.barrageRadius, damage: P.barrageDamage, splash: P.barrageSplash, arc: 110, lift: 50, spread: 16, what: 'boulders' as const, lead: 1.2 };
}
export function volleyResult(what: Volley['what'], hit: number): string {
  if (what === 'chandelier') return hit ? `The chandelier crushed ${plural(hit, 'enemy', 'enemies')}` : 'The chandelier crashed onto empty boards';
  if (what === 'arrows') return hit ? `Thorn arrows struck ${plural(hit, 'enemy', 'enemies')}` : 'The arrows fell on empty road';
  if (what === 'herons') return hit ? `Herons struck ${plural(hit, 'enemy', 'enemies')}` : 'The herons caught nothing';
  return hit ? `Boulders struck ${plural(hit, 'enemy', 'enemies')}` : 'The boulders hit nothing';
}

function applyPulse(s: GameState, t: Tower, shared = false, power: Power = { mode: 'plain', charge: 0 }) {
  const p = posOf(t);
  const P = BALANCE.pulses;
  t.flash = 1;
  s.rings.push({ x: p.x, y: p.y, r: 40, t: 0, dur: 0.5, kind: 'arrive' });
  const fam = FAMILY[t.type];
  const km = keyMul(t.type, power);
  const tag = power.mode === 'patience' && power.charge > 0.05 ? ` · Patience +${Math.round((km - 1) * 100)}%` : power.mode === 'echo2' ? ' · echo' : '';
  const jolt = (e: Enemy) => { e.jolt = 0.35; };
  /** The small second line: anything extra, the spell's part, and that the shared charge is gone. */
  const note = (extra?: string) => [extra, tag ? tag.slice(3) : '', shared ? 'Shared pulse spent · every tower keeps attacking' : ''].filter(Boolean).join(' · ') || undefined;
  /** An instant pulse: report what it caught at the impact site, or why it missed. */
  const instant = (ids: number[], text: string, at: Vec, spanP: Vec, spanR: number) => {
    const pid = record(s, t, power, ids);
    if (ids.length) result(s, t, text, shared, note(), at);
    else { const m = missVerdict(s, spansNear(spanP, spanR)); result(s, t, m.text, shared, note(m.note), at, true); }
    judgeFeats(s, pid);
    scheduleEcho(s, t, power, pid);
  };
  if (fam === 'block') {
    const h = hedgeSpot(p);
    const B = blockOf(t.type, km);
    const held: number[] = [];
    const pid = record(s, t, power, held);
    // those that had already got past the spot when it grew: a sign of firing late
    const passed = s.enemies.filter((e) => alive(e) && h.stops.some((st) => st.lane === e.lane && e.s > st.s && e.s < st.s + 360)).length;
    s.hedges.push({ towerId: t.id, at: h.at, angle: h.at.angle, stops: h.stops, t: 0, dur: B.dur, laneName: h.laneName, held, kind: B.kind, pid, passed });
    if (B.damage) for (const e of s.enemies) if (alive(e) && dist(enemyPos(e), h.at) <= 40) { hurt(s, e, B.damage); jolt(e); }
    const coming = s.enemies.filter((e) => alive(e) && h.stops.some((st) => st.lane === e.lane && e.s < st.s)).length;
    result(s, t, `${B.verb} ${h.laneName.startsWith('the ') ? h.laneName : `the ${h.laneName}`}`, shared,
      note(coming ? `${plural(coming, 'enemy', 'enemies')} on the road behind it` : 'No one behind it yet'));
    scheduleEcho(s, t, power, pid);
  } else if (fam === 'road') {
    const { ranges, pts } = roadNear(p, roadRadius(t.type, km));
    const now = s.enemies.filter((e) => alive(e) && onRanges(e, ranges));
    now.forEach(jolt);
    const hit = now.map((e) => e.id);
    const pid = record(s, t, power, hit);
    const passed = s.enemies.filter((e) => alive(e) && ranges.some((r) => r.lane === e.lane && e.s > r.s1 && e.s < r.s1 + 360)).length;
    s.fires.push({ towerId: t.id, ranges, pts, t: 0, dur: P.fireDuration, hit, pid, passed });
    const at = pts[Math.floor(pts.length / 2)] ?? p;
    if (now.length) result(s, t, `${plural(now.length, 'enemy', 'enemies')} set burning`, shared, note(), at);
    else result(s, t, 'The road is burning', shared, note(`nobody on it yet · it burns ${P.fireDuration} s`), at);
    scheduleEcho(s, t, power, pid);
  } else if (fam === 'stun') {
    // Stone: everything nearby is turned to stone for a while; giants only stiffen.
    const A = areaOf(t.type, km);
    s.rings.push({ x: p.x, y: p.y + A.ringY, r: A.r, t: 0, dur: 1.1, kind: A.ring });
    const ids: number[] = [];
    for (const e of s.enemies) {
      if (!alive(e) || dist(enemyPos(e), p) > A.r) continue;
      const d = e.type === 'cairn' ? P.gazeGiantStun : P.gazeStun;
      e.stun = Math.max(e.stun, d);
      e.petrifyT = Math.max(e.petrifyT ?? 0, d);
      hurt(s, e, P.gazeDamage, true); jolt(e);
      ids.push(e.id);
    }
    instant(ids, `${plural(ids.length, 'enemy', 'enemies')} ${A.verb}`, p, p, A.r);
  } else if (fam === 'slow') {
    const A = areaOf(t.type, km);
    s.rings.push({ x: p.x, y: p.y + A.ringY, r: A.r, t: 0, dur: 1.2, kind: A.ring });
    const ids: number[] = [];
    for (const e of s.enemies) {
      if (!alive(e) || dist(enemyPos(e), p) > A.r) continue;
      e.slowT = Math.max(e.slowT ?? 0, A.slow!);
      hurt(s, e, A.damage!, true); jolt(e);
      ids.push(e.id);
    }
    instant(ids, `${plural(ids.length, 'enemy', 'enemies')} ${A.verb}`, p, p, A.r);
  } else if (fam === 'volley') {
    const V = volleyOf(t.type, km);
    const centre = crowdCentre(s, p, V.reach, V.splash);
    if (centre) {
      const id = s.nextId++;
      const pid = record(s, t, power, []);
      s.volleys.push({ id, towerId: t.id, left: V.count, hit: s.records.find((r) => r.pid === pid)!.ids, shared, what: V.what, pid, at: centre });
      for (let i = 0; i < V.count; i++) {
        const a = i * 2.39996, r = (i === 0 ? 0 : V.spread + (i % 3) * 16);
        const tx = centre.x + Math.cos(a) * r, ty = centre.y + Math.sin(a) * r * 0.7;
        s.projectiles.push({
          kind: t.type, x: p.x, y: p.y - V.lift, sx: p.x, sy: p.y - V.lift, tx, ty, targetId: null, speed: 0,
          damage: V.damage, splash: V.splash, arc: V.arc, t: 0, dur: 0.7 + i * (V.count > 1 ? 0.28 : 0), volley: id,
        });
      }
      scheduleEcho(s, t, power, pid);
    } else instant([], '', p, p, V.reach);
  } else if (fam === 'pool') {
    const { ranges, pts } = roadNear(p, P.floodRadius * km);
    const now = s.enemies.filter((e) => alive(e) && onRanges(e, ranges));
    const hit = now.map((e) => e.id);
    const pid = record(s, t, power, hit);
    const passed = s.enemies.filter((e) => alive(e) && ranges.some((r) => r.lane === e.lane && e.s > r.s1 && e.s < r.s1 + 360)).length;
    s.pools.push({ towerId: t.id, ranges, pts, t: 0, dur: P.floodDuration, hit, pid, passed });
    s.rings.push({ x: p.x, y: p.y, r: P.floodRadius * km, t: 0, dur: 0.8, kind: 'ink' });
    const at = pts[Math.floor(pts.length / 2)] ?? p;
    if (now.length) result(s, t, `${plural(now.length, 'enemy', 'enemies')} slowed in the ink`, shared, note(), at);
    else result(s, t, 'The ink lies on the road', shared, note(`nobody in it yet · it lies ${P.floodDuration} s`), at);
    scheduleEcho(s, t, power, pid);
  } else if (fam === 'rally') {
    const dur = P.rallyDuration * km;
    s.rallies.push({ x: p.x, y: p.y, r: P.rallyRadius, t: 0, dur });
    s.rings.push({ x: p.x, y: p.y, r: P.rallyRadius, t: 0, dur: 1.0, kind: 'rally' });
    const k = s.towers.filter((o) => dist(posOf(o), p) <= P.rallyRadius).length;
    result(s, t, `${plural(k, 'tower shoots', 'towers shoot')} twice as fast for ${Math.round(dur)} s`, shared, note());
    const pid = record(s, t, power, []);
    scheduleEcho(s, t, power, pid);
  } else if (fam === 'vuln') {
    const A = areaOf(t.type, km);
    s.rings.push({ x: p.x, y: p.y + A.ringY, r: A.r, t: 0, dur: 1.4, kind: A.ring });
    const ids: number[] = [];
    for (const e of s.enemies) if (alive(e) && dist(enemyPos(e), p) <= A.r) { e.vulnT = P.tarnishDuration; jolt(e); ids.push(e.id); }
    instant(ids, `${plural(ids.length, 'enemy', 'enemies')} ${A.verb}: no armour, +${Math.round(P.tarnishVulnerability * 100)}% damage`, p, p, A.r);
  } else {
    const A = areaOf(t.type, km);
    s.rings.push({ x: p.x, y: p.y, r: A.r, t: 0, dur: 0.9, kind: A.ring });
    let moved = 0, giants = 0;
    const ids: number[] = [];
    for (const e of s.enemies) {
      if (!alive(e) || dist(enemyPos(e), p) > A.r) continue;
      // Stone giants do not budge.
      if (e.type !== 'cairn') {
        e.s = Math.max(0, e.s - A.knock!);
        e.stun = Math.max(e.stun, A.stun!);
        moved++;
      } else giants++;
      hurt(s, e, A.damage!, true); jolt(e);
      ids.push(e.id);
    }
    const g = giants ? (giants === 1 ? 'the giant would not budge' : `${giants} giants would not budge`) : '';
    if (!ids.length) { instant([], '', p, p, A.r); return; }
    const pid = record(s, t, power, ids);
    result(s, t, moved ? `${plural(moved, 'enemy', 'enemies')} ${A.verb}` : g.charAt(0).toUpperCase() + g.slice(1), shared,
      note(moved && giants ? g : undefined), p);
    judgeFeats(s, pid);
    scheduleEcho(s, t, power, pid);
  }
}

// ── Pulse preview ───────────────────────────────────────────────────────────

/** What a pulse would do, for the hover preview. Pure: it changes nothing. */
export interface PulsePreview {
  towerId: string;
  type: TowerType;
  centre: Vec;
  /** Seconds for the ink to run from the inkwell to the tower. */
  flight: number;
  /** Area pulses: the circle of effect. */
  radius?: number;
  /** Road pulses (fire, flood): the stretch of road affected. */
  road?: Vec[];
  /** Hedge: where it would grow. */
  hedge?: { at: Vec & { angle: number }; laneName: string };
  /** Mangonel: the crowd it would aim at now. */
  crowd?: { at: Vec; r: number };
  /** Banner: towers that would be rallied. */
  towers?: string[];
  /** The spellbook's part: Patience's growth, or Echo's order. */
  spell?: string;
  charge?: number;
  /** Echo: the tower that will answer. */
  echoTo?: string;
  /** Enemies it would affect if it landed this instant. */
  now: number[];
  /** Enemies not affected now that should be by the time the ink arrives (or that the effect will catch later). */
  later: number[];
  summary: string;
}

/** Where an enemy should be `dt` seconds from now, ignoring hedges and blocks. */
function predicted(e: Enemy, dt: number): Vec {
  const st = BALANCE.enemies[e.type];
  const k = e.slowT ? BALANCE.pulses.inkSlow : 1;
  const moving = Math.max(0, dt - Math.max(0, e.stun));
  return enemyPos({ ...e, s: Math.min(LANES[e.lane].length, e.s + st.speed * k * moving) });
}

export function pulsePreview(s: GameState, towerId: string): PulsePreview | null {
  const t = towerById(s, towerId);
  if (!t) return null;
  const P = BALANCE.pulses;
  const p = posOf(t);
  const flight = polylineLength(routePolyline(t.foundation)) / BALANCE.pulseSpeed;
  const foes = s.enemies.filter(alive);
  const name = BALANCE.towers[t.type].pulseName;
  const fl = `${flight.toFixed(1)} s`;
  const out: PulsePreview = { towerId, type: t.type, centre: p, flight, now: [], later: [], summary: '' };
  const enemies = (n: number) => plural(n, 'enemy', 'enemies');
  const areaSplit = (inNow: (e: Enemy) => boolean, inLater: (e: Enemy) => boolean) => {
    out.now = foes.filter(inNow).map((e) => e.id);
    out.later = foes.filter((e) => !inNow(e) && inLater(e)).map((e) => e.id);
  };
  const fam = FAMILY[t.type];
  const power = powerFor(s, t);
  const km = keyMul(t.type, power);
  if (fam === 'block') {
    const h = hedgeSpot(p);
    out.hedge = { at: h.at, laneName: h.laneName };
    const holdFor = Math.round(blockOf(t.type, km).dur * 10) / 10;
    // the hedge holds whoever reaches it while it stands: those already near it, and those further back
    const behind = foes.filter((e) => h.stops.some((st) => st.lane === e.lane && e.s < st.s));
    const soon = (e: Enemy) => h.stops.some((st) => st.lane === e.lane && st.s - e.s <= BALANCE.enemies[e.type].speed * holdFor);
    out.now = behind.filter(soon).map((e) => e.id);
    out.later = behind.filter((e) => !soon(e)).map((e) => e.id);
    const road = h.laneName.startsWith('the ') ? h.laneName : `the ${h.laneName}`;
    out.summary = out.now.length
      ? `${name} on ${road} · would hold ${enemies(out.now.length)} that reach it while it stands (${holdFor} s)${out.later.length ? `; ${out.later.length} more further back` : ''}`
      : out.later.length ? `${name} on ${road} · ${enemies(out.later.length)} coming, but none close enough to be held in its ${holdFor} s` : `${name} on ${road} · no one on that road behind it yet`;
  } else if (fam === 'road' || fam === 'pool') {
    const r = fam === 'pool' ? P.floodRadius * km : roadRadius(t.type, km);
    const { ranges, pts } = roadNear(p, r);
    out.road = pts;
    areaSplit((e) => onRanges(e, ranges), (e) => { const q = predicted(e, flight + (fam === 'pool' ? P.floodDuration : P.fireDuration) * 0.5); return ranges.some((rg) => rg.lane === e.lane) && dist(q, p) <= r; });
    out.summary = `${name} · ${out.now.length ? `${enemies(out.now.length)} on that road now` : 'no enemies on that road now'}${out.later.length ? ` · ${out.later.length} more walking into it` : ''} · ink lands in ${fl}`;
  } else if (fam === 'volley') {
    const V = volleyOf(t.type, km);
    const splash = V.count > 1 ? V.splash + 34 : V.splash;
    const centre = crowdCentre(s, p, V.reach, V.splash);
    out.radius = V.reach;
    if (centre) {
      out.crowd = { at: centre, r: splash };
      areaSplit((e) => dist(enemyPos(e), centre) <= splash, (e) => dist(predicted(e, flight + V.lead), centre) <= splash);
    }
    out.summary = centre ? `${name} · aims at the thickest crowd when the ink lands (${fl}); ${enemies(out.now.length)} there now` : `${name} · no enemies in reach now`;
  } else if (fam === 'rally') {
    out.radius = P.rallyRadius;
    out.towers = s.towers.filter((o) => dist(posOf(o), p) <= P.rallyRadius).map((o) => o.id);
    out.summary = `${name} · ${plural(out.towers.length, 'tower', 'towers')} would shoot twice as fast for ${Math.round(P.rallyDuration * km)} s`;
  } else {
    const A = areaOf(t.type, km);
    out.radius = A.r;
    areaSplit((e) => dist(enemyPos(e), p) <= A.r, (e) => dist(predicted(e, flight), p) <= A.r);
    out.summary = `${name} · ${out.now.length ? `${enemies(out.now.length)} in reach now` : 'no enemies in reach now'}${out.later.length ? ` · ${out.later.length} more by the time the ink lands (${fl})` : ` · ink lands in ${fl}`} · they would be ${A.verb}`;
  }
  // the spellbook's part, said plainly
  if (power.mode === 'patience') {
    out.charge = power.charge;
    const left = Math.max(0, BALANCE.spellbook.patience.rampSeconds - s.patienceT);
    out.spell = power.charge >= 1 ? `Patience full: +${Math.round((km - 1) * 100)}%` : `Patience +${Math.round((km - 1) * 100)}% · full in ${Math.ceil(left)} s`;
  } else if (power.mode === 'echo1') {
    const partner = echoPartner(s, t);
    out.echoTo = partner?.id;
    out.spell = partner
      ? `Echo: this lands at ${Math.round(km * 100)}%, then the ${BALANCE.towers[partner.type].name} answers at ${Math.round(BALANCE.spellbook.echo.second * 100)}% ${BALANCE.spellbook.echo.delay} s later (next in your tracing order)`
      : `Echo: this lands at ${Math.round(km * 100)}%; no other traced tower is left to answer`;
  }
  return out;
}

// ── Combat simulation ───────────────────────────────────────────────────────

export function enemyPos(e: Enemy): Vec & { angle: number } {
  const p = pointAt(LANES[e.lane], e.s);
  // Sideways offset (perpendicular to the road).
  return { x: p.x - Math.sin(p.angle) * e.side, y: p.y + Math.cos(p.angle) * e.side, angle: p.angle };
}

/** Armour after Verdigris corrosion and Tarnish. */
export function effectiveArmour(e: Enemy): number {
  if (e.vulnT > 0) return 0;
  return Math.max(0, BALANCE.enemies[e.type].armour - e.shred) + (e.shielded ? BALANCE.creeps.shieldArmour : 0);
}

export function hurt(s: GameState, e: Enemy, raw: number, ignoreArmour = false) {
  if (e.hp <= 0) return;
  const armour = ignoreArmour ? 0 : effectiveArmour(e);
  const mult = e.vulnT > 0 ? 1 + BALANCE.pulses.tarnishVulnerability : 1;
  e.hp -= Math.max(1, raw - armour) * mult;
  e.hit = 0.15;
  if (e.hp <= 0) {
    if (!e.budded) s.gold += BALANCE.enemies[e.type].bounty;
    s.kills += 1;
    const p = enemyPos(e);
    s.fallen.push({ type: e.type, x: p.x, y: p.y, dir: Math.cos(p.angle) >= -0.1 ? 1 : -1, t: 0 });
    if (e.type === 'bearer') dropStone(s, e);
    if (e.type === 'cairn') s.stones = s.stones.filter((st) => st.giantId !== e.id);
    if (isRare(e.type)) s.rareLog.push({ type: e.type, event: 'caught', wave: s.wave });
  }
}

/** The bearer has fallen: its name-stone lies where it fell, and the giant goes to it. */
function dropStone(s: GameState, bearer: Enemy) {
  const giant = s.enemies.find((g) => g.type === 'cairn' && g.bearerId === bearer.id && g.hp > 0);
  if (!giant) return;
  const stone = { lane: bearer.lane, s: bearer.s };
  giant.mode = 'seek';
  giant.stone = stone;
  s.stones.push({ ...stone, giantId: giant.id });
  toast(s, 'The name-stone falls. The Cairn-Born turns towards it\u2026', 'info');
}

/** Distance from the gate, so blocks on the shared stretch apply to both lanes. */
function blocksFor(lane: LaneId, sOn: number): { lane: LaneId; s: number }[] {
  const L = LANES[lane];
  if (sOn < L.junctionS) return [{ lane, s: sOn }];
  const fromGate = L.length - sOn;
  return LANE_IDS.map((id) => ({ lane: id, s: LANES[id].length - fromGate }));
}

function spawnEnemy(s: GameState, sp: Spawn) {
  const st = BALANCE.enemies[sp.type];
  const e: Enemy = {
    id: s.nextId++, type: sp.type, lane: sp.lane, s: 0, hp: st.hp, maxHp: st.hp, stun: 0, hit: 0,
    side: sp.side ?? (Math.random() * 2 - 1) * 7, bob: Math.random() * 6, shred: 0, shredT: 0, vulnT: 0,
  };
  if (sp.type === 'bulb') { e.budT = BALANCE.creeps.budEvery; e.buds = 0; }
  if (sp.type === 'cairn') {
    // Bind the giant to the latest unclaimed bearer on its road.
    const bearer = [...s.enemies].reverse().find((b) => b.type === 'bearer' && b.lane === sp.lane && !s.enemies.some((g) => g.bearerId === b.id));
    e.bearerId = bearer?.id;
    e.mode = bearer ? 'follow' : 'march';
  }
  s.enemies.push(e);
  if (!isRare(sp.type)) {
    // a fresh group coming onto the map: mark its entrance for a moment
    if (s.waveTime - s.lastSpawnAt[sp.lane] > 4) s.arrivals.push({ lane: sp.lane, type: sp.type === 'bearer' ? 'cairn' : sp.type, t: 0, dur: 3.2 });
    s.lastSpawnAt[sp.lane] = s.waveTime;
  }
  if (isRare(sp.type)) s.rareLog.push({ type: sp.type, event: 'seen', wave: s.wave });
}

/** How fast a tower reloads: banners nearby quicken it a little, an active Rally doubles it. */
export function fireRate(s: GameState, t: Tower): number {
  const P = BALANCE.pulses;
  const p = posOf(t);
  let k = 1;
  if (s.towers.some((o) => o !== t && (o.type === 'banner' || o.type === 'warden') && dist(posOf(o), p) <= P.bannerAuraRadius)) k += P.bannerAura;
  if (s.rallies.some((r) => dist(r, p) <= r.r)) k *= P.rallyRate;
  return k;
}

function pickTarget(s: GameState, from: Vec, range: number): Enemy | null {
  let best: Enemy | null = null;
  let bestLeft = Infinity;
  for (const e of s.enemies) {
    if (e.hp <= 0 || e.s <= 0) continue;
    if (dist(enemyPos(e), from) > range) continue;
    const left = LANES[e.lane].length - e.s;
    if (left < bestLeft) { bestLeft = left; best = e; }
  }
  return best;
}

/** The later creeps: the Pincushion Warden's shield, the Bulb Mother's buds, the Lancer's throw. */
function creepRules(s: GameState, dt: number) {
  const C = BALANCE.creeps;
  const wardens = s.enemies.filter((w) => w.type === 'pincushion' && w.hp > 0 && w.s > 0);
  for (const e of s.enemies) {
    e.shielded = e.type !== 'pincushion' && wardens.some((w) => w.lane === e.lane && e.s < w.s && w.s - e.s <= C.shieldReach);
  }
  for (const b of s.enemies) {
    if (b.type !== 'bulb' || b.hp <= 0 || (b.buds ?? 0) >= C.budMax || b.stun > 0) continue;
    b.budT = (b.budT ?? C.budEvery) - dt;
    if (b.budT > 0) continue;
    b.budT = C.budEvery; b.buds = (b.buds ?? 0) + 1;
    const st = BALANCE.enemies.levy;
    s.enemies.push({ id: s.nextId++, type: 'levy', lane: b.lane, s: Math.max(0, b.s - 6), hp: st.hp, maxHp: st.hp, stun: 0, hit: 0, side: b.side + (Math.random() * 2 - 1) * 10, bob: Math.random() * 6, shred: 0, shredT: 0, vulnT: 0, budded: true });
  }
  for (const l of s.enemies) {
    if (l.type !== 'lancer' || l.thrown || l.hp <= 0 || l.stun > 0 || l.s <= 0) continue;
    const p = enemyPos(l);
    const target = s.towers.filter((t) => !t.pinT && dist(posOf(t), p) <= C.lanceReach).sort((a, b) => dist(posOf(a), p) - dist(posOf(b), p))[0];
    if (!target) continue;
    l.thrown = true;
    const q = posOf(target);
    s.lances.push({ x: p.x, y: p.y - 24, sx: p.x, sy: p.y - 24, towerId: target.id, t: 0, dur: Math.max(0.25, dist(p, q) / 420) });
  }
  for (const ln of s.lances) {
    ln.t += dt;
    const t = towerById(s, ln.towerId);
    if (!t) { ln.t = ln.dur; continue; }
    const q = posOf(t), k = Math.min(1, ln.t / ln.dur);
    ln.x = ln.sx + (q.x - ln.sx) * k; ln.y = ln.sy + (q.y - 40 - ln.sy) * k;
    if (k >= 1) { t.pinT = Math.max(t.pinT ?? 0, C.lancePin); toast(s, `A lance pins the ${BALANCE.towers[t.type].name}: it cannot shoot for a moment.`, 'bad'); }
  }
  s.lances = s.lances.filter((ln) => ln.t < ln.dur);
}

/** Seek / kneel. Returns true when the giant's movement is fully handled here. */
function moveGiant(s: GameState, g: Enemy, dt: number): boolean {
  const C = BALANCE.cairn;
  if (g.mode === 'seek' && g.stone) {
    const dir = Math.sign(g.stone.s - g.s);
    const step = BALANCE.enemies.cairn.speed * 1.25 * dt;
    if (Math.abs(g.stone.s - g.s) <= step + 1) {
      g.s = g.stone.s;
      g.mode = 'kneel';
      g.modeT = C.kneelSeconds;
      toast(s, 'The Cairn-Born kneels at its name-stone. The road behind it is blocked.', 'gold');
    } else g.s += dir * step;
    g.bob += dt * 2;
    return true;
  }
  if (g.mode === 'kneel') {
    g.modeT = (g.modeT ?? 0) - dt;
    if (g.modeT <= 0) {
      // it takes up its stone again and marches on towards the gate: it has to be brought down
      g.mode = 'march';
      g.modeT = 0;
      s.stones = s.stones.filter((st) => st.giantId !== g.id);
      toast(s, 'The Cairn-Born rises with its stone and marches on. The road behind it is open again.', 'bad');
    }
    return true;
  }
  return false;
}

export function step(s: GameState, dtRaw: number) {
  const dt = Math.min(dtRaw, 0.1);
  s.time += dt;
  for (const t of s.toasts) t.t += dt;
  s.toasts = s.toasts.filter((t) => t.t < 3.5);
  for (const f of s.fading) f.t += dt;
  s.fading = s.fading.filter((f) => f.t < f.dur);
  for (const f of s.fallen) f.t += dt;
  s.fallen = s.fallen.filter((f) => f.t < 1.6);
  for (const r of s.rings) r.t += dt;
  s.rings = s.rings.filter((r) => r.t < r.dur);
  for (const r of s.pulseResults) r.t += dt;
  s.pulseResults = s.pulseResults.filter((r) => r.t < r.dur);
  if (s.sharedSpend) { s.sharedSpend.t += dt; if (s.sharedSpend.t >= s.sharedSpend.dur) s.sharedSpend = null; }
  for (const t of s.towers) t.flash = Math.max(0, t.flash - dt * 1.5);
  if (s.phase === 'prep' && s.resetBanner > 0) s.resetBanner = Math.max(0, s.resetBanner - dt);
  if (s.phase !== 'combat') return;

  s.waveTime += dt;
  if (s.level === 'barrows') s.night = Math.min(1, s.waveTime / BALANCE.night.fullAfter);

  // Spawns
  while (s.spawns.length && s.spawns[0].at <= s.waveTime) spawnEnemy(s, s.spawns.shift()!);

  // Pulses travelling along their threads
  for (const f of s.flights) {
    f.s += BALANCE.pulseSpeed * dt;
    if (f.s >= f.length) {
      const t = towerById(s, f.towerId);
      if (t) applyPulse(s, t, f.shared, f.power);
    }
  }
  s.flights = s.flights.filter((f) => f.s < f.length);
  // Echo: the partner fires its own weaker pulse once its wait runs out (game time, so pause and x2 behave)
  for (const e of s.echoes) e.t += dt;
  for (const e of s.echoes.filter((x) => x.t >= x.dur)) {
    const t = towerById(s, e.towerId);
    if (t) { const path = routePolyline(t.foundation); s.flights.push({ towerId: t.id, path, length: polylineLength(path), s: 0, shared: false, power: { mode: 'echo2', charge: 0, parentPid: e.parentPid } }); }
  }
  s.echoes = s.echoes.filter((x) => x.t < x.dur);
  // Patience: the held shared pulse grows while it waits
  if (s.spell === 'patience' && s.pulsesLeft > 0) s.patienceT += dt;
  for (const a of s.arrivals) a.t += dt;
  s.arrivals = s.arrivals.filter((a) => a.t < a.dur);

  // Hedges and fires
  for (const h of s.hedges) h.t += dt;
  for (const h of s.hedges) if (h.t >= h.dur) {
    const w = h.kind === 'shield' ? 'The shield wall' : h.kind === 'eels' ? 'The eels' : h.kind === 'shell' ? 'The tortoise' : 'The hedge';
    // those that reached the spot soon after it withered (and were not held by it): a later pulse would have caught them
    const after = s.enemies.filter((e) => alive(e) && !isRare(e.type) && !h.held.includes(e.id) && h.stops.some((st) => st.lane === e.lane && e.s < st.s && etaTo(e, st.s) <= h.dur)).length;
    endVerdict(s, h.towerId, h.held.length, `${w} held`, h.passed, after, 'held', h.at, h.stops.map((st) => ({ lane: st.lane, s0: st.s - 1, s1: st.s })));
    judgeFeats(s, h.pid);
  }
  s.hedges = s.hedges.filter((h) => h.t < h.dur);
  for (const f of s.fires) f.t += dt;
  for (const f of s.fires) if (f.t >= f.dur) {
    const after = s.enemies.filter((e) => alive(e) && !isRare(e.type) && !f.hit.includes(e.id) && f.ranges.some((r) => r.lane === e.lane && e.s < r.s0 && etaTo(e, r.s0) <= f.dur)).length;
    endVerdict(s, f.towerId, f.hit.length, 'The fire burned', f.passed, after, 'hit', f.pts[Math.floor(f.pts.length / 2)], f.ranges);
    judgeFeats(s, f.pid);
  }
  s.fires = s.fires.filter((f) => f.t < f.dur);
  for (const pl of s.pools) pl.t += dt;
  for (const pl of s.pools) if (pl.t >= pl.dur) {
    const after = s.enemies.filter((e) => alive(e) && !isRare(e.type) && !pl.hit.includes(e.id) && pl.ranges.some((r) => r.lane === e.lane && e.s < r.s0 && etaTo(e, r.s0) <= pl.dur)).length;
    endVerdict(s, pl.towerId, pl.hit.length, 'The ink slowed', pl.passed, after, 'slowed', pl.pts[Math.floor(pl.pts.length / 2)], pl.ranges);
    judgeFeats(s, pl.pid);
  }
  s.pools = s.pools.filter((pl) => pl.t < pl.dur);
  for (const r of s.rallies) r.t += dt;
  s.rallies = s.rallies.filter((r) => r.t < r.dur);

  // Kneeling giants block their road behind them (both lanes if on the shared stretch).
  const giantBlocks: { lane: LaneId; s: number; id: number }[] = [];
  for (const g of s.enemies) if (g.type === 'cairn' && g.mode === 'kneel') for (const b of blocksFor(g.lane, g.s)) giantBlocks.push({ ...b, id: g.id });

  // Enemy movement
  for (const e of s.enemies) {
    e.hit = Math.max(0, e.hit - dt);
    if (e.jolt) e.jolt = Math.max(0, e.jolt - dt);
    if (e.shredT > 0) { e.shredT -= dt; if (e.shredT <= 0) e.shred = 0; }
    if (e.vulnT > 0) e.vulnT = Math.max(0, e.vulnT - dt);
    if (e.slowT) e.slowT = Math.max(0, e.slowT - dt);
    if (e.petrifyT) e.petrifyT = Math.max(0, e.petrifyT - dt);
    const st = BALANCE.enemies[e.type];
    if (e.type === 'cairn') {
      if (moveGiant(s, e, dt)) continue;
    }
    if (e.stun > 0) { e.stun -= dt; continue; }
    let k = 1;
    if (e.slowT) k = Math.min(k, BALANCE.pulses.inkSlow);
    if (s.pools.some((pl) => pl.ranges.some((r) => r.lane === e.lane && e.s >= r.s0 && e.s <= r.s1))) k = Math.min(k, BALANCE.pulses.floodSlow);
    if (s.flood && e.type !== 'hound' && e.lane === s.flood.lane && e.s >= s.flood.s0 && e.s <= s.flood.s1) k *= BALANCE.fen.wade;
    let ns = e.s + st.speed * k * dt;
    for (const h of s.hedges) {
      for (const stop of h.stops) {
        if (stop.lane === e.lane && e.s <= stop.s - 2 && ns > stop.s - 10) {
          ns = Math.min(ns, Math.max(e.s, stop.s - 10));
          if (!h.held.includes(e.id)) h.held.push(e.id);
        }
      }
    }
    for (const b of giantBlocks) {
      if (b.id !== e.id && b.lane === e.lane && e.s < b.s && ns > b.s - 30) ns = Math.min(ns, Math.max(e.s, b.s - 30));
    }
    if (e.type === 'cairn' && e.mode === 'follow') {
      const bearer = s.enemies.find((b) => b.id === e.bearerId && b.hp > 0);
      if (bearer && bearer.lane === e.lane) ns = Math.min(ns, Math.max(e.s, bearer.s - BALANCE.cairn.followGap * 0.75));
      else if (!bearer) e.mode = 'march';
    }
    e.s = ns;
    e.bob += dt * st.speed * 0.15;
  }

  creepRules(s, dt);

  // Burning road
  for (const f of s.fires) {
    for (const e of s.enemies) {
      if (f.ranges.some((r) => r.lane === e.lane && e.s >= r.s0 && e.s <= r.s1)) {
        if (!f.hit.includes(e.id)) { f.hit.push(e.id); e.jolt = 0.35; }
        hurt(s, e, BALANCE.pulses.fireDps * dt, true);
      }
    }
  }
  // Ink pools stain whatever wades through them
  for (const pl of s.pools) {
    for (const e of s.enemies) {
      if (pl.ranges.some((r) => r.lane === e.lane && e.s >= r.s0 && e.s <= r.s1)) {
        if (!pl.hit.includes(e.id)) { pl.hit.push(e.id); e.jolt = 0.35; }
        hurt(s, e, BALANCE.pulses.floodDps * dt, true);
      }
    }
  }

  // Towers attack automatically (traced or not), unless pinned by a lance
  for (const t of s.towers) {
    if (t.pinT) { t.pinT = Math.max(0, t.pinT - dt); if (t.pinT > 0) continue; }
    t.cd -= dt * fireRate(s, t);
    if (t.cd > 0) continue;
    const st = BALANCE.towers[t.type];
    const p = posOf(t);
    const reach = towerRange(s, t);
    const target = pickTarget(s, p, reach);
    if (!target) continue;
    t.cd = st.cooldown;
    const dmg = towerDamage(s, t);
    if (t.type === 'bell' || t.type === 'chimes') {
      s.rings.push({ x: p.x, y: p.y, r: reach, t: 0, dur: 0.55, kind: 'bell' });
      for (const e of s.enemies) if (e.hp > 0 && e.s > 0 && dist(enemyPos(e), p) <= reach) hurt(s, e, dmg);
    } else {
      const ep = enemyPos(target);
      let tx = ep.x, ty = ep.y;
      const flight = dist(p, ep) / st.projectileSpeed;
      if ((st.splash > 0 || t.type === 'mangonel') && target.stun <= 0) {
        const fut = enemyPos({ ...target, s: target.s + BALANCE.enemies[target.type].speed * flight * 0.8 });
        tx = fut.x; ty = fut.y;
      }
      s.projectiles.push({
        kind: t.type, x: p.x, y: p.y - 30, sx: p.x, sy: p.y - 30, tx, ty,
        targetId: st.splash > 0 ? null : target.id, speed: st.projectileSpeed, damage: dmg, splash: st.splash, shred: st.shred, slow: st.slow,
        arc: t.type === 'mangonel' ? 80 : t.type === 'quiver' ? 40 : t.type === 'bastion' ? 24 : t.type === 'wheel' ? 70 : t.type === 'ember' || t.type === 'hearth' || t.type === 'beacon' ? 60 : t.type === 'chandelier' ? 30 : 0,
        t: 0, dur: Math.max(0.12, flight),
      });
    }
  }

  // The castle's own weak, short-range volley
  s.castleCd -= dt;
  if (s.castleCd <= 0) {
    const C = BALANCE.castle;
    const target = pickTarget(s, GATE, C.range);
    if (target) {
      s.castleCd = C.cooldown;
      const ep = enemyPos(target);
      s.projectiles.push({
        kind: 'castle', x: GATE.x + 12, y: GATE.y - 40, sx: GATE.x + 12, sy: GATE.y - 40, tx: ep.x, ty: ep.y,
        targetId: target.id, speed: 600, damage: C.damage, splash: 0, t: 0, dur: Math.max(0.1, dist(GATE, ep) / 600),
      });
    }
  }

  // Projectiles
  for (const pr of s.projectiles) {
    pr.t += dt;
    if (pr.targetId !== null) {
      const e = s.enemies.find((x) => x.id === pr.targetId && x.hp > 0);
      if (e) { const ep = enemyPos(e); pr.tx = ep.x; pr.ty = ep.y; }
    }
    const k = Math.min(1, pr.t / pr.dur);
    pr.x = pr.sx + (pr.tx - pr.sx) * k;
    pr.y = pr.sy + (pr.ty - pr.sy) * k;
    if (k >= 1) {
      if (pr.splash > 0) {
        s.rings.push({ x: pr.tx, y: pr.ty, r: pr.splash, t: 0, dur: 0.35, kind: pr.kind === 'mangonel' || pr.kind === 'chandelier' || pr.kind === 'heron' ? 'thud' : pr.kind === 'wheel' ? 'ink' : 'splash' });
        const v = pr.volley !== undefined ? s.volleys.find((x) => x.id === pr.volley) : undefined;
        for (const e of s.enemies) if (e.hp > 0 && dist(enemyPos(e), { x: pr.tx, y: pr.ty }) <= pr.splash) {
          if (v && !v.hit.includes(e.id)) v.hit.push(e.id);
          hurt(s, e, pr.damage);
        }
        if (v && --v.left <= 0) {
          const t = towerById(s, v.towerId);
          if (t) {
            if (v.hit.length) result(s, t, volleyResult(v.what, v.hit.length), v.shared, undefined, v.at);
            else { const m = missVerdict(s, spansNear(v.at, 120)); result(s, t, `${volleyResult(v.what, 0)}: ${m.text.replace('Missed: ', '')}`, v.shared, m.note, v.at, true); }
          }
          judgeFeats(s, v.pid);
          s.volleys = s.volleys.filter((x) => x !== v);
        }
      } else {
        const e = s.enemies.find((x) => x.id === pr.targetId && x.hp > 0);
        if (e) {
          if (pr.slow) e.slowT = Math.max(e.slowT ?? 0, pr.slow);
          if (pr.shred) {
            e.shred = Math.min(BALANCE.pulses.shredMax, BALANCE.enemies[e.type].armour, e.shred + pr.shred);
            e.shredT = BALANCE.pulses.shredDuration;
            s.rings.push({ x: pr.tx, y: pr.ty, r: 16, t: 0, dur: 0.4, kind: 'corrode' });
          }
          hurt(s, e, pr.damage);
        }
      }
    }
  }
  s.projectiles = s.projectiles.filter((p) => p.t < p.dur);

  // Reaching the gate
  for (const e of s.enemies) {
    if (e.hp > 0 && e.s >= LANES[e.lane].length && isRare(e.type)) {
      // rare creatures never harm the castle: they simply wander off
      e.hp = 0;
      s.rareLog.push({ type: e.type, event: 'escaped', wave: s.wave });
      continue;
    }
    if (e.hp > 0 && e.s >= LANES[e.lane].length) {
      e.hp = 0;
      s.castleHp = Math.max(0, s.castleHp - BALANCE.enemies[e.type].castleDamage);
      s.leaked += 1;
      s.leakLog.push(`${e.type}@${e.lane}`);
      s.rings.push({ x: LANES[e.lane].pts.at(-1)!.x, y: LANES[e.lane].pts.at(-1)!.y, r: 50, t: 0, dur: 0.5, kind: 'splash' });
    }
  }
  s.enemies = s.enemies.filter((e) => e.hp > 0);

  if (s.castleHp <= 0) {
    s.phase = 'defeat';
    s.flights = [];
    return;
  }
  if (s.spawns.length === 0 && s.enemies.every((e) => isRare(e.type))) {
    // the wave is over: any rare creature still on the road slips away
    for (const e of s.enemies) s.rareLog.push({ type: e.type as RareType, event: 'escaped', wave: s.wave });
    s.enemies = [];
    endWave(s);
  }
}

function endWave(s: GameState) {
  const survived = s.wave;
  const gold = BALANCE.waveClearGold(survived);
  s.gold += gold;
  s.leaves += BALANCE.leavesPerWave;
  // Every temporary trace fades, pulsed or not. Unspent pulses vanish.
  for (const t of s.towers) {
    if (t.traced) s.fading.push({ path: routePolyline(t.foundation), t: 0, dur: 1.6 });
    t.traced = false;
    t.committed = false;
  }
  s.traces = [];
  s.pulsesLeft = 0;
  s.flights = [];
  s.hedges = [];
  s.fires = [];
  s.pools = [];
  s.rallies = [];
  s.volleys = [];
  s.sharedSpend = null;
  s.night = 0;
  s.echoes = [];
  s.arrivals = [];
  s.patienceT = 0;
  s.lastSpawnAt = { mill: -99, king: -99 };
  s.projectiles = [];
  s.lances = [];
  for (const t of s.towers) t.pinT = 0;
  s.warnings = [];
  s.stones = [];
  if (survived >= TOTAL_WAVES) { s.phase = 'victory'; return; }
  s.wave = survived + 1;
  s.flood = floodFor(s, s.wave);
  s.phase = 'prep';
  s.resetBanner = 6;
  toast(s, `Wave ${survived} held! +${gold} gold, +${BALANCE.leavesPerWave} Gilded Leaf.`, 'gold');
  toast(s, 'The ink fades: every temporary thread is cleared.', 'info');
  if (s.wave === BALANCE.reinforcementWave && unboundCount(s) <= BALANCE.reinforcementIfTowersAtMost) {
    s.pendingGrant = true;
  }
}

/** A follow-up line when a lasting effect (hedge, fire, ink) ends: what it did over its whole life. */
function endResult(s: GameState, towerId: string, text: string, note?: string, at?: Vec, miss = false) {
  s.pulseResults.push({ towerId, text, note, t: 0, dur: 4.2, at, miss });
}
/**
 * When a lasting effect ends, say what it did and whether it was early or late: how many had already
 * gone past when it began (fire earlier) and how many came along only after it was gone (fire later).
 */
function endVerdict(s: GameState, towerId: string, n: number, lead: string, passed: number, after: number, word: string, at: Vec | undefined, spans: { lane: LaneId; s0: number; s1: number }[]) {
  const bits: string[] = [];
  if (passed) bits.push(`${passed} had already passed: firing earlier would catch them`);
  if (after) bits.push(`${after} arrived just after: firing later would catch them`);
  if (n) endResult(s, towerId, `${lead} ${plural(n, 'enemy', 'enemies')}`, bits.join(' · ') || 'well timed', at);
  else if (bits.length) endResult(s, towerId, passed && !after ? 'Missed: too late' : after && !passed ? 'Missed: too early' : 'Missed', bits.join(' · '), at, true);
  else { const m = missVerdict(s, spans); endResult(s, towerId, m.text, m.note || `nobody was ${word}`, at, true); }
}

/** Pulse flight progress for rendering: point along the thread. */
export function flightPoint(f: PulseFlight): Vec { return pointAlong(f.path, f.s); }
