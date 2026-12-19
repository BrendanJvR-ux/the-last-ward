// Grass in pen and ink: tapered blades in clumps, a lit blade over a shadowed one, now and then a seed head.
// Used for the turf painted along the ground, the live blades that part round Sprig, and the near fringe.
import { rng } from '../ink';
import type { Theme } from './world';

type C = CanvasRenderingContext2D;

/** A grass's colours: its lit blades, the shadowed ones behind, and the ink they are drawn in. */
export interface GrassTone { lit: string; dark: string; ink: string }

const TONES: Partial<Record<Theme, GrassTone>> & { downs: GrassTone } = {
  downs: { lit: '#aaa06a', dark: '#7f7a4c', ink: 'rgba(52,40,24,0.85)' },
  green: { lit: '#a7a46a', dark: '#7a7a4a', ink: 'rgba(52,40,24,0.85)' },
  fields: { lit: '#b6a868', dark: '#8a7f4a', ink: 'rgba(56,42,24,0.85)' },
  vines: { lit: '#a4aa6c', dark: '#77804c', ink: 'rgba(56,42,28,0.85)' },
  cape: { lit: '#9fa47a', dark: '#727a56', ink: 'rgba(48,44,36,0.85)' },
  wood: { lit: '#8f8c5c', dark: '#646640', ink: 'rgba(40,32,22,0.85)' },
  barrows: { lit: '#94947e', dark: '#6a6c60', ink: 'rgba(36,36,44,0.85)' },
  vlei: { lit: '#8e9862', dark: '#646e46', ink: 'rgba(40,44,34,0.85)' },
  light: { lit: '#979a86', dark: '#6c7064', ink: 'rgba(40,42,48,0.85)' },
  gorge: { lit: '#a29a6c', dark: '#77704a', ink: 'rgba(52,42,30,0.85)' },
  ward: { lit: '#aaa06a', dark: '#7f7a4c', ink: 'rgba(52,40,24,0.85)' },
};
export const grassTone = (theme: Theme | string): GrassTone => TONES[theme as Theme] ?? TONES.downs;

/** Adds one tapered blade to the current path: from a base bw wide at (x, y) up to its tip, leaning by lean. */
export function blade(ctx: C, x: number, y: number, h: number, lean: number, bw: number) {
  const tx = x + lean, ty = y - h;
  ctx.moveTo(x - bw / 2, y);
  ctx.quadraticCurveTo(x - bw * 0.3 + lean * 0.25, y - h * 0.55, tx, ty);
  ctx.quadraticCurveTo(x + bw * 0.3 + lean * 0.35, y - h * 0.5, x + bw / 2, y);
  ctx.closePath();
}

/** A seed head on a thin stalk: a few small grains up its top third. */
function seedHead(ctx: C, x: number, y: number, h: number, lean: number, tone: GrassTone, k: number) {
  ctx.strokeStyle = tone.ink; ctx.lineWidth = 0.7 * k;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * 0.3, y - h * 0.6, x + lean, y - h); ctx.stroke();
  ctx.fillStyle = tone.lit;
  for (let i = 0; i < 5; i++) {
    const f = 0.68 + i * 0.075, gx = x + lean * f * f, gy = y - h * f, side = i % 2 ? 1 : -1;
    ctx.beginPath(); ctx.ellipse(gx + side * 1.6 * k, gy, 1.5 * k, 2.8 * k, side * 0.5 + lean * 0.02, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

/**
 * Turf along the top edge of ground from x0 to x1 at y: a low fringe of short blades hanging over the edge, clumps of
 * longer blades (the shadowed ones behind, the lit in front), and here and there a stalk gone to seed. Painted once.
 */
export function turf(ctx: C, x0: number, x1: number, y: number, seed: number, tone: GrassTone, k = 1) {
  const R = rng(seed);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // the short fringe, close and even
  ctx.fillStyle = tone.dark; ctx.beginPath();
  for (let x = x0 + 2; x < x1 - 2; x += 2.6 + R() * 2.4) blade(ctx, x, y + 1.5, (2.5 + R() * 3.5) * k, (R() - 0.5) * 3 * k, 2.2 * k);
  ctx.fill();
  ctx.strokeStyle = tone.ink; ctx.globalAlpha = 0.35; ctx.lineWidth = 0.5 * k; ctx.stroke(); ctx.globalAlpha = 1;
  // the clumps
  for (let x = x0 + 6 + R() * 10; x < x1 - 6; x += (12 + R() * 22) * k) {
    const n = 3 + Math.floor(R() * 4), hgt = (9 + R() * 10) * k, lean0 = (R() - 0.5) * 4;
    for (const back of [true, false]) {
      ctx.fillStyle = back ? tone.dark : tone.lit; ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if ((i % 2 === 0) !== back) continue;
        const spread = (i / (n - 1) - 0.5) * 2, h = hgt * (back ? 1 : 0.8) * (0.7 + R() * 0.45);
        blade(ctx, x + spread * 3.5 * k, y + 1, h, (spread * 5 + lean0) * k, (3.2 + R() * 1.4) * k);
      }
      ctx.fill(); ctx.strokeStyle = tone.ink; ctx.lineWidth = 0.6 * k; ctx.globalAlpha = 0.8; ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (R() < 0.16) seedHead(ctx, x + (R() - 0.5) * 6, y + 1, hgt * (1.5 + R() * 0.5), (R() - 0.3) * 7 * k, tone, k);
  }
  ctx.restore();
}
