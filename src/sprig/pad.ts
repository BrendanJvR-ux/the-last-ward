// Gamepads, through the browser's Gamepad API: polled once a frame, in the standard layout.
//   Left stick or d-pad: run and climb (down burrows and, held, raises bark).
//   A (bottom): jump   X (left): whip   B (right): sling   Y (top): spell
//   RB: root ability   LB: talk / use   RT: dash   LT: grapple   Start: pause   Back / Select: journal
// In the menus the d-pad moves between buttons and A presses the one in focus; B goes back.
import type { Action } from './controls';

export const BUTTONS: Partial<Record<number, Action>> = { 0: 'jump', 2: 'lash', 1: 'sling', 3: 'cast', 5: 'root', 4: 'use', 6: 'grapple', 7: 'dash', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const DEAD = 0.35;

export interface PadFrame { held: Set<Action>; pressed: Set<'start' | 'back' | 'a' | 'b' | 'up' | 'down' | 'left' | 'right'>; connected: boolean }

/** Reads the first connected pad: what is held now, and what was pressed since the last poll (edges). */
export class Pads {
  private was = new Set<string>();
  name = '';

  poll(): PadFrame {
    const held = new Set<Action>(), pressed: PadFrame['pressed'] = new Set();
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? Array.from(navigator.getGamepads()).filter((p): p is Gamepad => !!p && p.connected) : [];
    const gp = pads[0];
    if (!gp) { this.was.clear(); this.name = ''; return { held, pressed, connected: false }; }
    this.name = gp.id;
    const now = new Set<string>();
    gp.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.5) now.add(`b${i}`); });
    const [ax = 0, ay = 0] = gp.axes;
    if (ax < -DEAD) now.add('b14'); if (ax > DEAD) now.add('b15');
    if (ay < -DEAD) now.add('b12'); if (ay > DEAD) now.add('b13');
    for (const k of now) { const a = BUTTONS[Number(k.slice(1))]; if (a) held.add(a); }
    const edge = (k: string, name: Parameters<typeof pressed.add>[0]) => { if (now.has(k) && !this.was.has(k)) pressed.add(name); };
    edge('b9', 'start'); edge('b8', 'back'); edge('b0', 'a'); edge('b1', 'b');
    edge('b12', 'up'); edge('b13', 'down'); edge('b14', 'left'); edge('b15', 'right');
    this.was = now;
    return { held, pressed, connected: true };
  }
}

/** Move focus among the visible buttons of a panel: d-pad up/left goes back, down/right goes on. */
export function moveFocus(root: HTMLElement, dir: 1 | -1) {
  const all = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled]), input, [tabindex="0"]')).filter((e) => e.offsetParent !== null);
  if (!all.length) return;
  const i = all.indexOf(document.activeElement as HTMLElement);
  all[(i + dir + all.length) % all.length].focus();
}
