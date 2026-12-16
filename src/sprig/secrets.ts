// Secrets and the discovery journal: in every place a pressed flower is tucked somewhere a little out of the way
// (the highest ledge, or the far end of the place), and a hadeda feeds in many places, to be startled and counted.
import type { World, Decor } from './world';
import { AREA_NAME, LEVELS, type AreaId } from './rpg';

/** The places with a secret: Hollow Green and every chapter. */
export const SECRET_AREAS: AreaId[] = ['green', ...LEVELS];
/** The places where a hadeda can be found (the Mountain Road's flock, and one that turns up all over). */
export const HADEDA_AREAS: AreaId[] = ['mountain', 'green', 'wood', 'downs', 'vines', 'vlei', 'pans', 'gorge', 'kite', 'ward'];
export const secretId = (a: AreaId) => `secret:${a}`;
export const hadedaId = (a: AreaId) => `hadeda:${a}`;

/** Where the secret lies: on top of the highest ledge in the place, away from the way in; else near the far end. */
export function placeSecrets(w: World, area: AreaId, found: string[]) {
  w.secrets = [];
  if (SECRET_AREAS.includes(area)) {
    // not a ledge that already holds something to find (a sail, an egg, a chapter's piece) or someone to meet
    const busy = (s: { x: number; w: number; y: number }) => [...w.items.map((o) => ({ x: o.x, w: o.w, b: o.y + o.h })), ...w.npcs.map((o) => ({ x: o.x - 15, w: 30, b: o.y }))].some((o) => o.x + o.w > s.x - 40 && o.x < s.x + s.w + 40 && Math.abs(o.b - s.y) < 90);
    const ledges = w.solids.filter((s) => s.kind === 'ledge' && s.w >= 40 && Math.abs(s.x - w.spawn.x) > 300 && s.y > 120 && !busy(s));
    const top = ledges.sort((a, b) => a.y - b.y || b.x - a.x)[0];
    let x: number, y: number;
    if (top) { x = top.x + top.w - 18; y = top.y; }
    else {
      const far = w.spawn.x < w.width / 2 ? w.width - 160 : 160;
      const g = w.solids.filter((s) => s.kind === 'ground' && far >= s.x && far < s.x + s.w).sort((a, b) => a.y - b.y)[0];
      x = far; y = g ? g.y : 620;
    }
    w.secrets.push({ id: secretId(area), x, y, got: found.includes(secretId(area)) });
  }
  // the hadeda that turns up everywhere: on the ground a little way in, if this place has none of its own
  if (HADEDA_AREAS.includes(area) && !w.decor.some((d) => d.kind === 'hadeda')) {
    const want = w.spawn.x + (w.spawn.x < w.width / 2 ? 900 : -900);
    const g = w.solids.filter((s) => s.kind === 'ground' && s.w > 200 && s.y < 900).sort((a, b) => Math.abs(a.x + a.w / 2 - want) - Math.abs(b.x + b.w / 2 - want))[0];
    if (g) w.decor.push({ kind: 'hadeda', x: Math.max(g.x + 60, Math.min(g.x + g.w - 60, want)), y: g.y, face: -1 } as Decor);
  }
}

/** A hint for a secret not yet found. */
export function hint(a: AreaId) {
  return `Something tucked away high up, or at the far end, in ${AREA_NAME[a]}.`;
}

type C = CanvasRenderingContext2D;
/** The pressed flower: a small five-petalled bloom with a glint, bobbing. */
export function secretInk(ctx: C, x: number, y: number, t: number) {
  const bob = Math.sin(t * 2.4) * 2;
  ctx.save(); ctx.translate(x, y - 14 + bob);
  ctx.fillStyle = 'rgba(255,240,180,0.25)'; ctx.beginPath(); ctx.arc(0, 0, 12 + Math.sin(t * 3) * 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d88aa0'; ctx.strokeStyle = '#3a2212'; ctx.lineWidth = 0.9;
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + t * 0.3; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 5, Math.sin(a) * 5, 4, 2.6, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#e8c050'; ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
  const tw = Math.max(0, Math.sin(t * 4)) ** 6;
  if (tw > 0.1) { ctx.strokeStyle = `rgba(255,255,255,${tw})`; ctx.beginPath(); ctx.moveTo(7, -9); ctx.lineTo(7, -15); ctx.moveTo(4, -12); ctx.lineTo(10, -12); ctx.stroke(); }
  ctx.restore();
}
