// The bosses of the wild places, in pen and ink: Old Gnarl (the Old Wood), the Burrow Mother (the Old Tunnel),
// the Barrow-Wight (the Barrows) and the Old Pincushion (the Mountain Road). The Hunt-Master is drawn in draw.ts.
// Each is drawn with its feet at the bottom centre of its box, facing the way it faces, posed by its state.
import { INK, INK2, PAPER, GOLD, rng, limbs, eye, hatch, whorl, groundWash, enemyInk, figureFill, towerInk, inkFlame, type Seg } from '../ink';
import { P as PHYS, TURRETS, GNARL, gnarlDoor, type Boss, type FoeShot, type Turret, type Exit } from './world';
import { vineLeaf, grapeBunch } from './winelands';
import { drawBoss2, bossShot2 } from './bosses2';

type C = CanvasRenderingContext2D;
const RED = '#a3201f', BARK = '#cbb99a';

/** Fallen: it tips over and fades. Struck: it flickers. Then the body is drawn at its feet, facing its way. */
export function pose(ctx: C, b: Boss, s = 1) {
  const x = b.x + b.w / 2, y = b.y + b.h;
  if (b.state === 'fallen') { ctx.globalAlpha = Math.max(0.2, 1 - b.t / 3); ctx.translate(x, y); ctx.rotate(-b.dir * Math.min(1.3, b.t * 2)); ctx.translate(-x, -y); }
  if (b.hurtT > 0) ctx.globalAlpha *= 0.6;
  ctx.translate(x, y); ctx.scale(b.dir * s, s);
}
/** Winded: gold stars circling over its head. */
export function stars(ctx: C, b: Boss, t: number) {
  if (b.state !== 'winded') return;
  const x = b.x + b.w / 2;
  ctx.fillStyle = GOLD; ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
  for (let i = 0; i < 3; i++) {
    const a = t * 3 + i * 2.1, sx = x + Math.cos(a) * (b.w * 0.5 + 6), sy = b.y - 8 + Math.sin(a) * 6;
    ctx.beginPath(); for (let j = 0; j < 10; j++) { const r = j % 2 ? 2 : 5, aa = (j / 10) * Math.PI * 2; ctx.lineTo(sx + Math.cos(aa) * r, sy + Math.sin(aa) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
/** Rings rolling out from a call (the horn's, the oak's groan, the wight's wail). */
export function callRings(ctx: C, x: number, y: number, t: number, col = 'rgba(58,34,18,0.55)') {
  ctx.strokeStyle = col; ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) { const r = 14 + ((t * 40 + i * 14) % 42); ctx.globalAlpha = Math.max(0, 1 - r / 56); ctx.beginPath(); ctx.arc(x, y, r, -1.1, 0.4); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
function oakLeaf(ctx: C, x: number, y: number, a: number, L: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const p = () => {
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (let i = 1; i <= 4; i++) { const u = i / 4; ctx.quadraticCurveTo(L * (u - 0.12), -6 - (i % 2) * 2, L * u, -2.4 * (1 - u * 0.6)); }
    for (let i = 4; i >= 1; i--) { const u = i / 4; ctx.quadraticCurveTo(L * (u - 0.12), 6 + (i % 2) * 2, L * (u - 0.25), 2.4 * (1 - u * 0.6)); }
    ctx.closePath();
  };
  ctx.fillStyle = '#9aa06a'; p(); ctx.fill(); hatch(ctx, p, [0, -8, L, 16], 0.8, 1.6, 0.3, INK2);
  ctx.strokeStyle = INK; ctx.lineWidth = 0.7; p(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L * 0.85, 0); ctx.stroke();
  ctx.restore();
}
function acorn(ctx: C, x: number, y: number, a: number, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
  ctx.fillStyle = '#b08850'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(0, 2, 5, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6e5640'; ctx.beginPath(); ctx.ellipse(0, -3, 6, 3.6, 0, Math.PI, 0); ctx.lineTo(6, -2); ctx.lineTo(-6, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 0.5; ctx.beginPath(); for (let i = -4; i <= 4; i += 2) { ctx.moveTo(i, -6); ctx.lineTo(i + 1.2, -2.4); } ctx.stroke();
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -6.4); ctx.lineTo(1, -9); ctx.stroke();
  ctx.restore();
}

// ── Old Gnarl, the walking oak ─────────────────────────────────────────────

/** A small numbered door, as on his back or hanging loose. */
function gnarlDoorShape(ctx: C, x: number, y: number, w: number, h: number, n: number, rot = 0) {
  ctx.save(); ctx.translate(x + w / 2, y); ctx.rotate(rot);
  ctx.fillStyle = '#7a8a6a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.rect(-w / 2, 0, w, h); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 0.7; ctx.beginPath(); ctx.rect(-w / 2 + 3, 3, w - 6, h * 0.42); ctx.rect(-w / 2 + 3, h * 0.5, w - 6, h * 0.45); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = `700 ${Math.max(8, w * 0.32)}px Palatino, Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(n), 0, h * 0.24);
  ctx.beginPath(); ctx.arc(w / 2 - 4, h * 0.55, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
/** Before Old Gnarl's body: the ground torn where he rises, where his arm will land, the arm stuck in the bank. */
function gnarlGround(ctx: C, b: Boss, t: number) {
  const floor = b.arena.floor, cx = b.x + b.w / 2;
  ctx.save();
  if (b.state === 'rise') {
    // roots and branches burst out of the ground all round him, earth flying
    const u = Math.min(1, b.t / GNARL.rise), R = rng(17);
    ctx.strokeStyle = '#5a4030'; ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const rx = cx + (i - 4) * 34 + (R() - 0.5) * 10, hgt = (50 + R() * 90) * Math.min(1, u * 1.6 - i * 0.05), lean = (i - 4) * 8;
      if (hgt <= 0) continue;
      ctx.lineWidth = 3 + R() * 5; ctx.beginPath(); ctx.moveTo(rx, floor); ctx.quadraticCurveTo(rx + lean * 0.4, floor - hgt * 0.6, rx + lean + Math.sin(t * 6 + i) * 4, floor - hgt); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(90,64,40,0.7)';
    for (let i = 0; i < 14; i++) { const a = -Math.PI * (0.1 + 0.8 * (i / 13)), r = 30 + u * 160 * ((i * 37) % 10) / 10; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, floor + Math.sin(a) * r * 0.8 + u * u * 90, 3 + (i % 3), 0, Math.PI * 2); ctx.fill(); }
  }
  if (b.state === 'slam' && b.strikeX !== undefined) {
    // where it lands: a crack, darkening, with dust kicking up
    const u = Math.min(1, b.t / GNARL.tele);
    ctx.strokeStyle = `rgba(58,34,18,${0.3 + 0.6 * u})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(b.strikeX, floor + 2, 22 + u * 18, 5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); for (const d of [-1, 1]) { ctx.moveTo(b.strikeX + d * 10, floor + 1); ctx.lineTo(b.strikeX + d * (30 + u * 60), floor + 3); } ctx.stroke();
  }
  if (b.state === 'stuck' && b.strikeX !== undefined) {
    // the arm runs from his shoulder down into the bank, with the loose door swinging from it
    const sx = b.dir > 0 ? b.x + b.w - 14 : b.x + 14, sy = b.y + 18, heave = Math.sin(t * 9) * 3;
    ctx.strokeStyle = '#6a5040'; ctx.lineCap = 'round'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + b.strikeX) / 2, sy - 30 + heave, b.strikeX, floor + 6); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = 'rgba(90,64,40,0.8)'; ctx.beginPath(); ctx.ellipse(b.strikeX, floor, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
    const r = gnarlDoor(b);
    if (r) {
      const n = GNARL.numbers[b.doors ?? 0], dx = (r.x + r.w / 2 + sx) / 2 - GNARL.door.w / 2;
      gnarlDoorShape(ctx, dx, r.y, GNARL.door.w, GNARL.door.h, n, Math.sin(t * 5) * 0.12);
      // a gold glint: hit this
      ctx.strokeStyle = `rgba(232,190,90,${0.5 + 0.5 * Math.sin(t * 8)})`; ctx.lineWidth = 2.5; ctx.strokeRect(dx - 4, r.y - 4, GNARL.door.w + 8, GNARL.door.h + 8);
    }
  }
  ctx.restore();
}
function drawGnarl(ctx: C, b: Boss, t: number) {
  const R = rng(83), st = b.state, k = b.t;
  gnarlGround(ctx, b, t);
  ctx.save();
  if (st === 'rise') {
    // up out of the millrace: from below the floor, swaying, the ground closing round his roots
    const u = Math.min(1, k / GNARL.rise), up = 1 - (1 - u) * (1 - u) * (1 - u);
    ctx.beginPath(); ctx.rect(b.x - 200, b.y - 400, b.w + 400, b.h + 400); ctx.clip();
    ctx.translate(Math.sin(k * 14) * 3 * (1 - u), (1 - up) * (b.h + 20));
  }
  if (st === 'fallen') {
    // he does not topple: he sits down hard where he stood, head bowed, and weeps
    const u = Math.min(1, k / 0.6);
    ctx.translate(b.x + b.w / 2, b.y + b.h); ctx.scale(1, 1 - 0.28 * u); ctx.translate(-(b.x + b.w / 2), -(b.y + b.h));
  }
  pose(ctx, st === 'fallen' ? { ...b, state: 'stalk' } : b);
  groundWash(ctx, 0, 2, 52, 8, b.onGround ? 0.5 : 0.15);
  const crouch = st === 'leap' && b.onGround ? Math.min(1, k / PHYS.hunt.crouch) * 16 : st === 'winded' ? 10 : 0;
  const walk = st === 'stalk' ? Math.sin(t * 6) * 9 : 0;
  ctx.translate(0, crouch);
  // root legs: three each side, splayed
  const segs: Seg[] = [];
  for (const [fx, sw] of [[-14, walk], [14, -walk]] as [number, number][]) {
    segs.push({ x1: fx * 0.6, y1: -40, x2: fx + sw * 0.5, y2: -18 - crouch * 0.4, w: 10 }, { x1: fx + sw * 0.5, y1: -18 - crouch * 0.4, x2: fx * 1.5 + sw, y2: -crouch, w: 7 });
    segs.push({ x1: fx + sw * 0.5, y1: -18 - crouch * 0.4, x2: fx * 0.7 + sw - 8, y2: -crouch, w: 4 });
  }
  limbs(ctx, segs, R, true);
  // torn free in his second phase: loose roots thrash at his feet
  const ph = b.phase ?? 1, roaring = (b.phaseT ?? 0) > 0;
  if (ph >= 2) {
    ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const rx = -30 + i * 15, wig = Math.sin(t * 5 + i * 1.7) * 8; ctx.beginPath(); ctx.moveTo(rx * 0.5, -30); ctx.quadraticCurveTo(rx + wig, -14, rx * 1.4 + wig * 1.5, 2); ctx.stroke(); }
  }
  // the trunk: broad, ridged bark, a hollow for a mouth
  const trunk = () => { ctx.beginPath(); ctx.moveTo(-24, -36); ctx.bezierCurveTo(-30, -70, -26, -100, -20, -122); ctx.lineTo(20, -124); ctx.bezierCurveTo(26, -100, 30, -70, 24, -36); ctx.quadraticCurveTo(0, -28, -24, -36); ctx.closePath(); };
  ctx.fillStyle = '#8d7458'; trunk(); ctx.fill();
  ctx.save(); trunk(); ctx.clip();
  ctx.strokeStyle = INK; ctx.lineWidth = 0.7; ctx.beginPath();
  for (let i = 0; i < 12; i++) { const x0 = -26 + i * 4.6 + (R() - 0.5) * 2; ctx.moveTo(x0, -30); ctx.bezierCurveTo(x0 + (R() - 0.5) * 6, -60, x0 + (R() - 0.5) * 6, -90, x0 + (R() - 0.5) * 3, -126); }
  ctx.stroke();
  hatch(ctx, trunk, [0, -126, 30, 96], 1.2, 2.2, 0.45, INK, R);
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; trunk(); ctx.stroke();
  whorl(ctx, -12, -56, 5, R, 0.5);
  // face: two knot-hole eyes that glow, a hollow mouth that opens to groan
  const shut = st === 'winded' || st === 'fallen';
  for (const ex of [-6, 12]) {
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(ex, -96, 6, shut ? 1.6 : 5, 0, 0, Math.PI * 2); ctx.fill();
    if (!shut) { ctx.fillStyle = ph >= 2 ? '#e05a30' : '#e0b040'; ctx.beginPath(); ctx.arc(ex + 1.4, -96, 1.8, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-14, -106); ctx.lineTo(-2, -102); ctx.moveTo(18, -106); ctx.lineTo(8, -102); ctx.stroke();
  const gape = st === 'horn' ? 8 + Math.sin(t * 20) * 1.5 : st === 'spear' ? 5 : 2.5;
  ctx.fillStyle = '#2a170c'; ctx.beginPath(); ctx.ellipse(4, -78, 8, gape, 0, 0, Math.PI * 2); ctx.fill();
  // branch arms: swinging as it walks, flung up to throw, raised high to groan
  const throwing = st === 'spear' ? (k % PHYS.hunt.spearGap) / PHYS.hunt.spearGap : 0;
  const arm = (side: 1 | -1, up: number): Seg[] => {
    const sx = side * 20, sy = -104;
    const ex = side * (32 - up * 6), ey = -90 - up * 34, hx = side * (40 - up * 10) + (side > 0 && throwing > 0.5 ? 16 : 0), hy = -76 - up * 62;
    return [{ x1: sx, y1: sy, x2: ex, y2: ey, w: 7 }, { x1: ex, y1: ey, x2: hx, y2: hy, w: 4.5 }, { x1: hx, y1: hy, x2: hx + side * 8, y2: hy - 8, w: 2 }, { x1: hx, y1: hy, x2: hx + side * 2, y2: hy + 10, w: 2 }];
  };
  const slamUp = st === 'slam' ? 1.3 + Math.sin(t * 40) * 0.08 : 0;
  const upR = st === 'slam' ? slamUp : st === 'stuck' ? -0.6 : st === 'rise' ? 1.1 : st === 'fallen' ? -0.5 : st === 'horn' ? 1 : st === 'spear' ? (throwing < 0.5 ? 1 : 0.3) : st === 'leap' && !b.onGround ? 0.9 : Math.sin(t * 6) * 0.15 + 0.1;
  const upL = st === 'horn' ? 1 : st === 'leap' && !b.onGround ? 0.9 : st === 'winded' ? -0.3 : -Math.sin(t * 6) * 0.15 + 0.1;
  // his front arm, when it is down in the bank, is drawn with the ground (it runs off to where it struck)
  limbs(ctx, st === 'stuck' ? arm(-1, st === 'stuck' ? 0.4 : upL) : [...arm(-1, st === 'fallen' ? 0.9 : st === 'rise' ? 1.1 : upL), ...arm(1, upR)], R, true);
  // the numbered doors grown into his back (bark over their hinges), the ones still held
  // (while his arm is stuck, the next of them hangs from it instead, so it is not drawn here twice)
  if (b.kind === 'gnarl') for (let i = (b.doors ?? 0) + (gnarlDoor(b) ? 1 : 0); i < GNARL.doors; i++) gnarlDoorShape(ctx, -30 - i * 9, -116 + i * 26, 18, 26, GNARL.numbers[i], -0.15 + i * 0.08);
  if (st === 'fallen') {
    // the tears: sap running from the knot-hole eyes
    ctx.fillStyle = 'rgba(150,190,210,0.85)';
    for (const ex of [-6, 12]) for (let j = 0; j < 3; j++) { const ty = -92 + ((k * 40 + j * 14) % 40); ctx.beginPath(); ctx.ellipse(ex, ty, 1.6, 2.6, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  if (st === 'spear' && throwing < 0.5) acorn(ctx, 40 - 10, -76 - 62, 0.3, 1.2);
  // the crown: a ragged canopy of oak leaves with acorns, shaking when it groans
  const shake = st === 'horn' || roaring ? Math.sin(t * 30) * (roaring ? 4 : 2) : 0;
  ctx.save(); ctx.translate(shake, 0);
  ctx.fillStyle = 'rgba(70,80,40,0.28)'; ctx.beginPath(); ctx.ellipse(0, -140, 44, 24, 0, 0, Math.PI * 2); ctx.fill();
  limbs(ctx, [{ x1: -6, y1: -122, x2: -26, y2: -146, w: 4 }, { x1: 6, y1: -122, x2: 24, y2: -150, w: 4 }, { x1: 0, y1: -124, x2: 2, y2: -160, w: 3.4 }], R, false);
  // the canopy comes down in his last phase: only a few leaves hang on
  for (let i = 0; i < 22; i++) { const a = Math.PI + (i / 21) * Math.PI, r = 30 + R() * 18, rot = a + (R() - 0.5) * 0.8, sz = 15 + R() * 6; if (ph < 3 || i % 3 === 0) oakLeaf(ctx, Math.cos(a) * r * 1.2, -136 + Math.sin(a) * r * 0.7, rot, sz); }
  for (const [ax, ay] of [[-22, -128], [18, -132], [30, -122]]) acorn(ctx, ax, ay, 0.2, 0.9);
  ctx.restore();
  if (st === 'horn' || roaring) callRings(ctx, 16, -80, t);
  ctx.restore();
  stars(ctx, b, t);
}

/** A root spike: cracks in the floor first, then a thorned root bursting up. */
export function drawSpike(ctx: C, x: number, floor: number, k: number, tele: number, up: number) {
  ctx.save();
  if (k < tele) {
    const a = 0.3 + 0.6 * (k / tele);
    ctx.strokeStyle = `rgba(58,34,18,${a})`; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) { ctx.moveTo(x, floor); ctx.lineTo(x + i * 9 + Math.sin(i * 3) * 3, floor - 3 - Math.abs(i) * 1.5); }
    ctx.stroke();
    ctx.fillStyle = `rgba(120,90,60,${a * 0.6})`; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x - 10 + i * 7, floor - 2 - ((k * 30 + i * 5) % 8), 1.4, 0, Math.PI * 2); ctx.fill(); }
  } else {
    const r = Math.min(1, (k - tele) / 0.08) * (k > tele + up ? Math.max(0, 1 - (k - tele - up) / 0.3) : 1), hgt = 70 * r;
    ctx.fillStyle = '#6e5238'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    for (const [dx, sc] of [[-12, 0.7], [0, 1], [11, 0.8]]) {
      ctx.beginPath(); ctx.moveTo(x + dx - 7 * sc, floor); ctx.quadraticCurveTo(x + dx - 2, floor - hgt * sc * 0.6, x + dx + 2, floor - hgt * sc); ctx.quadraticCurveTo(x + dx + 3, floor - hgt * sc * 0.5, x + dx + 7 * sc, floor); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}

// ── The Burrow Mother, a great old bulb ───────────────────────────────────

function drawBurrow(ctx: C, b: Boss, t: number) {
  const R = rng(97), st = b.state, k = b.t;
  ctx.save(); pose(ctx, b);
  groundWash(ctx, 0, 2, 58, 9, 0.55);
  // roots trailing into the floor, and the creep of her inching along
  const inch = st === 'stalk' ? Math.sin(t * 5) : 0;
  ctx.strokeStyle = INK; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const x0 = -34 + i * 8.5; ctx.lineWidth = 1 + R() * 1.4; ctx.beginPath(); ctx.moveTo(x0, -8); ctx.bezierCurveTo(x0 + (R() - 0.5) * 20, 0, x0 + (R() - 0.5) * 30 + inch * 3, 4, x0 + (R() - 0.5) * 40, 2); ctx.stroke(); }
  // swelling to call buds, squashed when winded
  const swell = st === 'horn' ? 1 + Math.sin(Math.min(1, k / 1.2) * Math.PI) * 0.1 : st === 'winded' ? 0.9 : 1 + inch * 0.03;
  ctx.save(); ctx.scale(1 / Math.sqrt(swell), swell);
  // the bulb: broad and papery, its skins drawn as long curved ridges, tapering to a neck
  const body = () => { ctx.beginPath(); ctx.moveTo(-6, -64); ctx.bezierCurveTo(-30, -58, -46, -36, -42, -14); ctx.quadraticCurveTo(-36, -2, 0, -2); ctx.quadraticCurveTo(36, -2, 42, -14); ctx.bezierCurveTo(46, -36, 30, -58, 6, -64); ctx.closePath(); };
  ctx.fillStyle = '#a08a6e'; body(); ctx.fill();
  ctx.save(); body(); ctx.clip();
  ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.beginPath();
  for (let i = -5; i <= 5; i++) { const x0 = i * 8; ctx.moveTo(i * 1.2, -66); ctx.bezierCurveTo(x0 * 1.3, -50, x0 * 1.25, -20, x0 * 0.9, 0); }
  ctx.stroke();
  hatch(ctx, body, [0, -66, 46, 66], 1.1, 2.2, 0.45, INK, R);
  ctx.fillStyle = 'rgba(232,220,194,0.45)'; ctx.beginPath(); ctx.ellipse(-18, -36, 8, 16, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; body(); ctx.stroke();
  // her crown: a ring of pale sprouts from the neck, and a red bloom at the top
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.32, L = 18 + (3 - Math.abs(i - 3)) * 5;
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 3, -62); ctx.quadraticCurveTo(Math.cos(a) * L * 0.6, -62 + Math.sin(a) * L * 0.4, Math.cos(a) * L, -62 + Math.sin(a) * L); ctx.stroke();
    ctx.strokeStyle = '#c9c39a'; ctx.lineWidth = 1.1; ctx.stroke();
  }
  ctx.fillStyle = RED; ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + t; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 4, -92 + Math.sin(a) * 2.4, 4, 2.4, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  ctx.restore();
  // eyes, heavy-lidded, and a mouth that opens to spit seeds
  const shut = st === 'winded' || st === 'fallen';
  eye(ctx, 2, -40 * swell, 6.4, 0.4, shut); eye(ctx, 22, -38 * swell, 7, 0.4, shut);
  const gape = st === 'spear' ? 4 + ((k % PHYS.hunt.spearGap) / PHYS.hunt.spearGap) * 6 : 1.6;
  ctx.fillStyle = '#2a170c'; ctx.beginPath(); ctx.ellipse(16, -20 * swell, 10, gape, 0.1, 0, Math.PI * 2); ctx.fill();
  // buds swelling in the floor around her as she calls
  if (st === 'horn') {
    const g = Math.min(1, k / 1.2);
    for (const bx of [-40, 46]) { ctx.fillStyle = '#9a8064'; ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(bx, -6 * g, 7 * g, 9 * g, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    callRings(ctx, 22, -50, t);
  }
  ctx.restore();
  stars(ctx, b, t);
}

// ── The Barrow-Wight ──────────────────────────────────────────────────────

function drawWight(ctx: C, b: Boss, t: number) {
  const R = rng(113), st = b.state, k = b.t;
  ctx.save(); pose(ctx, b);
  const float = b.onGround ? 6 + Math.sin(t * 2.4) * 3 : 0;
  // a cold glow about it, so it shows against the night
  const glow = ctx.createRadialGradient(0, -56, 6, 0, -56, 90);
  glow.addColorStop(0, 'rgba(214,226,206,0.42)'); glow.addColorStop(1, 'rgba(214,226,206,0)');
  ctx.fillStyle = glow; ctx.fillRect(-90, -150, 180, 160);
  groundWash(ctx, 0, 2, 30, 5, 0.3);
  const crouch = st === 'leap' && b.onGround ? Math.min(1, k / PHYS.hunt.crouch) * 12 : st === 'winded' ? 10 : 0;
  ctx.translate(0, -float + crouch);
  // the robe, long and ragged, fading into mist at the hem
  const hem = (i: number) => -2 + Math.sin(t * 3 + i * 1.7) * 4 + (i % 2) * 6;
  const robe = () => {
    ctx.beginPath(); ctx.moveTo(-12, -92);
    ctx.bezierCurveTo(-22, -60, -26, -30, -28, hem(0));
    for (let i = 1; i <= 7; i++) ctx.lineTo(-28 + i * 8, hem(i));
    ctx.bezierCurveTo(26, -30, 22, -60, 12, -92); ctx.closePath();
  };
  const fade = ctx.createLinearGradient(0, -92, 0, 4);
  fade.addColorStop(0, '#cfc9b6'); fade.addColorStop(0.7, 'rgba(207,201,182,0.85)'); fade.addColorStop(1, 'rgba(207,201,182,0.15)');
  ctx.fillStyle = fade; robe(); ctx.fill();
  hatch(ctx, robe, [-30, -94, 60, 98], 1.45, 2.6, 0.4, INK2, R);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2; robe(); ctx.stroke();
  // the bronze girdle of a barrow-king
  ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-19, -54); ctx.quadraticCurveTo(0, -50, 19, -54); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(0, -52, 3, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke();
  // bony arms: reaching, flung to cast its wisps, raised to wail
  const casting = st === 'spear' ? (k % PHYS.hunt.spearGap) / PHYS.hunt.spearGap : 0;
  const up = st === 'horn' || (st === 'leap' && !b.onGround);
  const handF = st === 'spear' ? [22 + (casting > 0.5 ? 12 : 0), -100 + (casting > 0.5 ? 26 : 0)] : up ? [16, -124] : [30, -70 + Math.sin(t * 3) * 3];
  const handB = up ? [-18, -122] : st === 'winded' ? [-18, -40] : [-22, -66];
  const bone = (sx: number, sy: number, hx: number, hy: number) => {
    const mx = (sx + hx) / 2 + (hx > 0 ? 6 : -6), my = (sy + hy) / 2 + 6;
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(mx, my); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath();
    for (let f = -1; f <= 1; f++) { ctx.moveTo(hx, hy); ctx.lineTo(hx + (hx > 0 ? 6 : -6), hy + f * 4 - 3); }
    ctx.stroke();
  };
  bone(-10, -84, handB[0], handB[1]); bone(10, -84, handF[0], handF[1]);
  if (st === 'spear' && casting < 0.5) wisp(ctx, handF[0] + 4, handF[1] - 4, 0, 0, t, 0.8);
  // the hood, dark within, and two cold lights for eyes under a bronze circlet
  const hood = () => { ctx.beginPath(); ctx.moveTo(-14, -88); ctx.bezierCurveTo(-20, -118, -4, -132, 8, -124); ctx.bezierCurveTo(20, -112, 18, -96, 14, -88); ctx.closePath(); };
  ctx.fillStyle = '#b8b29e'; hood(); ctx.fill(); hatch(ctx, hood, [-20, -132, 40, 46], 0.7, 1.8, 0.4, INK, R);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2; hood(); ctx.stroke();
  ctx.fillStyle = '#1e140c'; ctx.beginPath(); ctx.ellipse(4, -104, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
  const lit = st === 'winded' ? 0.3 : 1;
  ctx.fillStyle = `rgba(200,232,214,${lit})`;
  for (const ex of [1, 9]) { ctx.beginPath(); ctx.ellipse(ex, -106, 2, st === 'winded' ? 0.7 : 1.8, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = GOLD; ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-12, -116); for (let i = 0; i <= 4; i++) { ctx.lineTo(-12 + i * 6, -116 - (i % 2 ? 0 : 7)); ctx.lineTo(-9 + i * 6, -116); } ctx.lineTo(14, -112); ctx.lineTo(-12, -112); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (st === 'horn') callRings(ctx, 18, -108, t, 'rgba(200,232,214,0.7)');
  ctx.restore();
  stars(ctx, b, t);
}
/** A cold wisp: a pale light trailing mist. */
function wisp(ctx: C, x: number, y: number, vx: number, vy: number, t: number, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const L = Math.hypot(vx, vy) || 1, ux = -vx / L, uy = -vy / L;
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 16); g.addColorStop(0, 'rgba(236,246,232,0.95)'); g.addColorStop(0.4, 'rgba(200,232,214,0.6)'); g.addColorStop(1, 'rgba(200,232,214,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
  if (L > 1) { ctx.strokeStyle = 'rgba(200,232,214,0.5)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(ux * 14 + Math.sin(t * 20) * 4, uy * 14, ux * 26, uy * 26); ctx.stroke(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// ── The Old Pincushion ────────────────────────────────────────────────────

function drawOldPincushion(ctx: C, b: Boss, t: number) {
  const R = rng(127), st = b.state, k = b.t;
  ctx.save(); pose(ctx, b);
  groundWash(ctx, 0, 2, 50, 8, b.onGround ? 0.5 : 0.15);
  // in the leap it curls and rolls
  const rolling = st === 'leap' && !b.onGround;
  const crouch = st === 'leap' && b.onGround ? Math.min(1, k / PHYS.hunt.crouch) * 10 : st === 'winded' ? 6 : 0;
  ctx.translate(0, crouch);
  if (rolling) { ctx.translate(0, -50); ctx.rotate(k * 14); ctx.translate(0, 50); }
  // bristling for its quill-ring: every quill stands out
  const bristle = st === 'horn' ? Math.min(1, k / (PHYS.hunt.horn * 0.6)) : 0;
  if (bristle > 0) {
    ctx.strokeStyle = INK; ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI + (i / 25) * Math.PI, L = 22 + bristle * 26 + R() * 6;
      ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 30, -70 + Math.sin(a) * 26); ctx.lineTo(Math.cos(a) * (30 + L), -70 + Math.sin(a) * (26 + L)); ctx.stroke();
      ctx.strokeStyle = BARK; ctx.lineWidth = 0.7; ctx.stroke(); ctx.strokeStyle = INK;
    }
  }
  figureFill('#7d6650');
  ctx.save(); ctx.scale(2.3, 2.3);
  enemyInk(ctx, 'pincushion', 0, 0, 1, rolling ? 0 : t * 1.5, st === 'winded', false);
  ctx.restore();
  figureFill(null);
  ctx.restore();
  stars(ctx, b, t);
}

/** Draw any boss but the Hunt-Master (draw.ts draws him). */
export function drawBoss(ctx: C, b: Boss, t: number) {
  // a set-piece boss roaring into its next phase: rings of sound, and a red glow from then on
  if (b.kind !== 'gnarl' && (b.phase ?? 1) >= 2) { ctx.save(); ctx.fillStyle = 'rgba(200,60,40,0.12)'; ctx.beginPath(); ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w * 0.9, b.h * 0.7, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  if (b.kind !== 'gnarl' && (b.phaseT ?? 0) > 0) callRings(ctx, b.x + b.w / 2, b.y + b.h * 0.3, t);
  if (b.kind === 'gnarl') drawGnarl(ctx, b, t);
  else if (b.kind === 'burrow') drawBurrow(ctx, b, t);
  else if (b.kind === 'wight') drawWight(ctx, b, t);
  else if (b.kind === 'pincushion') drawOldPincushion(ctx, b, t);
  else if (b.kind === 'vine') drawOldVine(ctx, b, t);
  else drawBoss2(ctx, b, t);
}

/** What the bosses throw, in flight. */
export function bossShot(ctx: C, l: FoeShot, t: number) {
  if (bossShot2(ctx, l, t)) return;
  const a = Math.atan2(l.vy, l.vx);
  if (l.kind === 'acorn') acorn(ctx, l.x, l.y, l.t * 9, 1.3);
  else if (l.kind === 'grape') { ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(Math.sin(l.t * 10) * 0.5); grapeBunch(ctx, 0, -12, 1.3, rng(7)); ctx.restore(); }
  else if (l.kind === 'wisp') wisp(ctx, l.x, l.y, l.vx, l.vy, t);
  else if (l.kind === 'seed') {
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(a);
    ctx.fillStyle = '#5e4a38'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.quadraticCurveTo(0, -7, -8, 0); ctx.quadraticCurveTo(0, 7, 9, 0); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = PAPER; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(5, 0); ctx.stroke();
    ctx.strokeStyle = INK2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-22, Math.sin(l.t * 30) * 2); ctx.stroke();
    ctx.restore();
  } else if (l.kind === 'thorn' || l.kind === 'shard' || l.kind === 'rune') {
    // straight shots: a bramble thorn, a sliver of gargoyle stone, a glowing chip of rune-stone
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(a);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
    if (l.kind === 'thorn') { ctx.fillStyle = '#6e5640'; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -4); ctx.quadraticCurveTo(-5, 0, -8, 4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else {
      if (l.kind === 'rune') { const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 14); g.addColorStop(0, 'rgba(232,200,110,0.7)'); g.addColorStop(1, 'rgba(232,200,110,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = l.kind === 'rune' ? '#b9b2a0' : '#a9a294'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(2, -6); ctx.lineTo(-9, -3); ctx.lineTo(-7, 4); ctx.lineTo(3, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (l.kind === 'rune') { ctx.strokeStyle = GOLD; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-3, -2); ctx.lineTo(1, 2); ctx.lineTo(4, -2); ctx.stroke(); }
    }
    ctx.strokeStyle = INK2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-26, 0); ctx.stroke();
    ctx.restore();
  } else if (l.kind === 'coal' || l.kind === 'brand') {
    // lobbed fire: a glowing coal from the kiln, a burning brand from the beacon
    ctx.save(); ctx.translate(l.x, l.y);
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 16); g.addColorStop(0, 'rgba(240,150,60,0.75)'); g.addColorStop(1, 'rgba(240,150,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
    if (l.kind === 'coal') { ctx.fillStyle = '#3a2212'; ctx.strokeStyle = INK; ctx.beginPath(); ctx.ellipse(0, 0, 6, 5, l.t * 6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#e07a2a'; ctx.beginPath(); ctx.arc(1.5, -1, 2, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.rotate(l.t * 8); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(8, 0); ctx.stroke(); ctx.strokeStyle = BARK; ctx.lineWidth = 2; ctx.stroke(); ctx.rotate(-l.t * 8); inkFlame(ctx, 6 * Math.cos(l.t * 8), 6 * Math.sin(l.t * 8), 12, -l.vx / 900); }
    ctx.restore();
  } else if (l.kind === 'quill') {
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(a);
    ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(10, 0); ctx.stroke();
    ctx.strokeStyle = BARK; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-12, 0); ctx.moveTo(-22, 0); ctx.lineTo(-26, -2); ctx.moveTo(-22, 0); ctx.lineTo(-26, 2); ctx.stroke();
    ctx.restore();
  }
}

// ── The wild towers, the road home, and the Waystone ─────────────────────

/** A tower drawn once, off screen, for cutting into a ruin: the picture, where its foot is, and how tall and wide it stands. */
interface TowerCut { img: HTMLCanvasElement; ox: number; oy: number; k: number; top: number; left: number; right: number; alpha: Uint8Array }
const towerCuts = new Map<string, TowerCut | null>();
function towerCut(kind: Turret['kind']): TowerCut | null {
  if (towerCuts.has(kind)) return towerCuts.get(kind)!;
  let cut: TowerCut | null = null;
  try {
    const W = 260, H = 260, ox = 130, oy = 236, k = 3;
    const img = document.createElement('canvas'); img.width = W * k; img.height = H * k;
    const g = img.getContext('2d')!;
    g.scale(k, k); g.translate(ox, oy); towerInk(g, kind, 0, 0, null, 0);
    // measure the drawing (the faint wash at its foot does not count)
    const d = g.getImageData(0, 0, img.width, img.height).data;
    let top = img.height, left = img.width, right = 0;
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x += 2) if (d[(y * img.width + x) * 4 + 3] > 90) { if (y < top) top = y; if (x < left) left = x; if (x > right) right = x; }
    const alpha = new Uint8Array(img.width * img.height); for (let j = 0; j < alpha.length; j++) alpha[j] = d[j * 4 + 3];
    cut = { img, ox, oy, k, top: top / k - oy, left: left / k - ox, right: right / k - ox, alpha };
  } catch { cut = null; }
  towerCuts.set(kind, cut);
  return cut;
}
/** How far the drawing reaches to one side (`side` +1 right, -1 left) between heights y0 and y1 (up is negative). */
function reachOf(cut: TowerCut, side: 1 | -1, y0: number, y1: number): number {
  const W = cut.img.width, k = cut.k, r0 = Math.max(0, Math.floor((Math.min(y0, y1) + cut.oy) * k)), r1 = Math.min(cut.img.height - 1, Math.ceil((Math.max(y0, y1) + cut.oy) * k));
  let best = 0;
  for (let r = r0; r <= r1; r += 2) for (let x = 0; x < W; x += 2) if (cut.alpha[r * W + x] > 90) { const dx = (x / k - cut.ox) * side; if (dx > best) best = dx; }
  return best;
}
/** The colours a felled tower breaks into: its stone (or wood), the darker break inside, and what lies loose among it. */
const RUIN: Record<Turret['kind'], { stone: string; inner: string; bits: 'thorns' | 'coals' | 'shards' | 'runes' | 'brands' | 'bell' }> = {
  bramble: { stone: '#b39a74', inner: '#6e5434', bits: 'thorns' },
  ember: { stone: '#b9876a', inner: '#6b3a28', bits: 'coals' },
  bell: { stone: '#bdb39e', inner: '#7a705e', bits: 'bell' },
  gargoyle: { stone: '#a9a495', inner: '#6a665a', bits: 'shards' },
  menhir: { stone: '#a7a998', inner: '#66695a', bits: 'runes' },
  beacon: { stone: '#b0a48c', inner: '#5e4a34', bits: 'brands' },
};
/** A jagged break across a tower at height `h` (up is negative), from well left of it to well right. */
function breakLine(R: () => number, h: number, x0: number, x1: number): [number, number][] {
  const pts: [number, number][] = [];
  const n = 7;
  for (let i = 0; i <= n; i++) pts.push([x0 + (x1 - x0) * (i / n), -h + (i % 2 ? -1 : 1) * (3 + R() * 6) + (R() - 0.5) * 4]);
  return pts;
}

/** How a felled top rests, measured once per tower and side (the scan of its picture is too slow for every frame). */
const ruinRest = new Map<number, { nearB: number; nearT: number; stumpSide: number }>();
/** The two pieces of a felled tower, cut once (per tower, since each breaks its own way) and kept. */
const ruinPieces = new Map<number, { stump: HTMLCanvasElement; top: HTMLCanvasElement } | null>();
function cutPieces(tw: Turret, cut: TowerCut, line: [number, number][], H: number, half: number, inner: string) {
  if (ruinPieces.has(tw.id)) return ruinPieces.get(tw.id)!;
  let out: { stump: HTMLCanvasElement; top: HTMLCanvasElement } | null = null;
  try {
    const piece = (upper: boolean) => {
      const c = document.createElement('canvas'); c.width = cut.img.width; c.height = cut.img.height;
      const g = c.getContext('2d')!;
      g.scale(cut.k, cut.k); g.translate(cut.ox, cut.oy);
      // the side of the break this piece keeps
      g.save(); g.beginPath(); g.moveTo(line[0][0], line[0][1]); for (const q of line) g.lineTo(q[0], q[1]);
      if (upper) { g.lineTo(half + 30, -H - 30); g.lineTo(-half - 30, -H - 30); } else { g.lineTo(half + 30, 40); g.lineTo(-half - 30, 40); }
      g.closePath(); g.clip(); g.drawImage(cut.img, -cut.ox, -cut.oy, cut.img.width / cut.k, cut.img.height / cut.k); g.restore();
      // the broken face, dark inside, and the ink of the break: only where the tower itself is
      g.globalCompositeOperation = 'source-atop';
      const off = upper ? -5 : 5;
      g.fillStyle = inner; g.globalAlpha = 0.6; g.beginPath();
      for (const [i, q] of line.entries()) i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]);
      for (let i = line.length - 1; i >= 0; i--) g.lineTo(line[i][0], line[i][1] + off);
      g.closePath(); g.fill(); g.globalAlpha = 1;
      g.strokeStyle = INK; g.lineWidth = 1.3; g.beginPath(); for (const [i, q] of line.entries()) i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); g.stroke();
      // a crack or two running back from the break
      g.lineWidth = 0.8; g.beginPath();
      for (let i = 1; i < line.length - 1; i += 3) { const [x, y] = line[i]; g.moveTo(x, y); g.lineTo(x + 3, y - off * 2.2); g.lineTo(x - 1, y - off * 3.6); }
      g.stroke();
      return c;
    };
    out = { stump: piece(false), top: piece(true) };
  } catch { out = null; }
  ruinPieces.set(tw.id, out);
  return out;
}

/**
 * A felled tower: the stump left standing, snapped along a jagged break, and the top toppled onto the ground beside it
 * (to the side `fall`, if `room` px of flat ground lie that way; if not, it has crumbled where it stood), with rubble in
 * its own stone round both, and what it held spilled out.
 */
function drawRuin(ctx: C, tw: Turret, fall: 1 | -1, room: number) {
  const cx = tw.x + tw.w / 2, base = tw.y + tw.h, R = rng(tw.id * 31 + 7), S = 1.15;
  const cut = towerCut(tw.kind), look = RUIN[tw.kind] ?? RUIN.menhir;
  const H = cut ? -cut.top : 90, half = cut ? Math.max(-cut.left, cut.right) : 30;
  const hb = Math.min(H * (0.3 + R() * 0.1), 46), line = breakLine(R, hb, -half - 12, half + 12);
  const L = H - hb, lands = (half * 0.55 + 8 + L) * S;
  const toppled = room >= lands;
  groundWash(ctx, cx + (toppled ? fall * 30 : 0), base + 2, toppled ? 70 + H * 0.4 : 60, 12, 0.35);
  const pieces = cut ? cutPieces(tw, cut, line, H, half, look.inner) : null;
  if (cut && pieces) {
    const paint = (g: C, img: HTMLCanvasElement) => g.drawImage(img, -cut.ox, -cut.oy, img.width / cut.k, img.height / cut.k);
    if (toppled) {
      // the top, fallen: what was its side toward the fall now lies underneath, so the broken end rests on the ground as
      // far up as the piece is wide there, and it is tilted till its far end rests on the ground too
      const key = tw.id * 2 + (fall > 0 ? 1 : 0);
      let m = ruinRest.get(key);
      if (!m) m = { nearB: Math.max(3, reachOf(cut, fall, -hb - 14, -hb)), nearT: Math.max(3, reachOf(cut, fall, -H, -H + L * 0.45)), stumpSide: Math.max(4, reachOf(cut, fall, -hb, -2)) }, ruinRest.set(key, m);
      const { nearB, nearT, stumpSide } = m;
      const pB = nearB * S + 1, pT = nearT * S, tilt = Math.max(-0.35, Math.min(0.35, Math.asin(Math.max(-1, Math.min(1, (pB - pT) / Math.max(L * S, 1))))));
      ctx.save();
      ctx.translate(cx + fall * (stumpSide + 5) * S, base - pB); ctx.scale(S, S);
      ctx.rotate(fall * (Math.PI / 2 + tilt));
      ctx.translate(0, hb);
      paint(ctx, pieces.top);
      ctx.restore();
    }
    ctx.save(); ctx.translate(cx, base); ctx.scale(S, S); paint(ctx, pieces.stump); ctx.restore();
  }
  if (!toppled) {
    // no room to fall: it came down where it stood, in a heap over the stump's foot
    for (let i = 0; i < 9; i++) {
      const rx = cx + (R() - 0.5) * half * 2.4 * S, rr = 7 + R() * 7, ry = base - rr * 0.5 - R() * 10;
      ctx.fillStyle = look.stone; ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.beginPath();
      const sides = 5, rot = R() * 6;
      for (let j = 0; j < sides; j++) { const a = rot + (j / sides) * Math.PI * 2, m = rr * (0.7 + R() * 0.45); ctx[j ? 'lineTo' : 'moveTo'](rx + Math.cos(a) * m * 1.25, ry + Math.sin(a) * m * 0.8); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  // rubble: angular chunks of its own stone, heaped at the stump and strewn along the fall
  for (let i = 0; i < 14; i++) {
    const along = i < 6 || !toppled ? (R() - 0.5) * half * 2.2 : fall * (half * 0.6 + R() * (H * 0.9)), rr = (i < 6 ? 5 : 3) + R() * 5;
    const rx = cx + along * S, ry = base - rr * 0.45 - (i < 6 ? R() * 5 : 0), sides = 4 + Math.floor(R() * 3), rot = R() * 6;
    ctx.fillStyle = look.stone; ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.beginPath();
    for (let j = 0; j < sides; j++) { const a = rot + (j / sides) * Math.PI * 2, m = rr * (0.7 + R() * 0.45); ctx[j ? 'lineTo' : 'moveTo'](rx + Math.cos(a) * m * 1.25, ry + Math.sin(a) * m * 0.8); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (rr > 6) { ctx.strokeStyle = 'rgba(42,30,20,0.35)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(rx - rr * 0.5, ry + rr * 0.2); ctx.lineTo(rx + rr * 0.4, ry - rr * 0.3); ctx.stroke(); }
  }
  // what it held, spilled
  const spot = (k: number) => toppled ? cx + fall * (half * 0.5 + k) * S : cx + fall * (half * 0.6 + Math.min(k, 28) * 0.6) * S;
  ctx.lineCap = 'round';
  if (look.bits === 'thorns') {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) { const x = cx + (R() - 0.5) * 120, y = base - 2 - R() * 3, a = (R() - 0.5) * 0.5, l = 22 + R() * 20; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.2); ctx.stroke();
      for (let t = 0.2; t < 1; t += 0.3) { const px = x + Math.cos(a) * l * t, py = y + Math.sin(a) * l * t * 0.2; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 2, py - 4); ctx.stroke(); ctx.lineWidth = 1.4; } }
    ctx.fillStyle = RED; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(cx + (R() - 0.5) * 90, base - 3, 2.2, 0, Math.PI * 2); ctx.fill(); }
  } else if (look.bits === 'coals') {
    for (let i = 0; i < 6; i++) { const x = spot(-10 + R() * 50), y = base - 3 - R() * 3; ctx.fillStyle = '#2f2620'; ctx.beginPath(); ctx.ellipse(x, y, 3.5, 2.6, R() * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(214,96,40,${(0.35 + 0.4 * R()) * Math.max(0, 1 - tw.broken / 30)})`; ctx.beginPath(); ctx.arc(x, y - 0.5, 1.4, 0, Math.PI * 2); ctx.fill(); }
  } else if (look.bits === 'bell') {
    // the bell, cracked, rolled clear of the spire
    const x = spot(H * 0.55 + 18), y = base - 11; ctx.save(); ctx.translate(x, y); ctx.rotate(fall * 1.25);
    ctx.fillStyle = '#b8963e'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-9, 10); ctx.quadraticCurveTo(-9, -10, 0, -11); ctx.quadraticCurveTo(9, -10, 9, 10); ctx.lineTo(12, 13); ctx.lineTo(-12, 13); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(-1, -1); ctx.lineTo(3, 4); ctx.lineTo(0, 11); ctx.stroke(); ctx.restore();
  } else if (look.bits === 'shards') {
    ctx.fillStyle = '#8f8a7c'; ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
    for (let i = 0; i < 5; i++) { const x = spot(R() * H), y = base - 2; ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + R() * 3, y - 6 - R() * 5); ctx.lineTo(x + 5, y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  } else if (look.bits === 'runes') {
    // the runes gone out: a few faint marks still on the broken faces
    ctx.strokeStyle = `rgba(80,140,150,${0.5 * Math.max(0.2, 1 - tw.broken / 20)})`; ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) { const x = spot(10 + i * 18), y = base - 8 - R() * 4; ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4); ctx.moveTo(x, y - 1); ctx.lineTo(x + 3, y - 4); ctx.stroke(); }
  } else {
    // the beacon's brands, scattered and charred
    for (let i = 0; i < 4; i++) { const x = spot(R() * H * 0.8), y = base - 3, a = (R() - 0.5) * 0.6; ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.fillStyle = '#6b4a2c'; ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.fillRect(-10, -2.5, 20, 5); ctx.strokeRect(-10, -2.5, 20, 5);
      ctx.fillStyle = '#2b2018'; ctx.fillRect(6, -2.5, 4, 5); ctx.restore(); }
  }
  // a little dust while it settles
  if (tw.broken < 2) { ctx.globalAlpha = 1 - tw.broken / 2; ctx.fillStyle = 'rgba(120,108,92,0.45)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(cx + fall * i * 16 + (R() - 0.5) * 10, base - 14 - tw.broken * 36 - i * 4, 12 + tw.broken * 10, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1; }
}

/** A wild tower, drawn as in the tower game, or a ruin once Sprig has felled it (its top fallen to the side `fall`, if `room` allows). */
export function drawTurret(ctx: C, tw: Turret, t: number, fall: 1 | -1 = 1, room = 999) {
  const cx = tw.x + tw.w / 2, base = tw.y + tw.h;
  ctx.save();
  if (tw.broken) { drawRuin(ctx, tw, fall, room); ctx.restore(); return; }
  if (tw.hurtT > 0) ctx.globalAlpha = 0.6;
  ctx.translate(cx, base); ctx.scale(1.15, 1.15);
  towerInk(ctx, tw.kind, 0, 0, null, t);
  ctx.restore();
  // its strength, once it has been struck
  if (tw.hp < tw.maxHp) {
    const bw = 54, bx = cx - bw / 2, by = tw.y - 22;
    ctx.fillStyle = 'rgba(228,211,182,0.85)'; ctx.fillRect(bx - 2, by - 2, bw + 4, 9);
    ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.strokeRect(bx - 2, by - 2, bw + 4, 9);
    ctx.fillStyle = RED; ctx.fillRect(bx, by, bw * (tw.hp / tw.maxHp), 5);
    ctx.fillStyle = INK; ctx.font = 'italic 11px Palatino, Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(TURRETS[tw.kind].name, cx, by - 5);
  }
}

/** The road home: a wicker arch hung with a lantern, glowing gold, open once the level's boss is down. */
export function roadHome(ctx: C, e: Exit, t: number) {
  const cx = e.x + e.w / 2, base = e.y + e.h;
  const glow = ctx.createRadialGradient(cx, base - 60, 6, cx, base - 60, 110);
  glow.addColorStop(0, `rgba(232,196,110,${0.4 + Math.sin(t * 2.2) * 0.08})`); glow.addColorStop(1, 'rgba(232,196,110,0)');
  ctx.fillStyle = glow; ctx.fillRect(cx - 110, base - 170, 220, 180);
  groundWash(ctx, cx, base + 2, 50, 7, 0.4);
  // two bent willow posts bound into an arch
  ctx.strokeStyle = INK; ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx + s * 34, base); ctx.bezierCurveTo(cx + s * 38, base - 70, cx + s * 30, base - 118, cx, base - 126); ctx.stroke();
    ctx.strokeStyle = BARK; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8; ctx.beginPath(); for (let y = base - 10; y > base - 100; y -= 9) { ctx.moveTo(cx + s * 37, y); ctx.lineTo(cx + s * 31, y - 4); } ctx.stroke();
  }
  // the lantern under the arch
  const lx = cx + Math.sin(t * 1.6) * 2, ly = base - 104;
  ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx, base - 126); ctx.lineTo(lx, ly - 8); ctx.stroke();
  ctx.fillStyle = '#f1d48a'; ctx.beginPath(); ctx.roundRect(lx - 6, ly - 8, 12, 16, 3); ctx.fill(); ctx.stroke();
  // a little board: home
  ctx.fillStyle = '#e8dcc2'; ctx.beginPath(); ctx.rect(cx - 30, base - 64, 60, 20); ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = INK; ctx.font = 'italic 600 12px Palatino, Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('home \u2192', cx, base - 50);
}

/** The Waystone on the green: a tall standing stone carved with six roads, a notch for each. */
export function waystone(ctx: C, x: number, y: number) {
  const R = rng(503);
  groundWash(ctx, x, y + 2, 40, 8, 0.4);
  const stone = () => { ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x - 26, y - 70); ctx.quadraticCurveTo(x - 20, y - 118, x + 2, y - 122); ctx.quadraticCurveTo(x + 22, y - 116, x + 24, y - 70); ctx.lineTo(x + 22, y); ctx.closePath(); };
  ctx.fillStyle = '#c4baa4'; stone(); ctx.fill();
  hatch(ctx, stone, [x - 26, y - 122, 50, 122], 1.2, 2.4, 0.45, INK2, R);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; stone(); ctx.stroke();
  // six roads fanning up from one root, a notch at the end of each
  ctx.lineWidth = 1.4; ctx.strokeStyle = '#6a5038';
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.27, ex = x + Math.cos(a) * 34, ey = y - 30 + Math.sin(a) * 60;
    ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.quadraticCurveTo(x + Math.cos(a) * 10, y - 50, ex, ey); ctx.stroke();
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(ex, ey, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  // lichen and grass at its foot
  ctx.fillStyle = 'rgba(140,150,100,0.55)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(x - 14 + R() * 30, y - 10 - R() * 90, 3 + R() * 4, 2 + R() * 2, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 0; i < 14; i++) { const gx = x - 30 + i * 4.4; ctx.moveTo(gx, y); ctx.lineTo(gx + (R() - 0.5) * 6, y - 6 - R() * 8); } ctx.stroke();
}

// ── The Old Vine, the stock that walked off its trellis ───────────────────

function drawOldVine(ctx: C, b: Boss, t: number) {
  const R = rng(131), st = b.state, k = b.t;
  ctx.save(); pose(ctx, b);
  groundWash(ctx, 0, 2, 56, 9, b.onGround ? 0.5 : 0.15);
  const crouch = st === 'leap' && b.onGround ? Math.min(1, k / PHYS.hunt.crouch) * 14 : st === 'winded' ? 12 : 0;
  const walk = st === 'stalk' ? Math.sin(t * 5) * 8 : 0;
  ctx.translate(0, crouch);
  // roots for feet, dragging red earth
  const segs: Seg[] = [];
  for (const [fx, sw] of [[-12, walk], [12, -walk]] as [number, number][]) {
    segs.push({ x1: fx * 0.5, y1: -34, x2: fx + sw * 0.6, y2: -14 - crouch * 0.3, w: 8 }, { x1: fx + sw * 0.6, y1: -14 - crouch * 0.3, x2: fx * 1.7 + sw, y2: -crouch, w: 5 });
    segs.push({ x1: fx + sw * 0.6, y1: -14 - crouch * 0.3, x2: fx * 0.6 + sw - 7, y2: -crouch, w: 3 });
  }
  limbs(ctx, segs, R, true);
  // the stock: two strands twisted about each other, thick with old bark
  ctx.lineCap = 'round';
  for (const ph of [0, Math.PI]) {
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) { const u = i / 20, y = -32 - u * 78, x = Math.sin(u * 7 + ph) * (9 - u * 3); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.strokeStyle = INK; ctx.lineWidth = 15; ctx.stroke();
    ctx.strokeStyle = ph ? '#7a5e44' : '#8f7052'; ctx.lineWidth = 12; ctx.stroke();
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
  for (let i = 0; i < 26; i++) { const y = -36 - R() * 72, x = (R() - 0.5) * 16; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (R() - 0.5) * 3, y - 6 - R() * 6); ctx.stroke(); }
  // the head: a knotted burl where the canes spring out
  const head = () => { ctx.beginPath(); ctx.ellipse(0, -114, 22, 16, 0, 0, Math.PI * 2); };
  ctx.fillStyle = '#7a5e44'; head(); ctx.fill(); hatch(ctx, head, [-22, -130, 44, 32], 0.8, 2.4, 0.5, INK, R); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; head(); ctx.stroke();
  const shut = st === 'winded' || st === 'fallen';
  for (const ex of [-8, 9]) {
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(ex, -116, 5, shut ? 1.4 : 4, 0, 0, Math.PI * 2); ctx.fill();
    if (!shut) { ctx.fillStyle = '#b07ab0'; ctx.beginPath(); ctx.arc(ex + 1, -116, 1.7, 0, Math.PI * 2); ctx.fill(); }
  }
  const gape = st === 'horn' ? 6 + Math.sin(t * 22) * 1.5 : st === 'spear' ? 4 : 1.8;
  ctx.fillStyle = '#2a170c'; ctx.beginPath(); ctx.ellipse(2, -104, 7, gape, 0, 0, Math.PI * 2); ctx.fill();
  // canes for arms: whipping as it walks, flung back to throw a bunch, raised and rattling when it calls
  const throwing = st === 'spear' ? (k % PHYS.hunt.spearGap) / PHYS.hunt.spearGap : 0;
  const cane = (side: 1 | -1, up: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 6; i++) { const u = i / 6; pts.push([side * (18 + u * (40 - up * 18)) + Math.sin(u * 5 + t * 3) * 3, -114 + u * (24 - up * 70) + Math.sin(u * 4) * 6]); }
    ctx.lineCap = 'round';
    for (const [lw, col] of [[6.5, INK], [4, '#8f7052']] as [number, string][]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
    // tendrils curling off the cane, leaves along it
    ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
    for (let i = 2; i < 6; i += 2) { const [x, y] = pts[i]; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + side * 6, y - 8, x + side * 12, y, x + side * 8, y + 4); ctx.stroke(); }
    for (let i = 1; i <= 6; i++) { const [x, y] = pts[i]; vineLeaf(ctx, x, y - 4, side * (0.4 + i * 0.1), 11 + (i % 2) * 3, i === 5); }
    return pts[6];
  };
  const upR = st === 'horn' ? 1 : st === 'spear' ? (throwing < 0.5 ? 1 : 0.2) : st === 'leap' && !b.onGround ? 0.9 : Math.sin(t * 5) * 0.15 + 0.15;
  const upL = st === 'horn' ? 1 : st === 'leap' && !b.onGround ? 0.9 : st === 'winded' ? -0.4 : -Math.sin(t * 5) * 0.15 + 0.15;
  cane(-1, upL);
  const [hx, hy] = cane(1, upR);
  if (st === 'spear' && throwing < 0.5) grapeBunch(ctx, hx, hy, 1.5, rng(9));
  // the crown: a tangle of leaves over the burl, with bunches hanging ripe, shaking when it calls
  const shake = st === 'horn' ? Math.sin(t * 30) * 2.5 : 0;
  ctx.save(); ctx.translate(shake, 0);
  for (let i = 0; i < 16; i++) { const a = Math.PI + (i / 15) * Math.PI; vineLeaf(ctx, Math.cos(a) * (24 + R() * 10), -126 + Math.sin(a) * (14 + R() * 8), a + Math.PI / 2 + (R() - 0.5), 12 + R() * 5, R() < 0.2); }
  for (const [gx, gy, s] of [[-20, -104, 1.1], [18, -102, 1.2], [-4, -98, 0.9]]) grapeBunch(ctx, gx, gy, s, rng(gx + 40));
  ctx.restore();
  if (st === 'horn') callRings(ctx, 14, -104, t, 'rgba(91,53,80,0.6)');
  ctx.restore();
  stars(ctx, b, t);
}
