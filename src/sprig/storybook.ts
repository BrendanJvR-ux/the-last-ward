// Storybook sequences: a chapter's opening told as a few short illustrated, moving pictures, each with a line of the
// chapter's own writing beneath it (the words are the chapter's, unchanged: see tests). Skippable at any moment, and
// kept in the journal to watch again. Chapter 1: the knock in the loaf, the Miller's knife, the trout, the brass
// number, Sprig knowing it, and the night of the flood.

import { INK, PAPER, GOLD, hatch } from '../ink';

type C = CanvasRenderingContext2D;
/** Draws Sprig standing at (x, y) (his feet), at a scale, looking (1 right, -1 left); gives back how tall he was drawn. */
export type SprigPainter = (ctx: C, x: number, y: number, scale: number, face: 1 | -1, t: number) => number;

export interface Scene {
  /** seconds on screen */
  dur: number;
  /** the line beneath, from the chapter's pages */
  text: string;
  /** draw the picture: k runs 0 to 1 over the scene, t is seconds into it */
  draw(ctx: C, k: number, t: number, sprig: SprigPainter): void;
}
export interface Book { id: string; title: string; scenes: Scene[] }

/** The picture's frame, in the 1280 × 720 view. */
export const FRAME = { x: 250, y: 70, w: 780, h: 440 };
const BOARD_Y = 360;
const ease = (u: number) => u * u * (3 - 2 * u);
const clamp = (u: number) => Math.max(0, Math.min(1, u));

// ── the pieces ──

function flourBoard(ctx: C) {
  ctx.save();
  const top = () => { ctx.beginPath(); ctx.ellipse(640, BOARD_Y + 30, 260, 46, 0, 0, Math.PI * 2); };
  ctx.fillStyle = '#b48a5a'; top(); ctx.fill();
  hatch(ctx, top, [380, BOARD_Y - 16, 520, 92], 0.1, 7, 0.6, 'rgba(58,34,18,0.35)');
  ctx.strokeStyle = INK; ctx.lineWidth = 2; top(); ctx.stroke();
  // flour drifted on it
  ctx.fillStyle = 'rgba(250,244,230,0.85)';
  for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.ellipse(470 + i * 26, BOARD_Y + 26 + Math.sin(i * 2.3) * 12, 18, 5, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
/** The loaf: whole, or split by `open` (0 shut to 1 fallen apart); `jolt` lifts it on a knock. */
function loaf(ctx: C, open: number, jolt: number) {
  ctx.save(); ctx.translate(640, BOARD_Y + 20 - jolt * 14);
  for (const side of open > 0 ? [-1, 1] : [0]) {
    ctx.save(); ctx.translate(side * open * 70, 0); ctx.rotate(side * open * 0.35);
    const shape = () => {
      ctx.beginPath();
      if (side === 0) { ctx.moveTo(-120, 0); ctx.bezierCurveTo(-120, -110, 120, -110, 120, 0); ctx.closePath(); }
      else { ctx.moveTo(0, 0); ctx.lineTo(side * 120, 0); ctx.bezierCurveTo(side * 120, -110, 0, -110, 0, -82); ctx.closePath(); }
    };
    ctx.fillStyle = '#c98f4e'; shape(); ctx.fill();
    hatch(ctx, shape, [-125, -110, 250, 112], 0.9, 6, 0.6, 'rgba(90,50,20,0.35)');
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; shape(); ctx.stroke();
    // the scoring on the crust
    ctx.lineWidth = 1.4; ctx.beginPath();
    for (const x of [-60, -10, 40]) { if (side && Math.sign(x + 25) !== side) continue; ctx.moveTo(x, -70); ctx.quadraticCurveTo(x + 18, -82, x + 34, -66); }
    ctx.stroke();
    if (side) { ctx.fillStyle = '#f2e2c0'; ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, -80); ctx.lineTo(side * 10, -78); ctx.lineTo(side * 10, -2); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  ctx.restore();
}
function knife(ctx: C, depth: number) {
  ctx.save(); ctx.translate(640 + 6, BOARD_Y - 150 + depth * 150); ctx.rotate(0.08);
  ctx.fillStyle = '#d8dcd8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-6, -60); ctx.lineTo(6, -60); ctx.lineTo(6, 70); ctx.lineTo(-6, 55); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6a4424'; ctx.beginPath(); ctx.rect(-9, -130, 18, 70); ctx.fill(); ctx.stroke();
  // the Miller's floury hand round the handle
  ctx.fillStyle = '#f0e2c8'; ctx.beginPath(); ctx.ellipse(0, -105, 26, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -125); ctx.quadraticCurveTo(60, -170, 140, -190); ctx.lineWidth = 14; ctx.strokeStyle = '#f0e2c8'; ctx.stroke();
  ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(4, -122); ctx.quadraticCurveTo(54, -166, 136, -184); ctx.moveTo(16, -92); ctx.quadraticCurveTo(70, -150, 146, -197); ctx.stroke();
  ctx.restore();
}
/** The trout at (x, y), turned by a, flapping by flap (0 still); dead: its eye shut. */
function trout(ctx: C, x: number, y: number, a: number, flap: number, dead: boolean) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const body = () => { ctx.beginPath(); ctx.moveTo(-50, 0); ctx.bezierCurveTo(-30, -24, 30, -22, 52, -2); ctx.bezierCurveTo(30, 18, -30, 20, -50, 0); ctx.closePath(); };
  ctx.fillStyle = '#9a7a4a'; body(); ctx.fill();
  ctx.fillStyle = 'rgba(160,70,60,0.5)'; ctx.beginPath(); ctx.ellipse(0, 2, 34, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(-26 + i * 7, -8 + (i % 3) * 3, 1.3, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; body(); ctx.stroke();
  // the tail, flicking
  ctx.save(); ctx.translate(-50, 0); ctx.rotate(Math.sin(flap) * 0.5);
  ctx.fillStyle = '#8a6a3a'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-22, -16); ctx.lineTo(-16, 0); ctx.lineTo(-22, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  // the eye
  if (dead) { ctx.beginPath(); ctx.moveTo(32, -8); ctx.lineTo(40, -8); ctx.stroke(); }
  else { ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(36, -7, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(37, -7, 1.8, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
/** The brass house number, "14", spun by a. */
function number14(ctx: C, x: number, y: number, a: number, s = 1, glint = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s * Math.max(0.15, Math.abs(Math.cos(a * 1.7))), s);
  ctx.fillStyle = GOLD; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  ctx.font = '700 46px Palatino, Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('14', 0, 0); ctx.strokeText('14', 0, 0);
  ctx.beginPath(); ctx.arc(-24, -14, 2.4, 0, Math.PI * 2); ctx.arc(24, 14, 2.4, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
  ctx.restore();
  if (glint > 0) {
    ctx.save(); ctx.strokeStyle = `rgba(255,240,190,${glint})`; ctx.lineWidth = 2; ctx.translate(x + 18, y - 16);
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.moveTo(0, -10); ctx.lineTo(0, 10); ctx.stroke(); ctx.restore();
  }
}
function heronBeak(ctx: C, reach: number) {
  ctx.save(); ctx.translate(1030 - reach * 300, 150 + reach * 170);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.fillStyle = '#b8bcc4';
  // a long neck coming in from the right edge, and the dagger beak
  ctx.beginPath(); ctx.moveTo(20, -10); ctx.quadraticCurveTo(120, -60, 260, -40); ctx.lineWidth = 16; ctx.strokeStyle = '#b8bcc4'; ctx.stroke();
  ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(16, -18); ctx.quadraticCurveTo(120, -68, 260, -48); ctx.moveTo(24, -2); ctx.quadraticCurveTo(120, -52, 260, -32); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(10, -10, 22, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d8a83a'; ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(-78, 4); ctx.lineTo(-8, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(6, -16, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function knockMark(ctx: C, x: number, y: number, a: number) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.font = 'italic 700 26px Palatino, Georgia, serif'; ctx.fillStyle = INK; ctx.textAlign = 'center';
  ctx.fillText('knock', x, y); ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) { const r = 34 + i * 8; ctx.beginPath(); ctx.arc(x, y - 8, r, -0.5 - i * 0.1, 0.5 + i * 0.1); ctx.stroke(); }
  ctx.restore();
}
function flourPuff(ctx: C, x: number, y: number, k: number) {
  if (k <= 0 || k >= 1) return;
  ctx.save(); ctx.fillStyle = `rgba(250,244,230,${0.8 * (1 - k)})`;
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI - Math.PI, r = 10 + k * 70; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5, 6 + k * 10, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function kitchen(ctx: C) {
  // a whitewashed wall, a window with the green beyond, and the board on a table
  ctx.fillStyle = '#efe4cc'; ctx.fillRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
  const win = () => { ctx.beginPath(); ctx.rect(330, 110, 170, 130); };
  ctx.fillStyle = '#cfd8c0'; win(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; win(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(415, 110); ctx.lineTo(415, 240); ctx.moveTo(330, 175); ctx.lineTo(500, 175); ctx.stroke();
  ctx.fillStyle = '#8a6a3a'; ctx.fillRect(FRAME.x, BOARD_Y + 60, FRAME.w, FRAME.h - (BOARD_Y + 60 - FRAME.y));
  hatch(ctx, () => { ctx.beginPath(); ctx.rect(FRAME.x, BOARD_Y + 60, FRAME.w, 200); }, [FRAME.x, BOARD_Y + 60, FRAME.w, 200], 0.05, 9, 0.7, 'rgba(58,34,18,0.4)');
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(FRAME.x, BOARD_Y + 60); ctx.lineTo(FRAME.x + FRAME.w, BOARD_Y + 60); ctx.stroke();
}

/** The hill in the memory of the flood: its control point, and its height at x (Sprig walks on it). */
const HILL = [760, 440] as const;
function hillY(x: number) {
  const x0 = FRAME.x, y0 = 470, x2 = FRAME.x + FRAME.w, y2 = 230;
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, xm = (1 - m) * (1 - m) * x0 + 2 * (1 - m) * m * HILL[0] + m * m * x2; if (xm < x) lo = m; else hi = m; }
  const m = lo;
  return (1 - m) * (1 - m) * y0 + 2 * (1 - m) * m * HILL[1] + m * m * y2;
}

// ── Chapter 1 ──

export const BOOK_ONE: Book = {
  id: 'knock', title: 'A Knock in the Flour',
  scenes: [
    {
      dur: 4.4, text: 'The day Sprig came back to Hollow Green, somebody knocked from inside a loaf of bread.',
      draw(ctx, k, t) {
        kitchen(ctx); flourBoard(ctx);
        // three knocks, each jolting the loaf and puffing the flour
        const knocks = [0.25, 0.45, 0.65], hit = knocks.map((at) => t - at * 4.4);
        const jolt = Math.max(0, ...hit.map((h) => (h > 0 && h < 0.25 ? Math.sin((h / 0.25) * Math.PI) : 0)));
        loaf(ctx, 0, jolt);
        hit.forEach((h, i) => { knockMark(ctx, 560 + i * 80, BOARD_Y - 120 - i * 10, h > 0 ? 1 - h / 1.1 : 0); flourPuff(ctx, 640 + (i - 1) * 60, BOARD_Y + 22, h / 0.6); });
        void k;
      },
    },
    {
      dur: 3.6, text: 'The Miller cut it open.',
      draw(ctx, k) {
        kitchen(ctx); flourBoard(ctx);
        const cut = ease(clamp(k / 0.6)), open = ease(clamp((k - 0.6) / 0.4));
        loaf(ctx, open * 0.6, 0);
        knife(ctx, cut * (1 - open * 0.6));
      },
    },
    {
      dur: 4.6, text: 'A little brown trout fell onto the flour board, spat out a brass house number, and expired.',
      draw(ctx, k, t) {
        kitchen(ctx); flourBoard(ctx); loaf(ctx, 0.6 + ease(clamp(k / 0.3)) * 0.4, 0);
        // out it slides, flops on the flour, coughs up the number, and lies still
        const out = ease(clamp(k / 0.35)), flop = clamp((k - 0.35) / 0.3), still = k > 0.75;
        const x = 640 + out * 30, y = BOARD_Y - 30 + out * 40 - Math.abs(Math.sin(flop * Math.PI * 3)) * 26 * (1 - flop);
        trout(ctx, x, y, -0.4 * (1 - out) + Math.sin(flop * 12) * 0.2 * (1 - flop), still ? 0 : t * 18, still);
        flourPuff(ctx, x, BOARD_Y + 24, (k - 0.35) / 0.4);
        if (k > 0.6) { const s = ease(clamp((k - 0.6) / 0.25)); number14(ctx, x + 60 + s * 60, y - 10 - Math.sin(s * Math.PI) * 50, s * 4, 0.8); }
      },
    },
    {
      dur: 5.6, text: 'Mistress Heron turned the number over with the tip of her beak. “Fourteen, Lower Apricot Lane. I used to buy buttons there.”',
      draw(ctx, k) {
        kitchen(ctx); flourBoard(ctx); loaf(ctx, 1, 0); trout(ctx, 670, BOARD_Y + 10, 0, 0, true);
        // the number falls from the board's edge onto the table with a ring, and the heron's beak turns it
        const fall = ease(clamp(k / 0.3)), x = 800 + fall * 40, y = BOARD_Y + 10 + fall * 70;
        const turn = ease(clamp((k - 0.45) / 0.35));
        number14(ctx, x, y, fall * 6 + turn * Math.PI, 1, k > 0.3 && k < 0.5 ? 1 - (k - 0.3) / 0.2 : 0);
        heronBeak(ctx, ease(clamp((k - 0.3) / 0.25)) * (1 - ease(clamp((k - 0.85) / 0.15)) * 0.3));
      },
    },
    {
      dur: 4.2, text: 'Sprig knew that lane.',
      draw(ctx, k, t, sprig) {
        // close on Sprig in the doorway, the number shining in front of him; he leans in
        ctx.fillStyle = '#e8dcc0'; ctx.fillRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
        ctx.fillStyle = 'rgba(58,34,18,0.12)'; ctx.fillRect(FRAME.x + 60, FRAME.y + 30, 260, FRAME.h - 30);
        const lean = ease(clamp(k / 0.5)), sx = 560 + lean * 40, feet = FRAME.y + FRAME.h - 16;
        ctx.fillStyle = 'rgba(58,34,18,0.12)'; ctx.beginPath(); ctx.ellipse(sx, feet, 70, 10, 0, 0, Math.PI * 2); ctx.fill();
        const tall = sprig(ctx, sx, feet, 6.4, 1, t);
        number14(ctx, 860, 300, 0.1 + Math.sin(t * 1.5) * 0.05, 2.4, 0.5 + Math.sin(t * 4) * 0.4);
        // the recognising: rings of ink from his eyes, widening once, and a line of sight to the number
        const r = ease(clamp((k - 0.35) / 0.3)), ey = feet - tall * 0.78;
        if (r > 0 && r < 1) { ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 2; for (const d of [0, 0.25]) { const q = clamp(r - d); if (q <= 0) continue; ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.arc(sx + 10, ey, 30 + q * 80, -0.7, 0.7); ctx.stroke(); } ctx.restore(); }
      },
    },
    {
      dur: 6.4, text: 'He had carried its people uphill the night the sea took it. He had also carried the order to shut the floodgate.',
      draw(ctx, k, t, sprig) {
        // the memory: the page washes blue-grey; rain; little houses in a lane, the water rising over them;
        // a small figure going uphill with someone on his back
        ctx.fillStyle = '#3e4a58'; ctx.fillRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
        ctx.save(); ctx.beginPath(); ctx.rect(FRAME.x, FRAME.y, FRAME.w, FRAME.h); ctx.clip();
        // the hill, rising to the right
        ctx.fillStyle = '#2c3440'; ctx.beginPath(); ctx.moveTo(FRAME.x, 470); ctx.quadraticCurveTo(HILL[0], HILL[1], FRAME.x + FRAME.w, 230); ctx.lineTo(FRAME.x + FRAME.w, FRAME.y + FRAME.h); ctx.lineTo(FRAME.x, FRAME.y + FRAME.h); ctx.closePath(); ctx.fill();
        // the lane: fourteen little houses down the slope, lamps going out as the water climbs
        const water = 500 - ease(clamp(k / 0.85)) * 120;
        for (let i = 0; i < 7; i++) {
          const hx = 290 + i * 62, hy = 470 - i * 6;
          ctx.fillStyle = '#5a5048'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, hy - 40); ctx.lineTo(hx + 22, hy - 60); ctx.lineTo(hx + 44, hy - 40); ctx.lineTo(hx + 44, hy); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = hy - 30 > water ? '#2a3038' : '#e8c070'; ctx.fillRect(hx + 15, hy - 32, 12, 12);
        }
        // the sea, rising, with a curl of wave
        ctx.fillStyle = 'rgba(120,150,170,0.85)'; ctx.beginPath(); ctx.moveTo(FRAME.x, water);
        for (let x = FRAME.x; x <= FRAME.x + FRAME.w; x += 20) ctx.lineTo(x, water + Math.sin(x * 0.03 + t * 3) * 6);
        ctx.lineTo(FRAME.x + FRAME.w, FRAME.y + FRAME.h); ctx.lineTo(FRAME.x, FRAME.y + FRAME.h); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(230,236,240,0.7)'; ctx.lineWidth = 1.4; ctx.beginPath();
        for (let x = FRAME.x; x <= FRAME.x + FRAME.w; x += 20) ctx.lineTo(x, water + Math.sin(x * 0.03 + t * 3) * 6);
        ctx.stroke();
        // Sprig, small, going uphill with a bundle (somebody) on his back
        const u = ease(clamp(k / 0.95)), sx = 740 + u * 220, sy = hillY(sx);
        ctx.save(); ctx.filter = 'brightness(0.6)'; const tall = sprig(ctx, sx, sy, 1.4, 1, t * 1.6); ctx.restore();
        // the one he carries: a bundled figure on his back, head bowed against the rain
        ctx.fillStyle = '#7a6a5a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(sx - 12, sy - tall * 0.7, 11, 17, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(sx - 4, sy - tall * 0.7 - 20, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // rain
        ctx.strokeStyle = 'rgba(200,214,226,0.45)'; ctx.lineWidth = 1; ctx.beginPath();
        for (let i = 0; i < 70; i++) { const rx = FRAME.x + ((i * 97 + t * 260) % FRAME.w), ry = FRAME.y + ((i * 53 + t * 700) % FRAME.h); ctx.moveTo(rx, ry); ctx.lineTo(rx - 6, ry + 18); }
        ctx.stroke();
        ctx.restore();
      },
    },
  ],
};

export const BOOKS: Record<string, Book> = { [BOOK_ONE.id]: BOOK_ONE };
export const bookLength = (b: Book) => b.scenes.reduce((s, c) => s + c.dur, 0) + BOOK_END;
/** The closing card (the chapter's name) after the last picture. */
export const BOOK_END = 2.4;
const FADE = 0.45;

/** Which scene is showing at t seconds in, and how far through it (or the closing card). */
export function sceneAt(b: Book, t: number): { i: number; k: number; t: number } | null {
  let at = 0;
  for (let i = 0; i < b.scenes.length; i++) {
    const d = b.scenes[i].dur;
    if (t < at + d) return { i, k: (t - at) / d, t: t - at };
    at += d;
  }
  return t < at + BOOK_END ? { i: b.scenes.length, k: (t - at) / BOOK_END, t: t - at } : null;
}

/** The whole page: paper, the framed picture, the line beneath, and how to skip. */
export function drawBook(ctx: C, b: Book, t: number, W: number, H: number, sprig: SprigPainter, chapterLine: string) {
  const s = sceneAt(b, t);
  ctx.save();
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
  // a soft vignette at the edges, like an old page
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.9);
  g.addColorStop(0, 'rgba(120,80,40,0)'); g.addColorStop(1, 'rgba(120,80,40,0.35)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (!s) { ctx.restore(); return; }
  if (s.i < b.scenes.length) {
    const sc = b.scenes[s.i], fade = Math.min(1, s.t / FADE, (sc.dur - s.t) / FADE);
    ctx.save(); ctx.beginPath(); ctx.rect(FRAME.x, FRAME.y, FRAME.w, FRAME.h); ctx.clip();
    sc.draw(ctx, s.k, s.t, sprig);
    ctx.restore();
    ctx.fillStyle = `rgba(228,211,182,${1 - fade})`; ctx.fillRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(FRAME.x - 6, FRAME.y - 6, FRAME.w + 12, FRAME.h + 12);
    ctx.lineWidth = 1; ctx.strokeRect(FRAME.x - 12, FRAME.y - 12, FRAME.w + 24, FRAME.h + 24);
    // the line beneath, wrapped
    ctx.globalAlpha = Math.min(1, s.t / 0.6);
    ctx.fillStyle = INK; ctx.font = 'italic 24px Palatino, Georgia, serif'; ctx.textAlign = 'center';
    wrap(ctx, sc.text, W / 2, FRAME.y + FRAME.h + 52, 860, 32);
    ctx.globalAlpha = 1;
  } else {
    const a = Math.min(1, s.t / 0.5, (BOOK_END - s.t) / 0.5);
    ctx.globalAlpha = a; ctx.fillStyle = INK; ctx.textAlign = 'center';
    ctx.font = 'italic 22px Palatino, Georgia, serif'; ctx.fillText(chapterLine, W / 2, H / 2 - 30);
    ctx.font = '600 46px Palatino, Georgia, serif'; ctx.fillText(b.title, W / 2, H / 2 + 24);
    ctx.globalAlpha = 1;
  }
  ctx.font = '14px Palatino, Georgia, serif'; ctx.fillStyle = 'rgba(58,34,18,0.6)'; ctx.textAlign = 'right';
  ctx.fillText('any key or click to skip', W - 24, H - 20);
  ctx.restore();
}
function wrap(ctx: C, text: string, x: number, y: number, max: number, lh: number) {
  const words = text.split(' '), lines: string[] = [];
  let line = '';
  for (const wd of words) { const tryL = line ? `${line} ${wd}` : wd; if (ctx.measureText(tryL).width > max && line) { lines.push(line); line = wd; } else line = tryL; }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
}
