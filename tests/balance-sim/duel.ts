declare const process: { argv: string[]; env: Record<string, string | undefined> };
// Boss duels: a lookahead bot, built like an on-curve player for each chapter, fights each boss.
// skill: 'sharp' replans every 0.12 s and always picks a safe move it can find; 'fair' replans every 0.22 s and errs 15% of the time.
import { step, BOSSES, type Input, type World } from '../../src/sprig/world';
const FLAT = new Set(['scale', 'dart', 'wax']);
import { enterArea, ENTRIES } from '../../src/sprig/areas';
import { newSave, statsOf, gainSap, LEVELS, LEVEL_SUGGEST, LEVEL_SAP, LEVEL_BOSS, choosePath, type Save, type UpgradeId, type AreaId } from '../../src/sprig/rpg';
import { CHAPTERS, tokenIds } from '../../src/sprig/story';

const DT = 1 / 120;
export const SRC: Record<string, number> = {};
const l2 = (right: boolean) => (right ? 'right' : 'left');
const PICKS: UpgradeId[] = ['heart', 'quick', 'reach', 'double', 'heart', 'bark', 'quick', 'reach', 'heart', 'seeds', 'swift', 'reach', 'spring', 'swift', 'seeds', 'spring'];
export function build(level: number): Save {
  const s = newSave(); gainSap(s, LEVEL_SAP[Math.min(level, LEVEL_SAP.length - 1)]); s.pending = 0;
  s.tokens = CHAPTERS.flatMap((c) => tokenIds(c.area));
  let n = level - 1; if (level >= 6) { choosePath(s, 'knight'); n--; }
  s.picks = PICKS.slice(0, Math.max(0, n));
  const gear = (slot: keyof Save['equip'], id: string, min: number) => { if (level >= min) { (s.owned[slot] as string[]).push(id); (s.equip as Record<string, string>)[slot] = id; } };
  gear('main', 'pike', 2); gear('main', 'hammer', 4); gear('main', 'mace', 8);
  gear('ranged', 'slingshot', 1); gear('ranged', 'bow', 7);
  gear('armour', 'moss', 1); gear('armour', 'bark', 3); gear('armour', 'heartwood', 6);
  gear('charm', 'protea', 3); gear('spell', 'gust', 3); gear('spell', 'thornbloom', 5);
  return s;
}
const clone = (w: World): World => structuredClone(w);
const hurtIn = (w0: World, inp: Input, secs: number) => {
  const w = clone(w0); const hp = w.player.hp, d = w.deaths;
  for (let t = 0; t < secs; t += DT) { step(w, inp, DT); w.events.length = 0; if (w.player.hp < hp || w.deaths > d) return t; }
  return 99;
};
export function duel(area: AreaId, level: number, skill: 'sharp' | 'fair' | 'casual', seed = 1, limit = 240) {
  let r = seed * 7919 + 12345; const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const s = build(level), st = statsOf(s);
  const w = enterArea(st, area, Object.keys(ENTRIES[area])[0], s);
  w.foes = []; w.turrets = [];
  const b0 = w.boss!, a = b0.arena;
  w.player.x = (a.x0 + a.x1) / 2 - (b0.x > (a.x0 + a.x1) / 2 ? 120 : -120); w.player.y = a.floor - w.player.h; w.spawn = { x: w.player.x, y: w.player.y };
  const every = skill === 'sharp' ? 0.12 : skill === 'casual' ? 0.25 : 0.22, err = skill === 'sharp' ? 0 : 0.15;
  let plan: Input = { left: false, right: false, jump: false, lash: false }, next = 0, hits = 0;
  for (let t = 0; t < limit; t += DT) {
    const b = w.boss!; const p = w.player;
    if (b.state === 'fallen') return { win: true, t, hits, deaths: w.deaths, hearts: st.hearts, bossHp: b.maxHp, hpLeft: p.hp };
    if (w.deaths >= 3) return { win: false, t, hits, deaths: w.deaths, hearts: st.hearts, bossHp: b.maxHp, hpLeft: 0, bossLeft: b.hp };
    if (t >= next) {
      next = t + every;
      const pc = p.x + p.w / 2, foe = w.foes.filter((f) => f.deadT === 0).sort((m, n) => Math.abs(m.x - pc) - Math.abs(n.x - pc))[0];
      const tgt = foe && Math.abs(foe.x + foe.w / 2 - pc) < Math.abs(b.x + b.w / 2 - pc) ? foe : b;
      const dx = tgt.x + tgt.w / 2 - (p.x + p.w / 2), toward = dx > 0 ? 'right' : 'left', away = dx > 0 ? 'left' : 'right';
      const reach = st.main.reach + tgt.w / 2 - 8, close = Math.abs(dx) < reach;
      const mk = (o: Partial<Input>): Input => ({ left: false, right: false, jump: false, lash: close, sling: !close, cast: !!st.spell && Math.abs(dx) < (st.spell.radius || 0) - 20, ...o });
      // approach or hold (and face it), else dodge
      const opts: Input[] = close
        ? [mk({}), mk({ [toward]: true }), mk({ [away]: true }), mk({ jump: true }), mk({ jump: true, [away]: true }), mk({ jump: true, [toward]: true })]
        : [mk({ [toward]: true }), mk({}), mk({ [away]: true }), mk({ jump: true, [toward]: true }), mk({ jump: true }), mk({ jump: true, [away]: true })];
      if (close && (p.face > 0) !== (dx > 0)) opts.unshift(mk({ [toward]: true }));
      let continue_ = false;
      if (skill === 'casual') {
        // no foresight: jump a shockwave that is close, step back from a shot that is close, otherwise press in and swing
        const wave = w.waves.some((v) => Math.abs(v.x - (p.x + p.w / 2)) < 130 && Math.sign(p.x - v.x) === v.dir);
        const shot = w.foeShots.find((l) => Math.abs(l.x - (p.x + p.w / 2)) < 150 && l.y < p.y + p.h && l.y > p.y - 260);
        const flat = w.foeShots.find((l) => Math.abs(l.vy) < 160 && Math.abs(l.x - (p.x + p.w / 2)) < 170 && Math.sign(p.x - l.x) === Math.sign(l.vx) && Math.abs(l.y - (p.y + p.h / 2)) < 40);
        const windup = b.state === 'spear' && FLAT.has(BOSSES[b.kind].shot) && Math.abs(b.x + b.w / 2 - pc) < 200 && rand() < 0.5;
        if ((flat && rand() < 0.7 || windup) && p.onGround) { plan = mk({ jump: true }); continue_ = true; }
        // cracks underfoot (a root spike coming): step off them, most of the time
        const crack = w.spikes.find((k) => k.t < 0.8 && Math.abs(k.x - pc) < 34);
        if (!continue_ && crack && rand() < 0.75) { plan = mk({ [l2(crack.x <= pc)]: true }); continue_ = true; }
        if (!continue_) plan = wave ? mk({ jump: true }) : shot && rand() < 0.6 ? mk({ [l2(shot.x < p.x + p.w / 2)]: true, jump: rand() < 0.3 }) : close ? mk({}) : mk({ [toward]: true });
        if (!continue_ && close && (p.face > 0) !== (dx > 0)) plan = mk({ [toward]: true });
      } else if (rand() < err) plan = opts[Math.floor(rand() * opts.length)];
      else {
        let best = opts[0], bestT = -1;
        for (const o of opts) { const h = hurtIn(w, o, 0.5); if (h === 99) { best = o; bestT = 99; break; } if (h > bestT) { bestT = h; best = o; } }
        plan = best;
      }
    }
    const hp = w.player.hp, d = w.deaths;
    const near = w.spikes.some((k) => k.t > 0.8 && Math.abs(k.x - (w.player.x + w.player.w / 2)) < 30) ? 'spike' : w.waves.some((v) => Math.abs(v.x - (w.player.x + w.player.w / 2)) < 40) ? 'wave' : (w.foeShots.slice().sort((a, b) => Math.hypot(a.x - w.player.x, a.y - w.player.y) - Math.hypot(b.x - w.player.x, b.y - w.player.y))[0]?.kind ?? 'other');
    const f = Math.floor(t / DT) % 8 < 4;
    step(w, { ...plan, lash: plan.lash && f, sling: plan.sling && f, cast: plan.cast && f }, DT); w.events.length = 0;
    if (w.player.hp < hp || w.deaths > d) { hits++; if (process.env.WHY) console.log('t', t.toFixed(2), 'p', Math.round(w.player.x), Math.round(w.player.y), 'hp', hp, '->', w.player.hp, 'deaths', w.deaths, 'shots', w.foeShots.map((l) => `${l.kind}@${Math.round(l.x)},${Math.round(l.y)}`).join(' '), 'waves', w.waves.map((v) => Math.round(v.x)).join(','), 'boss', w.boss!.state, Math.round(w.boss!.x)); SRC[near ?? 'lance'] = (SRC[near ?? 'lance'] ?? 0) + 1; }
  }
  return { win: false, t: limit, hits, deaths: w.deaths, hearts: st.hearts, bossHp: w.boss!.maxHp, hpLeft: w.player.hp, bossLeft: w.boss!.hp, timeout: true };
}

if (process.env.DUEL) {
  const only = process.argv[2]; const skills = (process.argv[3] ?? 'sharp,fair').split(',') as ('sharp' | 'fair' | 'casual')[];
  const off = Number(process.argv[4] ?? 0);
  for (const area of LEVELS) {
    if (only && only !== 'all' && only !== area) continue;
    const lv = LEVEL_SUGGEST[area]!.level + off;
    const line = [`${String(LEVELS.indexOf(area) + 1).padStart(2)} ${area.padEnd(9)} ${LEVEL_BOSS[area]!.padEnd(10)} L${lv}`];
    for (const sk of skills) {
      const rs = Array.from({ length: Number(process.env.N ?? 5) }, (_, i) => i + 1).map((seed) => duel(area, lv, sk, seed));
      const wins = rs.filter((x) => x.win).length;
      line.push(`${sk}: ${wins}/${rs.length} win, t ${rs.map((x) => Math.round(x.t)).join('/')}s, hits ${rs.map((x) => x.hits).join('/')}, deaths ${rs.map((x) => x.deaths).join('/')}, hearts ${rs[0].hearts}, bossHP ${rs[0].bossHp}`);
    }
    console.log(line.join(' | '), JSON.stringify(SRC)); for (const k in SRC) delete SRC[k];
  }
}
