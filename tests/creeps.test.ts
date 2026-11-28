import { describe, it, expect } from 'vitest';
import { BALANCE, LEVEL_BALANCE } from '../src/balance';
import { newGame, step, startWave, traceTower, effectiveArmour, hurt, posOf, enemyPos, type Enemy, type GameState } from '../src/game';
import { LANES, nearestOnLane } from '../src/map';

const foe = (s: GameState, type: Enemy['type'], lane: 'mill' | 'king', at: number, id: number): Enemy => {
  const st = BALANCE.enemies[type];
  const e: Enemy = { id, type, lane, s: at, hp: st.hp, maxHp: st.hp, stun: 0, hit: 0, side: 0, bob: 0, shred: 0, shredT: 0, vulnT: 0 };
  if (type === 'bulb') { e.budT = BALANCE.creeps.budEvery; e.buds = 0; }
  s.enemies.push(e); return e;
};
const run = (s: GameState, secs: number) => { for (let t = 0; t < secs; t += 1 / 30) step(s, 1 / 30); };
function combat(level: Parameters<typeof newGame>[0]) {
  const s = newGame(level);
  traceTower(s, s.towers[0].id); traceTower(s, s.towers[1].id);
  startWave(s); s.spawns = [];
  for (const t of s.towers) t.cd = 1e9; // towers hold fire so the rules can be watched
  return s;
}

describe('the later creeps', () => {
  it('each is met first on its own level, from level 2 to level 5', () => {
    const first = (type: Enemy['type']) => (['fields', 'courtyard', 'keep', 'fen', 'barrows'] as const).find((l) => LEVEL_BALANCE[l].waves.some((w) => w.groups.some((g) => g.type === type)));
    expect([first('runner'), first('pincushion'), first('bulb'), first('lancer')]).toEqual(['courtyard', 'keep', 'fen', 'barrows']);
    newGame();
  });

  it('a Pincushion Warden shields the creeps just behind it, not those ahead or far back', () => {
    const s = combat('keep');
    foe(s, 'pincushion', 'mill', 400, 1).stun = 1e9;
    const behind = foe(s, 'levy', 'mill', 360, 2); behind.stun = 1e9;
    const ahead = foe(s, 'levy', 'mill', 430, 3); ahead.stun = 1e9;
    const far = foe(s, 'levy', 'mill', 200, 4); far.stun = 1e9;
    run(s, 0.1);
    expect(effectiveArmour(behind)).toBe(BALANCE.enemies.levy.armour + BALANCE.creeps.shieldArmour);
    expect(effectiveArmour(ahead)).toBe(BALANCE.enemies.levy.armour);
    expect(effectiveArmour(far)).toBe(BALANCE.enemies.levy.armour);
    newGame();
  });

  it('a Bulb Mother drops levy-buds as she walks, up to her limit, and they pay no bounty', () => {
    const s = combat('fen');
    foe(s, 'bulb', 'king', 100, 1).hp = 1e6;
    run(s, BALANCE.creeps.budEvery * (BALANCE.creeps.budMax + 3));
    const buds = s.enemies.filter((e) => e.budded);
    expect(buds.length).toBe(BALANCE.creeps.budMax);
    const gold = s.gold;
    hurt(s, buds[0], 1e6, true);
    expect(s.gold).toBe(gold);
    newGame();
  });

  it('a Cone-Bush Lancer throws its lance once at a tower in reach, pinning it for a while', () => {
    const s = combat('barrows');
    const t = s.towers[0];
    const at = nearestOnLane(LANES.mill, posOf(t)).s;
    const l = foe(s, 'lancer', 'mill', at, 1);
    expect(Math.hypot(enemyPos(l).x - posOf(t).x, enemyPos(l).y - posOf(t).y)).toBeLessThan(BALANCE.creeps.lanceReach);
    l.stun = 0; run(s, 0.05);
    expect(l.thrown).toBe(true);
    l.stun = 1e9; // hold it still
    run(s, 1.5);
    const pinned = s.towers.filter((x) => (x.pinT ?? 0) > 0);
    expect(pinned).toHaveLength(1);
    for (const x of s.towers) x.cd = 0;
    run(s, BALANCE.creeps.lancePin + 0.5);
    expect(s.towers.every((x) => !x.pinT)).toBe(true);
    expect(s.lances).toHaveLength(0);
    newGame();
  });
});
