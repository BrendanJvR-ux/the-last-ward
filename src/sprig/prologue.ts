// The prologue: a minute in the Old Wood at night, before the first chapter. Sprig, who walked away from the hunt,
// wakes in a hollow; the hunt's great hound has his scent. He runs, the old root-bridge gives way under him, a
// root-walker's seed teaches him to stand on air, the hound's jaws close on nothing at the ravine, and he tumbles down
// the bank into Hollow Green at dawn.
// It is played with a throwaway save (see main.ts), so it never touches the player's own. Nothing here can kill him:
// a fall or a bite puts him back on firm ground a little way back.
import { blankWorld, makeFoe, P, type World, type Crumble } from './world';
import type { Stats } from './rpg';

const G = 620;
/** Where things happen along the way. */
export const PRO = {
  width: 5400, spawn: 160,
  /** Past here the horn sounds and the hound is loosed. */
  horn: 520,
  /** The first creep (a hunt levy, left behind) and the bramble across the path that the Root Whip must break. */
  levy: 1000, bramble: 1190,
  /** Two old root-bridges whose planks fall once trodden on: the first level, the second at the high bank. */
  bridges: [[2000, 2600, G - 20], [3300, 3700, G - 50]] as const,
  gift: 3850,
  /** The ravine: too wide for a plain jump, easy with a seed, or swung across on the hunters' hook-knot. */
  ravine: [4000, 4300] as const,
  knot: { x: 4140, y: G - 250 },
  /** Walking off the end of the bank here ends the prologue. */
  end: 5200,
};
/** The first bridge, for tests. */
export const BRIDGE = PRO.bridges[0];

const ground = (x0: number, x1: number, top: number) => ({ kind: 'ground' as const, x: x0, y: top, w: x1 - x0, h: 920 - top });
const ledge = (x: number, y: number, w: number) => ({ kind: 'ledge' as const, x, y, w, h: 14 });

/** The planks of both bridges, untouched. */
export function planks(): Crumble[] {
  const out: Crumble[] = [];
  for (const [x0, x1, y] of PRO.bridges) {
    const n = Math.round((x1 - x0) / 60), wd = (x1 - x0) / n;
    for (let i = 0; i < n; i++) out.push({ x: x0 + i * wd + 2, y, w: wd - 4, t: -1, dy: 0, vy: 0 });
  }
  return out;
}

export function prologueWorld(stats: Stats): World {
  // a fresh root-walker: none of the roots he will learn later, not yet
  const st: Stats = { ...stats, vine: false, seeds: false, burrow: false, bark: false, bridge: false };
  const w = blankWorld(st, 'wood', 'wood', PRO.width, { x: PRO.spawn, y: G - st.body.h });
  const [[a0, a1], [c0, c1]] = PRO.bridges, [r0, r1] = PRO.ravine;
  w.solids.push(
    ground(-200, 760, G), ground(760, 1260, G - 40), // the hollow, then a rise
    ground(1400, 1640, G - 20), ground(1640, 1700, G - 75), ground(1700, a0, G - 20), // over a gap, a fallen log to vault
    ground(a1, 2900, G), ground(3020, c0, G - 50), // off the first bridge, a gap up onto the high bank
    ground(c1, r0, G), // down off the second bridge, where the seed lies
    ground(r1, 4700, G), ground(4700, 4950, G + 30), ground(4950, PRO.end, G + 60), // across the ravine: downhill to the edge of the wood
    ledge(1000, G - 150, 110), // a branch to try a jump on, never needed
  );
  w.crumbles = planks();
  // the Root Whip's first work: a levy the hunt left behind, and a bramble grown across the path (two lashes)
  const levy = makeFoe(1, 'levy', PRO.levy, G - 40, 860, PRO.bramble - 30); levy.dir = -1; w.foes.push(levy);
  w.gates.push({ id: 'pro_bramble', x: PRO.bramble, y: G - 40 - 150, w: 30, h: 150, hp: 2, broken: false, need: 0.5 });
  // the hunters' hook-knot over the ravine, for the grapple
  w.anchors.push({ x: PRO.knot.x, y: PRO.knot.y, free: true });
  w.gift = { x: PRO.gift, y: G, got: false, gives: 'seeds' };
  w.chase = { x: -900, speed: 0, on: false, edge: r0, fall: r1 - 70, leapT: 0, gone: false, caught: 0 };
  w.exits.push({ x: PRO.end + 10, y: 560, w: 300, h: 400, to: 'green', entry: 'start', label: 'Hollow Green' });
  const floorAt = (x: number) => w.solids.filter((q) => q.kind === 'ground' && x >= q.x && x < q.x + q.w).reduce((m, q) => Math.min(m, q.y), 9999);
  w.decor.push(...[60, 420, 900, 1330, 1560, 1880, 2700, 3150, 3780, 4420, 4620, 4880, 5100]
    .map((x, i) => ({ kind: 'tree' as const, x, y: floorAt(x), h: 1.3 + (i % 3) * 0.3 })));
  w.player.face = 1; w.night = true;
  return w;
}

/** A line of the telling, shown low on the screen for a few seconds. */
export interface Caption { text: string; t: number; life: number }

/**
 * Runs the prologue over its world: when the hound is loosed, the lines of the telling, the prompts, and putting the
 * bridge back if he falls through it. Its world is stepped by the usual simulation.
 */
export class Prologue {
  caption: Caption | null = null;
  /** A short prompt (the usual banner), when one is due. */
  prompt: string | null = null;
  awake = false;
  done = false;
  private said = new Set<string>();
  private queue: string[] = [];

  constructor(private keys: { move: string; jump: string; root: string; lash?: string; grapple?: string }) {
    this.say('Night in the Old Wood. Sprig had walked away from the hunt, and he was nearly home.');
  }

  private say(text: string, id = text) {
    if (this.said.has(id)) return;
    this.said.add(id);
    if (this.caption && this.caption.t < this.caption.life - 1.2) this.queue.push(text);
    else this.caption = { text, t: 0, life: Math.max(3.2, text.length * 0.065) };
  }

  /** Before he has moved, the world stands still and he sleeps; the first key wakes him. */
  wake() {
    if (this.awake) return;
    this.awake = true;
    this.prompt = `${this.keys.move} to run, ${this.keys.jump} to jump`;
  }

  update(w: World, dt: number) {
    const p = w.player, c = w.chase!;
    if (this.caption) {
      this.caption.t += dt;
      if (this.caption.t > this.caption.life) { const next = this.queue.shift(); this.caption = next ? { text: next, t: 0, life: Math.max(3.2, next.length * 0.065) } : null; }
    }
    if (!c.on && p.x > PRO.horn) {
      c.on = true; c.x = p.x - 760;
      w.events.push({ kind: 'horn', x: p.x, y: p.y });
      this.say('Far behind him, a horn. The hunt had not let him go.');
    }
    if (p.x > PRO.levy - 260) { this.say('A levy of the hunt, left behind to watch the path. Behind him, bramble.'); this.prompt = `${this.keys.lash ?? 'X'} to lash the Root Whip`; }
    if (w.gates[0]?.broken && p.x > PRO.bramble) { this.say('The bramble gave. The whip had not forgotten him.', 'whip'); if (this.prompt?.includes('Root Whip')) this.prompt = null; }
    if (p.x > PRO.ravine[0] - 260) { this.say('A hunters’ hook-knot hung over the ravine, where they cross with ropes.'); if (!w.stats.seeds || this.prompt?.includes('seed')) this.prompt = `${this.keys.grapple ?? 'R'} throws the grapple at the knot: hold it to swing${w.stats.seeds ? `, or ${this.keys.root} plants a seed` : ''}`; }
    if (p.x > PRO.bridges[0][0] - 40) this.say('The old root-bridge groaned under him.');
    if (p.x > PRO.bridges[1][0] - 40) this.say('Another bridge, older still. He did not slow down.');
    if (w.gift?.got) this.say('A root-walker’s seed, warm in his hand. Old magic, the kind that grows.');
    if (p.x > PRO.ravine[1] + 250) this.say('Below, through the trees: the lamps of Hollow Green.');
    // fallen through the bridge and back on the near side: lay the planks again, so there is always a way over
    if (p.onGround && !w.crumbles.some((k) => k.t >= 0 && k.dy < 200)) {
      for (const [x0, x1, y] of PRO.bridges) {
        if (p.x >= x0 || w.crumbles.filter((k) => k.x >= x0 && k.x < x1 && k.t < 0).length === Math.round((x1 - x0) / 60)) continue;
        w.crumbles = w.crumbles.filter((k) => k.x < x0 || k.x >= x1).concat(planks().filter((k) => k.x >= x0 && k.x < x1 && k.y === y));
      }
    }
    // no hearts to lose here
    p.hp = w.stats.hearts;
  }

  events(w: World) {
    for (const e of w.events) {
      if (e.kind === 'gift') this.prompt = `In the air, ${this.keys.root} plants a seed to stand on`;
      else if (e.kind === 'snap') this.say('Teeth closed on the air behind him.');
      else if (e.kind === 'lost') this.say('Far below, a long howl, falling away. Then only the wind.');
      else if (e.kind === 'caught') this.say('Jaws in his cloak, a shake, and somehow loose again. Run!', 'caught');
      else if (e.kind === 'exit') this.done = true;
    }
  }
}

/** How far the night has lifted: 0 in the hollow, 1 at the edge of the wood. */
export function dawn(w: World): number {
  return Math.max(0, Math.min(1, (w.player.x - 600) / (PRO.end - 600)));
}

/** For tests and the hound: the chase's numbers. */
export const CHASE = P.chase;
