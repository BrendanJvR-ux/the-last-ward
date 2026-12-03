// The bosses of the later chapters, in pen and ink: the Toll Pelican, the Almanac Silverfish, the Looking-Glass Ram,
// the Brass Dassie, the Candle Moth, the Spanback, the Surveyor's Kite, the Bailiff's Coat and the Keeper of the
// Last Ward. Each is drawn with its feet at the bottom centre of its box, facing its way, posed by its state.
import { INK, INK2, PAPER, GOLD, rng, hatch, groundWash, limbs } from '../ink';
import { P as PHYS, type Boss, type FoeShot } from './world';
import { pose, stars, callRings } from './bosses';

type C = CanvasRenderingContext2D;
const RED = '#a3201f', BLUE = '#3f5f86', BRASS = '#b08a3e';

const throwing = (b: Boss) => b.state === 'spear' ? (b.t % PHYS.hunt.spearGap) / PHYS.hunt.spearGap : 0;
const crouchOf = (b: Boss, max: number) => b.state === 'leap' && b.onGround ? Math.min(1, b.t / PHYS.hunt.crouch) * max : b.state === 'winded' ? max * 0.7 : 0;

export function drawBoss2(ctx: C, b: Boss, t: number): boolean {
  const f = ({ pelican, silverfish, ram, dassie, moth, spanback, kite, coat, keeper } as Record<string, (ctx: C, b: Boss, t: number) => void>)[b.kind];
  if (!f) return false;
  ctx.save(); pose(ctx, b); f(ctx, b, t); ctx.restore(); stars(ctx, b, t);
  return true;
}

// ── The Toll Pelican ────────────────────────────────────────────────────────
function pelican(ctx: C, b: Boss, t: number) {
  const R = rng(201), st = b.state, c = crouchOf(b, 14), walk = st === 'stalk' ? Math.sin(t * 6) * 6 : 0;
  groundWash(ctx, 0, 2, 56, 8, b.onGround ? 0.5 : 0.15);
  ctx.translate(0, c);
  // orange legs and webbed feet
  limbs(ctx, [{ x1: -10, y1: -34, x2: -12 + walk, y2: -c, w: 4 }, { x1: 10, y1: -34, x2: 12 - walk, y2: -c, w: 4 }], R, false);
  ctx.fillStyle = '#d0904a'; for (const fx of [-12 + walk, 12 - walk]) { ctx.beginPath(); ctx.moveTo(fx - 9, -c); ctx.lineTo(fx + 9, -c); ctx.lineTo(fx, -c - 6); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke(); }
  // the great white body
  const body = () => { ctx.beginPath(); ctx.ellipse(-4, -58, 38, 28, -0.15, 0, Math.PI * 2); };
  ctx.fillStyle = '#f1ece0'; body(); ctx.fill(); hatch(ctx, body, [-42, -86, 76, 56], 0.6, 3.2, 0.4, INK2, R); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; body(); ctx.stroke();
  // wing: black-tipped, up when it leaps
  const up = st === 'leap' && !b.onGround ? 1 : st === 'horn' ? 0.6 : 0.1;
  ctx.save(); ctx.translate(-10, -64); ctx.rotate(-up * 1.1);
  const wing = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-30, -10, -58, 4); ctx.lineTo(-40, 16); ctx.quadraticCurveTo(-16, 16, 0, 10); ctx.closePath(); };
  ctx.fillStyle = '#e8e2d2'; wing(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(-58, 4); ctx.lineTo(-44, 0); ctx.lineTo(-40, 16); ctx.closePath(); ctx.fill();
  ctx.restore();
  // neck and head, the long bill with its pouch: open to throw a fish
  const open = st === 'spear' ? (throwing(b) < 0.5 ? 0.6 : 0.1) : st === 'horn' ? 0.4 : 0.05;
  ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(22, -70); ctx.quadraticCurveTo(34, -96, 22, -98); ctx.stroke();
  ctx.lineWidth = 7; ctx.strokeStyle = '#f1ece0'; ctx.stroke();
  ctx.fillStyle = '#f1ece0'; ctx.beginPath(); ctx.ellipse(22, -100, 10, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(25, -102, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e0b060'; ctx.beginPath(); ctx.moveTo(30, -104); ctx.lineTo(82, -96); ctx.lineTo(30, -98); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8c890'; ctx.beginPath(); ctx.moveTo(30, -97); ctx.quadraticCurveTo(56, -96 + 28 * open + 10, 80, -96 + open * 6); ctx.lineTo(30, -97); ctx.fill(); ctx.stroke();
  // the toll-boom chain, tangled round the bill and swinging
  const sw = st === 'horn' ? Math.sin(t * 8) * 30 : Math.sin(t * 2) * 8;
  ctx.strokeStyle = '#5a5048'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 9; i++) { const u = i / 8, x = 50 + u * 10 + Math.sin(u * 3) * sw * u, y = -96 + u * 60; ctx.beginPath(); ctx.ellipse(x, y, 4, 2.6, u + 1, 0, Math.PI * 2); ctx.stroke(); }
  if (st === 'spear' && throwing(b) < 0.5) fish(ctx, 60, -92, 0, 1.2);
  if (st === 'horn') callRings(ctx, 70, -80, t);
}

// ── The Almanac Silverfish ──────────────────────────────────────────────────
function silverfish(ctx: C, b: Boss, t: number) {
  const st = b.state, wig = st === 'stalk' ? t * 10 : t * 3;
  groundWash(ctx, 0, 2, 70, 8, 0.5);
  const c = crouchOf(b, 8); ctx.translate(0, c);
  // legs, scurrying
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  for (let i = 0; i < 6; i++) { const x = -30 + i * 14, k = Math.sin(wig + i) * 5; ctx.beginPath(); ctx.moveTo(x, -16); ctx.lineTo(x - 6 + k, -4); ctx.lineTo(x - 10 + k, -c); ctx.stroke(); }
  // the body: tapering, in overlapping silver plates
  const segs = 10, pts: [number, number, number][] = [];
  for (let i = 0; i < segs; i++) { const u = i / (segs - 1); pts.push([46 - u * 104, -24 + Math.sin(wig * 0.5 + u * 4) * 3, 20 - u * 13]); }
  for (let i = segs - 1; i >= 0; i--) {
    const [x, y, r] = pts[i]; ctx.fillStyle = i % 2 ? '#c4c6c4' : '#d6d8d4';
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.9, r, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(58,34,18,0.35)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(x + 2, y, r * 0.7, -1, 1); ctx.stroke();
  }
  // strips of Nell's tide chart caught in its scales
  for (const [i, a] of [[3, 0.4], [6, -0.3], [8, 0.6]] as [number, number][]) { const [x, y] = pts[i]; ctx.save(); ctx.translate(x, y - 10); ctx.rotate(a + Math.sin(t * 4 + i) * 0.1); ctx.fillStyle = PAPER; ctx.fillRect(-4, -12, 9, 16); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.strokeRect(-4, -12, 9, 16); ctx.strokeStyle = BLUE; ctx.beginPath(); ctx.moveTo(-2, -8); ctx.lineTo(3, -8); ctx.moveTo(-2, -4); ctx.lineTo(3, -4); ctx.stroke(); ctx.restore(); }
  // head, antennae and the three tail filaments
  const [hx, hy] = pts[0];
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(hx + 10, hy - 6, 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + 14, hy - 10); ctx.bezierCurveTo(hx + 40, hy - 40 + s * 6, hx + 60, hy - 30 + Math.sin(t * 5 + s) * 10, hx + 70, hy - 50 + s * 10); ctx.stroke(); }
  const [tx, ty] = pts[segs - 1];
  for (const s of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(tx - 6, ty); ctx.quadraticCurveTo(tx - 30, ty + s * 10 + Math.sin(t * 6 + s) * 4, tx - 50, ty + s * 18); ctx.stroke(); }
  if (st === 'horn') callRings(ctx, hx + 10, hy - 20, t, 'rgba(120,124,130,0.6)');
}

// ── The Looking-Glass Ram ───────────────────────────────────────────────────
function ram(ctx: C, b: Boss, t: number) {
  const R = rng(221), st = b.state, c = crouchOf(b, 12), run = st === 'stalk' ? Math.sin(t * 12) * 10 : 0;
  // its reflection under the crust, faint and upside down
  ctx.save(); ctx.scale(1, -0.6); ctx.globalAlpha *= 0.18; ramBody(ctx, R, 0, run, st, t); ctx.restore();
  groundWash(ctx, 0, 2, 50, 8, b.onGround ? 0.5 : 0.15);
  ctx.translate(0, c);
  ramBody(ctx, R, c, run, st, t);
  if (st === 'horn') callRings(ctx, 34, -60, t);
}
function ramBody(ctx: C, R: () => number, c: number, run: number, st: string, t: number) {
  limbs(ctx, [
    { x1: -22, y1: -30, x2: -26 + run, y2: -c, w: 5 }, { x1: -12, y1: -30, x2: -10 - run, y2: -c, w: 5 },
    { x1: 16, y1: -30, x2: 18 - run, y2: -c, w: 5 }, { x1: 26, y1: -30, x2: 30 + run, y2: -c, w: 5 },
  ], R, true);
  // a fleece of salt crystals
  const body = () => { ctx.beginPath(); ctx.ellipse(0, -46, 38, 22, 0, 0, Math.PI * 2); };
  ctx.fillStyle = '#f4f1e8'; body(); ctx.fill();
  ctx.strokeStyle = 'rgba(58,34,18,0.45)'; ctx.lineWidth = 0.8;
  for (let i = 0; i < 26; i++) { const x = -32 + R() * 64, y = -62 + R() * 32; ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + 3, y); ctx.lineTo(x, y + 4); ctx.lineTo(x - 3, y); ctx.closePath(); ctx.stroke(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; body(); ctx.stroke();
  // the head, lowered to charge when it leaps, and the great curled horns
  const low = st === 'leap' || st === 'stalk' ? 8 : 0;
  ctx.fillStyle = '#ece8dc'; ctx.beginPath(); ctx.ellipse(40, -58 + low, 12, 10, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(43, -61 + low, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(34, -64 + low, 11, Math.PI * 1.1, Math.PI * 2.7); ctx.stroke();
  ctx.strokeStyle = '#e6dcc4'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 0.6; for (let a = 1.2; a < 2.6; a += 0.2) { ctx.beginPath(); ctx.moveTo(34 + Math.cos(a * Math.PI) * 8, -64 + low + Math.sin(a * Math.PI) * 8); ctx.lineTo(34 + Math.cos(a * Math.PI) * 14, -64 + low + Math.sin(a * Math.PI) * 14); ctx.stroke(); }
  if (st === 'spear') { ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(30 + Math.sin(t * 20 + i) * 20, -20 - i * 6, 2, 0, Math.PI * 2); ctx.fill(); } }
}

// ── The Brass Dassie ────────────────────────────────────────────────────────
function dassie(ctx: C, b: Boss, t: number) {
  const st = b.state, c = crouchOf(b, 10), spin = st === 'winded' ? t * 0.5 : t * (st === 'stalk' ? 8 : 4);
  groundWash(ctx, 0, 2, 54, 8, b.onGround ? 0.5 : 0.15);
  ctx.translate(0, c);
  // its wheel: a brass treadwheel it runs inside, spokes spinning
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, -36, 36, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = BRASS; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(58,34,18,0.6)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 10; i++) { const a = spin + i * Math.PI / 5; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 30, -36 + Math.sin(a) * 30); ctx.lineTo(Math.cos(a) * 36, -36 + Math.sin(a) * 36); ctx.stroke(); }
  // the dassie: round, brass, rivetted, a winding key between its shoulders
  const bob = st === 'stalk' ? Math.abs(Math.sin(t * 12)) * 3 : 0;
  const body = () => { ctx.beginPath(); ctx.ellipse(0, -26 - bob, 22, 15, 0, 0, Math.PI * 2); };
  ctx.fillStyle = BRASS; body(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; body(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,200,0.5)'; ctx.beginPath(); ctx.ellipse(-6, -32 - bob, 10, 4, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-16 + i * 6, -18 - bob, 1, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = BRASS; ctx.beginPath(); ctx.ellipse(20, -34 - bob, 11, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(24, -36 - bob, 1.8, 0, Math.PI * 2); ctx.fill();
  // grease cups behind the ears, and the key turning
  ctx.fillStyle = '#7a6448'; ctx.beginPath(); ctx.arc(14, -44 - bob, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.translate(-4, -42 - bob); ctx.rotate(st === 'winded' ? 0 : t * 6);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -12); ctx.stroke();
  ctx.fillStyle = BRASS; ctx.beginPath(); ctx.ellipse(-6, -14, 6, 4, 0, 0, Math.PI * 2); ctx.ellipse(6, -14, 6, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
  if (st === 'horn') { ctx.fillStyle = 'rgba(240,236,226,0.7)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-20 + i * 14, -80 - ((t * 60 + i * 20) % 40), 8, 0, Math.PI * 2); ctx.fill(); } callRings(ctx, 24, -40, t); }
}

// ── The Candle Moth ─────────────────────────────────────────────────────────
function moth(ctx: C, b: Boss, t: number) {
  const st = b.state, flap = Math.sin(t * (st === 'horn' ? 14 : 6)) * 0.25, hover = 24 + Math.sin(t * 2) * 6;
  groundWash(ctx, 0, 2, 50, 8, 0.25);
  ctx.translate(0, -hover);
  // the glow it carries
  const gl = ctx.createRadialGradient(0, -50, 4, 0, -50, 90); gl.addColorStop(0, 'rgba(255,226,150,0.45)'); gl.addColorStop(1, 'rgba(255,226,150,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, -50, 90, 0, Math.PI * 2); ctx.fill();
  // wings: dusty, scalloped, and burnt through with fourteen little windows of lamplight
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(0, -52); ctx.scale(s, 1); ctx.rotate(-flap);
    const w = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(30, -50, 70, -46, 66, -6); ctx.bezierCurveTo(70, 20, 40, 34, 0, 10); ctx.closePath(); };
    ctx.fillStyle = '#cbb898'; w(); ctx.fill(); hatch(ctx, w, [0, -50, 70, 84], 0.9, 3, 0.4, INK2); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; w(); ctx.stroke();
    ctx.strokeStyle = 'rgba(58,34,18,0.5)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(36, -12, 12, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 7; i++) { const x = 16 + (i % 4) * 11, y = -26 + Math.floor(i / 4) * 22 + (i % 2) * 4; ctx.fillStyle = 'rgba(255,222,140,0.95)'; ctx.fillRect(x, y, 6, 6); ctx.strokeStyle = 'rgba(58,34,18,0.6)'; ctx.strokeRect(x, y, 6, 6); }
    ctx.restore();
  }
  // the furred body and feathered antennae
  ctx.fillStyle = '#9a8060'; ctx.beginPath(); ctx.ellipse(0, -46, 9, 28, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.strokeStyle = INK2; ctx.lineWidth = 0.6; for (let y = -68; y < -22; y += 5) { ctx.beginPath(); ctx.moveTo(-8, y); ctx.lineTo(8, y + 2); ctx.stroke(); }
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-3, -74, 2, 0, Math.PI * 2); ctx.arc(4, -74, 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 2, -78); ctx.quadraticCurveTo(s * 14, -100, s * 26, -104); ctx.stroke(); for (let i = 1; i < 6; i++) { const x = s * (2 + i * 4.8), y = -78 - i * 5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + s * 4, y - 5); ctx.stroke(); } }
  if (st === 'horn') callRings(ctx, 0, -50, t, 'rgba(200,150,60,0.6)');
}

// ── The Spanback ────────────────────────────────────────────────────────────
function spanback(ctx: C, b: Boss, t: number) {
  const R = rng(241), st = b.state, c = crouchOf(b, 14), walk = st === 'stalk' ? Math.sin(t * 4) : 0;
  groundWash(ctx, 0, 2, 80, 9, b.onGround ? 0.55 : 0.15);
  ctx.translate(0, c);
  // stone legs: the piers of the bridge, stepping
  for (const [x, ph] of [[-56, 0], [-18, 1], [20, 0], [58, 1]] as [number, number][]) {
    const lift = (ph ? walk : -walk) * 6;
    ctx.fillStyle = '#c48a66'; ctx.fillRect(x - 9, -40 - Math.max(0, lift), 18, 40 - c + Math.max(0, lift) - Math.max(0, lift)); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(x - 9, -40 - Math.max(0, lift), 18, 40 - c);
  }
  // its back: a run of voussoirs arching between the piers, one keystone missing in each arch
  const buckle = st === 'horn' ? Math.sin(t * 10) * 6 : st === 'leap' && !b.onGround ? -10 : 0;
  for (let a = 0; a < 3; a++) {
    const x0 = -66 + a * 44, x1 = x0 + 44;
    for (let i = 0; i < 7; i++) {
      if (i === 3) continue; // the gap where a keystone belongs
      const u0 = i / 7, u1 = (i + 1) / 7, ang0 = Math.PI * (1 - u0), ang1 = Math.PI * (1 - u1), cx = (x0 + x1) / 2, cy = -40, r0 = 22, r1 = 36;
      ctx.fillStyle = (i + a) % 2 ? '#c99070' : '#b87e5e';
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(ang0) * r0, cy - Math.sin(ang0) * r0 + buckle * Math.sin(u0 * Math.PI)); ctx.lineTo(cx + Math.cos(ang0) * r1, cy - Math.sin(ang0) * r1 + buckle * Math.sin(u0 * Math.PI));
      ctx.lineTo(cx + Math.cos(ang1) * r1, cy - Math.sin(ang1) * r1 + buckle * Math.sin(u1 * Math.PI)); ctx.lineTo(cx + Math.cos(ang1) * r0, cy - Math.sin(ang1) * r0 + buckle * Math.sin(u1 * Math.PI)); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }
  // the deck along the top, with mason's marks, and a head at the leading end: a cornerstone with two eyes
  ctx.fillStyle = '#d6a682'; ctx.fillRect(-72, -84 + buckle, 144, 10); ctx.strokeRect(-72, -84 + buckle, 144, 10);
  ctx.strokeStyle = 'rgba(58,34,18,0.6)'; ctx.lineWidth = 0.8; for (let x = -60; x < 70; x += 24) { ctx.beginPath(); ctx.moveTo(x, -82 + buckle); ctx.lineTo(x + 5, -77 + buckle); ctx.moveTo(x + 5, -82 + buckle); ctx.lineTo(x, -77 + buckle); ctx.stroke(); }
  ctx.fillStyle = '#c48a66'; ctx.fillRect(66, -96 + buckle, 26, 30); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(66, -96 + buckle, 26, 30);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(78, -86 + buckle, 2.2, 0, Math.PI * 2); ctx.arc(86, -86 + buckle, 2.2, 0, Math.PI * 2); ctx.fill();
  hatch(ctx, () => { ctx.beginPath(); ctx.rect(66, -96 + buckle, 26, 30); }, [66, -96, 26, 30], 0.3, 3, 0.4, INK2, R);
  if (st === 'horn') callRings(ctx, 84, -90, t);
}

// ── The Surveyor's Kite ─────────────────────────────────────────────────────
function kite(ctx: C, b: Boss, t: number) {
  const st = b.state, hover = 30 + Math.sin(t * 2.4) * 10, tilt = Math.sin(t * 1.7) * 0.15 + (st === 'leap' ? -0.3 : 0);
  groundWash(ctx, 0, 2, 40, 6, 0.2);
  // the snapping tail, with bows, trailing to the ground
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -hover - 20);
  const tail: [number, number][] = [];
  for (let i = 1; i <= 10; i++) { const x = -i * 8 + Math.sin(t * (st === 'horn' ? 14 : 5) + i) * (6 + i), y = -hover - 20 + i * 6; tail.push([x, y]); ctx.lineTo(x, y); }
  ctx.stroke();
  for (let i = 1; i < tail.length; i += 2) { const [x, y] = tail[i]; ctx.fillStyle = i % 4 === 1 ? RED : GOLD; ctx.beginPath(); ctx.moveTo(x - 6, y - 4); ctx.lineTo(x + 6, y + 4); ctx.lineTo(x + 6, y - 4); ctx.lineTo(x - 6, y + 4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  // the kite itself: a diamond of map paper on crossed spars, Kettlebay drawn on it in blue
  ctx.save(); ctx.translate(0, -hover - 60); ctx.rotate(tilt);
  const k = () => { ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(46, -6); ctx.lineTo(0, 44); ctx.lineTo(-46, -6); ctx.closePath(); };
  ctx.fillStyle = '#efe6cf'; k(); ctx.fill();
  ctx.save(); k(); ctx.clip();
  ctx.strokeStyle = BLUE; ctx.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-40, -30 + i * 14); ctx.bezierCurveTo(-10, -40 + i * 16, 10, -10 + i * 10, 40, -24 + i * 14); ctx.stroke(); }
  ctx.fillStyle = 'rgba(160,120,90,0.4)'; for (let i = 0; i < 6; i++) ctx.fillRect(-14 + i * 5, 12, 4, 4);
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; k(); ctx.stroke();
  ctx.strokeStyle = '#6e5640'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(0, 44); ctx.moveTo(-46, -6); ctx.lineTo(46, -6); ctx.stroke();
  // fold lines, and two eyes inked in the top quarter, with emphatic views on folding
  ctx.strokeStyle = 'rgba(58,34,18,0.4)'; ctx.lineWidth = 0.8; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(-23, -31); ctx.lineTo(23, 19); ctx.moveTo(23, -31); ctx.lineTo(-23, 19); ctx.stroke(); ctx.setLineDash([]);
  const shut = st === 'winded';
  ctx.fillStyle = INK; for (const ex of [-10, 10]) { ctx.beginPath(); ctx.ellipse(ex, -26, 4, shut ? 1 : 4, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-16, -34); ctx.lineTo(-5, -31); ctx.moveTo(16, -34); ctx.lineTo(5, -31); ctx.stroke();
  ctx.restore();
  if (st === 'horn') callRings(ctx, 0, -hover - 60, t);
}

// ── The Bailiff's Coat ──────────────────────────────────────────────────────
function coat(ctx: C, b: Boss, t: number) {
  const R = rng(261), st = b.state, sway = Math.sin(t * 3) * 0.08, float = 8 + Math.sin(t * 2.2) * 4;
  groundWash(ctx, 0, 2, 34, 6, 0.3);
  ctx.translate(0, -float); ctx.rotate(sway);
  // the empty coat: blue municipal wool, standing up with nobody inside
  const body = () => { ctx.beginPath(); ctx.moveTo(-14, -104); ctx.lineTo(14, -104); ctx.lineTo(26, -94); ctx.lineTo(30, -10); ctx.quadraticCurveTo(0, 0, -30, -10); ctx.lineTo(-26, -94); ctx.closePath(); };
  ctx.fillStyle = BLUE; body(); ctx.fill(); hatch(ctx, body, [-30, -104, 60, 104], 1.2, 2.6, 0.5, 'rgba(20,20,40,0.4)', R); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; body(); ctx.stroke();
  // the empty collar, dark inside
  ctx.fillStyle = '#1c1a20'; ctx.beginPath(); ctx.ellipse(0, -104, 12, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = BLUE; ctx.beginPath(); ctx.moveTo(-14, -104); ctx.lineTo(-4, -86); ctx.lineTo(-22, -98); ctx.closePath(); ctx.moveTo(14, -104); ctx.lineTo(4, -86); ctx.lineTo(22, -98); ctx.closePath(); ctx.fill(); ctx.stroke();
  // brass buttons down the front
  for (let y = -84; y < -14; y += 14) { ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(2, y, 3, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 0.8; ctx.stroke(); }
  // the sleeves: loose, flapping, one raised to wipe or throw; orders stitched in the cuffs
  const up = st === 'spear' ? (throwing(b) < 0.5 ? 1 : 0.2) : st === 'horn' ? 1 : 0.1 + Math.sin(t * 4) * 0.1;
  for (const [s, u] of [[-1, st === 'horn' ? 1 : 0.1 - Math.sin(t * 4) * 0.1], [1, up]] as [number, number][]) {
    const sx = s * 24, sy = -92, ex = s * (34 + u * 4), ey = -40 - u * 70;
    ctx.strokeStyle = INK; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(s * 40, (sy + ey) / 2, ex, ey); ctx.stroke();
    ctx.strokeStyle = BLUE; ctx.lineWidth = 11; ctx.stroke();
    ctx.fillStyle = '#e6dcc4'; ctx.beginPath(); ctx.ellipse(ex, ey, 6, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = RED; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(ex - 4, ey); ctx.lineTo(ex + 4, ey); ctx.stroke();
  }
  if (st === 'horn') callRings(ctx, 0, -110, t, 'rgba(63,95,134,0.6)');
}

// ── The Keeper of the Last Ward ─────────────────────────────────────────────
function keeper(ctx: C, b: Boss, t: number) {
  const R = rng(271), st = b.state, c = crouchOf(b, 10), walk = st === 'stalk' ? Math.sin(t * 5) * 7 : 0;
  groundWash(ctx, 0, 2, 34, 7, b.onGround ? 0.5 : 0.15);
  ctx.translate(0, c);
  // sturdy boots and legs under the coat's hem
  limbs(ctx, [{ x1: -6, y1: -30, x2: -8 + walk, y2: -c, w: 5 }, { x1: 6, y1: -30, x2: 8 - walk, y2: -c, w: 5 }], R, true);
  ctx.fillStyle = '#2e2620'; for (const fx of [-8 + walk, 8 - walk]) { ctx.beginPath(); ctx.ellipse(fx + 3, -c - 2, 7, 3.5, 0, 0, Math.PI * 2); ctx.fill(); }
  // the blue coat of the Ward, its right shoulder worn into a groove from the door
  const body = () => { ctx.beginPath(); ctx.moveTo(-16, -92); ctx.quadraticCurveTo(0, -98, 16, -92); ctx.lineTo(22, -28); ctx.quadraticCurveTo(0, -22, -22, -28); ctx.closePath(); };
  ctx.fillStyle = '#34507a'; body(); ctx.fill(); hatch(ctx, body, [-22, -98, 44, 76], 1.2, 2.8, 0.5, 'rgba(20,20,40,0.35)', R); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; body(); ctx.stroke();
  ctx.strokeStyle = '#1e2c44'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(12, -90, 6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  for (let y = -84; y < -32; y += 12) { ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(-2, y, 2.2, 0, Math.PI * 2); ctx.fill(); }
  // head: weathered, grey hair in a bun, a stern mouth
  ctx.fillStyle = '#d8b898'; ctx.beginPath(); ctx.ellipse(0, -104, 10, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#b8b2a8'; ctx.beginPath(); ctx.arc(-4, -114, 9, Math.PI, Math.PI * 2.1); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(-10, -112, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const shut = st === 'winded';
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(4, -105, 1.6, shut ? 0.6 : 1.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(1, -98); ctx.lineTo(7, -98); ctx.stroke();
  // the measuring rod: swung, thrust, or planted
  const swing = st === 'spear' ? (throwing(b) < 0.5 ? -1.2 : 0.6) : st === 'horn' ? -1.5 + Math.sin(t * 12) * 0.2 : st === 'winded' ? 0.9 : -0.2;
  ctx.save(); ctx.translate(16, -80); ctx.rotate(swing);
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 70); ctx.stroke();
  ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = RED; ctx.lineWidth = 1; for (let y = 6; y < 70; y += 8) { ctx.beginPath(); ctx.moveTo(-2, y); ctx.lineTo(2, y); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = '#d8b898'; ctx.beginPath(); ctx.arc(16, -80, 4, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
  if (st === 'horn') { callRings(ctx, 0, -60, t, 'rgba(63,95,134,0.7)'); ctx.strokeStyle = 'rgba(120,160,190,0.7)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const r = 20 + ((t * 80 + i * 30) % 90); ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.2, 0, Math.PI, Math.PI * 2); ctx.stroke(); } }
}

// ── what they throw ─────────────────────────────────────────────────────────
function fish(ctx: C, x: number, y: number, a: number, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
  ctx.fillStyle = '#b8c0c0'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-14, -5); ctx.lineTo(-14, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(5, -1, 1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
export function bossShot2(ctx: C, l: FoeShot, _t: number): boolean {
  const a = Math.atan2(l.vy, l.vx);
  ctx.save(); ctx.translate(l.x, l.y); ctx.strokeStyle = INK; ctx.lineWidth = 1;
  switch (l.kind) {
    case 'fish': ctx.restore(); fish(ctx, l.x, l.y, a, 1.3); return true;
    case 'scale': ctx.rotate(l.t * 12); ctx.fillStyle = '#d8dadc'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); break;
    case 'salt': ctx.rotate(l.t * 6); ctx.fillStyle = '#f6f4ee'; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(7, -2); ctx.lineTo(4, 7); ctx.lineTo(-5, 6); ctx.lineTo(-7, -3); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
    case 'cog': ctx.rotate(l.t * 10); ctx.fillStyle = BRASS; ctx.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 6 : 9, aa = i * Math.PI / 8; ctx.lineTo(Math.cos(aa) * r, Math.sin(aa) * r); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill(); break;
    case 'wax': { const gl = ctx.createRadialGradient(0, 0, 1, 0, 0, 14); gl.addColorStop(0, 'rgba(255,230,150,0.9)'); gl.addColorStop(1, 'rgba(255,230,150,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f4e4b8'; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); break; }
    case 'stone': ctx.rotate(l.t * 4); ctx.fillStyle = '#c48a66'; ctx.fillRect(-9, -7, 18, 14); ctx.strokeRect(-9, -7, 18, 14); ctx.beginPath(); ctx.moveTo(-3, -3); ctx.lineTo(3, 3); ctx.stroke(); break;
    case 'dart': ctx.rotate(a); ctx.fillStyle = PAPER; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-10, -7); ctx.lineTo(-6, 0); ctx.lineTo(-10, 7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.strokeStyle = BLUE; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(8, 0); ctx.stroke(); break;
    case 'button': ctx.rotate(l.t * 8); ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; for (const [dx, dy] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { ctx.beginPath(); ctx.arc(dx, dy, 0.9, 0, Math.PI * 2); ctx.fill(); } break;
    case 'brine': ctx.fillStyle = 'rgba(110,150,180,0.85)'; ctx.beginPath(); ctx.ellipse(0, 0, 8, 6, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(240,250,255,0.7)'; ctx.beginPath(); ctx.arc(-2, -2, 2, 0, Math.PI * 2); ctx.fill(); break;
    default: ctx.restore(); return false;
  }
  ctx.restore();
  return true;
}
