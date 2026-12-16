// The Many Unfortunate Endings of Sprig: each way he can come to grief has a small comic card, shown for a moment
// over the play when it happens (he is already back at the lantern, so a retry never waits), and kept in the journal.
// The collection is local to this browser and outlives any one save.
type C = CanvasRenderingContext2D;

export interface Ending { id: string; title: string; line: string; /** What the little drawing shows. */ doodle: 'fall' | 'prick' | 'bonk' | 'wave' | 'boss' | 'soak' | 'chomp' | 'spike' }

export const ENDINGS: Ending[] = [
  { id: 'pit', title: 'Gravity, Undefeated', line: 'Sprig tested whether sprouts can fly. They cannot.', doodle: 'fall' },
  { id: 'thorn', title: 'A Prickly Situation', line: 'He sat down for a moment. On the brambles.', doodle: 'prick' },
  { id: 'wave', title: 'Swept Off His Roots', line: 'The ground shook. So did Sprig, all the way over.', doodle: 'wave' },
  { id: 'spike', title: 'Rooted Out', line: 'The floor had opinions, and they were pointed.', doodle: 'spike' },
  { id: 'acorn', title: 'Bonked by Breakfast', line: 'An acorn, from a great height, at speed.', doodle: 'bonk' },
  { id: 'spear', title: 'Skewered, Slightly', line: 'A spear, a small leaf, a short conversation.', doodle: 'prick' },
  { id: 'quill', title: 'Pincushioned', line: 'He collected every quill. Not on purpose.', doodle: 'prick' },
  { id: 'wet', title: 'A Soggy Ending', line: 'Fish, brine or both. Mostly both.', doodle: 'soak' },
  { id: 'shot', title: 'Hit by Something Flung', line: 'He did not see it coming. He did feel it arrive.', doodle: 'bonk' },
  { id: 'caught', title: 'The Hound’s Supper', line: 'He was nearly fast enough. Nearly.', doodle: 'chomp' },
  { id: 'boss:gnarl', title: 'Composted by Old Gnarl', line: 'Returned to the forest floor, with a bit of ceremony.', doodle: 'boss' },
  { id: 'boss:huntmaster', title: 'Bagged by the Hunt', line: 'The Hunt-Master adds a small green trophy.', doodle: 'boss' },
  { id: 'boss:pincushion', title: 'Rolled Over', line: 'The Old Pincushion did not even notice.', doodle: 'boss' },
  { id: 'boss:burrow', title: 'Tucked In by the Burrow Mother', line: 'Buried, but kindly. Then less kindly.', doodle: 'boss' },
  { id: 'boss:wight', title: 'Spooked Solid', line: 'The Barrow-Wight said boo. Sprig believed it.', doodle: 'boss' },
  { id: 'boss', title: 'Outclassed', line: 'Some fights are lessons. This was a long one.', doodle: 'boss' },
];
const WET = new Set(['fish', 'brine', 'salt', 'wax']);
const BY_ID = new Map(ENDINGS.map((e) => [e.id, e]));

/** Which ending a death's cause earns. */
export function endingFor(cause: string): Ending {
  if (BY_ID.has(cause)) return BY_ID.get(cause)!;
  if (cause.startsWith('boss:')) return BY_ID.get('boss')!;
  if (cause === 'lance') return BY_ID.get('spear')!;
  if (WET.has(cause)) return BY_ID.get('wet')!;
  return BY_ID.get('shot')!;
}

const KEY = 'sprig.endings';
export function loadEndings(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && BY_ID.has(x)) : []; } catch { return []; }
}
/** Add one to the collection; true when it is new. */
export function collectEnding(id: string): boolean {
  const have = loadEndings();
  if (have.includes(id)) return false;
  have.push(id);
  try { localStorage.setItem(KEY, JSON.stringify(have)); } catch { /* fine */ }
  return true;
}

export const VIGNETTE = { show: 1.6, fresh: 2.6 };

/** The card, top centre: k is seconds since the death. Drawn over the play but small and brief; any key clears it. */
export function drawVignette(ctx: C, e: Ending, k: number, fresh: boolean, W: number) {
  const life = fresh ? VIGNETTE.fresh : VIGNETTE.show;
  if (k > life) return;
  const a = Math.min(1, k / 0.12, (life - k) / 0.3), cw = 420, ch = 92, x = (W - cw) / 2, y = 92 - (1 - Math.min(1, k / 0.15)) * 20;
  ctx.save(); ctx.globalAlpha = a;
  ctx.translate(x, y); ctx.rotate(-0.012);
  ctx.fillStyle = 'rgba(58,34,18,0.25)'; ctx.fillRect(5, 6, cw, ch);
  ctx.fillStyle = '#f3e9d2'; ctx.fillRect(0, 0, cw, ch);
  ctx.strokeStyle = '#3a2212'; ctx.lineWidth = 1.6; ctx.strokeRect(0, 0, cw, ch); ctx.strokeRect(4, 4, cw - 8, ch - 8);
  doodle(ctx, e.doodle, 52, 50, k);
  ctx.textAlign = 'left'; ctx.fillStyle = '#9a2a1a'; ctx.font = 'italic 12px Georgia, serif';
  ctx.fillText(fresh ? 'A NEW UNFORTUNATE ENDING' : 'AN UNFORTUNATE ENDING', 100, 26);
  ctx.fillStyle = '#3a2212'; ctx.font = 'bold 20px Georgia, serif'; ctx.fillText(e.title, 100, 50);
  ctx.font = 'italic 13px Georgia, serif'; ctx.fillText(e.line, 100, 72);
  ctx.restore();
}

/** A tiny Sprig in a bad way. */
export function doodle(ctx: C, kind: Ending['doodle'], cx: number, cy: number, k: number) {
  ctx.save(); ctx.translate(cx, cy);
  ctx.strokeStyle = '#3a2212'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  const spin = kind === 'fall' ? Math.sin(k * 6) * 0.5 : kind === 'wave' ? -0.9 : kind === 'chomp' ? 0.3 : 0;
  const dy = kind === 'fall' ? Math.min(14, k * 18) : 0;
  ctx.save(); ctx.translate(0, dy); ctx.rotate(spin);
  // his body: a seed-pod with a sprout on top, eyes crossed out
  ctx.fillStyle = '#9fb56a'; ctx.beginPath(); ctx.ellipse(0, 6, 13, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(2, -20, 8, -24); ctx.stroke();
  ctx.fillStyle = '#7d9a4a'; ctx.beginPath(); ctx.ellipse(10, -24, 7, 3.5, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (const ex of [-5, 5]) { ctx.beginPath(); ctx.moveTo(ex - 2.5, 0); ctx.lineTo(ex + 2.5, 5); ctx.moveTo(ex + 2.5, 0); ctx.lineTo(ex - 2.5, 5); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, 13, 3, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#3a2212';
  switch (kind) {
    case 'fall': for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 20, -20); ctx.lineTo(s * 22, -6); ctx.stroke(); } break;
    case 'prick': for (let i = 0; i < 4; i++) { const a = -2.4 + i * 0.5; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 14, 6 + Math.sin(a) * 16); ctx.lineTo(Math.cos(a) * 24, 6 + Math.sin(a) * 26); ctx.stroke(); } break;
    case 'bonk': ctx.fillStyle = '#8a6a3a'; ctx.beginPath(); ctx.ellipse(0, -34, 6, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 3; i++) { const a = k * 4 + i * 2.1; ctx.fillStyle = '#e0b040'; ctx.beginPath(); ctx.arc(Math.cos(a) * 16, -18 + Math.sin(a) * 4, 2, 0, Math.PI * 2); ctx.fill(); } break;
    case 'wave': ctx.beginPath(); ctx.moveTo(-28, 26); ctx.quadraticCurveTo(-8, 4, 0, 26); ctx.quadraticCurveTo(10, 10, 28, 26); ctx.stroke(); break;
    case 'spike': ctx.fillStyle = '#6e5238'; ctx.beginPath(); ctx.moveTo(-8, 26); ctx.lineTo(-2, -2); ctx.lineTo(4, 26); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
    case 'soak': ctx.strokeStyle = '#4a7a9a'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-14 + i * 9, -18 + ((k * 40 + i * 7) % 20)); ctx.lineTo(-14 + i * 9, -12 + ((k * 40 + i * 7) % 20)); ctx.stroke(); } break;
    case 'chomp': ctx.fillStyle = '#3a3038'; ctx.beginPath(); ctx.moveTo(-30, -6); ctx.lineTo(-12, 0); ctx.lineTo(-30, 6); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#c03020'; ctx.beginPath(); ctx.arc(-26, -8, 1.6, 0, Math.PI * 2); ctx.fill(); break;
    case 'boss': ctx.font = 'bold 14px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('THUD', 0, -30); break;
  }
  ctx.restore();
}
