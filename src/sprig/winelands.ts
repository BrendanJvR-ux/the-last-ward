// The Winelands, beyond the downs: a late-summer afternoon in the valleys of the Western Cape. Blue-grey fold
// mountains stand ragged behind slopes striped with vineyards; white Cape Dutch gables sit among old oaks, and
// along the road the vines grow on their trellises, heavy with grapes at harvest.
import { INK, INK2, rng, hatch } from '../ink';
import { farmhouse } from './cape';

type C = CanvasRenderingContext2D;
const GRAPE = '#5b3550', GRAPE2 = '#7a4a68', LEAF = '#7f8a48', LEAF2 = '#a0a35a';

/** The sky and the mountains, painted once into the far strip. */
export function paintVinesFar(ctx: C, wd: number, h: number) {
  const R = rng(61);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#e8e4d6'); sky.addColorStop(0.45, '#f6ead0'); sky.addColorStop(1, '#f3e4c4');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, wd, h);
  const sun = ctx.createRadialGradient(wd * 0.25, 260, 8, wd * 0.25, 260, 360);
  sun.addColorStop(0, 'rgba(252,214,140,0.65)'); sun.addColorStop(1, 'rgba(252,214,140,0)');
  ctx.fillStyle = sun; ctx.fillRect(0, 0, wd, h);
  // thin high cloud, inked in a few strokes
  ctx.strokeStyle = 'rgba(58,34,18,0.16)'; ctx.lineWidth = 1;
  for (let i = 0; i < wd / 320; i++) {
    const x = R() * wd, y = 50 + R() * 80, L = 120 + R() * 160;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x + k * 10, y + k * 5); ctx.quadraticCurveTo(x + L / 2, y + k * 5 - 6, x + L - k * 14, y + k * 5); ctx.stroke(); }
  }
  // three ranges of fold mountains, far to near: ragged crests, sheer kloofs, blue going to violet-brown
  range(ctx, wd, R, 300, 150, 'rgba(190,198,212,0.6)', 0.07, 61);
  range(ctx, wd, R, 360, 120, 'rgba(176,172,190,0.7)', 0.11, 67);
  range(ctx, wd, R, 430, 80, 'rgba(190,178,154,0.8)', 0.14, 71);
  const haze = ctx.createLinearGradient(0, 400, 0, 480);
  haze.addColorStop(0, 'rgba(220,206,170,0)'); haze.addColorStop(1, 'rgba(210,198,156,0.9)');
  ctx.fillStyle = haze; ctx.fillRect(0, 400, wd, 80); ctx.fillStyle = 'rgba(210,198,156,0.9)'; ctx.fillRect(0, 480, wd, h - 480);
}
/** One range: peaks and crags along a ridge at `base`, up to `amp` high, hatched down its kloofs. */
function range(ctx: C, wd: number, R: () => number, base: number, amp: number, col: string, ink: number, seed: number) {
  const r = rng(seed), pts: [number, number][] = [];
  for (let x = -40; x <= wd + 80; x += 30 + r() * 50) {
    const peak = r() < 0.18 ? 1 : 0.35 + r() * 0.45;
    pts.push([x, base - amp * peak + (r() - 0.5) * 12]);
  }
  const shape = () => { ctx.beginPath(); ctx.moveTo(-40, 560); for (const [x, y] of pts) ctx.lineTo(x, y); ctx.lineTo(wd + 80, 560); ctx.closePath(); };
  ctx.fillStyle = col; shape(); ctx.fill();
  hatch(ctx, shape, [-40, base - amp, wd + 120, 560 - base + amp], Math.PI / 2.2, 6, 0.7, `rgba(58,34,18,${ink})`, R);
  ctx.save(); shape(); ctx.clip();
  // kloofs: dark clefts running down from the notches between peaks
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]; if (y < pts[i - 1][1] && y < pts[i + 1][1]) continue;
    ctx.fillStyle = `rgba(58,40,40,${ink * 0.8})`; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y); ctx.lineTo(x + 10 + r() * 10, y + 60 + r() * 60); ctx.lineTo(x - 8, y + 50 + r() * 40); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = `rgba(58,34,18,${ink * 2})`; ctx.lineWidth = 1.4; ctx.beginPath(); for (const [x, y] of pts) ctx.lineTo(x, y); ctx.stroke();
}

/** The near valley, painted once into the middle strip: vineyard slopes, oaks, cypresses and white farmsteads. */
export function paintVinesMid(ctx: C, wd: number, h: number) {
  const R = rng(63);
  const hill = (base: number, amp: number, col: string, step: number, seed: number) => {
    const r = rng(seed), pts: [number, number][] = [];
    for (let x = 0; x <= wd + step; x += step) pts.push([x, base - amp * (0.3 + r() * 0.7)]);
    const shape = () => { ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, pts[0][1]); for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; ctx.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 12, x1, y1); } ctx.lineTo(wd, h); ctx.closePath(); };
    ctx.fillStyle = col; shape(); ctx.fill();
    return shape;
  };
  // the far slope: vine rows as fine stripes following the hill
  const far = hill(470, 60, 'rgba(198,192,136,0.9)', 320, 5);
  ctx.save(); far(); ctx.clip();
  ctx.strokeStyle = 'rgba(118,130,70,0.4)'; ctx.lineWidth = 1.6;
  for (let x = -200; x < wd + 200; x += 9) { ctx.beginPath(); ctx.moveTo(x, 520); ctx.lineTo(x + 70, 400); ctx.stroke(); }
  ctx.restore();
  for (let x = 120; x < wd; x += 300 + R() * 380) {
    const kind = R();
    if (kind < 0.3) { ctx.save(); ctx.translate(x, 470); ctx.scale(0.45, 0.45); farmhouse(ctx, 0, 0, R); ctx.restore(); for (let i = 0; i < 3; i++) oakClump(ctx, x - 40 + i * 120 + R() * 30, 470, 0.5 + R() * 0.2, R); }
    else if (kind < 0.65) for (let i = 0; i < 2 + R() * 3; i++) oakClump(ctx, x + i * 46, 476, 0.45 + R() * 0.25, R);
    else for (let i = 0; i < 4; i++) cypress(ctx, x + i * 22, 478, 0.6 + R() * 0.2);
  }
  // the near slope: wider rows, bending over the curve of the hill
  const near = hill(540, 40, 'rgba(210,198,146,0.94)', 260, 9);
  ctx.save(); near(); ctx.clip();
  ctx.strokeStyle = 'rgba(126,136,72,0.42)'; ctx.lineWidth = 2.6;
  for (let x = -260; x < wd + 260; x += 16) { ctx.beginPath(); ctx.moveTo(x, 640); ctx.quadraticCurveTo(x + 40, 560, x + 120, 480); ctx.stroke(); }
  ctx.restore();
}
function oakClump(ctx: C, x: number, y: number, k: number, R: () => number) {
  ctx.strokeStyle = 'rgba(58,34,18,0.55)'; ctx.lineWidth = 4 * k; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 2, y - 40 * k); ctx.stroke();
  for (let i = 0; i < 6; i++) { ctx.fillStyle = `rgba(${112 + i * 5},${124 + i * 4},${76 + i * 3},0.85)`; ctx.beginPath(); ctx.arc(x + (R() - 0.5) * 60 * k, y - 60 * k - R() * 40 * k, (22 + R() * 14) * k, 0, Math.PI * 2); ctx.fill(); }
}
function cypress(ctx: C, x: number, y: number, k: number) {
  ctx.fillStyle = 'rgba(96,110,66,0.88)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 12 * k, y - 50 * k, x, y - 120 * k); ctx.quadraticCurveTo(x + 12 * k, y - 50 * k, x, y); ctx.fill();
  ctx.strokeStyle = 'rgba(58,34,18,0.4)'; ctx.lineWidth = 0.8; ctx.stroke();
}

// ── scenery painted once into the stage ─────────────────────────────────────

/** A row of vines on a trellis, `w` long, its canes heavy with leaves and bunches of black grapes. */
export function vineRow(ctx: C, x: number, g: number, w: number, seed: number) {
  const R = rng(seed);
  // posts and two wires
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  for (let px = x; px <= x + w; px += 110) { ctx.beginPath(); ctx.moveTo(px, g); ctx.lineTo(px, g - 74); ctx.stroke(); }
  ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x, g - 70); ctx.lineTo(x + w, g - 70); ctx.moveTo(x, g - 46); ctx.lineTo(x + w, g - 46); ctx.stroke();
  // each stock: a twisted trunk up to the lower wire, then canes along the wires
  for (let sx = x + 26; sx < x + w - 10; sx += 55) {
    ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, g); ctx.bezierCurveTo(sx - 6, g - 16, sx + 6, g - 30, sx, g - 46); ctx.stroke();
    ctx.strokeStyle = '#6e5640'; ctx.lineWidth = 2.8; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(sx, g - 46); ctx.quadraticCurveTo(sx - 16, g - 54, sx - 28, g - 48); ctx.moveTo(sx, g - 46); ctx.quadraticCurveTo(sx + 16, g - 54, sx + 28, g - 48); ctx.stroke();
  }
  // the canopy: a hedge of vine leaves between and above the wires
  for (let lx = x + 6; lx < x + w - 6; lx += 9 + R() * 6) vineLeaf(ctx, lx, g - 50 - R() * 30, (R() - 0.5) * 1.4, 7 + R() * 4, R() < 0.25);
  // the bunches, hanging under the canopy
  for (let bx = x + 20 + R() * 20; bx < x + w - 14; bx += 30 + R() * 40) grapeBunch(ctx, bx, g - 46 + R() * 4, 0.9 + R() * 0.4, R);
}
/** A vine leaf: five-lobed, veined from the stalk. */
export function vineLeaf(ctx: C, x: number, y: number, a: number, s: number, autumn = false) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s / 10, s / 10);
  const p = () => {
    ctx.beginPath(); ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(-9, 6, -10, -1); ctx.quadraticCurveTo(-7, -2, -7, -5); ctx.quadraticCurveTo(-6, -10, -2, -9);
    ctx.quadraticCurveTo(0, -13, 2, -9); ctx.quadraticCurveTo(6, -10, 7, -5); ctx.quadraticCurveTo(7, -2, 10, -1); ctx.quadraticCurveTo(9, 6, 0, 6); ctx.closePath();
  };
  ctx.fillStyle = autumn ? '#c09a4a' : LEAF; p(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 0.9; p(); ctx.stroke();
  ctx.strokeStyle = 'rgba(58,34,18,0.55)'; ctx.lineWidth = 0.6; ctx.beginPath();
  for (const [ex, ey] of [[0, -9], [-7, -4], [7, -4], [-8, 2], [8, 2]]) { ctx.moveTo(0, 4); ctx.lineTo(ex, ey); }
  ctx.stroke();
  ctx.fillStyle = LEAF2; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.ellipse(-2, -3, 3, 4, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
/** A bunch of black grapes, narrowing to its tip, with a curl of tendril. */
export function grapeBunch(ctx: C, x: number, y: number, k: number, R: () => number = rng(5)) {
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 2); ctx.moveTo(0, -2); ctx.quadraticCurveTo(6, -6, 5, -1); ctx.stroke();
  const rows = [4, 4, 3, 3, 2, 1];
  rows.forEach((n, j) => {
    for (let i = 0; i < n; i++) {
      const gx = (i - (n - 1) / 2) * 5 + (R() - 0.5), gy = 5 + j * 4.4;
      ctx.fillStyle = (i + j) % 3 ? GRAPE : GRAPE2; ctx.beginPath(); ctx.arc(gx, gy, 2.9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.fillStyle = 'rgba(230,220,240,0.5)'; ctx.beginPath(); ctx.arc(gx - 0.9, gy - 1, 0.8, 0, Math.PI * 2); ctx.fill();
    }
  });
  ctx.restore();
}

/** A Cape Dutch homestead set back from the road: whitewashed walls, a thatched roof, a tall curled gable over the door. */
export function homestead(ctx: C, x: number, g: number, R: () => number) {
  const w = 320, h = 96, top = g - h;
  ctx.fillStyle = 'rgba(58,34,18,0.18)'; ctx.fillRect(x + 10, top + 10, w, h - 10);
  ctx.fillStyle = '#f3ecdb'; ctx.fillRect(x, top, w, h); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(x, top, w, h);
  // thatch, with its ridge
  const th = () => { ctx.beginPath(); ctx.moveTo(x - 14, top + 4); ctx.lineTo(x + 34, top - 66); ctx.lineTo(x + w - 34, top - 66); ctx.lineTo(x + w + 14, top + 4); ctx.closePath(); };
  ctx.fillStyle = '#a48c62'; th(); ctx.fill(); hatch(ctx, th, [x - 14, top - 66, w + 28, 70], 1.35, 2.6, 0.6, INK2, R); ctx.strokeStyle = INK; th(); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 34, top - 66); ctx.lineTo(x + w - 34, top - 66); ctx.stroke();
  // the end chimneys
  for (const cx of [x + 18, x + w - 32]) { ctx.fillStyle = '#f3ecdb'; ctx.fillRect(cx, top - 54, 14, 40); ctx.lineWidth = 1.4; ctx.strokeRect(cx, top - 54, 14, 40); }
  // the front gable: curls, a scroll at each shoulder, a round top, a niche
  const gx = x + w / 2;
  const gable = () => {
    ctx.beginPath(); ctx.moveTo(gx - 46, top + 2); ctx.lineTo(gx - 46, top - 50);
    ctx.bezierCurveTo(gx - 62, top - 54, gx - 60, top - 76, gx - 42, top - 74); ctx.quadraticCurveTo(gx - 38, top - 90, gx - 26, top - 92);
    ctx.bezierCurveTo(gx - 30, top - 106, gx - 14, top - 112, gx - 12, top - 104); ctx.quadraticCurveTo(gx, top - 130, gx + 12, top - 104);
    ctx.bezierCurveTo(gx + 14, top - 112, gx + 30, top - 106, gx + 26, top - 92); ctx.quadraticCurveTo(gx + 38, top - 90, gx + 42, top - 74);
    ctx.bezierCurveTo(gx + 60, top - 76, gx + 62, top - 54, gx + 46, top - 50); ctx.lineTo(gx + 46, top + 2); ctx.closePath();
  };
  ctx.fillStyle = '#f8f2e4'; gable(); ctx.fill(); ctx.lineWidth = 1.6; gable(); ctx.stroke();
  ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(gx - 40, top - 56); ctx.lineTo(gx + 40, top - 56); ctx.stroke();
  ctx.beginPath(); ctx.arc(gx, top - 82, 8, Math.PI, 0); ctx.lineTo(gx + 8, top - 68); ctx.lineTo(gx - 8, top - 68); ctx.closePath(); ctx.fillStyle = 'rgba(58,34,18,0.6)'; ctx.fill(); ctx.stroke();
  // the green front door under a fanlight, and the shuttered sash windows
  ctx.fillStyle = '#3f5a3a'; ctx.fillRect(gx - 14, g - 56, 28, 56); ctx.lineWidth = 1.4; ctx.strokeRect(gx - 14, g - 56, 28, 56);
  ctx.beginPath(); ctx.moveTo(gx, g - 28); ctx.lineTo(gx, g); ctx.stroke();
  ctx.fillStyle = 'rgba(250,214,130,0.8)'; ctx.beginPath(); ctx.arc(gx, g - 56, 14, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  for (const wx of [x + 40, x + 92, gx + 62, gx + 114]) {
    ctx.fillStyle = 'rgba(250,240,210,0.9)'; ctx.fillRect(wx, g - 66, 22, 34); ctx.strokeRect(wx, g - 66, 22, 34);
    ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(wx + 11, g - 66); ctx.lineTo(wx + 11, g - 32); ctx.moveTo(wx, g - 49); ctx.lineTo(wx + 22, g - 49); ctx.stroke(); ctx.lineWidth = 1.4;
    ctx.fillStyle = '#3f5a3a'; ctx.fillRect(wx - 9, g - 66, 8, 34); ctx.strokeRect(wx - 9, g - 66, 8, 34); ctx.fillRect(wx + 23, g - 66, 8, 34); ctx.strokeRect(wx + 23, g - 66, 8, 34);
  }
  // the low werf wall in front, whitewashed
  ctx.fillStyle = '#efe6d2'; ctx.fillRect(x - 40, g - 18, w + 80, 18); ctx.lineWidth = 1.2; ctx.strokeRect(x - 40, g - 18, w + 80, 18);
  ctx.fillStyle = 'rgba(58,34,18,0.12)'; ctx.fillRect(x - 40, g - 6, w + 80, 6);
}
/** A pair of old oak barrels on their sides by the cellar door. */
export function casks(ctx: C, x: number, g: number) {
  for (const [dx, dy] of [[0, 0], [44, 0], [22, -34]] as [number, number][]) {
    const cx = x + dx, cy = g - 17 + dy;
    ctx.fillStyle = '#9a7650'; ctx.beginPath(); ctx.ellipse(cx, cy, 22, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.lineWidth = 0.7; ctx.beginPath(); for (const k of [-0.55, 0, 0.55]) { ctx.moveTo(cx - 22, cy + k * 17); ctx.quadraticCurveTo(cx, cy + k * 21, cx + 22, cy + k * 17); } ctx.stroke();
    ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 12, cy - 14); ctx.quadraticCurveTo(cx - 16, cy, cx - 12, cy + 14); ctx.moveTo(cx + 12, cy - 14); ctx.quadraticCurveTo(cx + 16, cy, cx + 12, cy + 14); ctx.stroke();
  }
}
