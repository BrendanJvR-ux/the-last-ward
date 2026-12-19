// Background life, chapter by chapter: what drifts in the air (pollen, fireflies, falling leaves, dust, spray,
// salt glints, embers), fog banks between the far hills and the middle distance, a row of near silhouettes just
// behind the stage, and a fringe of grass, fern, reed or stone along the very bottom of the screen.
//
// The budget: at most 28 motes, 4 fog banks and one painted strip; everything is worked out from the time and the
// camera (nothing is stored per frame), drawn only on screen, and never over the play: the fringe keeps below every
// walkable surface in view, the silhouettes sit behind the stage, and nothing here has a flat top to mistake for a
// ledge. "Background life" in Controls turns it down (Less halves the motes; Off stills it all).
import { rng } from '../ink';
import type { Theme, World } from './world';
import { blade, grassTone } from './grass';
import { canopy, CANOPY_TONES, type CanopyTone } from './scenery';
import { outcropSprite, nearStone } from './rocks';

type C = CanvasRenderingContext2D;
export type Mote = 'pollen' | 'firefly' | 'leaf' | 'dust' | 'spray' | 'salt' | 'ember';
type Near = 'bush' | 'trunk' | 'reed' | 'rock' | 'pillar' | 'vine';
type Fringe = 'grass' | 'fern' | 'reed' | 'stone';

interface Life {
  motes: Mote[];
  /** Fog colour (r,g,b) and how thick, or none. */
  fog: [number, number, number, number] | null;
  near: Near | null;
  /** Colour of the near silhouettes. */
  ink: string;
  fringe: Fringe | null;
  /** Small flocks crossing the sky (the open downs and the green already have their own). */
  birds: boolean;
}

const LIFE: Record<Theme, Life> = {
  downs: { motes: [], fog: [244, 236, 220, 0.18], near: 'bush', ink: '96,80,58', fringe: 'grass', birds: false },
  green: { motes: ['pollen'], fog: [244, 236, 220, 0.14], near: 'bush', ink: '96,80,58', fringe: 'grass', birds: false },
  fields: { motes: ['pollen'], fog: [244, 236, 220, 0.16], near: 'bush', ink: '96,80,58', fringe: 'grass', birds: true },
  vines: { motes: ['pollen'], fog: [246, 230, 206, 0.16], near: 'vine', ink: '104,78,60', fringe: 'grass', birds: false },
  cape: { motes: ['spray'], fog: [236, 240, 244, 0.2], near: 'rock', ink: '92,84,76', fringe: 'grass', birds: false },
  wood: { motes: ['leaf', 'firefly'], fog: [214, 222, 204, 0.22], near: 'trunk', ink: '70,58,46', fringe: 'fern', birds: false },
  cave: { motes: ['dust'], fog: [70, 58, 46, 0.25], near: 'pillar', ink: '40,32,26', fringe: 'stone', birds: false },
  barrows: { motes: ['firefly'], fog: [176, 186, 206, 0.24], near: 'rock', ink: '60,62,74', fringe: 'grass', birds: false },
  vlei: { motes: ['pollen', 'firefly'], fog: [224, 232, 236, 0.3], near: 'reed', ink: '78,82,70', fringe: 'reed', birds: true },
  house: { motes: ['dust'], fog: null, near: 'pillar', ink: '80,66,52', fringe: null, birds: false },
  pans: { motes: ['salt'], fog: [250, 244, 232, 0.22], near: 'rock', ink: '120,104,86', fringe: 'stone', birds: true },
  pass: { motes: ['dust'], fog: [232, 226, 214, 0.2], near: 'rock', ink: '96,84,72', fringe: 'stone', birds: true },
  light: { motes: ['ember', 'spray'], fog: [210, 218, 228, 0.26], near: 'rock', ink: '70,72,80', fringe: 'grass', birds: false },
  gorge: { motes: ['spray', 'dust'], fog: [226, 232, 230, 0.24], near: 'rock', ink: '88,80,70', fringe: 'fern', birds: true },
  ward: { motes: ['pollen'], fog: [236, 228, 214, 0.16], near: 'pillar', ink: '90,74,58', fringe: 'grass', birds: true },
  keep: { motes: ['ember', 'dust'], fog: [90, 74, 60, 0.22], near: 'pillar', ink: '50,40,32', fringe: 'stone', birds: false },
  lane: { motes: ['dust'], fog: [232, 224, 210, 0.16], near: 'pillar', ink: '90,74,58', fringe: 'stone', birds: false },
};
export const lifeOf = (theme: Theme) => LIFE[theme];
export const NEAR_K = 0.72;

/** The near silhouettes, painted once into a strip scrolled at NEAR_K: soft, low, never flat-topped. */
export function paintNear(ctx: C, wd: number, h: number, theme: Theme) {
  const L = LIFE[theme];
  if (!L.near) return;
  const R = rng(29), base = 650;
  ctx.fillStyle = `rgba(${L.ink},0.16)`; ctx.strokeStyle = `rgba(${L.ink},0.22)`; ctx.lineWidth = 1;
  for (let x = 40 + R() * 80; x < wd; x += 150 + R() * 230) {
    const k = 0.7 + R() * 0.7;
    ctx.beginPath();
    switch (L.near) {
      case 'bush': { // a hedge-bush in leaf: inked clumps, painted whole and then faded with the distance
        const b = bushSprite(theme, k, Math.round(x));
        ctx.save(); ctx.globalAlpha = 0.72; ctx.drawImage(b, x - b.width / 2, base - b.height + 6 * k); ctx.restore();
        break;
      }
      case 'trunk': { // a tall trunk going up out of sight, with a root flare
        const tw = 34 * k;
        ctx.moveTo(x - tw, base); ctx.quadraticCurveTo(x - tw * 0.5, base - 40, x - tw * 0.45, -20); ctx.lineTo(x + tw * 0.45, -20);
        ctx.quadraticCurveTo(x + tw * 0.5, base - 40, x + tw, base); ctx.closePath(); ctx.fill();
        break;
      }
      case 'reed': // a clump of reeds with heads
        for (let i = 0; i < 9; i++) { const rx = x + (i - 4) * 7 * k, top = base - (70 + R() * 70) * k; ctx.moveTo(rx, base); ctx.quadraticCurveTo(rx + 4, (base + top) / 2, rx + (R() - 0.5) * 16, top); }
        ctx.stroke();
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x + (i - 1) * 14 * k, base - (110 + i * 18) * k, 3, 10 * k, 0.1, 0, Math.PI * 2); ctx.fill(); }
        break;
      case 'rock': { // a boulder or outcrop in ink, painted whole and then faded with the distance
        const o = outcropSprite(theme, k, Math.round(x));
        ctx.save(); ctx.globalAlpha = 0.78; ctx.drawImage(o, x - o.width / 2, base - o.height + 6 * k); ctx.restore();
        break;
      }
      case 'pillar': { // a broken column or chimney stack, its top ragged
        const pw = 26 * k, top = base - (120 + R() * 140) * k;
        ctx.moveTo(x - pw, base); ctx.lineTo(x - pw, top + 10); ctx.lineTo(x - pw * 0.3, top); ctx.lineTo(x + pw * 0.2, top + 14); ctx.lineTo(x + pw, top + 4); ctx.lineTo(x + pw, base); ctx.closePath(); ctx.fill();
        break;
      }
      case 'vine': // a vine-stock on its post, leafy
        ctx.moveTo(x, base); ctx.lineTo(x + 2, base - 90 * k); ctx.stroke();
        for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(x + (i - 2) * 16 * k, base - (70 + (i % 2) * 18) * k, 16 * k, 12 * k, 0, 0, Math.PI * 2); ctx.fill(); }
        break;
    }
  }
  void h;
}

/** Fog banks drifting between the far hills and the middle distance. */
export function drawHaze(ctx: C, theme: Theme, camX: number, camY: number, t: number, W: number, life: number) {
  const F = LIFE[theme].fog;
  if (!F) return;
  const [r, g, b, a] = F, SPAN = W + 900;
  for (let i = 0; i < 4; i++) {
    const drift = life ? t * (4 + i * 1.5) : 0;
    const x = (((i * 610 + drift) - camX * 0.32) % SPAN + SPAN) % SPAN - 450, y = 430 + (i % 2) * 70 - camY * 0.4;
    const gr = ctx.createRadialGradient(x, y, 10, x, y, 260);
    gr.addColorStop(0, `rgba(${r},${g},${b},${a})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(x, y, 420, 70, 0, 0, Math.PI * 2); ctx.fill();
  }
}

/** What drifts in the air, in screen space over the stage. */
export function drawMotes(ctx: C, theme: Theme, camX: number, camY: number, t: number, W: number, H: number, life: number, night = false) {
  const kinds: Mote[] = night ? ['firefly', ...LIFE[theme].motes.filter((m) => m !== 'firefly')] : LIFE[theme].motes;
  if (!kinds.length || life === 0) return;
  const per = Math.round((28 / kinds.length) * life);
  ctx.save();
  kinds.forEach((kind, j) => {
    for (let i = 0; i < per; i++) {
      const s = i * 7.31 + j * 91.7, u = (Math.sin(s * 12.9898) * 43758.5453) % 1, v = (Math.sin(s * 78.233) * 12345.678) % 1;
      const ru = Math.abs(u), rv = Math.abs(v), SPAN = W + 120;
      const wrap = (x: number) => ((x % SPAN) + SPAN) % SPAN - 60;
      switch (kind) {
        case 'pollen': {
          const x = wrap(ru * SPAN + t * (6 + rv * 10) - camX * 0.9), y = 80 + rv * (H - 160) + Math.sin(t * 0.6 + s) * 16 - camY * 0.2;
          ctx.fillStyle = 'rgba(236,206,120,0.55)'; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'firefly': {
          const x = wrap(ru * SPAN + Math.sin(t * 0.4 + s) * 40 - camX * 0.95), y = H * 0.35 + rv * H * 0.5 + Math.cos(t * 0.5 + s * 1.7) * 22 - camY * 0.3;
          const glow = Math.max(0, Math.sin(t * 1.2 + s * 2.1)) ** 2;
          if (glow < 0.05) break;
          ctx.fillStyle = `rgba(244,224,138,${0.18 * glow})`; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = `rgba(255,240,170,${0.9 * glow})`; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'leaf': {
          const fall = t * (18 + rv * 16), y = ((rv * (H + 80) + fall) % (H + 80)) - 40;
          const x = wrap(ru * SPAN + Math.sin(t * 1.1 + s) * 30 + fall * 0.3 - camX * 1.05);
          ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 2 + s) * 1.2);
          ctx.fillStyle = 'rgba(138,122,58,0.5)'; ctx.beginPath(); ctx.ellipse(0, 0, 4, 1.8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          break;
        }
        case 'dust': {
          const x = wrap(ru * SPAN + t * 3 - camX * 0.9), y = 60 + rv * (H - 120) + Math.sin(t * 0.3 + s) * 10 - camY * 0.2;
          ctx.fillStyle = `rgba(240,228,204,${0.25 + 0.2 * Math.sin(t + s)})`; ctx.beginPath(); ctx.arc(x, y, 1, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'spray': {
          const x = wrap(ru * SPAN - t * (40 + rv * 50) - camX * 1.1), y = 60 + rv * H * 0.6 + Math.sin(t * 2 + s) * 6 - camY * 0.2;
          ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 5, y + 1); ctx.stroke();
          break;
        }
        case 'salt': {
          const tw = Math.max(0, Math.sin(t * 2.3 + s * 3)) ** 8;
          if (tw < 0.1) break;
          const x = wrap(ru * SPAN - camX * 0.95), y = H * 0.5 + rv * H * 0.45 - camY * 0.3;
          ctx.strokeStyle = `rgba(255,255,255,${0.8 * tw})`; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y); ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3); ctx.stroke();
          break;
        }
        case 'ember': {
          const rise = t * (14 + rv * 20), y = H - ((rv * (H + 40) + rise) % (H + 40)) + 20;
          const x = wrap(ru * SPAN + Math.sin(t * 1.4 + s) * 14 - camX * 0.95);
          ctx.fillStyle = `rgba(232,130,60,${0.5 * (y / H)})`; ctx.beginPath(); ctx.arc(x, y, 1.2, 0, Math.PI * 2); ctx.fill();
          break;
        }
      }
    }
  });
  ctx.restore();
}

/**
 * The fringe along the very bottom of the screen, a little faster than the stage. It is kept below every walkable
 * surface in view, so it never hides the play; when the ground is near the bottom, it is not drawn.
 */
export function drawFringe(ctx: C, w: World, camX: number, camY: number, t: number, W: number, H: number, life: number) {
  const kind = LIFE[w.theme].fringe;
  if (!kind) return;
  let lowest = -Infinity;
  for (const s of w.solids) if (s.kind === 'ground' && s.x < camX + W && s.x + s.w > camX && s.y < 900) lowest = Math.max(lowest, s.y - camY);
  const top = Math.max(H - 34, lowest + 26);
  if (top >= H - 6) return;
  const k = 1.25, step = kind === 'stone' ? 26 : 9, start = Math.floor((camX * k) / step) * step;
  ctx.save();
  ctx.fillStyle = 'rgba(46,36,26,0.55)'; ctx.strokeStyle = 'rgba(46,36,26,0.6)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const g0 = grassTone(w.theme), grass = { dark: mix(g0.dark, 0.55) };
  if (kind === 'grass') { ctx.strokeStyle = 'rgba(40,30,20,0.75)'; ctx.lineWidth = 1.1; }
  for (let wx = start; wx < camX * k + W + step; wx += step) {
    const x = wx - camX * k, hsh = Math.abs(Math.sin(wx * 0.0173) * 1000) % 1, hgt = (H - top) * (0.6 + hsh * 0.6);
    const sway = life ? Math.sin(t * 1.3 + wx * 0.05) * 3 * life : 0;
    ctx.beginPath();
    if (kind === 'grass') {
      // a clump of broad blades in shadow, close to the eye, and now and then a stalk gone to seed
      if (hsh < 0.3) continue;
      ctx.fillStyle = grass.dark; ctx.beginPath();
      for (let i = 0; i < 3; i++) { const sp = i - 1; blade(ctx, x + sp * 4, H + 2, hgt * (1 - Math.abs(sp) * 0.25), sway + sp * 7 + (hsh - 0.5) * 8, 6); }
      ctx.fill(); ctx.stroke();
      if (hsh > 0.965) { ctx.beginPath(); ctx.moveTo(x, H + 2); ctx.quadraticCurveTo(x + sway * 0.3, H - hgt * 0.8, x + sway + 6, H - hgt * 1.35); ctx.stroke(); for (let g = 0; g < 4; g++) { ctx.beginPath(); ctx.ellipse(x + sway + 6 - g * 1.4 + (g % 2 ? 2.5 : -2.5), H - hgt * (1.35 - g * 0.09), 2.2, 4, g % 2 ? 0.5 : -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } }
      continue;
    }
    else if (kind === 'reed') { ctx.moveTo(x, H + 2); ctx.lineTo(x + sway, H - hgt * 0.95); ctx.stroke(); if (hsh > 0.8) { ctx.beginPath(); ctx.ellipse(x + sway, H - hgt * 0.95, 2, 6, 0, 0, Math.PI * 2); ctx.fill(); } }
    else if (kind === 'fern') { ctx.moveTo(x, H + 2); ctx.quadraticCurveTo(x + 6, H - hgt, x + 14 + sway, H - hgt * 0.8); ctx.stroke(); for (let f = 0.3; f < 1; f += 0.2) { const fx = x + 14 * f + sway * f, fy = H - hgt * f * 0.95; ctx.beginPath(); ctx.ellipse(fx, fy - 2, 4, 1.6, -0.6, 0, Math.PI * 2); ctx.fill(); } }
    else nearStone(ctx, x, H, 11 + hsh * 10, 7 + hsh * 6, Math.round(wx));
  }
  ctx.restore();
}

/** Loose flocks of small birds crossing the sky. */
export function drawFlocks(ctx: C, camX: number, t: number, W: number, flocks = 2) {
  const SPAN = W + 400;
  ctx.save(); ctx.strokeStyle = 'rgba(58,34,18,0.5)'; ctx.lineWidth = 1; ctx.lineCap = 'round';
  for (let f = 0; f < flocks; f++) {
    const fx = (((f * 640 + t * (16 + f * 7)) - camX * 0.25) % SPAN + SPAN) % SPAN - 200, fy = 110 + f * 70 + Math.sin(t * 0.3 + f) * 14;
    for (let b = 0; b < 4 + f; b++) {
      const bx = fx - b * 16 - (b % 2) * 6, by = fy + (b % 3) * 9 + Math.sin(t * 2 + b) * 2, flap = Math.sin(t * 9 + b * 1.7) * 2.2, s = 3.2;
      ctx.beginPath(); ctx.moveTo(bx - s, by - flap); ctx.quadraticCurveTo(bx - s * 0.4, by - 1, bx, by); ctx.quadraticCurveTo(bx + s * 0.4, by - 1, bx + s, by - flap); ctx.stroke();
    }
  }
  ctx.restore();
}

/** A colour darkened toward ink: f of the way from black (so the near grass reads as in shadow). */
function mix(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgba(${Math.round(r * f)},${Math.round(g * f)},${Math.round(b * f)},0.92)`;
}

/** Hedge-bush colours: a little cooler and darker than a tree's crown, as they stand in the trees' shade. */
const BUSH: Partial<Record<Theme, CanopyTone>> = {
  downs: { dark: '#6f7048', mid: '#8a8a5c', lit: '#a8a678', ink: 'rgba(42,32,20,0.85)' },
  green: { dark: '#6b7046', mid: '#878c5c', lit: '#a6a878', ink: 'rgba(42,32,20,0.85)' },
  fields: { dark: '#7a7444', mid: '#958d58', lit: '#b3a870', ink: 'rgba(48,36,20,0.85)' },
};
/** A hedge-bush painted once into its own canvas: a low mound of leaf clumps on its own dark foot, with a few twigs. */
function bushSprite(theme: Theme, k: number, seed: number): HTMLCanvasElement {
  const rx = 70 * k, ry = 46 * k, c = document.createElement('canvas');
  c.width = Math.ceil(rx * 2 + 30); c.height = Math.ceil(ry * 2 + 24);
  const g = c.getContext('2d');
  if (!g) return c;
  const tone = BUSH[theme] ?? CANOPY_TONES.green, cx = c.width / 2, foot = c.height - 4;
  // the shadowed foot, where the leaves meet the ground
  g.fillStyle = tone.dark; g.beginPath(); g.ellipse(cx, foot - ry * 0.35, rx * 0.95, ry * 0.45, 0, 0, Math.PI * 2); g.fill();
  canopy(g, cx, foot - ry, rx, ry, seed * 7 + 11, tone, { k: Math.max(0.7, k * 0.85) });
  // a few bare twigs poking out of the top
  const R = rng(seed); g.strokeStyle = tone.ink; g.lineWidth = 1; g.lineCap = 'round'; g.beginPath();
  for (let i = 0; i < 3; i++) { const tx = cx + (R() - 0.5) * rx, ty = foot - ry * 1.75 - R() * 4; g.moveTo(tx, ty + 8); g.lineTo(tx + (R() - 0.5) * 8, ty - 4 - R() * 6); }
  g.stroke();
  // blossom here and there: hawthorn-white on the downs and the green, yellow in the fields
  g.fillStyle = theme === 'fields' ? '#e2c040' : '#f2ead6'; g.strokeStyle = tone.ink; g.lineWidth = 0.6;
  for (let i = 0; i < 5 + Math.floor(R() * 5); i++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * 0.8, bx = cx + Math.cos(a) * rx * d, by = foot - ry + Math.sin(a) * ry * d * 0.8 - ry * 0.2, r = 1.8 + R() * 1.2;
    g.beginPath(); g.arc(bx, by, r, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  // and keep the bottom flat, below the ground line
  g.clearRect(0, foot, c.width, c.height - foot);
  return c;
}
