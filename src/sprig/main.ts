// Sprig: a side-on exploration RPG in pen and ink.
// Keyboard (the usual keys; the Controls panel lets the player choose others): arrows or A/D to run, Space/Z (or Up/W) to jump, Up/Down on a ladder to climb, E to talk or use a door,
// X/J for the close weapon, C/K for the ranged one, V/L to cast a spell, Q or Tab for the journal. Progress is kept in this browser.
import './sprig.css';
import { Ambience } from '../audio';
import { step, vineTarget, attackBox, BOSSES, type World, type Input, type Player, type NpcId, type BossKind } from './world';
import { enterArea, ENTRIES } from './areas';
import { talk, marks } from './talk';
import { NPC_NAME, setUseKeyLabel } from './scenery';
import { ACTIONS, loadBindings, saveBindings, defaultBindings, bind, unbind, codesOf, jumpCodes, keyName, keysFor, RESERVED, type Action } from './controls';
import { hadedaPortrait } from './cape';
import { Juice, loadPrefs, savePrefs, type Prefs } from './juice';
import { arrivalCard, leavingLine, type Arrival } from './arrive';
import { CHAPTERS, chapterOf, tokenIds, nextChapter, campaignGoal, openingOf, conclusionOf, type Chapter } from './story';
import { yardWorld, YardLog } from './yard';
import { BOOKS, BOOK_ONE, drawBook, bookLength, type Book, type SprigPainter } from './storybook';
import { Prologue, prologueWorld, dawn } from './prologue';
import { MoodTracker } from './mood';
import { GhostTape, GhostPlayer, loadGhost, saveGhost, floorFor, byScore, TrialRun, chaseWorld, courseFor, noteRun, loadRecords, parseChallenge, challengeLink, drawResultCard, fmtTime, finishOf, randomSeed, dailySeed, weeklySeed, dateKey, validSeed, recordKey, TRIAL_NAME, COURSE, type TrialKind, type Challenge } from './trials';
import { Clip, saveBlob } from './clip';
import { Pads, moveFocus } from './pad';
import { ATTACKS, DEFENCE, PARRYABLE, pace, stageOf, type AttackId } from './combat';
import { COMBOS, RANKS, STYLE, rankOf } from './style';
/** The developer overlay, off unless the page is opened with ?debug: hitboxes, hurtboxes, the combat state, and the frame rate. */
const DEBUG = new URLSearchParams(location.search).has('debug');
let fps = 60;
/** Real seconds of slow motion left (a perfect dodge). */
let slowmo = 0;
import { MetricsLog } from './metrics';
const pads = new Pads();
/** What the gamepad holds this frame (merged with the keys and the touch pad). */
let gpHeld = new Set<Action>();
const metrics = new MetricsLog();
/** The frame budget: a running average of draw time; past it for long, the background life is turned down. */
let drawMs = 0, overBudget = 0;
const BUDGET = { ms: 12, hold: 3 };
/** Apply the comfort settings that live on the page itself: contrast, the touch layout. */
function applyPagePrefs() {
  const P = juice.prefs;
  document.body.classList.toggle('contrast', P.contrast);
  overlays.perf = !!P.perf;
  document.body.classList.toggle('touch-swap', P.touch === 'swap');
  document.body.classList.toggle('touch-big', P.big);
  overlays.contrast = P.contrast;
}
/** Skip the prologue (when allowed) or give up a trial: Escape, Start on a pad, or the Skip button. */
function skipNow(): boolean {
  if (pro && (!pro.first || prologueSeen())) { endPrologue(); return true; }
  if (trial && screen === 'play') { void endTrial(true); return true; }
  return false;
}
function toggleFullscreen() {
  const d = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  if (document.fullscreenElement || d.webkitFullscreenElement) (document.exitFullscreen?.() ?? d.webkitExitFullscreen?.());
  else (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.())?.catch?.(() => { /* refused */ });
}
import { FEATS, earned, wardrobe, newlyEarned, loadStyle, saveStyle, giftName, sealInk, type Style } from './feats';
/** What Sprig wears (a scarf, a crown, a trail), unlocked by feats. */
let style: Style = loadStyle();
queueMicrotask(() => { overlays.style = style; });
const featCtx = () => ({ save: trial ? trial.back.save : save, endings: loadEndings(), records: loadRecords(), prologue: prologueSeen() });
/** Announce feats newly earned (one banner names them all). */
function checkFeats() {
  if (pro) return;
  const fresh = newlyEarned(featCtx());
  if (fresh.length) { banner = { text: `Feat: ${fresh.map((f) => f.name + (f.gives ? ` (unlocks ${giftName(f.gives)})` : '')).join(' · ')}`, t: 4.5 }; sfx.chord([523, 784, 1046]); }
}
import { BLIGHT, shiftBlight, bandOf, reaction, ENDING_LINE, BAND_NAME } from './blight';
import { SECRET_AREAS, HADEDA_AREAS, secretId, hadedaId, hint } from './secrets';
/** The thorn moves: say so when it crosses a line, and let its effects take hold. */
function blight(d: number) {
  if (pro || trial) return;
  const said = shiftBlight(save, d);
  persist(); applyStats();
  if (said) banner = { text: said, t: 5 };
}
import { ENDINGS, endingFor, collectEnding, loadEndings, drawVignette, doodle, VIGNETTE, type Ending } from './endings';
/** The defeat card on screen, if any: Sprig is already back at the lantern beneath it. */
let vignette: { e: Ending; t: number; fresh: boolean } | null = null;
/** Time in this place since arriving: the chapter split for the speedrun clock. */
let splitT = 0;
const mood = new MoodTracker();
import { nightOver, captionInk } from './chase-art';
import { surfaceUnder, STEP_SOUND, type Surface } from './surface';
import { VIEW, SEE, ZOOM, setCastKeyLabel, buildLayers, drawWorld, drawHud, drawBanner, drawCard, drawArrival, drawLeaving, drawSprig, drawNpcOnly, gearIcon, overlays, type Layers } from './draw';
import {
  loadSave, writeSave, newSave, exportSave, importSave, restoreBackup, statsOf, gainSap, sapProgress, offerUpgrades, chooseUpgrade, needsPath, choosePath, formOf,
  buy, equip, canBuy, itemOf, SAP, UPGRADES, MAINS, RANGEDS, CHARMS, ARMOURS, SPELLS, GROWTH, MAX_LEVEL, picksOf,
  AREA_NAME, QUESTS, LEVELS, LEVEL_SUGGEST, LEVEL_BOSS, levelOpen, levelCleared, tierOf, type Save, type UpgradeId, type Slot, type Form, type Stats, type AreaId, type QuestId,
  newGamePlus,
} from './rpg';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const ui = document.getElementById('ui') as HTMLDivElement;

let save: Save = loadSave();
let world: World = enterArea(statsOf(save), save.area, save.entry, save);
let layers: Layers = buildLayers(world);
type Screen = 'feats' | 'trials' | 'title' | 'play' | 'paused' | 'levelup' | 'chapter' | 'shop' | 'sprig' | 'talk' | 'journal' | 'levels' | 'controls' | 'story';
let screen: Screen = 'title';
/** Where the shop and Sprig pages go back to. */
let backTo: 'title' | 'play' = 'title';
let camX = 0, camY = 166, lookX = 0;
/** The feel layer: particles, shake, hit-stop and Sprig's idle life. */
const juice = new Juice(loadPrefs());
let banner: { text: string; t: number } | null = null;
let offer: UpgradeId[] = [];
/** A fade between areas: counts down while the next one comes in. */
let fade = 0;
/** The card naming the place Sprig has just come into. */
let arrival: { card: Arrival; t: number; life: number } | null = null;
/** Sprig walking out of a place: the screen darkens, a word says where he goes, then the next place comes in. */
let leaving: { to: AreaId; entry: string; heal: boolean; t: number } | null = null;
/** The word on the dark screen, kept until the next place has faded in. */
let darkWord = '';
const LEAVE = 0.6, ARRIVE = 5.5;
/** The chapter whose pages are open, and where closing them goes. */
let reading: Chapter | null = null, readBack: 'play' | 'levels' = 'play';
/** Whether this visit has named the first place yet. */
let greeted = false;
/** A storybook sequence playing over everything (the world waits), and what follows it. */
let book: { b: Book; t: number; t0: number; then: () => void } | null = null;
function playBook(b: Book, then: () => void = () => {}) {
  book = { b, t: 0, t0: performance.now(), then }; keys.clear();
  if (!save.books.includes(b.id) && !pro && !trial) { save.books.push(b.id); persist(); }
}
function endBook() { if (!book) return; const then = book.then; book = null; keys.clear(); then(); }
/** Sprig in a storybook picture: his own drawing, at a scale, feet at (x, y). */
const bookSprig: SprigPainter = (g, x, y, scale, face, t) => {
  const st = statsOf(save);
  const p = { x: 0, y: 0, w: st.body.w, h: st.body.h, vx: 0, vy: 0, onGround: true, face, invuln: 0, lashT: 0, slingT: 9, stride: 0 } as unknown as Player;
  g.save(); g.translate(x, y); g.scale(scale, scale); g.translate(-st.body.w / 2, -st.body.h); drawSprig(g, p, t, st); g.restore();
  return st.body.h * scale;
};
/** The training yard, while Sprig is in it: what it keeps count of. The save is his own (combinations found here count). */
let yard: { log: YardLog } | null = null;
function startYard() {
  yard = { log: new YardLog() };
  world = yardWorld(statsOf(save)); layers = buildLayers(world); snapCamera();
  fade = 1; keys.clear(); arrival = null;
  banner = { text: 'The training yard. Nothing here is lost; Backspace sets it all back.', t: 4 };
}
function resetYard() {
  if (!yard) return;
  yard.log = new YardLog();
  world = yardWorld(statsOf(save)); layers = buildLayers(world); snapCamera(); keys.clear();
  banner = { text: 'The yard is set back.', t: 1.5 };
}
/** The yard's board: damage per second, the longest chain, what was landed, the last buttons, and the drills. */
function yardBoard() {
  if (!yard) return;
  const L = yard.log, x = VIEW.w - 300, y = 140;
  ctx.save();
  ctx.fillStyle = 'rgba(244,236,220,0.92)'; ctx.strokeStyle = '#3a2212'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, 284, 360, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a2212'; ctx.textAlign = 'left';
  ctx.font = '600 16px Palatino, Georgia, serif'; ctx.fillText('The training yard', x + 14, y + 24);
  ctx.font = '13px Palatino, Georgia, serif';
  const rows = [
    `Damage per second: ${L.dps().toFixed(1)}  (best ${L.best.toFixed(1)})`,
    `Total: ${Math.round(L.total)} · longest chain: ${L.bestChain || '-'}`,
    `Perfect dodges: ${L.perfect} · parries: ${L.parry}`,
    `Landed: ${L.combos.slice(0, 3).join(', ') || '-'}`,
    `Pressed: ${L.presses.slice(0, 8).reverse().join(' ') || '-'}`,
  ];
  rows.forEach((r, i) => ctx.fillText(r, x + 14, y + 50 + i * 20, 258));
  ctx.font = '600 13px Palatino, Georgia, serif'; ctx.fillText('Drills', x + 14, y + 160);
  ctx.font = '13px Palatino, Georgia, serif';
  L.drills.forEach((d, i) => { ctx.fillStyle = d.done ? '#6a7a3a' : '#3a2212'; ctx.fillText(`${d.done ? '✓' : '○'} ${d.text}`, x + 14, y + 182 + i * 20, 258); });
  ctx.fillStyle = 'rgba(58,34,18,0.7)'; ctx.font = 'italic 12px Palatino, Georgia, serif';
  ctx.fillText('Backspace sets it all back · walk west to leave', x + 14, y + 346);
  ctx.restore();
}
/** A chapter's closing pages, due a moment after its boss falls. */
let endPages: { c: Chapter; t: number } | null = null;
let readingEnd = false;

// ── the prologue: played with a throwaway save, so the player's own is never touched ──
const PROLOGUE_KEY = 'sprig.prologue';
const prologueSeen = () => { try { return localStorage.getItem(PROLOGUE_KEY) === 'seen'; } catch { return false; } };
let pro: null | { run: Prologue; first: boolean; out: number; back: { save: Save; world: World; layers: Layers; screen: Screen } } = null;
/** Saves the player's progress, except while the prologue runs on its throwaway save. */
function persist() { if (!pro && !trial) { writeSave(save); checkFeats(); } }
/** A trial under way, on a throwaway save like the prologue's; its result, once over; a challenge from a link. */
let trial: null | { run: TrialRun; clip: Clip; back: { save: Save; world: World; layers: Layers }; tape: GhostTape; ghost: { w: World; gp: GhostPlayer } | null;
  /** Boss Rush: the places of the bosses to face, which one now, and a moment's pause after each falls. */
  rush: { areas: AreaId[]; i: number; next: number; stats: Stats } | null } = null;
/** Bosses already beaten, by the place each waits in (the rush faces only these). */
const beatenPlaces = () => (Object.entries(LEVEL_BOSS) as [AreaId, BossKind][]).filter(([, k]) => k === 'huntmaster' ? save.bossBeaten : save.bosses.includes(k)).map(([a]) => a);
/** A rush stage: the boss's place, the work done, Sprig just inside the arena. */
function rushWorld(stats: Stats, area: AreaId): World {
  const copy = newSave(); copy.tokens = CHAPTERS.flatMap((c) => tokenIds(c.area));
  const w = enterArea(stats, area, Object.keys(ENTRIES[area])[0], copy), a = w.boss!.arena;
  w.foes = []; w.turrets = [];
  w.player.x = (a.x0 + a.x1) / 2 - (w.boss!.x > (a.x0 + a.x1) / 2 ? 160 : -160); w.player.y = a.floor - w.player.h;
  w.spawn = { x: w.player.x, y: w.player.y };
  return w;
}
let result: null | { kind: TrialKind; seed: number; won: boolean; t: number; best: number | null; pb: boolean; date: string; why: string | null; clip: Blob | null; clipExt: string } = null;
let challenge: Challenge | null = parseChallenge(location.search);
function startTrial(kind: TrialKind, seed: number) {
  if (!validSeed(seed)) return;
  metrics.trial(kind);
  const back = trial ? trial.back : { save, world, layers };
  trial?.clip.drop();
  const own = statsOf(back.save);
  save = newSave();
  const st = statsOf(save);
  let variant = 0, ghost: { w: World; gp: GhostPlayer } | null = null, rush: NonNullable<typeof trial>['rush'] = null;
  if (kind === 'ascent') world = floorFor(st, seed, 0);
  else if (kind === 'rush') {
    // the rush is fought as Sprig is now, against the bosses he has beaten, in the order he met them
    const areas = beatenPlaces().sort((a, b) => LEVELS.indexOf(a) - LEVELS.indexOf(b));
    rush = { areas, i: 0, next: 0, stats: own };
    world = rushWorld(own, areas[0]);
  } else {
    variant = courseFor(seed, st).variant;
    world = chaseWorld(st, seed, variant);
    const tape = loadGhost(kind, seed);
    if (tape) ghost = { w: chaseWorld(st, seed, variant), gp: new GhostPlayer(tape) };
  }
  layers = buildLayers(world); snapCamera();
  trial = { run: new TrialRun(kind, seed, variant), clip: new Clip(), back, tape: new GhostTape(), ghost, rush };
  overlays.ghost = ghost ? ghost.w.player : null;
  trial.clip.start(canvas);
  banner = null; arrival = null; vignette = null; fade = 1; keys.clear(); result = null;
  show('play');
}
/** After each step of a trial: the ghost, the director, the climb's next floor, the rush's next boss. True when the run is over. */
function trialStep(inp: Input): boolean {
  const t = trial!, r = t.run;
  t.tape.push(inp);
  if (t.ghost) { const g = t.ghost.gp.next(); if (g) step(t.ghost.w, g, DT); }
  r.events(world); r.update(world, DT);
  if (t.rush) {
    if (world.events.some((e) => e.kind === 'bossFell')) t.rush.next = 1.6;
    if (t.rush.next > 0 && (t.rush.next -= DT) <= 0) {
      t.rush.i++;
      if (t.rush.i >= t.rush.areas.length) { r.over = true; r.won = true; }
      else { const hp = world.player.hp; world = rushWorld(t.rush.stats, t.rush.areas[t.rush.i]); world.player.hp = Math.min(world.stats.hearts, hp + 1); layers = buildLayers(world); snapCamera(); banner = { text: `Boss ${t.rush.i + 1} of ${t.rush.areas.length}: ${BOSSES[world.boss!.kind].name}`, t: 2.5 }; }
    }
  }
  if (r.kind === 'ascent' && r.cleared && !r.over) {
    r.nextFloor();
    world = floorFor(statsOf(save), r.seed, r.floor); layers = buildLayers(world); snapCamera();
    banner = { text: `Floor ${r.floor + 1}`, t: 1.4 }; sfx.chord([523, 659, 784]);
  }
  if (r.over) { acc = 0; void endTrial(); return true; }
  return false;
}
/** The run is over: note it, keep the clip, show the card. */
async function endTrial(abandon = false) {
  if (!trial) return;
  const t = trial, r = t.run;
  trial = null; overlays.ghost = null;
  save = t.back.save; world = t.back.world; layers = t.back.layers; snapCamera();
  if (abandon) { t.clip.drop(); show('trials'); return; }
  const scored = byScore(r.kind);
  const pb = noteRun(r.kind, r.seed, scored || r.won, r.score);
  if (pb && r.won && !scored && r.kind !== 'rush') saveGhost(r.kind, r.seed, t.tape);
  if (!r.won && r.why === 'caught') { const fresh = collectEnding('caught'); if (fresh) banner = { text: 'A new unfortunate ending: The Hound\u2019s Supper', t: 3 }; }
  const best = loadRecords()[recordKey(r.kind, r.seed)]?.best ?? null;
  result = { kind: r.kind, seed: r.seed, won: scored || r.won, t: r.score, best, pb, date: dateKey(new Date()), why: r.why, clip: null, clipExt: t.clip.ext };
  show('trials'); checkFeats();
  const blob = await t.clip.stop();
  if (result && result.seed === r.seed) { result.clip = blob; if (screen === 'trials') trialsPanel(); }
}
const freshSave = () => save.visited.length <= 1 && !save.met.length && !save.bosses.length && save.level <= 1;
function startPrologue(first: boolean) {
  pro = {
    run: new Prologue({ move: `${keysFor(binds, 'left')} / ${keysFor(binds, 'right')}`, jump: keysFor(binds, 'jump'), root: keysFor(binds, 'root'), lash: keysFor(binds, 'lash'), grapple: keysFor(binds, 'grapple') }),
    first, out: 0, back: { save, world, layers, screen: first ? 'title' : backTo },
  };
  save = newSave();
  world = prologueWorld(statsOf(save)); layers = buildLayers(world); snapCamera();
  juice.doze(); banner = null; arrival = null; fade = 1; keys.clear();
  show('play');
}
/** The end of the prologue (or skipping it): back to the player's own save; the first time, on into Hollow Green. */
function endPrologue() {
  if (!pro) return;
  const { back, first } = pro;
  pro = null;
  try { localStorage.setItem(PROLOGUE_KEY, 'seen'); } catch { /* private mode */ }
  save = back.save; banner = null; fade = 1; keys.clear();
  if (first) {
    save.area = 'green'; save.entry = 'start';
    world = enterArea(statsOf(save), 'green', 'start', save); layers = buildLayers(world); snapCamera();
    greeted = true; arrival = { card: arrivalCard(save, 'green', 'green'), t: ARRIVE, life: ARRIVE };
    show('play');
  } else {
    world = back.world; layers = back.layers; snapCamera();
    show('journal');
  }
}
/** Who Sprig is talking to. */
let talking: NpcId | null = null;
/** Which shelf of the stall is open. */
let shopTab: 'weapons' | 'armour' | 'spells' | 'charms' = 'weapons';

const FORM_NAME: Record<Form, string> = { little: 'Little Sprig', sprig: 'Sprig', scout: 'Sprig the Scout', knight: 'Sprig the Bramble-Knight', bloom: 'Sprig in Bloom' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

// ── input ──
const keys = new Set<string>();
/** The player's chosen keys (the Controls panel changes them), and the actions the touch pad is holding. */
let binds = loadBindings();
const padHeld = new Set<Action>();
/** While the Controls panel waits for a key: which action, and which of its two slots. */
let listening: { action: Action; slot: 0 | 1 } | null = null;
const held = (a: Action) => padHeld.has(a) || gpHeld.has(a) || codesOf(binds, a).some((c) => keys.has(c));
const is = (a: Action, code: string) => binds[a].includes(code);
/** Key names on the HUD and the in-world prompts follow the player's keys. */
const labelKeys = () => { setUseKeyLabel(keyName(codesOf(binds, 'use')[0] ?? null)); setCastKeyLabel(keyName(codesOf(binds, 'cast')[0] ?? null)); };
labelKeys();
// on a ladder, Up climbs rather than jumps
const input = (): Input => {
  const climbing = world.player.climbing;
  return { left: held('left'), right: held('right'), jump: padHeld.has('jump') || gpHeld.has('jump') || jumpCodes(binds, climbing, juice.prefs.upJump).some((c) => keys.has(c)), lash: held('lash'), sling: held('sling'), up: held('up'), down: held('down'), interact: held('use'), cast: held('cast'), root: held('root'), dash: held('dash'), grapple: held('grapple') };
};
window.addEventListener('keydown', (e) => {
  sound.unlock(); sfx.unlock();
  // any key skips a storybook sequence
  if (book) { e.preventDefault(); if (book.t > 0.3) endBook(); return; }
  // any key clears a defeat card (the key still does its work)
  if (vignette && vignette.t > 0.15) vignette = null;
  // the Controls panel, waiting for a key: Escape cancels, Backspace or Delete clears the slot, anything else is taken
  if (screen === 'controls' && listening) {
    e.preventDefault();
    if (e.code === 'Escape') { listening = null; controlsPanel(); return; }
    if (e.code === 'Backspace' || e.code === 'Delete') unbind(binds, listening.action, listening.slot);
    else if (RESERVED.has(e.code)) { controlsPanel(`${keyName(e.code)} is kept for pausing and choices, and cannot be taken.`); return; }
    else { const lost = bind(binds, listening.action, listening.slot, e.code); if (lost) { listening = null; saveBindings(binds); labelKeys(); controlsPanel(`${keyName(e.code)} was taken from ${ACTIONS.find((x) => x.id === lost)!.name}.`); return; } }
    listening = null; saveBindings(binds); labelKeys(); controlsPanel();
    return;
  }
  if (screen === 'play' && (['left', 'right', 'jump', 'up', 'down', 'journal'] as Action[]).some((a) => is(a, e.code))) e.preventDefault();
  if (e.repeat) return;
  if (is('sound', e.code)) { sound.setEnabled(!sound.enabled); sfx.on = sound.enabled; saveSound(); return; }
  if (screen === 'levelup' && /^Digit[1-3]$/.test(e.code)) { ui.querySelectorAll<HTMLButtonElement>('[data-pick]')[Number(e.code.slice(5)) - 1]?.click(); return; }
  if ((screen === 'shop' || screen === 'sprig' || screen === 'journal' || screen === 'talk' || screen === 'controls') && e.code === 'Escape') { show(screen === 'talk' ? 'play' : backTo); return; }
  if (screen === 'journal' && is('journal', e.code)) { e.preventDefault(); show('play'); return; }
  if (screen === 'talk' && /^Digit[1-4]$/.test(e.code)) { ui.querySelectorAll<HTMLButtonElement>('[data-choice]')[Number(e.code.slice(5)) - 1]?.click(); return; }
  if (screen !== 'play' && screen !== 'paused') return; // the panels take their own keys (Tab, Enter)
  if (screen === 'play' && is('journal', e.code)) { e.preventDefault(); backTo = 'play'; show('journal'); return; }
  if (yard && screen === 'play' && e.code === 'Backspace') { e.preventDefault(); resetYard(); return; }
  if (yard && screen === 'play') { const a = ACTIONS.find((x) => is(x.id, e.code)); if (a && !['pause', 'journal', 'sound'].includes(a.id)) yard.log.press(keyName(e.code)); }
  keys.add(e.code);
  if (pro && !pro.run.awake && screen === 'play') pro.run.wake();
  if ((pro || (trial && screen === 'play')) && (is('pause', e.code) || e.code === 'Escape') && skipNow()) return;
  if (is('pause', e.code) || e.code === 'Escape') { show(screen === 'play' ? 'paused' : 'play'); }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); padHeld.clear(); });
// the touch pad holds actions, not keys, so it works whatever keys the player has chosen
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-act]')) {
  const act = b.dataset.act as Action;
  const down = (ev: Event) => { ev.preventDefault(); sound.unlock(); sfx.unlock(); padHeld.add(act); };
  const up = (ev: Event) => { ev.preventDefault(); padHeld.delete(act); };
  b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
}
canvas.addEventListener('pointerdown', () => { sound.unlock(); sfx.unlock(); if (book) { if (book.t > 0.3) endBook(); return; } if (screen === 'paused') show('play'); });
// touch screens: a journal button (the keyboard uses Q or Tab); a second tap closes it again
document.querySelector<HTMLButtonElement>('[data-journal]')?.addEventListener('pointerdown', (ev) => {
  ev.preventDefault(); sound.unlock(); sfx.unlock();
  if (screen === 'play') { backTo = 'play'; show('journal'); } else if (screen === 'journal') show('play');
});

/** Poll the gamepad: held actions for play; Start, Back and the menu moves as presses. */
function gamepad() {
  const f = pads.poll();
  gpHeld = screen === 'play' ? f.held : new Set();
  if (!f.connected || !f.pressed.size) return;
  sound.unlock(); sfx.unlock();
  if (vignette) vignette = null;
  if (pro && !pro.run.awake && screen === 'play') pro.run.wake();
  if (f.pressed.has('start')) { if (!skipNow()) show(screen === 'play' ? 'paused' : 'play'); return; }
  if (f.pressed.has('back') && (screen === 'play' || screen === 'journal') && !pro && !trial) { backTo = 'play'; show(screen === 'play' ? 'journal' : 'play'); return; }
  if (screen === 'play') return;
  if (screen === 'paused') { if (f.pressed.has('a') || f.pressed.has('b')) show('play'); return; }
  if (f.pressed.has('up') || f.pressed.has('left')) moveFocus(ui, -1);
  if (f.pressed.has('down') || f.pressed.has('right')) moveFocus(ui, 1);
  if (f.pressed.has('a')) (document.activeElement as HTMLElement | null)?.click();
  if (f.pressed.has('b')) ui.querySelector<HTMLButtonElement>('[data-back], [data-go="title"], [data-go="play"], [data-menu]')?.click();
}
document.querySelector<HTMLButtonElement>('[data-skip]')?.addEventListener('pointerdown', (ev) => { ev.preventDefault(); skipNow(); });
document.querySelector<HTMLButtonElement>('[data-full]')?.addEventListener('pointerdown', (ev) => { ev.preventDefault(); toggleFullscreen(); });
function startRun() {
  if (world.state !== 'play') { save.area = 'green'; save.entry = 'start'; world = enterArea(statsOf(save), 'green', 'start', save); layers = buildLayers(world); snapCamera(); }
  keys.clear();
  if (!greeted) { greeted = true; arrival = { card: arrivalCard(save, save.area, save.area), t: ARRIVE, life: ARRIVE }; }
  show('play');
}
/** Walk out of one area into the next: a short fade, and the new place comes in where the way leads. */
function travel(to: AreaId, entry: string) {
  yard = null;
  const hp = world.player.hp, from = save.area;
  if (to !== from) { splitT = 0; metrics.arrived(to, save.visited.includes(to)); }
  save.area = to; save.entry = entry;
  if (!save.visited.includes(to)) save.visited.push(to);
  persist();
  world = enterArea(statsOf(save), to, entry, save, hp);
  layers = buildLayers(world);
  snapCamera(); fade = 1; keys.clear();
  banner = null;
  if (to !== from) arrival = { card: arrivalCard(save, to, from), t: ARRIVE, life: ARRIVE };
  // the first time a chapter's place is reached, its pages open before play goes on
  const ch = chapterOf(to);
  if (ch && !save.read.includes(ch.n) && screen === 'play') { reading = ch; readBack = 'play'; show('story'); }
}
/** Begin walking out: darken, name the leaving, then travel. */
function depart(to: AreaId, entry: string, heal = false) {
  if (leaving) return;
  leaving = { to, entry, heal, t: LEAVE }; darkWord = leavingLine(save.area, to); keys.clear();
}
function snapCamera() {
  const p = world.player;
  camX = Math.max(0, Math.min(world.width - SEE.w, p.x + p.w / 2 - SEE.w * (pro || trial ? 0.58 : 0.4) + p.face * (pro || trial ? 28 : 70)));
  camY = Math.max(0, Math.min(world.height - SEE.h, p.y + p.h / 2 - SEE.h * 0.6));
}

// ── sound ──
const SOUND_KEY = 'goosebridge.sound';
const sound = new Ambience((() => { try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; } })());
const saveSound = () => { try { localStorage.setItem(SOUND_KEY, sound.enabled ? 'on' : 'off'); } catch { /* private mode */ } };
document.addEventListener('visibilitychange', () => sound.onVisibility());
const sfx = {
  ctx: null as AudioContext | null, on: sound.enabled, out: null as GainNode | null,
  unlock() { if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; } const AC = window.AudioContext; if (!AC) return; this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = 0.5; this.out.connect(this.ctx.destination); },
  tone(f0: number, f1: number, dur: number, type: OscillatorType = 'sine', gain = 0.12) {
    const c = this.ctx; if (!c || !this.on || !this.out) return; const t = c.currentTime;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur: number, f: number, gain = 0.12) {
    const c = this.ctx; if (!c || !this.on || !this.out) return; const t = c.currentTime;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = c.createBufferSource(); src.buffer = buf; const flt = c.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = f; flt.Q.value = 1.2;
    const g = c.createGain(); g.gain.value = gain; src.connect(flt); flt.connect(g); g.connect(this.out); src.start(t);
  },
  chord(fs: number[]) { fs.forEach((f, i) => setTimeout(() => this.tone(f, f, 0.5, 'sine', 0.07), i * 120)); },
};

// ── what happens in a run feeds the save ──
/** His feet: a footfall each half-stride on the ground, sounding of what he runs on; and the grapple's line creaking in. */
let lastFoot = 0, reelLen = 0, reelT = 0;
function footfall(sf: Surface, loud = 1) {
  const S = STEP_SOUND[sf];
  sfx.noise(S.dur * (loud > 1 ? 1.6 : 1), S.f * (0.9 + Math.random() * 0.2), S.gain * loud);
  if (S.knock) sfx.tone(S.knock, S.knock * 0.7, 0.05, 'triangle', S.gain * 0.8 * loud);
}
function feetAndLine(w: World) {
  const p = w.player, foot = Math.floor(p.stride / Math.PI);
  if (p.onGround && !p.burrow && Math.abs(p.vx) > 20) { if (foot !== lastFoot) footfall(surfaceUnder(w)); }
  lastFoot = foot;
  const sw = p.swing;
  if (sw?.by === 'grapple' && sw.len < reelLen - 0.5) { reelT += DT; if (reelT > 0.07) { reelT = 0; sfx.tone(1500, 1150, 0.025, 'square', 0.01); } }
  reelLen = sw?.len ?? 0;
}

function onEvents(w: World) {
  const mul = w.stats.sapMul;
  juice.events(w);
  feetAndLine(w);
  if (juice.prefs.numbers) for (const e of w.events) {
    if ((e.kind === 'hit' || e.kind === 'bossHit') && e.v) w.floats.push({ x: e.x + (Math.random() - 0.5) * 16, y: e.y - 8, text: String(Math.round(e.v * 10) / 10), t: 0.4 });
  }
  for (const e of w.events) {
    switch (e.kind) {
      case 'jump': sfx.tone(300, 620, 0.14, 'triangle', 0.08); break;
      case 'bounce': sfx.tone(260, 900, 0.28, 'triangle', 0.09); sfx.noise(0.08, 2200, 0.05); break;
      case 'vine': sfx.noise(0.1, 3200, 0.1); sfx.tone(180, 140, 0.18, 'triangle', 0.05); break;
      case 'unvine': sfx.noise(0.06, 1400, 0.04); break;
      case 'skid': sfx.noise(0.16, 700, 0.06); break;
      case 'sprout': sfx.tone(520, 880, 0.16, 'triangle', 0.06); sfx.noise(0.05, 4200, 0.03); break;
      case 'bridge': sfx.tone(150, 300, 0.5, 'triangle', 0.07); sfx.noise(0.4, 900, 0.05); break;
      case 'burrow': sfx.noise(0.22, 500, 0.1); sfx.tone(200, 90, 0.2, 'sine', 0.06); break;
      case 'unburrow': sfx.noise(0.16, 800, 0.08); sfx.tone(160, 420, 0.18, 'sine', 0.06); break;
      case 'bark': sfx.tone(140, 110, 0.14, 'square', 0.04); sfx.noise(0.08, 1200, 0.06); break;
      case 'unbark': sfx.noise(0.12, 1800, 0.04); break;
      case 'crumble': sfx.noise(0.25, 600, 0.06); sfx.tone(120, 70, 0.3, 'triangle', 0.04); break;
      case 'caught': sfx.noise(0.18, 1400, 0.12); sfx.tone(220, 90, 0.25, 'sawtooth', 0.05); break;
      case 'snap': sfx.noise(0.07, 3400, 0.14); sfx.tone(300, 120, 0.12, 'square', 0.05); break;
      case 'leap': sfx.noise(0.2, 900, 0.06); break;
      case 'lost': sfx.tone(520, 160, 0.9, 'triangle', 0.05); break;
      case 'gift': sfx.chord([523, 659, 784]); break;
      case 'land': footfall(surfaceUnder(w), 1.8 + Math.min(1, (e.n ?? 0) / 800)); break;
      case 'lash': {
        // each attack has its own whoosh (a little different every time), and the heavy ones a low note under it
        const A = ATTACKS[(e.id as AttackId) ?? 'lash1'] ?? ATTACKS.lash1, v = 0.92 + Math.random() * 0.16;
        sfx.noise(A.sound.d, A.sound.f * v, 0.1); if (A.sound.tone) sfx.tone(A.sound.tone * v, A.sound.tone * 0.6, A.sound.d, 'triangle', 0.05);
        break;
      }
      case 'dash': sfx.noise(0.14, 1700, 0.07); sfx.tone(420, 260, 0.1, 'triangle', 0.03); break;
      case 'grapple': sfx.noise(0.1, e.id === 'miss' ? 1200 : 2600, 0.06); sfx.tone(e.id === 'miss' ? 300 : 520, e.id === 'miss' ? 200 : 700, 0.12, 'triangle', 0.04); break;
      case 'yank': sfx.tone(260, 160, 0.14, 'square', 0.04); sfx.noise(0.08, 900, 0.08); break;
      case 'zipped': sfx.noise(0.08, 1400, 0.06); break;
      case 'latch': sfx.tone(180, 120, 0.3, 'square', 0.04); sfx.noise(0.3, 600, 0.12); break;
      case 'wallJump': sfx.tone(340, 640, 0.12, 'triangle', 0.07); sfx.noise(0.05, 1800, 0.05); break;
      case 'hookFail': sfx.tone(300, 200, 0.2, 'triangle', 0.04); break;
      case 'hookRun': {
        sfx.chord([523, 659, 784, 1047]);
        if (!trial && !save.hookRuns.includes(save.area)) { save.hookRuns.push(save.area); addSap(e.sap ?? 0); banner = { text: `Across the knots without touching the ground · +${e.sap} sap`, t: 2.6 }; persist(); }
        else banner = { text: 'Across the knots again', t: 1.6 };
        break;
      }
      case 'perfect': if (juice.prefs.slow) slowmo = DEFENCE.perfect.slow; sfx.tone(880, 440, 0.4, 'sine', 0.07); sfx.noise(0.25, 5200, 0.04); break;
      case 'parry': sfx.tone(1200, 1500, 0.08, 'square', 0.04); sfx.tone(600, 900, 0.16, 'triangle', 0.06); sfx.noise(0.05, 5000, 0.08); break;
      case 'combo': if (e.id && !pro && !trial) {
          // found for the first time: named in the journal, and a little sap for the finding
          const first = !save.combos[e.id];
          save.combos[e.id] = (save.combos[e.id] ?? 0) + 1;
          if (first) { const name = COMBOS.find((c) => c.id === e.id)?.name ?? ''; banner = { text: `A new combination: ${name} · written in the journal · +${COMBO_FIND} sap`, t: 3 }; addSap(COMBO_FIND); }
        }
        if (juice.prefs.style) { sfx.chord([392, 494, 587]); w.floats.push({ x: e.x, y: e.y - 26, text: COMBOS.find((c) => c.id === e.id)?.name ?? '', t: 0, gold: true }); } break;
      case 'aimed': sfx.noise(0.16, 1100, 0.09); sfx.tone(380, 760, 0.16, 'triangle', 0.06); break;
      case 'drawn': sfx.tone(660, 990, 0.12, 'triangle', 0.05); break;
      case 'plunge': sfx.tone(80, 40, 0.4, 'sine', 0.14); sfx.noise(0.3, 400, 0.14); break;
      case 'thornBounce': sfx.tone(300 + (e.n ?? 1) * 40, 820, 0.2, 'triangle', 0.08); sfx.noise(0.06, 2600, 0.06); break;
      case 'sling': sfx.noise(0.12, 1500, 0.07); sfx.tone(520, 880, 0.1, 'triangle', 0.04); break;
      case 'thud': sfx.noise(0.05, 600, 0.05); break;
      case 'arena': banner = { text: BOSSES[(e.id as BossKind) ?? 'huntmaster'].wake, t: 3 }; hornCall(); break;
      case 'horn': hornCall(); break;
      case 'stomp': sfx.tone(90, 40, 0.5, 'sine', 0.16); sfx.noise(0.3, 300, 0.14); break;
      case 'bossHit': sfx.tone(220, 120, 0.14, 'square', 0.06); sfx.noise(0.06, 900, 0.12); break;
      case 'bossFell': { const k = (e.id as BossKind) ?? 'huntmaster'; if (k === 'huntmaster') save.bossBeaten = true; else if (!save.bosses.includes(k)) save.bosses.push(k); if (k === 'keeper' && !trial) save.bestTime = save.bestTime === null ? save.playTime : Math.min(save.bestTime, save.playTime);
        persist(); blight(BLIGHT.boss);
        { const ch = chapterOf(save.area); if (ch && !trial && !pro && conclusionOf(ch).length) endPages = { c: ch, t: 4.2 }; }
        // the level is cleared: the road home opens, and the next level with it
        const next = LEVELS[LEVELS.indexOf(save.area) + 1];
        banner = { text: k === 'huntmaster' ? BOSSES[k].fall : k === 'keeper' ? `${BOSSES[k].fall} Fourteen houses rise at low tide. ${ENDING_LINE[bandOf(save.corruption)]}` : `${BOSSES[k].fall} The road home is open${next ? `, and Chapter ${tierOf(next)} with it` : ''}.`, t: 5 }; } sfx.tone(180, 60, 1.2, 'sawtooth', 0.06); setTimeout(() => sfx.chord([392, 494, 587, 784]), 700); addSap(e.sap ?? Math.round(SAP.huntmaster * mul)); break;
      case 'block': sfx.tone(1400, 1100, 0.12, 'square', 0.04); sfx.noise(0.04, 3000, 0.06); break;
      case 'throw': sfx.noise(0.16, 1800, 0.06); break;
      case 'bud': sfx.tone(500, 760, 0.12, 'triangle', 0.04); break;
      case 'hit': { const hv = e.n ?? 0, v = 0.94 + Math.random() * 0.12; sfx.tone((hv ? 140 : 180) * v, 70, 0.12 + hv * 0.05, 'square', 0.06); sfx.noise(0.05 + hv * 0.04, (hv ? 600 : 900) * v, 0.12 + hv * 0.03); break; }
      case 'fell': sfx.tone(240, 70, 0.3, 'triangle', 0.08); addSap(e.sap ?? Math.round(SAP[e.foe ?? 'levy'] * mul)); break;
      case 'nectar': sfx.tone(660, 990, 0.2, 'sine', 0.07); setTimeout(() => sfx.tone(990, 1320, 0.25, 'sine', 0.05), 90); break;
      case 'chain': banner = { text: e.n! >= 6 ? 'Hunt chain! Sap ×3' : 'Hunt chain! Sap ×2', t: 1.8 }; sfx.chord(e.n! >= 6 ? [523, 659, 784] : [440, 554]); break;
      case 'sweep': break;
      case 'talk': talking = e.id as NpcId; if (!save.met.includes(talking)) { /* marked as met after the first words */ } show('talk'); break;
      case 'item':
        if (e.id?.startsWith('egg')) { if (!save.eggs.includes(e.id)) save.eggs.push(e.id); banner = { text: `A hadeda egg! (${save.eggs.length} of 3)`, t: 2.6 }; }
        else { if (e.id && !save.sails.includes(e.id)) save.sails.push(e.id); banner = { text: `One of the Miller\u2019s sails! (${save.sails.length} of 4)`, t: 2.6 }; }
        persist(); sfx.chord([523, 659, 784]); break;
      case 'chest': if (e.id && !save.chests.includes(e.id)) save.chests.push(e.id); persist(); sfx.tone(300, 600, 0.3, 'triangle', 0.07); break;
      case 'gate': if (e.id && !save.gates.includes(e.id)) save.gates.push(e.id); persist(); banner = { text: 'The bramble breaks!', t: 2.2 }; sfx.noise(0.5, 700, 0.18); break;
      case 'collar': save.collars++; persist(); sfx.tone(800, 1000, 0.12, 'triangle', 0.06); break;
      case 'exit': sfx.noise(0.2, 900, 0.05); break;
      case 'tower': sfx.noise(0.5, 350, 0.18); sfx.tone(160, 60, 0.6, 'square', 0.05); addSap(e.sap ?? 6); break;
      case 'locked': sfx.tone(220, 180, 0.2, 'triangle', 0.06); break;
      case 'token': {
        if (e.id && !save.tokens.includes(e.id)) { save.tokens.push(e.id); blight(BLIGHT.token); } persist();
        const o = w.objective, ch = chapterOf(save.area);
        banner = { text: o && o.got >= o.need ? `${ch?.token.many ?? 'Done'}: ${o.need} of ${o.need}. The way to ${ch ? BOSSES[LEVEL_BOSS[save.area]!].name : 'the boss'} is open.` : `${ch?.token.done ?? 'Found'} (${o?.got ?? 1} of ${o?.need ?? 1})`, t: 3 };
        sfx.chord(o && o.got >= o.need ? [392, 523, 659, 784] : [523, 659]); break;
      }
      case 'yard': if (screen === 'play' && !yard && !pro && !trial) { sfx.chord([330, 440]); startYard(); } break;
      case 'waystone': if (screen === 'play') { sfx.chord([392, 523]); backTo = 'play'; show('levels'); } break;
      case 'hadeda': // the hadeda's call: a loud, falling ha-ha-haaa as it takes off
        if (e.id && !pro && !trial && !save.secrets.includes(hadedaId(e.id as AreaId))) { save.secrets.push(hadedaId(e.id as AreaId)); persist(); }
        [0, 170, 360].forEach((d, i) => setTimeout(() => sfx.tone(620 - i * 60, 420 - i * 50, 0.22 + i * 0.08, 'sawtooth', 0.045), d));
        break;
      case 'cast':
        if (e.id === 'mend') sfx.chord([660, 880, 1100]);
        else if (e.id === 'gust') { sfx.noise(0.5, 1200, 0.14); sfx.tone(300, 900, 0.4, 'triangle', 0.05); }
        else { sfx.noise(0.3, 500, 0.16); sfx.tone(140, 70, 0.4, 'sawtooth', 0.06); }
        break;
      case 'hurt': sfx.tone(160, 70, 0.3, 'sawtooth', 0.06); if (e.id === 'thorn') blight(BLIGHT.thorn); break;
      case 'leaf': sfx.tone(1320, 1760, 0.12, 'sine', 0.07); setTimeout(() => sfx.tone(1760, 2200, 0.16, 'sine', 0.06), 70); save.leaves++; addSap(Math.max(1, Math.round(SAP.leaf * mul))); break;
      case 'lantern': banner = { text: save.corruption > 0 ? 'A lantern lit: you will wake here, and the thorn eases' : 'A lantern lit: you will wake here', t: 2.6 }; blight(BLIGHT.lantern); sfx.tone(660, 655, 1.4, 'sine', 0.07); sfx.tone(990, 985, 1.2, 'sine', 0.04); break;
      case 'die': { const en = endingFor(e.id ?? 'thorn'); vignette = { e: en, t: 0, fresh: collectEnding(en.id) }; sfx.tone(300, 110, 0.6, 'triangle', 0.08); blight(BLIGHT.die); break; }
      case 'secret': if (e.id && !save.secrets.includes(e.id)) { save.secrets.push(e.id); persist(); } banner = { text: `A secret: a pressed flower (${save.secrets.filter((x) => x.startsWith('secret:')).length} of ${SECRET_AREAS.length})`, t: 3 }; sfx.chord([659, 880, 1175]); break;
      case 'phase': banner = { text: e.id ?? 'It changes!', t: 2.8 }; sfx.tone(110, 55, 1.2, 'sawtooth', 0.08); sfx.noise(0.8, 260, 0.16); break;
      case 'spike': sfx.noise(0.5, 180, 0.06); break;
      case 'clear':
        save.runs++;
        persist(); sfx.chord([523, 659, 784, 1046]);
        show(save.pending > 0 ? 'levelup' : 'chapter');
        break;
    }
  }
}
/** The Hunt-Master's horn: a long low call, rising and falling. */
function hornCall() { sfx.tone(146, 164, 0.9, 'sawtooth', 0.05); setTimeout(() => sfx.tone(164, 110, 0.9, 'sawtooth', 0.05), 600); }
function addSap(n: number) {
  if (trial) return;
  const gained = gainSap(save, n);
  persist();
  if (gained > 0 && screen === 'play') { sfx.chord([392, 523, 659]); show('levelup'); }
}
/** After choices: Sprig's new stats take effect at once, keeping his place, and a new form shows itself. */
function applyStats() {
  const before = world.stats, after = statsOf(save), p = world.player;
  world.stats = after;
  if (after.body.h !== p.h) { p.y += p.h - after.body.h; p.h = after.body.h; p.w = after.body.w; }
  p.hp = Math.min(after.hearts, p.hp + Math.max(0, after.hearts - before.hearts));
  if (after.form !== before.form) banner = { text: `Sprig grows: ${FORM_NAME[after.form]}`, t: 3 };
}

// ── the panels over the game ──
function show(s: Screen) {
  screen = s; keys.clear();
  const skip = document.querySelector<HTMLButtonElement>('[data-skip]');
  if (skip) { skip.hidden = !(s === 'play' && (trial || (pro && (!pro.first || prologueSeen())))); skip.textContent = trial ? 'Give up' : 'Skip'; }
  ui.hidden = s === 'play' || s === 'paused';
  if (ui.hidden) { ui.innerHTML = ''; canvas.focus(); return; }
  if (s === 'title') titlePanel();
  else if (s === 'trials') trialsPanel();
  else if (s === 'feats') featsPanel();
  else if (s === 'levelup') levelPanel();
  else if (s === 'chapter') chapterPanel();
  else if (s === 'talk') talkPanel();
  else if (s === 'journal') journalPanel();
  else if (s === 'shop') shopPanel();
  else if (s === 'sprig') sprigPanel();
  else if (s === 'levels') levelsPanel();
  else if (s === 'controls') { listening = null; controlsPanel(); }
  else if (s === 'story') storyPanel();
  ui.querySelector<HTMLElement>('[autofocus], button')?.focus();
}
function sapBar() {
  const { into, need } = sapProgress(save);
  return `<div class="sap" title="Sap toward the next level"><b>Level ${save.level}</b><span class="bar"><i style="width:${Math.round((100 * into) / need)}%"></i></span>${save.level >= MAX_LEVEL ? 'full grown' : `${into} / ${need} sap`}</div>`;
}
function titlePanel() {
  ui.innerHTML = `<section class="panel">
    <canvas class="portrait" width="200" height="220" data-portrait></canvas>
    <h1>Sprig</h1>
    <p class="lede">A little root-walker who left the hunt, finding his way home to Goosebridge through the villages, woods and barrows of the downs.</p>
    ${sapBar()}
    <p class="purse"><span class="leaf"></span> ${save.leaves} Gilded Leaves · ${esc(AREA_NAME[save.area])}</p>
    <nav class="col">
      <button data-go="play" class="primary" autofocus>${freshSave() ? 'New Adventure' : 'Continue'}</button>
      <button data-go="journal">Journal<small>quests, and the places you have found</small></button>
      <button data-go="levels">Chapters<small>the Waystone: set out on any open chapter</small></button>
      <button data-go="feats">Feats and wardrobe<small>${earned(featCtx()).length} of ${FEATS.length} earned</small></button>
      <button data-go="trials">Sprig's Trials<small>${challenge ? 'a challenge is waiting' : 'the Great Chase, the Daily Escape'}</small></button>
      <button data-go="sprig">${esc(FORM_NAME[formOf(save)])}<small>level, growth, upgrades and gear</small></button>
      <button data-go="controls">Controls<small>choose your own keys</small></button>
    </nav>
    <p class="keys">${esc(keysFor(binds, 'left'))} / ${esc(keysFor(binds, 'right'))} run · ${esc(keysFor(binds, 'jump'))} jump · ${esc(keysFor(binds, 'dash'))} dash · ${esc(keysFor(binds, 'grapple'))} grapple · ${esc(keysFor(binds, 'up'))} / ${esc(keysFor(binds, 'down'))} climb and aim · ${esc(keysFor(binds, 'use'))} talk, open, use doors · ${esc(keysFor(binds, 'lash'))} ${esc(MAINS[save.equip.main].name.toLowerCase())} · ${esc(keysFor(binds, 'sling'))} ${esc(RANGEDS[save.equip.ranged].name.toLowerCase())} · ${esc(keysFor(binds, 'cast'))} spell${save.bosses.includes('pincushion') ? ` · ${esc(keysFor(binds, 'root'))} roots` : ''} · ${esc(keysFor(binds, 'journal'))} journal · ${esc(keysFor(binds, 'pause'))} pause · ${esc(keysFor(binds, 'sound'))} sound</p>
  </section>`;
  wire(); portraits();
}
function chapterPanel() {
  ui.innerHTML = `<section class="panel">
    <h1>The Gate of Goosebridge</h1>
    <p class="lede">The chair tipped. Sprig unfolded the sheet beneath its foot. It was his own dispatch, still sealed.</p>
    <p class="tally">Chapter 5 ends here. Beyond the gate, grapevines have climbed the castle windows, and the Waystone in Hollow Green now opens Chapter 6, <i>Grapes for the Missing</i>. The downs are still yours to wander: sails to find, collars to gather, creeps to bring down.</p>
    ${sapBar()}
    <p class="purse"><span class="leaf"></span> ${save.leaves} Gilded Leaves</p>
    <nav class="col">
      <button data-go="play" class="primary" autofocus>Back to Hollow Green</button>
      <button data-go="journal">Journal<small>quests, and the places you have found</small></button>
    </nav>
  </section>`;
  backTo = 'title';
  wire();
}
function talkPanel() {
  const who = talking!;
  const t = talk(save, who);
  const said = reaction(bandOf(save.corruption), who);
  if (said) t.lines = [said, ...t.lines];
  if (!save.met.includes(who)) save.met.push(who);
  persist();
  const render = (lines: string[], choices: typeof t.choices) => {
    ui.innerHTML = `<section class="panel wide talk">
      <div class="split"><canvas class="portrait npc" width="160" height="170" data-npc="${who}"></canvas>
      <div><h1>${esc(NPC_NAME[who])}</h1>${lines.map((l) => `<p class="say">${esc(l)}</p>`).join('')}
      <nav class="col left">${choices.map((c, i) => `<button data-choice="${i}" ${i === 0 ? 'autofocus' : ''}><kbd>${i + 1}</kbd> ${esc(c.label)}</button>`).join('')}</nav></div></div>
    </section>`;
    ui.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach((btn) => btn.addEventListener('click', () => {
      const c = choices[Number(btn.dataset.choice)];
      const said = c.act?.(save);
      persist(); applyStats();
      if (c.shop) { backTo = 'play'; show('shop'); return; }
      if (said) { sfx.chord([523, 659]); render([said], [{ label: 'Goodbye' }]); return; }
      show(save.pending > 0 ? 'levelup' : 'play');
    }));
    ui.querySelector<HTMLElement>('[autofocus]')?.focus();
    npcPortrait(who);
  };
  render(t.lines, t.choices);
}
function journalPanel() {
  const qs = (Object.keys(QUESTS) as QuestId[]);
  const quest = (id: QuestId) => {
    const st = save.quests[id], Q = QUESTS[id];
    if (st === 'none') return `<li class="q none"><b>?</b> <span>Someone ${Q.where ? `on ${esc(Q.where)}` : 'in Hollow Green'} may need help (${esc(Q.giver)}).</span></li>`;
    return `<li class="q ${st}"><b>${st === 'done' ? '✔' : '◆'}</b> <span><i>${esc(Q.name)}</i>: ${st === 'done' ? 'done' : esc(Q.goal(save))}<small class="reward"><span class="leaf"></span> ${Q.reward.leaves} leaves · ${Q.reward.sap} sap${st === 'done' ? ' (paid)' : ''}</small></span></li>`;
  };
  // the map of places: where each lies, found or not
  const AT: Record<AreaId, [number, number]> = { mountain: [0, 0], wood: [1, 0], green: [2, 0], downs: [3, 0], vines: [4, 0], tunnel: [2, 1], barrows: [3, 1],
    vlei: [0, 2], fourteen: [1, 2], pans: [2, 2], pass: [3, 2], light: [4, 2], gorge: [0, 3], kite: [1, 3], ward: [2, 3], keep: [3, 3], lane: [4, 3] };
  const cells = (Object.keys(AT) as AreaId[]).map((a) => { const [cx, cy] = AT[a], seen = save.visited.includes(a), here = save.area === a;
    return `<div class="room ${seen ? 'seen' : ''} ${here ? 'here' : ''}" style="grid-column:${cx + 1};grid-row:${cy + 1}">${seen ? esc(AREA_NAME[a]) : '?'}${here ? '<small>you are here</small>' : ''}</div>`; }).join('');
  ui.innerHTML = `<section class="panel wide journal">
    <h1>Sprig's Journal</h1>
    <div class="split">
      <div><h2>Quests</h2><ul class="quests">${qs.map(quest).join('')}</ul>
        <p class="taken">Sails ${save.sails.length} of 4 · Eggs ${save.eggs.length} of 3 · Collars ${save.collars} · Gates broken ${save.gates.length} · Bosses felled ${save.bosses.length + (save.bossBeaten ? 1 : 0)} of ${LEVELS.length}</p></div>
      <div><h2>Places found</h2><div class="map">${cells}</div></div>
    </div>
    <nav class="row"><button data-go="${backTo === 'play' ? 'play' : 'title'}" autofocus>Close</button><button data-prologue class="quiet">Replay the prologue</button>${save.bosses.includes('keeper') ? `<button data-ngp class="quiet">New Game Plus${save.ngp ? ` (now ${save.ngp + 1})` : ''}</button>` : ''}<button data-pages class="quiet">Story pages (${save.read.length})</button><button data-combat class="quiet">Combat</button><button data-found class="quiet">Discoveries (${save.secrets.length})</button><button data-endings class="quiet">Unfortunate Endings (${loadEndings().length} of ${ENDINGS.length})</button></nav>
  </section>`;
  wire();
  ui.querySelector('[data-prologue]')?.addEventListener('click', () => startPrologue(false));
  ui.querySelector('[data-endings]')?.addEventListener('click', endingsPanel);
  ui.querySelector('[data-pages]')?.addEventListener('click', pagesPanel);
  ui.querySelector('[data-combat]')?.addEventListener('click', () => combatPanel());
  ui.querySelector('[data-found]')?.addEventListener('click', foundPanel);
  ui.querySelector('[data-ngp]')?.addEventListener('click', (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Sure? The chapters, quests and bosses start over (Sprig keeps his level, gear, leaves and finds). Click again.'; return; }
    save = newGamePlus(save); persist(); world = enterArea(statsOf(save), 'green', 'start', save); layers = buildLayers(world); snapCamera();
    banner = { text: `New Game Plus ${save.ngp}: the wild is tougher now.`, t: 4 }; show('play');
  });
}
/** Discoveries: the secret in each place, the hadedas startled, and the thorn in Sprig and where it leads. */
function foundPanel() {
  const has = (id: string) => save.secrets.includes(id);
  const nS = SECRET_AREAS.filter((a) => has(secretId(a))).length, nH = HADEDA_AREAS.filter((a) => has(hadedaId(a))).length, b = bandOf(save.corruption);
  ui.innerHTML = `<section class="panel wide journal">
    <h1>Discoveries</h1>
    <div class="split">
      <div><h2>Pressed flowers (${nS} of ${SECRET_AREAS.length})</h2><ul class="quests">${SECRET_AREAS.map((a) => has(secretId(a)) ? `<li class="q done"><b>✿</b> <span>${esc(AREA_NAME[a])}</span></li>` : save.visited.includes(a) ? `<li class="q none"><b>?</b> <span>${esc(hint(a))}</span></li>` : `<li class="q none"><b>?</b> <span>A place not yet found.</span></li>`).join('')}</ul></div>
      <div><h2>Hadedas startled (${nH} of ${HADEDA_AREAS.length})</h2><p class="taken">${HADEDA_AREAS.map((a) => has(hadedaId(a)) ? esc(AREA_NAME[a]) : '?').join(' · ')}</p>
        <h2>The thorn in Sprig</h2><p><b>${save.corruption}%</b>, ${esc(BAND_NAME[b])}. Falls and bramble thorns feed it; lanterns, a chapter's work and felled bosses ease it.</p>
        <p class="taken"><i>If the road ended now:</i> ${esc(ENDING_LINE[b])}</p></div>
    </div>
    <nav class="row"><button data-back autofocus>Back to the journal</button></nav>
  </section>`;
  ui.querySelector('[data-back]')!.addEventListener('click', journalPanel);
}
/** The Many Unfortunate Endings of Sprig: every one found, drawn; the rest a question mark. */
function endingsPanel() {
  const have = new Set(loadEndings());
  ui.innerHTML = `<section class="panel wide journal">
    <h1>The Many Unfortunate Endings of Sprig</h1>
    <p class="taken">${have.size} of ${ENDINGS.length} found. Each is earned the hard way.</p>
    <div class="endings">${ENDINGS.map((e) => have.has(e.id)
      ? `<figure class="ending"><canvas data-doodle="${e.doodle}" width="96" height="80"></canvas><figcaption><b>${esc(e.title)}</b><small>${esc(e.line)}</small></figcaption></figure>`
      : `<figure class="ending locked"><div class="q">?</div><figcaption><b>Not yet</b><small>${e.id.startsWith('boss') ? 'Something in a boss fight.' : 'Somewhere out there.'}</small></figcaption></figure>`).join('')}</div>
    <nav class="row"><button data-back autofocus>Back to the journal</button></nav>
  </section>`;
  ui.querySelectorAll<HTMLCanvasElement>('canvas[data-doodle]').forEach((c) => doodle(c.getContext('2d')!, c.dataset.doodle as Ending['doodle'], 48, 46, 0.4));
  ui.querySelector('[data-back]')!.addEventListener('click', journalPanel);
}
/** A person's portrait for the talk panel, drawn with the same ink as the world. */
function npcPortrait(who: NpcId) {
  const c = ui.querySelector<HTMLCanvasElement>('canvas[data-npc]'); if (!c) return;
  const g = c.getContext('2d')!;
  if (who === 'hadeda') {
    // Mevrou Hadeda has a portrait of her own, in finer ink, drawn at three times the canvas size for crispness
    c.width = 480; c.height = 510;
    // a bust: her head, neck and the top of her wing, fading out below
    const k = 0.72; g.save(); g.translate(240 + 785 * k, 255 - 540 * k); g.scale(-k, k); hadedaPortrait(g); g.restore();
    const fadeOut = g.createLinearGradient(0, 360, 0, 500); fadeOut.addColorStop(0, 'rgba(0,0,0,1)'); fadeOut.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.globalCompositeOperation = 'destination-in'; g.fillStyle = fadeOut; g.fillRect(0, 0, 480, 510);
    const fadeSide = g.createLinearGradient(0, 0, 110, 0); fadeSide.addColorStop(0, 'rgba(0,0,0,0)'); fadeSide.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = fadeSide; g.fillRect(0, 0, 480, 510); g.restore();
    return;
  }
  const fake = { npcs: [{ id: who, x: 80, y: 160, face: 1 as const }], decor: [], gates: [], items: [], exits: [], talkTo: null, doorHere: null, player: { x: -999 } } as unknown as World;
  g.save(); const k = who === 'heron' ? 1 : who === 'wizard' ? 1.2 : who === 'child' ? 2 : 1.4; g.translate(80, 160); g.scale(k, k); g.translate(-80, -160);
  drawNpcOnly(g, fake);
  g.restore();
}
function levelPanel() {
  if (needsPath(save)) {
    ui.innerHTML = `<section class="panel wide">
      <h1>Level ${save.level}: a path to grow along</h1>
      <p class="lede">Sprig is old enough to choose. This choice is for good.</p>
      <div class="picks two">
        <button data-path="scout"><canvas class="portrait small" width="150" height="170" data-form="scout"></canvas><b>The Scout</b><span>runs faster and jumps higher; glides for a second jump; throws one more shot at a time. Brings a <i>Reed Blowpipe</i> that puts foes to sleep.</span></button>
        <button data-path="knight"><canvas class="portrait small" width="150" height="170" data-form="knight"></canvas><b>The Bramble-Knight</b><span>one more heart; every close blow strikes one harder; barely knocked back. Brings an <i>Acorn Hammer</i>.</span></button>
      </div>
    </section>`;
    ui.querySelectorAll<HTMLButtonElement>('[data-path]').forEach((b) => b.addEventListener('click', () => {
      choosePath(save, b.dataset.path as 'scout' | 'knight'); persist(); applyStats(); sfx.chord([523, 659, 784]); levelPanel();
    }));
    portraits();
    return;
  }
  offer = offerUpgrades(save);
  const growNext = save.level + 1 === GROWTH.sprig || save.level + 1 === GROWTH.path || save.level + 1 === GROWTH.bloom;
  ui.innerHTML = `<section class="panel wide">
    <h1>Level ${save.level - save.pending + 1}</h1>
    <p class="lede">Sprig grows a little. Choose one${save.pending > 1 ? ` (${save.pending} to choose)` : ''}.${growNext ? ' Next level he grows into a new form.' : ''}</p>
    <div class="picks">${offer.map((id, i) => `<button data-pick="${id}"><kbd>${i + 1}</kbd><b>${esc(UPGRADES[id].name)}</b><span>${esc(UPGRADES[id].text)}</span><small>${picksOf(save, id)} of ${UPGRADES[id].max} taken</small></button>`).join('')}</div>
  </section>`;
  ui.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    chooseUpgrade(save, b.dataset.pick as UpgradeId); persist(); applyStats(); sfx.tone(880, 1320, 0.2, 'sine', 0.07);
    if (save.pending > 0) levelPanel();
    else show(world.state === 'clear' ? 'chapter' : 'play');
  }));
  if (!offer.length) { save.pending = 0; persist(); show(world.state === 'clear' ? 'chapter' : 'play'); }
}
function shopPanel() {
  const row = (slot: Slot, id: string) => {
    const it = itemOf(slot, id), owned = (save.owned[slot] as string[]).includes(id), on = (save.equip as Record<Slot, string>)[slot] === id;
    const c = canBuy(save, slot, id);
    const act = on ? `<span class="on">Carried</span>` : owned ? `<button data-equip="${slot}:${id}">Carry</button>`
      : it.gift ? `<span class="no"><small>a gift, not for sale</small></span>`
      : c.ok ? `<button data-buy="${slot}:${id}" class="primary"><span class="leaf"></span> ${it.price}</button>` : `<span class="no"><span class="leaf"></span> ${it.price}<small>${esc(c.reason)}</small></span>`;
    return `<li class="${on ? 'carried' : ''}"><canvas width="64" height="64" data-icon="${slot}:${id}"></canvas><div><b>${esc(it.name)}</b><span>${esc(it.text)}</span></div>${act}</li>`;
  };
  const list = (slot: Slot, ids: string[]) => `<ul>${ids.map((id) => row(slot, id)).join('')}</ul>`;
  const TABS = { weapons: 'Weapons', armour: 'Armour', spells: 'Spells', charms: 'Charms' } as const;
  const shelf = shopTab === 'weapons'
    ? `<div class="cols two"><div><h2>Close weapon <small>X</small></h2>${list('main', Object.keys(MAINS))}</div><div><h2>Ranged weapon <small>C</small></h2>${list('ranged', Object.keys(RANGEDS))}</div></div>`
    : shopTab === 'armour' ? `<h2>Armour <small>worn all the time</small></h2>${list('armour', Object.keys(ARMOURS))}`
      : shopTab === 'spells' ? `<h2>Spells <small>V to cast · each one needs a rest before the next</small></h2>${list('spell', Object.keys(SPELLS))}`
        : `<h2>Charms</h2>${list('charm', Object.keys(CHARMS))}`;
  ui.innerHTML = `<section class="panel shop">
    <header><h1>Mistress Heron's Stall</h1><p class="purse"><span class="leaf"></span> ${save.leaves} Gilded Leaves</p></header>
    <p class="lede">"Leaves for the stall, gear for the road," says Mistress Heron. What you buy is yours for good: it grows with you, level after level.</p>
    <nav class="tabs" role="tablist">${(Object.keys(TABS) as (keyof typeof TABS)[]).map((k) => `<button role="tab" data-tab="${k}" aria-selected="${k === shopTab}" class="${k === shopTab ? 'on' : ''}">${TABS[k]}</button>`).join('')}</nav>
    <div class="shelf">${shelf}</div>
    <nav class="row"><button data-go="${backTo}" autofocus>Done</button></nav>
  </section>`;
  ui.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => { shopTab = b.dataset.tab as typeof shopTab; sfx.tone(600, 700, 0.06, 'triangle', 0.04); shopPanel(); }));
  ui.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) => b.addEventListener('click', () => {
    const [slot, id] = b.dataset.buy!.split(':') as [Slot, string];
    if (buy(save, slot, id)) { persist(); applyStats(); sfx.chord([660, 880]); shopPanel(); }
  }));
  ui.querySelectorAll<HTMLButtonElement>('[data-equip]').forEach((b) => b.addEventListener('click', () => {
    const [slot, id] = b.dataset.equip!.split(':') as [Slot, string];
    equip(save, slot, id); persist(); applyStats(); sfx.tone(700, 900, 0.1, 'triangle', 0.05); shopPanel();
  }));
  ui.querySelectorAll<HTMLCanvasElement>('[data-icon]').forEach((c) => {
    const [slot, id] = c.dataset.icon!.split(':') as [Slot, string];
    const g = c.getContext('2d')!; g.translate(32, 32); gearIcon(g, slot, id);
  });
  wire();
}
function sprigPanel() {
  const st = statsOf(save);
  const taken = (Object.keys(UPGRADES) as UpgradeId[]).filter((id) => picksOf(save, id)).map((id) => `${UPGRADES[id].name}${picksOf(save, id) > 1 ? ` ×${picksOf(save, id)}` : ''}`);
  const nextGrowth = save.level < GROWTH.sprig ? `grows into Sprig at level ${GROWTH.sprig}` : save.level < GROWTH.path ? `chooses Scout or Bramble-Knight at level ${GROWTH.path}` : save.level < GROWTH.bloom ? `comes into bloom at level ${GROWTH.bloom}` : 'fully grown';
  ui.innerHTML = `<section class="panel wide sprig-page">
    <div class="split">
      <canvas class="portrait" width="200" height="230" data-portrait></canvas>
      <div>
        <h1>${esc(FORM_NAME[st.form])}</h1>
        ${sapBar()}
        <p class="lede">${esc(nextGrowth)}.</p>
        <dl class="stats">
          <div><dt>Hearts</dt><dd>${st.hearts}</dd></div>
          <div><dt>Run</dt><dd>${Math.round((st.runMax / 290) * 100)}%</dd></div>
          <div><dt>Jump</dt><dd>${Math.round((st.jumpV / 780) * 100)}%${st.doubleJump ? ' · glides' : ''}</dd></div>
          <div><dt>${esc(MAINS[save.equip.main].name)}</dt><dd>hits ${st.main.damage} · reach ${Math.round(st.main.reach)}</dd></div>
          <div><dt>${esc(RANGEDS[save.equip.ranged].name)}</dt><dd>hits ${st.ranged.damage} · ${st.shots} at a time</dd></div>
          <div><dt>Charm</dt><dd>${esc(CHARMS[save.equip.charm].name)}</dd></div>
          <div><dt>Armour</dt><dd>${esc(ARMOURS[save.equip.armour].name)}</dd></div>
          <div><dt>Spell</dt><dd>${st.spell ? `${esc(st.spell.name)} · every ${st.spell.cd} s` : 'none'}</dd></div>
        </dl>
        <p class="taken"><b>Upgrades:</b> ${taken.length ? esc(taken.join(' · ')) : 'none yet'}</p>
        <p class="taken"><b>Places found:</b> ${save.visited.length} of ${Object.keys(AREA_NAME).length} · <b>Sails:</b> ${save.sails.length} of 4</p>
      </div>
    </div>
    <nav class="row"><button data-go="${backTo}" autofocus>Done</button><button data-reset class="quiet">Start Sprig over…</button></nav>
  </section>`;
  ui.querySelector<HTMLButtonElement>('[data-reset]')!.addEventListener('click', (ev) => {
    const b = ev.currentTarget as HTMLButtonElement;
    if (b.dataset.sure) { save = newSave(); persist(); world = enterArea(statsOf(save), 'green', 'start', save); layers = buildLayers(world); snapCamera(); show('title'); return; }
    b.dataset.sure = '1'; b.textContent = 'Press again to forget every level, leaf and piece of gear';
  });
  wire(); portraits();
}
/** The Controls panel: every action with its two keys. Click a key, then press the new one. */
/** Abilities are taught where they are first needed, once each, with the player's own keys. */
const taught = new Set<string>((() => { try { return JSON.parse(localStorage.getItem('sprig.taught') ?? '[]') as string[]; } catch { return []; } })());
function teach(w: World) {
  const p = w.player, once = (id: string, text: string) => {
    if (taught.has(id) || (banner && banner.t > 0)) return;
    taught.add(id); try { localStorage.setItem('sprig.taught', JSON.stringify([...taught])); } catch { /* fine */ }
    banner = { text, t: 4.5 };
  };
  if (vineTarget(w, p) >= 0 && !p.swing) once('vine', `Hold ${keysFor(binds, 'lash')} in the air to swing from the knot`);
  const cx = p.x + p.w / 2, S = w.stats;
  if (S.bridge && w.sockets.some((k) => k.cd === 0 && Math.abs(k.x - cx) < 220)) once('bridge', `At the root, ${keysFor(binds, 'root')} grows a bridge`);
  if (S.burrow && w.soils.some((so) => cx > so.x0 - 260 && cx < so.x1)) once('burrow', `${keysFor(binds, 'down')} on soft soil to burrow, ${keysFor(binds, 'jump')} to pop up`);
  if (S.bark && w.thorns.some((t) => Math.abs(t.x - cx) < 300)) once('bark', `Hold ${keysFor(binds, 'down')} to raise bark against thorns`);
  if (S.seeds && !p.onGround && p.vy > 0) once('seeds', `In the air, ${keysFor(binds, 'root')} plants a seed to stand on`);
  if (w.blooms.some((b) => Math.abs(b.x + b.w / 2 - (p.x + p.w / 2)) < 260)) once('bloom', `Land on the protea to bounce: hold ${keysFor(binds, 'jump')} to go higher`);
  // the whip's moves, taught as the first creeps come near, then once more a little later
  const L = keysFor(binds, 'lash'), foe = w.foes.find((f) => f.deadT === 0 && Math.abs(f.x + f.w / 2 - cx) < 320 && Math.abs(f.y - p.y) < 160);
  if (foe) once('combo', `${L} three times is a chain that ends in a heavy blow · ${keysFor(binds, 'up')} or ${keysFor(binds, 'down')} with ${L} aims it`);
  else if (taught.has('combo') && w.foes.some((f) => f.deadT === 0 && Math.abs(f.x - cx) < 600)) once('draw', `Hold ${L} to draw the whip back, let go for a Piercing Vine · ${keysFor(binds, 'dash')} dashes through what is thrown`);
  const G = keysFor(binds, 'grapple');
  if (taught.has('combo') && w.foes.some((f) => f.deadT === 0 && Math.abs(f.x - cx) < 300)) once('grapple', `${G} throws the grapple: it yanks a light creep to you, or pulls you to a heavy one`);
  if (w.latches.some((l) => !l.pulled && Math.abs(l.x - cx) < 420)) once('latch', `A latch on the bramble: ${G} hauls the gate up`);
  if (w.hookRun && w.hookRun.state !== 'done' && S.vine && Math.abs(w.anchors[w.hookRun.anchors[0]].x - cx) < 400) once('hookRun', `A line of knots: hold ${G} to swing from each to the next, and reach the ring without touching the ground`);
  if (p.wall && !p.onGround) once('wall', `Against a wall in the air: ${keysFor(binds, 'jump')} kicks off it (the next kick must be off the other side)`);
  if (w.foeShots.some((l) => !l.ref && PARRYABLE.has(l.kind ?? 'lance') && Math.abs(l.x - cx) < 360)) once('parry', `A gold glint can be lashed back with ${L} as it arrives · ${keysFor(binds, 'dash')} through it at the last moment is a perfect dodge`);
  if (taught.has('combo') && w.foes.some((f) => f.deadT === 0 && Math.abs(f.x - cx) < 700 && Math.abs(f.x - cx) > 300)) once('aim', `Hold ${keysFor(binds, 'sling')} to aim the sling (${keysFor(binds, 'up')} and ${keysFor(binds, 'down')} tilt it), let go to loose a harder seed`);
  if (!p.onGround && p.vy > 200 && taught.has('draw')) once('plunge', `In the air, ${keysFor(binds, 'down')} with ${L} dives: strike a foe to bounce off it`);
}
/** Screen shake, flashes and how far the camera leads: each one click to change, kept between visits. */
function comfortRows(P: Prefs) {
  const row = (k: string, name: string, val: string) => `<div class="bind"><span>${name}</span><button class="keycap" data-pref="${k}" aria-label="${name}: ${val}. Click to change.">${val}</button></div>`;
  return row('shake', 'Screen shake', P.shake === 1 ? 'Full' : P.shake === 0.5 ? 'Gentle' : 'Off')
    + row('flash', 'Flashes', P.flash ? 'On' : 'Off')
    + row('camera', 'Camera movement', P.camera === 1 ? 'Full' : 'Calm')
    + row('timer', 'Speedrun timer', P.timer ? 'On' : 'Off')
    + row('upJump', 'Up also jumps', P.upJump ? 'On' : 'Off (Up aims)')
    + row('contrast', 'High-contrast cues', P.contrast ? 'On' : 'Off')
    + row('touch', 'Touch pad: run buttons', P.touch === 'std' ? 'Left' : 'Right')
    + row('big', 'Touch buttons', P.big ? 'Large' : 'Normal')
    + row('full', 'Full screen', document.fullscreenElement ? 'On' : 'Off')
    + row('perf', 'Performance mode', P.perf ? 'On (fewer effects)' : 'Off')
    + row('life', 'Background life', P.life === 1 ? 'Full' : P.life === 0.5 ? 'Less' : 'Off')
    + row('bits', 'Particles', P.bits === 1 ? 'All' : 'Fewer')
    + row('slow', 'Slow motion on a perfect dodge', P.slow ? 'On' : 'Off')
    + row('numbers', 'Damage numbers', P.numbers ? 'On' : 'Off')
    + row('style', 'Style rank and combo names', P.style ? 'Shown' : 'Hidden');
}
/** ?debug: boxes over the world (red: the live attack; orange: one not yet live; green: Sprig; blue: foes and the boss)
 *  and the state of the combat in the corner. For tuning only: never shown otherwise. */
function debugOverlay(cx: number, cy: number) {
  const w = world, p = w.player, k = VIEW.w / SEE.w;
  ctx.save(); ctx.scale(k, VIEW.h / SEE.h); ctx.translate(-cx, -cy); ctx.textAlign = 'left';
  const box = (r: { x: number; y: number; w: number; h: number }, col: string) => { ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.strokeRect(r.x, r.y, r.w, r.h); };
  box(p, (p.dodge ?? 0) > 0 ? '#8a8a8a' : '#2e8b3a');
  for (const f of w.foes) if (f.deadT === 0) { box(f, '#2a5bd7'); ctx.fillStyle = '#2a5bd7'; ctx.font = '10px monospace'; ctx.fillText(`${f.kind} ${f.hp.toFixed(1)}${f.hurtT > 0 ? ' hurt' : ''}${f.juggle ? ` j${f.juggle}` : ''}`, f.x, f.y - 4); }
  if (w.boss) { box(w.boss, '#2a5bd7'); ctx.fillStyle = '#2a5bd7'; ctx.font = '11px monospace'; ctx.fillText(`${w.boss.kind} ${w.boss.state} ${w.boss.hp.toFixed(1)}/${w.boss.maxHp}`, w.boss.x, w.boss.y - 6); }
  if (p.atk) {
    const A = ATTACKS[p.atk.id], st = stageOf(A, p.atk.t, pace(w.stats.main));
    box(attackBox(p, w.stats, A, p.atk.draw), st === 'active' ? '#d11' : '#e8901a');
  }
  ctx.restore();
  const A = p.atk ? ATTACKS[p.atk.id] : null;
  const lines = [
    `${fps.toFixed(0)} fps · draw ${drawMs.toFixed(1)} ms · ${juice.count} bits · ${w.foes.length} foes${juice.prefs.perf ? ' · performance mode' : ''}`,
    `attack ${A ? `${A.name} ${stageOf(A, p.atk!.t, pace(w.stats.main))} ${(p.atk!.t * 1000).toFixed(0)}ms hit ${p.atk!.hit.length}` : '—'}`,
    `chain ${p.chain ?? -1} window ${((p.comboWin ?? 0) * 1000).toFixed(0)}ms · buffer ${p.abuf ? `${(p.abuf.t * 1000).toFixed(0)}ms${p.abuf.up ? ' up' : ''}${p.abuf.down ? ' down' : ''}${p.abuf.back ? ' back' : ''}` : '—'}`,
    `draw ${((p.draw ?? 0) * 100).toFixed(0)}% · dash ${p.dash ? 'on' : '—'} cd ${((p.dashCd ?? 0) * 1000).toFixed(0)}ms dodge ${((p.dodge ?? 0) * 1000).toFixed(0)}ms`,
    `air attacks ${p.airAtk ?? 0} · bounces ${p.bounces ?? 0} · ${p.onGround ? 'ground' : 'air'} vx ${p.vx.toFixed(0)} vy ${p.vy.toFixed(0)}`,
    `style ${w.style.pts.toFixed(0)} ${RANKS[rankOf(w.style.pts)]} · tokens ${w.style.tokens.map((x) => x.tok).join(' ') || '—'} · counter ${((p.counter ?? 0) * 1000).toFixed(0)}ms · sling ${((p.slingHold ?? 0) * 1000).toFixed(0)}ms aim ${(p.aim ?? 0).toFixed(2)}`,
    `grapple ${p.hook ? p.hook.kind : '—'} cd ${((p.grappleCd ?? 0) * 1000).toFixed(0)}ms${p.zip ? ' zipping' : ''} · wall ${p.wall ?? 0} · pose ${juice.look.react ?? '—'} · zoom ${juice.zoom().k.toFixed(3)} · under ${surfaceUnder(w)} · grass ${juice.stir.pulses.length}`,
  ];
  ctx.save(); ctx.font = '12px ui-monospace, Menlo, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgba(20,16,12,0.72)'; ctx.fillRect(8, VIEW.h - 18 * lines.length - 14, 780, 18 * lines.length + 8);
  ctx.fillStyle = '#f1e6cf'; lines.forEach((l, i) => ctx.fillText(l, 16, VIEW.h - 18 * (lines.length - i) - 2)); ctx.restore();
}
/** The playtest notes, as a small table: kept in this browser, never sent. */
function metricsHtml() {
  const m = metrics.m, top = (r: Record<string, number>) => Object.entries(r).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const name = (a: string) => esc(AREA_NAME[a as AreaId] ?? a);
  return `<div class="metrics"><p class="taken">Kept in this browser only, never sent anywhere. Since ${esc(m.since)}. ${overlays.lifeCap < 1 ? 'Background life was turned down automatically to keep the frame rate.' : ''}</p>
    <table><tr><th>First move</th><td>${m.firstMove === null ? 'not yet' : `${m.firstMove}s after the page opened`}</td></tr>
    <tr><th>Falls, by place</th><td>${top(m.deaths).map(([a, n]) => `${name(a)} ${n}`).join(' · ') || 'none'}</td></tr>
    <tr><th>Places tried again</th><td>${top(m.retries).map(([a, n]) => `${name(a)} ${n}`).join(' · ') || 'none'}</td></tr>
    <tr><th>Abilities used</th><td>${top(m.uses).map(([a, n]) => `${esc(a)} ${n}`).join(' · ') || 'none'}</td></tr>
    <tr><th>Trials run</th><td>${Object.entries(m.trials).map(([a, n]) => `${esc(a)} ${n}`).join(' · ') || 'none'}</td></tr></table>
    <nav class="row"><button data-metrics-save class="quiet">Save the notes to a file</button><button data-metrics-clear class="quiet">Clear the notes</button></nav></div>`;
}
function controlsPanel(note = '') {
  const slot = (a: Action, i: 0 | 1) => {
    const on = listening && listening.action === a && listening.slot === i;
    return `<button class="keycap ${on ? 'listening' : ''} ${binds[a][i] ? '' : 'empty'}" data-bind="${a}:${i}" aria-label="${esc(ACTIONS.find((x) => x.id === a)!.name)}, ${i ? 'spare' : 'main'} key: ${esc(keyName(binds[a][i]))}">${on ? 'press a key…' : esc(keyName(binds[a][i]))}</button>`;
  };
  ui.innerHTML = `<section class="panel wide controls">
    <h1>Controls</h1>
    <p class="lede">Click a key, then press the one you want. Backspace clears it, Escape cancels. A key already in use moves to its new action. Escape always pauses.</p>
    ${note ? `<p class="note">${esc(note)}</p>` : ''}
    <div class="binds">${ACTIONS.map(({ id, name }) => `<div class="bind"><span>${esc(name)}</span>${slot(id, 0)}${slot(id, 1)}</div>`).join('')}</div>
    <h2>Comfort</h2>
    <div class="binds">${comfortRows(juice.prefs)}</div>
    <p class="taken">Gamepad: ${pads.name ? `connected (${esc(pads.name.slice(0, 40))})` : 'none found (press a button on it)'}. Stick or d-pad to run and climb · A jump · X whip · B sling · Y spell · RT dash · LT grapple · RB roots · LB use · Start pause · Back journal.</p>
    <h2>Your save</h2>
    <nav class="row"><button data-export>Save a copy to a file</button><label class="file">Load a copy… <input type="file" accept=".json,application/json" data-import></label><button data-restore class="quiet">Restore the backup</button></nav>
    <h2>Playtest notes</h2>
    ${metricsHtml()}
    <nav class="row"><button data-go="${backTo}" autofocus>Done</button><button data-reset-keys class="quiet">Back to the usual keys</button></nav>
  </section>`;
  ui.querySelectorAll<HTMLButtonElement>('[data-bind]').forEach((b) => b.addEventListener('click', () => {
    const [a, i] = b.dataset.bind!.split(':');
    listening = { action: a as Action, slot: Number(i) as 0 | 1 };
    controlsPanel();
  }));
  ui.querySelectorAll<HTMLButtonElement>('[data-pref]').forEach((b) => b.addEventListener('click', () => {
    const P = juice.prefs, k = b.dataset.pref;
    if (k === 'shake') P.shake = P.shake === 1 ? 0.5 : P.shake === 0.5 ? 0 : 1;
    if (k === 'flash') P.flash = !P.flash;
    if (k === 'camera') P.camera = P.camera === 1 ? 0.5 : 1;
    if (k === 'timer') P.timer = !P.timer;
    if (k === 'contrast') P.contrast = !P.contrast;
    if (k === 'upJump') P.upJump = !P.upJump;
    if (k === 'touch') P.touch = P.touch === 'std' ? 'swap' : 'std';
    if (k === 'big') P.big = !P.big;
    if (k === 'full') { toggleFullscreen(); setTimeout(() => controlsPanel(), 300); }
    applyPagePrefs();
    if (k === 'life') P.life = P.life === 1 ? 0.5 : P.life === 0.5 ? 0 : 1;
    if (k === 'bits') P.bits = P.bits === 1 ? 0.4 : 1;
    if (k === 'slow') P.slow = !P.slow;
    if (k === 'perf') { P.perf = !P.perf; if (P.perf) P.bits = 0.4; overlays.perf = P.perf; }
    if (k === 'numbers') P.numbers = !P.numbers;
    if (k === 'style') P.style = !P.style;
    savePrefs(P); controlsPanel();
    ui.querySelector<HTMLButtonElement>(`[data-pref="${k}"]`)?.focus();
  }));
  ui.querySelector('[data-export]')!.addEventListener('click', () => saveBlob(new Blob([exportSave(save)], { type: 'application/json' }), `sprig-save-${new Date().toISOString().slice(0, 10)}.json`));
  ui.querySelector<HTMLInputElement>('[data-import]')!.addEventListener('change', async (e) => {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    const got = importSave(await f.text());
    if (!got) { controlsPanel('That file is not a Sprig save.'); return; }
    if (pro || trial) { controlsPanel('Finish the prologue or trial first.'); return; }
    save = got; persist(); world = enterArea(statsOf(save), save.area, save.entry, save); layers = buildLayers(world); snapCamera(); applyStats();
    controlsPanel(`Loaded: Sprig level ${save.level}, ${AREA_NAME[save.area]}.`);
  });
  ui.querySelector('[data-restore]')!.addEventListener('click', () => {
    const b = restoreBackup();
    if (!b || pro || trial) { controlsPanel('There is no backup to restore yet.'); return; }
    save = b; writeSave(save); world = enterArea(statsOf(save), save.area, save.entry, save); layers = buildLayers(world); snapCamera(); applyStats();
    controlsPanel(`Restored the backup: Sprig level ${save.level}, ${AREA_NAME[save.area]}.`);
  });
  ui.querySelector('[data-metrics-clear]')?.addEventListener('click', () => { metrics.reset(); controlsPanel('The playtest notes are cleared.'); });
  ui.querySelector('[data-metrics-save]')?.addEventListener('click', () => { metrics.flush(); saveBlob(new Blob([JSON.stringify(metrics.m, null, 1)], { type: 'application/json' }), 'sprig-playtest-notes.json'); });
  ui.querySelector<HTMLButtonElement>('[data-reset-keys]')!.addEventListener('click', () => { binds = defaultBindings(); listening = null; saveBindings(binds); labelKeys(); controlsPanel('The usual keys are back.'); });
  wire();
  if (listening) ui.querySelector<HTMLElement>('.keycap.listening')?.focus();
}
/** Where Sprig sets out from on each level's road. */
const LEVEL_ENTRY: Record<AreaId, string> = { green: 'start', wood: 'east', mountain: 'east', tunnel: 'shaft', barrows: 'west', downs: 'start', vines: 'west',
  vlei: 'west', fourteen: 'west', pans: 'west', pass: 'west', light: 'west', gorge: 'west', kite: 'west', ward: 'west', keep: 'west', lane: 'west' };
/** The Waystone in Hollow Green: every level in order, what it asks of Sprig, and the road to those that are open. */
function levelsPanel() {
  const row = (a: AreaId) => {
    const n = tierOf(a), open = levelOpen(save, a), done = levelCleared(save, a), sg = LEVEL_SUGGEST[a]!;
    const boss = BOSSES[LEVEL_BOSS[a]!].name;
    const ready = save.level >= sg.level;
    return `<li class="lv ${done ? 'done' : open ? 'open' : 'shut'}">
      <b>${n}</b>
      <span><i>${esc(chapterOf(a)?.title ?? AREA_NAME[a])}</i> <small>${esc(AREA_NAME[a])}</small>${done ? ' <small class="ok">cleared</small>' : ''}<br>
        <small>${open ? `Boss: ${esc(boss)} · for Sprig level ${sg.level}+${ready ? '' : ` (you are ${save.level})`} · ${esc(sg.gear)}` : `Clear Chapter ${n - 1} to open this road.`}</small></span>
      <span class="acts">${open ? `<button class="read" data-read="${a}">Read</button><button data-level="${a}">${done ? 'Again' : 'Set out'}</button>` : '<button disabled>Shut</button>'}</span>
    </li>`;
  };
  const epilogue = levelCleared(save, 'keep') ? `<li class="lv open epi"><b>\u2766</b><span><i>Epilogue</i> <small>Lower Apricot Lane</small><br><small>Fourteen houses, risen at low tide. Nell is waiting.</small></span><span class="acts"><button data-level="lane">Visit</button></span></li>` : '';
  ui.innerHTML = `<section class="panel wide levels">
    <h1>The Waystone</h1>
    <p class="lede"><i>The Last Ward: The Houses Below the Tide.</i> Fifteen chapters, one road each, out of Hollow Green and home again. In each, do what the chapter asks; then its boss will face you, and when it falls the road home opens, and the next chapter with it. Grow, and visit Mistress Heron's stall, between roads.</p>
    <ol class="lvs">${LEVELS.map(row).join('')}${epilogue}</ol>
    <nav class="row"><button data-go="play" autofocus>Stay in Hollow Green</button></nav>
  </section>`;
  ui.querySelectorAll<HTMLButtonElement>('[data-level]').forEach((b) => b.addEventListener('click', () => {
    const a = b.dataset.level as AreaId;
    show('play'); depart(a, LEVEL_ENTRY[a], true);
  }));
  ui.querySelectorAll<HTMLButtonElement>('[data-read]').forEach((b) => b.addEventListener('click', () => { reading = chapterOf(b.dataset.read as AreaId) ?? null; readBack = 'levels'; show('story'); }));
  wire();
}
/** A chapter's pages: its title, the story, what must be done, and how the boss is fought. */
function storyPanel() {
  const c = reading ?? CHAPTERS[0], end = readingEnd;
  if (!save.read.includes(c.n)) { save.read.push(c.n); persist(); }
  // before the boss is down only the opening is told; after, the whole chapter (or, just after the fight, how it ended)
  const done = levelCleared(save, c.area), pages = end ? conclusionOf(c) : done ? c.prose : openingOf(c);
  if (end) {
    ui.innerHTML = `<section class="panel wide story">
    <p class="eyebrow">Chapter ${c.n} of ${CHAPTERS.length} \u00b7 how it ended</p>
    <h1>${esc(c.title)}</h1>
    <div class="pages">${pages.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
    <nav class="row"><button class="primary" data-close autofocus>Back to ${esc(AREA_NAME[c.area])}</button></nav>
  </section>`;
    ui.querySelector<HTMLButtonElement>('[data-close]')!.addEventListener('click', () => { reading = null; readingEnd = false; show('play'); });
    return;
  }
  ui.innerHTML = `<section class="panel wide story">
    <p class="eyebrow">Chapter ${c.n} of ${CHAPTERS.length} \u00b7 ${esc(AREA_NAME[c.area])}</p>
    <h1>${esc(c.title)}</h1>
    <div class="pages">${pages.map((p) => `<p>${esc(p)}</p>`).join('')}${done ? '' : '<p class="taken">The rest of the chapter is written as you play it.</p>'}</div>
    <dl class="aims">
      <dt>The chapter asks</dt><dd>${esc(c.objective)}</dd>
      <dt>The boss</dt><dd>${esc(c.boss)}</dd>
      ${c.gear ? `<dt>Gear, if you like</dt><dd>${esc(c.gear)}</dd>` : ''}
    </dl>
    <nav class="row"><button class="primary" data-close autofocus>${readBack === 'play' ? 'Begin the chapter' : 'Back to the Waystone'}</button></nav>
  </section>`;
  ui.querySelector<HTMLButtonElement>('[data-close]')!.addEventListener('click', () => { const back = readBack; reading = null; show(back === 'levels' ? 'levels' : 'play'); });
}
/** The journal's story pages: each chapter read so far, as much of it as has been played, and the storybooks to watch again. */
function pagesPanel() {
  const read = CHAPTERS.filter((c) => save.read.includes(c.n));
  const books = Object.values(BOOKS).filter((b) => save.books.includes(b.id));
  ui.innerHTML = `<section class="panel wide story">
    <h1>Story pages</h1>
    ${books.length ? `<p>${books.map((b) => `<button data-book="${b.id}" class="quiet">Watch: ${esc(b.title)}</button>`).join(' ')}</p>` : ''}
    ${read.length ? read.map((c) => { const done = levelCleared(save, c.area), pages = done ? c.prose : openingOf(c);
      return `<details><summary>Chapter ${c.n}: ${esc(c.title)}${done ? '' : ' (still being written)'}</summary><div class="pages">${pages.map((p) => `<p>${esc(p)}</p>`).join('')}</div></details>`; }).join('') : '<p class="taken">No pages yet: they are written as Sprig sets out on each chapter.</p>'}
    <nav class="row"><button data-back autofocus>Back to the journal</button></nav>
  </section>`;
  ui.querySelector('[data-back]')!.addEventListener('click', () => show('journal'));
  ui.querySelectorAll<HTMLButtonElement>('[data-book]').forEach((b) => b.addEventListener('click', () => { const bk = BOOKS[b.dataset.book!]; ui.hidden = true; playBook(bk, () => { ui.hidden = false; pagesPanel(); }); }));
}
/** Landing a combination for the first time pays this much sap; this many landings is mastery. */
const COMBO_FIND = 10, MASTERY = 10;
/**
 * The journal's combat section: every attack, with its input, its weight, what it does and what it is for, and a
 * small moving picture of Sprig doing it; then the combinations, hidden until first landed, with mastery.
 */
function combatPanel() {
  const S = statsOf(save);
  const effects = (a: (typeof ATTACKS)[AttackId]) => [a.launch ? 'launches' : '', a.low ? 'low: trips' : '', a.above ? 'from above: gets past shields' : '', a.hop ? 'hops back' : '', a.hang ? 'hangs in the air' : '', a.weight === 2 ? 'finisher' : a.weight === 1 ? 'heavy' : ''].filter(Boolean).join(' · ');
  const atkRow = (a: (typeof ATTACKS)[AttackId]) => `<li class="atk"><canvas data-demo="${a.id}" width="96" height="96"></canvas><div><b>${esc(a.name)}</b> <span class="keycap">${esc(a.input)}</span> <small>×${a.mul} damage${effects(a) ? ` · ${esc(effects(a))}` : ''}</small><p>${esc(a.text)}</p></div></li>`;
  const comboRow = (c: (typeof COMBOS)[number]) => {
    const n = save.combos[c.id] ?? 0;
    if (!n) return `<li class="combo unknown"><b>? ? ?</b> <small>not yet found · worth ${c.worth} style</small><p class="taken">${esc(c.text.split(':')[0].replace(/[A-Z][a-z]+ [A-Z][a-z]+/g, '…'))}</p></li>`;
    const m = Math.min(MASTERY, n);
    return `<li class="combo"><b>${esc(c.name)}</b> <span class="keycap">${esc(c.input)}</span> <small>worth ${c.worth} style · landed ${n}×</small><p>${esc(c.text)}</p><span class="mastery" title="mastery">${'●'.repeat(m)}${'○'.repeat(MASTERY - m)}${n >= MASTERY ? ' mastered' : ''}</span></li>`;
  };
  const found = COMBOS.filter((c) => save.combos[c.id]).length;
  ui.innerHTML = `<section class="panel wide combat">
    <h1>Combat</h1>
    <p class="taken">All of these are Sprig’s from the start. Combinations are found by landing them, and named here when you do.</p>
    <h2>Attacks</h2><ul class="atks">${(Object.values(ATTACKS)).map(atkRow).join('')}</ul>
    <h2>Combinations (${found} of ${COMBOS.length} found)</h2><ul class="combos">${COMBOS.map(comboRow).join('')}</ul>
    <h2>Defence</h2><ul class="atks">
      <li><div><b>Dash</b> <span class="keycap">${esc(keysFor(binds, 'dash'))}</span><p>A burst along the ground or once in the air, untouchable for a moment.</p></div></li>
      <li><div><b>Perfect dodge</b><p>Dash at the last moment before something hits: the world slows and your next blow strikes harder.</p></div></li>
      <li><div><b>Parry</b><p>Lash a thrown thing as it reaches you (the ones that glint gold): it flies back at whoever threw it.</p></div></li>
      <li><div><b>Grapple</b> <span class="keycap">${esc(keysFor(binds, 'grapple'))}</span><p>Yanks a light creep to you, pulls you to a heavy one, swings you from a knot.</p></div></li>
    </ul>
    <nav class="row"><button data-back autofocus>Back to the journal</button></nav>
  </section>`;
  ui.querySelector('[data-back]')!.addEventListener('click', () => show('journal'));
  // the moving pictures: each attack on a loop, drawn with Sprig's own drawing
  const demos = [...ui.querySelectorAll<HTMLCanvasElement>('canvas[data-demo]')];
  const t0 = performance.now();
  const tick = () => {
    if (!demos[0]?.isConnected) return;
    const now = (performance.now() - t0) / 1000;
    for (const c of demos) {
      const g = c.getContext('2d')!, A = ATTACKS[c.dataset.demo as AttackId], len = (A.startup + A.active + A.recovery) * pace(S.main);
      const loop = len + 0.5, at = now % loop;
      const p = { x: 0, y: 0, w: S.body.w, h: S.body.h, vx: 0, vy: 0, onGround: !A.air, face: 1, invuln: 0, lashT: 0, slingT: 9, stride: 0, atk: at < len ? { id: A.id, t: at, hit: [], draw: A.id === 'pierce' ? 1 : 0, y0: 0 } : null } as unknown as Player;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
      g.save(); g.translate(26, 84 - (A.air ? 14 : 0)); g.scale(0.9, 0.9); g.translate(-S.body.w / 2, -S.body.h); drawSprig(g, p, now, S); g.restore();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
/** Buttons that just move between panels. */
function wire() {
  ui.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) => b.addEventListener('click', () => {
    const go = b.dataset.go as Screen | 'play';
    if (go === 'play' && screen === 'title' && freshSave() && !prologueSeen()) startPrologue(true);
    else if (go === 'play') startRun();
    else { if (go === 'title') backTo = 'title'; show(go); }
  }));
}
/** Feats, as wax seals, and the wardrobe they open. */
function featsPanel() {
  const have = earned(featCtx()), W = wardrobe(have);
  const pick = <K extends keyof Style>(k: K, opts: Style[K][], name: string) => `<div class="bind"><span>${name}</span><span class="wear">${opts.map((o) => `<button class="keycap ${style[k] === o ? 'listening' : ''}" data-wear="${k}:${o}" ${(W[k] as Set<string>).has(o) ? '' : 'disabled title="Not yet unlocked"'}>${o}</button>`).join('')}</span></div>`;
  ui.innerHTML = `<section class="panel wide feats">
    <h1>Feats and wardrobe</h1>
    <p class="taken">${have.length} of ${FEATS.length} earned. Feats are worked out from what you have done; they stay in this browser.</p>
    <div class="seals">${FEATS.map((f) => `<figure class="seal ${have.includes(f.id) ? 'got' : ''}"><canvas data-seal="${f.id}" width="60" height="60"></canvas><figcaption><b>${esc(f.name)}</b><small>${esc(f.text)}${f.gives ? ` Unlocks ${esc(giftName(f.gives))}.` : ''}</small></figcaption></figure>`).join('')}</div>
    <h2>Wardrobe</h2>
    <div class="binds">${pick('scarf', ['none', 'red', 'blue', 'gold', 'moss'], 'Scarf')}${pick('crown', ['none', 'daisy', 'acorn', 'thorn'], 'Crown')}${pick('trail', ['none', 'petals', 'sparks'], 'Trail')}${pick('cloth', ['flowing', 'classic'], 'Scarf moves')}</div>
    <nav class="row"><button data-go="title" autofocus>Back</button></nav>
  </section>`;
  ui.querySelectorAll<HTMLCanvasElement>('canvas[data-seal]').forEach((c) => { const f = FEATS.find((x) => x.id === c.dataset.seal)!; sealInk(c.getContext('2d')!, f, 30, 30, have.includes(f.id)); });
  ui.querySelectorAll<HTMLButtonElement>('[data-wear]').forEach((b) => b.addEventListener('click', () => {
    const [k, v] = b.dataset.wear!.split(':') as [keyof Style, string];
    style = { ...style, [k]: v } as Style; saveStyle(style); overlays.style = style; featsPanel();
    ui.querySelector<HTMLButtonElement>(`[data-wear="${k}:${v}"]`)?.focus();
  }));
  wire();
}
/** Sprig's Trials: the menu, a challenge from a link, or the card of the run just over. */
function trialsPanel(note = '') {
  const base = location.origin + location.pathname, today = new Date();
  const recs = loadRecords();
  const best = (k: TrialKind, seed: number) => { const r = recs[recordKey(k, seed)]; return r?.best != null ? `best ${fmtTime(r.best)}` : r ? `${r.runs} run${r.runs > 1 ? 's' : ''}, not yet escaped` : 'not yet run'; };
  if (result) {
    const r = result, share = typeof navigator.share === 'function';
    ui.innerHTML = `<section class="panel wide trials">
      <h1>${r.kind === 'ascent' ? 'The thorn caught up' : r.kind === 'rush' ? (r.won ? 'The rush is done!' : 'Felled in the rush') : r.won ? 'Escaped!' : r.why === 'fell' ? 'A fall' : 'Caught!'}</h1>
      <canvas class="card" width="1200" height="630" data-card></canvas>
      <p class="taken" aria-live="polite">${esc(note)}</p>
      <nav class="row">
        <button data-again class="primary" autofocus>Run it again</button>
        ${r.kind === 'rush' ? '' : '<button data-link>Copy challenge link</button>'}
        <button data-savecard>Save the card</button>
        ${share ? '<button data-share>Share…</button>' : ''}
        ${r.clip ? '<button data-saveclip>Save the clip</button>' : `<button disabled title="${Clip.supported() ? 'Recording…' : 'This browser cannot record the canvas: the card stands in.'}">${Clip.supported() ? 'Clip: finishing…' : 'No clip in this browser'}</button>`}
        <button data-menu class="quiet">Other trials</button>
      </nav>
      <p class="taken">Nothing leaves this device unless you press a button above.</p>
    </section>`;
    const card = ui.querySelector<HTMLCanvasElement>('[data-card]')!;
    drawResultCard(card.getContext('2d')!, r);
    const link = challengeLink(base, r.kind === 'daily' || r.kind === 'weekly' ? 'chase' : r.kind, r.seed);
    const cardBlob = () => new Promise<Blob | null>((ok) => card.toBlob(ok, 'image/png'));
    ui.querySelector('[data-again]')!.addEventListener('click', () => startTrial(r.kind, r.seed));
    ui.querySelector('[data-menu]')!.addEventListener('click', () => { result = null; trialsPanel(); });
    ui.querySelector('[data-link]')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(link); trialsPanel('Link copied. Anyone who opens it gets this same course.'); } catch { trialsPanel(`Copy this link: ${link}`); }
    });
    ui.querySelector('[data-savecard]')!.addEventListener('click', async () => { const b = await cardBlob(); if (b) saveBlob(b, `sprig-${r.kind}-${r.seed}.png`); });
    ui.querySelector('[data-saveclip]')?.addEventListener('click', () => { if (r.clip) saveBlob(r.clip, `sprig-${r.kind}-${r.seed}.${r.clipExt}`); });
    ui.querySelector('[data-share]')?.addEventListener('click', async () => {
      const b = await cardBlob(), text = r.kind === 'ascent' ? `I climbed ${r.t} floor${r.t === 1 ? '' : 's'} ahead of the thorn in Sprig's Trials.` : r.kind === 'rush' ? (r.won ? `I beat the Boss Rush in ${fmtTime(r.t)} in Sprig.` : 'The Boss Rush got me in Sprig.') : r.won ? `I escaped the hound in ${fmtTime(r.t)} in Sprig's Trials. Can you beat it?` : 'The hound caught me in Sprig\u2019s Trials. Your turn.';
      const file = b ? new File([b], `sprig-${r.seed}.png`, { type: 'image/png' }) : null;
      try {
        if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text, url: link });
        else await navigator.share({ text, url: link });
      } catch { /* the player closed the share sheet */ }
    });
    wire(); return;
  }
  const ch = challenge;
  const recent = Object.entries(recs).sort((a, b) => (b[1].last > a[1].last ? 1 : -1)).slice(0, 6);
  ui.innerHTML = `<section class="panel wide trials">
    <h1>Sprig's Trials</h1>
    <p class="lede">The hunt's hound has Sprig's scent again. Every course is made from a seed and proven finishable before it is offered.</p>
    ${ch ? `<div class="challenge"><b>A challenge:</b> ${esc(TRIAL_NAME[ch.kind])}, seed ${ch.seed}. ${ch.note ? `<i>${esc(ch.note)}</i>` : ''} <button data-challenge class="primary">Take it on</button></div>` : ''}
    <div class="trial-list">
      <div class="trial"><h2>The Great Chase</h2><p>A fresh course every time, or one by its seed.</p>
        <nav class="row"><button data-new class="primary" ${ch ? '' : 'autofocus'}>A new course</button>
        <label class="seed">Seed <input data-seed inputmode="numeric" maxlength="10" placeholder="12345"></label><button data-byseed>Run it</button></nav></div>
      <div class="trial"><h2>One Leaf</h2><p>A Great Chase where a single hurt, or a fall, ends it. ${esc(best('oneleaf', dailySeed(today)))} on today's.</p>
        <nav class="row"><button data-oneleaf>Today's, one leaf</button><button data-oneleafnew>A new course</button></nav></div>
      <div class="trial"><h2>Weekly Trial</h2><p>This week's course, the same all week. ${esc(best('weekly', weeklySeed(today)))}.</p>
        <nav class="row"><button data-weekly>Run this week's</button></nav></div>
      <div class="trial"><h2>Endless Ascent</h2><p>Climb floor after floor; the thorn rises faster on each. ${(() => { const r = recs[recordKey('ascent', dailySeed(today))]; return r?.best != null ? `Today's best: ${r.best} floor${r.best === 1 ? '' : 's'}.` : 'Not yet climbed today.'; })()}</p>
        <nav class="row"><button data-ascent>Climb today's</button></nav></div>
      <div class="trial"><h2>Boss Rush</h2><p>${beatenPlaces().length >= 2 ? `Every boss you have beaten (${beatenPlaces().length}), back to back, as Sprig is now. A heart back between fights.` : 'Beat two bosses in the chapters to open the rush.'}</p>
        <nav class="row"><button data-rush ${beatenPlaces().length >= 2 ? '' : 'disabled'}>Start the rush</button></nav></div>
      <div class="trial"><h2>Daily Escape</h2><p>Today's course (${dateKey(today)}), the same for everyone who plays it today. <i>${esc(best('daily', dailySeed(today)))}</i></p>
        <nav class="row"><button data-daily>Run today's</button></nav></div>
    </div>
    ${recent.length ? `<h2>Your records (this browser)</h2><ul class="records">${recent.map(([k, v]) => { const [kind, seed] = k.split(':'); return `<li>${esc(TRIAL_NAME[kind as TrialKind] ?? kind)}, seed ${esc(seed)}: ${v.best != null ? `best ${fmtTime(v.best)}` : 'not yet escaped'} · ${v.runs} run${v.runs > 1 ? 's' : ''}</li>`; }).join('')}</ul>` : '<p class="taken">No runs yet. Records stay in this browser.</p>'}
    <p class="taken">${esc(note)}</p>
    <nav class="row"><button data-go="title">Back</button></nav>
  </section>`;
  ui.querySelector('[data-challenge]')?.addEventListener('click', () => { const c = challenge!; challenge = null; history.replaceState(null, '', location.pathname); startTrial(c.kind, c.seed); });
  ui.querySelector('[data-new]')!.addEventListener('click', () => startTrial('chase', randomSeed()));
  ui.querySelector('[data-daily]')!.addEventListener('click', () => startTrial('daily', dailySeed(today)));
  ui.querySelector('[data-oneleaf]')!.addEventListener('click', () => startTrial('oneleaf', dailySeed(today)));
  ui.querySelector('[data-oneleafnew]')!.addEventListener('click', () => startTrial('oneleaf', randomSeed()));
  ui.querySelector('[data-weekly]')!.addEventListener('click', () => startTrial('weekly', weeklySeed(today)));
  ui.querySelector('[data-ascent]')!.addEventListener('click', () => startTrial('ascent', dailySeed(today)));
  ui.querySelector('[data-rush]')?.addEventListener('click', () => startTrial('rush', 1));
  ui.querySelector('[data-byseed]')!.addEventListener('click', () => {
    const v = Number(ui.querySelector<HTMLInputElement>('[data-seed]')!.value.trim());
    if (validSeed(v)) startTrial('chase', v); else trialsPanel('A seed is a whole number from 1 to 2147483647.');
  });
  wire();
}
/** Draw Sprig standing in his current form (or a form a path would give). */
function portraits() {
  ui.querySelectorAll<HTMLCanvasElement>('canvas[data-portrait], canvas[data-form]').forEach((c) => {
    const g = c.getContext('2d')!;
    const form = (c.dataset.form as Form) ?? formOf(save);
    const st: Stats = { ...statsOf(save), form };
    const p = { x: 0, y: 0, w: st.body.w, h: st.body.h, vx: 0, vy: 0, onGround: true, face: 1, invuln: 0, lashT: 0, slingT: 9, stride: 0 } as unknown as Player;
    const k = c.width / (form === 'bloom' ? 80 : 74);
    g.save(); g.translate(c.width / 2 - (st.body.w * k) / 2, c.height - 14); g.scale(k, k); g.translate(0, -st.body.h);
    drawSprig(g, p, 0.5, st);
    g.restore();
  });
}

// ── loop: fixed steps for steady physics ──
const DT = 1 / 120;
const ASLEEP: Input = { left: false, right: false, jump: false, lash: false };
let acc = 0, last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (dt > 0) fps = fps * 0.95 + (1 / dt) * 0.05;
  gamepad();
  metrics.tick(dt);
  if (book) {
    // by the clock on the wall, so a slow frame never drags the telling
    acc = 0; book.t = (performance.now() - book.t0) / 1000;
    if ((padHeld.size || gpHeld.size) && book.t > 0.6) endBook();
    else if (book.t >= bookLength(book.b)) endBook();
  } else if (screen === 'play' && endPages && (endPages.t -= dt) <= 0) {
    reading = endPages.c; readingEnd = true; readBack = 'play'; endPages = null; show('story');
  } else if (screen === 'play' && !pro && !trial && !yard && !leaving && save.area === 'green' && !save.books.includes(BOOK_ONE.id) && !save.read.includes(1) && !save.bosses.includes('gnarl')) {
    // first home in Hollow Green: the knock in the Miller's bread
    playBook(BOOK_ONE);
  } else if (screen === 'play' && leaving) {
    acc = 0; leaving.t -= dt; fade = Math.min(1, 1 - leaving.t / LEAVE);
    if (leaving.t <= 0) { const l = leaving; leaving = null; travel(l.to, l.entry); if (l.heal) world.player.hp = world.stats.hearts; }
  } else if (screen === 'play' && juice.stop > 0) {
    juice.stop -= dt; acc = 0; // a hit lands: the world holds still for a few hundredths of a second
  } else if (screen === 'play' && pro && pro.out > 0) {
    // the prologue ends: down the bank into the dark, then Hollow Green
    acc = 0; pro.out -= dt; fade = Math.min(1, 1 - pro.out / 1.2);
    if (pro.out <= 0) endPrologue();
  } else if (screen === 'play') {
    acc += slowmo > 0 ? dt * DEFENCE.perfect.rate : dt;
    slowmo = Math.max(0, slowmo - dt);
    if (pro && !pro.run.awake && (padHeld.size || gpHeld.size)) pro.run.wake();
    while (acc >= DT) {
      const inp = (pro && !pro.run.awake) || (trial && trial.run.count > 0) ? ASLEEP : input();
      step(world, inp, DT); onEvents(world); acc -= DT;
      if (yard) { yard.log.observe(world, DT); world.player.hp = world.stats.hearts; }
      if (!pro && !trial) { if (inp.left || inp.right || inp.jump) metrics.moved(performance.now() / 1000); if (world.events.length) metrics.events(save.area, world.events); }
      if (trial && trialStep(inp)) break;
      if (pro) {
        pro.run.events(world);
        if (world.exitTo) { world.exitTo = null; pro.out = 1.2; break; }
      }
      if (world.exitTo) { const x = world.exitTo; world.exitTo = null; depart(x.to, x.entry); break; }
      if (screen !== 'play') break;
    }
  } else acc = 0;
  if (!leaving) fade = Math.max(0, fade - dt * 1.8);
  if (banner && screen === 'play') banner.t -= dt;
  if (vignette && screen === 'play') vignette.t += dt;
  if (screen === 'play' && !pro && !trial && !leaving) { save.playTime = (save.playTime ?? 0) + dt; splitT += dt; }
  if (arrival && screen === 'play' && !leaving) { arrival.t -= dt; if (banner && banner.t > 0) arrival.t = Math.min(arrival.t, 0.6); if (arrival.t <= 0) arrival = null; }
  juice.update(dt, world, screen === 'play');
  if (pro && screen === 'play') {
    pro.run.update(world, dt);
    if (pro.run.prompt) { banner = { text: pro.run.prompt, t: 4.5 }; pro.run.prompt = null; }
  } else if (screen === 'play' && !leaving) teach(world);
  const p = world.player;
  // the camera leads where he is going: a little ahead of his facing, further ahead the faster he runs, and down when he drops
  const cm = juice.prefs.camera;
  lookX += ((p.face * 55 + Math.max(-90, Math.min(90, p.vx * 0.3))) * cm - lookX) * Math.min(1, dt * 2.5);
  // in the prologue he is kept further right, so what hunts him is in sight behind
  const target = Math.max(0, Math.min(world.width - SEE.w, p.x + p.w / 2 - SEE.w * (pro || trial ? 0.58 : 0.4) + lookX * (pro || trial ? 0.4 : 1) + (1 - cm) * p.face * 30));
  camX += (target - camX) * Math.min(1, dt * 5);
  const drop = p.vy > 450 && !p.onGround ? Math.min(110, (p.vy - 450) * 0.3) * cm : 0;
  const ty = Math.max(0, Math.min(world.height - SEE.h, p.y + p.h / 2 - SEE.h * 0.6 + drop));
  camY += (ty - camY) * Math.min(1, dt * (drop ? 5 : 3));
  const LEVEL_FOR: Record<AreaId, 'fields' | 'keep' | 'fen' | 'barrows' | 'courtyard'> = { green: 'fields', downs: 'fields', tunnel: 'keep', wood: 'fen', barrows: 'barrows', mountain: 'fields', vines: 'fields',
    vlei: 'fen', fourteen: 'keep', pans: 'fields', pass: 'keep', light: 'barrows', gorge: 'fields', kite: 'fields', ward: 'courtyard', keep: 'keep', lane: 'courtyard' };
  const intensity = screen === 'play' ? mood.update(world, dt) : undefined;
  sound.update({ intensity, level: pro || trial ? 'barrows' : LEVEL_FOR[save.area], phase: screen === 'chapter' ? 'victory' : screen === 'title' || screen === 'shop' || screen === 'sprig' || screen === 'journal' ? 'menu' : 'prep', paused: screen !== 'play' && screen !== 'talk' });
  const t0 = performance.now();
  draw(now / 1000);
  // the budget: if drawing runs long for a few seconds, the drifting background is turned down (never the play)
  drawMs = drawMs * 0.95 + (performance.now() - t0) * 0.05;
  overBudget = drawMs > BUDGET.ms ? overBudget + dt : 0;
  if (overBudget > BUDGET.hold && overlays.lifeCap > 0) { overlays.lifeCap = overlays.lifeCap > 0.5 ? 0.5 : 0; overBudget = 0; }
  requestAnimationFrame(frame);
}
function draw(t: number) {
  if (book) { ctx.setTransform(canvas.width / VIEW.w, 0, 0, canvas.height / VIEW.h, 0, 0); drawBook(ctx, book.b, book.t, VIEW.w, VIEW.h, bookSprig, `Chapter ${CHAPTERS.find((c) => c.area === 'wood')!.n} of ${CHAPTERS.length}`); return; }
  // in Hollow Green, a sign over the way to the campaign's next chapter
  const nc = screen === 'play' && !pro && !trial && !yard && save.area === 'green' ? nextChapter(save) : undefined;
  overlays.goTo = nc ? (nc.area === 'wood' ? { x: 70, y: 420, dir: -1, text: `Chapter ${nc.n}: the Old Wood` } : { x: 2190, y: 400, dir: 0, text: `Chapter ${nc.n}: the Waystone` }) : null;
  ctx.setTransform(canvas.width / VIEW.w, 0, 0, canvas.height / VIEW.h, 0, 0);
  const sh = screen === 'play' ? juice.offset(t) : { x: 0, y: 0 };
  // the camera leans in on a finisher (about the blow, kept off the screen's edges), then eases back
  const z = screen === 'play' ? juice.zoom() : null, vx0 = Math.max(0, camX + sh.x), vy0 = Math.max(0, camY + sh.y);
  ctx.save();
  if (z && z.k > 1) {
    const fx = Math.max(VIEW.w * 0.2, Math.min(VIEW.w * 0.8, (z.x - vx0) * ZOOM)), fy = Math.max(VIEW.h * 0.2, Math.min(VIEW.h * 0.8, (z.y - vy0) * ZOOM));
    ctx.translate(fx, fy); ctx.scale(z.k, z.k); ctx.translate(-fx, -fy);
  }
  drawWorld(ctx, world, layers, vx0, vy0, t, marks(save), save.quests.sails === 'done', juice);
  ctx.restore();
  if (DEBUG) debugOverlay(Math.max(0, camX + sh.x), Math.max(0, camY + sh.y));
  if (juice.hurtGlow > 0 && juice.prefs.flash) {
    const g = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.45, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
    g.addColorStop(0, 'rgba(163,32,31,0)'); g.addColorStop(1, `rgba(163,32,31,${0.32 * juice.hurtGlow})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  if (trial) {
    // a trial: the night, the clock, the count-in, how far to the finish and how close the hound is
    const p = world.player, r = trial.run, c = world.chase, k = VIEW.h / SEE.h;
    if (c) nightOver(ctx, VIEW.w, VIEW.h, 0.35, (p.x + p.w / 2 - camX) * (VIEW.w / SEE.w), (p.y + p.h / 2 - camY) * k);
    if (r.kind === 'ascent') thornRise((r.thornY - camY) * k, performance.now() / 1000);
    if (r.kind === 'rush') drawHud(ctx, world, null, { level: trial.back.save.level, into: 0, need: 1, purse: 0 });
    drawTrialHud(r, Math.max(0, Math.min(1, p.x / finishOf(world))), c && c.on ? p.x - c.x : null, trial.rush ? `Boss ${trial.rush.i + 1} of ${trial.rush.areas.length}` : null);
    drawBanner(ctx, banner);
    if (fade > 0) { ctx.fillStyle = `rgba(20,16,12,${fade})`; ctx.fillRect(0, 0, VIEW.w, VIEW.h); }
    return;
  }
  if (pro) {
    // the prologue: the night over the wood, the telling, and no counters
    const p = world.player;
    nightOver(ctx, VIEW.w, VIEW.h, dawn(world), (p.x + p.w / 2 - camX) * (VIEW.w / SEE.w), (p.y + p.h / 2 - camY) * (VIEW.h / SEE.h));
    if (pro.run.caption) captionInk(ctx, pro.run.caption, VIEW.w, VIEW.h);
    drawBanner(ctx, banner);
    if (!pro.run.awake) proHint(`Press any key to wake Sprig${!pro.first || prologueSeen() ? ' · Escape skips' : ''}`);
    else if (!pro.first || prologueSeen()) proHint('Escape skips');
    if (fade > 0) { ctx.fillStyle = `rgba(20,16,12,${fade})`; ctx.fillRect(0, 0, VIEW.w, VIEW.h); }
    if (screen === 'paused') drawCard(ctx, 'Paused', ['The wind waits for you.'], `Press ${codesOf(binds, 'pause').length ? `${keysFor(binds, 'pause')} or Escape` : 'Escape'} to go on`);
    return;
  }
  const { into, need } = sapProgress(save);
  const active = (Object.keys(QUESTS) as QuestId[]).find((q) => save.quests[q] === 'active');
  drawHud(ctx, world, banner, { level: save.level, into, need, purse: save.leaves, area: tierOf(save.area) ? `Chapter ${tierOf(save.area)} · ${AREA_NAME[save.area]}` : AREA_NAME[save.area], goal: world.objective && !(world.boss === null && levelCleared(save, save.area)) ? `${world.objective.what} ${world.objective.got} / ${world.objective.need}` : undefined, quest: yard ? undefined : active ? `${QUESTS[active].name}: ${QUESTS[active].goal(save)}` : !pro && !trial ? campaignGoal(save, save.area) ?? undefined : undefined });
  if (juice.prefs.style && !trial) styleMeter();
  yardBoard();
  if (arrival && !leaving && screen !== 'title') drawArrival(ctx, arrival.card, arrival.t, arrival.life);
  if (juice.prefs.timer && screen !== 'title') speedClock();
  if (vignette) { drawVignette(ctx, vignette.e, vignette.t, vignette.fresh, VIEW.w); if (vignette.t > (vignette.fresh ? VIGNETTE.fresh : VIGNETTE.show)) vignette = null; }
  if (fade > 0) { ctx.fillStyle = `rgba(20,16,12,${fade})`; ctx.fillRect(0, 0, VIEW.w, VIEW.h); if (darkWord) drawLeaving(ctx, darkWord, fade * 1.4 - 0.2); }
  if (fade <= 0 && !leaving) darkWord = '';
  if (screen === 'paused') drawCard(ctx, 'Paused', ['The wind waits for you.'], `Press ${codesOf(binds, 'pause').length ? `${keysFor(binds, 'pause')} or Escape` : 'Escape'} to go on`);
}
/** The thorn rising up the climb: a band of bramble from its line to the bottom of the screen. */
function thornRise(y: number, t: number) {
  if (y > VIEW.h + 20) return;
  ctx.save();
  const g = ctx.createLinearGradient(0, y - 30, 0, y + 120); g.addColorStop(0, 'rgba(60,30,40,0)'); g.addColorStop(0.3, 'rgba(60,30,40,0.85)'); g.addColorStop(1, 'rgba(30,14,20,0.95)');
  ctx.fillStyle = g; ctx.fillRect(0, y - 30, VIEW.w, VIEW.h - y + 30);
  ctx.fillStyle = '#3a1a24'; ctx.strokeStyle = '#1a0a10'; ctx.lineWidth = 1.2;
  for (let x = -10; x < VIEW.w + 20; x += 26) { const h = 16 + Math.sin(x * 0.13 + t * 3) * 6; ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x + 8, y - h); ctx.lineTo(x + 16, y + 6); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
function drawTrialHud(r: TrialRun, done: number, gap: number | null, stage: string | null) {
  ctx.save();
  ctx.fillStyle = r.kind === 'rush' || r.kind === 'ascent' ? '#3a2212' : 'rgba(243,231,207,0.92)'; ctx.font = 'bold 34px Palatino, Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText(r.kind === 'ascent' ? `Floor ${r.floor + 1}` : fmtTime(r.t), VIEW.w - 28, 50);
  ctx.font = 'italic 16px Palatino, Georgia, serif'; ctx.fillText(`${TRIAL_NAME[r.kind]}${stage ? ` · ${stage}` : r.kind === 'rush' ? '' : ` · seed ${r.seed}`}${trial?.ghost ? ' · racing your ghost' : ''} · Escape to give up`, VIEW.w - 28, 74);
  if (r.kind === 'ascent' || r.kind === 'rush') {
    if (r.count > 0) { ctx.textAlign = 'center'; ctx.font = 'bold 96px Palatino, Georgia, serif'; ctx.fillText(String(Math.ceil(r.count / (COURSE.count / 3))), VIEW.w / 2, VIEW.h / 2 - 40); }
    ctx.restore(); return;
  }
  // the way to the finish, with Sprig and the hound on it
  const x0 = 28, x1 = 420, y = 44;
  ctx.strokeStyle = 'rgba(243,231,207,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  ctx.fillStyle = 'rgba(243,231,207,0.9)'; ctx.fillRect(x1 - 2, y - 10, 4, 20);
  ctx.fillStyle = '#9fb56a'; ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * done, y, 8, 0, Math.PI * 2); ctx.fill();
  if (gap !== null) {
    const near = Math.max(0, Math.min(1, 1 - (gap - 34) / 400));
    ctx.fillStyle = near > 0.6 ? '#ffb08a' : near > 0.3 ? '#f3d2a0' : 'rgba(243,231,207,0.85)'; ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 4;
    ctx.textAlign = 'left'; ctx.font = 'italic 16px Palatino, Georgia, serif';
    ctx.fillText(near > 0.6 ? 'The hound is on you!' : near > 0.3 ? 'The hound is close' : 'The hound is behind', x0, y + 30);
  }
  if (r.count > 0) {
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(243,231,207,0.95)'; ctx.font = 'bold 96px Palatino, Georgia, serif';
    ctx.fillText(String(Math.ceil(r.count / (COURSE.count / 3))), VIEW.w / 2, VIEW.h / 2 - 40);
    ctx.font = 'italic 22px Palatino, Georgia, serif'; ctx.fillText(r.kind === 'oneleaf' ? 'One Leaf: a single hurt ends it.' : 'Run right. Do not stop.', VIEW.w / 2, VIEW.h / 2 + 4);
  }
  ctx.restore();
}
const clock = (t: number) => `${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}:${(t % 60).toFixed(1).padStart(4, '0')}`;
/** The style rank, low on the right while Sprig is fighting: its name and how far toward the next. */
let styleShown = 0;
function styleMeter() {
  const st = world.style, r = rankOf(st.pts);
  styleShown = st.pts > 0 ? Math.min(1, styleShown + 0.08) : Math.max(0, styleShown - 0.03);
  if (styleShown <= 0) return;
  const next = STYLE.need[r + 1], into = next === undefined ? 1 : (st.pts - STYLE.need[r]) / (next - STYLE.need[r]);
  const x = VIEW.w - 236, y = VIEW.h - 64;
  ctx.save(); ctx.globalAlpha = styleShown;
  ctx.textAlign = 'right'; ctx.font = `italic ${18 + r * 2}px Palatino, Georgia, serif`;
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(239,228,204,0.85)'; ctx.fillStyle = r >= 4 ? '#7a2a14' : '#3a2212';
  ctx.strokeText(RANKS[r], VIEW.w - 24, y); ctx.fillText(RANKS[r], VIEW.w - 24, y);
  ctx.fillStyle = 'rgba(239,228,204,0.7)'; ctx.fillRect(x, y + 10, 212, 6);
  ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x, y + 10, 212 * Math.max(0, Math.min(1, into)), 6);
  ctx.strokeStyle = '#3a2212'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 10.5, 212, 6);
  ctx.restore();
}
function speedClock() {
  ctx.save(); ctx.textAlign = 'center'; ctx.font = 'bold 22px ui-monospace, Menlo, monospace';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(239,228,204,0.9)'; ctx.fillStyle = '#3a2212';
  const a = clock(save.playTime ?? 0), b = `${AREA_NAME[save.area]} ${clock(splitT)}${save.bestTime ? ` · best ${clock(save.bestTime)}` : ''}`;
  ctx.strokeText(a, VIEW.w / 2, 30); ctx.fillText(a, VIEW.w / 2, 30);
  ctx.font = '13px ui-monospace, Menlo, monospace'; ctx.strokeText(b, VIEW.w / 2, 48); ctx.fillText(b, VIEW.w / 2, 48);
  ctx.restore();
}
function proHint(text: string) {
  ctx.save(); ctx.font = 'italic 18px Palatino, Georgia, serif'; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(243,231,207,0.75)';
  ctx.fillText(text, VIEW.w - 24, 36); ctx.restore();
}
function resize() {
  const k = Math.min(window.innerWidth / VIEW.w, (window.innerHeight - 4) / VIEW.h);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.style.width = `${Math.floor(VIEW.w * k)}px`; canvas.style.height = `${Math.floor(VIEW.h * k)}px`;
  canvas.width = Math.floor(VIEW.w * k * dpr); canvas.height = Math.floor(VIEW.h * k * dpr);
  ui.style.setProperty('--k', String(k));
}
window.addEventListener('resize', resize);
resize();
applyPagePrefs();
show(challenge ? 'trials' : 'title');
requestAnimationFrame(frame);

// debug hooks for checking in a browser
Object.assign(window, {
  __sprig: () => world, __save: () => save, __trial: () => trial, __startTrial: startTrial, __juice: () => juice, __cam: () => ({ x: camX, y: camY, zoom: ZOOM }), __show: show, __keys: keys, __travel: travel, __bookAt: (t: number) => { if (book) book.t0 = performance.now() - t * 1000; }, __yard: () => yard, __startYard: startYard, __perf: () => ({ drawMs, fps, bits: juice.count }),
  /** Step the game by hand (for checking while the page is in the background), then draw. */
  __run: (secs: number, inp: Partial<Input> = {}) => {
    for (let t = 0; t < secs && screen === 'play'; t += DT) {
      step(world, { left: false, right: false, jump: false, lash: false, ...inp }, DT); onEvents(world);
      if (pro) { pro.run.wake(); pro.run.events(world); pro.run.update(world, DT); }
      if (trial && trialStep({ left: false, right: false, jump: false, lash: false, ...inp })) break;
      const p = world.player;
      camX = Math.max(0, Math.min(world.width - SEE.w, p.x + p.w / 2 - SEE.w * (pro || trial ? 0.58 : 0.4) + p.face * (pro || trial ? 28 : 70)));
      camY = Math.max(0, Math.min(world.height - SEE.h, p.y + p.h / 2 - SEE.h * 0.6));
      if (banner) banner.t -= DT;
      if (arrival) { arrival.t -= DT; if (arrival.t <= 0) arrival = null; }
      fade = Math.max(0, fade - DT * 1.8);
      if (world.exitTo && pro) { world.exitTo = null; endPrologue(); break; }
      if (world.exitTo) { const x = world.exitTo; world.exitTo = null; travel(x.to, x.entry); }
    }
    draw(performance.now() / 1000);
    return { screen, x: Math.round(world.player.x), hp: world.player.hp, level: save.level, sap: save.sap, leaves: save.leaves, deaths: world.deaths, state: world.state };
  },
});
