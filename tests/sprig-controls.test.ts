import { describe, it, expect, beforeEach } from 'vitest';
import { defaultBindings, bind, unbind, codesOf, actionOf, jumpCodes, keyName, keysFor, loadBindings, saveBindings, ACTIONS, RESERVED } from '../src/sprig/controls';

// a stand-in for the browser's storage
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });

describe('choosing keys', () => {
  beforeEach(() => store.clear());

  it('every action has a key to begin with, and no key does two things', () => {
    const b = defaultBindings();
    for (const { id } of ACTIONS) expect(codesOf(b, id).length, id).toBeGreaterThan(0);
    const all = ACTIONS.flatMap(({ id }) => codesOf(b, id));
    expect(new Set(all).size).toBe(all.length);
  });

  it('a new key replaces the old one in its slot', () => {
    const b = defaultBindings();
    bind(b, 'lash', 0, 'KeyF');
    expect(b.lash).toEqual(['KeyF', 'KeyJ']);
    expect(actionOf(b, 'KeyF')).toBe('lash');
    expect(actionOf(b, 'KeyX')).toBeNull();
  });

  it('taking a key already in use moves it, and says from where', () => {
    const b = defaultBindings();
    expect(bind(b, 'cast', 0, 'KeyX')).toBe('lash');
    expect(b.cast[0]).toBe('KeyX');
    expect(b.lash).toEqual([null, 'KeyJ']);
    expect(bind(b, 'cast', 1, 'KeyX')).toBeNull(); // from its own other slot: nobody else loses it
    expect(b.cast).toEqual([null, 'KeyX']);
  });

  it('Escape and the choice keys cannot be taken', () => {
    const b = defaultBindings();
    for (const code of RESERVED) { bind(b, 'jump', 0, code); expect(b.jump[0]).toBe('Space'); }
  });

  it('a slot can be cleared, and an action with no keys says so', () => {
    const b = defaultBindings();
    unbind(b, 'pause', 0);
    expect(codesOf(b, 'pause')).toEqual([]);
    expect(keysFor(b, 'pause')).toBe('unbound');
    expect(keysFor(b, 'lash')).toBe('X or J');
  });

  it('Up jumps too, except on a ladder, where it climbs', () => {
    const b = defaultBindings();
    expect(jumpCodes(b, false)).toEqual(expect.arrayContaining(['Space', 'ArrowUp']));
    expect(jumpCodes(b, true)).not.toContain('ArrowUp');
    bind(b, 'up', 0, 'KeyI');
    expect(jumpCodes(b, false)).toContain('KeyI');
  });

  it('keys are kept between visits, and a damaged or old store falls back to the usual keys', () => {
    const b = defaultBindings(); bind(b, 'jump', 0, 'KeyB'); saveBindings(b);
    expect(loadBindings().jump).toEqual(['KeyB', 'KeyZ']);
    store.set('sprig.keys', JSON.stringify({ jump: ['Escape', null], lash: 'nonsense' }));
    expect(loadBindings().jump).toEqual(['Space', 'KeyZ']);
    expect(loadBindings().lash).toEqual(['KeyX', 'KeyJ']);
    store.set('sprig.keys', '{not json');
    expect(loadBindings()).toEqual(defaultBindings());
  });

  it('keys are named as a player would say them', () => {
    expect(['KeyX', 'Space', 'ArrowLeft', 'Digit7', 'Numpad4', 'ShiftLeft', null].map(keyName)).toEqual(['X', 'Space', '←', '7', 'Num 4', 'Left Shift', '—']);
  });
});
