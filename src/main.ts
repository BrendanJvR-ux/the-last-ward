import './style.css';
import { BALANCE, TOTAL_WAVES, LEVEL_BALANCE, phaseRule, type TowerType, type EnemyType, type LevelId, type RareType, type LaneId } from './balance';
import {
  type GameState, type Tower, newGame, step, rule, traceTower, untraceTower, undoTrace, clearTraces, canStartWave, startWave,
  pulseTower, pulseCheck, enemyPos, effectiveArmour, buildTower, buildCheck, placeGrant, bindTower, bindCheck, towerAt, towerById, emptyFoundations,
  towerDamage, fireRate, towerRange, toast, traceCheck, setLevel, RARE_TYPES, pulsePreview, type SpellId,
} from './game';
import { forecast } from './forecast';
import { Ambience } from './audio';
import {
  MAP_W, MAP_H, NODE, FOUNDATION_IDS, INKWELL, snapToNetwork, nearestOnLane,
  routeToEdgePoint, dist, type Vec,
} from './map';
import { render, renderVictory, towerIconCanvas, enemyIconCanvas, levelThumbnail, type ViewState } from './render';
import { entry, record, recordedCount, resetCasebook, FEATS, feat, recordFeat, resetFeats } from './casebook';
import { LANES } from './map';
import { REWARDS, EARN, seals, sealsEarned, owns, isActive, redeem, toggle, activePerks, award, awardWin, rewardIcon, resetRewards, type RewardId } from './rewards';

// ── State ───────────────────────────────────────────────────────────────────
/** Which sheet is open, and whether the main menu is showing over it. */
let currentLevel: LevelId = 'fields';
let menuOpen = true;
let s: GameState = newGame(currentLevel, activePerks(), true);
try { if (localStorage.getItem('goosebridge.speed') === '2') s.speed = 2; } catch { /* private mode */ }
/** Waves already paid out in seals this game, and whether the win has been. */
let paidWaves = 0;
let paidWin = false;
const view: ViewState = {
  hoverFoundation: null,
  selectedFoundation: null,
  bindPreview: null,
  gesture: { active: false, path: [], pointer: { x: 0, y: 0 }, slipping: 0 },
  touch: matchMedia('(pointer: coarse)').matches,
  inspectId: null,
};
/** Tower id awaiting bind confirmation. */
let bindConfirm: string | null = null;
let grantType: TowerType = BALANCE.towerTypes[0];
let popoverFor: string | null = null;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('board');
const ctx = canvas.getContext('2d')!;
const margin = $('margin');
const ribbon = $('ribbon');
const popover = $('popover');
const overlay = $('overlay');
const toastsEl = $('toasts');

const fname = (f: string) => NODE[f].foundation!.name;
const tname = (t: TowerType) => BALANCE.towers[t].name;
const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);


// ── Canvas sizing ───────────────────────────────────────────────────────────
function resize() {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
}
new ResizeObserver(resize).observe(canvas);

function toMap(e: PointerEvent): Vec {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * MAP_W, y: ((e.clientY - r.top) / r.height) * MAP_H };
}

/** Foundation under a map point: the stone ring, or the tower body above it. */
function hitFoundation(p: Vec, slack = 0): string | null {
  let best: string | null = null;
  let bd = Infinity;
  for (const f of FOUNDATION_IDS) {
    const n = NODE[f];
    const built = !!towerAt(s, f);
    const inRing = Math.hypot((p.x - n.x) / 40, (p.y - n.y) / 24) <= 1 + slack / 40;
    const inBody = built && Math.abs(p.x - n.x) <= 40 + slack && p.y <= n.y + 15 && p.y >= n.y - 145 - slack;
    if (inRing || inBody) {
      const d = dist(p, { x: n.x, y: n.y - (built ? 50 : 0) });
      if (d < bd) { bd = d; best = f; }
    }
  }
  return best;
}

/** Enemy under a map point (their bodies stand above their feet). */
function hitEnemy(p: Vec, r: number) {
  let best: GameState['enemies'][number] | null = null;
  let bd = Infinity;
  for (const e of s.enemies) {
    const q = enemyPos(e);
    const h = e.type === 'cairn' ? 52 : 22;
    const d = Math.hypot(p.x - q.x, (p.y - (q.y - h)) * (e.type === 'cairn' ? 0.6 : 1));
    const rr = e.type === 'cairn' ? r + 32 : r + 6;
    if (d < rr && d < bd) { bd = d; best = e; }
  }
  return best;
}

// ── Trace gesture ───────────────────────────────────────────────────────────
const SNAP = 60;
const SLIP = 150;

function cancelGesture(reason?: string) {
  if (view.gesture.active && reason) toast(s, reason, 'bad');
  view.gesture = { active: false, path: [], pointer: { x: 0, y: 0 }, slipping: 0 };
}

// ── Touch: press and hold to preview a pulse ────────────────────────────────
// A quick tap still does what it always did (a double-tap pulses in battle; a tap opens a tower between waves).
// Holding a finger on a tower, or on its Pulse button, previews its pulse instead and fires nothing.
const HOLD_MS = 420;
const HOLD_LINGER_MS = 2600;
interface Hold { pointerId: number; towerId: string; at: Vec; timer: number; long: boolean }
let hold: Hold | null = null;
let lingerTimer = 0;
function startHold(e: PointerEvent, towerId: string, at: Vec) {
  endHold(false);
  const h: Hold = { pointerId: e.pointerId, towerId, at, long: false, timer: 0 };
  h.timer = window.setTimeout(() => {
    h.long = true;
    window.clearTimeout(lingerTimer);
    previewFrom('touch', towerId);
    try { navigator.vibrate?.(12); } catch { /* not supported */ }
  }, HOLD_MS);
  hold = h;
}
/** Finish a hold. After a long press the preview lingers a moment so it can be read. */
function endHold(linger: boolean) {
  if (!hold) return;
  window.clearTimeout(hold.timer);
  if (hold.long && linger) {
    window.clearTimeout(lingerTimer);
    lingerTimer = window.setTimeout(() => { if (previewSource === 'touch') previewFrom(null, null); }, HOLD_LINGER_MS);
  } else if (hold.long && previewSource === 'touch') previewFrom(null, null);
  hold = null;
}
const isTouch = (e: PointerEvent) => e.pointerType === 'touch' || e.pointerType === 'pen';

// ── On the map a pulse takes a double-click (or double-tap), so a stray click spends nothing ──
const DOUBLE_MS = 450;
let lastTowerTap: { id: string; t: number } | null = null;
let doubleHints = 0;
function towerTap(t: Tower) {
  const now = performance.now();
  if (lastTowerTap && lastTowerTap.id === t.id && now - lastTowerTap.t < DOUBLE_MS) {
    lastTowerTap = null;
    pulseTower(s, t.id);
    return;
  }
  if (!pulseCheck(s, t.id).ok) { lastTowerTap = null; pulseTower(s, t.id); return; } // the rules explain why not
  lastTowerTap = { id: t.id, t: now };
  if (doubleHints < 2) { doubleHints++; toast(s, `Double-${view.touch ? 'tap' : 'click'} the ${tname(t.type)} to send its pulse.`, 'info'); }
}

canvas.addEventListener('pointerdown', (e) => {
  const p = toMap(e);
  closePopover();
  if (isTouch(e) && (s.phase === 'combat' || s.phase === 'prep')) {
    const f = hitFoundation(p, 14);
    const t = f ? towerAt(s, f) : undefined;
    if (previewable(t)) {
      // decide on release: a tap acts as before, a hold only previews
      startHold(e, t!.id, p);
      if (s.phase === 'prep') downAt = p;
      return;
    }
  }
  if (s.phase === 'combat') {
    const f = hitFoundation(p, view.touch ? 14 : 4);
    const t = f ? towerAt(s, f) : undefined;
    // A tower that can pulse wins; otherwise a click on an enemy inspects it.
    if (t && pulseCheck(s, t.id).ok) { towerTap(t); return; }
    const foe = hitEnemy(p, view.touch ? 34 : 24);
    if (foe) { view.inspectId = foe.id; return; }
    if (t) towerTap(t);
    else view.inspectId = null;
    return;
  }
  if (s.phase !== 'prep') return;
  if (dist(p, INKWELL) < 78 || dist(p, NODE.ink) < 60) {
    if (s.pendingGrant) { toast(s, 'Place the royal reinforcement first.', 'bad'); return; }
    if (s.traces.length >= rule(s).traces) { toast(s, `All ${rule(s).traces} traces drawn. Undo one to redraw.`, 'bad'); return; }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    view.gesture = { active: true, path: [{ x: NODE.ink.x, y: NODE.ink.y }], pointer: p, slipping: 0 };
    e.preventDefault();
    return;
  }
  downAt = p;
});
let downAt: Vec | null = null;

canvas.addEventListener('pointermove', (e) => {
  const p = toMap(e);
  if (hold && e.pointerId === hold.pointerId) {
    // sliding away before the hold completes cancels it (nothing fires); after, the preview stays
    if (!hold.long && dist(p, hold.at) > 26) endHold(false);
    return;
  }
  if (isTouch(e)) return; // fingers do not hover: previews come from pressing and holding
  if (view.gesture.active) {
    view.gesture.pointer = p;
    const snap = snapToNetwork(p);
    if (snap && snap.d <= SNAP) {
      view.gesture.path = routeToEdgePoint(snap.child, snap.sampleIdx, snap.point);
      view.gesture.slipping = 0;
    } else if (!snap || snap.d > SLIP) {
      cancelGesture('The thread slipped off the leyline — nothing spent.');
    } else view.gesture.slipping = 1;
    return;
  }
  const f = hitFoundation(p);
  view.hoverFoundation = f;
  const t = f ? towerAt(s, f) : undefined;
  if (previewable(t)) previewFrom('canvas', t!.id);
  else if (previewSource === 'canvas') previewFrom(null, null);
  canvas.style.cursor =
    s.phase === 'prep' && (dist(p, INKWELL) < 78) ? 'grab'
      : s.phase === 'combat' && t && pulseCheck(s, t.id).ok ? 'pointer'
        : s.phase === 'prep' && f ? 'pointer' : 'default';
});

canvas.addEventListener('pointerup', (e) => {
  const p = toMap(e);
  if (hold && e.pointerId === hold.pointerId) {
    const h = hold;
    endHold(true);
    downAt = null;
    if (h.long) return; // a hold only previews
    // a tap: exactly what a tap did before
    if (s.phase === 'combat') {
      const t = towerById(s, h.towerId);
      if (t) towerTap(t);
    } else if (s.phase === 'prep') {
      const f = towerById(s, h.towerId)?.foundation;
      if (f) { view.selectedFoundation = f; openPopover(f); }
    }
    return;
  }
  if (view.gesture.active) {
    const f = hitFoundation(p, 22);
    if (!f) cancelGesture('Released before reaching a tower — nothing spent.');
    else {
      const t = towerAt(s, f);
      if (!t) { cancelGesture(`${fname(f)} is an empty foundation — nothing spent.`); return; }
      const c = traceCheck(s, t.id);
      if (!c.ok) { cancelGesture(c.reason); return; }
      traceTower(s, t.id);
      cancelGesture();
    }
    return;
  }
  if (downAt && dist(downAt, p) < 14 && s.phase === 'prep') {
    const f = hitFoundation(p, view.touch ? 12 : 0);
    if (f) { view.selectedFoundation = f; openPopover(f); }
    else view.selectedFoundation = null;
  }
  downAt = null;
});
canvas.addEventListener('pointercancel', () => { cancelGesture(); downAt = null; endHold(false); });
// no callout or selection menu on a long press
canvas.addEventListener('contextmenu', (e) => { if (hold || previewSource === 'touch') e.preventDefault(); });
canvas.addEventListener('pointerleave', () => { if (!view.gesture.active) view.hoverFoundation = null; if (previewSource === 'canvas') previewFrom(null, null); });

// ── Popover (build / tower info) ────────────────────────────────────────────
function openPopover(f: string) {
  popoverFor = f;
  const n = NODE[f];
  popover.style.left = `${(n.x / MAP_W) * 100}%`;
  popover.style.top = `${(n.y / MAP_H) * 100}%`;
  popover.classList.toggle('flip-x', n.x > MAP_W * 0.62);
  popover.classList.toggle('flip-y', n.y > MAP_H * 0.6);
  popover.hidden = false;
  fillPopover();
  (popover.querySelector('button:not([disabled])') as HTMLButtonElement | null)?.focus({ preventScroll: true });
}
function closePopover() { popover.hidden = true; popoverFor = null; view.selectedFoundation = null; }

/** A tower's numbers for its card: attack, speed, reach, how it hits, and what else it does. */
function towerStats(type: TowerType, damage: number, rate = 1, range?: number): string {
  const st = BALANCE.towers[type];
  const cd = st.cooldown / rate;
  const n = (v: number) => (Math.round(v * 10) / 10).toString();
  const hits = type === 'bell' || type === 'chimes' ? 'Everything in range' : st.splash > 0 ? `Splash ${st.splash}` : 'Single target';
  const extra = st.slow ? `Slows ${st.slow}s per hit` : st.shred ? `Strips ${st.shred} armour per hit` : type === 'banner' || type === 'warden' ? `Towers nearby fire ${Math.round(BALANCE.pulses.bannerAura * 100)}% faster` : '';
  return `<dl class="ins-stats tw-stats">
      <div><dt>Attack</dt><dd>${n(damage)}${damage !== st.damage ? ` <small>(${st.damage} base)</small>` : ''}</dd></div>
      <div><dt>Reload</dt><dd>${Math.round(cd * 100) / 100}s${rate !== 1 ? ' <small>quickened</small>' : ''}</dd></div>
      <div><dt>Dmg / s</dt><dd>${n(damage / cd)}</dd></div>
      <div><dt>Range</dt><dd>${Math.round(range ?? st.range)}${range !== undefined && Math.round(range) < st.range ? ` <small>night (${st.range})</small>` : ''}</dd></div>
      <div><dt>Hits</dt><dd class="word">${hits}</dd></div>
      <div><dt>Cost</dt><dd>${st.cost}</dd></div>
    </dl>${extra ? `<p class="sub">${extra}.</p>` : ''}<p class="sub">Towers are never attacked, so they have no health or armour. Enemy armour is taken off every hit.</p>`;
}

function fillPopover() {
  const f = popoverFor;
  if (!f) return;
  const t = towerAt(s, f);
  const bound = !!t?.bound;
  let html = `<button class="x" data-act="close" aria-label="Close">×</button><h3>${esc(fname(f))}</h3>${bound ? '<p class="sub"><b class="giltxt">Bound in gold · a free pulse every wave</b></p>' : ''}`;
  if (t) {
    const st = BALANCE.towers[t.type];
    html += `<p><b>${esc(st.name)}</b>${t.royal ? ' (royal)' : ''}</p>${towerStats(t.type, towerDamage(s, t), fireRate(s, t), towerRange(s, t))}
      <p class="pulse"><b>Pulse — ${esc(st.pulseName)}:</b> ${esc(st.pulseText)}</p>`;
    if (s.phase === 'prep' && !t.bound) {
      html += t.traced
        ? `<button data-act="untrace" data-id="${t.id}">Remove this thread</button>`
        : `<p class="hint">Drag from the inkwell along the leyline to prepare it.</p>`;
      const bc = bindCheck(s, t.id);
      html += `<p class="sub" style="margin-top:8px">${bc.ok ? '' : esc(bc.reason)}</p><button data-act="bindAsk" data-id="${t.id}" class="gild" ${bc.ok ? '' : 'disabled'}>Bind in gold (${BALANCE.bindCost} leaves)</button>`;
    }
  } else if (s.pendingGrant) {
    html += `<p class="royal">Royal reinforcement — free. Choose its type:</p><div class="choices">`;
    for (const ty of BALANCE.towerTypes) html += `<button data-act="grant" data-f="${f}" data-type="${ty}" class="choice"><span class="ico" data-tower="${ty}"></span><span>${esc(tname(ty))}<small>free</small></span></button>`;
    html += `</div>`;
  } else {
    html += `<div class="choices">`;
    for (const ty of BALANCE.towerTypes) {
      const c = buildCheck(s, f, ty);
      html += `<button data-act="build" data-f="${f}" data-type="${ty}" class="choice" ${c.ok ? '' : 'disabled'} title="${esc(c.reason || BALANCE.towers[ty].pulseText)}"><span class="ico" data-tower="${ty}"></span><span>${esc(tname(ty))}<small>${BALANCE.towers[ty].cost} gold · ${BALANCE.towers[ty].damage} dmg / ${BALANCE.towers[ty].cooldown}s · range ${BALANCE.towers[ty].range}</small></span></button>`;
    }
    html += `</div>`;
  }
  popover.innerHTML = html;
  hydrateIcons(popover);
}

popover.addEventListener('click', (e) => handleAction(e));

// ── Actions (delegated) ─────────────────────────────────────────────────────
function handleAction(e: Event) {
  const el = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null;
  if (!el || (el as HTMLButtonElement).disabled) return;
  const a = el.dataset.act!;
  if (a === 'pulse' && swallowPulseClick) { swallowPulseClick = false; return; } // that was a long press: preview only
  const id = el.dataset.id!;
  const f = el.dataset.f!;
  const ty = el.dataset.type as TowerType;
  switch (a) {
    case 'close': closePopover(); break;
    case 'trace': traceTower(s, id); break;
    case 'untrace': untraceTower(s, id); if (popoverFor) fillPopover(); break;
    case 'undo': undoTrace(s); break;
    case 'clear': clearTraces(s); break;
    case 'pulse': pulseTower(s, id); break;
    case 'select': view.selectedFoundation = f; openPopover(f); return;
    case 'build': if (buildTower(s, f, ty)) closePopover(); else fillPopover(); break;
    case 'grantType': grantType = ty; break;
    case 'grant': if (placeGrant(s, f, ty ?? grantType)) closePopover(); break;
    case 'bindAsk': bindConfirm = id; view.bindPreview = towerById(s, id)?.foundation ?? null; closePopover(); margin.querySelector('.bind')?.scrollIntoView({ block: 'nearest' }); break;
    case 'bindCancel': bindConfirm = null; view.bindPreview = null; break;
    case 'bindDo': if (bindConfirm && bindTower(s, bindConfirm)) { bindConfirm = null; view.bindPreview = null; } break;
    case 'start': { markLessons(); if (startWave(s)) { closePopover(); bindConfirm = null; view.bindPreview = null; view.forecastLane = null; } break; }
    case 'restart': restart(); break;
    case 'resume': s.paused = false; break;
    case 'play': startLevel(el.dataset.level as LevelId); break;
    case 'menu': openMenu(); break;
    case 'closeMenu': closeMenu(); break;
    case 'menuStart': menuView = 'levels'; renderMenu(); return;
    case 'howToPlay': openTutorial(); return;
    case 'menuSprig': window.location.href = 'sprig.html'; return;
    case 'menuSound': toggleSound(); renderMenu(); return;
    case 'menuRewards': menuView = 'rewards'; renderMenu(); return;
    case 'menuCasebook': menuView = 'casebook'; renderMenu(); return;
    case 'menuExit': menuView = 'exit'; renderMenu(); return;
    case 'menuBack': menuView = 'title'; renderMenu(); return;
    case 'redeem': {
      const r = redeem(id as RewardId);
      renderMenu();
      const name = REWARDS.find((x) => x.id === id)!.name;
      if (r.ok) { applyLooks(); flashMenu(`${name} is yours.`); } else flashMenu(r.reason);
      (menuEl.querySelector(`[data-act="toggleReward"][data-id="${id}"]`) as HTMLButtonElement | null)?.focus({ preventScroll: true });
      return;
    }
    case 'toggleReward': toggle(id as RewardId); applyLooks(); renderMenu(); (menuEl.querySelector(`[data-id="${id}"]`) as HTMLButtonElement | null)?.focus({ preventScroll: true }); return;
    case 'ribbon': ribbonFolded = !ribbonFolded; break;
    case 'forecast': { const l = el.dataset.lane as LaneId; view.forecastLane = view.forecastLane === l ? null : l; ribbonSig = ''; break; }
    case 'guideSkip': endGuide(); break;
    case 'guideWait': guide = 'waited'; guideSlowUntil = 0; if (previewSource === 'guide') previewFrom(null, null); break;
    case 'replayGuide': try { localStorage.removeItem(GUIDE_KEY); localStorage.removeItem(TUTORIAL_KEY); localStorage.removeItem(LESSONS_KEY); } catch { /* ignore */ } closeTutorial(); try { localStorage.removeItem(TUTORIAL_KEY); } catch { /* ignore */ } startLevel('fields'); return;
  }
  lastSig = '';
}
margin.addEventListener('click', handleAction);
/** Set by a long press on a Pulse button so that the click following it does not fire. */
let swallowPulseClick = false;
margin.addEventListener('pointerdown', (e) => {
  if (!isTouch(e)) return;
  const b = (e.target as HTMLElement).closest('[data-act="pulse"]') as HTMLButtonElement | null;
  if (!b || b.disabled) return;
  startHold(e, b.dataset.id!, { x: e.clientX, y: e.clientY });
});
const marginRelease = (e: PointerEvent) => {
  if (!hold || e.pointerId !== hold.pointerId) return;
  if (hold.long) swallowPulseClick = true;
  endHold(true);
};
margin.addEventListener('pointerup', marginRelease);
margin.addEventListener('pointercancel', (e) => { if (hold && e.pointerId === hold.pointerId) endHold(false); });
margin.addEventListener('pointermove', (e) => { if (hold && e.pointerId === hold.pointerId && !hold.long && Math.hypot(e.clientX - hold.at.x, e.clientY - hold.at.y) > 18) endHold(false); });
margin.addEventListener('contextmenu', (e) => { if ((e.target as HTMLElement).closest('[data-act="pulse"]')) e.preventDefault(); });
margin.addEventListener('toggle', (e) => {
  const d = e.target as HTMLDetailsElement;
  const k = d.dataset?.fold as 'build' | 'bind' | undefined;
  if (k) foldOpen[k] = d.open;
}, true);
overlay.addEventListener('click', handleAction);
ribbon.addEventListener('click', handleAction);
margin.addEventListener('pointerover', (e) => {
  const el = (e.target as HTMLElement).closest('[data-bindf]') as HTMLElement | null;
  if (!bindConfirm) view.bindPreview = el ? el.dataset.bindf! : null;
  const pulse = (e.target as HTMLElement).closest('[data-act="pulse"]') as HTMLElement | null;
  if (pulse) previewFrom('margin', pulse.dataset.id!);
  else if (previewSource === 'margin' && !(e.target as HTMLElement).closest('.tower-row')) previewFrom(null, null);
});
margin.addEventListener('pointerout', (e) => {
  if (!bindConfirm) view.bindPreview = null;
  const to = (e as PointerEvent).relatedTarget as HTMLElement | null;
  if (previewSource === 'margin' && !to?.closest?.('[data-act="pulse"]') && document.activeElement?.getAttribute('data-act') !== 'pulse') previewFrom(null, null);
});
margin.addEventListener('focusin', (e) => {
  const el = (e.target as HTMLElement).closest('[data-bindf]') as HTMLElement | null;
  if (el && !bindConfirm) view.bindPreview = el.dataset.bindf!;
  const pulse = (e.target as HTMLElement).closest('[data-act="pulse"]') as HTMLElement | null;
  if (pulse) previewFrom('margin', pulse.dataset.id!);
});
margin.addEventListener('focusout', () => { if (!bindConfirm) view.bindPreview = null; if (previewSource === 'margin') previewFrom(null, null); });

/** Who is asking for a pulse preview: a Pulse control in the margin, or the pointer over a tower on the map. */
let previewSource: 'margin' | 'canvas' | 'touch' | 'guide' | null = null;
function previewFrom(src: 'margin' | 'canvas' | 'touch' | 'guide' | null, towerId: string | null) {
  previewSource = towerId ? src : null;
  view.pulsePreview = towerId;
}
/** A tower whose pulse can be previewed: prepared (traced) or bound, and not yet spent this wave. */
function previewable(t: GameState['towers'][number] | undefined) {
  return !!t && (t.traced || t.bound) && !t.committed && (s.phase === 'prep' || s.phase === 'combat');
}

$('btnPause').addEventListener('click', togglePause);
/** Double speed: the simulation runs two steps per frame. The choice is remembered in this browser. */
const SPEED_KEY = 'goosebridge.speed';
function toggleSpeed() {
  s.speed = s.speed === 1 ? 2 : 1;
  try { localStorage.setItem(SPEED_KEY, String(s.speed)); } catch { /* private mode */ }
}
$('btnSpeed').addEventListener('click', toggleSpeed);
/** Background sound: on unless turned off, remembered in this browser. It starts with the first click or key. */
const SOUND_KEY = 'goosebridge.sound';
const sound = new Ambience((() => { try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; } })());
function toggleSound() {
  sound.setEnabled(!sound.enabled);
  try { localStorage.setItem(SOUND_KEY, sound.enabled ? 'on' : 'off'); } catch { /* private mode */ }
}
$('btnSound').addEventListener('click', (ev) => { ev.stopPropagation(); toggleSound(); });
for (const ev of ['pointerdown', 'keydown'] as const) window.addEventListener(ev, () => sound.unlock(), { capture: true });
document.addEventListener('visibilitychange', () => sound.onVisibility());
$('btnRestart').addEventListener('click', restart);

function togglePause() {
  if (s.phase !== 'combat' && s.phase !== 'prep') return;
  s.paused = !s.paused;
  lastSig = '';
}

function restart() {
  view.inspectId = null;
  const speed = s.speed;
  s = newGame(currentLevel, activePerks(), true);
  s.speed = speed;
  paidWaves = 0; paidWin = false;
  bindConfirm = null;
  grantType = BALANCE.towerTypes[0];
  view.bindPreview = null;
  view.selectedFoundation = null;
  cancelGesture();
  closePopover();
  lastSig = '';
  toast(s, 'A fresh page. The siege begins again.', 'info');
  beginGuide();
}

window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement).tagName;
  if (!tutorialEl.hidden) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); closeTutorial(); } return; }
  if (menuOpen) {
    if (e.key === 'Escape') { if (menuView !== 'title') { menuView = 'title'; renderMenu(); } else if (menuCanClose()) closeMenu(); }
    return;
  }
  if (e.key === 'Escape') { closePopover(); cancelGesture(); bindConfirm = null; view.bindPreview = null; lastSig = ''; return; }
  if (e.key === 'p' || e.key === 'P' || (e.key === ' ' && tag !== 'BUTTON')) { e.preventDefault(); togglePause(); return; }
  if ((e.key === 'u' || e.key === 'U') && s.phase === 'prep') { undoTrace(s); return; }
  if (e.key === 'f' || e.key === 'F') { toggleSpeed(); return; }
  if (e.key === 'm' || e.key === 'M') { toggleSound(); return; }
  if (e.key === 'Enter' && tag !== 'BUTTON' && s.phase === 'prep') { markLessons(); startWave(s); return; }
  if (s.phase === 'combat' && /^[1-9]$/.test(e.key)) {
    const prepared = pulseable();
    const t = prepared[Number(e.key) - 1];
    if (t) pulseTower(s, t.id);
  }
});

// ── Margin, HUD, ribbon ─────────────────────────────────────────────────────
let lastSig = '';

function signature(): string {
  return JSON.stringify([
    s.phase, s.paused, s.wave, s.phase === 'prep' ? s.gold : 0, s.leaves, s.pendingGrant, s.pulsesLeft, s.traces,
    s.towers.map((t) => [t.id, t.type, t.traced, t.committed, t.bound]), bindConfirm, grantType, s.resetBanner > 0,
    guide, s.spell, s.pulsesLeft <= 0 ? s.pulseResults.slice(-2).map((r) => r.text + (r.note ?? '')) : 0,
  ]);
}

function renderRibbon() {
  const def = BALANCE.waves[s.wave - 1];
  if (!def || s.phase === 'victory') { ribbon.hidden = true; return; }
  ribbon.hidden = false;
  ribbon.classList.toggle('folded', ribbonFolded);
  ribbon.innerHTML = `<div class="ribbon-body"><button class="fold" data-act="ribbon" aria-expanded="${!ribbonFolded}" title="${ribbonFolded ? 'Show the wave preview' : 'Fold the bookmark away'}">${ribbonFolded ? '\u25be' : '\u25b4'}</button><p class="kicker">Wave ${s.wave} of ${TOTAL_WAVES}</p><h3>${esc(def.title)}</h3>
    <p class="lesson">${esc(def.lesson)}</p>${s.phase === 'prep' ? forecastHtml(def) : ''}</div>`;
  hydrateIcons(ribbon);
}

/** The bookmark's forecast: who comes in, on which road, in what order; hover, focus or tap one to see its entrance. */
function forecastHtml(def: (typeof BALANCE.waves)[number]): string {
  const items = forecast(def, (l) => LANES[l].name);
  const word = { first: 'first', with: 'alongside', then: 'next', later: 'later' } as const;
  return `<ul class="forecast" aria-label="Wave forecast">${items.map((i) => `<li><button data-act="forecast" data-lane="${i.lane}" aria-pressed="${view.forecastLane === i.lane}" title="Show where the ${esc(i.road)} comes in"><span class="eico" data-enemy="${i.type === 'cairn' ? 'cairn' : i.type}"></span><span>${esc(i.road)} ${esc(i.kind)} <i>${word[i.when]}</i></span></button></li>`).join('<li class="dot" aria-hidden="true">\u00b7</li>')}</ul>`;
}
ribbon.addEventListener('pointerover', (e) => { const b = (e.target as HTMLElement).closest('[data-act=forecast]') as HTMLElement | null; if (b && (e as PointerEvent).pointerType === 'mouse') view.forecastLane = b.dataset.lane as LaneId; });
ribbon.addEventListener('pointerout', (e) => { if ((e.target as HTMLElement).closest('[data-act=forecast]') && (e as PointerEvent).pointerType === 'mouse') view.forecastLane = null; });
ribbon.addEventListener('focusin', (e) => { const b = (e.target as HTMLElement).closest('[data-act=forecast]') as HTMLElement | null; if (b) view.forecastLane = b.dataset.lane as LaneId; });
ribbon.addEventListener('focusout', () => { view.forecastLane = null; });

function towerRow(t: GameState['towers'][number], mode: 'prep' | 'combat'): string {
  const badges = `${t.bound ? '<span class="badge gilt">bound · free pulse</span>' : ''}${t.royal ? '<span class="badge royal">royal</span>' : ''}`;
  let btn = '';
  if (mode === 'prep' && t.bound) {
    btn = `<button disabled class="gilt-btn" title="Bound towers are never traced">Gilded</button>`;
  } else if (mode === 'prep') {
    const full = s.traces.length >= rule(s).traces;
    btn = t.traced
      ? `<button data-act="untrace" data-id="${t.id}" aria-pressed="true" class="traced" title="Remove this thread">Traced ✓</button>`
      : `<button data-act="trace" data-id="${t.id}" aria-pressed="false" ${full || s.pendingGrant ? 'disabled' : ''} title="Prepare without dragging">Trace</button>`;
  } else {
    const c = pulseCheck(s, t.id);
    btn = t.committed ? `<button disabled class="spent">Pulse sent<small>still attacking</small></button>`
      : !t.bound && s.pulsesLeft <= 0 ? `<button disabled class="spent dry" title="The shared pulse was spent on another tower">No pulse left<small>still attacking</small></button>`
        : `<button data-act="pulse" data-id="${t.id}" class="pulse ${t.bound ? 'gild' : ''}" ${c.ok ? '' : 'disabled'} aria-describedby="pulse-help">${t.bound ? 'Free pulse' : 'Pulse'}</button>`;
  }
  return `<li class="tower-row ${t.traced ? 'is-traced' : ''} ${t.bound ? 'is-bound' : ''}"><span class="ico" data-tower="${t.type}"></span><span class="tw"><b>${esc(tname(t.type))}</b><small>${esc(fname(t.foundation))}</small>${badges}</span>${btn}</li>`;
}

/** In battle: say plainly whom the shared pulse is for, and once spent, what that means for the others. */
function sharedNote(): string {
  const r = rule(s);
  const prepared = s.towers.filter((t) => t.traced);
  const names = prepared.map((t) => tname(t.type));
  if (s.pulsesLeft > 0) {
    if (prepared.length < 2) return '';
    const list = names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
    return `<p class="coach">${r.pulses === 1 ? `Your ${list} share <b>one pulse</b> this wave.` : `Your ${list} share <b>${s.pulsesLeft} pulse${s.pulsesLeft === 1 ? '' : 's'}</b> this wave.`} Fire now, wait for a crowd, or save it for the other.</p>`;
  }
  const used = prepared.filter((t) => t.committed).map((t) => tname(t.type));
  const dry = prepared.filter((t) => !t.committed).map((t) => tname(t.type));
  if (!used.length) return '';
  return `<p class="coach spent">The shared pulse went to the <b>${used.join(' and the ')}</b>.${dry.length ? ` The ${dry.join(' and the ')}'s thread is dry for this wave.` : ''} Every tower keeps attacking on its own.</p>`;
}

/** First-time help: Level 1, wave 1, before it starts. */
const onboarding = () => s.level === 'fields' && s.wave === 1;

// ── The guided first wave ───────────────────────────────────────────────────
// A short, skippable lesson played on the battlefield the first time someone plays Gate Defence:
// trace the Bramble, choose a second tower, start, and then, as the first group nears the hedge,
// the battle slows and the Bramble's preview opens so the player can fire now, wait, or keep the pulse.
const GUIDE_KEY = 'goosebridge.guided';
const LESSONS_KEY = 'goosebridge.lessons';
type GuideStep = 'off' | 'traceBramble' | 'traceSecond' | 'start' | 'watch' | 'offer' | 'waited' | 'fired';
let guide: GuideStep = 'off';
/** Real time (ms) at which the slow offer ends by itself. */
let guideSlowUntil = 0;
const flag = (k: string) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
const setFlag = (k: string) => { try { localStorage.setItem(k, '1'); } catch { /* private mode */ } };
function lessons(): Record<string, boolean> { try { return JSON.parse(localStorage.getItem(LESSONS_KEY) || '{}'); } catch { return {}; } }
function learn(k: string) { const l = lessons(); if (l[k]) return; l[k] = true; try { localStorage.setItem(LESSONS_KEY, JSON.stringify(l)); } catch { /* ignore */ } }
/** Returning players (who finished or skipped the guide, or read the old guide) go straight into play. */
function guideWanted() { return s.level === 'fields' && s.wave === 1 && !flag(GUIDE_KEY) && !flag(TUTORIAL_KEY); }
function beginGuide() { guide = guideWanted() ? 'traceBramble' : 'off'; guideSlowUntil = 0; }
function endGuide() { if (guide !== 'off') setFlag(GUIDE_KEY); guide = 'off'; guideSlowUntil = 0; if (previewSource === 'guide') previewFrom(null, null); }
const bramble = () => s.towers.find((t) => t.type === 'bramble');
/** How hard the battle is slowed right now (1 = normal). */
function guideSlow(now: number) { return guide === 'offer' && now < guideSlowUntil ? BALANCE.guide.slow : 1; }

/** Move the guide on from what the player has done. */
function updateGuide(now: number) {
  if (guide === 'off') { view.spots = undefined; view.callouts = undefined; return; }
  const b = bramble();
  if (s.level !== 'fields' || s.wave > 1 || !b) { endGuide(); return; }
  if (guide === 'traceBramble' && s.traces.length >= 1) guide = 'traceSecond';
  if (guide === 'traceSecond' && s.traces.length >= 2) guide = 'start';
  if (guide === 'start' && s.phase === 'combat') guide = 'watch';
  if (s.phase === 'combat' && (guide === 'watch' || guide === 'offer' || guide === 'waited') && s.towers.some((t) => t.committed)) {
    guide = 'fired'; guideSlowUntil = 0; if (previewSource === 'guide') previewFrom(null, null);
  }
  if (guide === 'watch' && b.traced && !b.committed && s.pulsesLeft > 0) {
    // the first group nears the place the hedge would grow
    const pv = pulsePreview(s, b.id);
    const lead = s.enemies.filter((e) => e.lane === 'mill' && e.hp > 0).reduce((m, e) => Math.max(m, e.s), -1);
    const stop = pv?.hedge ? nearestStop(pv.hedge.at) : Infinity;
    if (lead > 0 && stop - lead < BALANCE.guide.rangeAhead) { guide = 'offer'; guideSlowUntil = now + BALANCE.guide.maxSeconds * 1000; previewFrom('guide', b.id); }
  }
  if (guide === 'offer' && now >= guideSlowUntil) { guide = 'waited'; if (previewSource === 'guide') previewFrom(null, null); }
  // what to point at on the map
  const inkSpot = { x: INKWELL.x, y: INKWELL.y - 4, r: 62 };
  const towerSpot = (t: Tower) => ({ x: NODE[t.foundation].x, y: NODE[t.foundation].y - 50, r: 70 });
  view.spots = undefined; view.callouts = undefined;
  if (guide === 'traceBramble') {
    view.spots = [inkSpot, towerSpot(b)];
    view.callouts = [{ x: INKWELL.x - 60, y: INKWELL.y - 120, text: 'Press the inkwell and drag along the leyline to the Bramble Tower', note: 'or press its Trace button in the margin' }];
  } else if (guide === 'traceSecond') {
    view.spots = s.towers.filter((t) => !t.traced && !t.bound).map(towerSpot);
    view.callouts = [{ x: NODE.f_junction.x + 40, y: NODE.f_junction.y + 90, text: 'Now choose a second tower', note: 'the Ember Kiln at the crossroads covers both roads; the Bell Spire guards the Mill Road' }];
  } else if (guide === 'offer') {
    const pv = pulsePreview(s, b.id);
    if (pv?.hedge) view.callouts = [{ x: pv.hedge.at.x + 60, y: pv.hedge.at.y - 140, text: `Fire now and the hedge holds about ${pv.now.length}`, note: `wait and more walk into it${pv.later.length ? ` (${pv.later.length} still coming)` : ''} · or keep the pulse for the Ember at the crossroads` }];
  }
}
/** Where on the Mill Road the Bramble's hedge would stand. */
function nearestStop(at: Vec): number { return nearestOnLane(LANES.mill, at).s; }

/** The guide's card at the top of the margin. */
function guideCard(): string {
  const skip = '<button data-act="guideSkip" class="quiet">Skip the guide</button>';
  const b = bramble();
  switch (guide) {
    case 'traceBramble': return `<div class="notice guide"><p class="kicker">A first wave, guided</p><p><b>Trace the Bramble Tower.</b> Press the inkwell beside the castle and drag along the dotted leyline to the Bramble, or press its <b>Trace</b> button below.</p>${skip}</div>`;
    case 'traceSecond': return `<div class="notice guide"><p><b>Now choose your second tower.</b> Read the bookmark's forecast: it says where the enemies come in and in what order. You will get <b>one shared pulse</b> for the two.</p>${skip}</div>`;
    case 'start': return `<div class="notice guide"><p><b>Start the wave when you are ready.</b> Every tower attacks on its own; your one pulse is the choice.</p>${skip}</div>`;
    case 'watch': return `<div class="notice guide"><p><b>Watch the Mill Road.</b> When the first file nears the Bramble, the battle will slow so you can decide.</p>${skip}</div>`;
    case 'offer': return `<div class="notice guide offer"><p><b>Fire the hedge now, wait, or keep the pulse?</b> The preview on the map shows what would happen if the ink landed now. Firing early holds the front of the file; waiting lets more walk into it; the Ember can catch them later at the crossroads.</p>
      <div class="row">${b && !b.committed ? `<button data-act="pulse" data-id="${b.id}" class="pulse">Fire the Bramble now</button>` : ''}<button data-act="guideWait">Wait and watch</button></div></div>`;
    case 'waited': return `<div class="notice guide"><p><b>You are keeping the pulse.</b> Fire it whenever you choose: the Bramble's hedge for the next file, or the Ember at the crossroads once they reach it. Hover a tower to see its preview first.</p><button data-act="guideSkip" class="quiet">Close the guide</button></div>`;
    case 'fired': return `<div class="notice guide"><p><b>Watch the result where it lands.</b> When the effect ends, its note says how many it caught, and whether firing earlier or later would have caught more.</p><button data-act="guideSkip" class="quiet">Close the guide</button></div>`;
    default: return '';
  }
}

/** The later creeps, each met first on its own level: a notice the first time one is due in a wave. */
const CREEP_LESSONS: Partial<Record<EnemyType, string>> = {
  runner: '<b>Restio Runners this wave.</b> Bundles of reeds on stilt roots: fast and light, they slip through in ones and twos. Towers near the gate catch the ones that get past.',
  pincushion: '<b>A Pincushion Warden comes this wave.</b> Slow and heavily armoured, and the creeps walking just behind its shield gain armour too. Burning ignores armour; corroding strips it.',
  bulb: '<b>A Bulb Mother comes this wave.</b> She is slow and tough, and drops a new Fen Levy every few seconds as she walks. The sooner she falls, the fewer she leaves behind.',
  lancer: '<b>Cone-Bush Lancers this wave.</b> Each throws its thorn lance at the first tower it passes: that tower is pinned and cannot shoot for a few seconds. Stun or slow them before they reach your strongest tower.',
};
function creepCards(): string {
  if (s.phase !== 'prep') return '';
  const l = lessons();
  const groups = BALANCE.waves[s.wave - 1]?.groups ?? [];
  return (Object.keys(CREEP_LESSONS) as EnemyType[]).filter((t) => !l['creep:' + t] && groups.some((g) => g.type === t))
    .map((t) => `<div class="notice lesson"><span class="eico" data-enemy="${t}"></span><p>${CREEP_LESSONS[t]}</p></div>`).join('');
}

/** Lessons met in play, once each, on Gate Defence: building, binding, and the special enemies just before they come. */
function lessonCards(): string {
  if (s.level !== 'fields') return creepCards();
  if (guide !== 'off' && guide !== 'fired' && guide !== 'waited') return '';
  const l = lessons(); let h = '';
  const groups = BALANCE.waves[s.wave - 1]?.groups ?? [];
  const cheapest = Math.min(...BALANCE.towerTypes.map((t) => BALANCE.towers[t].cost));
  if (s.phase === 'prep') {
    if (!l.build && s.wave > 1 && s.gold >= cheapest && emptyFoundations(s).length) h += `<div class="notice lesson"><p><b>You can build.</b> With ${s.gold} gold you can raise a new tower: click an empty stone ring on the map (or pick one under Build). New towers attack at once, and can be traced from now on.</p></div>`;
    if (!l.bind && s.leaves >= BALANCE.bindCost) h += `<div class="notice lesson gilt"><p><b>Three Gilded Leaves.</b> Bind a tower in gold and it fires its own free pulse every wave, without a thread or a shared charge. Choose it under <b>Bind a tower</b>.</p></div>`;
    if (!l.hound && groups.some((g) => g.type === 'hound')) h += `<div class="notice lesson"><p><b>War dogs this wave.</b> They run fast in packs and come over the bridge. A horn-mark at the bridge warns you just before; a fire or a toll on their road catches a whole pack.</p></div>`;
    if (!l.cairn && groups.some((g) => g.type === 'cairn')) h += `<div class="notice lesson"><p><b>The Stone-Bearer comes this wave.</b> It carries a giant's name-stone. Where the bearer falls, the giant kneels and blocks the road for a while, then marches on: choose where it falls.</p></div>`;
  }
  return h;
}
/** Once a lesson has been seen through a wave, it is not shown again. */
function markLessons() {
  const groups = BALANCE.waves[s.wave - 1]?.groups ?? [];
  for (const t of Object.keys(CREEP_LESSONS) as EnemyType[]) if (groups.some((g) => g.type === t)) learn('creep:' + t);
  if (s.level !== 'fields') return;
  const cheapest = Math.min(...BALANCE.towerTypes.map((t) => BALANCE.towers[t].cost));
  if (s.wave > 1 && s.gold >= cheapest) learn('build');
  if (s.leaves >= BALANCE.bindCost) learn('bind');
  if (groups.some((g) => g.type === 'hound')) learn('hound');
  if (groups.some((g) => g.type === 'cairn')) learn('cairn');
}

// ── The spellbook ───────────────────────────────────────────────────────────
/** Small ink pictures for the feats in the casebook. */
const FEAT_PICS: Record<string, string> = {
  patientInk: `<svg viewBox="0 0 64 64"><circle cx="32" cy="30" r="20" fill="none" stroke="#c39634" stroke-width="4"/><path d="M32 12 Q42 26 40 34 A8 8 0 0 1 24 34 Q22 26 32 12Z" fill="#1a2238"/><g stroke="#3a2212" stroke-width="2"><path d="M8 58 v-8 M14 58 v-12 M20 58 v-9 M44 58 v-11 M50 58 v-8 M56 58 v-12"/></g></svg>`,
  echoSnare: `<svg viewBox="0 0 64 64"><g fill="none" stroke="#1a2238" stroke-width="2.5"><circle cx="20" cy="32" r="8"/><circle cx="20" cy="32" r="14" stroke-dasharray="4 4"/><circle cx="44" cy="32" r="8"/><circle cx="44" cy="32" r="14" stroke-dasharray="4 4"/></g><path d="M8 50 H56" stroke="#3a2212" stroke-width="3"/><g stroke="#a3201f" stroke-width="2"><path d="M28 46 l4 -6 l4 6"/></g></svg>`,
};
const SPELLS: Record<SpellId, { name: string; line: string; detail: string; picture: string }> = {
  patience: {
    name: 'Patience',
    line: 'Hold the shared pulse and it grows stronger, up to a cap: a longer hedge, a wider fire.',
    detail: `A ring fills round the ink drop over ${BALANCE.spellbook.patience.rampSeconds} s of the wave; the preview shows the growing effect. Firing early is never weaker than now, so stopping a dangerous enemy early is still right.`,
    picture: `<svg viewBox="0 0 160 70" aria-hidden="true"><path d="M10 50 H150" stroke="#3a2212" stroke-width="10" stroke-linecap="round" opacity=".18"/><g stroke="#3a2212" stroke-width="2" fill="none"><path d="M40 52 v-14 M46 52 v-10 M52 52 v-16"/><path d="M88 52 v-18 M94 52 v-24 M100 52 v-20 M106 52 v-26 M112 52 v-18 M118 52 v-22"/></g><circle cx="30" cy="20" r="9" fill="none" stroke="#1a2238" stroke-width="3" stroke-dasharray="14 60"/><circle cx="104" cy="14" r="9" fill="none" stroke="#c39634" stroke-width="3"/><text x="18" y="66" font-size="10" font-style="italic" fill="#3a2212">early</text><text x="96" y="66" font-size="10" font-style="italic" fill="#3a2212">held</text></svg>`,
  },
  echo: {
    name: 'Echo',
    line: 'Your pulse lands weaker, and a moment later your next traced tower answers with a weaker pulse of its own.',
    detail: `The answer comes ${BALANCE.spellbook.echo.delay} s after the first pulse lands, from the tower you traced next (counting on round from the one you fire), and costs no charge. Fire the Bramble first to pin a file for the Ember, or the Ember first so the hedge holds the burning. Gilded pulses never echo.`,
    picture: `<svg viewBox="0 0 160 70" aria-hidden="true"><g stroke="#3a2212" stroke-width="2" fill="#e4d3b6"><rect x="16" y="22" width="18" height="30" rx="3"/><rect x="122" y="22" width="18" height="30" rx="3"/></g><path d="M34 30 Q80 -6 122 30" fill="none" stroke="#1a2238" stroke-width="2.4" stroke-dasharray="6 5"/><g font-size="14" font-weight="700" fill="#1a2238"><circle cx="25" cy="12" r="9" fill="#f6f0e2" stroke="#1a2238" stroke-width="2"/><text x="21" y="17">1</text><circle cx="131" cy="12" r="9" fill="#f6f0e2" stroke="#1a2238" stroke-width="2"/><text x="127" y="17">2</text></g><text x="62" y="66" font-size="10" font-style="italic" fill="#3a2212">${BALANCE.spellbook.echo.delay} s later</text></svg>`,
  },
};
const spellEl = $('spellbook');
function renderSpellbook() {
  const want = s.phase === 'prep' && s.wave === 3 && !s.spell && !menuOpen && tutorialEl.hidden;
  if (!want) { if (!spellEl.hidden) spellEl.hidden = true; return; }
  if (!spellEl.hidden) return;
  spellEl.innerHTML = `<div class="scroll"><p class="kicker">Two waves held</p><h2 id="spell-title">Write a rule into the spellbook</h2>
    <p class="tut-lede">Choose one. It lasts for the rest of this run, and each has a feat to earn in the casebook.</p>
    <div class="spells">${(Object.keys(SPELLS) as SpellId[]).map((id) => {
      const sp = SPELLS[id], f = FEATS.find((x) => x.spell === id)!;
      return `<article class="spell"><div class="pic">${sp.picture}</div><h3>${sp.name}</h3><p><b>${sp.line}</b></p><p class="sub">${sp.detail}</p><p class="sub feat">Feat: <i>${f.name}</i>${feat(f.id) ? ' (earned)' : ''}</p><button data-act="spell" data-spell="${id}" class="primary">Write ${sp.name}</button></article>`;
    }).join('')}</div></div>`;
  spellEl.hidden = false;
  (spellEl.querySelector('button') as HTMLButtonElement | null)?.focus({ preventScroll: true });
}
spellEl.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('[data-act=spell]') as HTMLElement | null;
  if (!b) return;
  s.spell = b.dataset.spell as SpellId;
  spellEl.hidden = true;
  toast(s, `${SPELLS[s.spell].name} is written into the spellbook for the rest of this run.`, 'gold');
  lastSig = '';
});
/** The rule in force, as a line in the margin. */
function spellNote(): string {
  if (!s.spell) return '';
  const sp = SPELLS[s.spell];
  return `<p class="spell-note"><b>Spellbook · ${sp.name}:</b> ${sp.line}</p>`;
}

/** Feats earned in play go into the casebook, with a line to say so. */
function noteFeats() {
  while (s.featLog.length) {
    const id = s.featLog.shift()!;
    const f = FEATS.find((x) => x.id === id)!;
    if (recordFeat(id, s.level, s.wave)) toast(s, `A feat for the casebook: ${f.name}!`, 'gold');
  }
}
/** Build and Bind are folded away during the first preparation; the player may open them. */
let foldOpen = { build: false, bind: false };
let foldWave = -1;

/** Towers that can be pulsed this wave, gilded first: the order the number keys use. */
function pulseable() { return [...s.towers.filter((t) => t.bound), ...s.towers.filter((t) => t.traced)]; }

/** Each open-country level has a rule of its own: say what it is doing this wave. */
function levelNotice(): string {
  if (s.flood) {
    const road = LANES[s.flood.lane].name, pct = Math.round(BALANCE.fen.wade * 100);
    return `<div class="notice level-rule"><b>The flood is over the ${esc(road)}${s.phase === 'prep' ? ' this wave' : ''}.</b> The levy, bearers and giants wade it at ${pct}% speed; the war dogs swim through. The flood moves to the other road each wave.</div>`;
  }
  if (s.level === 'barrows') {
    const N = BALANCE.night, lost = Math.round(N.rangeLoss * 100);
    const now = s.phase === 'combat' ? ` <b>Night: ${Math.round(s.night * 100)}%</b>, towers reach ${Math.round(100 - lost * s.night)}% as far.` : '';
    return `<div class="notice level-rule"><b>Night falls as each wave goes on.</b> By full night every tower reaches ${lost}% less far, except within the light of a Barrow Beacon.${now}</div>`;
  }
  return '';
}

function renderMargin() {
  const r = rule(s);
  const def = BALANCE.waves[s.wave - 1];
  let h = '';
  if (s.phase === 'prep') {
    h += `<h2><small>Preparation</small>Wave ${s.wave}: ${esc(def.title)}</h2>`;
    h += guideCard() + lessonCards() + spellNote();
    h += levelNotice();
    if (s.resetBanner > 0 && !s.traces.length) {
      h += `<div class="notice fade">The ink has faded. Every thread from the last wave is gone, and unspent pulses with it. <b>0 of ${r.traces} traced.</b></div>`;
    }
    if (s.pendingGrant) {
      h += `<div class="notice royal-card"><h3>A royal reinforcement!</h3><p>The Crown sends a fourth tower, free of charge, so the ward can meet its new demands: <b>${r.traces} threads</b> and <b>${r.pulses} pulses</b> a wave. Choose its type, then an empty foundation.</p>
        <div class="choices row">${BALANCE.towerTypes.map((ty) => `<button data-act="grantType" data-type="${ty}" class="choice ${grantType === ty ? 'on' : ''}" aria-pressed="${grantType === ty}"><span class="ico" data-tower="${ty}"></span><span>${esc(tname(ty))}</span></button>`).join('')}</div>
        <p class="sub">Place the ${esc(tname(grantType))} at:</p>
        <div class="flist">${emptyFoundations(s).map((f) => `<button data-act="grant" data-f="${f}" data-type="${grantType}">${esc(fname(f))}</button>`).join('')}</div></div>`;
    }
    // Threads
    const coach = onboarding();
    if (foldWave !== s.wave) { foldWave = s.wave; foldOpen = { build: false, bind: false }; }
    h += `<section class="card threads"><h3>Threads <span class="need">${s.traces.length} of ${r.traces}</span></h3>
      ${coach && guide === 'off' ? '<p class="coach lead">All towers attack. Trace two. During the wave, choose one to pulse.</p>' : ''}
      <p class="hint">Press the <b>inkwell</b> beside the castle, follow a leyline and release on a tower${coach ? ', or use the <b>Trace</b> buttons below' : ''}. Each thread prepares one tower for the next wave only.</p>
      <ul class="towers">${s.towers.map((t) => towerRow(t, 'prep')).join('')}</ul>
      <div class="row"><button data-act="undo" ${s.traces.length ? '' : 'disabled'}>Undo last</button><button data-act="clear" ${s.traces.length ? '' : 'disabled'}>Clear all</button></div></section>`;
    // Build
    const empties = emptyFoundations(s);
    h += (coach ? `<details class="card fold" data-fold="build" ${foldOpen.build ? 'open' : ''}><summary><h3>Build <span class="need">${s.gold} gold</span></h3></summary>` : `<section class="card"><h3>Build <span class="need">${s.gold} gold</span></h3>`) + `
      <p class="hint">Click an empty foundation on the map, or pick one here. ${BALANCE.towerTypes.map((ty) => `${esc(tname(ty).split(' ')[0])} ${BALANCE.towers[ty].cost}`).join(' · ')}.</p>
      <div class="flist">${empties.map((f) => `<button data-act="select" data-f="${f}" ${s.pendingGrant ? 'disabled' : ''}>${esc(fname(f))}</button>`).join('') || '<em>Every foundation is built.</em>'}</div>${coach ? '</details>' : '</section>'}`;
    // Bind
    h += coach ? `<details class="card bind fold" data-fold="bind" ${foldOpen.bind ? 'open' : ''}><summary><h3>Bind a tower <span class="need gilt">${s.leaves} / ${BALANCE.bindCost} leaves</span></h3></summary>` : `<section class="card bind"><h3>Bind a tower <span class="need gilt">${s.leaves} / ${BALANCE.bindCost} leaves</span></h3>`;
    const confirmT = bindConfirm ? towerById(s, bindConfirm) : undefined;
    if (confirmT) {
      h += `<div class="confirm"><p><b>Bind the ${esc(tname(confirmT.type))} at ${esc(fname(confirmT.foundation))} in gold?</b></p>
        <p>Costs <b>${BALANCE.bindCost} Gilded Leaves</b> (you have ${s.leaves}). From now on it has <b>its own free pulse every wave</b>, with no trace needed and no shared charge spent.</p>
        <p class="sub">It can no longer be traced, so your ${r.traces} threads each wave go to other towers.${confirmT.traced ? ' Its thread this round is returned.' : ''}</p>
        <div class="row"><button data-act="bindDo" class="gild">Bind for ${BALANCE.bindCost} leaves</button><button data-act="bindCancel">Cancel</button></div></div>`;
    } else {
      const unbound = s.towers.filter((t) => !t.bound);
      const first = unbound[0] ? bindCheck(s, unbound[0].id) : { ok: false, reason: '' };
      h += `<p class="hint">${s.leaves < BALANCE.bindCost
        ? `Gilded Leaves ${s.leaves}/${BALANCE.bindCost} · one for each wave survived. Bind a tower at ${BALANCE.bindCost}: it gets a free pulse every wave, no trace needed.`
        : first.ok ? 'Choose a tower. Hover or focus to preview its gold path.' : esc(first.reason)}</p>
        <div class="branches">${unbound.map((t) => {
          const c = bindCheck(s, t.id);
          return `<button data-act="bindAsk" data-id="${t.id}" data-bindf="${t.foundation}" ${c.ok ? '' : 'disabled'} title="${esc(c.reason)}"><b>${esc(tname(t.type))}</b><small>${esc(fname(t.foundation))}</small></button>`;
        }).join('')}${s.towers.filter((t) => t.bound).map((t) => `<button disabled class="bound"><b>${esc(tname(t.type))}</b><small>${esc(fname(t.foundation))} · bound in gold</small></button>`).join('')}</div>`;
    }
    h += coach ? '</details>' : '</section>';
    const c = canStartWave(s);
    h += `<div class="start"><button data-act="start" class="primary" ${c.ok ? '' : 'disabled'}>Start wave ${s.wave}</button><p class="sub">${c.ok ? 'Building, tracing and binding lock once the wave begins.' : esc(c.reason)}</p></div>`;
  } else if (s.phase === 'combat') {
    // once the shared pulse is spent (and no gilded pulse waits), the instructions fold away and the latest results take their place
    const spent = s.pulsesLeft <= 0 && !s.towers.some((t) => t.bound && !t.committed);
    const latest = s.pulseResults.slice(-2).map((x) => `<li class="${x.miss ? 'miss' : ''}">${x.miss ? '✗' : '✓'} ${esc(x.text)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</li>`).join('');
    h += `<h2><small>In battle</small>Wave ${s.wave}: ${esc(def.title)}</h2>${guideCard()}${spellNote()}${levelNotice()}
      <section class="card pulses ${spent ? 'spent-card' : ''}"><h3>Pulses <span class="need">${s.pulsesLeft} of ${r.pulses}</span></h3>
      <div class="beads" aria-hidden="true">${Array.from({ length: r.pulses }, (_, i) => `<i class="${i < s.pulsesLeft ? 'on' : ''}"></i>`).join('')}</div>
      ${spent ? (latest ? `<ul class="results">${latest}</ul>` : '<p class="sub">Pulse sent. Watch where it lands.</p>') : `${sharedNote()}
      <p class="hint" id="pulse-help">Hover or focus a Pulse button (or the tower on the map), or press and hold on a touch screen, to preview what it would do; nothing is spent until you act. Double-click (or double-tap) a tower with a wet ink drop, press its Pulse button, or press its number, to send the pulse. Shared charges never recharge and vanish at wave end. Gilded towers fire their own free pulse. Every tower keeps attacking on its own.</p>`}
      <ul class="towers">${pulseable().map((t, i) => towerRow(t, 'combat').replace('<span class="ico"', `<kbd>${i + 1}</kbd><span class="ico"`)).join('')}</ul></section>
      ${spent ? '' : `<section class="card"><h3>Unthreaded towers</h3><ul class="towers dim">${s.towers.filter((t) => !t.traced && !t.bound).map((t) => `<li class="tower-row"><span class="ico" data-tower="${t.type}"></span><span class="tw"><b>${esc(tname(t.type))}</b><small>${esc(fname(t.foundation))} · attacking</small></span></li>`).join('') || '<li class="sub">None</li>'}</ul></section>`}`;
  }
  if (s.phase === 'victory') {
    const T = STORY[s.level], next = T.next ? LEVELS.find((l) => l.id === T.next)! : null;
    h = `<h2><small>${T.num} complete</small>${T.heldTitle}</h2><p class="hint">${T.heldHint}</p><div class="start">${next
      ? `<button data-act="play" data-level="${next.id}" class="primary">On to ${next.sub}: ${next.name.replace(/^The /, 'the ')}</button>`
      : '<button data-act="menu" class="primary">Back to the menu</button>'}<button data-act="restart">${T.again}</button></div>`;
  }
  if (s.phase === 'defeat') h = `<h2><small>Wave ${s.wave}</small>${STORY[s.level].fallen}</h2><p class="hint">Restart clears gold, leaves, binds and every thread.</p><div class="start"><button data-act="restart" class="primary">Restart this level</button><button data-act="menu">Main menu</button></div>`;
  const focused = document.activeElement as HTMLElement | null;
  const key = focused && margin.contains(focused) ? focused.getAttribute('data-act') + '|' + (focused.dataset.id ?? focused.dataset.f ?? focused.dataset.type ?? '') : null;
  margin.innerHTML = h;
  hydrateIcons(margin);
  if (key) {
    const [act, k] = key.split('|');
    const again = [...margin.querySelectorAll<HTMLElement>(`[data-act="${act}"]`)].find((el) => (el.dataset.id ?? el.dataset.f ?? el.dataset.type ?? '') === k);
    (again && !(again as HTMLButtonElement).disabled ? again : margin.querySelector<HTMLElement>('button:not([disabled])'))?.focus({ preventScroll: true });
  }
}

function renderOverlay() {
  if (s.phase === 'victory') {
    overlay.hidden = false;
    overlay.className = 'victory';
    const bound = s.towers.filter((t) => t.bound).length;
    const stats = `<p class="sub">Castle ${s.castleHp}/${s.castleMax} · ${s.kills} foes turned back · ${bound} tower${bound === 1 ? '' : 's'} bound in gold</p>`;
    const T = STORY[s.level], L = LEVELS.find((l) => l.id === s.level)!, next = T.next ? LEVELS.find((l) => l.id === T.next)! : null;
    overlay.innerHTML = next
      ? `<div class="plate"><p class="kicker">${L.sub} · ${L.name}</p><h2>${T.plateTitle}</h2><p class="caption">${T.caption}</p>${stats}<button data-act="play" data-level="${next.id}" class="primary">On to ${next.sub}: ${next.name.replace(/^The /, 'the ')}</button> <button data-act="restart">Read it again</button></div>`
      : `<div class="plate"><p class="kicker">The End · The Siege of Goosebridge</p><h2>The Last Ward</h2><p class="caption">${T.caption}</p>${stats}<button data-act="menu" class="primary">Back to the menu</button> <button data-act="restart">Read it again</button></div>`;
    recordWin(s.level, s.castleHp);
  } else if (s.phase === 'defeat') {
    overlay.hidden = false;
    overlay.className = 'defeat';
    overlay.innerHTML = `<div class="plate"><p class="kicker">Wave ${s.wave}</p><h2>${STORY[s.level].fallen}</h2><p class="caption">The ink ran dry before the last ward could hold. Turn back the page and try another thread.</p><button data-act="restart" class="primary">Restart this level</button> <button data-act="menu">Main menu</button></div>`;
  } else if (s.paused) {
    overlay.hidden = false;
    overlay.className = 'paused';
    overlay.innerHTML = `<div class="plate"><h2>Paused</h2><p class="caption">A bookmark holds the page.</p><button data-act="resume" class="primary">Resume</button> <button data-act="restart">Restart</button></div>`;
  } else {
    overlay.hidden = true;
    overlay.innerHTML = '';
  }
  const btn = overlay.querySelector('button.primary') as HTMLButtonElement | null;
  btn?.focus({ preventScroll: true });
}

function renderHud() {
  $('hp').textContent = `${s.castleHp}/${s.castleMax}`;
  ($('hpbar') as HTMLElement).style.width = `${(s.castleHp / s.castleMax) * 100}%`;
  $('wave').textContent = `${Math.min(s.wave, TOTAL_WAVES)}/${TOTAL_WAVES}`;
  $('gold').textContent = String(s.gold);
  $('leaves').innerHTML = s.phase === 'victory' || s.phase === 'defeat' ? `${s.leaves}`
    : s.leaves >= BALANCE.bindCost ? `${s.leaves} <em>· ready to bind</em>`
      : `${s.leaves}/${BALANCE.bindCost} <em>· Bind a tower at ${BALANCE.bindCost}</em>`;
  const r = phaseRule(s.wave);
  const pr = $('phaseRes');
  if (s.phase === 'prep') {
    pr.className = 'phase-res prep' + (s.traces.length === r.traces ? ' done' : '');
    pr.innerHTML = s.pendingGrant ? `<b>Place the royal reinforcement</b>` : `<b>Choose ${r.traces} towers</b> · ${s.traces.length} of ${r.traces} traced`;
  } else if (s.phase === 'combat') {
    pr.className = 'phase-res combat' + (s.pulsesLeft === 0 ? ' empty' : '');
    const gild = s.towers.filter((t) => t.bound);
    pr.innerHTML = `<b>Pulses ${s.pulsesLeft}</b> of ${r.pulses} <span class="beads">${Array.from({ length: r.pulses }, (_, i) => `<i class="${i < s.pulsesLeft ? 'on' : ''}"></i>`).join('')}</span>${gild.length ? ` <span class="gildres">+ ${gild.filter((t) => !t.committed).length} gilded</span>` : ''}`;
  } else {
    pr.className = 'phase-res';
    pr.textContent = s.phase === 'victory' ? 'Victory' : 'Defeat';
  }
  $('btnPause').textContent = s.paused ? 'Resume' : 'Pause';
  ($('btnPause') as HTMLButtonElement).disabled = s.phase === 'victory' || s.phase === 'defeat';
  const fast = s.speed === 2;
  $('btnSpeed').textContent = fast ? '\u25B6\u25B6 Speed \u00d72' : '\u25B6 Speed \u00d71';
  $('btnSpeed').classList.toggle('on', fast);
  $('btnSpeed').setAttribute('aria-pressed', String(fast));
  $('btnSound').textContent = sound.enabled ? '\u266A Sound on' : 'Sound off';
  $('btnSound').classList.toggle('on', sound.enabled);
  $('btnSound').setAttribute('aria-pressed', String(sound.enabled));
  document.body.dataset.phase = s.phase;
}

const inspectEl = $('inspect');
let inspectSig = '';
function renderInspect() {
  const e = view.inspectId !== null ? s.enemies.find((x) => x.id === view.inspectId) : undefined;
  if (!e || s.phase !== 'combat') {
    if (view.inspectId !== null && !e) view.inspectId = null;
    if (!inspectEl.hidden) { inspectEl.hidden = true; inspectSig = ''; }
    return;
  }
  const st = BALANCE.enemies[e.type];
  const arm = effectiveArmour(e);
  const hp = Math.max(0, Math.ceil(e.hp));
  const status = e.mode === 'kneel' ? `Kneeling at its stone \u2014 blocking the road behind (${Math.ceil(e.modeT ?? 0)}s)`
    : e.mode === 'seek' ? 'Walking to its fallen name-stone'
      : e.mode === 'follow' ? 'Following its Stone-Bearer'
      : e.type === 'cairn' && e.mode === 'march' ? 'Marching on the gate with its stone'
        : e.stun > 0 ? 'Dazed'
          : e.type === 'lancer' ? (e.thrown ? 'Its lance is thrown' : 'Lance raised: it will throw at the first tower it passes')
            : e.type === 'bulb' ? `${BALANCE.creeps.budMax - (e.buds ?? 0)} buds left to drop`
              : e.shielded ? 'Shielded by a Pincushion Warden ahead (+' + BALANCE.creeps.shieldArmour + ' armour)' : '';
  const speedWord = st.speed >= 90 ? 'fast' : st.speed >= 35 ? 'steady' : 'slow';
  const sig = [e.id, hp, arm, e.vulnT > 0, status].join('|');
  if (sig === inspectSig) return;
  inspectSig = sig;
  inspectEl.hidden = false;
  inspectEl.innerHTML = `<button class="x" data-act="uninspect" aria-label="Close">\u00d7</button>
    <div class="ins-head"><span class="eico" data-enemy="${e.type}"></span><div><h3>${esc(st.name)}</h3><p class="sub">${esc(st.note)}</p></div></div>
    <dl class="ins-stats">
      <div><dt>Health</dt><dd>${hp} / ${st.hp}<span class="bar"><i style="width:${(100 * hp) / st.hp}%"></i></span></dd></div>
      <div><dt>Armour</dt><dd>${arm}${arm !== st.armour ? ` <small>(${st.armour} base, ${e.vulnT > 0 ? 'tarnished' : arm > st.armour ? 'shielded' : 'corroded'})</small>` : ''}</dd></div>
      <div><dt>Speed</dt><dd>${st.speed} <small>${speedWord}</small></dd></div>
      <div><dt>Castle damage</dt><dd>${st.castleDamage}</dd></div>
      <div><dt>Bounty</dt><dd>${st.bounty} <small>gold</small></dd></div>
    </dl>${status ? `<p class="status">${esc(status)}</p>` : ''}`;
  hydrateIcons(inspectEl);
}
inspectEl.addEventListener('click', (ev) => { if ((ev.target as HTMLElement).closest('[data-act=uninspect]')) { view.inspectId = null; } });

let toastSig = '';
function renderToasts() {
  const sig = s.toasts.map((t) => t.text).join('|');
  if (sig === toastSig) return;
  toastSig = sig;
  toastsEl.innerHTML = s.toasts.map((t) => `<div class="toast ${t.kind}">${esc(t.text)}</div>`).join('');
}

const iconCache = new Map<string, HTMLCanvasElement>();
function hydrateIcons(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('[data-tower]').forEach((el) => {
    const ty = el.dataset.tower as TowerType;
    const k = 't' + ty;
    if (!iconCache.has(k)) iconCache.set(k, towerIconCanvas(ty, 40));
    const src = iconCache.get(k)!;
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height; c.style.width = c.style.height = '40px';
    c.getContext('2d')!.drawImage(src, 0, 0);
    el.replaceChildren(c);
  });
  root.querySelectorAll<HTMLElement>('[data-enemy]').forEach((el) => {
    const ty = el.dataset.enemy as EnemyType;
    const k = 'e' + ty;
    if (!iconCache.has(k)) iconCache.set(k, enemyIconCanvas(ty, 44));
    const src = iconCache.get(k)!;
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height; c.style.width = c.style.height = '44px';
    c.getContext('2d')!.drawImage(src, 0, 0);
    el.replaceChildren(c);
  });
}

// ── Main menu ───────────────────────────────────────────────────────────────
const menuEl = $('menu');
const LEVELS: { id: LevelId; name: string; sub: string; blurb: string }[] = [
  { id: 'fields', name: 'Gate Defence', sub: 'Level 1', blurb: 'Two roads cross the fields to Goosebridge Castle: the Fen Levy on the Mill Road, the war dogs over the bridge. Bramble, Ember, Bell and Verdigris hold the way.' },
  { id: 'courtyard', name: 'The Castle Courtyard', sub: 'Level 2', blurb: 'The outer wall has fallen. The levy pour through the ruined gatehouse and the dogs leap the breach. Hold the east gate with gargoyles, mangonels, ink fountains, banners and the quiver-tree archers.' },
  { id: 'keep', name: 'The Keep', sub: 'Level 3', blurb: 'Inside the keep itself, seen in cut-away. The levy climb the Great Stair, the dogs come up from the cellars, and every floor leads to the wizard\u2019s study. Hold the stairs with suits of armour, flapping libraries, chandeliers, the great hearth and the old shell bastion.' },  { id: 'fen', name: 'The Flooded Fen', sub: 'Level 4', blurb: 'The water meadows in flood, the levy\u2019s own home ground. They wade the Reed Causeway, the dogs run the Eel Dyke past the sluice, and both make for the weir house. Hold it with waterwheels, heron roosts, eel traps, marsh lanterns and the shoal lantern.' },
  { id: 'barrows', name: 'The Barrows', sub: 'Level 5', blurb: 'The chalk downs at dusk, where the dogs are kennelled in the old mounds and the giants sleep. The last stand, at the Ward Ring. Hold it with standing stones, bone chimes, barrow beacons, the wardens of the dead and the sugarbird spire.' },
];

/** What each level's ending says, and where it leads. */
const STORY: Record<LevelId, { num: string; fallen: string; heldTitle: string; heldHint: string; again: string; plateTitle: string; caption: string; next?: LevelId }> = {
  fields: { num: 'Level 1', fallen: 'The gate has fallen', heldTitle: 'The gate held', heldHint: 'Every wave held at the gate. The fight moves inside the walls.', again: 'Play Gate Defence again', plateTitle: 'The gate is held',
    caption: '\u201cThe levy broke on the roads, and the dogs on the bridge. But the old wizard turned the page: the outer wall had already fallen.\u201d', next: 'courtyard' },
  courtyard: { num: 'Level 2', fallen: 'The east gate is broken', heldTitle: 'The courtyard held', heldHint: 'Every wave held in the courtyard. The fight goes indoors.', again: 'Play the courtyard again', plateTitle: 'The courtyard is held',
    caption: '\u201cThe dogs fell back over the breach and the levy broke at the gate stair. But smoke was rising inside the keep.\u201d', next: 'keep' },
  keep: { num: 'Level 3', fallen: 'The study door is broken', heldTitle: 'The study held', heldHint: 'Every wave held in the keep. The levy fall back to their fen.', again: 'Play the keep again', plateTitle: 'The study is held',
    caption: '\u201cThe levy fled down the stairs and out into the rain. But the river was rising, and in the drowned meadows they were gathering again.\u201d', next: 'fen' },
  fen: { num: 'Level 4', fallen: 'The weir house is lost', heldTitle: 'The weir held', heldHint: 'Every wave held at the weir house. The dogs run for the downs.', again: 'Play the fen again', plateTitle: 'The weir is held',
    caption: '\u201cThe levy sank back into their reeds, and the dogs ran howling for the barrows on the downs. The old wizard corked his inkwell and went after them.\u201d', next: 'barrows' },
  barrows: { num: 'Level 5', fallen: 'The Ward Ring is broken', heldTitle: 'The ring held', heldHint: 'Every wave held at the Ward Ring. Dawn comes up over the downs.', again: 'Play the barrows again', plateTitle: 'The ring is held',
    caption: '\u201cDawn came up over the downs, the giants lay down in their barrows, and the hunt-master\u2019s horn was never heard again. And so Goosebridge Castle held, and the old wizard let the ink dry on the final page.\u201d' },
};
const thumbs = new Map<LevelId, HTMLCanvasElement>();

function readRecord(id: LevelId): number | null {
  try { const v = localStorage.getItem(`goosebridge.best.${id}`); return v === null ? null : Number(v); } catch { return null; }
}
function recordWin(id: LevelId, hp: number) {
  try { const best = readRecord(id); if (best === null || hp > best) localStorage.setItem(`goosebridge.best.${id}`, String(hp)); } catch { /* private mode */ }
}

/** The menu can be closed back to a game already under way. */
function menuCanClose() { return s.phase !== 'victory' && s.phase !== 'defeat' && (s.wave > 1 || s.phase === 'combat' || s.traces.length > 0 || s.gold !== BALANCE.startGold); }

/** Which page of the menu is open. */
type MenuView = 'title' | 'levels' | 'rewards' | 'casebook' | 'exit';
let menuView: MenuView = 'title';

function renderMenu() {
  if (!thumbs.size) {
    // draw each level once in its own geometry, then return to the open one
    for (const L of LEVELS) { setLevel(L.id); thumbs.set(L.id, levelThumbnail(360)); }
    setLevel(s.level);
  }
  const here = LEVELS.find((L) => L.id === s.level)!;
  const canResume = menuCanClose();
  let body = '';
  if (menuView === 'title') {
    body = `<header><h1>The Last Ward</h1><p class="lede">A tower defence drawn in pen and ink, to hold Goosebridge Castle. Trace threads of ink from the wizard's inkwell to prepare your towers, then pulse them in battle.</p></header>
      <nav class="menu-buttons" aria-label="Main menu">
        <button data-act="menuStart" class="primary">Start</button>
        <button data-act="closeMenu" ${canResume ? '' : 'disabled'}>Resume${canResume ? `<small>${esc(here.sub)}: ${esc(here.name)}, wave ${s.wave}</small>` : '<small>no game in progress</small>'}</button>
        <button data-act="menuCasebook">Rare creature casebook<small>${recordedCount()} of ${RARE_TYPES.length} recorded</small></button>
        <button data-act="menuRewards">Redeem rewards<small>${seals()} Wizard's Seal${seals() === 1 ? '' : 's'}</small></button>
        <button data-act="menuSprig">Play Sprig<small>a little platformer: run home across the downs</small></button>
        <button data-act="howToPlay">How to play<small>a short guide on parchment</small></button>
        <button data-act="menuSound" aria-pressed="${sound.enabled}">Sound: ${sound.enabled ? 'on' : 'off'}<small>${sound.enabled ? 'wind, birds and a quiet tune · M to turn off' : 'press to hear the place and its tune'}</small></button>
        <button data-act="menuExit">Exit</button>
      </nav>`;
  } else if (menuView === 'levels') {
    const cards = LEVELS.map((L) => {
      const best = readRecord(L.id);
      const towers = LEVEL_BALANCE[L.id].towerTypes;
      return `<article class="level-card"><div class="thumb" data-thumb="${L.id}"></div><div class="lc-body">
        <p class="kicker">${esc(L.sub)}${best !== null ? ` · <span class="won">held, castle health ${best}</span>` : ''}</p>
        <h2>${esc(L.name)}</h2><p>${esc(L.blurb)}</p>
        <div class="lc-towers">${towers.map((ty) => `<span class="ico" data-tower="${ty}" title="${esc(BALANCE.towers[ty].name)}"></span>`).join('')}</div>
        <button data-act="play" data-level="${L.id}" class="primary">${s.level === L.id && canResume ? 'Start this level again' : `Begin ${esc(L.sub)}`}</button></div></article>`;
    }).join('');
    body = `<header><p class="kicker campaign">The campaign</p><h1>The Siege of Goosebridge</h1><p class="lede">Five sheets of the wizard's book, from the fields before Goosebridge Castle to the barrows on the downs. Choose a level.</p></header><div class="levels">${cards}</div><p class="menu-back"><button data-act="menuBack">Back</button></p>`;
  } else if (menuView === 'rewards') {
    const cards = REWARDS.map((r) => {
      const have = owns(r.id), on = isActive(r.id), afford = seals() >= r.cost;
      const btn = have
        ? `<button data-act="toggleReward" data-id="${r.id}" aria-pressed="${on}" class="${on ? 'gild' : ''}">${on ? 'In use ✓' : 'Switched off'}<small>${on ? 'click to switch off' : 'click to use it again'}</small></button>`
        : `<button data-act="redeem" data-id="${r.id}" class="primary" ${afford ? '' : 'disabled'}>Redeem for ${r.cost} seals${afford ? '' : `<small>you need ${r.cost - seals()} more</small>`}</button>`;
      return `<article class="reward-card ${have ? 'owned' : ''}"><span class="rico" data-reward="${r.id}"></span><div><p class="kicker">${r.kind === 'perk' ? 'Perk' : 'Look'}${have ? ' · yours' : ` · ${r.cost} seals`}</p><h3>${esc(r.name)}</h3><p>${esc(r.text)}</p>${btn}</div></article>`;
    }).join('');
    body = `<header><h1>Redeem rewards</h1>
      <p class="purse"><span class="seal" aria-hidden="true"></span><b>${seals()}</b> Wizard's Seal${seals() === 1 ? '' : 's'} to spend <small>(${sealsEarned()} earned in all)</small></p>
      <p class="lede">Earn seals by holding the line: ${EARN.perWave} for every wave survived, ${EARN.levelWon} for winning a level, ${EARN.firstWin} more the first time you win it, and ${EARN.flawless} more if the castle takes no harm. Perks apply from the next level you start; owned rewards can be switched off and on.</p></header>
      <div class="rewards">${cards}</div>
      <p class="menu-back"><button data-act="menuBack">Back</button></p>`;
  } else if (menuView === 'casebook') {
    const rarity = (t: RareType) => { const w = BALANCE.rares.weights[t]; return w >= 4 ? 'Rare' : w >= 2 ? 'Very rare' : 'Rarest of all'; };
    const entries = RARE_TYPES.map((t) => {
      const e = entry(t), st = BALANCE.enemies[t];
      if (!e || !e.seen) {
        return `<article class="case-card unseen"><span class="cico" data-rare="${t}" data-seen="0"></span><div><p class="kicker">${rarity(t)}</p><h3>Not yet seen</h3><p class="sub">A page left blank for something that has not crossed your roads yet.</p></div></article>`;
      }
      const f = e.first!;
      const when = new Date(f.date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
      const where = LEVELS.find((L) => L.id === f.level)!;
      return `<article class="case-card"><span class="cico" data-rare="${t}" data-seen="1"></span><div><p class="kicker">${rarity(t)} · ${BALANCE.rares.seals[t]} seal${BALANCE.rares.seals[t] === 1 ? '' : 's'} if caught</p><h3>${esc(st.name)}</h3><p>${esc(st.note)}</p>
        <p class="sub">First seen ${esc(when)} · ${esc(where.sub)}: ${esc(where.name)}, wave ${f.wave}</p>
        <p class="sub">Seen ${e.seen} time${e.seen === 1 ? '' : 's'} · caught ${e.caught}${e.escaped ? ` · slipped away ${e.escaped}` : ''}</p></div></article>`;
    }).join('');
    body = `<header><h1>Rare creature casebook</h1><p class="lede">Now and then, in some games but not most, something rare wanders onto the roads. It never harms the castle; catch it for gold and Wizard's Seals before it slips away. Every sighting is written down here.</p>
      <p class="purse"><b>${recordedCount()}</b> of ${RARE_TYPES.length} recorded</p></header>
      <div class="casebook">${entries}</div>
      <h2 class="feats-h">Feats of the spellbook</h2>
      <div class="casebook feats">${FEATS.map((f) => { const got = feat(f.id); const where = got ? LEVELS.find((L) => L.id === got.level)! : null;
        return `<article class="case-card ${got ? '' : 'unseen'}"><span class="fico" data-feat="${f.id}" aria-hidden="true">${FEAT_PICS[f.id]}</span><div><p class="kicker">${f.spell === 'patience' ? 'Patience' : 'Echo'}${got ? ' · earned' : ''}</p><h3>${esc(f.name)}</h3>
          <p>${esc(got ? f.text : f.clue)}</p>${got ? `<p class="sub">First earned ${esc(new Date(got.date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }))} · ${esc(where!.sub)}: ${esc(where!.name)}, wave ${got.wave}${got.times > 1 ? ` · ${got.times} times` : ''}</p>` : '<p class="sub">Not yet earned.</p>'}</div></article>`; }).join('')}</div>
      <p class="menu-back"><button data-act="menuBack">Back</button></p>`;
  } else {
    body = `<header><h1>The book is closed</h1><p class="lede">The wizard sets down his quill. You can close this tab now${canResume ? '; your game will wait on its page until you do' : ''}.</p></header>
      <p class="menu-back"><button data-act="menuBack" class="primary">Open the book again</button></p>`;
  }
  menuEl.innerHTML = `<div class="menu-panel menu-${menuView}">${body}</div>`;
  menuEl.querySelectorAll<HTMLElement>('[data-thumb]').forEach((el) => {
    const src = thumbs.get(el.dataset.thumb as LevelId)!;
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    c.getContext('2d')!.drawImage(src, 0, 0); el.replaceChildren(c);
  });
  hydrateIcons(menuEl);
  menuEl.querySelectorAll<HTMLElement>('[data-reward]').forEach((el) => el.replaceChildren(rewardIcon(el.dataset.reward as RewardId, 64)));
  menuEl.querySelectorAll<HTMLElement>('[data-rare]').forEach((el) => {
    const c = enemyIconCanvas(el.dataset.rare as EnemyType, 84);
    if (el.dataset.seen === '0') {
      // unseen: only an ink silhouette and a question mark
      const g = c.getContext('2d')!;
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(58,34,18,0.96)'; g.fillRect(0, 0, c.width, c.height); g.restore();
    }
    el.replaceChildren(c);
  });
  if (menuView !== 'rewards') (menuEl.querySelector('button.primary:not([disabled])') as HTMLButtonElement | null)?.focus({ preventScroll: true });
}
function openMenu() {
  menuOpen = true; menuEl.hidden = false; document.body.dataset.menu = '1';
  menuView = 'title';
  closePopover(); cancelGesture();
  renderMenu();
}
function closeMenu() { menuOpen = false; menuEl.hidden = true; delete document.body.dataset.menu; lastSig = ''; }
function startLevel(id: LevelId) {
  currentLevel = id;
  closeMenu();
  restart();
  iconCache.clear();
  ribbonSig = ''; overlaySig = '';
  toast(s, ({ fields: 'Level 1: Gate Defence. Hold the roads to the castle gate.', courtyard: 'Level 2: the Castle Courtyard. New towers to raise.', keep: 'Level 3: the Keep. Hold the stairs to the wizard\u2019s study.', fen: 'Level 4: the Flooded Fen. Hold the causeways to the weir house.', barrows: 'Level 5: the Barrows. Hold the Ward Ring until dawn.' } as Record<LevelId, string>)[id], 'info');
}
menuEl.addEventListener('click', handleAction);
$('btnMenu').addEventListener('click', openMenu);

// ── How to play: a short guide on a sheet of parchment ──────────────────────
const tutorialEl = $('tutorial');
const TUTORIAL_KEY = 'goosebridge.tutorialSeen';
let tutorialPaused = false;
function openTutorial() {
  const levelRule = s.level === 'fen'
    ? `<li><b>The Flooded Fen:</b> one road floods each wave. Levy and giants wade it slowly; the dogs swim straight through.</li>`
    : s.level === 'barrows'
      ? `<li><b>The Barrows:</b> night falls during each wave and towers see less far, except in the light of a Barrow Beacon.</li>`
      : '';
  tutorialEl.innerHTML = `<div class="scroll">
    <button class="x" data-act="closeTutorial" aria-label="Close">\u00d7</button>
    <h2 id="tut-title">How to hold the castle</h2>
    <p class="tut-lede">Enemies walk the roads to your gate. Every tower attacks them on its own; your ink makes them stronger.</p>
    <ol class="tut-steps">
      <li><b>Trace.</b> Before each wave, drag from the <b>inkwell</b> along the dotted leylines to a tower. Each wave asks for a set number of traced towers.</li>
      <li><b>Start the wave</b> when your threads are drawn.</li>
      <li><b>Pulse.</b> During the wave, <b>double-click</b> a traced tower (double-tap on a touch screen), or press its <b>Pulse</b> button, to send ink down its thread. When it arrives, the tower\u2019s special ability fires. Pulses are few: hover over a tower (or press and hold) to preview first.</li>
      <li><b>Build.</b> Spend gold on empty foundations between waves. Click a tower to see its stats.</li>
      <li><b>Bind in gold.</b> Gilded Leaves bind a tower for good: it gets a free pulse every wave, no thread needed.</li>
      <li><b>The spellbook.</b> After wave 2 you write one rule into it for the run: <b>Patience</b> (holding the shared pulse makes it stronger) or <b>Echo</b> (a second traced tower answers your pulse). Each has a feat in the casebook.</li>
      <li><b>Watch for</b> the warning before the war dogs come, and for the Stone-Bearer: where it falls, its giant kneels and blocks the road, then marches on.</li>
      ${levelRule}
    </ol>
    <p class="tut-foot">Threads fade at the end of every wave. Lose all castle health and the page is lost. Too slow? <b>Speed \u00d72</b> in the top bar (or the F key) runs the battle at double speed.</p>
    <div class="tut-actions"><button data-act="closeTutorial" class="primary">Got it</button> <button data-act="replayGuide">Play the guided first wave</button></div>
  </div>`;
  tutorialEl.hidden = false;
  if (s.phase === 'combat' && !s.paused) { s.paused = true; tutorialPaused = true; }
  (tutorialEl.querySelector('.tut-actions button') as HTMLButtonElement | null)?.focus({ preventScroll: true });
}
function closeTutorial() {
  if (tutorialEl.hidden) return;
  tutorialEl.hidden = true;
  try { localStorage.setItem(TUTORIAL_KEY, '1'); } catch { /* private mode */ }
  if (tutorialPaused) { s.paused = false; tutorialPaused = false; }
}
tutorialEl.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-act=replayGuide]')) { handleAction(e); return; }
  if (t === tutorialEl || t.closest('[data-act=closeTutorial]')) closeTutorial();
});
$('btnHelp').addEventListener('click', openTutorial);

// ── Main loop ───────────────────────────────────────────────────────────────
let last = performance.now();
let ribbonSig = '';
/** The bookmark folds up during battle (so it never hides the field) and on demand. */
let ribbonFolded = false;
let ribbonPhase = '';
let overlaySig = '';

/** Redeemed looks show at once; perks wait for the next game. */
function applyLooks() { view.owl = isActive('owl'); view.crimson = isActive('crimson'); }
applyLooks();

/** A short line under the menu's buttons after redeeming. */
function flashMenu(text: string) {
  const p = document.createElement('p'); p.className = 'menu-flash'; p.setAttribute('role', 'status'); p.textContent = text;
  menuEl.querySelector('.menu-panel')?.appendChild(p);
}

/** Pay seals for waves held and for the win, once each per game. */
function payOut() {
  const held = s.phase === 'victory' ? TOTAL_WAVES : s.wave - 1;
  if (held > paidWaves && s.phase !== 'defeat') {
    const n = (held - paidWaves) * EARN.perWave;
    paidWaves = held;
    award(n);
    if (s.phase !== 'victory') toast(s, `+${n} Wizard's Seal${n === 1 ? '' : 's'} for holding the wave.`, 'gold');
  }
  if (s.phase === 'victory' && !paidWin) {
    paidWin = true;
    const n = awardWin(s.level, s.castleHp === s.castleMax) + EARN.perWave;
    toast(s, `+${n} Wizard's Seals for holding the level. Spend them in the menu under Redeem rewards.`, 'gold');
  }
}

/** Write rare sightings into the casebook, pay for catches, and say what happened. */
function noteRares() {
  while (s.rareLog.length) {
    const ev = s.rareLog.shift()!;
    const name = BALANCE.enemies[ev.type].name;
    const first = !entry(ev.type)?.seen;
    record(ev.type, ev.event, s.level, ev.wave);
    if (ev.event === 'seen') {
      const lane = LANES[s.rare?.lane ?? 'mill'].name;
      toast(s, `A rare sight: a ${name} on the ${lane}!${first ? ' A new page in your casebook.' : ''}`, 'gold');
    } else if (ev.event === 'caught') {
      const n = BALANCE.rares.seals[ev.type];
      award(n);
      toast(s, `Caught the ${name}: +${BALANCE.enemies[ev.type].bounty} gold, +${n} Wizard's Seal${n === 1 ? '' : 's'}.`, 'gold');
    } else toast(s, `The ${name} slipped away.`, 'info');
  }
}

function refresh(now: number) {
  updateGuide(now);
  view.coachTrace = onboarding() && s.phase === 'prep' && guide === 'off';
  renderSpellbook();
  noteFeats();
  if (view.pulsePreview && !previewable(towerById(s, view.pulsePreview))) previewFrom(null, null);
  noteRares();
  payOut();
  const sig = signature();
  if (sig !== lastSig) {
    lastSig = sig;
    renderMargin();
    if (popoverFor) fillPopover();
  }
  if (ribbonPhase !== s.phase) { ribbonPhase = s.phase; ribbonFolded = s.phase === 'combat'; }
  const rs = `${s.wave}|${s.phase}|${ribbonFolded}`;
  if (rs !== ribbonSig) { ribbonSig = rs; renderRibbon(); }
  const os = `${s.phase}|${s.paused}`;
  if (os !== overlaySig) { overlaySig = os; renderOverlay(); }
  renderHud();
  sound.update({ level: s.level, phase: menuOpen ? 'menu' : s.phase, paused: s.paused || !spellEl.hidden });
  renderToasts();
  renderInspect();
  const k = canvas.width / MAP_W;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  if (s.phase === 'victory') renderVictory(ctx, s, now / 1000);
  else render(ctx, s, view, now / 1000);
}

function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const slow = guideSlow(now);
  if (!s.paused && !menuOpen && spellEl.hidden) for (let i = 0; i < s.speed; i++) step(s, dt * slow);
  refresh(now);
  requestAnimationFrame(frame);
}
resize();
refresh(performance.now());
openMenu();
requestAnimationFrame(frame);

// Debug / automated-check hooks (harmless in play): inspect state, advance the clock.
Object.assign(window, {
  __ward: () => s,
  __sound: () => sound,
  __advance: (seconds: number) => {
    for (let t = 0; t < seconds && !s.paused; t += 1 / 30) step(s, 1 / 30);
    refresh(performance.now());
    return { phase: s.phase, wave: s.wave, hp: s.castleHp, enemies: s.enemies.length, pulses: s.pulsesLeft };
  },
  __refresh: () => refresh(performance.now()),
  __level: (id: LevelId) => startLevel(id),
  __seals: (n: number) => { award(n); if (menuOpen) renderMenu(); return seals(); },
  __resetRewards: () => { resetRewards(); resetCasebook(); resetFeats(); applyLooks(); if (menuOpen) renderMenu(); },
  __guide: () => guide,
  /** Debug: open (or close) a tower's pulse preview as if it were hovered. */
  __preview: (id: string | null) => { previewFrom(id ? 'margin' : null, id); refresh(performance.now()); },
  /** Debug: make the current game's rare creature appear in the next wave. */
  __rare: (type: RareType) => { s.rare = { type, wave: s.phase === 'prep' ? s.wave : s.wave + 1, lane: 'mill', at: 3 }; return s.rare; },
});

