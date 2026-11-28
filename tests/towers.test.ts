import { describe, it, expect } from 'vitest';
import { BALANCE, LEVEL_BALANCE, type LevelId, type TowerType } from '../src/balance';
import { newGame, step, startWave, traceTower, pulseTower, buildTower, posOf, emptyFoundations, type Enemy, type GameState } from '../src/game';
import { LANES, LANE_IDS, nearestOnLane } from '../src/map';

const run = (s: GameState, secs: number) => { for (let t = 0; t < secs; t += 1 / 30) step(s, 1 / 30); };
/** A level with the new tower built on the empty foundation nearest a road, traced and ready, and a crowd at its feet. */
function withTower(level: LevelId, type: TowerType) {
  const s = newGame(level);
  s.gold = 999;
  const near = (f: string) => Math.min(...LANE_IDS.map((l) => nearestOnLane(LANES[l], posOf({ foundation: f } as never)).d));
  const f = [...emptyFoundations(s)].sort((a, b) => near(a) - near(b))[0];
  expect(buildTower(s, f, type)).toBe(true);
  const t = s.towers.find((x) => x.foundation === f)!;
  traceTower(s, t.id); traceTower(s, s.towers[0].id);
  startWave(s); s.spawns = [];
  const lane = LANE_IDS.reduce((a, b) => (nearestOnLane(LANES[a], posOf(t)).d <= nearestOnLane(LANES[b], posOf(t)).d ? a : b));
  const at = nearestOnLane(LANES[lane], posOf(t)).s;
  const crowd: Enemy[] = [];
  for (let i = 0; i < 6; i++) {
    const e: Enemy = { id: 500 + i, type: 'levy', lane, s: at - 30 + i * 12, hp: 900, maxHp: 900, stun: 0, hit: 0, side: 0, bob: 0, shred: 0, shredT: 0, vulnT: 0 };
    s.enemies.push(e); crowd.push(e);
  }
  const keep: Enemy = { id: 999, type: 'levy', lane, s: 2, hp: 1e9, maxHp: 1e9, stun: 1e9, hit: 0, side: 0, bob: 0, shred: 0, shredT: 0, vulnT: 0 };
  s.enemies.push(keep);
  return { s, t, crowd, lane, at };
}

describe('the later towers', () => {
  it('one more on each of levels 2 to 5', () => {
    expect(LEVEL_BALANCE.courtyard.towerTypes).toContain('quiver');
    expect(LEVEL_BALANCE.keep.towerTypes).toContain('bastion');
    expect(LEVEL_BALANCE.fen.towerTypes).toContain('shoal');
    expect(LEVEL_BALANCE.barrows.towerTypes).toContain('sugarbird');
    for (const l of ['courtyard', 'keep', 'fen', 'barrows'] as const) expect(LEVEL_BALANCE[l].towerTypes).toHaveLength(5);
  });

  it('Quiver-Tree: a Volley of Thorns rains arrows on the crowd', () => {
    const { s, t, crowd } = withTower('courtyard', 'quiver');
    expect(pulseTower(s, t.id)).toBe(true);
    let most = 0;
    for (let i = 0; i < 30 * 6; i++) { step(s, 1 / 30); most = Math.max(most, s.projectiles.filter((p) => p.kind === 'quiver' && p.volley !== undefined).length); }
    expect(most).toBe(BALANCE.pulses.thornCount);
    expect(crowd.some((e) => e.hp < 900)).toBe(true);
    expect(s.pulseResults.some((r) => /Thorn arrows struck/.test(r.text)) || s.fallen.length > 0).toBe(true);
    newGame();
  });

  it('Shell Bastion: the tortoise blocks the nearest way like a hedge', () => {
    const { s, t } = withTower('keep', 'bastion');
    expect(pulseTower(s, t.id)).toBe(true);
    run(s, 3);
    expect(s.hedges).toHaveLength(1);
    expect(s.hedges[0].kind).toBe('shell');
    expect(s.hedges[0].dur).toBeCloseTo(BALANCE.pulses.shellDuration);
    newGame();
  });

  it('Shoal Lantern: the swarm slows and nips everything nearby', () => {
    const { s, t, crowd } = withTower('fen', 'shoal');
    expect(pulseTower(s, t.id)).toBe(true);
    for (let i = 0; i < 90 && !crowd.some((e) => (e.slowT ?? 0) > 0); i++) step(s, 1 / 30);
    expect(crowd.filter((e) => (e.slowT ?? 0) > 0).length).toBeGreaterThan(2);
    newGame();
  });

  it('Sugarbird Spire: the flock drives enemies back and dazes them', () => {
    const { s, t, crowd } = withTower('barrows', 'sugarbird');
    const before = crowd.map((e) => e.s);
    expect(pulseTower(s, t.id)).toBe(true);
    for (let i = 0; i < 90 && !crowd.some((e) => e.stun > 0); i++) step(s, 1 / 30);
    const moved = crowd.filter((e, i) => e.stun > 0 && e.s < before[i]);
    expect(moved.length).toBeGreaterThan(2);
    newGame();
  });
});
