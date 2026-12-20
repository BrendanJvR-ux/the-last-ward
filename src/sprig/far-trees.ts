// Trees in the background, in pen and ink: the small trees across the fields of the downs and the green, the tall
// trunks fading into the haze of the Old Wood, the oaks and cypresses of the winelands, and the Cape's stone pines and
// silver trees. Each is painted whole into its own small canvas and then laid down faded with the distance, so its
// leaves and boughs never show through one another. Each has its own random seed: it never disturbs what is painted
// after it.
import { rng } from '../ink';
import { trunkInk, boughsInk, type BarkTone } from './sky';
import { canopy, type CanopyTone } from './scenery';

type C = CanvasRenderingContext2D;

const sprites = new Map<string, HTMLCanvasElement>();
function sprite(key: string, w: number, h: number, paint: (ctx: C) => void): HTMLCanvasElement {
  let c = sprites.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    paint(c.getContext('2d')!);
    sprites.set(key, c);
  }
  return c;
}
/** Lays a sprite down with its foot at (x, g), faded. */
function lay(ctx: C, c: HTMLCanvasElement, x: number, g: number, footY: number, alpha: number) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.drawImage(c, Math.round(x - c.width / 2), Math.round(g - footY)); ctx.restore();
}

// ── a small tree across the fields ──────────────────────────────────────────

/** Bark seen from far off: paler, the ink softened. */
const FAR_BARK: BarkTone = { body: '#cdbd9c', lit: '#e2d6b8', shade: 'rgba(84,62,40,0.4)', ink: 'rgba(58,34,18,0.78)' };

/**
 * A tree standing in the fields at (x, g), k its size: a short trunk with a root flare, three boughs forking up into a
 * round crown of leaf clumps lit from the upper left, and its shadow on the grass.
 */
export function fieldTree(ctx: C, x: number, g: number, k: number, tone: CanopyTone, alpha: number) {
  const q = Math.round(k * 20) / 20, seed = Math.round(x * 3 + g);
  const W = 120 * q, H = 110 * q, fx = W / 2, fg = H - 6 * q;
  const c = sprite(`field:${q}:${seed}:${tone.mid}`, W, H, (s) => {
    const R = rng(seed), lean = (R() - 0.5) * 4 * q, fy = fg - 34 * q;
    // its shadow on the grass
    s.fillStyle = 'rgba(70,58,38,0.22)'; s.beginPath(); s.ellipse(fx + 8 * q, fg + 1, 30 * q, 4 * q, 0, 0, Math.PI * 2); s.fill();
    boughsInk(s, fx + lean, fy, [-0.7, -0.05, 0.62], 30 * q, 4.4 * q, seed + 1, 0.45, FAR_BARK);
    trunkInk(s, fx, fg, fy - 2 * q, 9 * q, 5 * q, seed + 2, 0.45, FAR_BARK);
    canopy(s, fx + lean, fg - 64 * q, 42 * q, 30 * q, seed + 3, tone, { k: 0.55 * q, line: 0.85, detail: 0.8 });
  });
  lay(ctx, c, x, g, fg, alpha);
}

// ── the Old Wood: tall trunks going up out of sight into the haze ───────────

export interface HazeTone { body: string; lit: string; shade: string; ink: string }
export const WOOD_FAR: HazeTone = { body: '#867559', lit: '#b3a582', shade: 'rgba(40,30,20,0.5)', ink: 'rgba(40,30,20,0.8)' };
export const WOOD_MID: HazeTone = { body: '#6a5640', lit: '#9a8766', shade: 'rgba(28,20,12,0.6)', ink: 'rgba(28,20,12,0.9)' };

/**
 * A trunk going up out of sight, tw wide at the top and wider at its foot, from the top of the strip down to h: light
 * down its left side, shade and cross-hatching down its right, long wavering ridges of bark, a knot or a broken-off
 * stub, and (if flare) roots spreading at its foot on the ground at g.
 */
export function hazeTrunk(ctx: C, x: number, tw: number, h: number, seed: number, tone: HazeTone, alpha: number, o: { flare?: number; g?: number; k?: number } = {}) {
  const k = o.k ?? 1, flare = o.flare ?? 0, g = o.g ?? h;
  const wB = tw * (1.12 + flare * 0.5), pad = Math.ceil(wB * (0.5 + flare) + 30 * k);
  const W = Math.ceil(wB + pad * 2), cx = W / 2 + (tw * 0.0);
  const c = sprite(`haze:${Math.round(tw)}:${h}:${seed}:${tone.body}:${flare}:${g}`, W, h + 4, (s) => {
    const R = rng(seed);
    const half = (y: number) => { const f = y / g; return tw / 2 + (wB / 2 - tw / 2) * f * f; };
    const wob = (y: number, side: number) => Math.sin(y * 0.013 + seed * 0.7 + side) * tw * 0.05;
    const shape = () => {
      s.beginPath(); s.moveTo(cx - tw / 2, -4);
      for (let y = 0; y <= g - (flare ? wB * 0.6 : 0); y += 16) s.lineTo(cx - half(y) + wob(y, 0), y);
      if (flare) {
        const yb = g - wB * 0.6;
        s.quadraticCurveTo(cx - wB / 2 - wB * flare * 0.25, g - wB * 0.12, cx - wB / 2 - wB * flare, g + 2);
        s.lineTo(cx + wB / 2 + wB * flare, g + 2);
        s.quadraticCurveTo(cx + wB / 2 + wB * flare * 0.25, g - wB * 0.12, cx + half(yb) + wob(yb, 2), yb);
        for (let y = yb; y >= 0; y -= 16) s.lineTo(cx + half(y) + wob(y, 2), y);
      } else {
        s.lineTo(cx - wB / 2, h + 4); s.lineTo(cx + wB / 2, h + 4);
        for (let y = g; y >= 0; y -= 16) s.lineTo(cx + half(y) + wob(y, 2), y);
      }
      s.lineTo(cx + tw / 2, -4); s.closePath();
    };
    s.lineCap = 'round'; s.lineJoin = 'round';
    // a stub where a bough broke off long ago, behind the trunk
    if (R() < 0.6) {
      const sy = h * (0.2 + R() * 0.45), side = R() < 0.5 ? -1 : 1, L = tw * (0.5 + R() * 0.5), sw = tw * 0.22;
      const bx = cx + side * half(sy) * 0.6, ex = bx + side * L, ey = sy - L * 0.55;
      s.strokeStyle = tone.ink; s.lineWidth = sw + 2 * k; s.beginPath(); s.moveTo(bx, sy); s.quadraticCurveTo(bx + side * L * 0.6, sy - L * 0.1, ex, ey); s.stroke();
      s.strokeStyle = tone.body; s.lineWidth = sw; s.beginPath(); s.moveTo(bx, sy); s.quadraticCurveTo(bx + side * L * 0.6, sy - L * 0.1, ex, ey); s.stroke();
      s.fillStyle = tone.lit; s.strokeStyle = tone.ink; s.lineWidth = 0.9 * k; s.beginPath(); s.ellipse(ex, ey, sw * 0.5, sw * 0.32, -side * 0.6, 0, Math.PI * 2); s.fill(); s.stroke();
    }
    s.fillStyle = tone.body; shape(); s.fill();
    s.save(); shape(); s.clip();
    const lg = s.createLinearGradient(cx - wB / 2, 0, cx + wB / 2, 0);
    lg.addColorStop(0, tone.lit); lg.addColorStop(0.3, 'rgba(0,0,0,0)'); lg.addColorStop(0.62, 'rgba(0,0,0,0)'); lg.addColorStop(1, tone.shade);
    s.fillStyle = lg; s.fillRect(0, 0, W, h + 4);
    // bark: long ridges, wavering and broken, closer and darker on the shaded side
    const ridges = Math.max(4, Math.round(tw / (6 * k)));
    for (let i = 0; i < ridges; i++) {
      const u = (i + 0.5) / ridges - 0.5;
      s.strokeStyle = tone.ink; s.globalAlpha = 0.18 + Math.max(0, u) * 0.6; s.lineWidth = (0.6 + Math.max(0, u) * 0.7) * k;
      s.beginPath();
      let y = -4, on = false;
      while (y < h + 4) {
        const px = cx + u * 2 * half(y) * 0.92 + wob(y, u) * 0.5 + Math.sin(y * 0.04 + i * 2.1) * 1.3 * k;
        if (!on) { s.moveTo(px, y); on = true; } else s.lineTo(px, y);
        y += 7 * k;
        if (R() < 0.05) { y += (8 + R() * 22) * k; on = false; }
      }
      s.stroke();
    }
    // cross-hatching down the shaded side
    s.globalAlpha = 0.24; s.lineWidth = 0.5 * k; s.beginPath();
    for (let y = -4; y < h + 4; y += 3.4 * k) { const hw = half(y); s.moveTo(cx + hw * 0.42, y); s.lineTo(cx + hw * 1.05, y - hw * 0.3); }
    s.stroke(); s.globalAlpha = 1;
    // a knot or two
    for (let i = 0; i < 1 + Math.floor(R() * 2); i++) {
      const ky = h * (0.15 + R() * 0.65), hw = half(ky), kx = cx + (R() - 0.6) * hw * 0.8, kr = hw * (0.12 + R() * 0.08);
      s.strokeStyle = tone.ink; s.lineWidth = 0.8 * k;
      s.beginPath(); s.ellipse(kx, ky, kr * 1.4, kr * 2.2, 0, 0, Math.PI * 2); s.stroke();
      s.fillStyle = tone.ink; s.globalAlpha = 0.7; s.beginPath(); s.ellipse(kx, ky, kr * 0.45, kr * 0.9, 0, 0, Math.PI * 2); s.fill(); s.globalAlpha = 1;
    }
    // roots' own lines at the foot
    if (flare) {
      s.strokeStyle = tone.ink; s.globalAlpha = 0.55; s.lineWidth = 0.9 * k; s.beginPath();
      for (const f of [-0.75, -0.3, 0.25, 0.7]) { const fx = cx + f * (wB + wB * flare * 1.6); s.moveTo(fx, g); s.quadraticCurveTo(fx + (cx - fx) * 0.35, g - wB * 0.3, cx + (fx - cx) * 0.4, g - wB * 0.75); }
      s.stroke(); s.globalAlpha = 1;
    }
    s.restore();
    s.strokeStyle = tone.ink; s.lineWidth = 1.4 * k; shape(); s.stroke();
  });
  ctx.save(); ctx.globalAlpha *= alpha; ctx.drawImage(c, Math.round(x - cx), 0); ctx.restore();
}

// ── the winelands: oaks and cypresses ───────────────────────────────────────

const OAK: CanopyTone = { dark: '#6b7148', mid: '#86895c', lit: '#a6a578', ink: 'rgba(42,34,18,0.8)' };
const VALE_BARK: BarkTone = { body: '#b9a684', lit: '#d4c4a0', shade: 'rgba(70,50,30,0.42)', ink: 'rgba(52,32,16,0.8)' };

/** An old oak in the valley, its foot at (x, g): a stout trunk forking into boughs, under a broad crown. */
export function valeOak(ctx: C, x: number, g: number, k: number, alpha: number) {
  const q = Math.round(k * 20) / 20, seed = Math.round(x * 5 + g);
  const W = 150 * q, H = 150 * q, fx = W / 2, fg = H - 6 * q;
  const c = sprite(`oak:${q}:${seed}`, W, H, (s) => {
    const R = rng(seed), lean = (R() - 0.5) * 8 * q, fy = fg - 40 * q;
    s.fillStyle = 'rgba(60,56,34,0.25)'; s.beginPath(); s.ellipse(fx + 10 * q, fg + 1, 46 * q, 5 * q, 0, 0, Math.PI * 2); s.fill();
    boughsInk(s, fx + lean, fy, [-0.95, -0.35, 0.25, 0.85], 40 * q, 7 * q, seed + 1, 0.5, VALE_BARK);
    trunkInk(s, fx, fg, fy - 2 * q, 14 * q, 8 * q, seed + 2, 0.5, VALE_BARK);
    canopy(s, fx + lean, fg - 82 * q, 62 * q, 40 * q, seed + 3, OAK, { k: 0.6 * q, line: 0.85, detail: 0.85 });
  });
  lay(ctx, c, x, g, fg, alpha);
}

/** A cypress: a tall dark flame of leaves on the slope, lit down its left side and inked in upward strokes. */
export function cypressInk(ctx: C, x: number, g: number, k: number, alpha: number) {
  const q = Math.round(k * 20) / 20, seed = Math.round(x * 7 + g);
  const W = 40 * q, H = 136 * q, fx = W / 2, fg = H - 4 * q;
  const c = sprite(`cyp:${q}:${seed}`, W, H, (s) => {
    const R = rng(seed), top = fg - 124 * q, bw = 13 * q;
    const shape = () => { s.beginPath(); s.moveTo(fx - 2 * q, fg); s.bezierCurveTo(fx - bw * 1.25, fg - 40 * q, fx - bw * 0.7, top + 36 * q, fx, top); s.bezierCurveTo(fx + bw * 0.75, top + 36 * q, fx + bw * 1.25, fg - 40 * q, fx + 2 * q, fg); s.closePath(); };
    s.lineCap = 'round';
    s.fillStyle = '#5d6640'; shape(); s.fill();
    s.save(); shape(); s.clip();
    const lg = s.createLinearGradient(fx - bw, 0, fx + bw, 0);
    lg.addColorStop(0, 'rgba(150,156,108,0.9)'); lg.addColorStop(0.45, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(30,32,16,0.45)');
    s.fillStyle = lg; s.fillRect(0, 0, W, H);
    // tufts of leaves in short upward strokes, darker toward the shaded side
    for (let i = 0; i < 70 * q; i++) {
      const y = top + 6 * q + R() * (fg - top - 8 * q), u = R() * 2 - 1, px = fx + u * bw * 0.9, L = (3 + R() * 4) * q;
      s.strokeStyle = u < -0.2 ? 'rgba(206,206,160,0.55)' : 'rgba(30,32,16,0.5)'; s.lineWidth = 0.7;
      s.beginPath(); s.moveTo(px, y); s.quadraticCurveTo(px + u * 2, y - L * 0.6, px + u * 1.5, y - L); s.stroke();
    }
    s.restore();
    s.strokeStyle = 'rgba(36,30,14,0.8)'; s.lineWidth = 1; shape(); s.stroke();
    s.strokeStyle = 'rgba(52,32,16,0.8)'; s.lineWidth = 1.6 * q; s.beginPath(); s.moveTo(fx, fg + 3 * q); s.lineTo(fx, fg - 3 * q); s.stroke();
  });
  lay(ctx, c, x, g, fg, alpha);
}

// ── the Cape: stone pines and silver trees ──────────────────────────────────

const PINE: CanopyTone = { dark: '#4f5636', mid: '#646b45', lit: '#83885c', ink: 'rgba(32,30,14,0.82)' };
const PINE_BARK: BarkTone = { body: '#9c7f5e', lit: '#bfa07a', shade: 'rgba(50,30,16,0.5)', ink: 'rgba(48,28,14,0.85)' };
const SILVER: CanopyTone = { dark: '#a8ab98', mid: '#c6c8b6', lit: '#e4e4d6', ink: 'rgba(58,50,34,0.6)' };

/**
 * One lobe of leaves: a scalloped oval about rx by ry, in shade below and lit up and to the left, hatched underneath
 * and inked round its edge.
 */
function lobe(s: C, x: number, y: number, rx: number, ry: number, tone: CanopyTone, k: number, R: () => number) {
  const m = 9 + Math.floor(R() * 4), ph = R();
  const path = (f: number, dx = 0, dy = 0) => {
    const pt = (i: number, g: number) => { const a = ((i + ph) / m) * Math.PI * 2; return [x + dx + Math.cos(a) * rx * f * g, y + dy + Math.sin(a) * ry * f * g]; };
    s.beginPath(); let [px, py] = pt(0, 0.92); s.moveTo(px, py);
    for (let i = 0; i < m; i++) { const [qx, qy] = pt(i + 0.5, 1.1), [nx, ny] = pt(i + 1, 0.92); s.quadraticCurveTo(qx, qy, nx, ny); px = nx; py = ny; }
    s.closePath();
  };
  s.fillStyle = tone.dark; path(1); s.fill();
  s.fillStyle = tone.mid; path(0.78, -rx * 0.1, -ry * 0.2); s.fill();
  s.fillStyle = tone.lit; s.globalAlpha = 0.8; path(0.4, -rx * 0.25, -ry * 0.42); s.fill(); s.globalAlpha = 1;
  s.save(); path(1); s.clip();
  s.strokeStyle = tone.ink; s.globalAlpha = 0.32; s.lineWidth = 0.6 * k; s.beginPath();
  for (let t = -rx; t < rx; t += 2.6 * k) { s.moveTo(x + t, y + ry); s.lineTo(x + t + ry * 0.7, y + ry * 0.1); }
  s.stroke(); s.restore(); s.globalAlpha = 1;
  s.strokeStyle = tone.ink; s.globalAlpha = 0.5; s.lineWidth = 0.7 * k; s.beginPath();
  for (let j = 0; j < 2 + Math.floor(rx / 10); j++) { const lx = x - rx * 0.5 + R() * rx * 0.9, ly = y - ry * 0.4 + R() * ry * 0.6, w = 2.2 * k; s.moveTo(lx - w, ly - w * 0.4); s.quadraticCurveTo(lx, ly + w * 0.5, lx + w, ly - w * 0.4); }
  s.stroke(); s.globalAlpha = 1;
  s.strokeStyle = tone.ink; s.lineWidth = 1.1 * k; path(1); s.stroke();
}

/** A stone pine: a long leaning trunk forking high up into a flat umbrella of needles, its underside in shade. */
export function stonePine(ctx: C, x: number, g: number, k: number, alpha: number) {
  const q = Math.round(k * 20) / 20, seed = Math.round(x * 11 + g);
  const W = 200 * q, H = 120 * q, fx = W / 2 - 6 * q, fg = H - 4 * q;
  const c = sprite(`pine:${q}:${seed}`, W, H, (s) => {
    const R = rng(seed), lean = 6 * q, fy = fg - 62 * q, top = fg - 84 * q, cx = fx + lean;
    boughsInk(s, cx, fy, [-1.05, -0.45, 0.35, 1.0], 30 * q, 4 * q, seed + 1, 0.45, PINE_BARK);
    // the trunk, leaning a little as they do in the wind
    s.save(); s.translate(fx, fg); s.transform(1, 0, -lean / (fg - fy), 1, 0, 0); s.translate(-fx, -fg);
    trunkInk(s, fx, fg, fy - 2 * q, 7 * q, 4.5 * q, seed + 2, 0.45, PINE_BARK);
    s.restore();
    // the umbrella: a broad flat dome of lobes, the back row first, then the front row hanging lower, then a few on top
    const span = 62 * q, lk = 0.6 * q;
    for (const [row, n, dy, ry] of [[0, 6, -4, 10], [1, 7, 5, 11], [2, 4, -12, 9]] as [number, number, number, number][]) {
      for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0 : i / (n - 1) * 2 - 1, wide = row === 2 ? 0.55 : 1;
        const lx = cx + u * span * wide + (R() - 0.5) * 6 * q, ly = top + dy * q + u * u * 7 * q * (row === 2 ? 0 : 1) + (R() - 0.5) * 3 * q;
        lobe(s, lx, ly, (14 + R() * 5) * q, (ry + R() * 3) * q, PINE, lk, R);
      }
    }
  });
  lay(ctx, c, x, g, fg, alpha);
}

/** A silver tree: a slim grey stem under a tall narrow cone of silvery leaves that catch the light. */
export function silverTree(ctx: C, x: number, g: number, k: number, alpha: number) {
  const q = Math.round(k * 20) / 20, seed = Math.round(x * 13 + g);
  const W = 50 * q, H = 116 * q, fx = W / 2, fg = H - 4 * q;
  const c = sprite(`silver:${q}:${seed}`, W, H, (s) => {
    const R = rng(seed);
    s.lineCap = 'round';
    s.strokeStyle = 'rgba(58,40,24,0.8)'; s.lineWidth = 3.2 * q; s.beginPath(); s.moveTo(fx, fg); s.lineTo(fx + 1 * q, fg - 50 * q); s.stroke();
    s.strokeStyle = '#a89a80'; s.lineWidth = 1.7 * q; s.beginPath(); s.moveTo(fx, fg); s.lineTo(fx + 1 * q, fg - 50 * q); s.stroke();
    // lobes stacked into a cone, the lower ones last so they hang in front
    const tiers: [number, number, number][] = [[-100, 0, 7], [-88, -6, 9], [-88, 6, 9], [-74, -9, 11], [-74, 8, 11], [-60, -10, 12], [-60, 9, 12], [-62, 0, 12]];
    for (const [dy, dx, r] of tiers) lobe(s, fx + dx * q, fg + dy * q, r * q, r * 1.15 * q, SILVER, 0.5 * q, R);
  });
  lay(ctx, c, x, g, fg, alpha);
}
