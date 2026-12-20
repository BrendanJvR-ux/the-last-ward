// Drawing for the Sprig slice, in the tower game's pen and ink.
import { INK, INK2, PAPER, GOLD, thornLance, rng, limbs, eye, proteaHead, hatch, whorl, groundWash, inkFlame, enemyInk, figureFill, windmillBody, windmillSails, airFish, type Seg } from '../ink';
import { paintFarTheme, paintMidTheme, paintDecor, ladderInk, drawSceneryLive, lightOver, type CanopyTone } from './scenery';
/** A tree's crown far off across the fields: faded toward the sky. */
const FAR_TONE: CanopyTone = { dark: '#a39674', mid: '#b5a985', lit: '#c8bd9b', ink: 'rgba(58,34,18,0.5)' };
import { capeSkyBirds } from './cape';
import { chapterGround } from './chapters-art';
import { drawBoss, bossShot, drawTurret, roadHome, drawSpike } from './bosses';
import { bloomPad, anchorKnot, vineLine, sproutInk, socketInk, bridgeInk, soilInk, barkShell } from './roots-art';
import { plankInk, giftInk, houndInk } from './chase-art';
import type { Look, Prefs } from './juice';
import { secretInk } from './secrets';
import { blightInk, blightMeter } from './blight';
import { ATTACKS, PARRYABLE, SLING, pace, total, pierceAt, type AttackDef } from './combat';
import { wearInk, SCARF, type Style } from './feats';
import { newCloth, clothStep, type Cloth } from './cloth';
import { grassy, type Stir } from './stir';
import { turf, blade, grassTone } from './grass';
import { stoneInk, stoneTone } from './rocks';
import { fieldTree } from './far-trees';
import { fadedCloud, cloudSprite } from './sky';
import { paintNear, drawHaze, drawMotes, drawFringe, drawFlocks, lifeOf, NEAR_K } from './ambient';
import { arenaWalls, vineTarget, bridgeSpan, slingShot, grappleTarget, BOSSES, SPIKE, P as PHYS, type NpcId, type World, type Player, type Foe, type Solid, type Rect, type Boss, type Wave, type Cast, type Theme, type Turret } from './world';
import type { Stats, Form, MainId, RangedId, ArmourId, SpellId, Slot } from './rpg';

type C = CanvasRenderingContext2D;
export const VIEW = { w: 1280, h: 720 };
/** The key shown on the HUD's spell sign (the player may have chosen another). */
let CAST_KEY = 'V';
export function setCastKeyLabel(k: string) { CAST_KEY = k; }
/** The camera's zoom: the world is seen this much larger than its own pixels. */
export const ZOOM = 1.3;
/** How much of the world fits on screen. */
export const SEE = { w: VIEW.w / ZOOM, h: VIEW.h / ZOOM };
const RED = '#a3201f', BARK = '#cbb99a', EARTH = '#d9c6a2';

// ── Static layers, drawn once ─────────────────────────────────────────────

/** The far sky and hills, the middle distance, and the stage itself, each a long strip scrolled at its own rate. */
export interface Layers {
  far: HTMLCanvasElement; mid: HTMLCanvasElement; stage: HTMLCanvasElement; farK: number; midK: number;
  /** A row of soft silhouettes just behind the stage, scrolled at NEAR_K. */
  near: HTMLCanvasElement;
  /** Where smoke rises from chimneys (in each strip's own coordinates), and where the windmill's sails turn. */
  smokeFar: { x: number; y: number }[]; smokeMid: { x: number; y: number }[]; mills: { x: number; y: number }[];
  /** Open country (the downs and the green): clouds, birds and seed fluff drift over it. */
  open: boolean;
}

export function buildLayers(w: World): Layers {
  const farK = 0.2, midK = 0.45;
  const far = strip(Math.ceil(VIEW.w + (w.width - VIEW.w) * farK) + 40, VIEW.h);
  const mid = strip(Math.ceil(VIEW.w + (w.width - VIEW.w) * midK) + 40, VIEW.h);
  const stage = strip(w.width, VIEW.h);
  const near = strip(Math.ceil(VIEW.w + (w.width - VIEW.w) * NEAR_K) + 40, VIEW.h);
  paintNear(near.getContext('2d')!, near.width, VIEW.h, w.theme);
  const open = w.theme === 'downs' || w.theme === 'green';
  const smokeFar = open ? paintFar(far.getContext('2d')!, far.width) : (paintFarTheme(far.getContext('2d')!, far.width, VIEW.h, w.theme), []);
  const { smoke: smokeMid, mills } = open ? paintMid(mid.getContext('2d')!, mid.width) : (paintMidTheme(mid.getContext('2d')!, mid.width, VIEW.h, w.theme), { smoke: [], mills: [] });
  paintStage(stage.getContext('2d')!, w);
  return { far, mid, stage, near, farK, midK, smokeFar, smokeMid, mills, open };
}
function strip(wd: number, h: number) { const c = document.createElement('canvas'); c.width = wd; c.height = h; return c; }

function paintFar(ctx: C, wd: number): { x: number; y: number }[] {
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
    if (i % 3 !== 1) { for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + k * 10, y + k * 6); ctx.quadraticCurveTo(x + L / 2, y + k * 6 - 8, x + L - k * 14, y + k * 6); ctx.stroke(); } continue; }
    // now and then a heaped cloud among the long streaks
    fadedCloud(ctx, x + L / 2, Math.max(y + 60, 190), L * 0.8, L * 0.25, Math.round(x + y * 13), 0.7);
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
  // far farmsteads with smoking chimneys, a church spire, sheep on the slopes, a line of telegraph-thin fence
  const smoke: { x: number; y: number }[] = [];
  ctx.strokeStyle = 'rgba(58,34,18,0.35)'; ctx.lineWidth = 1;
  for (let x = 420; x < wd - 200; x += 700 + R() * 500) {
    const y = 452 - R() * 10;
    ctx.fillStyle = 'rgba(150,128,100,0.55)'; ctx.fillRect(x, y - 14, 26, 14); ctx.strokeRect(x, y - 14, 26, 14);
    ctx.fillStyle = 'rgba(120,98,74,0.6)'; ctx.beginPath(); ctx.moveTo(x - 3, y - 14); ctx.lineTo(x + 13, y - 26); ctx.lineTo(x + 29, y - 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillRect(x + 19, y - 28, 3, 8);
    smoke.push({ x: x + 20.5, y: y - 29 });
    if (R() < 0.6) for (let k = 0; k < 4 + R() * 5; k++) { ctx.fillStyle = 'rgba(244,236,220,0.7)'; ctx.beginPath(); ctx.ellipse(x + 50 + R() * 60, y - 2 + R() * 6, 2.4, 1.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(58,34,18,0.3)'; ctx.stroke(); }
  }
  const spire = wd * 0.47;
  ctx.fillStyle = 'rgba(120,98,74,0.5)'; ctx.fillRect(spire, 420, 12, 34); ctx.beginPath(); ctx.moveTo(spire - 2, 420); ctx.lineTo(spire + 6, 388); ctx.lineTo(spire + 14, 420); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(58,34,18,0.25)'; ctx.beginPath(); for (let x = 0; x < wd; x += 46) { ctx.moveTo(x, 462); ctx.lineTo(x, 455); } ctx.moveTo(0, 458); ctx.lineTo(wd, 458); ctx.stroke();
  return smoke;
}

function paintMid(ctx: C, wd: number): { smoke: { x: number; y: number }[]; mills: { x: number; y: number }[] } {
  const R = rng(5);
  // rolling fields with hedge lines
  ctx.fillStyle = 'rgba(200,182,148,0.8)'; ctx.beginPath(); ctx.moveTo(0, VIEW.h);
  for (let x = 0; x <= wd + 200; x += 200) ctx.quadraticCurveTo(x - 100, 500 - R() * 40, x, 505 - R() * 20);
  ctx.lineTo(wd, VIEW.h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(58,34,18,0.35)'; ctx.lineWidth = 1;
  for (let x = 0; x < wd; x += 90) { ctx.beginPath(); ctx.moveTo(x, 520 + R() * 10); ctx.lineTo(x + 70, 515 + R() * 10); ctx.stroke(); }
  // the windmill and a few trees along the way, and the castle near the end
  ctx.save(); ctx.globalAlpha = 0.75;
  const mills = [{ x: wd * 0.18, y: 446 }, { x: wd * 0.63, y: 446 }];
  for (const m of mills) windmillBody(ctx, m.x, 500);
  for (let x = 120; x < wd - 300; x += 260 + R() * 200) tree(ctx, x, 505, 0.7 + R() * 0.5, R);
  // haystacks and a cottage or two along the hedges
  const smoke: { x: number; y: number }[] = [];
  for (let x = 300; x < wd - 400; x += 500 + R() * 400) {
    if (R() < 0.5) {
      ctx.fillStyle = 'rgba(200,168,110,0.8)'; ctx.strokeStyle = 'rgba(58,34,18,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - 16, 512); ctx.quadraticCurveTo(x - 14, 486, x, 482); ctx.quadraticCurveTo(x + 14, 486, x + 16, 512); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); for (let k = -10; k <= 10; k += 4) { ctx.moveTo(x + k, 510); ctx.lineTo(x + k * 0.6, 490); } ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(216,199,168,0.9)'; ctx.strokeStyle = 'rgba(58,34,18,0.6)'; ctx.lineWidth = 1.2;
      ctx.fillRect(x, 488, 40, 24); ctx.strokeRect(x, 488, 40, 24);
      ctx.fillStyle = 'rgba(140,110,80,0.85)'; ctx.beginPath(); ctx.moveTo(x - 5, 488); ctx.lineTo(x + 20, 470); ctx.lineTo(x + 45, 488); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(58,34,18,0.7)'; ctx.fillRect(x + 8, 496, 7, 16); ctx.fillRect(x + 25, 495, 8, 7);
      ctx.fillRect(x + 30, 468, 5, 12);
      smoke.push({ x: x + 32.5, y: 467 });
    }
  }
  ctx.restore();
  // Goosebridge castle far ahead
  ctx.save(); ctx.globalAlpha = 0.55; ctx.translate(wd - 380, 505); castleSil(ctx); ctx.restore();
  return { smoke, mills };
}

// ── Light life in the background: drawn each frame, kept faint ───────────────

/** Soft clouds drifting across, and chimney smoke on the far hills. */
function ambientFar(ctx: C, L: Layers, camX: number, camY: number, t: number) {
  const SPAN = SEE.w + 600;
  for (let i = 0; i < 5; i++) {
    const x = (((i * 420 + t * (5 + i)) - camX * 0.08) % SPAN + SPAN) % SPAN - 300, y = 150 + (i * 53) % 150;
    // a small heaped cloud, painted once and drifting, faint with the distance
    const c = cloudSprite(130 + (i % 3) * 30, 38 + (i % 2) * 10, 101 + i);
    ctx.save(); ctx.globalAlpha = 0.38; ctx.drawImage(c, x - c.width / 2, y - c.height * 0.6); ctx.restore();
  }
  const ox = -camX * L.farK, oy = -camY * 0.3;
  for (const sm of L.smokeFar) smokePuffs(ctx, sm.x + ox, sm.y + oy, t + sm.x, 0.5);
}
/** The windmills turning, smoke from the nearer cottages, and birds crossing the sky in loose flocks. */
function ambientMid(ctx: C, L: Layers, camX: number, camY: number, t: number) {
  const ox = -camX * L.midK, oy = -camY * 0.6;
  ctx.save(); ctx.globalAlpha = 0.75;
  for (const m of L.mills) if (m.x + ox > -120 && m.x + ox < SEE.w + 120) windmillSails(ctx, m.x + ox, m.y + oy, t * 0.35 + m.x);
  ctx.restore();
  for (const sm of L.smokeMid) if (sm.x + ox > -60 && sm.x + ox < SEE.w + 60) smokePuffs(ctx, sm.x + ox, sm.y + oy, t + sm.x, 0.8);
  const SPAN = SEE.w + 400;
  ctx.strokeStyle = 'rgba(58,34,18,0.55)'; ctx.lineWidth = 1; ctx.lineCap = 'round';
  for (let f = 0; f < 3; f++) {
    const fx = (((f * 520 + t * (18 + f * 6)) - camX * 0.25) % SPAN + SPAN) % SPAN - 200, fy = 120 + f * 60 + Math.sin(t * 0.3 + f) * 14;
    for (let b = 0; b < 4 + f; b++) {
      const bx = fx - b * 16 - (b % 2) * 6, by = fy + (b % 3) * 9 + Math.sin(t * 2 + b) * 2, flap = Math.sin(t * 9 + b * 1.7) * 2.2, s = 3.2;
      ctx.beginPath(); ctx.moveTo(bx - s, by - flap); ctx.quadraticCurveTo(bx - s * 0.4, by - 1, bx, by); ctx.quadraticCurveTo(bx + s * 0.4, by - 1, bx + s, by - flap); ctx.stroke();
    }
  }
}
function smokePuffs(ctx: C, x: number, y: number, t: number, k: number) {
  for (let i = 0; i < 4; i++) {
    const u = ((t * 0.25 + i / 4) % 1), r = (2 + u * 7) * k;
    ctx.fillStyle = `rgba(120,104,86,${0.28 * (1 - u)})`;
    ctx.beginPath(); ctx.arc(x + Math.sin(t * 0.8 + i) * 4 * k + u * 10 * k, y - u * 40 * k, r, 0, Math.PI * 2); ctx.fill();
  }
}
/** Seed fluff drifting on the evening air, just in front of the stage. */
function ambientNear(ctx: C, camX: number, t: number) {
  const SPAN = SEE.w + 200;
  for (let i = 0; i < 16; i++) {
    const x = ((i * 157 + t * (10 + (i % 5) * 4) - camX * 1.1) % SPAN + SPAN) % SPAN - 100;
    const y = 120 + ((i * 97) % 360) + Math.sin(t * 0.7 + i * 1.3) * 18;
    ctx.strokeStyle = 'rgba(244,236,220,0.6)'; ctx.lineWidth = 0.6; ctx.beginPath();
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + t * 0.5; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3); }
    ctx.stroke();
    ctx.fillStyle = 'rgba(58,34,18,0.5)'; ctx.beginPath(); ctx.arc(x, y, 0.8, 0, Math.PI * 2); ctx.fill();
  }
}
function tree(ctx: C, x: number, y: number, k: number, R: () => number) {
  const segs: Seg[] = [{ x1: x, y1: y, x2: x, y2: y - 40 * k, w: 6 * k }];
  for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * 0.5; segs.push({ x1: x, y1: y - 30 * k, x2: x + Math.cos(a) * 30 * k, y2: y - 30 * k + Math.sin(a) * 30 * k, w: 2.4 * k }); }
  // (the old stick limbs drew from R: they are still drawn, out of sight, so everything after keeps its place)
  limbs(scrap(), segs, R, false);
  // a small tree across the fields: a trunk forking into boughs under a crown of leaves, pale with the distance
  fieldTree(ctx, x, y, k, FAR_TONE, 1);
}
function castleSil(ctx: C) {
  ctx.fillStyle = 'rgba(120,100,76,0.7)'; ctx.strokeStyle = 'rgba(58,34,18,0.6)'; ctx.lineWidth = 1.2;
  const tower = (x: number, w: number, h: number) => { ctx.beginPath(); ctx.rect(x - w / 2, -h, w, h); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - w / 2 - 3, -h); ctx.lineTo(x, -h - w * 1.2); ctx.lineTo(x + w / 2 + 3, -h); ctx.closePath(); ctx.fill(); ctx.stroke(); };
  ctx.fillRect(-90, -60, 200, 60); ctx.strokeRect(-90, -60, 200, 60);
  tower(-90, 34, 110); tower(0, 46, 160); tower(110, 30, 120);
}

function paintStage(ctx: C, w: World) {
  const R = rng(11);
  paintDecor(ctx, w.decor, w.theme);
  for (const s of w.solids) s.y < 0 ? rock(ctx, s, R) : s.kind === 'ground' ? earth(ctx, s, R, w.theme) : s.door ? fallenDoor(ctx, s) : ledge(ctx, s, R, w.theme);
  for (const t of w.thorns) thornBed(ctx, t, R);
  for (const l of w.ladders) ladderInk(ctx, l);
  // signposts and scenery at the start
  if (w.areaId === 'downs') sign(ctx, 260, 600, 'to Goosebridge');
}
/** The tunnel's roof: rock hanging down, with roots through it. */
function rock(ctx: C, s: Solid, R: () => number) {
  const top = Math.max(0, s.y), bot = s.y + s.h;
  const body = () => { ctx.beginPath(); ctx.rect(s.x, top, s.w, bot - top); };
  ctx.fillStyle = '#5a4a3a'; body(); ctx.fill(); hatch(ctx, body, [s.x, top, s.w, bot - top], 1.1, 3, 0.6, 'rgba(20,16,12,0.6)', R);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x, bot); ctx.lineTo(s.x + s.w, bot); ctx.stroke();
  ctx.fillStyle = '#5a4a3a'; for (let x = s.x + 10; x < s.x + s.w - 10; x += 30 + R() * 40) { ctx.beginPath(); ctx.moveTo(x - 8, bot); ctx.lineTo(x, bot + 10 + R() * 18); ctx.lineTo(x + 8, bot); ctx.closePath(); ctx.fill(); ctx.stroke(); }
}
function earth(ctx: C, s: Solid, R: () => number, theme: string = 'downs') {
  if (chapterGround(ctx, s, theme as Theme, R, VIEW.h)) return;
  const hgt = Math.min(VIEW.h - s.y + 4, s.h);
  const body = () => { ctx.beginPath(); ctx.rect(s.x, s.y, s.w, hgt); };
  ctx.fillStyle = theme === 'cave' ? '#7a6650' : theme === 'barrows' ? '#9a917e' : theme === 'wood' ? '#b8a684' : theme === 'vines' ? '#ccb092' : EARTH; body(); ctx.fill();
  hatch(ctx, body, [s.x, s.y, s.w, VIEW.h - s.y], 0.9, 3.2, 0.5, INK2, R);
  // chalk and flints in the bank
  ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
  const st = stoneTone(theme);
  for (let i = 0; i < s.w / 40; i++) {
    const x = s.x + 10 + R() * (s.w - 20), y = s.y + 30 + R() * (VIEW.h - s.y - 40), rx = 5 + R() * 6, ry = 3 + R() * 3, rot = R();
    // flat-lying stones, a little larger than they were and turned only slightly, set in the bank
    stoneInk(ctx, x, y, rx * 1.35, ry * 1.5, (rot - 0.5) * 0.5, Math.round(x * 7 + y), st);
  }
  // turf edge and grass tufts along the top
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.w, s.y); ctx.stroke();
  ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, VIEW.h); ctx.moveTo(s.x + s.w, s.y); ctx.lineTo(s.x + s.w, VIEW.h); ctx.stroke();
  // (the old tufts drew from R: it is still drawn from, so what is painted after keeps its place)
  for (let x = s.x + 4; x < s.x + s.w - 4; x += 7 + R() * 9) R();
  turf(ctx, s.x, s.x + s.w, s.y, Math.round(s.x * 7 + s.y), grassTone(theme));
  // now and then a small fynbos bush or a flower
  for (let x = s.x + 40; x < s.x + s.w - 40; x += 120 + R() * 160) {
    if (R() < 0.5) proteaHead(ctx, x, s.y - 4, 0.9, R);
    else { ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(x, s.y - 9, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x, s.y); ctx.lineTo(x, s.y - 7); ctx.stroke(); }
  }
}
/** A training dummy's stake: a post driven into the ground behind it (the mover's is a sledge on runners). */
function dummyStand(ctx: C, f: Foe) {
  const cx = f.x + f.w / 2, base = f.y + f.h;
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.fillStyle = '#9a7a50';
  if (f.dummy === 'mover') { ctx.beginPath(); ctx.rect(f.x - 6, base - 6, f.w + 12, 6); ctx.fill(); ctx.stroke(); }
  else { ctx.beginPath(); ctx.rect(cx - 4, f.y - 10, 8, f.h + 10); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
/** A straw target pinned to a dummy, so it reads as practice and not a creep. */
function dummyMark(ctx: C, f: Foe) {
  const cx = f.x + f.w / 2, cy = f.y + f.h * 0.45;
  ctx.save(); ctx.lineWidth = 1.4;
  for (const [r, c] of [[9, '#e8d8a8'], [6, '#c0503a'], [3, '#e8d8a8']] as [number, string][]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
/** A numbered door freed from Old Gnarl, lying on its side across two stumps of root: something to stand on. */
function fallenDoor(ctx: C, s: Solid) {
  ctx.save();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.fillStyle = '#5a4030';
  for (const x of [s.x + 14, s.x + s.w - 22]) { ctx.beginPath(); ctx.rect(x, s.y + s.h, 8, 104 - s.h); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#7a8a6a'; ctx.beginPath(); ctx.rect(s.x, s.y, s.w, s.h); ctx.fill(); ctx.stroke();
  ctx.beginPath(); for (let i = 1; i < 4; i++) { ctx.moveTo(s.x + (s.w * i) / 4, s.y + 2); ctx.lineTo(s.x + (s.w * i) / 4, s.y + s.h - 2); } ctx.lineWidth = 0.8; ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = '700 11px Palatino, Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(String(s.door), s.x + s.w / 2, s.y + s.h - 3);
  ctx.restore();
}
let scrapCtx: C | null = null;
const scrap = () => (scrapCtx ??= document.createElement('canvas').getContext('2d')!);
/** The soil of a floating clod, by place. */
const SOIL: Record<string, string> = { cave: '#8a7258', barrows: '#a49a86', wood: '#bca784', vines: '#ccb092', gorge: '#c48e6a', pans: '#d8cab0', light: '#aaa69a', pass: '#ab9c84', vlei: '#b8a088', cape: '#bfae8e' };
/**
 * A platform as a clod of earth hanging in the air: turf along the top, a lit lip under it, soil that darkens and
 * rounds off underneath with a layer line or two, a stone or two caught in it, and roots trailing from the bottom.
 */
function ledge(ctx: C, s: Solid, R: () => number, theme: string = 'downs') {
  ledgeOld(scrap(), s, R);
  const r = rng(Math.round(s.x * 13 + s.y * 7)), x0 = s.x, x1 = s.x + s.w, y = s.y, d = Math.min(34, 16 + s.w * 0.09);
  const soil = SOIL[theme] ?? EARTH;
  // the outline: a straight top, sides that tuck in, and a lumpy rounded underside
  const pts: [number, number][] = [];
  const n = Math.max(5, Math.round(s.w / 22));
  for (let i = 0; i <= n; i++) {
    const f = i / n, sag = Math.sin(f * Math.PI);
    pts.push([x1 - 6 - f * (s.w - 12) + (r() - 0.5) * 5, y + 6 + sag * (d - 6) + (r() - 0.5) * 5]);
  }
  const body = () => {
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y);
    ctx.quadraticCurveTo(x1 + 1, y + 4, pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) { const [px, py] = pts[i - 1], [qx, qy] = pts[i]; ctx.quadraticCurveTo(px, py, (px + qx) / 2, (py + qy) / 2); }
    const [lx, ly] = pts[pts.length - 1]; ctx.quadraticCurveTo(lx, ly, x0 - 1, y + 4); ctx.closePath();
  };
  ctx.save();
  // a soft shadow under it
  ctx.fillStyle = 'rgba(40,30,20,0.10)'; ctx.beginPath(); ctx.ellipse((x0 + x1) / 2, y + d + 6, s.w * 0.36, 4, 0, 0, Math.PI * 2); ctx.fill();
  // soil, lit at the lip and darker underneath
  const g = ctx.createLinearGradient(0, y, 0, y + d);
  g.addColorStop(0, soil); g.addColorStop(0.35, soil); g.addColorStop(1, 'rgba(70,52,36,0.95)');
  ctx.fillStyle = soil; body(); ctx.fill(); ctx.fillStyle = g; ctx.globalAlpha = 0.55; body(); ctx.fill(); ctx.globalAlpha = 1;
  ctx.save(); body(); ctx.clip();
  // hatching on the lower, shaded half
  hatch(ctx, () => { ctx.beginPath(); ctx.rect(x0 - 2, y + d * 0.45, s.w + 4, d); }, [x0, y + d * 0.45, s.w, d], 0.9, 2.6, 0.5, 'rgba(40,28,18,0.55)', r);
  // a layer line or two across the soil
  ctx.strokeStyle = 'rgba(58,44,30,0.45)'; ctx.lineWidth = 0.8; ctx.beginPath();
  for (const fy of [0.42, 0.68]) { let xx = x0 + r() * 10; ctx.moveTo(xx, y + d * fy); while (xx < x1) { const L = 10 + r() * 22; ctx.quadraticCurveTo(xx + L / 2, y + d * fy + (r() - 0.5) * 3, xx + L, y + d * fy + (r() - 0.5) * 2); xx += L + 4 + r() * 10; ctx.moveTo(xx, y + d * fy); } }
  ctx.stroke();
  // the lit lip just under the turf
  ctx.fillStyle = 'rgba(250,240,215,0.35)'; ctx.fillRect(x0, y + 1, s.w, 3);
  ctx.restore();
  // a stone or two caught in the soil
  const st = stoneTone(theme);
  for (let i = 0; i < Math.max(1, Math.round(s.w / 90)); i++) { const sx = x0 + 18 + r() * (s.w - 36); stoneInk(ctx, sx, y + d * (0.35 + r() * 0.2), 4 + r() * 3, 3 + r() * 1.5, (r() - 0.5) * 0.6, Math.round(sx), st, 0.7); }
  // the ink line
  ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; body(); ctx.stroke();
  // roots trailing from underneath, with root hairs
  ctx.lineCap = 'round';
  for (let i = 1; i < pts.length - 1; i++) {
    if (r() < 0.3) continue;
    const [rx, ry] = pts[i], L = 10 + r() * 22 * (0.5 + Math.sin((i / n) * Math.PI) * 0.8), sw = (r() - 0.5) * 12;
    ctx.strokeStyle = 'rgba(58,40,26,0.85)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(rx, ry - 2);
    ctx.bezierCurveTo(rx + sw * 0.3, ry + L * 0.4, rx - sw * 0.5, ry + L * 0.7, rx + sw, ry + L); ctx.stroke();
    ctx.lineWidth = 0.6; ctx.beginPath();
    for (let h = 0; h < 2; h++) { const f = 0.35 + h * 0.3, hx = rx + sw * (f - 0.2), hy = ry + L * f, dir = h % 2 ? 1 : -1; ctx.moveTo(hx, hy); ctx.lineTo(hx + dir * (3 + r() * 3), hy + 3 + r() * 2); }
    ctx.stroke();
  }
  ctx.restore();
  // turf along the top, overhanging the edge
  turf(ctx, x0 - 2, x1 + 2, y + 1, Math.round(s.x * 3 + s.y), grassTone(theme));
}
/** The old flat ledge, still drawn (unseen) so the shared randoms keep everything after it in place. */
function ledgeOld(ctx: C, s: Solid, R: () => number) {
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

/** What the feel layer adds to a frame: how Sprig is posed, and the particles drawn over the world. */
/** Things drawn into the world that are not of it: a ghost of a best run. */
/** How much the last frame drew and culled (for the budget check). */
export const cullStats = { drawn: 0, skipped: 0 };
export const overlays: { ghost: Player | null; style: Style | null; contrast: boolean; lifeCap: number; goTo: { x: number; y: number; dir: -1 | 0 | 1; text: string } | null; /** Performance mode is on. */ perf: boolean } = { ghost: null, style: null, contrast: false, lifeCap: 1, goTo: null, perf: false };
export interface Fx { look: Look; prefs: Prefs; draw(ctx: C): void; stir?: Stir }

export function drawWorld(ctx: C, w: World, L: Layers, camX: number, camY: number, t: number, marks: Partial<Record<NpcId, '!' | '?'>> = {}, millTurns = false, fx?: Fx) {
  ctx.save(); ctx.scale(ZOOM, ZOOM);
  ctx.drawImage(L.far, -camX * L.farK, -camY * 0.3);
  const life = fx?.prefs.perf ? 0 : Math.min(fx?.prefs.life ?? 1, overlays.lifeCap);
  if (L.open) ambientFar(ctx, L, camX, camY, t);
  drawHaze(ctx, w.theme, camX, camY, t, SEE.w, life);
  if (w.theme === 'cape' || w.theme === 'vines') capeSkyBirds(ctx, SEE.w, camX, t);
  ctx.drawImage(L.mid, -camX * L.midK, -camY * 0.6);
  if (L.open) ambientMid(ctx, L, camX, camY, t);
  else if (lifeOf(w.theme).birds && !w.night) drawFlocks(ctx, camX, t, SEE.w);
  ctx.drawImage(L.near, -camX * NEAR_K, -camY * 0.85);
  ctx.translate(-camX, -camY);
  ctx.drawImage(L.stage, 0, 0);
  // off-screen culling: only what is within a margin of the view is drawn (the budget, with the particle cap)
  const on = (x: number, wd = 0, m = 160) => x + wd > camX - m && x < camX + SEE.w + m;
  cullStats.drawn = 0; cullStats.skipped = 0;
  const vis = <T extends { x: number; w?: number }>(xs: T[]) => xs.filter((o) => { const v = on(o.x, o.w ?? 0); if (v) cullStats.drawn++; else cullStats.skipped++; return v; });
  if (fx?.stir && !fx.prefs.perf && grassy(w)) liveGrass(ctx, w, camX, fx.stir, life);
  for (const m of w.movers) m.lift ? liftSlab(ctx, m) : raft(ctx, m);
  for (const c of vis(w.checkpoints)) lanternPost(ctx, c.x, c.y, c.lit, t);
  const reach = vineTarget(w, w.player);
  w.anchors.forEach((a, i) => { if (on(a.x)) anchorKnot(ctx, a, t, i === reach && !w.player.swing, w.stats.vine); });
  for (const b of vis(w.blooms)) bloomPad(ctx, b, t);
  const me = w.player, mx = me.x + me.w / 2;
  for (const so of w.soils) soilInk(ctx, so, t, me.burrow && w.soils[me.burrow.soil] === so ? mx : null);
  for (const k of w.sockets) socketInk(ctx, k, t, w.stats.bridge && k.cd === 0, me.onGround && Math.abs(k.x - mx) < PHYS.bridge.near && Math.abs(k.y - me.y - me.h) < 4);
  for (const b of w.bridges) bridgeInk(ctx, b, bridgeSpan(b), t);
  for (const sp of w.sprouts) sproutInk(ctx, sp, t, PHYS.seed.life, PHYS.seed.wilt);
  for (const sc of w.secrets) if (!sc.got) secretInk(ctx, sc.x, sc.y, t);
  for (const k of vis(w.crumbles)) plankInk(ctx, k, t);
  if (w.gift) giftInk(ctx, w.gift, t);
  if (w.chase) houndInk(ctx, w, w.chase, t);
  if (w.goal.x > -1000) gate(ctx, w.goal, t, !!w.boss && w.boss.state !== 'fallen');
  drawSceneryLive(ctx, w, t, marks, millTurns);
  for (const e of w.exits) if (e.home) roadHome(ctx, e, t);
  for (const tw of vis(w.turrets)) { const f = tw.broken ? fallSide(w, tw) : { dir: 1 as const, room: 0 }; drawTurret(ctx, tw, t, f.dir, f.room); }
  for (const l of vis(w.leaves)) if (!l.got) goldLeaf(ctx, l.x, l.y + Math.sin(l.t * 2.4) * 4, l.t);
  for (const f of vis(w.foes)) { if (f.dummy) dummyStand(ctx, f); drawFoe(ctx, f); if (f.dummy) dummyMark(ctx, f); }
  if (w.boss) { for (const r of arenaWalls(w.boss)) brambleWall(ctx, r, t); if (w.boss.kind === 'huntmaster') drawHuntMaster(ctx, w.boss, t); else drawBoss(ctx, w.boss, t); }
  for (const wv of w.waves) shockwave(ctx, wv);
  for (const k of w.spikes) drawSpike(ctx, k.x, k.floor, k.t, SPIKE.tele, SPIKE.up);
  for (const l of vis(w.foeShots)) l.kind === 'spear' ? spearInFlight(ctx, l.x, l.y, l.vx, l.vy) : !l.kind || l.kind === 'lance' ? lanceInFlight(ctx, l.x, l.y, l.vx, l.vy) : bossShot(ctx, l, t);
  for (const l of vis(w.foeShots)) shotCue(ctx, l, t);
  for (const sd of w.seeds) {
    shotInk(ctx, sd.kind, sd.x, sd.y, sd.vx, sd.vy, sd.spin);
    if (sd.mul) { ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(sd.x, sd.y, 8 + Math.sin(t * 30) * 1.5, 0, 6.28); ctx.stroke(); ctx.restore(); }
  }
  if ((w.player.slingHold ?? 0) >= SLING.aim.hold) aimArc(ctx, w, t);
  for (const d of w.drops) dropInk(ctx, d, t);
  for (const c of w.casts) castInk(ctx, c);
  for (const l of w.latches) if (!l.pulled) latchInk(ctx, l.x, l.y, t);
  if (w.hookRun) hookRing(ctx, w.hookRun, t);
  if (w.player.swing) vineLine(ctx, w.player, w.anchors[w.player.swing.a], t);
  else if (w.player.hook) grappleLine(ctx, w.player, w.player.hook);
  else if (!w.player.burrow && !w.player.climbing) grappleMark(ctx, w, t);
  if (overlays.ghost) { ctx.save(); ctx.globalAlpha = 0.35; drawSprig(ctx, { ...overlays.ghost, invuln: 0 }, t, w.stats); ctx.restore(); }
  drawSprig(ctx, w.player, t, w.stats, fx?.look);
  if (overlays.style && !w.player.burrow) wearInk(ctx, overlays.style, w.player.x + w.player.w / 2, w.player.y + w.player.h, w.player.h * 1.2, w.player.face, w.player.vx, t, !!fx && !fx.prefs.perf && overlays.style.cloth !== 'classic' && w.stats.form !== 'little');
  if (w.stats.blight >= 25 && !w.player.burrow) blightInk(ctx, w.player.x + w.player.w / 2, w.player.y + w.player.h, w.player.h * 1.2, w.player.face, w.stats.blight, t);
  fx?.draw(ctx);
  if (overlays.goTo) goToMark(ctx, overlays.goTo, t);
  for (const fl of w.floats) {
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - fl.t / 1.4);
    ctx.font = 'italic 600 15px Palatino, Georgia, serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(239,228,204,0.9)'; ctx.strokeText(fl.text, fl.x, fl.y);
    ctx.fillStyle = fl.gold ? '#8a6a1a' : '#4f6b2a'; ctx.fillText(fl.text, fl.x, fl.y);
    ctx.restore();
  }
  ctx.translate(camX, camY);
  if (L.open) ambientNear(ctx, camX, t);
  if (overlays.contrast) contrastCues(ctx, w, camX, camY);
  lightOver(ctx, w.theme, w.player.x + w.player.w / 2 - camX, w.player.y + w.player.h / 2 - camY, SEE.w, SEE.h);
  drawMotes(ctx, w.theme, camX, camY, t, SEE.w, SEE.h, life, w.night);
  drawFringe(ctx, w, camX, camY, t, SEE.w, SEE.h, life);
  ctx.restore();
}

/** The grapple's line, thrown out taut from his hand to what it caught (or out and back, empty), with a thorn hook. */
function grappleLine(ctx: C, p: Player, h: NonNullable<Player['hook']>) {
  const hx = p.x + p.w / 2 + p.face * 6, hy = p.y + 10;
  const k = h.kind === 'drop' && !p.zip ? Math.max(0, 1 - h.t / 0.18) : 1; // a miss comes back
  const ex = hx + (h.x - hx) * k, ey = hy + (h.y - hy) * k;
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
  const a = Math.atan2(ey - hy, ex - hx);
  ctx.translate(ex, ey); ctx.rotate(a); ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-8, -5); ctx.quadraticCurveTo(2, -2, 0, 0); ctx.quadraticCurveTo(2, 2, -8, 5); ctx.stroke();
  ctx.restore();
}

/** What the grapple would catch now, marked faintly with four ink corners (knots, latches and dropped things only:
 *  creeps are plain enough already). */
function grappleMark(ctx: C, w: World, t: number) {
  const g = grappleTarget(w, w.player);
  if (!g || g.kind === 'foe' || g.kind === 'boss' || g.kind === 'turret') return;
  const r = 14 + Math.sin(t * 5) * 1.5;
  ctx.save(); ctx.strokeStyle = INK; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.6; ctx.translate(g.x, g.y);
  for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(r, r - 6); ctx.lineTo(r, r); ctx.lineTo(r - 6, r); ctx.stroke(); }
  ctx.restore();
}

/** A latch on a bramble gate: an iron ring on a peg, swinging a little. */
function latchInk(ctx: C, x: number, y: number, t: number) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = INK; ctx.fillRect(-3, -6, 6, 8);
  ctx.rotate(Math.sin(t * 1.7) * 0.12);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 12, 9, 0, 6.28); ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 12, 9, 0.4, 2.2); ctx.stroke();
  ctx.restore();
}

/** The ring at the end of a line of knots: a hoop of woven twig, gold once crossed, glowing while a run is under way. */
function hookRing(ctx: C, r: NonNullable<World['hookRun']>, t: number) {
  const cx = r.ring.x + r.ring.w / 2, cy = r.ring.y + r.ring.h / 2, rx = r.ring.w / 2, ry = r.ring.h / 2;
  ctx.save();
  if (r.state === 'on') { ctx.globalAlpha = 0.25 + Math.sin(t * 8) * 0.1; ctx.fillStyle = GOLD; ctx.beginPath(); ctx.ellipse(cx, cy, rx + 8, ry + 8, 0, 0, 6.28); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 6.28); ctx.stroke();
  ctx.strokeStyle = r.state === 'done' ? GOLD : '#7a5a34'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(cx, cy, rx - 2, ry - 2, 0, i * 2.1 + t * 0.2, i * 2.1 + t * 0.2 + 1.6); ctx.stroke(); }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.3, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = r.state === 'done' ? GOLD : '#7d9440';
    ctx.beginPath(); ctx.ellipse(5, 0, 6, 2.4, 0, 0, 6.28); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.7; ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}

/** A shot a lash can turn back carries a small turning gold glint; one already turned trails a green ring. */
function shotCue(ctx: C, l: World['foeShots'][number], t: number) {
  if (l.ref) {
    ctx.save(); ctx.strokeStyle = '#4f6b2a'; ctx.lineWidth = 2; ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.arc(l.x, l.y, 10, 0, 6.28); ctx.stroke(); ctx.restore();
    return;
  }
  if (!PARRYABLE.has(l.kind ?? 'lance')) return;
  const a = t * 6 + l.x * 0.01, r = 5 + Math.sin(t * 14 + l.y) * 1.2;
  ctx.save(); ctx.translate(l.x, l.y - 10); ctx.rotate(a); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
  ctx.restore();
}

/** While the sling is held and aimed: where the seed will fly, in dots, to where it would first meet ground. */
function aimArc(ctx: C, w: World, t: number) {
  const p = w.player, o = slingShot(p, w.stats, 'aimed');
  let { x, y, vx, vy } = o;
  ctx.save(); ctx.fillStyle = INK;
  for (let i = 0; i < 46; i++) {
    for (let k = 0; k < 3; k++) { vy += o.g / 120; x += vx / 120; y += vy / 120; }
    if (y > w.height || w.solids.some((s) => s.kind === 'ground' && x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h)) break;
    if ((i + Math.floor(t * 12)) % 2) continue;
    ctx.globalAlpha = 0.75 * (1 - i / 50);
    ctx.beginPath(); ctx.arc(x, y, 2.6 - i * 0.03, 0, 6.28); ctx.fill();
  }
  ctx.restore();
}

/**
 * High-contrast cues, over everything in the world: what hurts is ringed in yellow on black (shots, thorns, shockwaves,
 * root-spike cracks, the hound), and Sprig has a white halo, so play reads without telling colours or shades apart.
 * Drawn in screen space after the world (camX/camY undo the world transform).
 */
function contrastCues(ctx: C, w: World, camX: number, camY: number) {
  ctx.save(); ctx.translate(-camX, -camY);
  const ring = (draw: () => void) => { ctx.lineWidth = 5; ctx.strokeStyle = '#000'; draw(); ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffd400'; draw(); ctx.stroke(); };
  for (const l of w.foeShots) ring(() => { ctx.beginPath(); ctx.arc(l.x, l.y, 11, 0, Math.PI * 2); });
  for (const t of w.thorns) ring(() => { ctx.beginPath(); ctx.rect(t.x, t.y, t.w, t.h); });
  for (const wv of w.waves) ring(() => { ctx.beginPath(); ctx.moveTo(wv.x - 20, wv.floor); ctx.lineTo(wv.x, wv.floor - 30); ctx.lineTo(wv.x + 20, wv.floor); });
  for (const k of w.spikes) ring(() => { ctx.beginPath(); ctx.moveTo(k.x - 22, k.floor - 2); ctx.lineTo(k.x + 22, k.floor - 2); });
  if (w.chase && w.chase.on && !w.chase.gone) {
    const hx = w.chase.x + 40, fy = w.solids.filter((s) => s.kind === 'ground' && hx >= s.x && hx < s.x + s.w).reduce((m, s) => Math.min(m, s.y), 620);
    ring(() => { ctx.beginPath(); ctx.ellipse(hx, fy - 34, 62, 38, 0, 0, Math.PI * 2); });
  }
  const p = w.player;
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.ellipse(p.x + p.w / 2, p.y + p.h / 2, p.w * 1.1, p.h * 0.75, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.2; ctx.strokeStyle = '#000'; ctx.stroke();
  ctx.restore();
}

/** The Barrow Lift: a slab of chalk hung on two ropes from a wooden gantry, its counterweight swinging. */
function liftSlab(ctx: C, m: Rect & { lift?: { y0: number } }) {
  const top = (m.lift?.y0 ?? m.y) - 150;
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineCap = 'round';
  // the gantry
  ctx.beginPath(); ctx.moveTo(m.x - 14, top); ctx.lineTo(m.x + m.w + 14, top); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(m.x - 8, top); ctx.lineTo(m.x - 8, top + 40); ctx.moveTo(m.x - 8, top + 20); ctx.lineTo(m.x + 12, top); ctx.stroke();
  for (const px of [m.x + 14, m.x + m.w - 14]) { ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(px, top, 6, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke(); }
  // ropes
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(m.x + 14, top); ctx.lineTo(m.x + 10, m.y); ctx.moveTo(m.x + m.w - 14, top); ctx.lineTo(m.x + m.w - 10, m.y); ctx.stroke();
  ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(m.x + 14, top); ctx.lineTo(m.x + 10, m.y); ctx.stroke(); ctx.setLineDash([]);
  // the slab
  const slab = () => { ctx.beginPath(); ctx.rect(m.x, m.y, m.w, m.h + 6); };
  ctx.fillStyle = '#d8c7a8'; slab(); ctx.fill(); hatch(ctx, slab, [m.x, m.y, m.w, m.h + 6], 0.8, 2.2, 0.45); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; slab(); ctx.stroke();
  // the counterweight, a stone in a net, opposite the slab
  const cy = top + 40 + ((m.lift?.y0 ?? 0) + 240 - m.y) * 0.5;
  ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(m.x - 8, top + 40); ctx.lineTo(m.x - 8, cy); ctx.stroke();
  ctx.fillStyle = '#cbb99a'; ctx.beginPath(); ctx.ellipse(m.x - 8, cy + 10, 9, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}
/** A fallen creep's spoils on the ground: a Gilded Leaf, or a drop of protea nectar. They blink as they fade. */
function dropInk(ctx: C, d: { kind: 'leaf' | 'nectar' | 'collar'; x: number; y: number; w: number; h: number; t: number }, t: number) {
  const left = PHYS.spoils.fade - d.t;
  if (left < 2.5 && Math.floor(left * 8) % 2 === 0) return;
  const cx = d.x + d.w / 2, cy = d.y + d.h / 2 + Math.sin(t * 3 + d.x) * 1.5;
  if (d.kind === 'leaf') { ctx.save(); ctx.translate(cx, cy); ctx.scale(0.8, 0.8); goldLeaf(ctx, 0, 0, t + d.x); ctx.restore(); return; }
  if (d.kind === 'collar') {
    // a studded war-dog collar
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(cx, cy, 9, 6, 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#a3201f'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#d8c7a8'; for (let i = 0; i < 5; i++) { const a = i * 1.25; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 9, cy + Math.sin(a) * 6, 1.4, 0, Math.PI * 2); ctx.fill(); }
    return;
  }
  const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 18);
  g.addColorStop(0, 'rgba(240,120,110,0.55)'); g.addColorStop(1, 'rgba(240,120,110,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c23a30'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx, cy - 8); ctx.quadraticCurveTo(cx + 7, cy + 1, cx + 5, cy + 4); ctx.arc(cx, cy + 3, 5.2, 0.2, Math.PI - 0.2); ctx.quadraticCurveTo(cx - 7, cy + 1, cx, cy - 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.ellipse(cx - 2, cy + 1, 1.2, 2.2, 0.4, 0, Math.PI * 2); ctx.fill();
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
function gate(ctx: C, g: Rect, t: number, shut = false) {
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
  ctx.fillStyle = shut ? '#4a3626' : glow; door(); ctx.fill(); ctx.stroke();
  if (shut) {
    // the portcullis is down until the Hunt-Master falls
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    for (let k = x + 36; k < x + g.w - 30; k += 10) { ctx.beginPath(); ctx.moveTo(k, y - 108); ctx.lineTo(k, y); ctx.stroke(); }
    for (let yy = y - 96; yy < y; yy += 16) { ctx.beginPath(); ctx.moveTo(x + 30, yy); ctx.lineTo(x + g.w - 30, yy); ctx.stroke(); }
  }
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

const FOE_FILL: Record<Foe['kind'], string> = { levy: '#8a7056', hound: '#6e5640', runner: '#94795c', pincushion: '#7d6650', bulb: '#a08a6e', lancer: '#8a7056', bud: '#9a8064' };
/** How large each is drawn, from its ink study, to fit its box. */
const FOE_SCALE: Record<Foe['kind'], number> = { levy: 1.45, hound: 1.35, runner: 0.95, pincushion: 1.15, bulb: 1.05, lancer: 1.35, bud: 0.95 };
// ── The Hunt-Master ────────────────────────────────────────────────────────

/** The bramble walls that close the arena: thick tangled stems, thorns, a few red hips. */
function brambleWall(ctx: C, r: Rect, t: number) {
  // a thicket much wider than the wall itself: arching stems, thorns, leaves and red hips
  const R = rng(Math.round(r.x));
  const cx = r.x + r.w / 2, half = 46;
  ctx.save();
  ctx.fillStyle = 'rgba(58,34,18,0.18)'; ctx.beginPath(); ctx.ellipse(cx, r.y + r.h, half + 10, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const x0 = cx + (R() - 0.5) * half * 1.6, top = r.y + R() * r.h * 0.35, lean = (R() - 0.5) * half * 1.8, sway = Math.sin(t * 2 + i) * 2;
    ctx.lineWidth = 2 + R() * 2.4;
    ctx.beginPath(); ctx.moveTo(x0, r.y + r.h); ctx.bezierCurveTo(x0 + lean * 0.3, r.y + r.h * 0.65, x0 + lean + sway, top + r.h * 0.2, x0 + lean * 0.6 + sway, top); ctx.stroke();
  }
  ctx.lineWidth = 1; ctx.beginPath();
  for (let k = 0; k < 70; k++) { const x = cx + (R() - 0.5) * half * 2, y = r.y + R() * r.h; ctx.moveTo(x, y); ctx.lineTo(x + (R() < 0.5 ? -5 : 5), y - 3); }
  ctx.stroke();
  for (let k = 0; k < 10; k++) leafShape(ctx, cx + (R() - 0.5) * half * 1.8, r.y + R() * r.h * 0.9, R() * Math.PI * 2, 9 + R() * 5);
  ctx.fillStyle = RED; for (let k = 0; k < 9; k++) { ctx.beginPath(); ctx.arc(cx + (R() - 0.5) * half * 1.8, r.y + R() * r.h, 2.6, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function shockwave(ctx: C, wv: Wave) {
  const k = wv.t / PHYS.hunt.waveLife;
  ctx.save(); ctx.globalAlpha = 1 - k * 0.6;
  ctx.fillStyle = 'rgba(92,70,50,0.5)'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(wv.x - 18, wv.floor); ctx.quadraticCurveTo(wv.x - wv.dir * 6, wv.floor - PHYS.hunt.waveH * 1.6, wv.x + wv.dir * 14, wv.floor); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(58,34,18,0.7)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(wv.x - wv.dir * (8 + i * 7), wv.floor - 4 - (i % 2) * 6, 2 - i * 0.3, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
/** A boar-spear with a leaf-shaped head and a crossbar, pointing where it flies. */
function spearInFlight(ctx: C, x: number, y: number, vx: number, vy: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(vy, vx));
  ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-44, 0); ctx.lineTo(6, 0); ctx.stroke();
  ctx.strokeStyle = BARK; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = '#d8c7a8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(6, -5); ctx.lineTo(1, 0); ctx.lineTo(6, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 6); ctx.stroke();
  ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(-2, 1); ctx.quadraticCurveTo(-10, 8, -18, 7); ctx.lineTo(-12, 2); ctx.closePath(); ctx.fill();
  ctx.restore();
}
/** The Hunt-Master in his pose: stalking, throwing, crouched, leaping, winding the horn, winded, or fallen. */
export function drawHuntMaster(ctx: C, b: Boss, t: number) {
  const R = rng(71);
  const x = b.x + b.w / 2, y = b.y + b.h;
  ctx.save();
  if (b.state === 'fallen') { ctx.globalAlpha = Math.max(0.25, 1 - b.t / 3); ctx.translate(x, y); ctx.rotate(-b.dir * Math.min(1.3, b.t * 2)); ctx.translate(-x, -y); }
  if (b.hurtT > 0) ctx.globalAlpha *= 0.6;
  ctx.translate(x, y); ctx.scale(b.dir * 0.74, 0.74);
  groundWash(ctx, 0, 2, 40, 7, b.onGround ? 0.5 : 0.15);
  const st = b.state, k = b.t;
  const crouch = st === 'leap' && b.onGround ? Math.min(1, k / PHYS.hunt.crouch) * 12 : st === 'winded' ? 8 : 0;
  ctx.translate(0, crouch);
  const walk = st === 'stalk' ? Math.sin(t * 9) * 7 : 0;
  // root legs under the coat
  const segs: Seg[] = [];
  for (const [fx, sw] of [[-9, walk], [9, -walk]] as [number, number][]) segs.push({ x1: fx * 0.4, y1: -34, x2: fx + sw * 0.4, y2: -16 - crouch * 0.4, w: 5 }, { x1: fx + sw * 0.4, y1: -16 - crouch * 0.4, x2: fx * 1.3 + sw, y2: -crouch, w: 4 });
  limbs(ctx, segs, R, true);
  // the long patched coat
  const coat = () => { ctx.beginPath(); ctx.moveTo(-13, -92); ctx.quadraticCurveTo(-22, -60, -26, -24); ctx.lineTo(-8, -20); ctx.lineTo(-4, -30); ctx.lineTo(6, -20); ctx.lineTo(26, -26); ctx.quadraticCurveTo(22, -60, 13, -92); ctx.closePath(); };
  ctx.fillStyle = '#7d6650'; coat(); ctx.fill();
  ctx.save(); coat(); ctx.clip();
  hatch(ctx, coat, [-28, -94, 56, 76], 1.1, 1.8, 0.45, INK, R);
  for (const [px, py] of [[-12, -50], [8, -70], [10, -38]]) { ctx.fillStyle = BARK; ctx.fillRect(px - 5, py - 4, 10, 8); ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.strokeRect(px - 5, py - 4, 10, 8); }
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.5; coat(); ctx.stroke();
  ctx.strokeStyle = RED; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-18, -58); ctx.lineTo(18, -56); ctx.stroke();
  // arms and what they hold
  const hornUp = st === 'horn';
  const throwing = st === 'spear' ? (k % PHYS.hunt.spearGap) / PHYS.hunt.spearGap : 0;
  const armA: Seg[] = hornUp
    ? [{ x1: 10, y1: -86, x2: 20, y2: -96, w: 4.4 }, { x1: 20, y1: -96, x2: 14, y2: -106, w: 3.4 }]
    : st === 'spear' ? [{ x1: 10, y1: -86, x2: 6 - throwing * 4 + (throwing > 0.5 ? 26 : 0), y2: -104 + (throwing > 0.5 ? 18 : 0), w: 4.4 }]
      : [{ x1: 10, y1: -86, x2: 22, y2: -74, w: 4.4 }, { x1: 22, y1: -74, x2: 30, y2: -84, w: 3.4 }];
  limbs(ctx, [...armA, { x1: -10, y1: -86, x2: -20, y2: -70, w: 4.4 }, { x1: -20, y1: -70, x2: -20, y2: -58, w: 3.4 }], R, true);
  if (st !== 'spear' && st !== 'horn' && st !== 'fallen') {
    // the boar-spear held upright
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(30, -crouch * 0.2); ctx.lineTo(32, -150); ctx.stroke();
    ctx.strokeStyle = BARK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#d8c7a8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(32, -150); ctx.lineTo(27, -134); ctx.lineTo(32, -128); ctx.lineTo(37, -134); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(32, -124); ctx.quadraticCurveTo(44, -118 + Math.sin(t * 4) * 2, 52, -120); ctx.lineTo(46, -112); ctx.quadraticCurveTo(40, -114, 32, -116); ctx.closePath(); ctx.fill();
  }
  // the horn: on its strap, or raised to the mouth with the call rolling out
  const horn = (hx: number, hy: number, a: number) => {
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(a);
    const hp = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(10, -6, 22, 0, 22, 12); ctx.lineTo(16, 14); ctx.bezierCurveTo(16, 4, 8, 2, 2, 4); ctx.closePath(); };
    ctx.fillStyle = '#e8dcc2'; hp(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.1; hp(); ctx.stroke();
    ctx.restore();
  };
  if (hornUp) {
    horn(10, -106, -1.6);
    ctx.strokeStyle = 'rgba(58,34,18,0.55)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) { const r = 14 + ((t * 40 + i * 14) % 42); ctx.globalAlpha = 1 - r / 56; ctx.beginPath(); ctx.arc(18, -126, r, -1.1, 0.4); ctx.stroke(); }
    ctx.globalAlpha = 1;
  } else horn(8, -54, 0);
  // hood, protea crown and bark mask
  const hood = () => { ctx.beginPath(); ctx.moveTo(-16, -88); ctx.bezierCurveTo(-22, -116, 0, -134, 14, -118); ctx.bezierCurveTo(22, -108, 18, -94, 16, -88); ctx.closePath(); };
  ctx.fillStyle = '#5e4a38'; hood(); ctx.fill(); hatch(ctx, hood, [-24, -134, 46, 48], 0.6, 1.6, 0.4, INK, R); ctx.strokeStyle = INK; ctx.lineWidth = 1.3; hood(); ctx.stroke();
  for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.28; leafShape(ctx, -2 + Math.cos(a) * 6, -124 + Math.sin(a) * 4, a, 16 + (4 - Math.abs(i - 4)) * 2); }
  ctx.fillStyle = '#e8dcc2'; ctx.beginPath(); ctx.ellipse(2, -104, 8, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 1.1; ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(4, -107, 3.4, st === 'winded' ? 0.8 : 2.4, 0, 0, Math.PI * 2); ctx.fill();
  if (st !== 'winded') { ctx.fillStyle = '#e0b040'; ctx.beginPath(); ctx.arc(4.6, -107, 1.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  // winded: little puffs of breath and circling stars over his head
  if (b.state === 'winded') {
    ctx.fillStyle = GOLD; ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
    for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1; const sx = x + Math.cos(a) * 22, sy = b.y - 6 + Math.sin(a) * 6; ctx.beginPath(); for (let j = 0; j < 10; j++) { const r = j % 2 ? 2 : 5, aa = (j / 10) * Math.PI * 2; ctx.lineTo(sx + Math.cos(aa) * r, sy + Math.sin(aa) * r); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
  }
}

/** A Cone-Bush Lancer's thrown lance, pointing where it flies. */
function lanceInFlight(ctx: C, x: number, y: number, vx: number, vy: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(vy, vx)); ctx.scale(1.3, 1.3); ctx.translate(-12, 0); thornLance(ctx); ctx.restore();
}
function drawFoe(ctx: C, f: Foe) {
  const cx = f.x + f.w / 2, by = f.y + f.h;
  ctx.save();
  if (f.deadT > 0) { ctx.globalAlpha = Math.max(0, 1 - f.deadT / 0.9); ctx.translate(cx, by); ctx.rotate(f.dir * -f.deadT * 2); ctx.translate(-cx, -by); }
  if (f.hurtT > 0 && Math.floor(f.hurtT * 30) % 2 === 0) ctx.globalAlpha *= 0.5;
  figureFill(FOE_FILL[f.kind]);
  ctx.translate(cx, by); const k = FOE_SCALE[f.kind]; ctx.scale(k, k);
  enemyInk(ctx, f.kind === 'bud' ? 'levy' : f.kind, 0, 0, f.dir, f.bob, false, f.kind === 'lancer' && f.actT < 1.2);
  figureFill(null);
  ctx.restore();
  if (f.asleep && f.deadT === 0) {
    ctx.fillStyle = INK; ctx.font = 'italic 600 14px Palatino, Georgia, serif'; ctx.textAlign = 'left';
    const k = (performance.now() / 600) % 1;
    for (let i = 0; i < 3; i++) { ctx.globalAlpha = 1 - ((k + i / 3) % 1); ctx.fillText('z', cx + 8 + i * 7, f.y - 6 - ((k + i / 3) % 1) * 18); }
    ctx.globalAlpha = 1;
  }
}

// ── Sprig ───────────────────────────────────────────────────────────────────

const SPRIG_R = () => rng(51);
/** Sprig with his feet at the bottom centre of his box, drawn in his current form, posed by what he is doing. */
export function drawSprig(ctx: C, p: Player, t: number, S: Stats, look?: Look) {
  if (p.burrow) return; // under the soil: only the moving mound shows
  const blink = p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0;
  if (blink && !look?.gentle) return;
  const R = SPRIG_R();
  const form = S.form;
  const x = p.x + p.w / 2, y = p.y + p.h;
  // the dash leaves washes of ink behind him, fading
  if (p.dash) dashGhosts(ctx, p, S);
  // where he is in an attack: winding up (0 to 1), the swing (0 to 1), and the follow-through (0 to 1)
  const atk = p.atk ? ATTACKS[p.atk.id] : null, pk = pace(S.main);
  const ph = atk ? { wind: Math.min(1, p.atk!.t / (atk.startup * pk)), sw: Math.max(0, Math.min(1, (p.atk!.t - atk.startup * pk) / (atk.active * pk))), rec: Math.max(0, Math.min(1, (p.atk!.t - (atk.startup + atk.active) * pk) / (atk.recovery * pk))) } : null;
  const drawn = p.draw ?? 0;
  // drawn about a fifth larger than his body (the hitbox is unchanged), so he reads at a glance
  const size = (form === 'little' ? 0.86 : form === 'bloom' ? 1.1 : 1.05) * 1.2;
  const health = Math.max(0, Math.min(1, p.hp / S.hearts)), weak = p.hp <= 1 && S.hearts > 1;
  const face = look?.face || p.face;
  ctx.save(); ctx.translate(x + (weak && p.onGround ? Math.sin(t * 38) * 0.5 : 0), y);
  if (blink) ctx.globalAlpha = 0.45;
  groundWash(ctx, 0, 2, 16, 3, p.onGround ? 0.45 : 0.15);
  // leaning: into a run, back on a skid, along the swing
  const hurt = p.invuln > S.invuln - 0.3, cheer = look?.cheer ?? 0, casting = !!S.spell && p.spellT < 0.35;
  const hop = cheer > 0 && p.onGround ? -Math.abs(Math.sin(cheer * 9)) * 7 : 0;
  ctx.translate(0, hop);
  // the body follows the blow: into a lunge, back from a rising crack or a retreat, low for a sweep, tucked in a dive
  // a reaction, when nothing else has hold of him: ready for a fight, a startled lean back, a proud chest
  const react = !atk && !drawn && !p.swing && !hurt && p.onGround ? look?.react ?? null : null;
  const poseLean = atk && ph ? attackLean(atk, ph) : drawn > 0 ? -0.12 * drawn : react === 'whoa' ? -0.26 : react === 'proud' ? -0.08 : react === 'ready' ? 0.07 : 0;
  const crouch = atk?.id === 'sweep' && ph ? 0.86 + 0.14 * ph.rec : drawn > 0 ? 1 - 0.06 * drawn : react === 'ready' ? 0.93 : react === 'whoa' ? 0.96 : 1;
  const lean = (p.swing ? -p.swing.ang * 0.5 * p.face : hurt ? -0.22 : p.skidT ? 0.2 : p.dash ? 0.28 : p.onGround ? Math.min(1, Math.abs(p.vx) / S.runMax) * 0.07 : 0) + poseLean;
  ctx.scale(face * size * (look?.sx ?? 1), size * (look?.sy ?? 1) * crouch);
  ctx.rotate(lean);
  const air = !p.onGround, rising = p.vy < 0;
  const s = p.stride, run = Math.abs(p.vx) > 20 && !air;
  const lash = atk ? Math.min(1, p.atk!.t / (total(atk) * pk)) : p.lashT > 0 ? p.lashT / S.main.dur : 0;
  const whipping = S.main.id === 'whip' && !!atk && !!ph;
  // (aiming the sling holds the wound-up pose until it is loosed)
  const shot = !lash && (p.slingHold ?? 0) >= SLING.aim.hold ? 0.2 : !lash && p.slingT < 0.25 ? p.slingT / 0.25 : 0;
  const stream = Math.min(1, Math.abs(p.vx) / S.runMax) + (air ? 0.4 : 0);
  const stout = form === 'knight' ? 1.15 : 1;
  // the leaf cloak, streaming back with speed (Little Sprig has only two seed leaves)
  if (form !== 'little') {
    const n = form === 'bloom' ? 6 : 4;
    // the leaves flutter on their own, and wilt as he weakens
    const droop = (1 - health) * 0.75;
    for (let i = 0; i < n; i++) leafShape(ctx, -2, -28 + i * 3, Math.PI + 0.4 + i * 0.2 - stream * 0.5 - droop + Math.sin(t * (6 + i * 1.3) + i * 2.1) * (0.05 * stream + 0.035), ((form === 'bloom' ? 17 : 14) - i * 2) * (1 - droop * 0.15));
  }
  // carried weapon on the back
  if (!lash && !drawn) carried(ctx, S.main.id);
  // legs
  const cl = p.y * 0.09;
  const legs: [number, number][] = p.climbing ? [[-4, -Math.max(0, Math.sin(cl)) * 8], [5, -Math.max(0, -Math.sin(cl)) * 8]] : p.swing ? [[-2, 0], [4, -2]] : air
    ? (rising ? [[-6, -6], [6, -3]] : [[-5, 0], [7, -2]])
    : run ? [[Math.sin(s * 6) * 9, -Math.max(0, Math.cos(s * 6)) * 4], [-Math.sin(s * 6) * 9, -Math.max(0, -Math.cos(s * 6)) * 4]]
      : [[-5, 0], [5, 0]];
  const hip = -16, segs: Seg[] = [];
  for (const [fx, fy] of legs) { const kx = fx * 0.5 + (fx > 0 ? 2 : -1), ky = hip * 0.5 + (air ? -2 : 0); segs.push({ x1: fx * 0.15, y1: hip, x2: kx, y2: ky, w: 3 * stout }, { x1: kx, y1: ky, x2: fx, y2: fy, w: 2.3 * stout }); }
  segs.push({ x1: 0, y1: hip + 1, x2: 0.5, y2: hip - 9, w: 8 * stout }, { x1: 0.5, y1: hip - 9, x2: 2, y2: hip - 16, w: 6 * stout });
  const back = run ? Math.sin(s * 6) * 5 : 0;
  // the back arm: down and swinging, or up with the other in triumph, reaching for the next rung, or flung back by a blow
  const bh = cheer > 0 ? { x: -12, y: -52 } : p.climbing ? { x: -1, y: -48 - Math.sin(cl) * 6 } : hurt ? { x: -15, y: -38 } : { x: -11 - back, y: -15 };
  const be = { x: (-4 + bh.x) / 2 - 3, y: (-28 + bh.y) / 2 + 1 };
  segs.push({ x1: -4, y1: -28, x2: be.x, y2: be.y, w: 2.4 }, { x1: be.x, y1: be.y, x2: bh.x, y2: bh.y, w: 1.8 });
  const hand = p.swing ? { x: 6, y: -52 } : whipping ? whipHand(atk!, ph!) : drawn > 0 ? { x: -6 - drawn * 4, y: -30 } : lash ? mainHand(S.main.id, lash)
    : shot ? (S.ranged.id === 'sling' ? (shot < 0.35 ? { x: 2, y: -48 } : { x: 15, y: -40 + shot * 8 }) : { x: 16, y: -33 })
    : p.climbing ? { x: 6, y: -48 + Math.sin(cl) * 6 } : hurt ? { x: 16, y: -42 } : casting ? { x: 11, y: -55 } : cheer > 0 ? { x: 12, y: -54 }
      : react === 'whoa' ? { x: -2, y: -50 } : react === 'proud' ? { x: 7, y: -19 } : react === 'ready' ? { x: 15, y: -31 }
      : air ? { x: 12, y: -34 } : { x: 12, y: -22 + (run ? -back * 0.4 : 0) };
  segs.push({ x1: 4, y1: -28, x2: (4 + hand.x) / 2 + 2, y2: (hand.y - 28) / 2 - 2, w: 2.4 }, { x1: (4 + hand.x) / 2 + 2, y1: (hand.y - 28) / 2 - 2, x2: hand.x, y2: hand.y, w: 1.8 });
  limbs(ctx, segs, R, true);
  whorl(ctx, 1.5, hip - 6, 1.6, R, 0.35);
  if (S.armour.id !== 'none') armourInk(ctx, S.armour.id, stout);
  // a glow about him just after a spell
  if (S.spell && p.spellT < 0.35) { const g = ctx.createRadialGradient(2, -30, 2, 2, -30, 30); g.addColorStop(0, `rgba(250,220,140,${0.55 * (1 - p.spellT / 0.35)})`); g.addColorStop(1, 'rgba(250,220,140,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(2, -30, 30, 0, Math.PI * 2); ctx.fill(); }
  // the Knight's woven bramble shield on the back arm
  if (form === 'knight') brambleShield(ctx, -11 - back, -19, 7);
  // the Scout's seed satchel
  if (form === 'scout') {
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-3, -31); ctx.lineTo(-8, -16); ctx.stroke();
    const bag = () => { ctx.beginPath(); ctx.moveTo(-13, -19); ctx.lineTo(-4, -19); ctx.quadraticCurveTo(-3, -11, -8, -10); ctx.quadraticCurveTo(-14, -11, -13, -19); ctx.closePath(); };
    ctx.fillStyle = BARK; bag(); ctx.fill(); ctx.lineWidth = 0.9; bag(); ctx.stroke();
  }
  // scarf: as cloth in the air (his own, in play), or the original drawn flutter
  if (form !== 'little' && look && !overlays.perf && overlays.style?.cloth !== 'classic') {
    ctx.strokeStyle = RED; ctx.lineCap = 'round'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-3, -31); ctx.lineTo(6, -30); ctx.stroke();
    const sxk = face * size * (look.sx ?? 1), syk = size * (look.sy ?? 1) * crouch, cs = Math.cos(lean), sn = Math.sin(lean);
    const pinX = x + (-3 * cs + 31 * sn) * sxk, pinY = y + hop + (-3 * sn - 31 * cs) * syk;
    let c = cloths.get(p);
    if (!c) { c = newCloth(pinX, pinY); cloths.set(p, c); }
    const dt = c.last < 0 ? 0 : Math.max(0, Math.min(0.05, t - c.last)); c.last = t;
    clothStep(c, pinX, pinY, dt, t, -face);
    const local = c.pts.map((q) => { const ux = (q.x - x) / sxk, uy = (q.y - y - hop) / syk; return { x: ux * cs + uy * sn, y: -ux * sn + uy * cs }; });
    const worn = overlays.style?.scarf && overlays.style.scarf !== 'none' ? SCARF[overlays.style.scarf] : RED;
    scarfTail(ctx, local, worn);
  } else if (form !== 'little') {
    ctx.strokeStyle = RED; ctx.lineCap = 'round'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-3, -31); ctx.lineTo(6, -30); ctx.stroke();
    const flap = Math.sin(t * 10) * 2 * (0.3 + stream);
    ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-3, -31); ctx.bezierCurveTo(-9, -30 + flap, -13 - stream * 4, -26 - stream * 3, -18 - stream * 6, -28 - stream * 4 + flap); ctx.stroke();
  }
  headFor(ctx, form, R, (1 - health) * 0.75, t);
  // blinking now and then, shut tight asleep, half-shut when he is worn out
  const ex = form === 'little' ? 3 : 7, ey = form === 'little' ? -37 : -36.5, er = form === 'little' ? 3 : 2.6;
  const blinking = look?.asleep || (t + p.x * 0.001) % 3.7 < 0.11;
  if (blinking || weak) {
    ctx.fillStyle = form === 'little' ? PAPER : '#e8d6b4';
    if (blinking) { ctx.beginPath(); ctx.arc(ex, ey, er + 0.6, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(ex, ey, er + 0.6, Math.PI, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(ex - er, ey + (blinking ? 0 : -0.3)); ctx.quadraticCurveTo(ex, ey + (blinking ? 1.6 : 0.8), ex + er, ey); ctx.stroke();
  }
  // weapons in use
  if (shot) rangedInHand(ctx, S.ranged.id, hand, shot);
  if (whipping) whipArc(ctx, hand, atk!, ph!, R, S.main.reach / 1.05, p.atk!.draw);
  else if (lash) mainInUse(ctx, S, hand, lash, R);
  else if (drawn > 0) drawnWhip(ctx, hand, drawn, t);
  if (p.bark) barkShell(ctx, p.bark, t);
  ctx.restore();
}

/**
 * Living blades along the top of the ground in view: they part around Sprig and are thrown flat by blows, then spring
 * back (see stir.ts). A sparse row over the painted turf, in the level's ink.
 */
function liveGrass(ctx: C, w: World, camX: number, stir: Stir, life: number) {
  const GAP = 13, tone = grassTone(w.theme), me = w.player;
  ctx.save(); ctx.lineJoin = 'round'; ctx.fillStyle = tone.lit; ctx.strokeStyle = tone.ink; ctx.lineWidth = 0.5; ctx.beginPath();
  for (const s of w.solids) {
    if (s.kind !== 'ground' || s.y > 2000 || s.x > camX + SEE.w + 40 || s.x + s.w < camX - 40) continue;
    const x0 = Math.max(s.x + 6, Math.floor((camX - 40) / GAP) * GAP), x1 = Math.min(s.x + s.w - 6, camX + SEE.w + 40);
    for (let x = Math.ceil(x0 / GAP) * GAP; x < x1; x += GAP) {
      const hsh = Math.abs(Math.sin(x * 12.9898 + s.y * 78.233) * 43758.5453) % 1;
      if (hsh < 0.25) continue; // gaps, so it reads as tufts
      const bx = x + (hsh - 0.5) * 8, h = 7 + hsh * 7, b = life ? stir.bendAt(bx, s.y, me) : 0, lean = (hsh - 0.5) * 3;
      // a pair of tapered blades, fanned a little, bent together
      const hh = h - Math.abs(b) * 0.35;
      blade(ctx, bx - 1.2, s.y + 1, hh, lean + b - 0.8, 3.6); blade(ctx, bx + 1.4, s.y + 1, hh * 0.75, lean + b + 1.4, 3.2);
    }
  }
  ctx.fill(); ctx.globalAlpha = 0.6; ctx.stroke(); ctx.restore();
}

/** The way on: a bobbing gold-edged arrow with the chapter's name, over the exit or the Waystone. */
function goToMark(ctx: C, g: NonNullable<typeof overlays.goTo>, t: number) {
  const bob = Math.sin(t * 3) * 5, x = g.x, y = g.y + bob;
  ctx.save(); ctx.lineJoin = 'round';
  ctx.font = 'italic 600 15px Palatino, Georgia, serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(239,228,204,0.95)'; ctx.strokeText(g.text, x, y - 26);
  ctx.fillStyle = INK; ctx.fillText(g.text, x, y - 26);
  ctx.translate(x, y);
  if (g.dir) ctx.rotate(g.dir < 0 ? Math.PI / 2 : -Math.PI / 2);
  ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(9, -8); ctx.lineTo(9, 2); ctx.lineTo(15, 2); ctx.lineTo(0, 16); ctx.lineTo(-15, 2); ctx.lineTo(-9, 2); ctx.closePath();
  ctx.fillStyle = GOLD; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
}

/** The scarf's tail as cloth: a ribbon thinning to a frayed end, through the cloth's points (in his own space). */
function scarfTail(ctx: C, pts: { x: number; y: number }[], colour: string) {
  ctx.save(); ctx.strokeStyle = colour; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 1; i < pts.length; i++) {
    ctx.lineWidth = 1.7 - (i / pts.length) * 0.9;
    ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
    const m = i + 1 < pts.length ? { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 } : pts[i];
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, m.x, m.y); ctx.stroke();
  }
  // a frayed end: two short threads
  const a = pts[pts.length - 2], b = pts[pts.length - 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
  ctx.lineWidth = 0.6; ctx.beginPath();
  for (const s of [-1, 1]) { ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + (dx / d) * 3 - (dy / d) * s * 1.4, b.y + (dy / d) * 3 + (dx / d) * s * 1.4); }
  ctx.stroke(); ctx.restore();
}
/** Each Sprig's scarf cloth (the one in play; ghosts and portraits keep the drawn one). */
const cloths = new WeakMap<Player, Cloth>();

/** Armour over Sprig's middle: a moss cloak on the shoulders, a bark breastplate, or heartwood plate. */
function armourInk(ctx: C, id: ArmourId, k: number) {
  ctx.save(); ctx.scale(k, 1);
  if (id === 'moss') {
    const cloak = () => { ctx.beginPath(); ctx.moveTo(-7, -32); ctx.quadraticCurveTo(1, -35, 8, -31); ctx.quadraticCurveTo(7, -25, 4, -22); ctx.quadraticCurveTo(-1, -21, -9, -19); ctx.quadraticCurveTo(-10, -26, -7, -32); ctx.closePath(); };
    ctx.fillStyle = '#9aa777'; cloak(); ctx.fill(); hatch(ctx, cloak, [-10, -35, 19, 16], 1.1, 1.4, 0.35, INK2);
    ctx.strokeStyle = INK; ctx.lineWidth = 0.9; cloak(); ctx.stroke();
    ctx.lineWidth = 0.6; for (const x of [-6, -2, 2]) { ctx.beginPath(); ctx.moveTo(x, -21); ctx.lineTo(x - 1, -18); ctx.stroke(); }
  } else {
    const heavy = id === 'heartwood';
    const plate = () => { ctx.beginPath(); ctx.moveTo(-5, -31); ctx.lineTo(6, -31); ctx.quadraticCurveTo(8, -24, 5, heavy ? -16 : -18); ctx.lineTo(-4, heavy ? -16 : -18); ctx.quadraticCurveTo(-7, -24, -5, -31); ctx.closePath(); };
    ctx.fillStyle = heavy ? '#a98a5e' : BARK; plate(); ctx.fill();
    ctx.save(); plate(); ctx.clip(); ctx.strokeStyle = INK; ctx.lineWidth = 0.5;
    if (heavy) { for (let r = 3; r < 16; r += 2.5) { ctx.beginPath(); ctx.ellipse(0.5, -16, r, r * 0.8, 0, Math.PI, Math.PI * 2); ctx.stroke(); } }
    else for (let yy = -31; yy < -17; yy += 2.6) for (let xx = -6; xx < 8; xx += 3) { ctx.beginPath(); ctx.arc(xx + (Math.round(yy) % 2 ? 1.5 : 0), yy, 1.4, 0, Math.PI); ctx.stroke(); }
    ctx.restore(); ctx.strokeStyle = INK; ctx.lineWidth = 1; plate(); ctx.stroke();
    if (heavy) { const pad = () => { ctx.beginPath(); ctx.ellipse(-4, -30, 5, 3.2, -0.3, 0, Math.PI * 2); }; ctx.fillStyle = '#a98a5e'; pad(); ctx.fill(); ctx.stroke(); ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(1, -24, 1.5, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

/** A spell going off: a ring of healing light, a whirl of leaves flung outward, or thorns bursting up from the ground. */
function castInk(ctx: C, c: Cast) {
  const k = c.t / 0.8, a = Math.max(0, 1 - k);
  ctx.save();
  if (c.kind === 'mend') {
    ctx.globalAlpha = a; ctx.strokeStyle = '#6b8a3a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(c.x, c.y - 4, 18 + k * 20, 5 + k * 5, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 7; i++) { const x = c.x + Math.sin(i * 2.4) * 16, y = c.y - 10 - k * 60 - (i % 3) * 10; ctx.fillStyle = i % 2 ? GOLD : '#9dbb5a'; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill(); }
  } else if (c.kind === 'gust') {
    ctx.globalAlpha = a;
    const r = 20 + k * c.r;
    ctx.strokeStyle = INK2; ctx.lineWidth = 1; ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.ellipse(c.x, c.y - 26, r, r * 0.45, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 14; i++) { const an = i / 14 * Math.PI * 2 + k * 4; leafShape(ctx, c.x + Math.cos(an) * r, c.y - 26 + Math.sin(an) * r * 0.45, an + Math.PI / 2, 10); }
  } else if (c.kind === 'thornbloom') {
    const up = k < 0.3 ? k / 0.3 : Math.max(0, 1 - (k - 0.3) / 0.7);
    for (let i = -6; i <= 6; i++) {
      if (i === 0) continue;
      const x = c.x + i * (c.r / 6.5), h = (26 + (Math.abs(i * 37) % 17)) * up * (1 - Math.abs(i) / 9);
      if (h < 1) continue;
      const lean = i * 0.03;
      ctx.fillStyle = '#7d5a3a'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - 5, c.y); ctx.lineTo(x + lean * h, c.y - h); ctx.lineTo(x + 5, c.y); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + lean * h * 0.5, c.y - h * 0.5); ctx.lineTo(x + lean * h * 0.5 + (i > 0 ? 6 : -6), c.y - h * 0.62); ctx.stroke();
    }
    ctx.globalAlpha = a * 0.5; ctx.fillStyle = RED; ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r * up, 4, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function headFor(ctx: C, form: Form, R: () => number, droop = 0, t = 0) {
  if (form === 'little') {
    // his two seed leaves: perky when well, hanging when hurt, each on its own little flutter
    leafShape(ctx, -1, -29, Math.PI + 0.5 - droop * 1.1 + Math.sin(t * 5.3) * 0.04, 9); leafShape(ctx, 2, -29, -0.5 + droop * 1.1 + Math.sin(t * 4.1 + 1) * 0.04, 9);
    const bud = () => { ctx.beginPath(); ctx.moveTo(-5, -30); ctx.bezierCurveTo(-7, -40, -1, -46, 1, -48); ctx.bezierCurveTo(3, -46, 9, -40, 7, -30); ctx.closePath(); };
    ctx.fillStyle = PAPER; bud(); ctx.fill(); hatch(ctx, bud, [-7, -48, 16, 18], 0.4, 1.3, 0.35, INK2);
    ctx.strokeStyle = INK; ctx.lineWidth = 0.9; bud(); ctx.stroke();
    ctx.lineWidth = 0.5; ctx.beginPath(); for (let i = 0; i < 5; i++) { ctx.moveTo(1, -48); ctx.lineTo(-1 + i, -52 - (i % 2) * 1.5); } ctx.stroke();
    eye(ctx, 3, -37, 3, 0.4);
    return;
  }
  proteaHead(ctx, 4, -37, 1.5, R);
  if (form === 'bloom') for (let i = 0; i < 11; i++) { const a = -Math.PI + 0.15 + (i / 10) * (Math.PI - 0.3); leafShape(ctx, 6 + Math.cos(a) * 4, -40 + Math.sin(a) * 4, a, 9 + Math.sin((i / 10) * Math.PI) * 4); }
  eye(ctx, 7, -36.5, form === 'bloom' ? 2.4 : 2.6, 0.45);
  if (form === 'scout') {
    const hood = () => { ctx.beginPath(); ctx.moveTo(12, -38); ctx.bezierCurveTo(10, -54, -10, -56, -12, -40); ctx.bezierCurveTo(-13, -30, -8, -22, -4, -20); ctx.bezierCurveTo(-7, -28, -6, -38, 0, -44); ctx.bezierCurveTo(6, -46, 10, -44, 12, -38); ctx.closePath(); };
    ctx.fillStyle = '#d6c39f'; hood(); ctx.fill(); hatch(ctx, hood, [-14, -56, 28, 36], 0.4, 1.3, 0.35, INK2);
    ctx.strokeStyle = INK; ctx.lineWidth = 1; hood(); ctx.stroke();
  }
  if (form === 'knight') {
    const cap = () => { ctx.beginPath(); ctx.moveTo(-3, -40); ctx.quadraticCurveTo(-2, -49, 6, -49); ctx.quadraticCurveTo(14, -48, 13, -40); ctx.closePath(); };
    ctx.fillStyle = BARK; cap(); ctx.fill(); ctx.save(); cap(); ctx.clip(); ctx.strokeStyle = INK; ctx.lineWidth = 0.5;
    for (let yy = -49; yy < -39; yy += 2) for (let xx = -4; xx < 14; xx += 2.4) { ctx.beginPath(); ctx.arc(xx + (yy % 4 ? 1.2 : 0), yy, 1.1, 0, Math.PI); ctx.stroke(); }
    ctx.restore(); ctx.strokeStyle = INK; ctx.lineWidth = 1; cap(); ctx.stroke();
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(5, -49); ctx.lineTo(6, -53); ctx.stroke();
  }
}
function brambleShield(ctx: C, sx: number, sy: number, sr: number) {
  const disc = () => { ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); };
  ctx.fillStyle = PAPER; disc(); ctx.fill();
  ctx.save(); disc(); ctx.clip(); ctx.strokeStyle = INK; ctx.lineWidth = 1;
  for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(sx - sr, sy + k * 2.3); ctx.bezierCurveTo(sx - 3, sy + k * 2.3 - 2, sx + 3, sy + k * 2.3 + 2, sx + sr, sy + k * 2.3); ctx.stroke(); }
  ctx.restore(); ctx.strokeStyle = INK; ctx.lineWidth = 1.3; disc(); ctx.stroke();
  ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(sx, sy, 1.7, 0, Math.PI * 2); ctx.fill();
}
function leafShape(ctx: C, x: number, y: number, a: number, L: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const p = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.5, -5, L, 0); ctx.quadraticCurveTo(L * 0.5, 4, 0, 0); };
  ctx.fillStyle = PAPER; p(); ctx.fill(); hatch(ctx, p, [0, -5, L, 9], 0.7, 1.3, 0.3, INK2);
  ctx.strokeStyle = INK; ctx.lineWidth = 0.7; p(); ctx.stroke();
  ctx.restore();
}
function shaft(ctx: C, x0: number, y0: number, x1: number, y1: number, w = 1.6) {
  ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = w + 1.1; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = BARK; ctx.lineWidth = w; ctx.stroke();
}

// ── close weapons ──
/** Where the striking hand is through a swing (k from 0 to 1). */
function mainHand(id: MainId, k: number): { x: number; y: number } {
  if (id === 'pike') return { x: 6 + Math.min(1, k * 3) * 10, y: -28 };
  if (id === 'hammer' || id === 'mace') { const a = -2.3 + Math.min(1, k * 1.8) * 2.8; return { x: 6 + Math.cos(a) * 12, y: -34 + Math.sin(a) * 10 }; }
  return k < 0.25 ? { x: -2, y: -42 } : { x: 14, y: -30 };
}
/** The close weapon on Sprig's back while it is not being swung. */
function carried(ctx: C, id: MainId) {
  if (id === 'whip') {
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(-4, -18, 4, 2.4, 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = BARK; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(-4, -18, 3, 1.6, 0.3, 0, Math.PI * 2); ctx.stroke();
    return;
  }
  if (id === 'pike') { shaft(ctx, -14, -6, 6, -52, 1.4); thornHead(ctx, 6, -52, Math.atan2(-46, 20)); return; }
  if (id === 'hammer') { shaft(ctx, -10, -12, 2, -40, 1.6); acornHead(ctx, 2, -40, Math.atan2(-28, 12), 0.8); return; }
  shaft(ctx, -12, -6, 4, -56, 1.6); coneHead(ctx, 4, -56, Math.atan2(-50, 16), 0.8);
}
function mainInUse(ctx: C, S: Stats, hand: { x: number; y: number }, k: number, R: () => number) {
  const id = S.main.id;
  if (id === 'whip') { whip(ctx, hand, k, R, S.main.reach / 1.05); return; }
  if (id === 'pike') {
    const out = Math.min(1, k * 3) * (k < 0.75 ? 1 : 1 - (k - 0.75) * 3);
    const tip = hand.x + 22 + out * (S.main.reach - 40);
    shaft(ctx, hand.x - 20, hand.y + 1, tip, hand.y - 1, 1.5); thornHead(ctx, tip, hand.y - 1, 0);
    if (out > 0.7) { ctx.strokeStyle = 'rgba(58,34,18,0.5)'; ctx.lineWidth = 0.7; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(tip - 30, hand.y - 6 + i * 5); ctx.lineTo(tip - 10, hand.y - 6 + i * 5); ctx.stroke(); } }
    return;
  }
  // hammer and mace: an overhead swing that comes down in front
  const a = -2.3 + Math.min(1, k * 1.8) * 2.8, L = id === 'mace' ? 40 : 26;
  const hx = hand.x + Math.cos(a) * L, hy = hand.y + Math.sin(a) * L;
  ctx.save(); ctx.strokeStyle = 'rgba(58,34,18,0.4)'; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
  ctx.beginPath(); ctx.arc(hand.x, hand.y, L, -2.3, a); ctx.stroke(); ctx.restore();
  shaft(ctx, hand.x - Math.cos(a) * 6, hand.y - Math.sin(a) * 6, hx, hy, 1.8);
  if (id === 'mace') coneHead(ctx, hx, hy, a, 1.1); else acornHead(ctx, hx, hy, a, 1.1);
  if (k > 0.5 && k < 0.8) { ctx.strokeStyle = INK; ctx.lineWidth = 0.8; for (let i = 0; i < 6; i++) { const b = i * 1.05; ctx.beginPath(); ctx.moveTo(hx + Math.cos(b) * 8, hy + Math.sin(b) * 8); ctx.lineTo(hx + Math.cos(b) * 13, hy + Math.sin(b) * 13); ctx.stroke(); } }
}
function thornHead(ctx: C, x: number, y: number, a: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const th = () => { ctx.beginPath(); ctx.moveTo(0, -2.2); ctx.quadraticCurveTo(7, -1.4, 12, 0); ctx.quadraticCurveTo(7, 1.4, 0, 2.2); ctx.closePath(); };
  ctx.fillStyle = '#d8c7a8'; th(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.9; th(); ctx.stroke();
  ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.quadraticCurveTo(-8, 4, -12, 5); ctx.lineTo(-9, 1.5); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function acornHead(ctx: C, x: number, y: number, a: number, k: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); ctx.scale(k, k);
  const nut = () => { ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-7, 9, 0, 11); ctx.quadraticCurveTo(7, 9, 6, 0); ctx.closePath(); };
  ctx.fillStyle = PAPER; nut(); ctx.fill(); hatch(ctx, nut, [-7, 0, 14, 11], 0.9, 1.4, 0.35, INK2); ctx.strokeStyle = INK; ctx.lineWidth = 1; nut(); ctx.stroke();
  ctx.fillStyle = BARK; ctx.beginPath(); ctx.moveTo(-7.5, 0.5); ctx.quadraticCurveTo(-7, -6, 0, -6.5); ctx.quadraticCurveTo(7, -6, 7.5, 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function coneHead(ctx: C, x: number, y: number, a: number, k: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); ctx.scale(k, k);
  const cone = () => { ctx.beginPath(); ctx.ellipse(0, -6, 4.6, 7, 0, 0, Math.PI * 2); };
  ctx.fillStyle = PAPER; cone(); ctx.fill(); ctx.save(); cone(); ctx.clip(); ctx.strokeStyle = INK; ctx.lineWidth = 0.4;
  for (let d = -16; d < 10; d += 2) { ctx.beginPath(); ctx.moveTo(-6, d - 4); ctx.lineTo(6, d + 4); ctx.moveTo(-6, d + 4); ctx.lineTo(6, d - 4); ctx.stroke(); }
  ctx.restore(); ctx.strokeStyle = INK; ctx.lineWidth = 0.9; cone(); ctx.stroke();
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const b = (i / 10) * Math.PI * 2; ctx.moveTo(Math.cos(b) * 4.6, -6 + Math.sin(b) * 7); ctx.lineTo(Math.cos(b) * 7.4, -6 + Math.sin(b) * 9.6); } ctx.stroke();
  ctx.restore();
}

// ── ranged weapons ──
function rangedInHand(ctx: C, id: RangedId, hand: { x: number; y: number }, k: number) {
  if (id === 'sling') { slingCords(ctx, hand, k); return; }
  if (id === 'slingshot') {
    ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(hand.x, hand.y + 5); ctx.lineTo(hand.x, hand.y); ctx.lineTo(hand.x + 2, hand.y - 7); ctx.moveTo(hand.x, hand.y); ctx.lineTo(hand.x + 5, hand.y - 6); ctx.stroke();
    ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(hand.x + 2, hand.y - 7); ctx.lineTo(hand.x - 5 + k * 8, hand.y - 4); ctx.lineTo(hand.x + 5, hand.y - 6); ctx.stroke();
    return;
  }
  if (id === 'blowpipe') {
    ctx.lineCap = 'butt'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(6, -36); ctx.lineTo(34, -37); ctx.stroke();
    ctx.strokeStyle = '#d8c7a8'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = INK; for (const xx of [14, 22, 30]) ctx.fillRect(xx, -38.5, 0.9, 3);
    return;
  }
  if (id === 'bow') {
    const draw = k < 0.4 ? k / 0.4 : 1 - (k - 0.4);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(hand.x - 1, hand.y - 18); ctx.quadraticCurveTo(hand.x + 10, hand.y, hand.x - 1, hand.y + 18); ctx.stroke();
    ctx.strokeStyle = BARK; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(hand.x - 1, hand.y - 18); ctx.lineTo(hand.x - 1 - draw * 10, hand.y); ctx.lineTo(hand.x - 1, hand.y + 18); ctx.stroke();
    return;
  }
  // boomerang: the empty throwing hand, and a curl of motion
  ctx.strokeStyle = 'rgba(58,34,18,0.5)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(hand.x, hand.y, 9, -1.8, 0.4); ctx.stroke();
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
/** A shot in flight: seed, berry, dart, boomerang or arrow. */
export function shotInk(ctx: C, kind: RangedId, x: number, y: number, vx: number, vy: number, spin: number) {
  const sp = Math.hypot(vx, vy) || 1, a = Math.atan2(vy, vx);
  ctx.strokeStyle = 'rgba(58,34,18,0.45)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
  if (kind !== 'boomerang') for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x - (vx / sp) * (6 + i * 5), y - (vy / sp) * (6 + i * 5) + (i - 2) * 1.5); ctx.lineTo(x - (vx / sp) * (10 + i * 5), y - (vy / sp) * (10 + i * 5) + (i - 2) * 1.5); ctx.stroke(); }
  ctx.save(); ctx.translate(x, y);
  if (kind === 'sling') {
    ctx.rotate(spin); ctx.fillStyle = '#4a3020'; ctx.beginPath(); ctx.ellipse(0, 0, 4.2, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.strokeStyle = 'rgba(244,236,220,0.75)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-2.4, -0.6); ctx.quadraticCurveTo(0, -2, 2.4, -0.6); ctx.stroke();
  } else if (kind === 'slingshot') {
    ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(-1, -1, 0.9, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'blowpipe' || kind === 'bow') {
    ctx.rotate(a); const L = kind === 'bow' ? 20 : 12;
    ctx.strokeStyle = INK; ctx.lineWidth = kind === 'bow' ? 1.2 : 0.8; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(L * 0.4, 0); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(L * 0.4 + 5, 0); ctx.lineTo(L * 0.4, -2); ctx.lineTo(L * 0.4, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = kind === 'bow' ? RED : PAPER; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(-L + 5, -3); ctx.lineTo(-L + 3, 0); ctx.lineTo(-L + 5, 3); ctx.closePath(); ctx.fill(); ctx.lineWidth = 0.5; ctx.stroke();
  } else {
    ctx.rotate(spin * 1.4);
    const b = () => { ctx.beginPath(); ctx.moveTo(-9, 4); ctx.quadraticCurveTo(-4, -4, 0, -5); ctx.quadraticCurveTo(4, -4, 9, 4); ctx.quadraticCurveTo(4, -1, 0, -2); ctx.quadraticCurveTo(-4, -1, -9, 4); ctx.closePath(); };
    ctx.fillStyle = PAPER; b(); ctx.fill(); hatch(ctx, b, [-9, -5, 18, 10], 0.3, 1.1, 0.3, INK2); ctx.strokeStyle = INK; ctx.lineWidth = 0.9; b(); ctx.stroke();
  }
  ctx.restore();
}

/** How far the body leans for each attack, through its wind-up, swing and follow-through. */
function attackLean(A: AttackDef, ph: { wind: number; sw: number; rec: number }): number {
  const swing = ph.sw > 0 ? 1 - ph.rec : ph.wind * 0.4;
  switch (A.id) {
    case 'lash3': return ph.sw > 0 ? 0.3 * (1 - ph.rec) : -0.25 * ph.wind;
    case 'lash2': return 0.16 * swing;
    case 'rise': case 'sky': return -0.22 * swing;
    case 'sweep': return 0.3 * swing;
    case 'retreat': return -0.24 * swing;
    case 'pierce': return 0.22 * swing;
    case 'plunge': return 0.35;
    default: return 0.1 * swing;
  }
}
/** The whip hand: drawn back over the shoulder in the wind-up, thrown along the line of the swing. */
function whipHand(A: AttackDef, ph: { wind: number; sw: number; rec: number }): { x: number; y: number } {
  const [a0, a1] = A.arc, e = 1 - Math.pow(1 - ph.sw, 3);
  const ang = ph.sw > 0 ? a0 + (a1 - a0) * e : a0 - 0.35 * ph.wind;
  return { x: 4 + Math.cos(ang) * 13, y: -30 + Math.sin(ang) * 11 };
}
/**
 * The Root Whip in an attack: its tip sweeps from one angle to another (each attack its own), the lash trailing behind
 * the sweep and snapping straight at the end, with a fading brush-trail of where the tip has just been.
 */
function whipArc(ctx: C, hand: { x: number; y: number }, A: AttackDef, ph: { wind: number; sw: number; rec: number }, R: () => number, reach: number, draw: number) {
  const [a0, a1, len] = A.arc, ease = (u: number) => 1 - Math.pow(1 - u, 3);
  const full = reach * (A.id === 'pierce' ? pierceAt(draw).reach / 1.05 : len);
  const angAt = (u: number) => a0 + (a1 - a0) * ease(u);
  let ang: number, L: number;
  if (ph.sw <= 0) { ang = a0 - 0.35 * ph.wind; L = full * 0.3; } // coiled back
  else if (ph.sw < 1) { ang = angAt(ph.sw); L = full * (0.35 + 0.65 * Math.min(1, ph.sw * 1.7)); } // cracking out
  else { ang = a1 + (a1 - a0) * 0.06 * Math.sin(ph.rec * 9) * (1 - ph.rec); L = full * (1 - ph.rec * 0.55); } // the follow-through settles
  const tip = { x: hand.x + Math.cos(ang) * L, y: hand.y + Math.sin(ang) * L };
  // the lash lags behind the way it is sweeping, then pulls straight
  const lag = ph.sw > 0 && ph.sw < 1 ? -(a1 - a0) * 0.45 * (1 - ph.sw) : ph.sw <= 0 ? 0.6 : 0.1 * (1 - ph.rec);
  const mid = { x: hand.x + Math.cos(ang + lag) * L * 0.55, y: hand.y + Math.sin(ang + lag) * L * 0.55 - (A.id === 'pierce' ? 0 : 6) };
  // the trail: where the tip was a moment ago, as fading dry-brush arcs
  if (ph.sw > 0 && ph.sw < 1 && Math.abs(a1 - a0) > 0.2) {
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const u0 = Math.max(0, ph.sw - 0.45 + i * 0.1), u1 = ph.sw;
      ctx.strokeStyle = `rgba(58,34,18,${0.12 + i * 0.08})`; ctx.lineWidth = 5 - i * 1.5;
      ctx.beginPath();
      for (let j = 0; j <= 8; j++) { const u = u0 + (u1 - u0) * (j / 8), aa = angAt(u), r = full * (0.94 - i * 0.04); const px = hand.x + Math.cos(aa) * r, py = hand.y + Math.sin(aa) * r; if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.stroke();
    }
    ctx.restore();
  }
  const N = 22, at = (u: number) => [(1 - u) * (1 - u) * hand.x + 2 * u * (1 - u) * mid.x + u * u * tip.x, (1 - u) * (1 - u) * hand.y + 2 * u * (1 - u) * mid.y + u * u * tip.y];
  ctx.lineCap = 'round';
  const thick = A.weight === 2 ? 1.25 : 1;
  for (const [col, extra] of [[INK, 1], [BARK, 0]] as [string, number][]) {
    ctx.strokeStyle = col;
    for (let i = 0; i < N; i++) { const [a, b] = at(i / N), [c, d] = at((i + 1) / N); ctx.lineWidth = Math.max(0.4, 2.6 * thick * (1 - i / N)) + extra; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
  }
  // the crack at the tip as the swing lands, and thorns along a heavy lash
  if (ph.sw >= 0.6 && ph.rec < 0.25) {
    ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
    const n = A.weight === 2 ? 9 : 6, r1 = A.weight === 2 ? 11 : 7;
    for (let i = 0; i < n; i++) { const a = i * (6.28 / n) + R(); ctx.beginPath(); ctx.moveTo(tip.x + Math.cos(a) * 3, tip.y + Math.sin(a) * 3); ctx.lineTo(tip.x + Math.cos(a) * r1, tip.y + Math.sin(a) * r1); ctx.stroke(); }
  }
  if (A.weight >= 1 && ph.sw > 0) {
    ctx.fillStyle = INK;
    for (let i = 3; i < 9; i++) { const [a, b] = at(i / 10), [c, d] = at(i / 10 + 0.02); const nx = -(d - b), ny = c - a, m = Math.hypot(nx, ny) || 1; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a + nx / m * 4, b + ny / m * 4); ctx.lineTo(c, d); ctx.closePath(); ctx.fill(); }
  }
}
/** Holding the attack: the whip wound back in loops, tighter and brighter as the draw fills. */
function drawnWhip(ctx: C, hand: { x: number; y: number }, d: number, t: number) {
  ctx.save(); ctx.strokeStyle = INK; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const r = 9 - i * 2 - d * 2, cx = hand.x - 6 - i * 2, cy = hand.y - 4 + i;
    ctx.lineWidth = 1.6 - i * 0.3; ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.6, 0.3 + t * (2 + d * 6), 0, Math.PI * 1.7); ctx.stroke();
  }
  if (d >= 1) {
    // fully drawn: a gold glint at the hand
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + t * 3; ctx.beginPath(); ctx.moveTo(hand.x + Math.cos(a) * 3, hand.y + Math.sin(a) * 3); ctx.lineTo(hand.x + Math.cos(a) * 8, hand.y + Math.sin(a) * 8); ctx.stroke(); }
  }
  ctx.restore();
}
/** Washes of ink where he was a moment ago in a dash: his outline, fading behind him. */
function dashGhosts(ctx: C, p: Player, S: Stats) {
  const d = p.dash!, k = Math.min(1, d.t / 0.16), h = S.body.h * 1.2;
  ctx.save();
  for (let i = 1; i <= 3; i++) {
    const gx = p.x + p.w / 2 - d.dir * i * 15 * (0.4 + k), gy = p.y + p.h;
    ctx.globalAlpha = 0.22 / i;
    ctx.fillStyle = '#5b4a3a';
    ctx.beginPath(); ctx.ellipse(gx, gy - h * 0.45, 8, h * 0.38, d.dir * 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx + d.dir * 4, gy - h * 0.82, 9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** The whip from the hand: wound back over the head, then cracking out to its full reach. */
function whip(ctx: C, hand: { x: number; y: number }, k: number, R: () => number, reach: number) {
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

/** A small picture of a piece of gear, for the shop (centred at 0,0, about 40 px tall). */
export function gearIcon(ctx: C, slot: Slot, id: string) {
  ctx.save();
  if (slot === 'armour') {
    if (id !== 'none') { ctx.translate(-1, 50); ctx.scale(2, 2); armourInk(ctx, id as ArmourId, 1); }
  } else if (slot === 'spell') {
    if (id !== 'none') spellIcon(ctx, id as SpellId, 1.35);
  } else if (slot === 'main') {
    if (id === 'whip') { ctx.translate(-14, 14); whip(ctx, { x: 0, y: 0 }, 0.6, rng(2), 30); }
    else if (id === 'pike') { shaft(ctx, -18, 16, 12, -12, 1.4); thornHead(ctx, 12, -12, Math.atan2(-28, 30)); }
    else if (id === 'hammer') { shaft(ctx, -10, 18, 4, -6, 1.8); acornHead(ctx, 4, -6, Math.atan2(-24, 14), 1); }
    else { shaft(ctx, -10, 20, 4, -8, 1.8); coneHead(ctx, 4, -8, Math.atan2(-28, 14), 1); }
  } else if (slot === 'ranged') {
    if (id === 'sling') { slingCords(ctx, { x: -6, y: 0 }, 0.2); shotInk(ctx, 'sling', 12, -6, 1, 0, 0.4); }
    else if (id === 'slingshot') { ctx.scale(1.6, 1.6); rangedInHand(ctx, 'slingshot', { x: 0, y: 6 }, 0.3); }
    else if (id === 'blowpipe') { ctx.translate(-20, 37); rangedInHand(ctx, 'blowpipe', { x: 0, y: 0 }, 0); }
    else if (id === 'bow') { rangedInHand(ctx, 'bow', { x: -2, y: 0 }, 0.4); shotInk(ctx, 'bow', 2, 0, 1, 0, 0); }
    else { ctx.scale(1.6, 1.6); shotInk(ctx, 'boomerang', 0, 0, 0, 0, 0); }
  } else {
    if (id === 'feather') { ctx.rotate(-0.6); leafShape(ctx, -12, 0, 0, 26); }
    else if (id === 'acorn') { acornHead(ctx, 0, -4, -Math.PI / 2, 1.4); }
    else if (id === 'protea') { proteaHead(ctx, 0, 10, 1.6, rng(4)); }
    else if (id === 'quill') {
      // a long hadeda flight feather: grey-brown, with the bronze-green gloss along its vane
      ctx.rotate(-0.75);
      const vane = () => { ctx.beginPath(); ctx.moveTo(-20, 0); ctx.quadraticCurveTo(-4, -8, 18, -3); ctx.quadraticCurveTo(22, 0, 18, 2); ctx.quadraticCurveTo(-2, 6, -16, 2); ctx.closePath(); };
      ctx.fillStyle = '#7a7062'; vane(); ctx.fill();
      ctx.save(); vane(); ctx.clip(); ctx.fillStyle = 'rgba(108,132,84,0.75)'; ctx.beginPath(); ctx.ellipse(2, -3, 14, 4, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      hatch(ctx, vane, [-20, -8, 42, 14], 1.0, 2, 0.5, INK2); ctx.strokeStyle = INK; ctx.lineWidth = 1; vane(); ctx.stroke();
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-26, 2); ctx.quadraticCurveTo(0, -1, 20, -1); ctx.stroke();
    }
    else if (id === 'lantern') {
      const g = ctx.createRadialGradient(0, 2, 1, 0, 2, 18); g.addColorStop(0, 'rgba(250,214,130,0.8)'); g.addColorStop(1, 'rgba(240,190,100,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 2, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(250,232,190,0.85)'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(6, -6); ctx.lineTo(8, 10); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      inkFlame(ctx, 0, 8, 9, 0.1);
    }
  }
  ctx.restore();
}

/** A spell's sign: a green drop for Mend, a whirl of leaves for the Gale, thorns for Thornbloom. */
function spellIcon(ctx: C, id: SpellId, k: number) {
  ctx.save(); ctx.scale(k, k);
  if (id === 'mend') {
    const drop = () => { ctx.beginPath(); ctx.moveTo(0, -14); ctx.bezierCurveTo(8, -4, 10, 4, 0, 10); ctx.bezierCurveTo(-10, 4, -8, -4, 0, -14); ctx.closePath(); };
    ctx.fillStyle = '#9dbb5a'; drop(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; drop(); ctx.stroke();
    ctx.strokeStyle = PAPER; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.moveTo(0, -4); ctx.lineTo(0, 4); ctx.stroke();
  } else if (id === 'gust') {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.beginPath(); for (let a = 0; a < 9; a += 0.2) { const r = 2 + a * 1.4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.7); } ctx.stroke();
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.5; leafShape(ctx, Math.cos(a) * 12, Math.sin(a) * 9, a + 1.6, 8); }
  } else if (id === 'thornbloom') {
    for (const [x, h] of [[-10, 14], [-3, 22], [5, 17], [11, 11]] as const) { ctx.fillStyle = '#7d5a3a'; ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 4, 10); ctx.lineTo(x, 10 - h); ctx.lineTo(x + 4, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(-3, -13, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ── HUD ────────────────────────────────────────────────────────────────────

/** Just the people of an area, for a portrait. */
export function drawNpcOnly(ctx: C, w: World) { drawSceneryLive(ctx, w, 0, {}, false); }

export function drawHud(ctx: C, w: World, banner: { text: string; t: number } | null, lvl: { level: number; into: number; need: number; purse: number; area?: string; quest?: string; goal?: string }) {
  const p = w.player;
  // on the night and underground themes, ink text sinks into the dark: give it a parchment halo there
  const dark = w.theme === 'cave' || w.theme === 'barrows' || w.theme === 'keep';
  const say = (txt: string, x: number, y: number) => {
    if (dark) { ctx.save(); ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(239,228,204,0.88)'; ctx.strokeText(txt, x, y); ctx.restore(); }
    ctx.fillText(txt, x, y);
  };
  // hearts: little protea buds, filled while you have them
  for (let i = 0; i < w.stats.hearts; i++) {
    const x = 34 + i * 34, y = 40;
    if (dark) { ctx.save(); ctx.globalAlpha = i < p.hp ? 0.85 : 0.35; ctx.fillStyle = 'rgba(239,228,204,1)'; ctx.beginPath(); ctx.arc(x, y + 6, 14, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    ctx.save(); ctx.globalAlpha = i < p.hp ? 1 : 0.3;
    proteaHead(ctx, x, y + 10, 1.2, rng(9 + i));
    if (i < p.hp) { ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(x, y + 6, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  // the thorn in him, once it has any hold
  blightMeter(ctx, 22, w.stats.spell ? 122 : 66, w.stats.blight);
  // the spell, under the hearts: its sign, a ring that fills as it readies, and the key
  const sp = w.stats.spell;
  if (sp) {
    const ready = p.spellCd === 0, cx = 46, cy = 92;
    ctx.save();
    ctx.fillStyle = ready ? 'rgba(250,226,160,0.85)' : 'rgba(228,211,182,0.6)'; ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(cx, cy); ctx.globalAlpha = ready ? 1 : 0.45; spellIcon(ctx, sp.id, 0.85); ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.stroke();
    if (!ready) { ctx.strokeStyle = '#6b8a3a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p.spellCd / sp.cd)); ctx.stroke(); }
    ctx.fillStyle = INK; ctx.font = 'italic 600 13px Palatino, Georgia, serif'; ctx.textAlign = 'left';
    say(ready ? CAST_KEY : `${Math.ceil(p.spellCd)}s`, cx + 24, cy + 5);
  }
  const lx = 40 + w.stats.hearts * 34;
  goldLeaf(ctx, lx, 44, 0);
  ctx.fillStyle = INK; ctx.font = 'italic 600 24px Palatino, Georgia, serif'; ctx.textAlign = 'left';
  say(`${lvl.purse}`, lx + 18, 52);
  // level and the sap gathered toward the next one
  const bx = lx + 90;
  ctx.font = 'italic 600 20px Palatino, Georgia, serif'; say(`Level ${lvl.level}`, bx, 50);
  const barX = bx + 82, barW = 150;
  if (dark) { ctx.fillStyle = 'rgba(239,228,204,0.75)'; ctx.fillRect(barX - 1, 37, barW + 2, 14); }
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(barX, 38, barW, 12);
  ctx.fillStyle = '#6b8a3a'; ctx.fillRect(barX + 2, 40, (barW - 4) * Math.min(1, lvl.into / lvl.need), 8);
  ctx.fillStyle = INK; ctx.font = 'italic 13px Palatino, Georgia, serif'; say('sap', barX + barW + 8, 49);
  // the hunt chain, while it runs
  const ch = w.chain;
  if (ch.n >= 2) {
    const mul = ch.n >= PHYS.spoils.chain3 ? 3 : ch.n >= PHYS.spoils.chain2 ? 2 : 1;
    ctx.font = 'italic 600 17px Palatino, Georgia, serif'; ctx.fillStyle = mul > 1 ? '#a3201f' : INK;
    say(`Hunt chain ${ch.n}${mul > 1 ? ` · sap ×${mul}` : ''}`, bx, 76);
    if (dark) { ctx.fillStyle = 'rgba(239,228,204,0.75)'; ctx.fillRect(bx - 1, 81, 152, 7); }
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(bx, 82, 150, 5);
    ctx.fillStyle = mul > 1 ? '#a3201f' : INK2; ctx.fillRect(bx + 1, 83, 148 * (ch.t / PHYS.spoils.chainT), 3);
  }
  // where Sprig is, the quest he is on, and the tally of this place's creeps
  ctx.textAlign = 'right'; ctx.fillStyle = INK;
  if (lvl.area) { ctx.font = 'italic 600 18px Palatino, Georgia, serif'; say(lvl.area, VIEW.w - 30, 74); }
  if (lvl.quest) { ctx.font = 'italic 15px Palatino, Georgia, serif'; ctx.fillStyle = '#7a2a1a'; say(`\u25C6 ${lvl.quest}`, VIEW.w - 30, 96); ctx.fillStyle = INK; }
  if (w.foesTotal) { ctx.font = 'italic 14px Palatino, Georgia, serif'; say(`creeps ${w.kills} / ${w.foesTotal}`, VIEW.w - 30, lvl.quest ? 116 : 96); }
  if (lvl.goal) { ctx.font = 'italic 600 15px Palatino, Georgia, serif'; ctx.fillStyle = '#3f5f86'; say(`\u2726 ${lvl.goal}`, VIEW.w - 30, (lvl.quest ? 116 : 96) + (w.foesTotal ? 20 : 0)); ctx.fillStyle = INK; }
  ctx.textAlign = 'left';
  ctx.textAlign = 'right'; ctx.font = 'italic 20px Palatino, Georgia, serif';
  const tm = Math.floor(w.time);
  say(`${Math.floor(tm / 60)}:${String(tm % 60).padStart(2, '0')}`, VIEW.w - 30, 50);
  const b = w.boss;
  if (b && b.closed && (b.state !== 'fallen' || b.t < 2)) {
    // the boss's health, at the foot of the screen
    const bw = 560, bx = VIEW.w / 2 - bw / 2, by = VIEW.h - 56;
    ctx.fillStyle = 'rgba(228,211,182,0.85)'; ctx.fillRect(bx - 14, by - 34, bw + 28, 58);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.strokeRect(bx - 14, by - 34, bw + 28, 58);
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.font = 'italic 600 20px Palatino, Georgia, serif';
    const weak = b.state === 'horn' || b.state === 'winded';
    const name = BOSSES[b.kind].name;
    ctx.fillText(weak ? `${name} · winded: strike now!` : name, VIEW.w / 2, by - 12);
    ctx.strokeRect(bx, by, bw, 12);
    ctx.fillStyle = weak ? '#c39634' : '#a3201f'; ctx.fillRect(bx + 2, by + 2, (bw - 4) * (b.hp / b.maxHp), 8);
  }
  drawBanner(ctx, banner);
}

/** The prompt ribbon high on the screen, fading out over its last second. */
export function drawBanner(ctx: C, banner: { text: string; t: number } | null) {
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

/** The card that names a place as Sprig comes into it: a parchment ribbon high on the screen that eases in and fades. `t` counts down from `life`. */
export function drawArrival(ctx: C, card: { eyebrow: string; title: string; lines: string[] }, t: number, life: number) {
  if (t <= 0) return;
  const age = life - t, a = Math.min(1, age / 0.5, t / 0.8), drop = (1 - Math.min(1, age / 0.5)) * -18;
  // long lines (a chapter's objective) wrap to the card's width
  ctx.font = 'italic 19px Palatino, Georgia, serif';
  const lines: string[] = [];
  for (const l of card.lines) { let cur = ''; for (const word of l.split(' ')) { const tryL = cur ? `${cur} ${word}` : word; if (ctx.measureText(tryL).width > 640 && cur) { lines.push(cur); cur = word; } else cur = tryL; } if (cur) lines.push(cur); }
  ctx.font = 'italic 600 40px Palatino, Georgia, serif';
  const cw = Math.min(900, Math.max(700, ctx.measureText(card.title).width + 200)), ch = 122 + lines.length * 28, x = VIEW.w / 2 - cw / 2, y = 96 + drop;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(239,228,204,0.94)'; ctx.fillRect(x, y, cw, ch);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.strokeRect(x + 6, y + 6, cw - 12, ch - 12); ctx.lineWidth = 0.9; ctx.strokeRect(x + 12, y + 12, cw - 24, ch - 24);
  ctx.textAlign = 'center';
  ctx.font = 'italic 600 16px Palatino, Georgia, serif'; ctx.fillStyle = RED; ctx.fillText(card.eyebrow.toUpperCase().split('').join(' '), VIEW.w / 2, y + 40);
  ctx.font = 'italic 600 40px Palatino, Georgia, serif'; ctx.fillStyle = INK; ctx.fillText(card.title, VIEW.w / 2, y + 82);
  const tw = ctx.measureText(card.title).width / 2 + 24;
  ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(VIEW.w / 2 - tw - 60, y + 70); ctx.lineTo(VIEW.w / 2 - tw, y + 70); ctx.moveTo(VIEW.w / 2 + tw, y + 70); ctx.lineTo(VIEW.w / 2 + tw + 60, y + 70); ctx.stroke();
  ctx.font = 'italic 19px Palatino, Georgia, serif'; ctx.fillStyle = 'rgba(58,34,18,0.88)';
  lines.forEach((l, i) => ctx.fillText(l, VIEW.w / 2, y + 116 + i * 28));
  ctx.restore();
}

/** A word on the dark screen while Sprig walks out of a place. */
export function drawLeaving(ctx: C, text: string, a: number) {
  ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.textAlign = 'center';
  ctx.font = 'italic 600 30px Palatino, Georgia, serif'; ctx.fillStyle = '#e4d3b6'; ctx.fillText(text, VIEW.w / 2, VIEW.h / 2 + 10);
  ctx.restore();
}

/** Which way a felled tower's top lies, and how far: the side where the ground it stands on runs on furthest before it
 *  ends or a wall rises (measured out to 260 px). Kept per tower: the ground does not move. */
const fallMemo = new WeakMap<Turret, { dir: 1 | -1; room: number }>();
function fallSide(w: World, tw: Turret): { dir: 1 | -1; room: number } {
  const memo = fallMemo.get(tw); if (memo) return memo;
  const cx = tw.x + tw.w / 2, base = tw.y + tw.h;
  const run = (dir: 1 | -1) => {
    let d = 0;
    for (; d < 260; d += 4) {
      const x = cx + dir * d;
      const floor = w.solids.some((q) => Math.abs(q.y - base) < 6 && x >= q.x && x <= q.x + q.w);
      const wall = w.solids.some((q) => q.y < base - 6 && q.y + q.h > base - 40 && x >= q.x && x <= q.x + q.w);
      if (!floor || wall) break;
    }
    return d;
  };
  const r = run(1), l = run(-1);
  const out = { dir: (r === l ? (tw.id % 2 ? 1 : -1) : r > l ? 1 : -1) as 1 | -1, room: Math.max(r, l) };
  fallMemo.set(tw, out);
  return out;
}
