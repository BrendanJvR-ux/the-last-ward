// Drawing for the Sprig slice, in the tower game's pen and ink.
import { INK, INK2, PAPER, GOLD, rng, limbs, eye, proteaHead, hatch, whorl, groundWash, inkFlame, enemyInk, figureFill, windmillBody, windmillSails, airFish, type Seg } from '../ink';
import { P, leafCount, type World, type Player, type Foe, type Solid, type Rect } from './world';

type C = CanvasRenderingContext2D;
export const VIEW = { w: 1280, h: 720 };
/** The camera's zoom: the world is seen this much larger than its own pixels. */
export const ZOOM = 1.3;
/** How much of the world fits on screen. */
export const SEE = { w: VIEW.w / ZOOM, h: VIEW.h / ZOOM };
const RED = '#a3201f', BARK = '#cbb99a', EARTH = '#d9c6a2';

// ── Static layers, drawn once ─────────────────────────────────────────────

/** The far sky and hills, the middle distance, and the stage itself, each a long strip scrolled at its own rate. */
export interface Layers { far: HTMLCanvasElement; mid: HTMLCanvasElement; stage: HTMLCanvasElement; farK: number; midK: number }

export function buildLayers(w: World): Layers {
  const farK = 0.2, midK = 0.45;
  const far = strip(Math.ceil(VIEW.w + (w.width - VIEW.w) * farK) + 40, VIEW.h);
  const mid = strip(Math.ceil(VIEW.w + (w.width - VIEW.w) * midK) + 40, VIEW.h);
  const stage = strip(w.width, VIEW.h);
  paintFar(far.getContext('2d')!, far.width);
  paintMid(mid.getContext('2d')!, mid.width);
  paintStage(stage.getContext('2d')!, w);
  return { far, mid, stage, farK, midK };
}
function strip(wd: number, h: number) { const c = document.createElement('canvas'); c.width = wd; c.height = h; return c; }

function paintFar(ctx: C, wd: number) {
  const R = rng(3);
  // dusk paper: warm at the horizon, a little grey above
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#d9cbb2'); g.addColorStop(0.55, '#ead9b8'); g.addColorStop(1, '#e4d3b6');
  ctx.fillStyle = g; ctx.fillRect(0, 0, wd, VIEW.h);
  // a low sun and a few long clouds in hatched ink
  const sun = ctx.createRadialGradient(wd * 0.62, 330, 4, wd * 0.62, 330, 260);
  sun.addColorStop(0, 'rgba(250,214,140,0.65)'); sun.addColorStop(1, 'rgba(250,214,140,0)');
  ctx.fillStyle = sun; ctx.fillRect(0, 0, wd, VIEW.h);
  ctx.strokeStyle = 'rgba(58,34,18,0.25)'; ctx.lineWidth = 1;
  for (let i = 0; i < wd / 260; i++) {
    const x = i * 260 + R() * 120, y = 80 + R() * 160, L = 120 + R() * 160;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + k * 10, y + k * 6); ctx.quadraticCurveTo(x + L / 2, y + k * 6 - 8, x + L - k * 14, y + k * 6); ctx.stroke(); }
  }
  // far downs, two rows of hills
  for (const [base, amp, col, step] of [[430, 50, 'rgba(160,140,112,0.35)', 300], [470, 40, 'rgba(140,118,90,0.4)', 220]] as [number, number, string, number][]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, VIEW.h);
    for (let x = 0; x <= wd + step; x += step) ctx.quadraticCurveTo(x - step / 2, base - amp * (0.4 + R()), x, base - amp * R() * 0.5);
    ctx.lineTo(wd, VIEW.h); ctx.closePath(); ctx.fill();
  }
  // a few far barrows and standing stones
  ctx.fillStyle = 'rgba(110,90,66,0.35)';
  for (let x = 200; x < wd; x += 340 + R() * 300) { ctx.beginPath(); ctx.ellipse(x, 452, 40 + R() * 30, 14, 0, Math.PI, Math.PI * 2); ctx.fill(); if (R() < 0.5) ctx.fillRect(x + 60, 420, 6, 30); }
}

function paintMid(ctx: C, wd: number) {
  const R = rng(5);
  // rolling fields with hedge lines
  ctx.fillStyle = 'rgba(200,182,148,0.8)'; ctx.beginPath(); ctx.moveTo(0, VIEW.h);
  for (let x = 0; x <= wd + 200; x += 200) ctx.quadraticCurveTo(x - 100, 500 - R() * 40, x, 505 - R() * 20);
  ctx.lineTo(wd, VIEW.h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(58,34,18,0.35)'; ctx.lineWidth = 1;
  for (let x = 0; x < wd; x += 90) { ctx.beginPath(); ctx.moveTo(x, 520 + R() * 10); ctx.lineTo(x + 70, 515 + R() * 10); ctx.stroke(); }
  // the windmill and a few trees along the way, and the castle near the end
  ctx.save(); ctx.globalAlpha = 0.75;
  windmillBody(ctx, wd * 0.18, 500); windmillSails(ctx, wd * 0.18, 446, 0.4);
  for (let x = 120; x < wd - 300; x += 260 + R() * 200) tree(ctx, x, 505, 0.7 + R() * 0.5, R);
  ctx.restore();
  // Goosebridge castle far ahead
  ctx.save(); ctx.globalAlpha = 0.55; ctx.translate(wd - 380, 505); castleSil(ctx); ctx.restore();
}
function tree(ctx: C, x: number, y: number, k: number, R: () => number) {
  const segs: Seg[] = [{ x1: x, y1: y, x2: x, y2: y - 40 * k, w: 6 * k }];
  for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * 0.5; segs.push({ x1: x, y1: y - 30 * k, x2: x + Math.cos(a) * 30 * k, y2: y - 30 * k + Math.sin(a) * 30 * k, w: 2.4 * k }); }
  limbs(ctx, segs, R, false);
  ctx.fillStyle = 'rgba(92,70,50,0.25)'; ctx.beginPath(); ctx.ellipse(x, y - 58 * k, 34 * k, 22 * k, 0, 0, Math.PI * 2); ctx.fill();
}
function castleSil(ctx: C) {
  ctx.fillStyle = 'rgba(120,100,76,0.7)'; ctx.strokeStyle = 'rgba(58,34,18,0.6)'; ctx.lineWidth = 1.2;
  const tower = (x: number, w: number, h: number) => { ctx.beginPath(); ctx.rect(x - w / 2, -h, w, h); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - w / 2 - 3, -h); ctx.lineTo(x, -h - w * 1.2); ctx.lineTo(x + w / 2 + 3, -h); ctx.closePath(); ctx.fill(); ctx.stroke(); };
  ctx.fillRect(-90, -60, 200, 60); ctx.strokeRect(-90, -60, 200, 60);
  tower(-90, 34, 110); tower(0, 46, 160); tower(110, 30, 120);
}

function paintStage(ctx: C, w: World) {
  const R = rng(11);
  for (const s of w.solids) s.kind === 'ground' ? earth(ctx, s, R) : ledge(ctx, s, R);
  for (const t of w.thorns) thornBed(ctx, t, R);
  // signposts and scenery at the start
  sign(ctx, 260, 600, 'to Goosebridge');
}
function earth(ctx: C, s: Solid, R: () => number) {
  const body = () => { ctx.beginPath(); ctx.rect(s.x, s.y, s.w, VIEW.h - s.y + 4); };
  ctx.fillStyle = EARTH; body(); ctx.fill();
  hatch(ctx, body, [s.x, s.y, s.w, VIEW.h - s.y], 0.9, 3.2, 0.5, INK2, R);
  // chalk and flints in the bank
  ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
  for (let i = 0; i < s.w / 40; i++) { const x = s.x + 10 + R() * (s.w - 20), y = s.y + 30 + R() * (VIEW.h - s.y - 40); ctx.fillStyle = PAPER; ctx.beginPath(); ctx.ellipse(x, y, 5 + R() * 6, 3 + R() * 3, R(), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  // turf edge and grass tufts along the top
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.w, s.y); ctx.stroke();
  ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, VIEW.h); ctx.moveTo(s.x + s.w, s.y); ctx.lineTo(s.x + s.w, VIEW.h); ctx.stroke();
  ctx.lineWidth = 0.9; ctx.beginPath();
  for (let x = s.x + 4; x < s.x + s.w - 4; x += 7 + R() * 9) { const h = 4 + R() * 7; ctx.moveTo(x, s.y); ctx.lineTo(x - 2, s.y - h); ctx.moveTo(x + 2, s.y); ctx.lineTo(x + 3, s.y - h * 0.8); }
  ctx.stroke();
  // now and then a small fynbos bush or a flower
  for (let x = s.x + 40; x < s.x + s.w - 40; x += 120 + R() * 160) {
    if (R() < 0.5) proteaHead(ctx, x, s.y - 4, 0.9, R);
    else { ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(x, s.y - 9, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x, s.y); ctx.lineTo(x, s.y - 7); ctx.stroke(); }
  }
}
function ledge(ctx: C, s: Solid, R: () => number) {
  const top = () => { ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.w, s.y); ctx.lineTo(s.x + s.w - 10, s.y + s.h); ctx.lineTo(s.x + 10, s.y + s.h); ctx.closePath(); };
  ctx.fillStyle = '#d8c7a8'; top(); ctx.fill(); hatch(ctx, top, [s.x, s.y, s.w, s.h], 0.8, 2.2, 0.45, INK, R);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; top(); ctx.stroke();
  // roots trailing underneath
  ctx.lineWidth = 0.8; ctx.beginPath();
  for (let x = s.x + 14; x < s.x + s.w - 14; x += 18 + R() * 14) { ctx.moveTo(x, s.y + s.h); ctx.quadraticCurveTo(x + (R() - 0.5) * 10, s.y + s.h + 10, x + (R() - 0.5) * 12, s.y + s.h + 16 + R() * 14); }
  ctx.stroke();
  ctx.lineWidth = 0.9; ctx.beginPath(); for (let x = s.x + 6; x < s.x + s.w - 6; x += 8) { ctx.moveTo(x, s.y); ctx.lineTo(x - 1.5, s.y - 4 - R() * 3); } ctx.stroke();
}
function thornBed(ctx: C, t: Rect, R: () => number) {
  ctx.strokeStyle = INK; ctx.lineCap = 'round';
  for (let x = t.x + 4; x < t.x + t.w; x += 10) {
    ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x, t.y + t.h); ctx.quadraticCurveTo(x + (R() - 0.5) * 10, t.y + 4, x + (R() - 0.5) * 8, t.y - 6); ctx.stroke();
    ctx.lineWidth = 0.8; ctx.beginPath(); for (let k = 0; k < 3; k++) { const yy = t.y + 10 - k * 6; ctx.moveTo(x, yy); ctx.lineTo(x + 4, yy - 3); ctx.moveTo(x, yy - 2); ctx.lineTo(x - 4, yy - 5); } ctx.stroke();
    if (R() < 0.35) { ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(x + 2, t.y - 2, 1.8, 0, Math.PI * 2); ctx.fill(); }
  }
}
function sign(ctx: C, x: number, y: number, text: string) {
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 60); ctx.stroke();
  ctx.fillStyle = PAPER; ctx.beginPath(); ctx.moveTo(x - 10, y - 62); ctx.lineTo(x + 110, y - 62); ctx.lineTo(x + 124, y - 50); ctx.lineTo(x + 110, y - 38); ctx.lineTo(x - 10, y - 38); ctx.closePath(); ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = INK; ctx.font = 'italic 15px Palatino, Georgia, serif'; ctx.textAlign = 'left'; ctx.fillText(text, x - 2, y - 45);
}

// ── Moving things ──────────────────────────────────────────────────────────

export function drawWorld(ctx: C, w: World, L: Layers, camX: number, camY: number, t: number) {
  ctx.save(); ctx.scale(ZOOM, ZOOM);
  ctx.drawImage(L.far, -camX * L.farK, -camY * 0.3);
  ctx.drawImage(L.mid, -camX * L.midK, -camY * 0.6);
  ctx.translate(-camX, -camY);
  ctx.drawImage(L.stage, 0, 0);
  for (const m of w.movers) raft(ctx, m);
  for (const c of w.checkpoints) lanternPost(ctx, c.x, c.y, c.lit, t);
  gate(ctx, w.goal, t);
  for (const l of w.leaves) if (!l.got) goldLeaf(ctx, l.x, l.y + Math.sin(l.t * 2.4) * 4, l.t);
  for (const f of w.foes) drawFoe(ctx, f);
  for (const sd of w.seeds) seedShot(ctx, sd.x, sd.y, sd.vx, sd.vy, sd.spin);
  drawSprig(ctx, w.player, t);
  ctx.restore();
}

function raft(ctx: C, m: Rect) {
  const R = rng(8);
  // a raft of bound reeds, floating on nothing at all
  ctx.fillStyle = BARK; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.rect(m.x, m.y, m.w, m.h); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 0.5; ctx.beginPath(); for (let y = m.y + 3; y < m.y + m.h; y += 3) { ctx.moveTo(m.x, y); ctx.lineTo(m.x + m.w, y); } ctx.stroke();
  ctx.lineWidth = 1.4; for (const k of [0.2, 0.8]) { ctx.beginPath(); ctx.moveTo(m.x + m.w * k, m.y - 1); ctx.lineTo(m.x + m.w * k, m.y + m.h + 1); ctx.stroke(); }
  // a little striped air-fish towing it, and one underneath
  airFish(ctx, m.x + m.w + 16, m.y + 2, 0.7, 1, R() * 6);
  airFish(ctx, m.x + 30, m.y + m.h + 14, 0.6, -1, 2);
}
function lanternPost(ctx: C, x: number, y: number, lit: boolean, t: number) {
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 74); ctx.quadraticCurveTo(x + 2, y - 86, x + 16, y - 84); ctx.stroke();
  const lx = x + 16, ly = y - 82;
  if (lit) {
    const g = ctx.createRadialGradient(lx, ly + 10, 2, lx, ly + 10, 70);
    g.addColorStop(0, `rgba(250,214,130,${0.6 + 0.08 * Math.sin(t * 5)})`); g.addColorStop(1, 'rgba(240,190,100,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly + 10, 70, 0, Math.PI * 2); ctx.fill();
  }
  const box = () => { ctx.beginPath(); ctx.moveTo(lx - 7, ly + 4); ctx.lineTo(lx + 7, ly + 4); ctx.lineTo(lx + 9, ly + 22); ctx.lineTo(lx - 9, ly + 22); ctx.closePath(); };
  ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly + 4); ctx.stroke();
  ctx.fillStyle = lit ? 'rgba(250,232,190,0.8)' : PAPER; box(); ctx.fill(); ctx.lineWidth = 1.4; box(); ctx.stroke();
  if (lit) inkFlame(ctx, lx, ly + 20, 11, 0.12 + Math.sin(t * 7) * 0.08);
  else { ctx.fillStyle = INK2; ctx.fillRect(lx - 1, ly + 14, 2, 6); }
}
function gate(ctx: C, g: Rect, t: number) {
  // the castle's postern gate: two little towers and an open door with light inside
  const x = g.x, y = g.y + g.h;
  ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  for (const tx of [x - 20, x + g.w - 10]) {
    ctx.beginPath(); ctx.rect(tx, y - 180, 30, 180); ctx.fill(); ctx.stroke();
    hatch(ctx, () => { ctx.beginPath(); ctx.rect(tx + 18, y - 180, 12, 180); }, [tx, y - 180, 30, 180], 1, 2, 0.5);
    ctx.beginPath(); ctx.moveTo(tx - 4, y - 180); ctx.lineTo(tx + 15, y - 226); ctx.lineTo(tx + 34, y - 180); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(tx + 15, y - 226); ctx.lineTo(tx + 15, y - 246); ctx.lineTo(tx + 32, y - 240 + Math.sin(t * 3) * 2); ctx.lineTo(tx + 15, y - 234); ctx.closePath(); ctx.fill(); ctx.fillStyle = PAPER;
  }
  ctx.beginPath(); ctx.rect(x + 10, y - 120, g.w - 20, 120); ctx.fill(); ctx.stroke();
  const door = () => { ctx.beginPath(); ctx.moveTo(x + 30, y); ctx.lineTo(x + 30, y - 70); ctx.arc(x + g.w / 2, y - 70, g.w / 2 - 30, Math.PI, 0); ctx.lineTo(x + g.w - 30, y); ctx.closePath(); };
  const glow = ctx.createLinearGradient(0, y - 110, 0, y);
  glow.addColorStop(0, 'rgba(250,214,130,0.9)'); glow.addColorStop(1, 'rgba(240,180,90,0.6)');
  ctx.fillStyle = glow; door(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; for (let k = x + 14; k < x + g.w - 10; k += 16) ctx.fillRect(k, y - 132, 10, 12);
}
function goldLeaf(ctx: C, x: number, y: number, t: number) {
  ctx.save(); ctx.translate(x, y); ctx.scale(Math.cos(t * 2), 1); ctx.rotate(-0.5);
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 20);
  g.addColorStop(0, 'rgba(240,210,122,0.5)'); g.addColorStop(1, 'rgba(240,210,122,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
  const lf = () => { ctx.beginPath(); ctx.moveTo(-9, 0); ctx.quadraticCurveTo(0, -7, 9, 0); ctx.quadraticCurveTo(0, 7, -9, 0); };
  ctx.fillStyle = GOLD; lf(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; lf(); ctx.stroke();
  ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); for (let v = -5; v < 7; v += 3) { ctx.moveTo(v, 0); ctx.lineTo(v + 2, -3); ctx.moveTo(v, 0); ctx.lineTo(v + 2, 3); } ctx.stroke();
  ctx.restore();
}

function drawFoe(ctx: C, f: Foe) {
  const cx = f.x + f.w / 2, by = f.y + f.h;
  ctx.save();
  if (f.deadT > 0) { ctx.globalAlpha = Math.max(0, 1 - f.deadT / 0.9); ctx.translate(cx, by); ctx.rotate(f.dir * -f.deadT * 2); ctx.translate(-cx, -by); }
  if (f.hurtT > 0 && Math.floor(f.hurtT * 30) % 2 === 0) ctx.globalAlpha *= 0.5;
  figureFill(f.kind === 'levy' ? '#8a7056' : '#6e5640');
  ctx.translate(cx, by); const k = f.kind === 'levy' ? 1.45 : 1.35; ctx.scale(k, k);
  enemyInk(ctx, f.kind, 0, 0, f.dir, f.bob);
  figureFill(null);
  ctx.restore();
}

// ── Sprig ───────────────────────────────────────────────────────────────────

const SPRIG_R = () => rng(51);
/** Sprig with his feet at the bottom centre of his box, posed by what he is doing. */
export function drawSprig(ctx: C, p: Player, t: number) {
  if (p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0) return;
  const R = SPRIG_R();
  const x = p.x + p.w / 2, y = p.y + p.h;
  ctx.save(); ctx.translate(x, y); ctx.scale(p.face * 1.05, 1.05);
  groundWash(ctx, 0, 2, 16, 3, p.onGround ? 0.45 : 0.15);
  const air = !p.onGround, rising = p.vy < 0;
  const s = p.stride, run = Math.abs(p.vx) > 20 && !air;
  const lash = p.lashT > 0 ? p.lashT / P.lash.dur : 0;
  // the leaf cloak, streaming back with speed
  const stream = Math.min(1, Math.abs(p.vx) / P.runMax) + (air ? 0.4 : 0);
  for (let i = 0; i < 4; i++) leafShape(ctx, -2, -28 + i * 3, Math.PI + 0.4 + i * 0.22 - stream * 0.5 + Math.sin(t * 6 + i) * 0.05 * stream, 14 - i * 2);
  // legs
  const legs: [number, number][] = air
    ? (rising ? [[-6, -6], [6, -3]] : [[-5, 0], [7, -2]])
    : run ? [[Math.sin(s * 6) * 9, -Math.max(0, Math.cos(s * 6)) * 4], [-Math.sin(s * 6) * 9, -Math.max(0, -Math.cos(s * 6)) * 4]]
      : [[-5, 0], [5, 0]];
  const hip = -16, segs: Seg[] = [];
  for (const [fx, fy] of legs) { const kx = fx * 0.5 + (fx > 0 ? 2 : -1), ky = hip * 0.5 + (air ? -2 : 0); segs.push({ x1: fx * 0.15, y1: hip, x2: kx, y2: ky, w: 3 }, { x1: kx, y1: ky, x2: fx, y2: fy, w: 2.3 }); }
  segs.push({ x1: 0, y1: hip + 1, x2: 0.5, y2: hip - 9, w: 8 }, { x1: 0.5, y1: hip - 9, x2: 2, y2: hip - 16, w: 6 });
  // arms: the back arm swings; the whip arm is raised and cracks forward
  const back = run ? Math.sin(s * 6) * 5 : 0;
  segs.push({ x1: -4, y1: -28, x2: -9 - back, y2: -21, w: 2.4 }, { x1: -9 - back, y1: -21, x2: -11 - back, y2: -15, w: 1.8 });
  const sling = !lash && p.slingT < P.sling.pose ? p.slingT / P.sling.pose : 0;
  const hand = lash ? (lash < 0.25 ? { x: -2, y: -42 } : { x: 14, y: -30 })
    : sling ? (sling < 0.35 ? { x: 2, y: -48 } : { x: 15, y: -40 + sling * 8 })
      : air ? { x: 12, y: -34 } : { x: 12, y: -22 + (run ? -back * 0.4 : 0) };
  segs.push({ x1: 4, y1: -28, x2: (4 + hand.x) / 2 + 2, y2: (hand.y - 28) / 2 - 2, w: 2.4 }, { x1: (4 + hand.x) / 2 + 2, y1: (hand.y - 28) / 2 - 2, x2: hand.x, y2: hand.y, w: 1.8 });
  limbs(ctx, segs, R, true);
  whorl(ctx, 1.5, hip - 6, 1.6, R, 0.35);
  // scarf, flying back
  ctx.strokeStyle = RED; ctx.lineCap = 'round'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-3, -31); ctx.lineTo(6, -30); ctx.stroke();
  const flap = Math.sin(t * 10) * 2 * (0.3 + stream);
  ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-3, -31); ctx.bezierCurveTo(-9, -30 + flap, -13 - stream * 4, -26 - stream * 3, -18 - stream * 6, -28 - stream * 4 + flap); ctx.stroke();
  proteaHead(ctx, 4, -37, 1.5, R);
  eye(ctx, 7, -36.5, 2.6, 0.45);
  // the root whip
  if (sling) slingCords(ctx, hand, sling);
  if (lash) whip(ctx, hand, lash, R);
  else { // coiled at the belt
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(-4, -18, 4, 2.4, 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = BARK; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(-4, -18, 3, 1.6, 0.3, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}
function leafShape(ctx: C, x: number, y: number, a: number, L: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const p = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.5, -5, L, 0); ctx.quadraticCurveTo(L * 0.5, 4, 0, 0); };
  ctx.fillStyle = PAPER; p(); ctx.fill(); hatch(ctx, p, [0, -5, L, 9], 0.7, 1.3, 0.3, INK2);
  ctx.strokeStyle = INK; ctx.lineWidth = 0.7; p(); ctx.stroke();
  ctx.restore();
}
/** The sling's grass cords from the hand: whirled overhead, then the empty pouch trailing after the throw. */
function slingCords(ctx: C, hand: { x: number; y: number }, k: number) {
  const a = k < 0.35 ? -Math.PI * 0.9 + k * 14 : 0.6 + (k - 0.35) * 2;
  const px = hand.x + Math.cos(a) * 12, py = hand.y + Math.sin(a) * 12;
  if (k < 0.35) { ctx.save(); ctx.strokeStyle = 'rgba(58,34,18,0.45)'; ctx.lineWidth = 0.7; ctx.setLineDash([1.5, 2.5]); ctx.beginPath(); ctx.arc(hand.x, hand.y, 12, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(px - 1.5, py); ctx.moveTo(hand.x, hand.y); ctx.lineTo(px + 1.5, py + 1); ctx.stroke();
  ctx.fillStyle = BARK; ctx.beginPath(); ctx.ellipse(px, py, 3, 1.8, a, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 0.8; ctx.stroke();
  if (k < 0.35) { ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(px, py - 0.6, 1.5, 1.1, 0, 0, Math.PI * 2); ctx.fill(); }
}
/** A hard seed in flight, spinning, with a short trail. */
function seedShot(ctx: C, x: number, y: number, vx: number, vy: number, spin: number) {
  const sp = Math.hypot(vx, vy) || 1;
  ctx.strokeStyle = 'rgba(58,34,18,0.45)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x - (vx / sp) * (6 + i * 5), y - (vy / sp) * (6 + i * 5) + (i - 2) * 1.5); ctx.lineTo(x - (vx / sp) * (10 + i * 5), y - (vy / sp) * (10 + i * 5) + (i - 2) * 1.5); ctx.stroke(); }
  ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
  ctx.fillStyle = '#4a3020'; ctx.beginPath(); ctx.ellipse(0, 0, 4.2, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.strokeStyle = 'rgba(244,236,220,0.75)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-2.4, -0.6); ctx.quadraticCurveTo(0, -2, 2.4, -0.6); ctx.stroke();
  ctx.restore();
}

/** The whip from the hand: wound back over the head, then cracking out to its full reach. */
function whip(ctx: C, hand: { x: number; y: number }, k: number, R: () => number) {
  const reach = P.lash.reach / 1.05;
  const out = k < 0.25 ? 0.15 : Math.min(1, (k - 0.25) / 0.35);
  const tipX = k < 0.25 ? -22 : 10 + reach * out, tipY = k < 0.25 ? -58 : -24 + (1 - out) * -16 + Math.sin(k * 18) * 3;
  const cx = (hand.x + tipX) / 2 + 6, cy = Math.min(hand.y, tipY) - 14 * (1 - out);
  const N = 24;
  const at = (u: number) => [(1 - u) * (1 - u) * hand.x + 2 * u * (1 - u) * cx + u * u * tipX, (1 - u) * (1 - u) * hand.y + 2 * u * (1 - u) * cy + u * u * tipY];
  ctx.lineCap = 'round';
  for (const [col, extra] of [[INK, 1], [BARK, 0]] as [string, number][]) {
    ctx.strokeStyle = col;
    for (let i = 0; i < N; i++) { const [a, b] = at(i / N), [c, d] = at((i + 1) / N); ctx.lineWidth = Math.max(0.4, 2.4 * (1 - i / N)) + extra; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
  }
  if (out >= 1 && k < 0.75) {
    ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + R(); ctx.beginPath(); ctx.moveTo(tipX + Math.cos(a) * 3, tipY + Math.sin(a) * 3); ctx.lineTo(tipX + Math.cos(a) * 7, tipY + Math.sin(a) * 7); ctx.stroke(); }
  }
}

// ── HUD ────────────────────────────────────────────────────────────────────

export function drawHud(ctx: C, w: World, banner: { text: string; t: number } | null) {
  const p = w.player;
  // hearts: little protea buds, filled while you have them
  for (let i = 0; i < P.hp; i++) {
    const x = 34 + i * 34, y = 40;
    ctx.save(); ctx.globalAlpha = i < p.hp ? 1 : 0.3;
    proteaHead(ctx, x, y + 10, 1.2, rng(9 + i));
    if (i < p.hp) { ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(x, y + 6, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  goldLeaf(ctx, 150, 44, 0);
  ctx.fillStyle = INK; ctx.font = 'italic 600 24px Palatino, Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(`${leafCount(w)} / ${w.leaves.length}`, 168, 52);
  ctx.textAlign = 'right'; ctx.font = 'italic 20px Palatino, Georgia, serif';
  const tm = Math.floor(w.time);
  ctx.fillText(`${Math.floor(tm / 60)}:${String(tm % 60).padStart(2, '0')}`, VIEW.w - 30, 50);
  if (banner && banner.t > 0) {
    ctx.save(); ctx.globalAlpha = Math.min(1, banner.t);
    ctx.textAlign = 'center'; ctx.font = 'italic 600 30px Palatino, Georgia, serif';
    ctx.fillStyle = 'rgba(228,211,182,0.85)'; const wd = ctx.measureText(banner.text).width + 60;
    ctx.fillRect(VIEW.w / 2 - wd / 2, 70, wd, 50); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.strokeRect(VIEW.w / 2 - wd / 2, 70, wd, 50);
    ctx.fillStyle = INK; ctx.fillText(banner.text, VIEW.w / 2, 104);
    ctx.restore();
  }
}

/** A parchment card in the middle of the screen. */
export function drawCard(ctx: C, title: string, lines: string[], foot: string) {
  ctx.fillStyle = 'rgba(30,22,14,0.35)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const cw = 640, ch = 150 + lines.length * 34, x = VIEW.w / 2 - cw / 2, y = VIEW.h / 2 - ch / 2;
  ctx.fillStyle = '#efe4cc'; ctx.fillRect(x, y, cw, ch);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(x + 8, y + 8, cw - 16, ch - 16); ctx.lineWidth = 1; ctx.strokeRect(x + 16, y + 16, cw - 32, ch - 32);
  ctx.fillStyle = INK; ctx.textAlign = 'center';
  ctx.font = 'italic 600 44px Palatino, Georgia, serif'; ctx.fillText(title, VIEW.w / 2, y + 70);
  ctx.font = 'italic 21px Palatino, Georgia, serif'; ctx.fillStyle = 'rgba(58,34,18,0.85)';
  lines.forEach((l, i) => ctx.fillText(l, VIEW.w / 2, y + 112 + i * 34));
  ctx.font = 'italic 600 20px Palatino, Georgia, serif'; ctx.fillStyle = RED; ctx.fillText(foot, VIEW.w / 2, y + ch - 30);
}
