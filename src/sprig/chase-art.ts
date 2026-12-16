// Drawing for the chase pieces: crumbling planks, a root-walker's seed lying in the way, the hunt's great hound, and
// (for the prologue) the night over the wood and the lines of the telling.
import { INK, INK2, enemyInk, figureFill, hatch } from '../ink';
import { P, type Crumble, type Gift, type Chase, type World } from './world';
import type { Caption } from './prologue';

type C = CanvasRenderingContext2D;

/** An old plank of the root-bridge, lashed with root; once trodden on it shivers, then drops. */
export function plankInk(ctx: C, k: Crumble, t: number) {
  const shake = k.t >= 0 && k.t < P.crumble.hold ? Math.sin(t * 70 + k.x) * 1.6 * (k.t / P.crumble.hold) : 0;
  ctx.save(); ctx.translate(k.x + shake, k.y + k.dy); ctx.rotate(k.dy * 0.0015 * (k.x % 2 ? 1 : -1));
  const body = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(k.w, 1); ctx.lineTo(k.w - 2, 12); ctx.lineTo(2, 11); ctx.closePath(); };
  ctx.fillStyle = '#9a8064'; body(); ctx.fill();
  hatch(ctx, body, [0, 0, k.w, 12], 0.45, 3, 0.1, INK2);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.3; body(); ctx.stroke();
  ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(k.w * 0.6, 5); ctx.stroke();
  // root lashings at each end, and one dangling below
  ctx.lineWidth = 1.6; for (const x of [5, k.w - 5]) { ctx.beginPath(); ctx.moveTo(x - 2, -1); ctx.lineTo(x + 2, 12); ctx.stroke(); }
  ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(k.w * 0.4, 12); ctx.quadraticCurveTo(k.w * 0.45, 22, k.w * 0.35 + Math.sin(t * 2 + k.x) * 2, 28); ctx.stroke();
  ctx.restore();
}

/** A root-walker's seed: a fat seed, sprouting, glowing gold, bobbing a little where it lies. */
export function giftInk(ctx: C, g: Gift, t: number) {
  if (g.got) return;
  const y = g.y - 18 + Math.sin(t * 2.4) * 3;
  ctx.save();
  const glow = ctx.createRadialGradient(g.x, y, 2, g.x, y, 46);
  glow.addColorStop(0, 'rgba(255,226,140,0.75)'); glow.addColorStop(1, 'rgba(255,226,140,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(g.x, y, 46, 0, Math.PI * 2); ctx.fill();
  ctx.translate(g.x, y); ctx.rotate(Math.sin(t * 1.3) * 0.12);
  const seedShape = () => { ctx.beginPath(); ctx.ellipse(0, 0, 8, 11, 0, 0, Math.PI * 2); };
  ctx.fillStyle = '#b08a4a'; seedShape(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.3; seedShape(); ctx.stroke();
  ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(3, 0, 0, 9); ctx.stroke();
  // the sprout
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -11); ctx.quadraticCurveTo(-2, -18, 3, -22); ctx.stroke();
  ctx.fillStyle = '#7d9440';
  for (const s of [-1, 1]) { ctx.save(); ctx.translate(2, -21); ctx.rotate(s * 0.9 + Math.sin(t * 3) * 0.1); ctx.beginPath(); ctx.ellipse(0, -5, 2.6, 5.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 0.8; ctx.stroke(); ctx.restore(); }
  ctx.restore();
}

/** Ground height under x (the top of the highest solid there), or null over a gap. */
function floorAt(w: World, x: number): number | null {
  let best: number | null = null;
  for (const s of w.solids) if (s.kind === 'ground' && x >= s.x && x <= s.x + s.w && s.y > 0 && (best === null || s.y < best)) best = s.y;
  return best;
}

/** The hunt's great hound: a war dog twice the size, inked dark, eyes like coals; it runs, it leaps, it falls. */
export function houndInk(ctx: C, w: World, c: Chase, t: number) {
  if (!c.on || (c.gone && c.leapT > 2)) return;
  const k = 2.3, x = c.x - 30;
  let y = floorAt(w, x) ?? 620, rot = 0, alpha = 1;
  if (c.leapT > 0) {
    // up and out over the ravine, jaws open at the top, then down into the dark just short of the far side
    const L = c.leapT, T = P.chase.leap, edgeY = floorAt(w, c.edge! - 10) ?? 620, k = Math.min(1, L / T);
    y = edgeY - Math.sin(k * Math.PI) * 120 + Math.max(0, L - T * 0.75) ** 2 * 2200;
    rot = L < T * 0.5 ? -0.3 : Math.min(1.2, (L - T * 0.5) * 2.4);
    alpha = c.gone ? 0 : Math.max(0, 1 - Math.max(0, L - T - 0.15) * 3);
  }
  if (alpha <= 0) return;
  const run = c.leapT > 0 ? 0.4 : Math.sin(t * 16) * 0.5 + 0.5;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k);
  figureFill('#3a3038');
  enemyInk(ctx, 'hound', 0, 0, 1, run * 3);
  figureFill(null);
  ctx.restore();
  // the eyes: two coals that stay lit in the dark, drawn over the night
  ctx.save(); ctx.globalAlpha = alpha;
  const ex = x + 26 * k * Math.cos(rot), ey = y - 22 * k + 26 * k * Math.sin(rot);
  const glow = ctx.createRadialGradient(ex, ey, 0, ex, ey, 16);
  glow.addColorStop(0, 'rgba(255,90,40,0.9)'); glow.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(ex, ey, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd2a0'; ctx.beginPath(); ctx.arc(ex, ey, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** The night over the wood, lifting toward dawn (d from 0 to 1); a pool of light kept round Sprig so he never disappears. */
export function nightOver(ctx: C, W: number, H: number, d: number, sx: number, sy: number) {
  const dark = 0.62 * (1 - d) + 0.05;
  ctx.save();
  const g = ctx.createRadialGradient(sx, sy, 60, sx, sy, Math.max(W, H) * 0.75);
  g.addColorStop(0, `rgba(22,26,48,${dark * 0.35})`); g.addColorStop(1, `rgba(22,26,48,${dark})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (d > 0.6) { ctx.fillStyle = `rgba(255,196,140,${(d - 0.6) * 0.3})`; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}

/** A line of the telling, low on the screen: easing in, holding, fading. */
export function captionInk(ctx: C, c: Caption, W: number, H: number) {
  const a = Math.min(1, c.t / 0.5, (c.life - c.t) / 0.6);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  ctx.font = 'italic 26px Palatino, Georgia, serif'; ctx.textAlign = 'center';
  const tw = ctx.measureText(c.text).width, y = H - 70;
  ctx.fillStyle = 'rgba(20,16,12,0.5)'; ctx.fillRect(W / 2 - tw / 2 - 26, y - 34, tw + 52, 50);
  ctx.fillStyle = '#f3e7cf'; ctx.fillText(c.text, W / 2, y);
  ctx.restore();
}
