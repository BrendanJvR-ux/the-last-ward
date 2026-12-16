import { describe, it, expect } from 'vitest';
import { MoodTracker, MOOD } from '../src/sprig/mood';
import { enterArea } from '../src/sprig/areas';
import { prologueWorld } from '../src/sprig/prologue';
import { newSave, statsOf } from '../src/sprig/rpg';

const world = () => { const s = newSave(); s.bosses.push('gnarl'); const w = enterArea(statsOf(s), 'mountain', 'east', s); w.turrets = []; w.foeShots = []; return w; };

describe('the music follows the moment', () => {
  it('explores when nothing is near, and turns to danger when a creep comes close, holding a moment after', () => {
    const w = world(), m = new MoodTracker();
    w.foes = [];
    expect(m.update(w, 0.1)).toBe('explore');
    const f = { ...enterArea(statsOf(newSave()), 'wood', 'east', newSave()).foes[0], deadT: 0, asleep: false };
    f.x = w.player.x + 100; w.foes = [f];
    expect(m.update(w, 0.1)).toBe('danger');
    w.foes = [];
    expect(m.update(w, MOOD.hold - 0.5)).toBe('danger');
    expect(m.update(w, 1)).toBe('explore');
  });

  it('the last heart, a boss fight and a chase each take over, in that order of strength', () => {
    const w = world(), m = new MoodTracker();
    w.foes = []; w.player.hp = 1;
    expect(m.update(w, 0.1)).toBe('low');
    w.boss = { ...w.boss!, closed: true, state: 'stalk' as never };
    expect(m.update(w, 0.1)).toBe('boss');
    const p = prologueWorld(statsOf(newSave()));
    p.chase!.on = true;
    expect(m.update(p, 0.1)).toBe('chase');
  });
});
