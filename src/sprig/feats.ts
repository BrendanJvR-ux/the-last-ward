// Feats and the things they unlock: each feat is earned by something done (worked out from the save, the endings
// collected and the trial records, so nothing is counted twice or invented), shown as a small wax seal, and most
// unlock something for Sprig to wear: a scarf, a crown, a trail.
import type { Save } from './rpg';
import type { Record_ } from './trials';

export type Scarf = 'none' | 'red' | 'blue' | 'gold' | 'moss';
export type Crown = 'none' | 'daisy' | 'acorn' | 'thorn';
export type Trail = 'none' | 'petals' | 'sparks';
/** How the scarf moves: as cloth in the air (flowing), or the original drawn flutter (classic). */
export type ScarfMove = 'flowing' | 'classic';
export interface Style { scarf: Scarf; crown: Crown; trail: Trail; cloth: ScarfMove }
type Gift = { scarf: Scarf } | { crown: Crown } | { trail: Trail };

export interface FeatCtx { save: Save; endings: string[]; records: Record<string, Record_>; prologue: boolean }
export interface Feat { id: string; name: string; text: string; seal: 'leaf' | 'crown' | 'flower' | 'bird' | 'boot' | 'thorn' | 'star'; gives?: Gift; got: (c: FeatCtx) => boolean }

const won = (c: FeatCtx, kinds: string[]) => Object.entries(c.records).some(([k, r]) => kinds.includes(k.split(':')[0]) && r.wins > 0);
const nBosses = (s: Save) => s.bosses.length + (s.bossBeaten ? 1 : 0);

export const FEATS: Feat[] = [
  { id: 'awake', name: 'Woken in the Wood', text: 'Run from the hound in the prologue.', seal: 'boot', gives: { scarf: 'red' }, got: (c) => c.prologue },
  { id: 'gnarl', name: 'Composter', text: 'Bring down Old Gnarl.', seal: 'leaf', gives: { crown: 'daisy' }, got: (c) => c.save.bosses.includes('gnarl') },
  { id: 'five', name: 'Halfway Home', text: 'Bring down five bosses.', seal: 'star', gives: { scarf: 'blue' }, got: (c) => nBosses(c.save) >= 5 },
  { id: 'home', name: 'Home at Last', text: 'Bring down the Keeper of the Last Ward.', seal: 'crown', gives: { crown: 'acorn' }, got: (c) => c.save.bosses.includes('keeper') },
  { id: 'green', name: 'A Green Heart', text: 'Bring down the Keeper with the thorn under a quarter.', seal: 'leaf', got: (c) => c.save.bosses.includes('keeper') && c.save.corruption < 25 },
  { id: 'bramble', name: 'Bramble-hearted', text: 'Let the thorn past three quarters.', seal: 'thorn', gives: { crown: 'thorn' }, got: (c) => c.save.corruption >= 75 },
  { id: 'florist', name: 'Florist', text: 'Find five pressed flowers.', seal: 'flower', gives: { trail: 'petals' }, got: (c) => c.save.secrets.filter((x) => x.startsWith('secret:')).length >= 5 },
  { id: 'birder', name: 'Hadeda Watcher', text: 'Startle a hadeda in five places.', seal: 'bird', gives: { scarf: 'moss' }, got: (c) => c.save.secrets.filter((x) => x.startsWith('hadeda:')).length >= 5 },
  { id: 'unlucky', name: 'Unfortunate', text: 'Collect eight unfortunate endings.', seal: 'thorn', got: (c) => c.endings.length >= 8 },
  { id: 'escape', name: 'Escape Artist', text: 'Escape the hound in a Great Chase, Daily or Weekly.', seal: 'boot', gives: { trail: 'sparks' }, got: (c) => won(c, ['chase', 'daily', 'weekly']) },
  { id: 'oneleaf', name: 'On One Leaf', text: 'Escape the hound in One Leaf.', seal: 'leaf', gives: { scarf: 'gold' }, got: (c) => won(c, ['oneleaf']) },
  { id: 'climber', name: 'Climber', text: 'Climb five floors in the Endless Ascent.', seal: 'star', got: (c) => Object.entries(c.records).some(([k, r]) => k.startsWith('ascent:') && (r.best ?? 0) >= 5) },
  { id: 'rush', name: 'Rush Hour', text: 'Finish the Boss Rush.', seal: 'crown', got: (c) => won(c, ['rush']) },
  { id: 'again', name: 'Once More, With Feeling', text: 'Begin New Game Plus.', seal: 'star', got: (c) => (c.save.ngp ?? 0) > 0 },
];

/** Every feat earned so far. */
export const earned = (c: FeatCtx) => FEATS.filter((f) => f.got(c)).map((f) => f.id);
/** What can be worn: everything a feat has given (and 'none'). */
export function wardrobe(have: string[]) {
  const out = { scarf: new Set<Scarf>(['none']), crown: new Set<Crown>(['none']), trail: new Set<Trail>(['none']), cloth: new Set<ScarfMove>(['flowing', 'classic']) };
  for (const f of FEATS) if (f.gives && have.includes(f.id)) {
    if ('scarf' in f.gives) out.scarf.add(f.gives.scarf);
    if ('crown' in f.gives) out.crown.add(f.gives.crown);
    if ('trail' in f.gives) out.trail.add(f.gives.trail);
  }
  return out;
}
export const giftName = (g: Gift) => ('scarf' in g ? `a ${g.scarf} scarf` : 'crown' in g ? `a ${g.crown} crown` : `a trail of ${g.trail}`);

const SEEN = 'sprig.feats', STYLE = 'sprig.style';
/** Feats newly earned since last asked (and remember them). */
export function newlyEarned(c: FeatCtx): Feat[] {
  let seen: string[] = [];
  try { seen = JSON.parse(localStorage.getItem(SEEN) ?? '[]'); } catch { /* none */ }
  const now = earned(c), fresh = FEATS.filter((f) => now.includes(f.id) && !seen.includes(f.id));
  if (fresh.length) try { localStorage.setItem(SEEN, JSON.stringify(now)); } catch { /* fine */ }
  return fresh;
}
export function loadStyle(): Style {
  try { const v = JSON.parse(localStorage.getItem(STYLE) ?? '{}'); return { scarf: v.scarf ?? 'none', crown: v.crown ?? 'none', trail: v.trail ?? 'none', cloth: v.cloth === 'classic' ? 'classic' : 'flowing' }; } catch { return { scarf: 'none', crown: 'none', trail: 'none', cloth: 'flowing' }; }
}
export function saveStyle(s: Style) { try { localStorage.setItem(STYLE, JSON.stringify(s)); } catch { /* fine */ } }

type C = CanvasRenderingContext2D;
export const SCARF: Record<Scarf, string> = { none: '', red: '#b03a2a', blue: '#3a6a9a', gold: '#d8a83a', moss: '#6a8a3a' };

/** What Sprig wears, drawn over him: x, y his feet, h his drawn height, vx how fast he goes. */
export function wearInk(ctx: C, st: Style, x: number, y: number, h: number, face: number, vx: number, t: number, flowing = false) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (st.trail !== 'none' && Math.abs(vx) > 60) {
    for (let i = 1; i <= 5; i++) {
      const tx = x - Math.sign(vx) * i * 12, ty = y - h * 0.4 + Math.sin(t * 8 + i) * 4, a = 0.5 - i * 0.08;
      if (st.trail === 'petals') { ctx.fillStyle = `rgba(216,138,160,${a})`; ctx.beginPath(); ctx.ellipse(tx, ty, 3, 1.6, t * 3 + i, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.fillStyle = `rgba(255,220,120,${a})`; ctx.beginPath(); ctx.arc(tx, ty, 1.8, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  if (st.scarf !== 'none') {
    const nx = x, ny = y - h * 0.62, flap = Math.sin(t * 9) * 3, back = -face;
    ctx.strokeStyle = SCARF[st.scarf]; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(nx - 6, ny); ctx.lineTo(nx + 6, ny); ctx.stroke();
    // (a flowing scarf's tail is the cloth, drawn with Sprig in this colour)
    if (!flowing) { ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(nx + back * 4, ny); ctx.quadraticCurveTo(nx + back * 12, ny + 2 + flap, nx + back * (18 + Math.min(10, Math.abs(vx) / 30)), ny + 6 + flap); ctx.stroke(); }
  }
  if (st.crown !== 'none') {
    const cx = x + face * 1, cy = y - h * 0.98;
    if (st.crown === 'daisy') for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#fff8e8' : '#f0e0a0'; ctx.beginPath(); ctx.arc(cx - 8 + i * 4, cy - (i % 2) * 2, 2.6, 0, Math.PI * 2); ctx.fill(); }
    else if (st.crown === 'acorn') { ctx.fillStyle = '#8a6a3a'; ctx.strokeStyle = '#3a2212'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx - 8, cy + 2); ctx.lineTo(cx - 8, cy - 4); ctx.lineTo(cx - 4, cy - 1); ctx.lineTo(cx, cy - 6); ctx.lineTo(cx + 4, cy - 1); ctx.lineTo(cx + 8, cy - 4); ctx.lineTo(cx + 8, cy + 2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else { ctx.strokeStyle = '#4a3040'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(cx, cy, 9, 3, 0, 0, Math.PI * 2); ctx.stroke(); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 3); ctx.lineTo(cx + Math.cos(a) * 11, cy + Math.sin(a) * 3 - 4); ctx.stroke(); } }
  }
  ctx.restore();
}

/** A feat's wax seal, with its sign; dim if not yet earned. */
export function sealInk(ctx: C, f: Feat, x: number, y: number, got: boolean) {
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha = got ? 1 : 0.35;
  ctx.fillStyle = got ? '#9a2a1a' : '#8a7a6a';
  ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 22 : 24; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,200,0.7)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = ctx.strokeStyle = 'rgba(255,236,210,0.95)'; ctx.lineWidth = 1.8; ctx.beginPath();
  switch (f.seal) {
    case 'leaf': ctx.ellipse(0, 0, 9, 4.5, -0.6, 0, Math.PI * 2); ctx.fill(); break;
    case 'crown': ctx.moveTo(-9, 5); ctx.lineTo(-9, -5); ctx.lineTo(-4, 0); ctx.lineTo(0, -7); ctx.lineTo(4, 0); ctx.lineTo(9, -5); ctx.lineTo(9, 5); ctx.closePath(); ctx.fill(); break;
    case 'flower': for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; ctx.moveTo(0, 0); ctx.ellipse(Math.cos(a) * 5, Math.sin(a) * 5, 4, 2.4, a, 0, Math.PI * 2); } ctx.fill(); break;
    case 'bird': ctx.moveTo(-10, 2); ctx.quadraticCurveTo(-2, -6, 4, -2); ctx.lineTo(11, 4); ctx.moveTo(4, -2); ctx.lineTo(6, -6); ctx.stroke(); break;
    case 'boot': ctx.moveTo(-5, -9); ctx.lineTo(-5, 5); ctx.lineTo(8, 5); ctx.lineTo(8, 1); ctx.lineTo(1, 0); ctx.lineTo(1, -9); ctx.closePath(); ctx.fill(); break;
    case 'thorn': for (let i = 0; i < 3; i++) { ctx.moveTo(-8 + i * 7, 6); ctx.lineTo(-5 + i * 7, -8); ctx.lineTo(-2 + i * 7, 6); } ctx.fill(); break;
    case 'star': for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 4 : 10; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); break;
  }
  ctx.restore();
}
