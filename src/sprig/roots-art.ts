// Ink for the living-root pieces of the world: giant protea pads that bounce, the knots a vine can catch, and the vine itself.
import { INK, INK2, hatch } from '../ink';
import type { Bloom, Anchor, Player, Sprout, Socket, Bridge, Soil } from './world';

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

/** A seed platform: a broad leaf on a curled stalk, unfurling as it grows and browning, drooping and trembling as it wilts. */
export function sproutInk(ctx: C, s: Sprout, t: number, life: number, wilt: number) {
  const grow = Math.min(1, s.t / 0.22), dying = Math.max(0, (s.t - (life - wilt)) / wilt);
  const cx = s.x + s.w / 2;
  ctx.save(); ctx.translate(cx + (dying > 0 ? Math.sin(t * 40) * dying * 1.5 : 0), s.y + dying * 4);
  ctx.scale(grow, 0.4 + grow * 0.6);
  // the stalk below, curling down into nothing
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-4, 22, 10, 26, 4, 40); ctx.stroke();
  const leaf = () => { ctx.beginPath(); ctx.moveTo(-s.w / 2, 2); ctx.quadraticCurveTo(-s.w / 4, -8 + dying * 6, 0, -2); ctx.quadraticCurveTo(s.w / 4, -9 + dying * 6, s.w / 2, 3); ctx.quadraticCurveTo(0, 12, -s.w / 2, 2); ctx.closePath(); };
  const g = Math.round(138 - dying * 20), r = Math.round(125 + dying * 60);
  ctx.fillStyle = `rgb(${r},${g},${Math.round(64 - dying * 10)})`; leaf(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.1; leaf(); ctx.stroke();
  ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-s.w / 2 + 4, 2); ctx.quadraticCurveTo(0, 3, s.w / 2 - 4, 2); ctx.stroke();
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * s.w / 9, 2.5); ctx.lineTo(i * s.w / 9 + 4, -3 + Math.abs(i)); ctx.stroke(); }
  ctx.restore();
}

/** A root socket: a knuckle of old root at the lip of a gap. When the bridge is learned and Sprig stands by it, it glints. */
export function socketInk(ctx: C, k: Socket, t: number, ready: boolean, near: boolean) {
  ctx.save(); ctx.translate(k.x, k.y); ctx.scale(k.dir, 1);
  ctx.strokeStyle = INK; ctx.lineCap = 'round';
  for (const [a, l] of [[0.3, 22], [0.9, 18], [1.5, 14]] as const) { ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-4, -2); ctx.quadraticCurveTo(Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.3 + 4, Math.cos(a) * l, Math.sin(a) * l); ctx.stroke(); }
  const knob = () => { ctx.beginPath(); ctx.ellipse(-4, -4, 9, 6, -0.3, 0, Math.PI * 2); };
  ctx.fillStyle = '#8a7056'; knob(); ctx.fill(); ctx.lineWidth = 1.2; knob(); ctx.stroke();
  ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(-4, -4, 3, 0.5, 5); ctx.stroke();
  if (ready) {
    const pulse = 0.5 + Math.sin(t * 4) * 0.5;
    ctx.globalAlpha = near ? 0.6 + pulse * 0.4 : 0.25;
    ctx.fillStyle = '#7d9440'; ctx.beginPath(); ctx.ellipse(6, -12 - pulse * (near ? 3 : 0), 5, 2.2, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke();
  }
  ctx.restore();
}

/** A living bridge: two roots twisting across the gap, leafing as they go, their root end browning and dropping away as it fails. */
export function bridgeInk(ctx: C, b: Bridge, span: [number, number], t: number) {
  const [x0, x1] = span;
  if (x1 - x0 < 1) return;
  ctx.save(); ctx.lineCap = 'round';
  const tip = b.dir > 0 ? x1 : x0, root = b.dir > 0 ? x0 : x1;
  for (const [ph, col, wd] of [[0, INK, 5], [0, '#8a7056', 3], [Math.PI, INK, 4], [Math.PI, '#9a8064', 2.2]] as const) {
    ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath();
    for (let x = x0; x <= x1; x += 6) { const y = b.y + 4 + Math.sin((x - b.x) * 0.06 + ph) * 3; x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke();
  }
  // leaves along it, and dangling rootlets below
  ctx.lineWidth = 0.7;
  for (let x = Math.ceil(x0 / 18) * 18; x < x1; x += 18) {
    const k = Math.abs(x - root) / Math.max(1, Math.abs(tip - root)), brown = b.gone > 0 ? Math.max(0, 1 - k * 2) : 0;
    ctx.fillStyle = brown > 0.3 ? '#a8925a' : '#7d9440'; ctx.strokeStyle = INK;
    ctx.save(); ctx.translate(x, b.y + 1); ctx.rotate(((x / 18) % 2 ? 1 : -1) * 0.7 + Math.sin(t * 3 + x) * 0.08); ctx.beginPath(); ctx.ellipse(5, 0, 5, 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.beginPath(); ctx.moveTo(x + 9, b.y + 7); ctx.quadraticCurveTo(x + 12, b.y + 16, x + 8 + Math.sin(t * 2 + x) * 2, b.y + 22); ctx.stroke();
  }
  // the growing tip: a curl of fresh root
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(tip + b.dir * 3, b.y + 1, 4, 0, Math.PI * 1.5); ctx.stroke();
  ctx.restore();
}

/** Soft soil: a band of dark, turned earth with crumbs, and when Sprig is under it, a mound moving with him and a sprig of leaves showing. */
export function soilInk(ctx: C, so: Soil, t: number, under: number | null) {
  ctx.save();
  ctx.fillStyle = 'rgba(96,74,52,0.55)'; ctx.beginPath(); ctx.moveTo(so.x0, so.y); ctx.quadraticCurveTo((so.x0 + so.x1) / 2, so.y - 3, so.x1, so.y); ctx.lineTo(so.x1 - 6, so.y + 14); ctx.lineTo(so.x0 + 6, so.y + 14); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
  for (let x = so.x0 + 8; x < so.x1 - 6; x += 11) { ctx.beginPath(); ctx.arc(x, so.y + 3 + ((x * 7) % 5), 1.3, 0, Math.PI * 2); ctx.stroke(); }
  for (let x = so.x0 + 14; x < so.x1; x += 37) { ctx.beginPath(); ctx.moveTo(x, so.y - 1); ctx.quadraticCurveTo(x + 4, so.y - 7, x + 8, so.y - 2); ctx.stroke(); }
  if (under !== null) {
    const m = () => { ctx.beginPath(); ctx.moveTo(under - 22, so.y + 1); ctx.quadraticCurveTo(under, so.y - 18, under + 22, so.y + 1); ctx.closePath(); };
    ctx.fillStyle = '#7a6046'; m(); ctx.fill(); ctx.lineWidth = 1; m(); ctx.stroke();
    ctx.lineWidth = 0.6; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(under + i * 7 + Math.sin(t * 20 + i) * 1.5, so.y - 6 - (2 - Math.abs(i)) * 2, 1.4, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = '#7d9440';
    for (const s of [-1, 1]) { ctx.save(); ctx.translate(under, so.y - 14); ctx.rotate(s * 0.6 + Math.sin(t * 9) * 0.15); ctx.beginPath(); ctx.ellipse(0, -5, 2.4, 5.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore(); }
  }
  ctx.restore();
}

/** The bark shell, drawn over Sprig (in his own frame, feet at the origin): overlapping plates with a slit to see out of. */
export function barkShell(ctx: C, k: number, t: number) {
  const grow = Math.min(1, k / 0.12);
  ctx.save(); ctx.scale(0.6 + grow * 0.4, grow);
  const shell = () => { ctx.beginPath(); ctx.moveTo(-15, 0); ctx.bezierCurveTo(-20, -24, -12, -50, 3, -52); ctx.bezierCurveTo(18, -50, 22, -24, 17, 0); ctx.closePath(); };
  ctx.fillStyle = '#9c8466'; shell(); ctx.fill();
  hatch(ctx, shell, [-20, -52, 42, 52], 0.5, 1.8, 0.4, INK2);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4; shell(); ctx.stroke();
  ctx.lineWidth = 0.8;
  for (const [y, a] of [[-12, 0.1], [-24, -0.1], [-36, 0.08]] as const) { ctx.beginPath(); ctx.moveTo(-16, y); ctx.quadraticCurveTo(2, y + 6 + a * 20, 18, y - 2); ctx.stroke(); }
  // the slit he looks out through
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(7, -38, 5, 1.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8d6b4'; ctx.beginPath(); ctx.arc(8 + Math.sin(t * 2) * 1.2, -38, 1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
