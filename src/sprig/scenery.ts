// The look of Sprig's world beyond the downs: each area's sky and far country, the village and its people,
// ladders, sails and chests, bramble gates, and the dark of the tunnel and the barrows at night.
import { INK, INK2, PAPER, GOLD, rng, hatch, limbs, proteaHead, enemyInk, figureFill, inkFlame, wizard, goose, windmillBody, windmillSails, type Seg } from '../ink';
import type { World, Theme, Decor, Npc, NpcId, Item, Gate, Rect, Exit } from './world';
import { paintCapeFar, paintCapeMid, proteaBush, hadedaStanding, hadedaFlying } from './cape';
import { waystone } from './bosses';
import { trunkInk, boughsInk } from './sky';
/** A small canvas nobody sees, for drawing that is only wanted for the random numbers it uses. */
let scrapCtx: CanvasRenderingContext2D | null = null;
const scrap = () => (scrapCtx ??= document.createElement('canvas').getContext('2d')!);
import { paintVinesFar, paintVinesMid, vineRow, homestead, casks } from './winelands';
import { CHAPTER_THEMES, paintChapterFar, paintChapterMid, paintChapterDecor, drawToken } from './chapters-art';

type C = CanvasRenderingContext2D;
const RED = '#a3201f', BARK = '#cbb99a';

// ── skies and far country for the other areas ──────────────────────────────

export function paintFarTheme(ctx: C, wd: number, h: number, theme: Theme) {
  const R = rng(17);
  if (theme === 'cape') { paintCapeFar(ctx, wd, h); return; }
  if (theme === 'vines') { paintVinesFar(ctx, wd, h); return; }
  if (CHAPTER_THEMES.has(theme)) { paintChapterFar(ctx, wd, h, theme); return; }
  if (theme === 'cave') {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a2119'); g.addColorStop(1, '#3a2e22');
    ctx.fillStyle = g; ctx.fillRect(0, 0, wd, h);
    ctx.strokeStyle = 'rgba(232,220,192,0.08)'; ctx.lineWidth = 1;
    for (let i = 0; i < 260; i++) { const x = R() * wd, y = R() * h; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8 + R() * 20, y + (R() - 0.5) * 6); ctx.stroke(); }
    return;
  }
  if (theme === 'wood') {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#b9b08c'); g.addColorStop(1, '#8f8466');
    ctx.fillStyle = g; ctx.fillRect(0, 0, wd, h);
    // far trunks in the haze
    for (let x = 0; x < wd; x += 70 + R() * 60) {
      const a = 0.18 + R() * 0.15, tw = 14 + R() * 18;
      ctx.fillStyle = `rgba(80,66,48,${a})`; ctx.beginPath(); ctx.moveTo(x + tw * 0.1, 0); ctx.lineTo(x + tw * 0.9, 0); ctx.lineTo(x + tw + 6, h); ctx.lineTo(x - 6, h); ctx.closePath(); ctx.fill();
      // a few faint ridges of bark, and the lit edge
      ctx.strokeStyle = `rgba(60,48,34,${a * 0.6})`; ctx.lineWidth = 1; ctx.beginPath();
      for (let r = 0.3; r < 0.95; r += 0.3) { ctx.moveTo(x + tw * r, 0); ctx.lineTo(x + tw * r + (r - 0.5) * 8, h); }
      ctx.stroke(); ctx.strokeStyle = `rgba(236,226,196,${a * 0.7})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + tw * 0.1 + 1, 0); ctx.lineTo(x - 5, h); ctx.stroke();
    }
    // light falling through the canopy
    for (let i = 0; i < wd / 300; i++) { const x = R() * wd; const lg = ctx.createLinearGradient(x, 0, x + 80, h); lg.addColorStop(0, 'rgba(250,236,190,0.22)'); lg.addColorStop(1, 'rgba(250,236,190,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 50, 0); ctx.lineTo(x + 180, h); ctx.lineTo(x + 100, h); ctx.closePath(); ctx.fill(); }
    return;
  }
  // the barrows at night: deep blue-grey, stars, a low moon, mounds on the skyline
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2c3346'); g.addColorStop(0.7, '#56586a'); g.addColorStop(1, '#6b6670');
  ctx.fillStyle = g; ctx.fillRect(0, 0, wd, h);
  ctx.fillStyle = 'rgba(240,236,220,0.8)';
  for (let i = 0; i < wd / 18; i++) { ctx.beginPath(); ctx.arc(R() * wd, R() * h * 0.5, R() * 1.4 + 0.3, 0, Math.PI * 2); ctx.fill(); }
  const mx = wd * 0.4, my = 150;
  const mg = ctx.createRadialGradient(mx, my, 10, mx, my, 120); mg.addColorStop(0, 'rgba(240,232,200,0.45)'); mg.addColorStop(1, 'rgba(240,232,200,0)');
  ctx.fillStyle = mg; ctx.fillRect(0, 0, wd, h);
  ctx.fillStyle = '#ece2c4'; ctx.beginPath(); ctx.arc(mx, my, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(44,51,70,0.85)'; ctx.beginPath(); ctx.arc(mx + 14, my - 6, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(40,40,52,0.7)'; ctx.beginPath(); ctx.moveTo(0, h);
  for (let x = 0; x <= wd + 200; x += 200) ctx.quadraticCurveTo(x - 100, 470 - R() * 60, x, 480 - R() * 20);
  ctx.lineTo(wd, h); ctx.closePath(); ctx.fill();
}

export function paintMidTheme(ctx: C, wd: number, h: number, theme: Theme) {
  const R = rng(19);
  if (theme === 'cape') { paintCapeMid(ctx, wd, h); return; }
  if (theme === 'vines') { paintVinesMid(ctx, wd, h); return; }
  if (CHAPTER_THEMES.has(theme)) { paintChapterMid(ctx, wd, h, theme); return; }
  if (theme === 'cave') {
    // columns of rock and hanging roots
    for (let x = 60; x < wd; x += 180 + R() * 160) { ctx.fillStyle = 'rgba(70,56,42,0.8)'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 40, 0); ctx.lineTo(x + 30 + R() * 20, h); ctx.lineTo(x - 10, h); ctx.closePath(); ctx.fill(); }
    return;
  }
  if (theme === 'wood') {
    for (let x = 30; x < wd; x += 150 + R() * 140) {
      const tw = 30 + R() * 24; ctx.fillStyle = 'rgba(92,74,54,0.75)'; ctx.fillRect(x, 0, tw, h);
      ctx.strokeStyle = 'rgba(40,30,20,0.4)'; ctx.lineWidth = 1; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + 4 + k * tw / 4, 0); ctx.lineTo(x + 2 + k * tw / 4, h); ctx.stroke(); }
    }
    // the canopy far overhead: crowns of leaves in a band along the top, faded by the haze
    ctx.save(); ctx.globalAlpha = 0.62;
    const haze: CanopyTone = { dark: '#4f4c34', mid: '#625f42', lit: '#7a7654', ink: 'rgba(30,24,16,0.7)' };
    for (let x = -60; x < wd + 120; x += 170 + R() * 70) canopy(ctx, x, 30 + R() * 50, 150 + R() * 50, 95 + R() * 30, Math.round(x * 7 + 3), haze, { line: 0.8 });
    ctx.restore();
    return;
  }
  // barrows: standing stones and long mounds, dark against the night
  ctx.fillStyle = 'rgba(52,50,62,0.75)';
  for (let x = 100; x < wd; x += 400 + R() * 300) { ctx.beginPath(); ctx.ellipse(x, 540, 140 + R() * 60, 46, 0, Math.PI, Math.PI * 2); ctx.fill(); if (R() < 0.6) ctx.fillRect(x + 180, 470, 14, 70); }
}

// ── scenery painted once into the stage ─────────────────────────────────────

export function paintDecor(ctx: C, decor: Decor[], theme: Theme) {
  const R = rng(23);
  for (const d of decor) {
    if (d.kind === 'cottage') cottage(ctx, d.x, d.y, d.w ?? 150, d.h ?? 116, !!d.lit, d.text?.[0], R);
    else if (d.kind === 'well') well(ctx, d.x, d.y);
    else if (d.kind === 'stall') stall(ctx, d.x, d.y);
    else if (d.kind === 'sign') signpost(ctx, d.x, d.y, d.text ?? []);
    else if (d.kind === 'waystone') waystone(ctx, d.x, d.y);
    else if (d.kind === 'tree') bigTree(ctx, d.x, d.y, d.h ?? 1, R, theme);
    else if (d.kind === 'mound') mound(ctx, d.x, d.y, d.w ?? 300, R);
    else if (d.kind === 'roots') hangingRoots(ctx, d.x, d.y, R);
    else if (d.kind === 'mill') windmillBody(ctx, d.x, d.y);
    else if (d.kind === 'protea') proteaBush(ctx, d.x, d.y, d.h ?? 1, Math.round(d.x));
    else if (d.kind === 'vinerow') vineRow(ctx, d.x, d.y, d.w ?? 300, Math.round(d.x));
    else if (d.kind === 'homestead') homestead(ctx, d.x, d.y, R);
    else if (d.kind === 'casks') casks(ctx, d.x, d.y);
    else paintChapterDecor(ctx, d, R);
  }
}
function cottage(ctx: C, x: number, g: number, w: number, h: number, lit: boolean, sign: string | undefined, R: () => number) {
  const top = g - h;
  ctx.fillStyle = 'rgba(58,34,18,0.22)'; ctx.fillRect(x + 8, top + 8, w, h - 8);
  ctx.fillStyle = '#e8dcc2'; ctx.fillRect(x, top, w, h); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(x, top, w, h);
  ctx.lineWidth = 2.4; ctx.strokeStyle = '#5e4a38'; ctx.beginPath(); ctx.moveTo(x, top + h * 0.45); ctx.lineTo(x + w, top + h * 0.45); ctx.moveTo(x + w * 0.33, top); ctx.lineTo(x + w * 0.33, g); ctx.moveTo(x + w * 0.66, top); ctx.lineTo(x + w * 0.66, g); ctx.moveTo(x, top); ctx.lineTo(x + w * 0.33, top + h * 0.45); ctx.stroke();
  const roof = () => { ctx.beginPath(); ctx.moveTo(x - 18, top + 6); ctx.quadraticCurveTo(x + w / 2, top - h * 0.75, x + w + 18, top + 6); ctx.closePath(); };
  ctx.fillStyle = '#b89a6a'; roof(); ctx.fill(); hatch(ctx, roof, [x - 18, top - h, w + 36, h], 1.3, 2.6, 0.6, INK, R); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; roof(); ctx.stroke();
  ctx.fillStyle = '#5e4a38'; ctx.beginPath(); ctx.moveTo(x + w * 0.4, g); ctx.lineTo(x + w * 0.4, g - 46); ctx.arc(x + w * 0.5, g - 46, w * 0.1, Math.PI, 0); ctx.lineTo(x + w * 0.6, g); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (lit) { const gl = ctx.createRadialGradient(x + w * 0.18, top + h * 0.6, 2, x + w * 0.18, top + h * 0.6, 40); gl.addColorStop(0, 'rgba(250,210,120,0.7)'); gl.addColorStop(1, 'rgba(250,210,120,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x + w * 0.18, top + h * 0.6, 40, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = lit ? 'rgba(250,214,130,0.95)' : '#5e4a38'; ctx.fillRect(x + w * 0.1, top + h * 0.52, w * 0.16, h * 0.18); ctx.strokeRect(x + w * 0.1, top + h * 0.52, w * 0.16, h * 0.18);
  ctx.fillStyle = '#9c7a58'; ctx.fillRect(x + w * 0.72, top - h * 0.55, 14, h * 0.35); ctx.strokeRect(x + w * 0.72, top - h * 0.55, 14, h * 0.35);
  if (sign) {
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + w - 10, top + 30); ctx.lineTo(x + w + 26, top + 30); ctx.stroke();
    ctx.fillStyle = PAPER; ctx.fillRect(x + w + 4, top + 34, 46, 32); ctx.lineWidth = 1.4; ctx.strokeRect(x + w + 4, top + 34, 46, 32);
    ctx.fillStyle = '#1a2238'; ctx.beginPath(); ctx.moveTo(x + w + 27, top + 40); ctx.quadraticCurveTo(x + w + 36, top + 52, x + w + 34, top + 56); ctx.arc(x + w + 27, top + 55, 7, 0.1, Math.PI - 0.1); ctx.quadraticCurveTo(x + w + 18, top + 52, x + w + 27, top + 40); ctx.fill();
  }
}
function well(ctx: C, x: number, g: number) {
  ctx.save(); ctx.translate(x, g);
  ctx.fillStyle = '#d8c7a8'; ctx.fillRect(-30, -32, 60, 32); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(-30, -32, 60, 32);
  hatch(ctx, () => { ctx.beginPath(); ctx.rect(-30, -32, 60, 32); }, [-30, -32, 60, 32], 0, 6, 0.6);
  ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-24, -32); ctx.lineTo(-24, -86); ctx.moveTo(24, -32); ctx.lineTo(24, -86); ctx.moveTo(-32, -86); ctx.lineTo(32, -86); ctx.stroke();
  ctx.fillStyle = '#b89a6a'; ctx.beginPath(); ctx.moveTo(-40, -84); ctx.lineTo(0, -112); ctx.lineTo(40, -84); ctx.closePath(); ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke();
  ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -86); ctx.lineTo(0, -52); ctx.stroke(); ctx.fillStyle = BARK; ctx.fillRect(-7, -52, 14, 12); ctx.strokeRect(-7, -52, 14, 12);
  ctx.restore();
}
function stall(ctx: C, x: number, g: number) {
  ctx.save(); ctx.translate(x, g);
  ctx.fillStyle = BARK; ctx.fillRect(-60, -40, 120, 40); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(-60, -40, 120, 40);
  for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#e8dcc2' : RED; ctx.beginPath(); ctx.moveTo(-70 + i * 17.5, -96); ctx.lineTo(-70 + (i + 1) * 17.5, -96); ctx.lineTo(-70 + (i + 1) * 17.5, -80); ctx.quadraticCurveTo(-70 + (i + 0.5) * 17.5, -72, -70 + i * 17.5, -80); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-66, -96); ctx.lineTo(-66, -40); ctx.moveTo(66, -96); ctx.lineTo(66, -40); ctx.stroke();
  for (const [px, c] of [[-40, GOLD], [-18, RED], [6, '#6b8a3a'], [30, GOLD]] as [number, string][]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(px, -46, 7, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 0.8; ctx.stroke(); }
  ctx.restore();
}
function signpost(ctx: C, x: number, g: number, lines: string[]) {
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, g); ctx.lineTo(x, g - 40 - lines.length * 28); ctx.stroke();
  lines.forEach((t, i) => {
    const y = g - 34 - i * 28, left = t.startsWith('←'), w = 150;
    ctx.fillStyle = PAPER; ctx.beginPath();
    if (left) { ctx.moveTo(x, y - 11); ctx.lineTo(x - w, y - 11); ctx.lineTo(x - w - 12, y); ctx.lineTo(x - w, y + 11); ctx.lineTo(x, y + 11); }
    else { ctx.moveTo(x, y - 11); ctx.lineTo(x + w, y - 11); ctx.lineTo(x + w + 12, y); ctx.lineTo(x + w, y + 11); ctx.lineTo(x, y + 11); }
    ctx.closePath(); ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = INK; ctx.font = 'italic 14px Palatino, Georgia, serif'; ctx.textAlign = left ? 'right' : 'left'; ctx.fillText(t, left ? x - 8 : x + 8, y + 5);
  });
  ctx.textAlign = 'left';
}
function bigTree(ctx: C, x: number, g: number, k: number, R: () => number, theme: Theme) {
  const segs: Seg[] = [{ x1: x, y1: g, x2: x + 4, y2: g - 260 * k, w: 34 * k }];
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.45; segs.push({ x1: x + 4, y1: g - 200 * k, x2: x + 4 + Math.cos(a) * 110 * k, y2: g - 200 * k + Math.sin(a) * 110 * k, w: 10 * k }); }
  // (the old straight limbs drew from R: they are still drawn, out of sight, so everything after keeps its look)
  limbs(scrap(), segs, R, true);
  // curving boughs out of the fork, then the bole over their feet: a tapering trunk with a root flare and ridged bark
  const lk = Math.min(k, 1.4), fy = g - 200 * k;
  boughsInk(ctx, x + 2, fy, [-0.85, -0.4, 0.03, 0.42, 0.8], 110 * k, 18 * k, Math.round(x * 3 + g), lk);
  trunkInk(ctx, x + 2, g, fy - 4 * k, 40 * k, 20 * k, Math.round(x * 5 + g), lk);
  // (the old flat crown drew from R: it is still drawn from, so everything painted after keeps its look)
  for (let i = 0; i < 18; i++) R();
  canopy(ctx, x + 4, g - 300 * k, 165 * k, 105 * k, Math.round(x * 13 + g), TONES[theme] ?? TONES.green, { k });
}

/** The colours of a crown of leaves: its shadowed underside, its body, its lit top, and the ink it is drawn in. */
export interface CanopyTone { dark: string; mid: string; lit: string; ink: string }
const TONES: Partial<Record<Theme, CanopyTone>> & { green: CanopyTone } = {
  green: { dark: '#7f7a50', mid: '#9d9868', lit: '#bdb68a', ink: 'rgba(42,30,18,0.85)' },
  wood: { dark: '#6d6b49', mid: '#8a8762', lit: '#aaa67f', ink: 'rgba(36,28,18,0.8)' },
  vines: { dark: '#717c4c', mid: '#8f9a64', lit: '#b0b684', ink: 'rgba(38,34,18,0.85)' },
};
export const CANOPY_TONES = TONES;

/**
 * A crown of leaves in pen and ink, centred at (cx, cy) and about rx by ry: overlapping clumps, each with a scalloped
 * edge, a shadowed and hatched underside, a lit top and a few leaf ticks; the lower clumps hang in front of the upper.
 * Its own random seed, so it never disturbs what is drawn after it. Meant to be painted once into a layer.
 */
export function canopy(ctx: C, cx: number, cy: number, rx: number, ry: number, seed: number, tone: CanopyTone, o: { k?: number; line?: number; detail?: number } = {}) {
  const R = rng(seed), k = o.k ?? 1, line = o.line ?? 1, detail = o.detail ?? 1;
  const base = Math.min(rx, ry);
  const n = Math.max(5, Math.min(16, Math.round(4 + rx / (28 * Math.max(k, 0.5)))));
  const clumps: { x: number; y: number; r: number }[] = [{ x: cx, y: cy - ry * 0.15, r: base * 0.62 }];
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = 0.35 + Math.sqrt(R()) * 0.65, r = base * (0.34 + R() * 0.2);
    clumps.push({ x: cx + Math.cos(a) * d * (rx - r * 0.8), y: cy + Math.sin(a) * d * (ry - r * 0.8), r });
  }
  // the top ones first: the lower clumps hang in front of them
  clumps.sort((a, b) => a.y - b.y);
  const scallop = (c: { x: number; y: number; r: number }, s = 1, dx = 0, dy = 0) => {
    const m = 7 + Math.floor(c.r / (9 * Math.max(k, 0.5))) % 5, r = c.r * s, ph = (c.x * 0.37 + c.y * 0.11) % 1;
    const pt = (i: number, f: number) => { const a = ((i + ph) / m) * Math.PI * 2; return [c.x + dx + Math.cos(a) * r * f, c.y + dy + Math.sin(a) * r * f * 0.86]; };
    ctx.beginPath();
    let [px, py] = pt(0, 0.9); ctx.moveTo(px, py);
    for (let i = 0; i < m; i++) { const [qx, qy] = pt(i + 0.5, 1.12), [nx, ny] = pt(i + 1, 0.9); ctx.quadraticCurveTo(qx, qy, nx, ny); px = nx; py = ny; }
    ctx.closePath();
  };
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const c of clumps) {
    // body in shadow, then the lit part up and to the left, then the brightest crest
    ctx.fillStyle = tone.dark; scallop(c); ctx.fill();
    ctx.fillStyle = tone.mid; scallop(c, 0.8, -c.r * 0.1, -c.r * 0.16); ctx.fill();
    ctx.fillStyle = tone.lit; ctx.globalAlpha = 0.75; scallop(c, 0.42, -c.r * 0.22, -c.r * 0.38); ctx.fill(); ctx.globalAlpha = 1;
    // hatching in the shadow underneath
    if (detail > 0) {
      ctx.save(); scallop(c); ctx.clip();
      ctx.strokeStyle = tone.ink; ctx.globalAlpha = 0.3; ctx.lineWidth = 0.7 * k * line; ctx.beginPath();
      const gap = 3.2 * Math.max(k, 0.6);
      for (let t = -c.r; t < c.r; t += gap) { const x0 = c.x + t, y0 = c.y + c.r * 0.15; ctx.moveTo(x0, y0 + c.r); ctx.lineTo(x0 + c.r * 0.55, y0); }
      ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1;
      // leaf ticks across the lit face
      ctx.strokeStyle = tone.ink; ctx.globalAlpha = 0.45; ctx.lineWidth = 0.8 * k * line; ctx.beginPath();
      for (let j = 0; j < 3 + Math.floor(c.r / 14); j++) {
        const a = R() * Math.PI * 2, d = Math.sqrt(R()) * c.r * 0.6, lx = c.x - c.r * 0.1 + Math.cos(a) * d, ly = c.y - c.r * 0.15 + Math.sin(a) * d * 0.8, s = (2.5 + R() * 2.5) * k;
        ctx.moveTo(lx - s, ly - s * 0.4); ctx.quadraticCurveTo(lx, ly + s * 0.5, lx + s, ly - s * 0.4);
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    // its edge in ink
    ctx.strokeStyle = tone.ink; ctx.lineWidth = 1.3 * k * line; scallop(c); ctx.stroke();
  }
  // a few loose leaves round the rim
  if (detail > 0) {
    ctx.fillStyle = tone.mid; ctx.strokeStyle = tone.ink; ctx.lineWidth = 0.8 * k * line;
    for (let i = 0; i < 6 + Math.floor(rx / 30); i++) {
      const a = R() * Math.PI * 2, lx = cx + Math.cos(a) * rx * (0.95 + R() * 0.12), ly = cy + Math.sin(a) * ry * (0.95 + R() * 0.12), s = (3 + R() * 2.5) * k;
      ctx.beginPath(); ctx.ellipse(lx, ly, s, s * 0.45, a + 0.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}
function mound(ctx: C, x: number, g: number, w: number, R: () => number) {
  const m = () => { ctx.beginPath(); ctx.ellipse(x, g, w / 2, w * 0.22, 0, Math.PI, Math.PI * 2); ctx.closePath(); };
  ctx.fillStyle = '#8a8478'; m(); ctx.fill(); hatch(ctx, m, [x - w / 2, g - w * 0.22, w, w * 0.22], 0.9, 3, 0.5, INK, R); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; m(); ctx.stroke();
  ctx.fillStyle = '#1e1a16'; ctx.fillRect(x - 16, g - 34, 32, 34); ctx.strokeRect(x - 16, g - 34, 32, 34);
  ctx.fillStyle = '#d8c7a8'; ctx.fillRect(x - 22, g - 40, 44, 8); ctx.strokeRect(x - 22, g - 40, 44, 8);
}
function hangingRoots(ctx: C, x: number, y: number, R: () => number) {
  ctx.strokeStyle = 'rgba(203,185,154,0.7)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) { const x0 = x + (R() - 0.5) * 160; ctx.beginPath(); ctx.moveTo(x0, y); ctx.bezierCurveTo(x0 + (R() - 0.5) * 30, y + 30, x0 + (R() - 0.5) * 30, y + 60, x0 + (R() - 0.5) * 20, y + 50 + R() * 60); ctx.stroke(); }
}
/** Ladders: two rails and rungs, painted with the stage. */
export function ladderInk(ctx: C, l: Rect) {
  ctx.strokeStyle = INK; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(l.x + 6, l.y - 14); ctx.lineTo(l.x + 6, l.y + l.h); ctx.moveTo(l.x + l.w - 6, l.y - 14); ctx.lineTo(l.x + l.w - 6, l.y + l.h); ctx.stroke();
  ctx.strokeStyle = BARK; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.beginPath(); for (let y = l.y; y < l.y + l.h; y += 22) { ctx.moveTo(l.x + 6, y); ctx.lineTo(l.x + l.w - 6, y); } ctx.stroke();
}

// ── things that change: the mill, glowing caps, gates, sails and chests, people ──

/** The key shown on talk and door prompts (the player may have chosen another). */
let USE_KEY = 'E';
export function setUseKeyLabel(k: string) { USE_KEY = k; }
export function drawSceneryLive(ctx: C, w: World, t: number, marks: Partial<Record<NpcId, '!' | '?'>>, millTurns: boolean) {
  for (const d of w.decor) {
    if (d.kind === 'mill') { if (millTurns) windmillSails(ctx, d.x, d.y - 54, t * 0.6); else { ctx.strokeStyle = 'rgba(58,34,18,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(d.x, d.y - 54, 6, 0, Math.PI * 2); ctx.stroke(); } }
    if (d.kind === 'hadeda') {
      if (d.flown === undefined) hadedaStanding(ctx, d.x, d.y, 0.72, d.face ?? -1, Math.max(0, Math.sin(t * 1.7 + d.x * 0.013)) ** 2);
      else if (d.flown < 5) { const u = d.flown; hadedaFlying(ctx, d.x + (d.face ?? 1) * u * 230, d.y - 24 - u * 140 - u * u * 14, 0.7, Math.sin(u * 11), d.face ?? 1); }
    }
    if (d.kind === 'mushrooms') for (let i = 0; i < 4; i++) {
      const x = d.x + i * 26 - 40, y = d.y, a = 0.5 + 0.2 * Math.sin(t * 2 + i);
      const g = ctx.createRadialGradient(x, y - 8, 1, x, y - 8, 26); g.addColorStop(0, `rgba(200,240,190,${a})`); g.addColorStop(1, 'rgba(200,240,190,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 8, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e6f0d0'; ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y - 10, 9, 5, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillRect(x - 1.5, y - 10, 3, 10);
    }
  }
  for (const g of w.gates) brambleGate(ctx, g, t);
  for (const it of w.items) it.kind === 'chest' ? chest(ctx, it) : it.kind === 'token' ? !it.got && drawToken(ctx, it, t) : it.kind === 'egg' ? !it.got && egg(ctx, it, t) : !it.got && sail(ctx, it, t);
  for (const n of w.npcs) npcInk(ctx, n, t, marks[n.id]);
  // the talk prompt, or the door's name
  const near = w.npcs.find((n) => n.id === w.talkTo);
  if (near) prompt(ctx, near.x, near.y - npcHeight(near.id) - 26, USE_KEY, 'talk');
  else if (w.doorHere) prompt(ctx, w.doorHere.x + w.doorHere.w / 2, w.doorHere.y - 20, USE_KEY, w.doorHere.label ?? 'go in');
  for (const e of w.exits) if (!e.door && Math.abs(w.player.x - (e.x + e.w / 2)) < 260) edgeLabel(ctx, e);
}
function prompt(ctx: C, x: number, y: number, key: string, text: string) {
  ctx.save();
  ctx.font = 'italic 600 14px Palatino, Georgia, serif'; const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(239,228,204,0.95)'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  ctx.fillRect(x - (tw + 40) / 2, y - 14, tw + 40, 26); ctx.strokeRect(x - (tw + 40) / 2, y - 14, tw + 40, 26);
  ctx.fillStyle = INK; ctx.font = 'bold 14px Palatino, Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(`[${key}]`, x - tw / 2 - 2, y + 4); ctx.font = 'italic 600 14px Palatino, Georgia, serif'; ctx.textAlign = 'left'; ctx.fillText(text, x - tw / 2 + 12, y + 4);
  ctx.restore();
}
function edgeLabel(ctx: C, e: Exit) {
  const x = e.x + e.w / 2, y = e.y + e.h - 110, right = e.x > 100;
  ctx.save(); ctx.font = 'italic 600 15px Palatino, Georgia, serif'; ctx.textAlign = right ? 'right' : 'left';
  const t = `${right ? '' : '← '}${e.label ?? ''}${right ? ' →' : ''}`;
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(239,228,204,0.85)'; ctx.strokeText(t, right ? x - 20 : x + 20, y); ctx.fillStyle = INK; ctx.fillText(t, right ? x - 20 : x + 20, y);
  ctx.restore();
}
function brambleGate(ctx: C, g: Gate, t: number) {
  const R = rng(Math.round(g.x));
  const cx = g.x + g.w / 2;
  if (g.broken) {
    // the stumps of it, cut low
    ctx.strokeStyle = INK; ctx.lineWidth = 2; for (let i = 0; i < 8; i++) { const x = cx + (R() - 0.5) * 60; ctx.beginPath(); ctx.moveTo(x, g.y + g.h); ctx.lineTo(x + (R() - 0.5) * 8, g.y + g.h - 10 - R() * 14); ctx.stroke(); }
    return;
  }
  ctx.save(); ctx.strokeStyle = INK; ctx.lineCap = 'round';
  for (let i = 0; i < 18; i++) { const x0 = cx + (R() - 0.5) * g.w * 1.4, sway = Math.sin(t * 2 + i) * 2; ctx.lineWidth = 2 + R() * 2.6; ctx.beginPath(); ctx.moveTo(x0, g.y + g.h); ctx.bezierCurveTo(x0 + (R() - 0.5) * 40, g.y + g.h * 0.6, x0 + (R() - 0.5) * 40 + sway, g.y + g.h * 0.3, x0 + (R() - 0.5) * 30 + sway, g.y); ctx.stroke(); }
  ctx.lineWidth = 1; ctx.beginPath(); for (let k = 0; k < 80; k++) { const x = cx + (R() - 0.5) * g.w * 1.4, y = g.y + R() * g.h; ctx.moveTo(x, y); ctx.lineTo(x + (R() < 0.5 ? -5 : 5), y - 3); } ctx.stroke();
  ctx.fillStyle = RED; for (let k = 0; k < 10; k++) { ctx.beginPath(); ctx.arc(cx + (R() - 0.5) * g.w * 1.3, g.y + R() * g.h, 2.6, 0, Math.PI * 2); ctx.fill(); }
  // a badge showing what breaks it
  const by = g.y + g.h * 0.4;
  ctx.fillStyle = 'rgba(239,228,204,0.95)'; ctx.beginPath(); ctx.arc(cx, by, 22, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(cx - 8, by + 10); ctx.lineTo(cx + 5, by - 7); ctx.stroke();
  ctx.fillStyle = BARK; ctx.beginPath(); ctx.ellipse(cx + 7, by - 10, 8, 6, -0.6, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
}
function sail(ctx: C, it: Item, t: number) {
  const x = it.x + it.w / 2, y = it.y + it.h / 2 + Math.sin(t * 2) * 4;
  const g = ctx.createRadialGradient(x, y, 4, x, y, 50); g.addColorStop(0, 'rgba(250,226,150,0.6)'); g.addColorStop(1, 'rgba(250,226,150,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 50, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.5 + Math.sin(t * 1.3) * 0.08);
  // a windmill sail: a lattice frame with canvas on it
  ctx.fillStyle = '#f0e6cc'; ctx.fillRect(-8, -26, 16, 52); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(-8, -26, 16, 52);
  ctx.lineWidth = 0.7; ctx.beginPath(); for (let k = -20; k < 26; k += 8) { ctx.moveTo(-8, k); ctx.lineTo(8, k); } ctx.moveTo(0, -26); ctx.lineTo(0, 26); ctx.stroke();
  ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-10, 26); ctx.lineTo(-10, 40); ctx.stroke();
  ctx.restore();
}
/** A hadeda egg: pale buff with brown speckles, glowing a little so it can be found. */
function egg(ctx: C, it: Item, t: number) {
  const x = it.x + it.w / 2, y = it.y + it.h - 13 + Math.sin(t * 2.2 + it.x) * 1.5;
  const g = ctx.createRadialGradient(x, y, 3, x, y, 38); g.addColorStop(0, 'rgba(250,226,150,0.55)'); g.addColorStop(1, 'rgba(250,226,150,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 38, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 1.4 + it.x) * 0.12);
  ctx.fillStyle = '#e6d9b4'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, 0, 9, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const R = rng(Math.round(it.x)); ctx.fillStyle = 'rgba(110,80,50,0.75)';
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc((R() - 0.5) * 12, (R() - 0.5) * 16, 0.8 + R() * 1.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
/** A nest of sticks, empty, blown down beside her. */
function emptyNest(ctx: C) {
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.fillStyle = '#9a8460';
  ctx.beginPath(); ctx.ellipse(0, -6, 20, 7, 0, 0, Math.PI); ctx.fill(); ctx.stroke();
  const R = rng(5); ctx.lineWidth = 1; for (let i = 0; i < 12; i++) { const a = R() * Math.PI; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 18 - 6, -6 + Math.sin(a) * 6); ctx.lineTo(Math.cos(a) * 18 + 8, -8 + Math.sin(a) * 5); ctx.stroke(); }
}
function chest(ctx: C, it: Item) {
  ctx.save(); ctx.translate(it.x + it.w / 2, it.y + it.h);
  ctx.fillStyle = '#8e6c4e'; ctx.fillRect(-24, -28, 48, 28); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(-24, -28, 48, 28);
  ctx.fillStyle = GOLD; ctx.fillRect(-24, -18, 48, 4);
  if (it.got) { ctx.fillStyle = '#6e5038'; ctx.beginPath(); ctx.moveTo(-24, -28); ctx.lineTo(-30, -54); ctx.lineTo(18, -54); ctx.lineTo(24, -28); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#2a2018'; ctx.fillRect(-22, -30, 44, 6); }
  else { ctx.fillStyle = '#8e6c4e'; ctx.beginPath(); ctx.ellipse(0, -28, 24, 10, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = GOLD; ctx.fillRect(-4, -36, 8, 18); }
  ctx.restore();
}

// ── the people ──
export function npcHeight(id: NpcId) { return id === 'wizard' ? 82 : id === 'gander' ? 50 : id === 'heron' ? 96 : id === 'child' ? 32 : id === 'hadeda' ? 64 : 56; }
export const NPC_NAME: Record<NpcId, string> = { wizard: 'The old wizard', miller: 'The Miller', heron: 'Mistress Heron', gander: 'Gander', child: 'Little Burr', hadeda: 'Mevrou Hadeda', nell: 'Nell' };
function npcInk(ctx: C, n: Npc, t: number, mark?: '!' | '?') {
  ctx.fillStyle = 'rgba(58,34,18,0.3)'; ctx.beginPath(); ctx.ellipse(n.x, n.y + 2, 18, 4, 0, 0, Math.PI * 2); ctx.fill();
  const bob = Math.sin(t * 1.6 + n.x) * 1.2;
  if (n.id === 'wizard') { ctx.save(); ctx.translate(n.x, n.y); ctx.scale(0.66, 0.66); wizard(ctx, 0, 0, n.face, t, false); ctx.restore(); }
  else if (n.id === 'gander') {
    ctx.save(); ctx.translate(n.x, n.y + bob * 0.3); goose(ctx, 0, 0, 3.1, n.face);
    // his little pot helm and plume
    ctx.fillStyle = '#cbb99a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(n.face * 26, -48, 7, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = RED; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(n.face * 26, -55); ctx.quadraticCurveTo(n.face * 14, -66, n.face * 4, -60); ctx.stroke();
    ctx.restore();
  } else if (n.id === 'hadeda') {
    // Mevrou Hadeda: head up (she has a lot to say), in a red headscarf, beside her empty nest
    ctx.save(); ctx.translate(n.x - n.face * 36, n.y); emptyNest(ctx); ctx.restore();
    hadedaStanding(ctx, n.x, n.y, 1.05, n.face, Math.max(0, Math.sin(t * 0.8)) ** 6, true);
    ctx.save(); ctx.translate(n.x, n.y); ctx.scale(n.face * 1.05, 1.05);
    // the headscarf, knotted under the chin
    ctx.fillStyle = RED; ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(19, -57); ctx.quadraticCurveTo(24, -66, 30, -57); ctx.lineTo(27, -54); ctx.quadraticCurveTo(24, -60, 21, -54); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(21, -54); ctx.lineTo(16, -47); ctx.lineTo(20, -48); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (n.id === 'heron') {
    ctx.save(); ctx.translate(n.x, n.y); ctx.scale(n.face * 1.6, 1.6);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-2, -22); ctx.moveTo(3, 0); ctx.lineTo(2, -22); ctx.stroke();
    const hb = () => { ctx.beginPath(); ctx.moveTo(-14, -22); ctx.quadraticCurveTo(-6, -40, 8, -34); ctx.quadraticCurveTo(12, -26, 2, -20); ctx.closePath(); };
    ctx.fillStyle = PAPER; hb(); ctx.fill(); hatch(ctx, hb, [-14, -40, 26, 20], -0.8, 1.6, 0.4); ctx.lineWidth = 1; hb(); ctx.stroke();
    const dip = Math.max(0, Math.sin(t * 0.9 + 1)) * 4;
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(6, -33); ctx.bezierCurveTo(16, -44, 2, -52, 10, -60 + dip); ctx.stroke();
    ctx.fillStyle = PAPER; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(11, -61 + dip, 4, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(14, -62 + dip); ctx.lineTo(28, -59 + dip); ctx.lineTo(14, -59 + dip); ctx.closePath(); ctx.fill();
    // a little apron with coins
    ctx.fillStyle = RED; ctx.fillRect(-6, -26, 10, 8);
    ctx.restore();
  } else {
    // the Miller (a stout old root-walker in a flour cap and apron), Little Burr (a young one) and Nell (grey-haired, Sprig's sister)
    const k = n.id === 'child' ? 0.85 : n.id === 'nell' ? 1.2 : 1.5;
    figureFill(n.id === 'child' ? '#a8906e' : n.id === 'nell' ? '#a89a86' : '#9a8266');
    ctx.save(); ctx.translate(n.x, n.y); ctx.scale(k, k); enemyInk(ctx, 'levy', 0, 0, n.face, t * 2); ctx.restore();
    figureFill(null);
    if (n.id === 'nell') {
      // grey hair in a knot, an apron, and her measuring stick
      ctx.fillStyle = '#c8c2b6'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(n.x - n.face * 4, n.y - 52, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e6dcc4'; ctx.fillRect(n.x - 8, n.y - 30, 16, 18); ctx.strokeRect(n.x - 8, n.y - 30, 16, 18);
      ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(n.x + n.face * 16, n.y); ctx.lineTo(n.x + n.face * 14, n.y - 58); ctx.stroke();
      ctx.strokeStyle = RED; ctx.lineWidth = 1; for (let y = 6; y < 56; y += 10) { ctx.beginPath(); ctx.moveTo(n.x + n.face * 13, n.y - y); ctx.lineTo(n.x + n.face * 17, n.y - y); ctx.stroke(); }
    }
    if (n.id === 'miller') {
      ctx.fillStyle = '#f3ecda'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
      ctx.fillRect(n.x - 9, n.y - 34, 18, 22); ctx.strokeRect(n.x - 9, n.y - 34, 18, 22);
      ctx.beginPath(); ctx.ellipse(n.x + n.face * 4, n.y - 56, 12, 6, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(243,236,218,0.7)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(n.x + Math.sin(i * 2) * 14, n.y - 20 + Math.cos(i * 3) * 14, 1.4, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  if (mark) {
    const y = n.y - npcHeight(n.id) - 30 + Math.sin(t * 3) * 3;
    ctx.save(); ctx.translate(n.x, y);
    ctx.fillStyle = mark === '!' ? GOLD : '#e8dcc2'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-11, -16); ctx.lineTo(11, -16); ctx.lineTo(11, 8); ctx.lineTo(3, 8); ctx.lineTo(0, 15); ctx.lineTo(-3, 8); ctx.lineTo(-11, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = 'bold 19px Palatino, Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(mark, 0, 4);
    ctx.restore();
  }
}

/** The dark of the tunnel, lit around Sprig; the barrows' night. Drawn over the stage, in screen space. */
export function lightOver(ctx: C, theme: Theme, sx: number, sy: number, w: number, h: number) {
  if (theme !== 'cave' && theme !== 'barrows') return;
  const dark = theme === 'cave' ? 0.62 : 0.38;
  const g = ctx.createRadialGradient(sx, sy, 60, sx, sy, theme === 'cave' ? 380 : 620);
  g.addColorStop(0, 'rgba(20,16,12,0)'); g.addColorStop(1, `rgba(20,16,12,${dark})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  if (theme === 'barrows') { ctx.fillStyle = 'rgba(40,50,80,0.18)'; ctx.fillRect(0, 0, w, h); }
}
void inkFlame; void proteaHead; void INK2;
