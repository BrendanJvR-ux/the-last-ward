// Rocks in pen and ink: rounded, faceted stones lit from the upper left, shaded and hatched down the lower right,
// with a crack or two; stones set in the banks, boulders and outcrops behind the stage, and stones close to the eye.
import { rng } from '../ink';
import type { Theme } from './world';

type C = CanvasRenderingContext2D;

export interface StoneTone { body: string; lit: string; shade: string; ink: string }
const TONES: Partial<Record<Theme, StoneTone>> & { downs: StoneTone } = {
  downs: { body: '#e6dcc6', lit: '#f6efe0', shade: '#b9ac92', ink: 'rgba(58,34,18,0.9)' },
  wood: { body: '#d6ccb2', lit: '#e9e0ca', shade: '#a69a80', ink: 'rgba(48,32,18,0.9)' },
  vines: { body: '#e2d2bc', lit: '#f2e6d4', shade: '#b4a088', ink: 'rgba(58,34,18,0.9)' },
  cape: { body: '#d8d4ca', lit: '#ecebe4', shade: '#a6a298', ink: 'rgba(48,44,40,0.9)' },
  barrows: { body: '#bdbcb2', lit: '#d6d6cc', shade: '#8c8c86', ink: 'rgba(34,34,42,0.9)' },
  cave: { body: '#a8987e', lit: '#c0b096', shade: '#7a6a54', ink: 'rgba(30,22,14,0.9)' },
  pans: { body: '#ece6d8', lit: '#faf6ec', shade: '#c2b8a2', ink: 'rgba(96,80,62,0.9)' },
  pass: { body: '#b4aa98', lit: '#ccc4b2', shade: '#867c6a', ink: 'rgba(48,40,30,0.9)' },
  light: { body: '#a8a6a0', lit: '#c4c2bc', shade: '#7a7872', ink: 'rgba(36,36,42,0.9)' },
  gorge: { body: '#c89a78', lit: '#dcb494', shade: '#9a6e50', ink: 'rgba(58,34,18,0.9)' },
};
export const stoneTone = (theme: Theme | string): StoneTone => TONES[theme as Theme] ?? TONES.downs;

/** A rounded stone's outline, centred at (x, y), rx by ry, turned by rot: a few lumpy corners joined by curves. */
function outline(R: () => number, x: number, y: number, rx: number, ry: number, rot: number): [number, number][] {
  const n = 6 + Math.floor(R() * 3), pts: [number, number][] = [], ph = R() * Math.PI * 2, c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = ph + (i / n) * Math.PI * 2, f = 0.82 + R() * 0.26, px = Math.cos(a) * rx * f, py = Math.sin(a) * ry * f;
    pts.push([x + px * c - py * s, y + px * s + py * c]);
  }
  return pts;
}
function trace(ctx: C, pts: [number, number][]) {
  const n = pts.length, mid = (i: number) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2];
  ctx.beginPath(); const m0 = mid(0); ctx.moveTo(m0[0], m0[1]);
  for (let i = 1; i <= n; i++) { const m = mid(i); ctx.quadraticCurveTo(pts[i % n][0], pts[i % n][1], m[0], m[1]); }
  ctx.closePath();
}

/**
 * One stone: a lit face up and to the left, a shaded side down and to the right with a few strokes of hatching, a
 * ridge between them, sometimes a crack, an ink edge heavier underneath, and a little shadow where it sits.
 */
export function stoneInk(ctx: C, x: number, y: number, rx: number, ry: number, rot: number, seed: number, tone: StoneTone, lw = 0.9) {
  const R = rng(seed), pts = outline(R, x, y, rx, ry, rot), shape = () => trace(ctx, pts), r = Math.max(rx, ry);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.fillStyle = 'rgba(40,28,16,0.22)'; ctx.beginPath(); ctx.ellipse(x + r * 0.15, y + ry * 0.75, rx * 1.05, ry * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(x - rx, y - ry, x + rx * 0.8, y + ry);
  g.addColorStop(0, tone.lit); g.addColorStop(0.45, tone.body); g.addColorStop(1, tone.shade);
  ctx.fillStyle = g; shape(); ctx.fill();
  ctx.save(); shape(); ctx.clip();
  // the shaded side: a facet down the lower right, hatched
  const fx = x + rx * (0.05 + R() * 0.2), fy = y - ry * (0.2 + R() * 0.3);
  ctx.fillStyle = tone.shade; ctx.globalAlpha = 0.55; ctx.beginPath();
  ctx.moveTo(fx, y - ry * 1.2); ctx.lineTo(fx, fy); ctx.lineTo(x - rx * 1.2, y + ry * 0.55); ctx.lineTo(x + rx * 1.3, y + ry * 1.3); ctx.lineTo(x + rx * 1.3, y - ry * 1.2); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = r > 20 ? 0.6 : 0.5; ctx.strokeStyle = tone.ink; ctx.lineWidth = lw * 0.55; ctx.beginPath();
  for (let t = -r; t < r * 1.4; t += Math.max(2, r > 20 ? 4 * lw : r * 0.22)) { ctx.moveTo(x + t, y + ry * 1.1); ctx.lineTo(x + t + ry * 0.9, y + ry * 0.1); }
  ctx.stroke(); ctx.globalAlpha = 1;
  // the ridge between the faces
  ctx.strokeStyle = tone.ink; ctx.globalAlpha = 0.55; ctx.lineWidth = lw * 0.7; ctx.beginPath();
  ctx.moveTo(fx + (R() - 0.5) * rx * 0.3, y - ry * 1.1); ctx.lineTo(fx, fy); ctx.lineTo(x - rx * 0.9, y + ry * 0.5); ctx.stroke();
  // a crack, now and then
  if (R() < 0.45) { const cx = x + (R() - 0.5) * rx, cy = y - ry; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + (R() - 0.5) * rx * 0.4, cy + ry * 0.5); ctx.lineTo(cx + (R() - 0.3) * rx * 0.5, cy + ry * 0.9); ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.restore();
  ctx.strokeStyle = tone.ink; ctx.lineWidth = lw; shape(); ctx.stroke();
  // heavier along the underside
  ctx.lineWidth = lw * 1.8; ctx.save(); ctx.beginPath(); ctx.rect(x - r * 2, y + ry * 0.15, r * 4, r * 2); ctx.clip(); shape(); ctx.stroke(); ctx.restore();
  ctx.restore();
}

/** A boulder or outcrop behind the stage, painted once into its own canvas: two or three stones heaped together. */
const outcrops = new Map<string, HTMLCanvasElement>();
export function outcropSprite(theme: Theme, k: number, seed: number): HTMLCanvasElement {
  const key = `${theme}|${k.toFixed(2)}|${seed}`;
  let c = outcrops.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = Math.ceil(150 * k + 20); c.height = Math.ceil(100 * k + 14);
  const g = c.getContext('2d');
  if (g) {
    const R = rng(seed), tone = stoneTone(theme), foot = c.height - 4, cx = c.width / 2;
    const n = 2 + Math.floor(R() * 2);
    const stones = Array.from({ length: n }, (_, i) => {
      const big = i === 0, rx = (big ? 52 : 26 + R() * 18) * k, ry = (big ? 44 : 20 + R() * 12) * k;
      return { x: cx + (big ? (R() - 0.5) * 12 * k : (i % 2 ? 1 : -1) * (40 + R() * 16) * k), y: foot - ry * 0.85, rx, ry, rot: (R() - 0.5) * 0.4, s: Math.floor(R() * 1e6) };
    });
    // the big one at the back, the smaller ones in front of it
    for (const s of stones) stoneInk(g, s.x, s.y, s.rx, s.ry, s.rot, s.s, tone, 1.5 * Math.max(0.8, k));
    // tufts of grass at its foot
    g.strokeStyle = tone.ink; g.lineWidth = 1; g.lineCap = 'round'; g.beginPath();
    for (let i = 0; i < 6; i++) { const tx = cx + (R() - 0.5) * 120 * k, h = (6 + R() * 8) * k; g.moveTo(tx, foot); g.lineTo(tx - 2, foot - h); g.moveTo(tx + 2, foot); g.lineTo(tx + 4, foot - h * 0.8); }
    g.stroke();
    g.clearRect(0, foot, c.width, c.height - foot);
  }
  outcrops.set(key, c);
  return c;
}

/** A stone close to the eye along the bottom of the screen: its top above the edge, dark, with a lit rim. */
export function nearStone(ctx: C, x: number, H: number, rx: number, ry: number, seed: number) {
  const R = rng(seed), pts = outline(R, x, H + ry * 0.25, rx, ry, (R() - 0.5) * 0.3);
  ctx.fillStyle = 'rgba(46,36,26,0.62)'; trace(ctx, pts); ctx.fill();
  ctx.save(); trace(ctx, pts); ctx.clip();
  ctx.strokeStyle = 'rgba(236,224,200,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x - rx * 0.15, H + ry * 0.35, rx * 0.95, ry, 0, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
  ctx.strokeStyle = 'rgba(20,14,8,0.35)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let t = 0; t < rx; t += 3) { ctx.moveTo(x + t, H); ctx.lineTo(x + t + ry * 0.5, H - ry * 0.6); }
  ctx.stroke(); ctx.restore();
}
