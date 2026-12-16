import { describe, it, expect, beforeEach } from 'vitest';
import { newSave, loadSave, writeSave, migrate, exportSave, importSave, restoreBackup, SAVE_VERSION } from '../src/sprig/rpg';
import { Pads, BUTTONS } from '../src/sprig/pad';
import { MetricsLog, loadMetrics } from '../src/sprig/metrics';

let store: Record<string, string>;
beforeEach(() => {
  store = {};
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = String(v); }, removeItem: (k: string) => { delete store[k]; } };
});

describe('versioned saves', () => {
  it('a version 1 save migrates forward, keeping everything, and the original is kept once', () => {
    const v1 = { ...newSave(), version: 1, level: 7, leaves: 40, bosses: ['gnarl'] } as Record<string, unknown>;
    delete v1.corruption; delete v1.secrets; delete v1.ngp; delete v1.playTime;
    store['sprig.save'] = JSON.stringify(v1);
    const s = loadSave();
    expect([s.version, s.level, s.leaves, s.bosses, s.corruption, s.secrets, s.ngp, s.playTime]).toEqual([SAVE_VERSION, 7, 40, ['gnarl'], 0, [], 0, 0]);
    expect(JSON.parse(store['sprig.save.v1']).level).toBe(7);
  });

  it('each write keeps the one before as a backup; a damaged save falls back to it', () => {
    const a = newSave(); a.level = 3; writeSave(a);
    const b = newSave(); b.level = 4; writeSave(b);
    expect(JSON.parse(store['sprig.save.bak']).level).toBe(3);
    store['sprig.save'] = '{"level": 9, broken';
    expect(loadSave().level).toBe(3);
    expect(restoreBackup()!.level).toBe(3);
  });

  it('a save from a newer build is loaded as far as it can be, not thrown away', () => {
    store['sprig.save'] = JSON.stringify({ ...newSave(), version: SAVE_VERSION + 3, level: 12, futureThing: { x: 1 } });
    const s = loadSave();
    expect(s.level).toBe(12);
    expect(s.version).toBe(SAVE_VERSION + 3);
  });

  it('bad fields are mended to safe values', () => {
    const s = migrate({ version: 2, level: 'lots', bosses: 'gnarl', corruption: 400 } as Record<string, unknown>);
    expect(s.level).toBe(1);
    expect(s.bosses).toEqual([]);
    expect(s.corruption).toBe(100);
  });

  it('a copy saved to a file loads back the same; anything else is refused', () => {
    const s = newSave(); s.level = 11; s.secrets = ['secret:wood'];
    expect(importSave(exportSave(s))).toEqual(s);
    expect(importSave('{"level": 3}')).toBeNull();
    expect(importSave('not json')).toBeNull();
  });
});

describe('gamepads', () => {
  const pad = (pressed: number[], axes = [0, 0]) => {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [{ connected: true, id: 'Test Pad', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })) }] } });
  };
  it('maps the standard layout to actions, the stick as well as the d-pad', () => {
    const p = new Pads();
    pad([0, 2]); let f = p.poll();
    expect(f.connected).toBe(true);
    expect([...f.held].sort()).toEqual(['jump', 'lash']);
    pad([], [-0.9, 0.8]); f = p.poll();
    expect([...f.held].sort()).toEqual(['down', 'left']);
    expect(BUTTONS[5]).toBe('root');
  });
  it('Start, Back and the menu moves are presses: once per press, not every frame', () => {
    const p = new Pads();
    pad([9]); expect(p.poll().pressed.has('start')).toBe(true);
    pad([9]); expect(p.poll().pressed.has('start')).toBe(false);
    pad([]); p.poll(); pad([9, 13]); const f = p.poll();
    expect([...f.pressed].sort()).toEqual(['down', 'start']);
  });
  it('no pad, nothing held', () => {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [null, null] } });
    expect(new Pads().poll()).toEqual({ held: new Set(), pressed: new Set(), connected: false });
  });
});

describe('playtest notes, local only', () => {
  it('counts falls by place, abilities and trials, and the first move only once', () => {
    const m = new MetricsLog();
    m.moved(4.26); m.moved(99);
    m.events('wood', [{ kind: 'die' }, { kind: 'lash' }, { kind: 'lash' }, { kind: 'sprout' }, { kind: 'land' }]);
    m.arrived('wood', true);
    m.trial('chase');
    m.flush();
    const saved = loadMetrics();
    expect(saved.firstMove).toBe(4.3);
    expect(saved.deaths).toEqual({ wood: 1 });
    expect(saved.uses).toEqual({ lash: 2, sprout: 1 });
    expect(saved.retries).toEqual({ wood: 1 });
    expect(saved.trials).toEqual({ chase: 1 });
    m.reset();
    expect(store['sprig.metrics']).toBeUndefined();
  });
});
