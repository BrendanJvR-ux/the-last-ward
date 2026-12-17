import { describe, it, expect } from 'vitest';
import { step, makeFoe, type Input, type World } from '../src/sprig/world';
import { enterArea } from '../src/sprig/areas';
import { newSave, statsOf, gainSap, LEVEL_SAP, buy, canBuy, equip, QUESTS, type QuestId, type Save } from '../src/sprig/rpg';
import { talk } from '../src/sprig/talk';

const DT = 1 / 120;
const none: Input = { left: false, right: false, jump: false, lash: false };
const run = (w: World, secs: number, inp: Partial<Input> = {}) => { for (let t = 0; t < secs; t += DT) step(w, { ...none, ...inp }, DT); };
const at = (lvl: number, leaves = 999) => { const s = newSave(); gainSap(s, LEVEL_SAP[lvl]); s.pending = 0; s.leaves = leaves; return s; };
/** Sprig alone on the green, with what the save carries. */
const field = (s: Save) => { const w = enterArea(statsOf(s), 'green', 'start', s); w.foes = []; w.npcs = []; run(w, 0.3); return w; };
const cast = (w: World) => { step(w, { ...none, cast: true }, DT); step(w, none, DT); };

describe('armour', () => {
  it('adds hearts, and heavy plate steadies but slows him', () => {
    const s = at(6), base = statsOf(s);
    expect(buy(s, 'armour', 'moss')).toBe(true);
    expect(statsOf(s).hearts).toBe(base.hearts + 1);
    buy(s, 'armour', 'heartwood');
    const hw = statsOf(s);
    expect(hw.hearts).toBe(base.hearts + 2);
    expect(hw.runMax).toBeLessThan(base.runMax);
    expect(hw.knockMul).toBeLessThan(base.knockMul);
  });

  it('is sold only from its level, and for leaves', () => {
    expect(canBuy(at(2), 'armour', 'bark').reason).toMatch(/level 3/);
    expect(canBuy(at(3, 10), 'armour', 'bark').reason).toMatch(/more leaves/);
    const s = at(3, 40);
    expect(buy(s, 'armour', 'bark')).toBe(true);
    expect(s.leaves).toBe(5);
  });

  it('stays his through level-ups, and can be taken off and put back on', () => {
    const s = at(1); buy(s, 'armour', 'moss');
    gainSap(s, 200);
    expect(s.equip.armour).toBe('moss');
    equip(s, 'armour', 'none'); expect(statsOf(s).armour.id).toBe('none');
    equip(s, 'armour', 'moss'); expect(statsOf(s).armour.id).toBe('moss');
  });
});

describe('spells', () => {
  it('nothing happens on V without a spell', () => {
    const w = field(at(3)); cast(w);
    expect(w.casts).toHaveLength(0);
  });

  it('Sap Mend heals a heart, then has to rest', () => {
    const s = at(3); buy(s, 'spell', 'mend');
    const w = field(s); w.player.hp = 1; cast(w);
    expect(w.player.hp).toBe(2);
    cast(w);
    expect(w.player.hp).toBe(2);
    run(w, 18.2);
    cast(w);
    expect(w.player.hp).toBe(3);
  });

  it('the Gale of Leaves hurts and flings away creeps nearby, but not far ones', () => {
    const s = at(3); buy(s, 'spell', 'gust');
    const w = field(s), p = w.player, G = p.y + p.h;
    const nearFoe = makeFoe(1, 'levy', p.x + 120, G, 0, 2400), farFoe = makeFoe(2, 'levy', p.x + 600, G, 0, 2400);
    w.foes.push(nearFoe, farFoe);
    cast(w);
    expect(nearFoe.hp).toBe(1);
    expect(nearFoe.vx).toBeGreaterThan(300);
    expect(farFoe.hp).toBe(2);
    expect(w.events.length + w.casts.length).toBeGreaterThan(0);
  });

  it('Thornbloom strikes hard enough to get past a Pincushion\'s shield', () => {
    const s = at(5); buy(s, 'spell', 'thornbloom');
    const w = field(s), p = w.player, G = p.y + p.h;
    const pin = makeFoe(1, 'pincushion', p.x + 80, G, 0, 2400); pin.dir = -1; // facing Sprig
    w.foes.push(pin);
    cast(w);
    expect(pin.hp).toBe(2);
  });
});

describe('quest rewards', () => {
  const pays = (q: QuestId, ready: (s: Save) => void, who: 'miller' | 'gander' | 'wizard' | 'hadeda', before?: (s: Save) => void) => {
    const s = at(3, 0);
    before?.(s);
    talk(s, who).choices[0].act!(s);
    ready(s);
    const sap = s.sap;
    talk(s, who).choices[0].act!(s);
    expect(s.quests[q]).toBe('done');
    expect(s.leaves).toBeGreaterThanOrEqual(QUESTS[q].reward.leaves);
    expect(s.sap).toBe(sap + QUESTS[q].reward.sap);
    // handing in twice pays nothing more
    const again = { leaves: s.leaves, sap: s.sap };
    talk(s, who).choices[0].act?.(s);
    expect({ leaves: s.leaves, sap: s.sap }).toEqual(again);
  };
  it('the Miller pays leaves and sap', () => pays('sails', (s) => s.sails.push('a', 'b', 'c', 'd'), 'miller'));
  it('Gander pays leaves and sap', () => pays('collars', (s) => { s.collars = 5; }, 'gander'));
  // the wizard sets the Hunt-Master only once the Downs are open (before that, he points to the next chapter)
  it('the wizard pays leaves and sap', () => pays('hunt', (s) => { s.bossBeaten = true; }, 'wizard', (s) => { s.bosses.push('gnarl', 'pincushion', 'burrow', 'wight'); }));
  it('Mevrou Hadeda pays leaves and sap', () => pays('eggs', (s) => s.eggs.push('a', 'b', 'c'), 'hadeda'));
});
