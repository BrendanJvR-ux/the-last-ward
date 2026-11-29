// The Mountain Road, west of the Old Wood: the slopes under Table Mountain, with its tablecloth of cloud,
// Devil's Peak and Lion's Head, fynbos, silver trees, stone pines, a white-gabled farmhouse, and hadedas.
import { INK, INK2, rng, hatch, proteaHead, groundWash } from '../ink';

type C = CanvasRenderingContext2D;

/** The sky and the mountain, painted once into the far strip (it scrolls slowly behind everything). */
export function paintCapeFar(ctx: C, wd: number, h: number) {
  const R = rng(41);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#d6cdb8'); sky.addColorStop(0.5, '#ecdcba'); sky.addColorStop(1, '#e6d4b4');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, wd, h);
  const sun = ctx.createRadialGradient(wd * 0.82, 220, 6, wd * 0.82, 220, 300);
  sun.addColorStop(0, 'rgba(250,214,140,0.6)'); sun.addColorStop(1, 'rgba(250,214,140,0)');
  ctx.fillStyle = sun; ctx.fillRect(0, 0, wd, h);
  ctx.strokeStyle = 'rgba(58,34,18,0.2)'; ctx.lineWidth = 1;
  for (let i = 0; i < wd / 280; i++) {
    const x = R() * wd, y = 60 + R() * 90, L = 110 + R() * 150;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + k * 9, y + k * 5); ctx.quadraticCurveTo(x + L / 2, y + k * 5 - 7, x + L - k * 12, y + k * 5); ctx.stroke(); }
  }
  // the mountain, drawn in its own frame (1920 wide, base at 720) and fitted into the strip
  const k = Math.min(0.44, (wd + 200) / 1960);
  ctx.save(); ctx.translate((wd - 1920 * k) / 2, 470 - 720 * k); ctx.scale(k, k);
  mountain(ctx, R);
  ctx.restore();
  // the foot of it fades into the haze of the slopes
  const haze = ctx.createLinearGradient(0, 380, 0, 470);
  haze.addColorStop(0, 'rgba(160,150,120,0)'); haze.addColorStop(1, 'rgba(150,144,110,0.9)');
  ctx.fillStyle = haze; ctx.fillRect(0, 380, wd, 90); ctx.fillStyle = 'rgba(150,144,110,0.9)'; ctx.fillRect(0, 470, wd, h - 470);
}

function mountain(ctx: C, R: () => number) {
  const HZ = 720;
  const shape = () => {
    ctx.beginPath(); ctx.moveTo(-60, HZ);
    ctx.lineTo(60, 560); ctx.quadraticCurveTo(200, 420, 300, 300);   // Devil's Peak
    ctx.lineTo(318, 292); ctx.quadraticCurveTo(360, 330, 410, 352);    // the saddle
    ctx.quadraticCurveTo(450, 330, 470, 262); ctx.lineTo(490, 246);    // the eastern face of the table
    for (let x = 520; x <= 1260; x += 40) ctx.lineTo(x, 244 + Math.sin(x * 0.05) * 2.5); // the flat top
    ctx.lineTo(1288, 256); ctx.lineTo(1306, 330); ctx.quadraticCurveTo(1330, 420, 1380, 470); // the western cliffs
    ctx.quadraticCurveTo(1440, 500, 1480, 492);                        // Kloof Nek
    ctx.quadraticCurveTo(1520, 380, 1580, 330); ctx.quadraticCurveTo(1612, 322, 1640, 340); // Lion's Head
    ctx.quadraticCurveTo(1690, 420, 1730, 520); ctx.quadraticCurveTo(1820, 545, 1980, 560); // Signal Hill
    ctx.lineTo(1980, HZ); ctx.closePath();
  };
  const mg = ctx.createLinearGradient(0, 240, 0, HZ); mg.addColorStop(0, '#8f8a82'); mg.addColorStop(1, '#a8a092');
  ctx.fillStyle = mg; shape(); ctx.fill();
  hatch(ctx, shape, [-60, 240, 2040, 480], Math.PI / 2, 7, 0.9, 'rgba(58,34,18,0.26)', R);
  ctx.save(); shape(); ctx.clip();
  for (let x = 490; x < 1290; x += 40 + R() * 50) {
    const gw = 4 + R() * 8, top = 252 + R() * 30, bot = 340 + R() * 140;
    ctx.fillStyle = `rgba(70,58,46,${0.08 + R() * 0.1})`; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + gw, top); ctx.lineTo(x + gw * 1.6, bot); ctx.lineTo(x - gw * 0.4, bot); ctx.closePath(); ctx.fill();
  }
  // below the cliffs: scree and fynbos, a grey-green band
  ctx.fillStyle = 'rgba(120,124,96,0.5)'; ctx.beginPath(); ctx.moveTo(-60, HZ);
  for (let x = -60; x <= 2000; x += 60) ctx.lineTo(x, 470 + Math.sin(x * 0.013) * 30 + R() * 16 + (x > 1400 ? 40 : 0));
  ctx.lineTo(2000, HZ); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(58,34,18,0.6)'; ctx.lineWidth = 2; shape(); ctx.stroke();
  // the cable line up the front face, and the little station on top
  ctx.strokeStyle = 'rgba(58,34,18,0.45)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(1010, 520); ctx.lineTo(1140, 246); ctx.stroke();
  ctx.fillStyle = 'rgba(58,34,18,0.55)'; ctx.fillRect(1134, 236, 16, 9);
  // the tablecloth: cloud lying on the top and pouring over the edge in soft tongues
  for (let x = 500; x <= 1280; x += 22) { ctx.fillStyle = 'rgba(247,242,230,0.92)'; ctx.beginPath(); ctx.ellipse(x, 232 + R() * 6, 34 + R() * 20, 14 + R() * 6, 0, 0, Math.PI * 2); ctx.fill(); }
  for (let x = 500; x <= 1270; x += 18 + R() * 26) {
    const fall = 30 + R() * 110, w = 16 + R() * 26;
    const g = ctx.createLinearGradient(0, 246, 0, 246 + fall); g.addColorStop(0, 'rgba(247,242,230,0.85)'); g.addColorStop(1, 'rgba(247,242,230,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w / 2, 244);
    ctx.bezierCurveTo(x - w / 2 - 4, 246 + fall * 0.4, x - w * 0.2, 246 + fall * 0.8, x + 2, 246 + fall);
    ctx.bezierCurveTo(x + w * 0.3, 246 + fall * 0.7, x + w / 2 + 4, 246 + fall * 0.3, x + w / 2, 244); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(58,34,18,0.28)'; ctx.lineWidth = 1.4;
  for (let x = 520; x < 1260; x += 60) { ctx.beginPath(); ctx.moveTo(x, 222); ctx.quadraticCurveTo(x + 26, 214, x + 52, 222); ctx.stroke(); }
}

/** The near slopes, painted once into the middle strip: fynbos, stone pines, silver trees and farmhouses with vineyards. */
export function paintCapeMid(ctx: C, wd: number, h: number) {
  const R = rng(43);
  const slope = (base: number, amp: number, col: string, step: number, seed: number) => {
    const r = rng(seed); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= wd + step; x += step) ctx.quadraticCurveTo(x - step / 2, base - amp * (0.4 + r()), x, base - amp * r() * 0.5);
    ctx.lineTo(wd, h); ctx.closePath(); ctx.fill();
  };
  slope(470, 34, 'rgba(146,140,104,0.85)', 240, 5);
  for (let x = 140; x < wd; x += 380 + R() * 400) {
    const kind = R();
    if (kind < 0.35) pine(ctx, x, 480, 0.55 + R() * 0.2);
    else if (kind < 0.7) for (let i = 0; i < 3; i++) silver(ctx, x + i * 20, 482, 0.5 + R() * 0.2);
    else { ctx.save(); ctx.translate(x, 486); ctx.scale(0.5, 0.5); farmhouse(ctx, 0, 0, R); ctx.restore(); }
  }
  slope(540, 30, 'rgba(160,150,110,0.92)', 200, 9);
  ctx.strokeStyle = 'rgba(58,34,18,0.45)'; ctx.lineWidth = 1;
  for (let i = 0; i < wd / 18; i++) {
    const x = R() * wd, y = 520 + R() * 120;
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + k * 3, y - 8 - R() * 7); ctx.stroke(); }
  }
}
function pine(ctx: C, x: number, y: number, k: number) {
  ctx.strokeStyle = 'rgba(58,34,18,0.7)'; ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 6 * k, y - 40 * k, x + 2 * k, y - 70 * k); ctx.stroke();
  ctx.fillStyle = 'rgba(84,88,60,0.9)'; ctx.beginPath(); ctx.ellipse(x + 2 * k, y - 78 * k, 54 * k, 16 * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(70,74,50,0.9)'; ctx.beginPath(); ctx.ellipse(x - 14 * k, y - 86 * k, 30 * k, 10 * k, 0, 0, Math.PI * 2); ctx.fill();
}
function silver(ctx: C, x: number, y: number, k: number) {
  ctx.strokeStyle = 'rgba(58,34,18,0.6)'; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 50 * k); ctx.stroke();
  for (let i = 0; i < 5; i++) { ctx.fillStyle = `rgba(214,216,200,${0.85 - i * 0.05})`; ctx.beginPath(); ctx.ellipse(x + (i - 2) * 6 * k, y - 50 * k - i * 9 * k, 11 * k, 16 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(58,34,18,0.35)'; ctx.lineWidth = 0.8; ctx.stroke(); }
}
/** A Cape Dutch farmhouse: whitewashed, thatched, with its curly gable and green shutters, and vines below. */
export function farmhouse(ctx: C, x: number, y: number, R: () => number) {
  ctx.strokeStyle = 'rgba(84,88,60,0.7)'; ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(x - 90 + i * 14, y + 30); ctx.quadraticCurveTo(x + 60 + i * 10, y + 14, x + 250 + i * 6, y + 28); ctx.stroke(); }
  ctx.fillStyle = '#f1ead8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  ctx.fillRect(x, y - 44, 170, 44); ctx.strokeRect(x, y - 44, 170, 44);
  const th = () => { ctx.beginPath(); ctx.moveTo(x - 8, y - 42); ctx.lineTo(x + 20, y - 74); ctx.lineTo(x + 150, y - 74); ctx.lineTo(x + 178, y - 42); ctx.closePath(); };
  ctx.fillStyle = '#9a8460'; th(); ctx.fill(); hatch(ctx, th, [x - 8, y - 74, 186, 32], 1.3, 3, 0.6, 'rgba(58,34,18,0.6)', R); ctx.strokeStyle = INK; th(); ctx.stroke();
  const gx = x + 85;
  const g = () => { ctx.beginPath(); ctx.moveTo(gx - 26, y - 44); ctx.lineTo(gx - 26, y - 74); ctx.quadraticCurveTo(gx - 34, y - 84, gx - 20, y - 88); ctx.quadraticCurveTo(gx - 16, y - 100, gx - 6, y - 102); ctx.quadraticCurveTo(gx, y - 112, gx + 6, y - 102); ctx.quadraticCurveTo(gx + 16, y - 100, gx + 20, y - 88); ctx.quadraticCurveTo(gx + 34, y - 84, gx + 26, y - 74); ctx.lineTo(gx + 26, y - 44); ctx.closePath(); };
  ctx.fillStyle = '#f6f0e0'; g(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3f5a3a'; ctx.fillRect(gx - 9, y - 30, 18, 30); ctx.strokeRect(gx - 9, y - 30, 18, 30);
  ctx.fillStyle = 'rgba(58,34,18,0.75)'; ctx.fillRect(gx - 5, y - 86, 10, 10);
  for (const wx of [x + 18, x + 46, x + 124, x + 152]) { ctx.fillStyle = '#3f5a3a'; ctx.fillRect(wx - 7, y - 34, 14, 18); ctx.strokeRect(wx - 7, y - 34, 14, 18); }
}

/** A king protea bush beside the path (painted into the stage). */
export function proteaBush(ctx: C, x: number, g: number, k: number, seed: number) {
  const R = rng(seed);
  const heads = 2 + Math.floor(R() * 2);
  for (let i = 0; i < heads; i++) {
    const hx = x + (i - (heads - 1) / 2) * 22 * k, hh = (40 + R() * 22) * k;
    ctx.strokeStyle = 'rgba(58,34,18,0.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, g); ctx.quadraticCurveTo(hx + 4, g - hh * 0.6, hx, g - hh); ctx.stroke();
    for (const s of [-1, 1]) { ctx.fillStyle = '#8a9466'; ctx.beginPath(); ctx.ellipse(hx + s * 8, g - hh * 0.5, 8, 3.2, s * 0.6, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke(); }
    ctx.save(); ctx.translate(hx, g - hh); ctx.scale(k * 1.2, k * 1.2); proteaHead(ctx, 0, 0, 1.5, rng(seed * 7 + i)); ctx.restore();
  }
  ctx.strokeStyle = 'rgba(58,34,18,0.7)'; ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) { const rx = x - 30 + R() * 60; for (let j = -2; j <= 2; j++) { ctx.beginPath(); ctx.moveTo(rx, g); ctx.lineTo(rx + j * 3, g - 10 - R() * 12); ctx.stroke(); } }
}

/** A hadeda in flight: a grey-brown ibis, neck out, long down-curved bill, bronze-green gloss on the wing. `flap` runs -1 to 1. */
export function hadedaFlying(ctx: C, x: number, y: number, k: number, flap: number, dir: 1 | -1, a = 1) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(dir * k, k);
  const lw = (n: number) => n / k;
  const far = () => { ctx.beginPath(); ctx.moveTo(4, -3); ctx.quadraticCurveTo(0, -18 * flap - 6, -10, -32 * flap); ctx.quadraticCurveTo(-18, -20 * flap, -14, -1); ctx.closePath(); };
  ctx.fillStyle = '#5e564b'; far(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = lw(1); far(); ctx.stroke();
  const body = () => { ctx.beginPath(); ctx.ellipse(0, 0, 22, 7.5, -0.05, 0, Math.PI * 2); };
  ctx.fillStyle = '#7a7062'; body(); ctx.fill(); hatch(ctx, body, [-22, -8, 44, 16], 0.5, 2.4, lw(0.5), INK2); ctx.lineWidth = lw(1.1); body(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-20, -2); ctx.lineTo(-31, 1); ctx.lineTo(-20, 4); ctx.closePath(); ctx.fillStyle = '#6a6256'; ctx.fill(); ctx.stroke();
  ctx.lineWidth = lw(1.2); ctx.strokeStyle = '#3a2a1c'; ctx.beginPath(); ctx.moveTo(-12, 5); ctx.lineTo(-28, 7); ctx.moveTo(-10, 6); ctx.lineTo(-27, 9); ctx.stroke();
  neckAndHead(ctx, 16, -2, 34, -4, 36, -4, 58, 6, lw);
  const wing = () => { ctx.beginPath(); ctx.moveTo(8, -4); ctx.quadraticCurveTo(6, -22 * flap - 4, -6, -40 * flap); ctx.lineTo(-10, -38 * flap); ctx.lineTo(-13, -34 * flap); ctx.lineTo(-17, -30 * flap); ctx.quadraticCurveTo(-20, -16 * flap, -12, -2); ctx.closePath(); };
  ctx.fillStyle = '#7d7464'; wing(); ctx.fill();
  ctx.save(); wing(); ctx.clip(); ctx.fillStyle = 'rgba(108,132,84,0.55)'; ctx.beginPath(); ctx.ellipse(0, -10 * flap - 3, 10, 5 + 8 * Math.abs(flap), -0.4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  hatch(ctx, wing, [-22, -42, 34, 46], 1.2, 2.6, lw(0.5), INK2); ctx.strokeStyle = INK; ctx.lineWidth = lw(1.1); wing(); ctx.stroke();
  ctx.restore();
}
/** A hadeda on the ground, probing the turf; `peck` from 0 (head low) to 1 (bill in the ground). With `up`, it stands tall, head raised, to talk. */
export function hadedaStanding(ctx: C, x: number, y: number, k: number, dir: 1 | -1, peck: number, up = false) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * k, k);
  const lw = (n: number) => n / k;
  groundWash(ctx, 0, 0, 26, 4, 0.35);
  ctx.strokeStyle = '#2e2218'; ctx.lineWidth = lw(2); ctx.beginPath(); ctx.moveTo(-4, -22); ctx.lineTo(-6, 0); ctx.moveTo(4, -22); ctx.lineTo(8, 0); ctx.stroke();
  const tilt = up ? -0.12 : 0.15 + peck * 0.25;
  const body = () => { ctx.beginPath(); ctx.ellipse(0, -30, 22, 11, tilt, 0, Math.PI * 2); };
  ctx.fillStyle = '#7a7062'; body(); ctx.fill(); hatch(ctx, body, [-22, -42, 44, 24], 0.6, 2.4, lw(0.5), INK2); ctx.strokeStyle = INK; ctx.lineWidth = lw(1.2); body(); ctx.stroke();
  const w = () => { ctx.beginPath(); ctx.moveTo(14, -30 + peck * 3); ctx.quadraticCurveTo(0, -44, -22, -32); ctx.quadraticCurveTo(-8, -26, 14, -30 + peck * 3); ctx.closePath(); };
  ctx.fillStyle = '#6d6556'; w(); ctx.fill(); ctx.save(); w(); ctx.clip(); ctx.fillStyle = 'rgba(108,132,84,0.6)'; ctx.fillRect(-8, -40, 18, 12); ctx.restore(); ctx.stroke();
  // the neck reaches forward and down as it probes
  if (up) neckAndHead(ctx, 16, -36, 22, -52, 24, -56, 42, -44 + peck * 6, lw);
  else { const hx = 24 + peck * 4, hy = -30 + 18 + peck * 10; neckAndHead(ctx, 16, -30 + 6, hx - 2, hy - 2, hx, hy, hx + 14 - peck * 2, hy + 12 + peck * 6, lw); }
  ctx.restore();
}
function neckAndHead(ctx: C, x0: number, y0: number, x1: number, y1: number, hx: number, hy: number, bx: number, by: number, lw: (n: number) => number) {
  ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 + 2, Math.min(y0, y1) - 2, x1, y1); ctx.stroke();
  ctx.strokeStyle = '#7a7062'; ctx.lineWidth = 4.5; ctx.stroke();
  ctx.fillStyle = '#7a7062'; ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = lw(1.1); ctx.stroke();
  ctx.strokeStyle = 'rgba(240,232,214,0.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx - 3, hy + 2.5); ctx.lineTo(hx + 2, hy + 3); ctx.stroke(); // the pale cheek stripe
  ctx.strokeStyle = '#2e2218'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx + 3.5, hy); ctx.quadraticCurveTo(hx + (bx - hx) * 0.7, hy + (by - hy) * 0.1, bx, by); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(hx + 1, hy - 1.5, 0.9, 0, Math.PI * 2); ctx.fill();
}

/** Hadedas crossing the sky over the mountain in loose flocks, in screen space with a little parallax. */
export function capeSkyBirds(ctx: C, viewW: number, camX: number, t: number) {
  const SPAN = viewW + 700;
  const flocks = [
    { n: 5, y: 70, k: 0.32, v: 22, dir: 1 as const, a: 0.6, par: 0.1, off: 0 },
    { n: 3, y: 120, k: 0.26, v: 16, dir: -1 as const, a: 0.5, par: 0.08, off: 600 },
    { n: 4, y: 200, k: 0.48, v: 34, dir: 1 as const, a: 0.85, par: 0.3, off: 1100 },
  ];
  for (const f of flocks) {
    const base = ((f.off + t * f.v * f.dir - camX * f.par) % SPAN + SPAN) % SPAN - 350;
    for (let i = 0; i < f.n; i++) {
      const x = base - i * 46 * f.dir + (i % 2) * 14, y = f.y + i * 10 + Math.sin(t * 0.6 + i + f.off) * 6;
      hadedaFlying(ctx, x, y, f.k, Math.sin(t * 5 + i * 1.7 + f.off), f.dir, f.a);
    }
  }
}

/** Mevrou Hadeda in fine ink, for her portrait: facing left, head up, in her red doek. Drawn in its own frame
 *  (about x 465 to 1445, y 320 to 945, feet on y 926); the caller scales and places it. */
export function hadedaPortrait(ctx: C) {
  type Pt = number[];
  const P = (pts: Pt[]) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const q = pts[i]; if (q.length === 2) ctx.lineTo(q[0], q[1]); else if (q.length === 4) ctx.quadraticCurveTo(q[0], q[1], q[2], q[3]); else ctx.bezierCurveTo(q[0], q[1], q[2], q[3], q[4], q[5]); } };
  const ink = (lw = 3) => { ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); };
  const G = 930;
  ctx.save();
  ctx.fillStyle = 'rgba(58,34,18,0.28)'; ctx.beginPath(); ctx.ellipse(1060, G + 6, 260, 22, 0, 0, Math.PI * 2); ctx.fill();
  const leg = (hip: Pt, knee: Pt, foot: Pt, dark: boolean) => {
    const col = dark ? '#2a2219' : '#3a3025';
    ctx.strokeStyle = col; ctx.lineWidth = 15; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hip[0], hip[1]); ctx.lineTo(knee[0], knee[1]); ctx.stroke();
    ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(knee[0], knee[1]); ctx.lineTo(foot[0], foot[1]); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(knee[0], knee[1], 10, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 7; for (const [dx, dy] of [[-62, 6], [-30, 9], [34, 5]]) { ctx.beginPath(); ctx.moveTo(foot[0], foot[1]); ctx.quadraticCurveTo(foot[0] + dx * 0.5, foot[1] + dy, foot[0] + dx, foot[1] + dy * 0.8); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(240,232,214,0.35)'; ctx.lineWidth = 2;
    for (let y = knee[1] + 14; y < foot[1] - 8; y += 11) { const x = knee[0] + (foot[0] - knee[0]) * ((y - knee[1]) / (foot[1] - knee[1])); ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y + 2); ctx.stroke(); }
  };
  leg([1120, 740], [1150, 832], [1128, G - 4], true);
  // the tail
  ctx.fillStyle = '#4e463b'; P([[1250, 650], [1380, 660], [1418, 700], [1330, 706], [1240, 690]]); ctx.closePath(); ctx.fill(); ink(2.5);
  // the body, with breast feathering
  const body = () => { ctx.beginPath(); ctx.ellipse(1060, 650, 245, 122, -0.05, 0, Math.PI * 2); };
  const bg = ctx.createLinearGradient(0, 530, 0, 780); bg.addColorStop(0, '#8d8374'); bg.addColorStop(1, '#6c6356');
  ctx.fillStyle = bg; body(); ctx.fill();
  hatch(ctx, body, [815, 528, 490, 250], 0.6, 6, 1, 'rgba(58,34,18,0.28)', rng(3));
  const rr = rng(21);
  ctx.save(); body(); ctx.clip(); ctx.fillStyle = 'rgba(40,30,20,0.18)'; ctx.beginPath(); ctx.ellipse(1080, 740, 260, 70, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(58,34,18,0.45)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 160; i++) { const x = 830 + rr() * 300, y = 560 + rr() * 200; ctx.beginPath(); ctx.arc(x, y, 7 + rr() * 4, 0.2, Math.PI - 0.2); ctx.stroke(); }
  ctx.restore(); body(); ink(3.5);
  leg([1010, 750], [985, 836], [1010, G - 4], false);
  // the folded wing: iridescent coverts in scalloped rows, and long dark primaries
  const wing = () => P([[905, 585], [1000, 540, 1180, 538, 1270, 566], [1350, 590, 1410, 622, 1440, 646], [1360, 668, 1200, 690, 1060, 700], [960, 704, 900, 660, 905, 585]]);
  ctx.fillStyle = '#625d50'; wing(); ctx.fill();
  ctx.save(); wing(); ctx.clip();
  const sheen = ctx.createLinearGradient(920, 560, 1200, 680);
  sheen.addColorStop(0, 'rgba(98,128,82,0.95)'); sheen.addColorStop(0.45, 'rgba(150,130,74,0.9)'); sheen.addColorStop(0.8, 'rgba(122,92,140,0.75)'); sheen.addColorStop(1, 'rgba(98,93,80,0)');
  ctx.fillStyle = sheen; ctx.fillRect(900, 530, 400, 180);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 9 - row; i++) {
    const x = 930 + i * 34 + row * 22, y = 572 + row * 30 + Math.sin(i) * 3;
    ctx.fillStyle = `rgba(${110 + row * 8},${130 - row * 6},${86 + row * 14},0.35)`; ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = 'rgba(40,30,20,0.6)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x, y, 20, 0.15, Math.PI - 0.15); ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const y0 = 600 + i * 12;
    ctx.fillStyle = i % 2 ? '#3f3a31' : '#4a443a'; P([[1150, y0], [1260, y0 - 10, 1380, y0 + 14 + i * 2, 1440 - i * 10, y0 + 40 - i * 2], [1360, y0 + 30, 1240, y0 + 26, 1150, y0 + 22]]); ctx.fill();
    ctx.strokeStyle = 'rgba(20,14,10,0.7)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = 'rgba(140,170,110,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(1170, y0 + 10); ctx.quadraticCurveTo(1300, y0 + 12, 1420 - i * 10, y0 + 36 - i * 2); ctx.stroke();
  }
  ctx.restore(); wing(); ink(3.5);
  // the neck, a thick S with fine streaks
  const neck = () => P([[835, 640], [770, 570, 740, 480, 750, 420], [790, 392], [800, 470, 860, 540, 950, 590]]);
  const ng = ctx.createLinearGradient(740, 400, 900, 620); ng.addColorStop(0, '#8a8071'); ng.addColorStop(1, '#7a7163');
  ctx.fillStyle = ng; neck(); ctx.fill();
  ctx.save(); neck(); ctx.clip(); ctx.strokeStyle = 'rgba(58,34,18,0.35)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 40; i++) { const t = i / 40, x = 760 + t * 120 + (rr() - 0.5) * 30, y = 420 + t * 190; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8, y + 10); ctx.stroke(); }
  ctx.restore(); neck(); ink(3.5);
  // the bill: long, down-curved, dark, with the red ridge near its base
  const bill = () => P([[716, 372], [600, 372, 520, 440, 470, 560], [478, 566], [540, 460, 610, 404, 718, 404]]);
  ctx.fillStyle = '#2c2620'; bill(); ctx.fill(); ink(2.5);
  ctx.strokeStyle = '#a3201f'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(712, 374); ctx.bezierCurveTo(670, 372, 640, 380, 612, 396); ctx.stroke();
  ctx.strokeStyle = 'rgba(240,232,214,0.3)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(706, 390); ctx.bezierCurveTo(620, 394, 560, 450, 482, 556); ctx.stroke();
  // the head, the pale cheek stripe, and the eye
  const head = () => { ctx.beginPath(); ctx.ellipse(762, 392, 54, 44, -0.15, 0, Math.PI * 2); };
  ctx.fillStyle = '#857b6c'; head(); ctx.fill(); hatch(ctx, head, [708, 348, 108, 88], 0.4, 5, 1, 'rgba(58,34,18,0.25)'); head(); ink(3.5);
  ctx.strokeStyle = 'rgba(244,238,222,0.95)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(720, 408); ctx.quadraticCurveTo(752, 418, 800, 410); ctx.stroke();
  ctx.fillStyle = '#1e1611'; ctx.beginPath(); ctx.arc(748, 384, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(200,170,120,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(748, 384, 12.5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f6efe0'; ctx.beginPath(); ctx.arc(744, 380, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(732, 368); ctx.quadraticCurveTo(748, 362, 764, 368); ctx.stroke();
  // her doek, knotted at the back, the ends hanging
  const doek = () => P([[728, 372], [736, 336, 790, 324, 818, 356], [828, 372, 822, 388, 808, 392], [790, 372, 760, 364, 740, 376]]);
  ctx.fillStyle = '#a3201f'; doek(); ctx.fill();
  ctx.save(); doek(); ctx.clip(); ctx.strokeStyle = 'rgba(40,10,8,0.45)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(744 + i * 14, 344 + i * 2); ctx.quadraticCurveTo(760 + i * 14, 362, 750 + i * 14, 382); ctx.stroke(); }
  ctx.fillStyle = 'rgba(244,220,150,0.8)'; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc(744 + (i * 37) % 78, 344 + ((i * 53) % 40), 2.6, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore(); doek(); ink(3);
  ctx.fillStyle = '#a3201f'; ctx.beginPath(); ctx.ellipse(822, 370, 14, 11, 0.4, 0, Math.PI * 2); ctx.fill(); ink(2.5);
  for (const [x2, y2] of [[858, 420], [842, 432]]) { P([[826, 376], [846, 390, x2, y2], [x2 - 12, y2 + 2], [830, 400, 818, 380]]); ctx.fillStyle = '#931c1b'; ctx.fill(); ink(2.2); }
  ctx.restore();
}
