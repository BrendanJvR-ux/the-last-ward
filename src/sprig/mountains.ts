// Mountains in pen and ink, lit from the upper left like everything else: each peak's left flank catches the light
// and its right flank falls into shade, hatched along the fall of the slope; spurs run down from the peaks and gullies
// from the notches between them; strata cross the rock; the crest is inked hard and the foot fades into the haze.
// Each has its own random seed, so it never disturbs what is painted after it.
import { rng } from '../ink';

type C = CanvasRenderingContext2D;

export interface RockTone { lit: string; body: string; shade: string; ink: string; haze: string }

/**
 * A range along the ridge `pts` (left to right, each [x, y]), filled down to `bottom`. `ink` is how strong its lines
 * are (fainter farther off); `strata` tilts the bedding lines across it (leave it out for none).
 */
export function ridgeInk(ctx: C, raw: [number, number][], bottom: number, tone: RockTone, seed: number, o: { ink?: number; strata?: number; lw?: number } = {}) {
  const R = rng(seed), ink = o.ink ?? 1, lw = o.lw ?? 1;
  if (raw.length < 2) return;
  // the main peaks and notches, then the crest broken up between them into smaller crags
  const peaks: number[] = [], pts: [number, number][] = [];
  for (let i = 0; i < raw.length; i++) {
    const [x, y] = raw[i];
    if (i > 0) {
      const [px, py] = raw[i - 1], L = x - px, n = Math.max(1, Math.round(L / (14 * lw)));
      for (let j = 1; j < n; j++) { const t = j / n; pts.push([px + L * t + (R() - 0.5) * L / n * 0.5, py + (y - py) * t + (R() - 0.35) * Math.min(14, L * 0.12) * lw]); }
    }
    if (i > 0 && i < raw.length - 1 && y < raw[i - 1][1] && y < raw[i + 1][1]) peaks.push(pts.length);
    pts.push([x, y]);
  }
  const x0 = pts[0][0], x1 = pts[pts.length - 1][0];
  let top = Infinity; for (const [, y] of pts) top = Math.min(top, y);
  const shape = () => { ctx.beginPath(); ctx.moveTo(x0, bottom); for (const [x, y] of pts) ctx.lineTo(x, y); ctx.lineTo(x1, bottom); ctx.closePath(); };
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.fillStyle = tone.body; shape(); ctx.fill();
  ctx.save(); shape(); ctx.clip();
  // each peak: its right flank in shade, a wedge from the crest down to the next notch and back along a curving spur;
  // its left flank catching the light
  const spurs: { x: number; y: number; cx: number; cy: number; fx: number; fy: number }[] = [];
  for (let k = 0; k < peaks.length; k++) {
    const pi = peaks[k], [px, py] = pts[pi];
    let vi = pi + 1; while (vi < pts.length - 1 && pts[vi + 1][1] >= pts[vi][1] - 2) vi++;
    const [vx, vy] = pts[vi], drop = bottom - py, depth = 0.55 + R() * 0.3;
    // the wedge reaches only as far down as the flank is wide: a broad peak sheds a long shadow, a narrow crag a short one
    const span = Math.max(12, vx - px), fy = py + Math.min(drop * depth, span * (1.3 + R() * 0.6) + (vy - py)), fx = px + (fy - py) * (0.18 + R() * 0.12);
    const cx = px + (fx - px) * 0.2 + 6 * lw, cy = py + (fy - py) * 0.5;
    spurs.push({ x: px, y: py, cx, cy, fx, fy });
    const wedge = () => {
      ctx.beginPath(); ctx.moveTo(px, py);
      for (let i = pi + 1; i <= vi; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.quadraticCurveTo(vx + (vx - fx) * 0.1, vy + (fy - vy) * 0.6, fx + (vx - fx) * 0.6, fy + 10);
      ctx.lineTo(fx, fy); ctx.quadraticCurveTo(cx, cy, px, py); ctx.closePath();
    };
    const sg = ctx.createLinearGradient(0, py, 0, fy + 10); sg.addColorStop(0, tone.shade); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.85; ctx.fillStyle = sg; wedge(); ctx.fill(); ctx.globalAlpha = 1;
    // hatching down the shade, along the fall of the slope
    ctx.save(); wedge(); ctx.clip();
    ctx.strokeStyle = tone.ink; ctx.lineWidth = 0.6 * lw; ctx.beginPath();
    for (let i = pi; i < vi; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.max(1, Math.round((bx - ax) / (4.5 * lw)));
      for (let j = 0; j < n; j++) { const t = j / n, sx = ax + (bx - ax) * t, sy = ay + (by - ay) * t, L = (8 + R() * 22) * lw * (0.6 + (sy - py) / Math.max(20, vy - py + 20)); ctx.moveTo(sx, sy + 1); ctx.lineTo(sx + L * 0.3, sy + L); }
    }
    ctx.globalAlpha = 0.3 * ink; ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1;
    // the lit left flank
    let li = pi - 1; while (li > 0 && pts[li - 1][1] >= pts[li][1] - 2) li--;
    const [lx, ly] = pts[Math.max(0, li)];
    const lit = () => { ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(cx - 4 * lw, cy, fx - 4 * lw, fy); ctx.quadraticCurveTo(lx + (fx - lx) * 0.3, ly + (fy - ly) * 0.6, lx, ly); for (let i = Math.max(0, li) + 1; i <= pi; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); };
    const lg = ctx.createLinearGradient(0, py, 0, fy); lg.addColorStop(0, tone.lit); lg.addColorStop(0.7, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.6; ctx.fillStyle = lg; lit(); ctx.fill(); ctx.globalAlpha = 1;
  }
  // strata: bedding lines across the rock, broken and wavering
  if (o.strata !== undefined) {
    const gap = 16 * lw;
    ctx.strokeStyle = tone.ink; ctx.lineWidth = 0.6 * lw;
    for (let y = top + gap * 0.7; y < bottom; y += gap * (0.8 + R() * 0.5)) {
      ctx.globalAlpha = 0.24 * ink * (1 - ((y - top) / (bottom - top)) * 0.7); ctx.beginPath();
      let on = false;
      for (let x = x0; x <= x1; x += 9) {
        const yy = y + (x - x0) * o.strata + Math.sin(x * 0.03 + y) * 2 * lw;
        if (R() < 0.1) { on = !on; if (!on) continue; }
        if (!on) { ctx.moveTo(x, yy); on = true; } else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // the spurs in ink, from the peak and fading downhill, and short gullies from the smaller notches
  for (const sp of spurs) {
    const g = ctx.createLinearGradient(sp.x, sp.y, sp.fx, sp.fy); g.addColorStop(0, tone.ink); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.strokeStyle = g; ctx.globalAlpha = 0.55 * ink; ctx.lineWidth = 1 * lw;
    ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.quadraticCurveTo(sp.cx, sp.cy, sp.fx, sp.fy); ctx.stroke();
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]; if (!(y > pts[i - 1][1] + 3 && y > pts[i + 1][1] + 3) || R() < 0.4) continue;
    const L = (14 + R() * 30) * lw, g = ctx.createLinearGradient(x, y, x, y + L); g.addColorStop(0, tone.ink); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.strokeStyle = g; ctx.globalAlpha = 0.4 * ink; ctx.lineWidth = 0.8 * lw;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 2, y + L * 0.5, x + L * 0.15, y + L); ctx.stroke();
  }
  // cracks down from the crest here and there, jagged and fading
  for (let i = 1; i < pts.length - 1; i++) {
    if (R() > 0.22) continue;
    const [x, y] = pts[i], L = (18 + R() * 50) * lw;
    const g = ctx.createLinearGradient(x, y, x, y + L); g.addColorStop(0, tone.ink); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.strokeStyle = g; ctx.globalAlpha = 0.45 * ink; ctx.lineWidth = 0.7 * lw; ctx.beginPath(); ctx.moveTo(x, y + 2);
    let cx = x, cy = y + 2; while (cy < y + L) { cy += (5 + R() * 7) * lw; cx += (R() - 0.4) * 5 * lw; ctx.lineTo(cx, cy); }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // the foot fades into the haze
  const hz = ctx.createLinearGradient(0, top + (bottom - top) * 0.4, 0, bottom);
  hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(1, tone.haze);
  ctx.fillStyle = hz; ctx.fillRect(x0, top, x1 - x0, bottom - top);
  ctx.restore();
  // a lit rim just under the crest where it rises toward the light, then the crest itself in ink
  ctx.strokeStyle = tone.lit; ctx.lineWidth = 1.4 * lw; ctx.beginPath();
  for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; if (by < ay - 1) { ctx.moveTo(ax + 1.2, ay + 2); ctx.lineTo(bx + 1.2, by + 2); } }
  ctx.globalAlpha = 0.9; ctx.stroke(); ctx.globalAlpha = 1;
  ctx.strokeStyle = tone.ink; ctx.globalAlpha = Math.min(1, 0.8 * ink); ctx.lineWidth = 1.3 * lw; ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts) ctx.lineTo(x, y); ctx.stroke(); ctx.globalAlpha = 1;
  ctx.restore();
}
