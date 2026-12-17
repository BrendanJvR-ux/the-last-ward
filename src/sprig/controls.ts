// Sprig's controls: which keys do what, chosen by the player and kept in the browser. Pure apart from load/save.
// Each action has two slots (a key and a spare). Escape always pauses and closes panels, and cannot be taken.

export type Action = 'left' | 'right' | 'jump' | 'up' | 'down' | 'dash' | 'grapple' | 'lash' | 'sling' | 'cast' | 'root' | 'use' | 'journal' | 'pause' | 'sound';
export type Bindings = Record<Action, [string | null, string | null]>;

/** The actions in the order the Controls panel lists them, with what each is called there. */
export const ACTIONS: { id: Action; name: string }[] = [
  { id: 'left', name: 'Run left' },
  { id: 'right', name: 'Run right' },
  { id: 'jump', name: 'Jump' },
  { id: 'up', name: 'Climb up, aim up' },
  { id: 'down', name: 'Climb down, aim down' },
  { id: 'dash', name: 'Dash, dodge' },
  { id: 'grapple', name: 'Grapple (hold to swing)' },
  { id: 'lash', name: 'Close weapon (hold to draw)' },
  { id: 'sling', name: 'Ranged weapon' },
  { id: 'cast', name: 'Cast spell' },
  { id: 'root', name: 'Root ability (seeds, bridges)' },
  { id: 'use', name: 'Talk, open, use doors' },
  { id: 'journal', name: 'Journal' },
  { id: 'pause', name: 'Pause' },
  { id: 'sound', name: 'Sound on / off' },
];

export function defaultBindings(): Bindings {
  return {
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], jump: ['Space', 'KeyZ'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], dash: ['ShiftLeft', 'ShiftRight'], grapple: ['KeyR', 'KeyO'],
    lash: ['KeyX', 'KeyJ'], sling: ['KeyC', 'KeyK'], cast: ['KeyV', 'KeyL'], root: ['KeyF', 'KeyI'], use: ['KeyE', 'Enter'],
    journal: ['KeyQ', 'Tab'], pause: ['KeyP', null], sound: ['KeyM', null],
  };
}
/** Keys that can never be bound: Escape is kept for pausing and closing, and the number keys answer talk and level-up choices. */
export const RESERVED = new Set(['Escape', 'Digit1', 'Digit2', 'Digit3', 'Digit4']);

/** Give `action` the key `code` in `slot`; the key is taken from any other action (or slot) that had it. Returns who lost it. */
export function bind(b: Bindings, action: Action, slot: 0 | 1, code: string): Action | null {
  if (RESERVED.has(code)) return null;
  let lost: Action | null = null;
  for (const a of Object.keys(b) as Action[]) for (const i of [0, 1] as const) if (b[a][i] === code && !(a === action && i === slot)) { b[a][i] = null; if (a !== action) lost = a; }
  b[action][slot] = code;
  return lost;
}
export function unbind(b: Bindings, action: Action, slot: 0 | 1) { b[action][slot] = null; }
export const codesOf = (b: Bindings, a: Action) => b[a].filter((c): c is string => !!c);
/** The action a key does, if any. */
export const actionOf = (b: Bindings, code: string): Action | null => (Object.keys(b) as Action[]).find((a) => b[a].includes(code)) ?? null;

/**
 * Whether Up also jumps (off a ladder). It used to, always; now Up aims (Up + attack strikes upward), so it is a setting,
 * off by default. The keys that jump depend on that and on whether he climbs.
 */
export function jumpCodes(b: Bindings, climbing: boolean, upJumps = false): string[] {
  return climbing || !upJumps ? codesOf(b, 'jump') : [...codesOf(b, 'jump'), ...codesOf(b, 'up')];
}

const NAMES: Record<string, string> = {
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace',
  ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Left Alt', AltRight: 'Right Alt',
  MetaLeft: 'Left ⌘', MetaRight: 'Right ⌘', CapsLock: 'Caps Lock', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\',
  BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`',
};
/** A key as the player would say it: "X", "Space", "←", "Num 4". */
export function keyName(code: string | null): string {
  if (!code) return '—';
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return code;
}
/** The keys for an action, as words: "X or J". */
export const keysFor = (b: Bindings, a: Action) => codesOf(b, a).map(keyName).join(' or ') || 'unbound';

const KEY = 'sprig.keys';
/** The player's keys, or the defaults (any action missing from an old save keeps its default). */
export function loadBindings(): Bindings {
  const d = defaultBindings();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const saved = JSON.parse(raw) as Partial<Bindings>;
    for (const a of Object.keys(d) as Action[]) {
      const s = saved[a];
      if (Array.isArray(s) && s.length === 2 && s.every((c) => c === null || (typeof c === 'string' && !RESERVED.has(c)))) d[a] = [s[0], s[1]];
    }
    // an action new since the keys were saved keeps its default keys only where the player has not used them elsewhere
    for (const a of Object.keys(d) as Action[]) {
      if (Array.isArray(saved[a])) continue;
      d[a] = d[a].map((c) => c && (Object.keys(d) as Action[]).some((o) => o !== a && Array.isArray(saved[o]) && d[o].includes(c)) ? null : c) as [string | null, string | null];
    }
    return d;
  } catch { return d; }
}
export function saveBindings(b: Bindings) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* private mode: keys last the visit */ } }
