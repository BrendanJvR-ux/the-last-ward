import { describe, it, expect } from 'vitest';
import { BALANCE } from '../src/balance';
import { newGame, step, startWave, traceTower, pulseTower, buildTower, pulsePreview, powerFor, keyMul, echoPartner, missVerdict, type Enemy, type GameState } from '../src/game';
import { LANES, NODE, nearestOnLane } from '../src/map';
import { forecast, forecastLine } from '../src/forecast';

const foe = (s: GameState, lane: 'mill' | 'king', at: number, id: number, type: Enemy['type'] = 'levy'): Enemy => {
  const e: Enemy = { id, type, lane, s: at, hp: 900, maxHp: 900, stun: 0, hit: 0, side: 0, bob: 0, shred: 0, shredT: 0, vulnT: 0 };
  s.enemies.push(e); return e;
};
const near = (lane: 'mill' | 'king', f: string) => nearestOnLane(LANES[lane], NODE[f]).s;
/** Wave 1 of Gate Defence with Bramble and Ember traced, in that order, and no spawns of its own. */
function opening(spell: GameState['spell'] = null) {
  const s = newGame('fields');
  s.spell = spell;
  const bramble = s.towers.find((t) => t.type === 'bramble')!.id;
  const ember = s.towers.find((t) => t.type === 'ember')!.id;
  traceTower(s, bramble); traceTower(s, ember);
  startWave(s); s.spawns = [];
  foe(s, 'king', 5, 999).stun = 1e9; // far back and held still, so the wave does not end
  return { s, bramble, ember };
}
const run = (s: GameState, secs: number) => { for (let t = 0; t < secs; t += 1 / 30) step(s, 1 / 30); };

describe('Patience', () => {
  it('grows on the game clock while the shared pulse is held, up to a cap', () => {
    const { s, bramble } = opening('patience');
    const t = s.towers.find((x) => x.id === bramble)!;
    expect(powerFor(s, t).charge).toBe(0);
    run(s, BALANCE.spellbook.patience.rampSeconds / 2);
    expect(powerFor(s, t).charge).toBeCloseTo(0.5, 1);
    s.paused = true; // the page stops calling step while paused, so nothing grows
    run(s, 0);
    run(s, BALANCE.spellbook.patience.rampSeconds * 2);
    expect(powerFor(s, t).charge).toBe(1);
    expect(keyMul('bramble', powerFor(s, t))).toBeCloseTo(1 + BALANCE.spellbook.patience.cap.block);
    expect(pulsePreview(s, bramble)!.spell).toMatch(/Patience full/);
  });

  it('never makes an early pulse weaker, and a full one holds the hedge longer', () => {
    const { s, bramble } = opening('patience');
    const t = s.towers.find((x) => x.id === bramble)!;
    expect(keyMul('bramble', powerFor(s, t))).toBe(1);
    run(s, BALANCE.spellbook.patience.rampSeconds);
    pulseTower(s, bramble);
    run(s, 1);
    expect(s.hedges[0].dur).toBeCloseTo(BALANCE.pulses.hedgeDuration * (1 + BALANCE.spellbook.patience.cap.block), 1);
    expect(s.patienceT).toBe(0); // spent: it starts again
  });

  it('earns Patient Ink when a nearly full pulse holds a large group', () => {
    const { s, bramble } = opening('patience');
    run(s, BALANCE.spellbook.patience.rampSeconds);
    const at = near('mill', 'f_mill');
    for (let i = 0; i < 10; i++) foe(s, 'mill', at - 80 - i * 12, 930 + i);
    pulseTower(s, bramble);
    run(s, 16);
    expect(s.featLog).toContain('patientInk');
  });

  it('leaves gilded free pulses unchanged', () => {
    const { s, bramble } = opening('patience');
    const t = s.towers.find((x) => x.id === bramble)!;
    t.bound = true;
    run(s, 30);
    expect(powerFor(s, t).mode).toBe('plain');
  });
});

describe('Echo', () => {
  it('the next tower in tracing order answers, after a delay on the game clock, without spending a charge', () => {
    const { s, bramble, ember } = opening('echo');
    foe(s, 'mill', near('mill', 'f_mill') - 30, 901);
    expect(echoPartner(s, s.towers.find((x) => x.id === bramble)!)!.id).toBe(ember);
    expect(pulsePreview(s, bramble)!.spell).toMatch(/Ember Kiln answers/);
    pulseTower(s, bramble);
    expect(s.pulsesLeft).toBe(0);
    run(s, 1.4); // the first pulse lands; the Ember waits
    expect(s.echoes).toHaveLength(1);
    expect(s.towers.find((x) => x.id === ember)!.committed).toBe(true);
    const waited = s.echoes[0].t;
    s.paused = true; run(s, 0); // paused: the wait does not move
    expect(s.echoes[0].t).toBe(waited);
    s.paused = false;
    run(s, BALANCE.spellbook.echo.delay + 1.2);
    expect(s.echoes).toHaveLength(0);
    expect(s.fires.length + s.pulseResults.filter((r) => r.towerId === ember).length).toBeGreaterThan(0);
  });

  it('the first pulse lands weaker, the answer weaker still, and an echo never echoes', () => {
    const { s, bramble, ember } = opening('echo');
    pulseTower(s, ember);
    run(s, 0.6);
    expect(s.fires[0]).toBeDefined();
    run(s, BALANCE.spellbook.echo.delay + 1.5);
    expect(s.hedges[0].dur).toBeCloseTo(BALANCE.pulses.hedgeDuration * BALANCE.spellbook.echo.second, 1);
    run(s, 3);
    expect(s.echoes).toHaveLength(0); // the Bramble's answer did not set off another
    expect(s.towers.find((x) => x.id === bramble)!.committed).toBe(true);
  });

  it('with three traced towers, the one traced after the firing tower answers (wrapping round)', () => {
    const s = newGame('fields');
    s.spell = 'echo';
    s.wave = 4; // three threads from wave 4
    const [a, b, c] = s.towers;
    traceTower(s, b.id); traceTower(s, c.id); traceTower(s, a.id);
    expect(echoPartner(s, c)!.id).toBe(a.id);
    expect(echoPartner(s, a)!.id).toBe(b.id);
    a.bound = true;
    expect(echoPartner(s, a)).toBeNull(); // a gilded tower's free pulse never echoes
  });

  it('earns Echo Snare when the answer holds enemies the first pulse caught', () => {
    // Ember at the crossroads fires first; a Bramble built by the gate answers with a hedge inside the burning stretch
    const s = newGame('fields');
    s.spell = 'echo'; s.gold = 999;
    const ember = s.towers.find((t) => t.type === 'ember')!.id;
    expect(buildTower(s, 'f_gate', 'bramble')).toBe(true);
    const gateBramble = s.towers.find((t) => t.foundation === 'f_gate')!.id;
    traceTower(s, ember); traceTower(s, gateBramble);
    startWave(s); s.spawns = [];
    foe(s, 'mill', 5, 999).stun = 1e9;
    const hedgeAt = nearestOnLane(LANES.king, NODE.f_gate).s;
    for (let i = 0; i < 6; i++) foe(s, 'king', hedgeAt - 60 - i * 14, 920 + i);
    pulseTower(s, ember);
    run(s, 12);
    expect(s.featLog).toContain('echoSnare');
  });
});

describe('Misses are early or late', () => {
  it('says too early when the enemies are still coming, too late when they have gone past', () => {
    const s = newGame('fields');
    foe(s, 'mill', 100, 1);
    const span = [{ lane: 'mill' as const, s0: 800, s1: 1000 }];
    expect(missVerdict(s, span).text).toBe('Missed: too early');
    s.enemies = []; foe(s, 'mill', 1200, 2);
    expect(missVerdict(s, span).text).toBe('Missed: too late');
  });
});

describe('Wave forecast', () => {
  it('is read from the wave groups, in road names, without exact times', () => {
    newGame('fields');
    const road = (l: 'mill' | 'king') => LANES[l].name;
    const w2 = forecast(BALANCE.waves[1], road);
    expect(w2.map((i) => [i.lane, i.kind, i.when])).toEqual([['mill', 'infantry', 'first'], ['king', 'hounds', 'later']]);
    expect(forecastLine(w2)).toBe('Mill Road infantry first · King’s Road hounds later');
    expect(forecastLine(forecast(BALANCE.waves[0], road))).toMatch(/^Mill Road infantry first · Mill Road infantry later$/);
    expect(forecastLine(forecast(BALANCE.waves[4], road))).toMatch(/^Mill Road a giant first/);
  });
});
