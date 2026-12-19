// Clouds and tree trunks in pen and ink.
// Clouds: heaped puffs on a flat base, lit on top, shaded and hatched underneath, edged in a light ink line.
// Trunks: a tapering bole with a root flare, ridged bark, a knot or two, lit on one side and hatched on the other.
import { rng } from '../ink';

type C = CanvasRenderingContext2D;

export interface CloudTone { body: string; lit: string; shade: string; ink: string }
export const CLOUD_DAY: CloudTone = { body: '#f1e7d2', lit: '#faf4e6', shade: '#d9ccb0', ink: 'rgba(58,34,18,0.42)' };

/** A heaped cloud with its flat base at y, about w wide and h high. Its own random seed. */
export function cloudInk(ctx: C, x: number, y: number, w: number, h: number, seed: number, tone: CloudTone = CLOUD_DAY) {
  const R = rng(seed);
  const n = 4 + Math.floor(R() * 4), puffs: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0.5 : i / (n - 1), mid = 1 - Math.abs(f - 0.5) * 2;
    const r = h * (0.32 + mid * 0.42 + R() * 0.16);
    puffs.push({ x: x - w / 2 + r * 0.7 + f * (w - r * 1.4), y: y - r * (0.55 + R() * 0.2), r });
  }
  // a second, lower row to fill the base
  for (let i = 0; i < n - 1; i++) { const a = puffs[i], b = puffs[i + 1]; puffs.push({ x: (a.x + b.x) / 2, y: y - h * 0.12, r: Math.min(a.r, b.r) * 0.75 }); }
  const all = () => { ctx.beginPath(); for (const p of puffs) { ctx.moveTo(p.x + p.r, p.y); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); } };
  const lw = Math.max(1, h * 0.025);
  ctx.save();
  ctx.beginPath(); ctx.rect(x - w, y - h * 3, w * 2, h * 3 + 0.5); ctx.clip();
  // the ink edge, as a slightly larger body under the body
  ctx.fillStyle = tone.ink; ctx.beginPath(); for (const p of puffs) { ctx.moveTo(p.x + p.r + lw, p.y); ctx.arc(p.x, p.y, p.r + lw, 0, Math.PI * 2); } ctx.fill();
  ctx.fillStyle = tone.body; all(); ctx.fill();
  // lit crowns up and to the left
  ctx.save(); all(); ctx.clip();
  ctx.fillStyle = tone.lit; ctx.beginPath();
  for (const p of puffs) { const r = p.r * 0.72; ctx.moveTo(p.x - p.r * 0.18 + r, p.y - p.r * 0.22); ctx.arc(p.x - p.r * 0.18, p.y - p.r * 0.22, r, 0, Math.PI * 2); }
  ctx.fill();
  // the shaded underside, and a few strokes of hatching across it
  const band = h * 0.38, g = ctx.createLinearGradient(0, y - band, 0, y);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.75, tone.shade); g.addColorStop(1, tone.shade);
  ctx.fillStyle = g; ctx.fillRect(x - w, y - band, w * 2, band);
  ctx.strokeStyle = tone.ink; ctx.lineWidth = Math.max(0.6, lw * 0.6); ctx.globalAlpha = 0.55; ctx.beginPath();
  for (let yy = y - band * 0.55; yy < y - 1; yy += Math.max(2.5, h * 0.07)) {
    const x0 = x - w / 2 + R() * w * 0.2, x1 = x + w / 2 - R() * w * 0.2;
    for (let xx = x0; xx < x1; xx += w * (0.1 + R() * 0.1)) { const L = w * (0.05 + R() * 0.08); ctx.moveTo(xx, yy); ctx.lineTo(Math.min(x1, xx + L), yy + (R() - 0.5)); }
  }
  ctx.stroke(); ctx.restore();
  // the flat base, drawn lightly
  ctx.strokeStyle = tone.ink; ctx.lineWidth = lw * 0.8; ctx.beginPath();
  const l = Math.min(...puffs.map((p) => p.x - p.r)) + h * 0.15, r = Math.max(...puffs.map((p) => p.x + p.r)) - h * 0.15;
  ctx.moveTo(l, y); ctx.lineTo(r, y); ctx.stroke();
  ctx.restore();
}

/** A cloud painted once into its own small canvas, for clouds that drift each frame. */
const sprites = new Map<string, HTMLCanvasElement>();
export function cloudSprite(w: number, h: number, seed: number, tone: CloudTone = CLOUD_DAY): HTMLCanvasElement {
  const key = `${w}|${h}|${seed}|${tone.body}`;
  let c = sprites.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.ceil(w * 1.2); c.height = Math.ceil(h * 1.25);
    const g = c.getContext('2d');
    if (g) cloudInk(g, c.width / 2, c.height - 2, w, h, seed, tone);
    sprites.set(key, c);
  }
  return c;
}

export interface BarkTone { body: string; lit: string; shade: string; ink: string }
export const BARK_PALE: BarkTone = { body: '#d8c8a6', lit: '#eadcbd', shade: 'rgba(70,50,30,0.42)', ink: '#3a2412' };

/**
 * A trunk standing on the ground at (x, g), up to top, wB wide at the base and wT at the top, with a root flare,
 * ridged bark, knots, and its shaded right side hatched. Its own random seed. Meant to be painted once.
 */
export function trunkInk(ctx: C, x: number, g: number, top: number, wB: number, wT: number, seed: number, k = 1, tone: BarkTone = BARK_PALE) {
  const R = rng(seed), H = g - top, flare = wB * 0.75;
  const wob = [R(), R(), R(), R()].map((v) => (v - 0.5) * wB * 0.12);
  const half = (f: number) => wT / 2 + (wB / 2 - wT / 2) * (1 - f) ** 1.6; // f: 0 at the ground, 1 at the top
  const roots = 2 + Math.floor(R() * 2);
  const shape = (closed = true) => {
    ctx.beginPath();
    // the left side, from the top down into the roots
    ctx.moveTo(x - wT / 2, top);
    ctx.bezierCurveTo(x - half(0.6) + wob[0], g - H * 0.6, x - half(0.25) + wob[1], g - H * 0.25, x - wB / 2, g - wB * 0.5);
    ctx.quadraticCurveTo(x - wB / 2 - flare * 0.3, g - wB * 0.12, x - wB / 2 - flare, g + 2);
    // the root feet along the ground
    for (let i = 1; i <= roots; i++) { const fx = x - wB / 2 - flare + ((wB + flare * 2) * i) / (roots + 1); ctx.quadraticCurveTo(fx - wB * 0.12, g - wB * 0.1, fx, g - wB * 0.02); ctx.quadraticCurveTo(fx + wB * 0.08, g + 1, fx + wB * 0.16, g + 2); }
    ctx.lineTo(x + wB / 2 + flare, g + 2);
    ctx.quadraticCurveTo(x + wB / 2 + flare * 0.3, g - wB * 0.12, x + wB / 2, g - wB * 0.5);
    ctx.bezierCurveTo(x + half(0.25) + wob[2], g - H * 0.25, x + half(0.6) + wob[3], g - H * 0.6, x + wT / 2, top);
    if (closed) ctx.closePath();
  };
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.fillStyle = tone.body; shape(); ctx.fill();
  ctx.save(); shape(); ctx.clip();
  // light from the left, shade down the right
  const lg = ctx.createLinearGradient(x - wB / 2, 0, x + wB / 2, 0);
  lg.addColorStop(0, tone.lit); lg.addColorStop(0.35, 'rgba(0,0,0,0)'); lg.addColorStop(0.6, 'rgba(0,0,0,0)'); lg.addColorStop(1, tone.shade);
  ctx.fillStyle = lg; ctx.fillRect(x - wB - flare, top, (wB + flare) * 2, H + 4);
  // bark: long ridges that follow the taper, broken and wavering, closer and darker on the shaded side
  const ridges = Math.max(5, Math.round(wB / (5.5 * k)));
  for (let i = 0; i < ridges; i++) {
    const u = (i + 0.5) / ridges - 0.5; // -0.5 left … 0.5 right
    ctx.strokeStyle = tone.ink; ctx.globalAlpha = 0.25 + Math.max(0, u) * 0.7; ctx.lineWidth = (0.7 + Math.max(0, u) * 0.8) * k;
    ctx.beginPath();
    let y = g + 2, started = false;
    while (y > top) {
      const f = (g - y) / H, cx = x + u * 2 * half(Math.min(1, f)) * (1 + (f < 0.12 ? (0.12 - f) * 4 : 0)) + Math.sin(y * 0.05 + i * 1.7) * 1.4 * k;
      if (!started) { ctx.moveTo(cx, y); started = true; } else ctx.lineTo(cx, y);
      y -= 6 * k;
      if (R() < 0.06) { y -= (6 + R() * 14) * k; started = false; } // a break in the ridge
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // cross-hatching in the deepest shade
  ctx.strokeStyle = tone.ink; ctx.globalAlpha = 0.28; ctx.lineWidth = 0.5 * k; ctx.beginPath();
  for (let y = top; y < g; y += 3.2 * k) { const f = (g - y) / H, hw = half(Math.min(1, f)); ctx.moveTo(x + hw * 0.45, y); ctx.lineTo(x + hw * 1.05, y - hw * 0.25); }
  ctx.stroke(); ctx.globalAlpha = 1;
  // a knot or two, and sometimes a hollow
  const knots = 1 + Math.floor(R() * 2);
  for (let i = 0; i < knots; i++) {
    const ky = g - H * (0.25 + R() * 0.5), hw = half((g - ky) / H), kx = x + (R() - 0.6) * hw * 0.9, kr = hw * (0.12 + R() * 0.1);
    ctx.fillStyle = tone.body; ctx.strokeStyle = tone.ink; ctx.lineWidth = 0.9 * k;
    ctx.beginPath(); ctx.ellipse(kx, ky, kr * 1.5, kr * 2.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(kx, ky, kr * 0.9, kr * 1.4, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = tone.ink; ctx.beginPath(); ctx.ellipse(kx, ky, kr * 0.4, kr * 0.75, 0, 0, Math.PI * 2); ctx.fill();
  }
  // the roots' own lines
  ctx.strokeStyle = tone.ink; ctx.globalAlpha = 0.6; ctx.lineWidth = 0.9 * k; ctx.beginPath();
  for (let i = 1; i <= roots; i++) { const fx = x - wB / 2 - flare + ((wB + flare * 2) * i) / (roots + 1); ctx.moveTo(fx, g); ctx.quadraticCurveTo(fx + (x - fx) * 0.3, g - wB * 0.3, x + (fx - x) * 0.4, g - wB * 0.7); }
  ctx.stroke(); ctx.globalAlpha = 1;
  ctx.restore();
  ctx.strokeStyle = tone.ink; ctx.lineWidth = 1.8 * k; shape(false); ctx.stroke(); // open at the top, where it forks
  ctx.restore();
}

/** Paints a cloud whole and then lays it down faded, so its layers never show through one another. Base at y. */
export function fadedCloud(ctx: C, x: number, y: number, w: number, h: number, seed: number, alpha: number, tone: CloudTone = CLOUD_DAY) {
  const c = cloudSprite(Math.round(w), Math.round(h), seed, tone);
  ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(c, x - c.width / 2, y - c.height + 2); ctx.restore();
}
