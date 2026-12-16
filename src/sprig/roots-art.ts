// Ink for the living-root pieces of the world: giant protea pads that bounce, the knots a vine can catch, and the vine itself.
import { INK, INK2, hatch } from '../ink';
import type { Bloom, Anchor, Player } from './world';

type C = CanvasRenderingContext2D;

/** A giant protea on a short stem, cup turned up. It squashes when it fires and springs back. */
export function bloomPad(ctx: C, b: Bloom, t: number) {
  const cx = b.x + b.w / 2, top = b.y, base = b.y + Math.round(b.w * 0.54);
  const fire = b.t < 0.45 ? Math.sin((b.t / 0.45) * Math.PI) * Math.exp(-b.t * 4) : 0;
  const squash = b.t < 0.08 ? 0.6 : 1 + fire * 0.35;
  const sway = Math.sin(t * 1.7 + b.x) * 0.04;
  ctx.save(); ctx.translate(cx, base); ctx.rotate(sway);
  // stem and two leathery leaves
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(2, -8, 0, -(base - top) * squash + 6); ctx.stroke();
  for (const s of [-1, 1]) {
    const leaf = () => { ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(s * 16, -10, s * 22, -2); ctx.quadraticCurveTo(s * 12, 0, 0, -4); };
    ctx.fillStyle = '#8a9a5a'; leaf(); ctx.fill(); ctx.lineWidth = 0.9; leaf(); ctx.stroke();
  }
  // the cup: overlapping pink bracts round a cream crown
  ctx.translate(0, -(base - top) * squash); ctx.scale(1 + (1 - squash) * 0.5, squash);
  const r = b.w / 2;
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI + (i / 8) * Math.PI, lx = Math.cos(a) * r * 0.9, ly = Math.sin(a) * r * 0.45;
    const bract = () => { ctx.beginPath(); ctx.moveTo(lx * 0.4, 4); ctx.quadraticCurveTo(lx * 1.05, ly + 4, lx * 1.1, ly - 6); ctx.quadraticCurveTo(lx * 0.8, ly + 2, lx * 0.4, 4); };
    ctx.fillStyle = i % 2 ? '#d98a8a' : '#e3a39a'; bract(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; bract(); ctx.stroke();
  }
  const crown = () => { ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, 7, 0, 0, Math.PI * 2); };
  ctx.fillStyle = '#efe0c2'; crown(); ctx.fill(); hatch(ctx, crown, [-r, -8, r * 2, 16], 0.5, 1.6, 0.3, INK2);
  ctx.strokeStyle = INK; ctx.lineWidth = 1; crown(); ctx.stroke();
  ctx.lineWidth = 0.5; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 3.5, -1); ctx.lineTo(i * 3.8, -6 - Math.abs(3 - Math.abs(i))); ctx.stroke(); }
  ctx.restore();
}

/** A gnarled branch reaching in from above, ending in a knot ringed with bark. When the vine can reach it, it glints. */
export function anchorKnot(ctx: C, a: Anchor, t: number, inReach: boolean, unlocked: boolean) {
  ctx.save(); ctx.translate(a.x, a.y);
  // a bough leaning in from a tree out of sight above, thick at the top and thinning to the knot
  const bough = () => { ctx.beginPath(); ctx.moveTo(-150, -700); ctx.bezierCurveTo(-140, -300, -60, -90, -4, -8); };
  ctx.strokeStyle = INK; ctx.lineCap = 'round';
  ctx.lineWidth = 11; bough(); ctx.stroke();
  ctx.strokeStyle = '#8a7056'; ctx.lineWidth = 7.5; bough(); ctx.stroke();
  // bark lines along it
  ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
  for (let k = 0.15; k < 0.95; k += 0.09) { const x = -150 * (1 - k) ** 3 + 3 * (1 - k) ** 2 * k * -140 + 3 * (1 - k) * k * k * -60 - 4 * k ** 3, y = -700 * (1 - k) ** 3 + 3 * (1 - k) ** 2 * k * -300 + 3 * (1 - k) * k * k * -90 - 8 * k ** 3; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y + 4); ctx.stroke(); }
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-36, -62); ctx.quadraticCurveTo(-20, -74, -8, -70); ctx.stroke();
  // a couple of leaves on the twig
  for (const [x, y, r] of [[-8, -70, 0.3], [-46, -84, -2.4], [-70, -150, 0.6], [-88, -200, -2.2]] as const) { ctx.save(); ctx.translate(x, y); ctx.rotate(r + Math.sin(t * 2 + a.x) * 0.1); ctx.fillStyle = '#7d9440'; ctx.beginPath(); ctx.ellipse(5, 0, 6, 2.6, 0, 0, 6.28); ctx.fill(); ctx.lineWidth = 0.7; ctx.stroke(); ctx.restore(); }
  // the knot
  ctx.fillStyle = '#a08a6e'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 6.28); ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke();
  ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0.4, 5.2); ctx.stroke();
  if (unlocked) {
    const pulse = 0.5 + Math.sin(t * 5) * 0.5;
    ctx.globalAlpha = inReach ? 0.5 + pulse * 0.4 : 0.18;
    ctx.strokeStyle = inReach ? '#c9a23a' : INK2; ctx.lineWidth = inReach ? 1.6 : 0.8;
    ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(0, 0, 13 + (inReach ? pulse * 3 : 0), 0, 6.28); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}

/** The vine from Sprig's hand to the knot, sagging a little and leafed along its length. */
export function vineLine(ctx: C, p: Player, a: Anchor, t: number) {
  const hx = p.x + p.w / 2 + p.face * 6, hy = p.y + 8;
  const mx = (hx + a.x) / 2 + Math.sin(t * 6) * 2, my = (hy + a.y) / 2 + 6;
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(mx, my, a.x, a.y); ctx.stroke();
  ctx.strokeStyle = '#6f8a3a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(mx, my, a.x, a.y); ctx.stroke();
  for (let i = 1; i < 5; i++) {
    const k = i / 5, x = (1 - k) * (1 - k) * hx + 2 * k * (1 - k) * mx + k * k * a.x, y = (1 - k) * (1 - k) * hy + 2 * k * (1 - k) * my + k * k * a.y;
    ctx.save(); ctx.translate(x, y); ctx.rotate((i % 2 ? 1 : -1) * 0.9); ctx.fillStyle = '#7d9440'; ctx.beginPath(); ctx.ellipse(4, 0, 4.5, 1.9, 0, 0, 6.28); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}
