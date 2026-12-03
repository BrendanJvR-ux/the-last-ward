import { describe, it, expect } from 'vitest';
import { arrivalCard, leavingLine, AREA_BLURB } from '../src/sprig/arrive';
import { newSave, LEVELS, AREA_NAME } from '../src/sprig/rpg';

describe('arriving and leaving', () => {
  it('a level names itself, says what it is like, and who waits at its end', () => {
    const s = newSave(); s.level = 2;
    const c = arrivalCard(s, 'mountain', 'green');
    expect(c.eyebrow).toBe('Chapter 2 of 15 \u00b7 The Mountain Road');
    expect(c.title).toBe('The Mountain Wears a Tablecloth');
    expect(c.lines[0]).toMatch(/Climb three wind shelves/);
    expect(c.lines[1]).toMatch(/The Old Pincushion.*level 3\+ \(you are 2\)/);
    s.level = 4; expect(arrivalCard(s, 'mountain', 'green').lines[1]).not.toMatch(/you are/);
  });

  it('a cleared level says so', () => {
    const s = newSave(); s.bosses.push('gnarl');
    expect(arrivalCard(s, 'wood', 'green').lines[1]).toMatch(/Cleared: Old Gnarl is down/);
  });

  it('coming home says where from, and what is next or what still waits', () => {
    const s = newSave();
    const lost = arrivalCard(s, 'green', 'wood');
    expect(lost).toMatchObject({ eyebrow: 'Back from The Old Wood', title: 'Hollow Green' });
    expect(lost.lines[0]).toMatch(/Old Gnarl still waits/);
    s.bosses.push('gnarl');
    expect(arrivalCard(s, 'green', 'wood').lines[1]).toBe('The Waystone now opens Chapter 2: The Mountain Wears a Tablecloth.');
    s.bosses.push('pincushion', 'burrow', 'wight'); s.bossBeaten = true;
    expect(arrivalCard(s, 'green', 'downs').lines[1]).toBe('The Waystone now opens Chapter 6: Grapes for the Missing.');
    s.bosses.push('vine', 'pelican', 'silverfish', 'ram', 'dassie', 'moth', 'spanback', 'kite', 'coat', 'keeper');
    expect(arrivalCard(s, 'green', 'keep').lines[1]).toMatch(/Lower Apricot Lane waits/);
    expect(arrivalCard(s, 'lane', 'green')).toMatchObject({ eyebrow: 'Epilogue', title: 'Lower Apricot Lane' });
    expect(arrivalCard(newSave(), 'green', 'green').eyebrow).toBe('Home');
  });

  it('every place has its few words', () => {
    for (const a of ['green', ...LEVELS] as const) expect(AREA_BLURB[a].length).toBeGreaterThan(20);
  });

  it('leaving names the place left behind', () => {
    expect(leavingLine('green', 'wood')).toBe(`Setting out from ${AREA_NAME.green}…`);
    expect(leavingLine('tunnel', 'green')).toBe('Leaving The Old Tunnel for home…');
    expect(leavingLine('wood', 'mountain')).toBe('Leaving The Old Wood…');
  });
});
