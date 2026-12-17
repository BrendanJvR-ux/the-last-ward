// Sprig's scarf as a strip of cloth: a short chain of points (Verlet), pinned at his neck, pulled by its weight and
// dragged by the air, so it streams behind him as he runs, lifts as he falls and settles when he stops. Presentation
// only: it never touches the play, and the original drawn scarf stays in the wardrobe.

export interface ClothPt { x: number; y: number; px: number; py: number }
export interface Cloth { pts: ClothPt[]; seg: number; last: number; acc: number }

export const CLOTH = {
  /** points in the tail, and the length between them */
  n: 6, seg: 3.4,
  /** its weight, and how hard the still air drags at it (so its slowest fall is gravity / drag) */
  gravity: 520, drag: 6,
  /** a light breeze, and the flutter of the cloth against the air when it moves fast */
  breeze: 14, flutter: 0.35,
  /** a pull toward his back (px/s²), so at rest it drapes behind his shoulder rather than down his front */
  drape: 230,
  /** the fixed step, the passes to keep its length, and how far the pin may jump before it is laid out afresh */
  step: 1 / 120, iters: 4, snap: 120,
};

/** A new tail hanging straight down from (x, y). */
export function newCloth(x: number, y: number, n = CLOTH.n, seg = CLOTH.seg): Cloth {
  return { pts: Array.from({ length: n }, (_, i) => ({ x, y: y + i * seg, px: x, py: y + i * seg })), seg, last: -1, acc: 0 };
}

/** Move the cloth on by dt with its pin at (ax, ay). `t` is a clock for the flutter; `back` is the side behind him (-1 or 1). */
export function clothStep(c: Cloth, ax: number, ay: number, dt: number, t: number, back = 0) {
  const P = c.pts, h = CLOTH.step;
  // a pin that jumped (a door, a respawn, the first frame) lays the cloth out afresh where he is
  if (Math.hypot(P[0].x - ax, P[0].y - ay) > CLOTH.snap) { const f = newCloth(ax, ay, P.length, c.seg); c.pts = f.pts; c.acc = 0; return; }
  c.acc = Math.min(c.acc + dt, 0.1);
  const x0 = P[0].x, y0 = P[0].y;
  let k = 0;
  const steps = Math.max(1, Math.floor(c.acc / h));
  for (; c.acc >= h || k === 0; k++) {
    c.acc = Math.max(0, c.acc - h);
    // the pin moves smoothly along the frame's path
    const f = (k + 1) / steps;
    P[0].px = P[0].x; P[0].py = P[0].y; P[0].x = x0 + (ax - x0) * Math.min(1, f); P[0].y = y0 + (ay - y0) * Math.min(1, f);
    for (let i = 1; i < P.length; i++) {
      const q = P[i], vx = (q.x - q.px) / h, vy = (q.y - q.py) / h;
      const speed = Math.hypot(vx, vy);
      // the flutter: a sideways ripple, stronger toward the tip and with speed
      const fl = Math.sin(t * 23 + i * 1.7) * speed * CLOTH.flutter * (i / P.length);
      const axx = CLOTH.drag * (CLOTH.breeze - vx) + (vy / (speed || 1)) * fl + back * CLOTH.drape;
      const ayy = CLOTH.gravity + CLOTH.drag * (0 - vy) - (vx / (speed || 1)) * fl;
      q.px = q.x; q.py = q.y;
      q.x += vx * h + axx * h * h; q.y += vy * h + ayy * h * h;
    }
    // keep each link its length (the pin never moves)
    for (let it = 0; it < CLOTH.iters; it++) {
      for (let i = 1; i < P.length; i++) {
        const a = P[i - 1], b = P[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, diff = (d - c.seg) / d;
        if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; }
        else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
      }
    }
    if (k > 12) { c.acc = 0; break; }
  }
}
