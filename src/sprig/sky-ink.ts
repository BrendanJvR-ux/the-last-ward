// The sky in pen and ink, as an engraver shades it: fine level lines across the upper sky, close together high up and
// opening out and fading toward the horizon; wisps of high cloud drawn as tapering pale streaks with a line or two of
// ink along their undersides; and a low sun as a pale disc ringed in ink, with a halo and short rays. Each has its own
// random seed, so none disturbs what is painted after it. All are meant to be painted once into a layer.
import { rng } from '../ink';

type C = CanvasRenderingContext2D;

/**
 * Level hatching across the sky from the top of the strip down to `fade` (where it is gone), strongest at the top.
 * `ink` scales how dark it is; `rgb` is the colour of the lines.
 */
export function engraveSky(ctx: C, wd: number, fade: number, seed: number, ink = 1, rgb = '58,34,18') {
  const R = rng(seed);
  ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 0.7;
  let y = 6, gap = 3.2;
  while (y < fade) {
    const f = y / fade, a = 0.13 * ink * (1 - f) * (1 - f);
    if (a < 0.006) break;
    ctx.strokeStyle = `rgba(${rgb},${a.toFixed(3)})`; ctx.beginPath();
    // each line broken into long strokes, now and then a gap, wavering a little like a hand-ruled line
    let x = -R() * 60;
    while (x < wd) {
      const L = 80 + R() * 260, wob = (R() - 0.5) * 1.2;
      ctx.moveTo(x, y + wob); ctx.quadraticCurveTo(x + L / 2, y + wob + (R() - 0.5) * 1.4, x + L, y + wob * 0.5);
      x += L + (R() < 0.3 + f * 0.5 ? 10 + R() * 40 * (1 + f * 3) : 2);
    }
    ctx.stroke();
    y += gap; gap *= 1.045;
  }
  ctx.restore();
}

/**
 * A wisp of high cloud about L long at (x, y): a tapering pale streak, lit along its top, with one or two fine lines of
 * ink trailing along its underside. `a` is how much of it shows.
 */
export function wisp(ctx: C, x: number, y: number, L: number, seed: number, a = 1) {
  const R = rng(seed);
  ctx.save(); ctx.lineCap = 'round';
  const strands = 2 + Math.floor(R() * 2);
  for (let s = 0; s < strands; s++) {
    const sx = x + s * L * 0.08 + (R() - 0.5) * 10, sy = y + s * 6, sl = L * (1 - s * 0.18), th = (7 + R() * 5) * (1 - s * 0.25), bow = -4 - R() * 6;
    const lens = () => {
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx + sl * 0.25, sy + bow - th, sx + sl * 0.7, sy + bow - th * 0.8, sx + sl, sy + bow * 0.3);
      ctx.bezierCurveTo(sx + sl * 0.7, sy + bow + th * 0.35, sx + sl * 0.25, sy + bow + th * 0.45, sx, sy);
      ctx.closePath();
    };
    ctx.fillStyle = `rgba(250,244,230,${(0.72 * a).toFixed(3)})`; lens(); ctx.fill();
    // the ink along its underside, two thin strokes that stop short of the ends
    ctx.strokeStyle = `rgba(58,34,18,${(0.42 * a).toFixed(3)})`; ctx.lineWidth = 0.9;
    for (let k = 0; k < 2; k++) {
      const t0 = 0.12 + R() * 0.12 + k * 0.06, t1 = 0.75 + R() * 0.2 - k * 0.1, off = 2 + k * 3;
      ctx.beginPath(); ctx.moveTo(sx + sl * t0, sy + bow * t0 + th * 0.2 + off);
      ctx.quadraticCurveTo(sx + sl * (t0 + t1) / 2, sy + bow + th * 0.4 + off, sx + sl * t1, sy + bow * t1 * 0.6 + off * 0.6);
      ctx.stroke();
    }
    // a lit edge along its top
    ctx.strokeStyle = `rgba(255,250,238,${(0.6 * a).toFixed(3)})`; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(sx + sl * 0.1, sy + bow * 0.4 - th * 0.5); ctx.quadraticCurveTo(sx + sl * 0.45, sy + bow - th * 0.95, sx + sl * 0.85, sy + bow * 0.6 - th * 0.4); ctx.stroke();
  }
  ctx.restore();
}

/** A low sun at (x, y), r across: a pale disc ringed in ink, a soft halo with a dashed ring round it, and short rays. */
export function sunInk(ctx: C, x: number, y: number, r: number, seed: number, a = 1) {
  const R = rng(seed);
  ctx.save(); ctx.lineCap = 'round';
  const halo = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 3.2);
  halo.addColorStop(0, `rgba(252,232,176,${(0.55 * a).toFixed(3)})`); halo.addColorStop(1, 'rgba(252,232,176,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, Math.PI * 2); ctx.fill();
  // rays: short strokes round it, alternately long and short, broken off before the disc
  ctx.strokeStyle = `rgba(150,96,40,${(0.32 * a).toFixed(3)})`; ctx.lineWidth = 1;
  const n = 28; ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + R() * 0.05, r0 = r * 1.35, r1 = r * (i % 2 ? 1.75 : 2.2 + R() * 0.3);
    ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0); ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1);
  }
  ctx.stroke();
  // a dashed ring of halo
  ctx.setLineDash([3, 6]); ctx.strokeStyle = `rgba(150,96,40,${(0.2 * a).toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, r * 2.7, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  // the disc, warm and pale, darker toward its lower right, ringed in ink
  const d = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  d.addColorStop(0, `rgba(255,246,214,${(0.95 * a).toFixed(3)})`); d.addColorStop(1, `rgba(246,214,150,${(0.95 * a).toFixed(3)})`);
  ctx.fillStyle = d; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(120,72,30,${(0.55 * a).toFixed(3)})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  // a few curved strokes of shade inside its lower right edge
  ctx.strokeStyle = `rgba(170,110,50,${(0.3 * a).toFixed(3)})`; ctx.lineWidth = 0.8;
  for (let k = 0; k < 3; k++) { const rr = r * (0.82 - k * 0.12); ctx.beginPath(); ctx.arc(x, y, rr, -0.2 + k * 0.15, 1.6 - k * 0.2); ctx.stroke(); }
  ctx.restore();
}
