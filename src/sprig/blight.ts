// The thorn: how far the bramble's sickness has got into Sprig, from 0 to 100.
//
// It creeps in when he falls (a death) and when bramble thorns prick him, and it eases when he lights a lantern,
// finishes a chapter's work or brings a boss down. Every step past a quarter is announced plainly, with what it does:
//   25  Touched: a grey look in his leaf; people notice.
//   50  Thorned: spurs along his arms; his whip strikes one harder.
//   75  Bramble-hearted: his eyes glow red; he carries one heart fewer.
// Where it stands at the end of the road decides how the last page reads.
type C = CanvasRenderingContext2D;

export const BLIGHT = { die: 6, thorn: 2, lantern: -5, token: -3, boss: -15 };
export type Band = 0 | 1 | 2 | 3;
export const bandOf = (c: number): Band => (c >= 75 ? 3 : c >= 50 ? 2 : c >= 25 ? 1 : 0);
export const BAND_NAME = ['Green', 'Touched', 'Thorned', 'Bramble-hearted'] as const;
const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

/** Move the thorn by d; says what changed when a band is crossed (for the banner), or null. */
export function shiftBlight(s: { corruption: number }, d: number): string | null {
  const before = bandOf(s.corruption);
  s.corruption = clamp(s.corruption + d);
  const after = bandOf(s.corruption);
  if (after > before) return [
    '',
    'The thorn has touched Sprig (25%). Lanterns, chapter work and felled bosses ease it.',
    'The thorn grows (50%): his whip strikes harder, and people will see it. Light lanterns to ease it.',
    'Bramble-hearted (75%): one heart fewer. Bring a boss down or light lanterns to turn it back.',
  ][after];
  if (after < before) return ['The thorn lets go: Sprig is green again.', 'The thorn eases (below 50%).', 'The thorn eases (below 75%): his heart is his own again.', ''][after];
  return null;
}

/** What people say, first, when the thorn shows on him. */
export function reaction(band: Band, who: string): string | null {
  if (band === 0) return null;
  const R: Record<string, string[]> = {
    wizard: ['Hm. A grey look to your leaf, little one. Lanterns help, you know.', 'Those spurs are new. Mind what you let grow in you.', 'Your eyes, Sprig. Red as the hound’s. Turn back to the light while you can.'],
    miller: ['You look peaky. Have a sit by the wheel.', 'Watch those thorns on my sails, lad!', 'I’ll… just stand over here, if it’s all the same.'],
    hadeda: ['HAAA. You look tired, small green one.', 'HA-HA! Prickly today, are we?', 'HAAAAA! Keep your thorns off my eggs!'],
  };
  const any = ['You look a little grey around the leaf.', 'Is that a thorn on your arm, Sprig?', 'People step back from Sprig now. They do not say why.'];
  return (R[who] ?? any)[band - 1];
}

/** How the last page reads, by where the thorn stands when the Keeper falls. */
export const ENDING_LINE = [
  'He came home as green as he left, and the lanterns of Goosebridge were lit for him.',
  'He came home a little grey, and in spring he was green again.',
  'He came home with thorns along his arms; the children were careful with him, and he with them.',
  'He came home bramble-hearted. The door was opened to him all the same, and that was the beginning of the cure.',
];

/** The thorn on him: grey in the leaf, spurs, a red glint in the eyes. Drawn over him in world space. */
export function blightInk(ctx: C, x: number, y: number, h: number, face: number, c: number, t: number) {
  const b = bandOf(c);
  if (!b) return;
  ctx.save();
  ctx.globalAlpha = 0.18 + 0.1 * b;
  const g = ctx.createRadialGradient(x, y - h / 2, 4, x, y - h / 2, h * 0.9);
  g.addColorStop(0, 'rgba(60,40,50,0.0)'); g.addColorStop(1, 'rgba(60,40,50,0.6)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y - h / 2, h * 0.55, h * 0.75, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  if (b >= 2) {
    // spurs along his arms and back
    ctx.fillStyle = '#4a3040'; ctx.strokeStyle = '#2a1820'; ctx.lineWidth = 0.8;
    for (let i = 0; i < 4; i++) {
      const sx = x - face * (6 + (i % 2) * 4), sy = y - h * (0.35 + i * 0.12), s = 4 + (i % 2) * 2;
      ctx.beginPath(); ctx.moveTo(sx, sy - 2); ctx.lineTo(sx - face * s, sy - s * 0.6); ctx.lineTo(sx, sy + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  if (b >= 3) {
    const glow = 0.6 + 0.4 * Math.sin(t * 3);
    ctx.fillStyle = `rgba(220,50,30,${0.35 * glow})`; ctx.beginPath(); ctx.arc(x + face * 4, y - h * 0.78, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** A small meter for the HUD, once the thorn has any hold. */
export function blightMeter(ctx: C, x: number, y: number, c: number) {
  if (c <= 0) return;
  ctx.save();
  ctx.fillStyle = 'rgba(58,34,18,0.25)'; ctx.fillRect(x, y, 120, 8);
  ctx.fillStyle = ['#7d9a4a', '#8a8a6a', '#8a5a6a', '#a03040'][bandOf(c)]; ctx.fillRect(x, y, 1.2 * c, 8);
  ctx.strokeStyle = 'rgba(58,34,18,0.6)'; ctx.lineWidth = 1; ctx.strokeRect(x, y, 120, 8);
  for (const m of [25, 50, 75]) { ctx.beginPath(); ctx.moveTo(x + m * 1.2, y); ctx.lineTo(x + m * 1.2, y + 8); ctx.stroke(); }
  ctx.font = 'italic 13px Palatino, Georgia, serif'; ctx.fillStyle = 'rgba(58,34,18,0.85)'; ctx.textAlign = 'left';
  ctx.fillText(`thorn ${c}% · ${BAND_NAME[bandOf(c)]}`, x + 128, y + 8);
  ctx.restore();
}
