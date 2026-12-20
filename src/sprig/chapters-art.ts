// The look of the later chapters of The Last Ward, in the same pen and ink: Mirror Vlei and its drowned roofs,
// Number Fourteen's rooms under the water, the salt pans, Bellows Pass's pumping station, Cape Candlestick,
// the red gorge, the yellow fields, the last dry street of Goosebridge, the chamber of the Last Ward, and
// Lower Apricot Lane risen at low tide. Skies and far country, the near strip, the ground, and set pieces.
import { engraveSky, wisp, sunInk } from './sky-ink';
import { ridgeInk, type RockTone } from './mountains';
import { INK, INK2, PAPER, GOLD, rng, hatch } from '../ink';
import type { Theme, Solid, Decor } from './world';
import { turf, grassTone } from './grass';
import { fadedCloud } from './sky';

type C = CanvasRenderingContext2D;
const RED = '#a3201f', BLUE = '#3f5f86';

export const CHAPTER_THEMES = new Set<Theme>(['vlei', 'house', 'pans', 'pass', 'light', 'gorge', 'fields', 'ward', 'keep', 'lane']);

function sky(ctx: C, wd: number, h: number, top: string, mid: string, bot: string, engrave = 1) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(0.5, mid); g.addColorStop(1, bot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, wd, h);
  // the engraver's level lines across the upper sky
  if (engrave > 0) engraveSky(ctx, wd, Math.min(h, 380), parseInt(top.slice(1), 16) % 997, engrave);
}
function clouds(ctx: C, wd: number, R: () => number, a = 0.16, y0 = 50) {
  ctx.strokeStyle = `rgba(58,34,18,${a})`; ctx.lineWidth = 1;
  for (let i = 0; i < wd / 300; i++) {
    const x = R() * wd, y = y0 + R() * 90, L = 110 + R() * 160;
    if (i % 3 === 2) { wisp(ctx, x, y, L, Math.round(x + y * 7), Math.min(1, 0.4 + a * 3)); continue; }
    // a heaped cloud, faded with the distance (a: how much the sky shows its ink)
    fadedCloud(ctx, x + L / 2, y + 150, L * 0.85, L * 0.26, Math.round(x + y * 13), Math.min(0.8, 0.3 + a * 2.5));
  }
}
const KLOOF: RockTone = { lit: '#bba792', body: '#8a7562', shade: '#5e4c3e', ink: 'rgba(48,30,18,0.95)', haze: 'rgba(200,186,160,0.75)' };
function hills(ctx: C, wd: number, h: number, base: number, amp: number, col: string, step: number, seed: number) {
  const r = rng(seed); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, h);
  for (let x = 0; x <= wd + step; x += step) ctx.quadraticCurveTo(x - step / 2, base - amp * (0.4 + r()), x, base - amp * r() * 0.5);
  ctx.lineTo(wd, h); ctx.closePath(); ctx.fill();
}
/**
 * Water in pen and ink: paler toward the far edge where it holds the sky, deeper toward us; rows of ripple strokes,
 * short and close near the far edge and longer and wider apart toward us; a lit line along the far edge; glints.
 */
function water(ctx: C, wd: number, h: number, top: number, col: string, R: () => number) {
  // (the old ripples drew from R: it is still drawn from, so what is painted after keeps its place)
  for (let i = 0; i < wd / 14; i++) { R(); R(); R(); }
  const r = rng(top * 31 + Math.round(wd)), D = h - top;
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(col), [cr, cg, cb] = m ? [+m[1], +m[2], +m[3]] : [150, 166, 168], a = m?.[4] ? +m[4] : 1;
  const tint = (f: number, al = a) => `rgba(${Math.round(cr + (255 - cr) * f)},${Math.round(cg + (255 - cg) * f)},${Math.round(cb + (255 - cb) * f)},${al})`;
  const deep = (f: number, al = a) => `rgba(${Math.round(cr * (1 - f))},${Math.round(cg * (1 - f))},${Math.round(cb * (1 - f))},${al})`;
  const g = ctx.createLinearGradient(0, top, 0, h);
  g.addColorStop(0, tint(0.32)); g.addColorStop(0.12, tint(0.08)); g.addColorStop(0.5, col); g.addColorStop(1, deep(0.18));
  ctx.fillStyle = g; ctx.fillRect(0, top, wd, D);
  // the lit line along the far edge, and the ink line under it
  ctx.fillStyle = 'rgba(246,242,230,0.55)'; ctx.fillRect(0, top, wd, 2);
  ctx.strokeStyle = 'rgba(58,48,40,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, top + 2.5); ctx.lineTo(wd, top + 2.5); ctx.stroke();
  // rows of ripples: each row a run of shallow arcs, broken into strokes
  ctx.lineCap = 'round';
  let y = top + 6, row = 0;
  while (y < h) {
    const f = (y - top) / D, step = 4 + f * 14, len = 8 + f * 36;
    ctx.strokeStyle = deep(0.42, 0.22 + f * 0.25); ctx.lineWidth = 0.7 + f * 0.6; ctx.beginPath();
    for (let x = -r() * len * 2; x < wd; x += len * (1.2 + r() * 1.6)) {
      const L = len * (0.6 + r() * 0.8), yy = y + (r() - 0.5) * step * 0.4, dip = 1 + f * 2.5;
      ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + L * 0.25, yy - dip, x + L * 0.5, yy); ctx.quadraticCurveTo(x + L * 0.75, yy + dip, x + L, yy);
    }
    ctx.stroke();
    // the lit crests of every other row
    if (row % 2 === 0) {
      ctx.strokeStyle = `rgba(246,242,230,${0.3 + (1 - f) * 0.25})`; ctx.lineWidth = 0.8 + f * 0.6; ctx.beginPath();
      for (let x = r() * wd * 0.05; x < wd; x += len * (2.5 + r() * 3)) { const L = len * (0.3 + r() * 0.5), yy = y - step * 0.45; ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + L / 2, yy - 1 - f * 1.5, x + L, yy); }
      ctx.stroke();
    }
    y += step; row++;
  }
  // a scatter of glints near the far edge
  ctx.fillStyle = 'rgba(252,250,240,0.75)';
  for (let i = 0; i < wd / 60; i++) { const gx = r() * wd, gy = top + 4 + r() * D * 0.3, gl = 2 + r() * 5; ctx.fillRect(gx, gy, gl, 1); }
}
/** A roof standing out of the water: a gable and a chimney, tiles hatched. */
function drownedRoof(ctx: C, x: number, wl: number, k: number, R: () => number) {
  const w = 120 * k, h = 70 * k;
  const r = () => { ctx.beginPath(); ctx.moveTo(x, wl); ctx.lineTo(x + w * 0.5, wl - h); ctx.lineTo(x + w, wl); ctx.closePath(); };
  ctx.fillStyle = 'rgba(150,110,90,0.85)'; r(); ctx.fill(); hatch(ctx, r, [x, wl - h, w, h], 0.4, 4 * k, 0.5, 'rgba(58,34,18,0.4)', R);
  ctx.strokeStyle = 'rgba(58,34,18,0.6)'; ctx.lineWidth = 1.2; r(); ctx.stroke();
  ctx.fillStyle = 'rgba(120,96,80,0.9)'; ctx.fillRect(x + w * 0.7, wl - h * 0.9, 10 * k, h * 0.5); ctx.strokeRect(x + w * 0.7, wl - h * 0.9, 10 * k, h * 0.5);
  ctx.fillStyle = 'rgba(240,236,220,0.5)'; ctx.fillRect(x - 6, wl - 1, w + 12, 2);
}
function reedClump(ctx: C, x: number, y: number, k: number, R: () => number, col = 'rgba(84,90,56,0.75)') {
  ctx.strokeStyle = col; ctx.lineWidth = 1.4 * k;
  for (let i = 0; i < 9; i++) { const dx = (R() - 0.5) * 30 * k, hh = (40 + R() * 50) * k; ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.quadraticCurveTo(x + dx + (R() - 0.5) * 12, y - hh * 0.6, x + dx + (R() - 0.5) * 20, y - hh); ctx.stroke(); }
  ctx.fillStyle = 'rgba(96,70,48,0.8)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x + (R() - 0.5) * 20 * k, y - (50 + R() * 30) * k, 2.4 * k, 7 * k, 0, 0, Math.PI * 2); ctx.fill(); }
}

// ── far: sky and far country ────────────────────────────────────────────────

export function paintChapterFar(ctx: C, wd: number, h: number, theme: Theme) {
  const R = rng(91);
  switch (theme) {
    case 'vlei': sky(ctx, wd, h, '#d8dcd6', '#e9e4d2', '#e2dccb'); clouds(ctx, wd, R); hills(ctx, wd, h, 430, 50, 'rgba(150,154,140,0.7)', 280, 3); water(ctx, wd, h, 470, 'rgba(164,176,176,0.9)', R); break;
    case 'house': {
      // the wallpaper of Number Fourteen: faded stripes and sprigs, a tide mark creeping across it
      ctx.fillStyle = '#e6dcc4'; ctx.fillRect(0, 0, wd, h);
      for (let x = 0; x < wd; x += 46) { ctx.fillStyle = 'rgba(160,130,100,0.12)'; ctx.fillRect(x, 0, 18, h); }
      ctx.fillStyle = 'rgba(140,90,70,0.28)';
      for (let x = 23; x < wd; x += 46) for (let y = 20; y < h; y += 60) { ctx.beginPath(); ctx.arc(x + ((y / 60) % 2) * 6, y, 3, 0, Math.PI * 2); ctx.fill(); }
      const tide = ctx.createLinearGradient(0, 300, 0, h); tide.addColorStop(0, 'rgba(110,140,160,0)'); tide.addColorStop(0.2, 'rgba(110,140,160,0.22)'); tide.addColorStop(1, 'rgba(90,120,140,0.35)');
      ctx.fillStyle = tide; ctx.fillRect(0, 300, wd, h - 300);
      ctx.strokeStyle = 'rgba(70,90,110,0.5)'; ctx.lineWidth = 1.4; ctx.beginPath(); for (let x = 0; x <= wd; x += 20) ctx.lineTo(x, 360 + Math.sin(x * 0.02) * 6); ctx.stroke();
      break;
    }
    case 'pans': {
      // the sky lies underfoot: a pale sky above, and the same sky mirrored in the brine below the horizon
      sky(ctx, wd, 440, '#dfe2dc', '#efeadc', '#f4efe2');
      clouds(ctx, wd, R, 0.14);
      const g = ctx.createLinearGradient(0, 440, 0, h); g.addColorStop(0, '#f2ede0'); g.addColorStop(1, '#d8dcd6'); ctx.fillStyle = g; ctx.fillRect(0, 440, wd, h - 440);
      hills(ctx, wd, 446, 440, 30, 'rgba(160,156,146,0.6)', 300, 7);
      ctx.strokeStyle = 'rgba(58,34,18,0.12)'; ctx.lineWidth = 1; for (let y = 452; y < h; y += 14) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(wd, y); ctx.stroke(); }
      break;
    }
    case 'pass': {
      sky(ctx, wd, h, '#cfc6b4', '#ddd0b6', '#d2c2a6');
      // the kloof walls, close and steep, with steam drifting up between them
      // each wall a crag in ink: lit down its left, its right flank hatched, its rock banded and cracked
      for (let x = -100; x < wd; x += 320 + R() * 200) {
        const a = 140 + R() * 120, bx = x + 120 + R() * 60, b = 100 + R() * 80, d = 200 + R() * 120;
        ridgeInk(ctx, [[x, h], [x + 40, a], [(x + 40 + bx) / 2, (a + b) / 2 + 6], [bx, b], [(bx + x + 220) / 2, (b + d) / 2 - 4], [x + 220, d], [x + 280, h]], h, KLOOF, Math.round(x + 1000), { ink: 0.8, strata: -0.06, lw: 1.1 });
      }
      hatch(ctx, () => { ctx.beginPath(); ctx.rect(0, 0, wd, h); }, [0, 0, wd, h], Math.PI / 2.1, 9, 0.5, 'rgba(58,34,18,0.08)', R);
      for (let i = 0; i < wd / 260; i++) { const x = R() * wd; const sg = ctx.createRadialGradient(x, 300, 10, x, 300, 140); sg.addColorStop(0, 'rgba(240,236,226,0.5)'); sg.addColorStop(1, 'rgba(240,236,226,0)'); ctx.fillStyle = sg; ctx.fillRect(x - 140, 160, 280, 280); }
      break;
    }
    case 'light': {
      // two oceans' worth of weather: a heavy grey sky, rain hatching, the sea white-capped below
      sky(ctx, wd, h, '#9c9fa2', '#b9b8b0', '#c4bfb2');
      ctx.strokeStyle = 'rgba(58,58,70,0.18)'; ctx.lineWidth = 1; for (let i = 0; i < wd / 6; i++) { const x = R() * wd, y = R() * 400; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 8, y + 30); ctx.stroke(); }
      for (let i = 0; i < wd / 200; i++) { ctx.fillStyle = `rgba(110,112,118,${0.3 + R() * 0.2})`; ctx.beginPath(); ctx.ellipse(R() * wd, 60 + R() * 120, 120 + R() * 100, 30 + R() * 20, 0, 0, Math.PI * 2); ctx.fill(); }
      water(ctx, wd, h, 440, 'rgba(110,124,128,0.92)', R);
      ctx.fillStyle = 'rgba(240,236,226,0.7)'; for (let i = 0; i < wd / 40; i++) { ctx.beginPath(); ctx.ellipse(R() * wd, 450 + R() * 200, 10 + R() * 12, 2, 0, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case 'gorge': {
      sky(ctx, wd, h, '#e2d6c0', '#ecd8b6', '#e6c8a0');
      // the far wall of the gorge: red sandstone in bands
      ctx.fillStyle = 'rgba(176,110,80,0.75)'; ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= wd + 120; x += 120) ctx.lineTo(x, 200 + Math.sin(x * 0.004) * 40 + R() * 30);
      ctx.lineTo(wd, h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90,50,34,0.3)'; ctx.lineWidth = 1.2; for (let y = 230; y < h; y += 18 + R() * 12) { ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= wd; x += 60) ctx.lineTo(x, y + Math.sin(x * 0.01 + y) * 4); ctx.stroke(); }
      break;
    }
    case 'fields': {
      sky(ctx, wd, h, '#dfe0d4', '#efe8d0', '#f0e2b8'); clouds(ctx, wd, R, 0.18, 40);
      hills(ctx, wd, h, 420, 40, 'rgba(160,160,130,0.6)', 320, 11);
      // the canola: bands of yellow, one behind another, to the edge of the world
      hills(ctx, wd, h, 470, 30, 'rgba(222,196,92,0.85)', 260, 13);
      hills(ctx, wd, h, 520, 24, 'rgba(176,170,110,0.9)', 220, 17);
      hills(ctx, wd, h, 560, 20, 'rgba(230,204,96,0.9)', 200, 19);
      break;
    }
    case 'ward': {
      sky(ctx, wd, h, '#d9d4c6', '#e8dcc0', '#e4d2b0'); clouds(ctx, wd, R);
      // Goosebridge on its hill: towers and a keep, and the leylines shining blue down the slope
      ctx.fillStyle = 'rgba(140,128,110,0.8)';
      for (let x = 100; x < wd; x += 420 + R() * 200) {
        ctx.fillRect(x, 260, 60, 220); ctx.beginPath(); ctx.moveTo(x - 8, 262); ctx.lineTo(x + 30, 210); ctx.lineTo(x + 68, 262); ctx.closePath(); ctx.fill();
        ctx.fillRect(x + 70, 330, 140, 150); for (let c = 0; c < 6; c++) ctx.fillRect(x + 70 + c * 25, 318, 14, 14);
        ctx.strokeStyle = 'rgba(63,95,134,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 30, 480); ctx.quadraticCurveTo(x + 120, 520, x + 200, h); ctx.stroke();
      }
      hills(ctx, wd, h, 480, 30, 'rgba(150,140,118,0.85)', 260, 23);
      break;
    }
    case 'keep': {
      // the chamber below the keep: vaults of dark stone, and water pressing at the walls
      sky(ctx, wd, h, '#3c3a38', '#4a4640', '#56504a', 0);
      ctx.strokeStyle = 'rgba(200,190,170,0.16)'; ctx.lineWidth = 2;
      for (let x = 0; x < wd; x += 260) { ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x, 300); ctx.quadraticCurveTo(x + 130, 120, x + 260, 300); ctx.stroke(); }
      for (let y = 0; y < h; y += 26) for (let x = (y / 26) % 2 ? 0 : 30; x < wd; x += 60) { ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1; ctx.strokeRect(x, y, 60, 26); }
      ctx.fillStyle = 'rgba(70,100,120,0.25)'; ctx.fillRect(0, 520, wd, h - 520);
      break;
    }
    case 'lane': {
      // low tide, morning: a clean sky, the vlei drawn back, gulls
      sky(ctx, wd, h, '#dde2dc', '#efe9d8', '#f3e6c8'); clouds(ctx, wd, R, 0.12);
      const sun = ctx.createRadialGradient(wd * 0.7, 180, 6, wd * 0.7, 180, 280); sun.addColorStop(0, 'rgba(250,220,150,0.55)'); sun.addColorStop(1, 'rgba(250,220,150,0)'); ctx.fillStyle = sun; ctx.fillRect(0, 0, wd, h);
      sunInk(ctx, wd * 0.7, 180, 22, 29);
      hills(ctx, wd, h, 440, 40, 'rgba(150,156,140,0.6)', 300, 29);
      water(ctx, wd, h, 500, 'rgba(176,188,186,0.8)', R);
      break;
    }
    default: break;
  }
}

// ── mid: the near strip ─────────────────────────────────────────────────────

export function paintChapterMid(ctx: C, wd: number, h: number, theme: Theme) {
  const R = rng(97);
  switch (theme) {
    case 'vlei':
      for (let x = 60; x < wd; x += 260 + R() * 260) drownedRoof(ctx, x, 540, 0.8 + R() * 0.5, R);
      water(ctx, wd, h, 540, 'rgba(150,166,168,0.92)', R);
      for (let x = 30; x < wd; x += 90 + R() * 120) reedClump(ctx, x, 560 + R() * 30, 0.9 + R() * 0.4, R);
      break;
    case 'house':
      // windows with shutters, framed pictures, and the knot-hole view of the street under the vlei
      for (let x = 120; x < wd; x += 360 + R() * 160) {
        ctx.fillStyle = 'rgba(160,190,196,0.6)'; ctx.fillRect(x, 220, 90, 120); ctx.strokeStyle = 'rgba(58,34,18,0.6)'; ctx.lineWidth = 2; ctx.strokeRect(x, 220, 90, 120);
        ctx.beginPath(); ctx.moveTo(x + 45, 220); ctx.lineTo(x + 45, 340); ctx.moveTo(x, 280); ctx.lineTo(x + 90, 280); ctx.stroke();
        ctx.fillStyle = 'rgba(63,90,58,0.7)'; ctx.fillRect(x - 30, 220, 26, 120); ctx.fillRect(x + 94, 220, 26, 120);
        ctx.fillStyle = 'rgba(80,110,120,0.35)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + 20 + i * 25, 300 + R() * 20, 5, 0, Math.PI * 2); ctx.fill(); }
        const px = x + 170 + R() * 40; ctx.fillStyle = 'rgba(200,180,140,0.7)'; ctx.fillRect(px, 240, 50, 60); ctx.strokeRect(px, 240, 50, 60);
      }
      break;
    case 'pans':
      // brine wheels and a salt shed, standing on their own reflections
      for (let x = 160; x < wd; x += 420 + R() * 260) {
        ctx.strokeStyle = 'rgba(90,80,70,0.55)'; ctx.lineWidth = 2;
        for (const sgn of [1, -1]) { ctx.beginPath(); ctx.arc(x, 470 - sgn * 0, 40, 0, Math.PI * 2); ctx.stroke(); for (let s = 0; s < 8; s++) { const a = s * Math.PI / 4; ctx.beginPath(); ctx.moveTo(x, 470); ctx.lineTo(x + Math.cos(a) * 40, 470 + Math.sin(a) * 40); ctx.stroke(); } ctx.globalAlpha = 0.35; }
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(200,196,184,0.8)'; ctx.fillRect(x + 90, 450, 60, 40); ctx.strokeRect(x + 90, 450, 60, 40);
      }
      ctx.fillStyle = 'rgba(240,236,226,0.65)'; ctx.fillRect(0, 520, wd, h - 520);
      break;
    case 'pass':
      // great pipes along the kloof, and piston frames rising and falling (painted still)
      for (let x = 40; x < wd; x += 300 + R() * 180) {
        ctx.fillStyle = 'rgba(130,110,90,0.85)'; ctx.fillRect(x, 160, 34, 420); ctx.strokeStyle = 'rgba(58,34,18,0.6)'; ctx.lineWidth = 1.4; ctx.strokeRect(x, 160, 34, 420);
        for (let y = 180; y < 580; y += 60) { ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + 38, y); ctx.stroke(); }
        ctx.fillStyle = 'rgba(160,140,110,0.8)'; ctx.fillRect(x + 80, 380, 90, 16); ctx.fillRect(x + 118, 300, 14, 220); ctx.strokeRect(x + 118, 300, 14, 220);
      }
      ctx.fillStyle = 'rgba(110,96,80,0.7)'; ctx.fillRect(0, 560, wd, h - 560);
      break;
    case 'light':
      // black rocks in the surf, and far out, the lighthouse on its point
      for (let x = 0; x < wd; x += 140 + R() * 160) { ctx.fillStyle = 'rgba(60,60,62,0.85)'; ctx.beginPath(); ctx.moveTo(x, 600); ctx.lineTo(x + 20, 540 - R() * 40); ctx.lineTo(x + 70, 530 - R() * 30); ctx.lineTo(x + 110, 600); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = 'rgba(240,236,226,0.6)'; for (let i = 0; i < wd / 30; i++) { ctx.beginPath(); ctx.ellipse(R() * wd, 590 + R() * 40, 16, 3, 0, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'gorge':
      // the near wall's arches and the river far below
      ctx.fillStyle = 'rgba(150,86,60,0.85)';
      for (let x = 0; x < wd; x += 300) { ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x, 420); ctx.quadraticCurveTo(x + 150, 300, x + 300, 420); ctx.lineTo(x + 300, h); ctx.lineTo(x + 250, h); ctx.lineTo(x + 250, 450); ctx.quadraticCurveTo(x + 150, 370, x + 50, 450); ctx.lineTo(x + 50, h); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = 'rgba(120,150,150,0.6)'; ctx.fillRect(0, 640, wd, h - 640);
      break;
    case 'fields':
      for (let x = 0; x < wd; x += 8) { ctx.strokeStyle = `rgba(${200 + R() * 30},${170 + R() * 30},60,0.7)`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + (R() - 0.5) * 6, 560 - R() * 30); ctx.stroke(); }
      for (let x = 100; x < wd; x += 500 + R() * 300) { ctx.strokeStyle = 'rgba(58,34,18,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 560); ctx.lineTo(x, 470); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 30, 480); ctx.lineTo(x + 30, 480); ctx.stroke(); }
      break;
    case 'ward':
      // the street: gabled fronts, shop signs, the gutter where the leylines run
      for (let x = 20; x < wd; x += 170 + R() * 40) {
        const hh = 150 + R() * 80; ctx.fillStyle = `rgba(${210 + R() * 20},${196 + R() * 20},${170 + R() * 20},0.9)`; ctx.fillRect(x, 560 - hh, 150, hh);
        ctx.strokeStyle = 'rgba(58,34,18,0.5)'; ctx.lineWidth = 1.2; ctx.strokeRect(x, 560 - hh, 150, hh);
        ctx.beginPath(); ctx.moveTo(x - 6, 560 - hh); ctx.lineTo(x + 75, 560 - hh - 50); ctx.lineTo(x + 156, 560 - hh); ctx.closePath(); ctx.fillStyle = 'rgba(150,120,96,0.85)'; ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(80,70,60,0.5)'; ctx.fillRect(x + 20, 560 - hh + 30, 24, 30); ctx.fillRect(x + 100, 560 - hh + 30, 24, 30); ctx.fillRect(x + 60, 500, 30, 60);
      }
      ctx.strokeStyle = 'rgba(63,95,134,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 572); ctx.lineTo(wd, 572); ctx.stroke();
      break;
    case 'keep':
      for (let x = 80; x < wd; x += 340) {
        ctx.fillStyle = 'rgba(90,86,80,0.85)'; ctx.fillRect(x, 200, 46, 420); ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.4; ctx.strokeRect(x, 200, 46, 420);
        ctx.strokeStyle = 'rgba(200,190,170,0.25)'; ctx.beginPath(); ctx.moveTo(x + 46, 260); ctx.quadraticCurveTo(x + 170, 140, x + 294, 260); ctx.stroke();
      }
      break;
    case 'lane':
      for (let x = 40; x < wd; x += 210) {
        const cols = ['#e8c8a0', '#d6dcc4', '#e6d4b8', '#d8c8d0', '#e0d0a8'];
        ctx.fillStyle = cols[Math.floor(R() * cols.length)]; ctx.globalAlpha = 0.6; ctx.fillRect(x, 400, 180, 160); ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(58,34,18,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(x, 400, 180, 160);
      }
      break;
    default: break;
  }
}

// ── the ground, by place ─────────────────────────────────────────────────────

/** How the ground looks in a chapter place, or null for the usual turf and chalk. */
export function chapterGround(ctx: C, s: Solid, theme: Theme, R: () => number, viewH: number): boolean {
  if (!CHAPTER_THEMES.has(theme)) return false;
  const hgt = Math.min(viewH - s.y + 4, s.h);
  const body = () => { ctx.beginPath(); ctx.rect(s.x, s.y, s.w, hgt); };
  const FILL: Partial<Record<Theme, string>> = { vlei: '#b48a6e', house: '#a88a64', pans: '#e6e0d2', pass: '#8c8272', light: '#77726a', gorge: '#c48a66', fields: '#c4ac7c', ward: '#b6aa94', keep: '#7e786e', lane: '#bcb09a' };
  ctx.fillStyle = FILL[theme]!; body(); ctx.fill();
  ctx.save(); body(); ctx.clip();
  ctx.strokeStyle = 'rgba(58,34,18,0.35)'; ctx.lineWidth = 1;
  if (theme === 'vlei') {
    // a roof of old clay tiles, row on row
    for (let y = s.y + 12; y < s.y + hgt; y += 14) { ctx.beginPath(); for (let x = s.x + ((y / 14) % 2) * 12; x < s.x + s.w; x += 24) { ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 12, y + 8, x + 24, y); } ctx.stroke(); }
  } else if (theme === 'house') {
    for (let y = s.y + 18; y < s.y + hgt; y += 18) { ctx.beginPath(); ctx.moveTo(s.x, y); ctx.lineTo(s.x + s.w, y); ctx.stroke(); for (let x = s.x + ((y / 18) % 3) * 40; x < s.x + s.w; x += 120) { ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x, y); ctx.stroke(); } }
  } else if (theme === 'pans') {
    // salt crust cracked into plates
    for (let i = 0; i < s.w / 30; i++) { const x = s.x + R() * s.w, y = s.y + R() * hgt; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 20 + R() * 20, y + (R() - 0.5) * 20); ctx.lineTo(x + 10, y + 20 + R() * 10); ctx.stroke(); }
  } else if (theme === 'pass') {
    for (let x = s.x + 30; x < s.x + s.w; x += 60) { ctx.beginPath(); ctx.moveTo(x, s.y); ctx.lineTo(x, s.y + hgt); ctx.stroke(); }
    ctx.fillStyle = 'rgba(58,34,18,0.5)'; for (let x = s.x + 10; x < s.x + s.w; x += 20) { ctx.beginPath(); ctx.arc(x, s.y + 8, 1.8, 0, Math.PI * 2); ctx.fill(); }
  } else if (theme === 'gorge') {
    for (let y = s.y + 10; y < s.y + hgt; y += 12 + R() * 10) { ctx.beginPath(); ctx.moveTo(s.x, y); for (let x = s.x; x <= s.x + s.w; x += 40) ctx.lineTo(x, y + (R() - 0.5) * 4); ctx.stroke(); }
  } else if (theme === 'ward' || theme === 'lane' || theme === 'keep') {
    // cobbles, or the keep's flagstones
    const cw = theme === 'keep' ? 60 : 22, ch = theme === 'keep' ? 30 : 14;
    for (let y = s.y; y < s.y + hgt; y += ch) for (let x = s.x + (((y - s.y) / ch) % 2) * cw / 2; x < s.x + s.w; x += cw) { ctx.beginPath(); ctx.roundRect(x + 1, y + 1, cw - 2, ch - 2, theme === 'keep' ? 2 : 5); ctx.stroke(); }
  } else {
    hatch(ctx, body, [s.x, s.y, s.w, hgt], 0.9, 3.2, 0.5, INK2, R);
  }
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.w, s.y); ctx.stroke();
  ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, viewH); ctx.moveTo(s.x + s.w, s.y); ctx.lineTo(s.x + s.w, viewH); ctx.stroke();
  if (theme === 'fields' || theme === 'vlei') {
    // grass, or moss on the tiles, and in the fields yellow flowers
    for (let x = s.x + 4; x < s.x + s.w - 4; x += 7 + R() * 9) R();
    turf(ctx, s.x, s.x + s.w, s.y, Math.round(s.x * 7 + s.y), grassTone(theme));
    if (theme === 'fields') for (let x = s.x + 10; x < s.x + s.w - 10; x += 14 + R() * 20) { ctx.fillStyle = '#e0bc3c'; ctx.beginPath(); ctx.arc(x, s.y - 8 - R() * 6, 2.6, 0, Math.PI * 2); ctx.fill(); }
  }
  if (theme === 'ward') { ctx.strokeStyle = 'rgba(63,95,134,0.7)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(s.x, s.y + 6); ctx.lineTo(s.x + s.w, s.y + 6); ctx.stroke(); }
  return true;
}

// ── set pieces on the stage ─────────────────────────────────────────────────

/** Scenery of the later chapters, painted into the stage. Returns false if the kind is not one of these. */
export function paintChapterDecor(ctx: C, d: Decor, R: () => number): boolean {
  switch (d.kind) {
    case 'reeds': reedClump(ctx, d.x, d.y, d.h ?? 1, R, 'rgba(70,76,46,0.95)'); return true;
    case 'roof': drownedRoof(ctx, d.x, d.y, d.h ?? 1.6, R); return true;
    case 'house14': house14(ctx, d.x, d.y, d.w ?? 180, d.text?.[0] ?? '', !!d.lit, R); return true;
    case 'pipe': pipe(ctx, d.x, d.y, d.h ?? 1); return true;
    case 'lighthouse': lighthouse(ctx, d.x, d.y, R); return true;
    case 'arch': arch(ctx, d.x, d.y, d.w ?? 220, R); return true;
    case 'canola': for (let i = 0; i < (d.w ?? 120) / 6; i++) { const x = d.x + i * 6 + (R() - 0.5) * 3; ctx.strokeStyle = 'rgba(90,110,50,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, d.y); ctx.lineTo(x + (R() - 0.5) * 4, d.y - 30 - R() * 24); ctx.stroke(); ctx.fillStyle = '#e2c040'; ctx.beginPath(); ctx.arc(x, d.y - 32 - R() * 24, 3.4, 0, Math.PI * 2); ctx.fill(); } return true;
    case 'leytower': leyTower(ctx, d.x, d.y, R); return true;
    case 'wheel': harbourWheel(ctx, d.x, d.y, d.h ?? 1); return true;
    case 'stove': stove(ctx, d.x, d.y); return true;
    case 'door': keeperDoor(ctx, d.x, d.y, R); return true;
    default: return false;
  }
}
function house14(ctx: C, x: number, g: number, w: number, num: string, lit: boolean, R: () => number) {
  const h = 130, top = g - h;
  ctx.fillStyle = '#ebe0c8'; ctx.fillRect(x, top, w, h); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(x, top, w, h);
  const roof = () => { ctx.beginPath(); ctx.moveTo(x - 10, top + 2); ctx.lineTo(x + w / 2, top - 56); ctx.lineTo(x + w + 10, top + 2); ctx.closePath(); };
  ctx.fillStyle = '#a88068'; roof(); ctx.fill(); hatch(ctx, roof, [x - 10, top - 56, w + 20, 58], 0.3, 3, 0.5, INK2, R); ctx.strokeStyle = INK; roof(); ctx.stroke();
  ctx.fillStyle = '#4a6a8a'; ctx.fillRect(x + w / 2 - 15, g - 58, 30, 58); ctx.strokeRect(x + w / 2 - 15, g - 58, 30, 58);
  ctx.fillStyle = lit ? 'rgba(250,214,130,0.9)' : 'rgba(200,214,220,0.8)';
  for (const wx of [x + 18, x + w - 52]) { ctx.fillRect(wx, top + 30, 34, 40); ctx.strokeRect(wx, top + 30, 34, 40); ctx.beginPath(); ctx.moveTo(wx + 17, top + 30); ctx.lineTo(wx + 17, top + 70); ctx.stroke(); }
  if (num) { ctx.fillStyle = GOLD; ctx.beginPath(); ctx.ellipse(x + w / 2, g - 70, 11, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; ctx.font = 'bold 11px Palatino, Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(num, x + w / 2, g - 66); }
  ctx.fillStyle = '#c9bba0'; ctx.fillRect(x + w / 2 - 22, g - 6, 44, 6); ctx.strokeRect(x + w / 2 - 22, g - 6, 44, 6);
}
function pipe(ctx: C, x: number, g: number, k: number) {
  const h = 260 * k;
  ctx.fillStyle = '#9a8a74'; ctx.fillRect(x - 18, g - h, 36, h); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(x - 18, g - h, 36, h);
  for (let y = g - h + 20; y < g; y += 50) { ctx.fillStyle = '#7e6e5a'; ctx.fillRect(x - 22, y, 44, 10); ctx.strokeRect(x - 22, y, 44, 10); }
  // a gauge, the needle above the painted red line
  const gy = g - h * 0.55;
  ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(x + 34, gy, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = RED; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x + 34, gy, 13, -0.4, -0.1); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x + 34, gy); ctx.lineTo(x + 46, gy - 8); ctx.stroke();
  ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 18, gy); ctx.lineTo(x + 18 + 0, gy); ctx.stroke();
}
function lighthouse(ctx: C, x: number, g: number, R: () => number) {
  const body = () => { ctx.beginPath(); ctx.moveTo(x - 46, g); ctx.lineTo(x - 26, g - 340); ctx.lineTo(x + 26, g - 340); ctx.lineTo(x + 46, g); ctx.closePath(); };
  ctx.fillStyle = '#efe8d8'; body(); ctx.fill();
  ctx.save(); body(); ctx.clip(); ctx.fillStyle = RED; for (let y = g - 300; y < g; y += 120) ctx.fillRect(x - 60, y, 120, 44); ctx.restore();
  hatch(ctx, body, [x - 46, g - 340, 92, 340], 1.4, 3, 0.4, INK2, R); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; body(); ctx.stroke();
  ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x - 34, g - 352, 68, 12); ctx.strokeRect(x - 34, g - 352, 68, 12);
  const lg = ctx.createRadialGradient(x, g - 376, 4, x, g - 376, 60); lg.addColorStop(0, 'rgba(255,230,150,0.95)'); lg.addColorStop(1, 'rgba(255,230,150,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(x, g - 376, 60, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(x - 22, g - 398, 44, 46);
  ctx.fillStyle = '#3a3a3a'; ctx.beginPath(); ctx.moveTo(x - 28, g - 398); ctx.lineTo(x, g - 424); ctx.lineTo(x + 28, g - 398); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,232,160,0.18)'; ctx.beginPath(); ctx.moveTo(x, g - 376); ctx.lineTo(x - 600, g - 460); ctx.lineTo(x - 600, g - 300); ctx.closePath(); ctx.fill();
}
function arch(ctx: C, x: number, g: number, w: number, R: () => number) {
  const h = 200;
  const a = () => { ctx.beginPath(); ctx.moveTo(x, g); ctx.lineTo(x, g - h * 0.6); ctx.quadraticCurveTo(x + w / 2, g - h * 1.25, x + w, g - h * 0.6); ctx.lineTo(x + w, g); ctx.lineTo(x + w - 36, g); ctx.lineTo(x + w - 36, g - h * 0.55); ctx.quadraticCurveTo(x + w / 2, g - h * 1.02, x + 36, g - h * 0.55); ctx.lineTo(x + 36, g); ctx.closePath(); };
  ctx.fillStyle = '#c99070'; a(); ctx.fill(); hatch(ctx, a, [x, g - h * 1.25, w, h * 1.25], 0.1, 4, 0.5, 'rgba(90,50,34,0.4)', R); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; a(); ctx.stroke();
  // scaffold poles beside it
  ctx.strokeStyle = '#6e5640'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 20, g); ctx.lineTo(x - 20, g - 170); ctx.moveTo(x - 40, g); ctx.lineTo(x - 40, g - 150); ctx.moveTo(x - 46, g - 100); ctx.lineTo(x - 14, g - 100); ctx.stroke();
}
function leyTower(ctx: C, x: number, g: number, R: () => number) {
  const b = () => { ctx.beginPath(); ctx.moveTo(x - 24, g); ctx.lineTo(x - 18, g - 150); ctx.lineTo(x + 18, g - 150); ctx.lineTo(x + 24, g); ctx.closePath(); };
  ctx.fillStyle = '#d6ccb6'; b(); ctx.fill(); hatch(ctx, b, [x - 24, g - 150, 48, 150], 1.3, 3, 0.4, INK2, R); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; b(); ctx.stroke();
  ctx.fillStyle = '#8a7a62'; ctx.beginPath(); ctx.moveTo(x - 26, g - 150); ctx.lineTo(x, g - 190); ctx.lineTo(x + 26, g - 150); ctx.closePath(); ctx.fill(); ctx.stroke();
  const gl = ctx.createRadialGradient(x, g - 120, 2, x, g - 120, 26); gl.addColorStop(0, 'rgba(120,160,220,0.9)'); gl.addColorStop(1, 'rgba(120,160,220,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, g - 120, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = BLUE; ctx.beginPath(); ctx.arc(x, g - 120, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // the tower rail
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 40, g - 30); ctx.lineTo(x + 40, g - 30); ctx.moveTo(x - 40, g - 30); ctx.lineTo(x - 40, g); ctx.moveTo(x + 40, g - 30); ctx.lineTo(x + 40, g); ctx.stroke();
}
export function harbourWheel(ctx: C, x: number, g: number, k = 1) {
  const r = 50 * k, cy = g - r - 10;
  ctx.strokeStyle = INK; ctx.lineWidth = 6 * k; ctx.beginPath(); ctx.arc(x, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#7a6448'; ctx.lineWidth = 4 * k; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * k;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke(); ctx.beginPath(); ctx.arc(x + Math.cos(a) * (r + 8 * k), cy + Math.sin(a) * (r + 8 * k), 5 * k, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = '#5e4a38'; ctx.beginPath(); ctx.arc(x, cy, 9 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 4 * k; ctx.beginPath(); ctx.moveTo(x - 20 * k, g); ctx.lineTo(x, cy); ctx.lineTo(x + 20 * k, g); ctx.stroke();
}
function stove(ctx: C, x: number, g: number) {
  ctx.fillStyle = '#3e3a36'; ctx.fillRect(x, g - 70, 90, 70); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(x, g - 70, 90, 70);
  ctx.fillRect(x + 66, g - 170, 16, 100); ctx.strokeRect(x + 66, g - 170, 16, 100);
  const gl = ctx.createRadialGradient(x + 30, g - 30, 2, x + 30, g - 30, 26); gl.addColorStop(0, 'rgba(250,160,80,0.9)'); gl.addColorStop(1, 'rgba(250,160,80,0)'); ctx.fillStyle = gl; ctx.fillRect(x + 4, g - 56, 52, 52);
  ctx.fillStyle = '#5a5048'; ctx.beginPath(); ctx.ellipse(x + 30, g - 74, 22, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}
function keeperDoor(ctx: C, x: number, g: number, R: () => number) {
  const w = 110, h = 220;
  ctx.fillStyle = '#5a4634'; ctx.fillRect(x, g - h, w, h); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, g - h, w, h);
  hatch(ctx, () => { ctx.beginPath(); ctx.rect(x, g - h, w, h); }, [x, g - h, w, h], Math.PI / 2, 5, 0.5, 'rgba(0,0,0,0.4)', R);
  ctx.strokeStyle = '#2e2620'; ctx.lineWidth = 6; for (const y of [g - h + 40, g - 60]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke(); }
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(x + 18, g - h / 2, 6, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
  // water seeping round its edges
  ctx.strokeStyle = 'rgba(120,160,190,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + w + 2, g - h); ctx.lineTo(x + w + 2, g); ctx.moveTo(x - 2, g - h + 10); ctx.lineTo(x - 2, g); ctx.stroke();
}

/** A chapter's objective piece where it lies: a glowing ink seal behind it, and its own small drawing, bobbing. */
export function drawToken(ctx: C, it: { x: number; y: number; w: number; h: number; shape?: string }, t: number) {
  const x = it.x + it.w / 2, y = it.y + it.h / 2 + Math.sin(t * 2.4 + it.x) * 3;
  const gl = ctx.createRadialGradient(x, y, 2, x, y, 30); gl.addColorStop(0, 'rgba(250,226,150,0.8)'); gl.addColorStop(1, 'rgba(250,226,150,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  switch (it.shape) {
    case 'door': ctx.fillStyle = '#7a5e44'; ctx.fillRect(-10, -16, 20, 32); ctx.strokeRect(-10, -16, 20, 32); ctx.fillStyle = GOLD; ctx.fillRect(-5, -10, 10, 7); ctx.strokeRect(-5, -10, 10, 7); ctx.beginPath(); ctx.arc(6, 3, 1.6, 0, Math.PI * 2); ctx.stroke(); break;
    case 'flag': ctx.beginPath(); ctx.moveTo(-8, 16); ctx.lineTo(-8, -16); ctx.stroke(); ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(-8, -16); ctx.quadraticCurveTo(4, -18 + Math.sin(t * 6) * 3, 14, -12); ctx.lineTo(-8, -4); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
    case 'bulb': ctx.fillStyle = '#b8a070'; ctx.beginPath(); ctx.ellipse(0, 4, 11, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(-4, -14, 2, -18); ctx.stroke(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-3, 3, 1.4, 0, Math.PI * 2); ctx.arc(4, 3, 1.4, 0, Math.PI * 2); ctx.fill(); break;
    case 'bell': ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(-12, 10); ctx.quadraticCurveTo(-10, -14, 0, -14); ctx.quadraticCurveTo(10, -14, 12, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 13, 3, 0, Math.PI * 2); ctx.fill(); break;
    case 'lever': ctx.fillStyle = '#6e6458'; ctx.fillRect(-12, 6, 24, 10); ctx.strokeRect(-12, 6, 24, 10); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(10, -14); ctx.stroke(); ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(10, -15, 4, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 1; ctx.stroke(); break;
    case 'wheel': ctx.rotate(t * 0.8); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1.6; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13); ctx.stroke(); } ctx.fillStyle = '#7a6448'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); break;
    case 'page': ctx.rotate(Math.sin(t * 2) * 0.15); ctx.fillStyle = PAPER; ctx.fillRect(-11, -14, 22, 28); ctx.strokeRect(-11, -14, 22, 28); ctx.strokeStyle = BLUE; ctx.lineWidth = 1; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-7, -8 + i * 6); ctx.quadraticCurveTo(0, -11 + i * 6, 7, -8 + i * 6); ctx.stroke(); } break;
    case 'stone': ctx.fillStyle = '#c9a07e'; ctx.beginPath(); ctx.moveTo(-14, 12); ctx.lineTo(-10, -12); ctx.lineTo(10, -12); ctx.lineTo(14, 12); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(4, 4); ctx.moveTo(4, -4); ctx.lineTo(-4, 4); ctx.stroke(); break;
    case 'post': ctx.fillStyle = '#8a6e50'; ctx.fillRect(-5, -16, 10, 32); ctx.strokeRect(-5, -16, 10, 32); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -4, 9, 4, 0, 0, Math.PI * 2); ctx.stroke(); break;
    case 'drop': ctx.fillStyle = BLUE; ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(12, 0, 8, 8); ctx.arc(0, 6, 9, 0.2, Math.PI - 0.2); ctx.quadraticCurveTo(-12, 0, 0, -16); ctx.fill(); ctx.stroke(); break;
    default: ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
