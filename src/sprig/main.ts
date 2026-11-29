// Sprig: a playable slice with a little RPG in it.
// Keyboard: arrows or A/D to run, Space/W/Up/Z to jump (hold for higher, again in mid-air with a glide),
// X/J for the close weapon, C/K for the ranged one. Sap from fallen foes and leaves levels Sprig up;
// Gilded Leaves buy gear from the wizard. Progress is kept in this browser.
import './sprig.css';
import { Ambience } from '../audio';
import { newWorld, step, leafCount, P, type World, type Input, type Player } from './world';
import { VIEW, SEE, buildLayers, drawWorld, drawHud, drawCard, drawSprig, gearIcon, type Layers } from './draw';
import {
  loadSave, writeSave, newSave, statsOf, gainSap, sapProgress, offerUpgrades, chooseUpgrade, needsPath, choosePath, formOf,
  buy, equip, canBuy, itemOf, SAP, UPGRADES, MAINS, RANGEDS, CHARMS, GROWTH, MAX_LEVEL, picksOf,
  type Save, type UpgradeId, type Slot, type Form, type Stats,
} from './rpg';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const ui = document.getElementById('ui') as HTMLDivElement;

let save: Save = loadSave();
let world: World = newWorld(statsOf(save));
let layers: Layers = buildLayers(world);
type Screen = 'title' | 'play' | 'paused' | 'levelup' | 'clear' | 'shop' | 'sprig';
let screen: Screen = 'title';
/** Where the shop and Sprig pages go back to. */
let backTo: 'title' | 'clear' = 'title';
let camX = 0, camY = 166;
let banner: { text: string; t: number } | null = null;
let offer: UpgradeId[] = [];
/** The last run brought down every creep on the stage. */
let sweptLast = false;

const FORM_NAME: Record<Form, string> = { little: 'Little Sprig', sprig: 'Sprig', scout: 'Sprig the Scout', knight: 'Sprig the Bramble-Knight', bloom: 'Sprig in Bloom' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

// ── input ──
const keys = new Set<string>();
const LEFT = ['ArrowLeft', 'KeyA'], RIGHT = ['ArrowRight', 'KeyD'], JUMP = ['Space', 'ArrowUp', 'KeyW', 'KeyZ'], LASH = ['KeyX', 'KeyJ'], SLING = ['KeyC', 'KeyK'];
const any = (codes: string[]) => codes.some((c) => keys.has(c));
const input = (): Input => ({ left: any(LEFT), right: any(RIGHT), jump: any(JUMP), lash: any(LASH), sling: any(SLING) });
window.addEventListener('keydown', (e) => {
  sound.unlock(); sfx.unlock();
  if (screen === 'play' && [...LEFT, ...RIGHT, ...JUMP, 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyM') { sound.setEnabled(!sound.enabled); sfx.on = sound.enabled; saveSound(); return; }
  if (screen === 'levelup' && /^Digit[1-3]$/.test(e.code)) { ui.querySelectorAll<HTMLButtonElement>('[data-pick]')[Number(e.code.slice(5)) - 1]?.click(); return; }
  if ((screen === 'shop' || screen === 'sprig') && e.code === 'Escape') { show(backTo); return; }
  if (screen !== 'play' && screen !== 'paused') return; // the panels take their own keys (Tab, Enter)
  keys.add(e.code);
  if (e.code === 'KeyR' && screen === 'play') { startRun(); return; }
  if (e.code === 'KeyP' || e.code === 'Escape') { show(screen === 'play' ? 'paused' : 'play'); }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-key]')) {
  const code = b.dataset.key!;
  const down = (ev: Event) => { ev.preventDefault(); sound.unlock(); sfx.unlock(); keys.add(code); };
  const up = (ev: Event) => { ev.preventDefault(); keys.delete(code); };
  b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
}
canvas.addEventListener('pointerdown', () => { sound.unlock(); sfx.unlock(); if (screen === 'paused') show('play'); });

function startRun() {
  sweptLast = false;
  world = newWorld(statsOf(save)); layers = buildLayers(world);
  camX = 0; camY = 166; banner = null; keys.clear();
  show('play');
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
function onEvents(w: World) {
  const mul = w.stats.sapMul;
  for (const e of w.events) {
    switch (e.kind) {
      case 'jump': sfx.tone(300, 620, 0.14, 'triangle', 0.08); break;
      case 'land': sfx.noise(0.06, 400, 0.08); break;
      case 'lash': sfx.noise(0.18, 2400, 0.1); break;
      case 'sling': sfx.noise(0.12, 1500, 0.07); sfx.tone(520, 880, 0.1, 'triangle', 0.04); break;
      case 'thud': sfx.noise(0.05, 600, 0.05); break;
      case 'arena': banner = { text: 'The Hunt-Master bars the gate!', t: 3 }; hornCall(); break;
      case 'horn': hornCall(); break;
      case 'stomp': sfx.tone(90, 40, 0.5, 'sine', 0.16); sfx.noise(0.3, 300, 0.14); break;
      case 'bossHit': sfx.tone(220, 120, 0.14, 'square', 0.06); sfx.noise(0.06, 900, 0.12); break;
      case 'bossFell': banner = { text: 'The Hunt-Master falls! The gate is open.', t: 4 }; sfx.tone(180, 60, 1.2, 'sawtooth', 0.06); setTimeout(() => sfx.chord([392, 494, 587, 784]), 700); addSap(e.sap ?? Math.round(SAP.huntmaster * mul)); break;
      case 'block': sfx.tone(1400, 1100, 0.12, 'square', 0.04); sfx.noise(0.04, 3000, 0.06); break;
      case 'throw': sfx.noise(0.16, 1800, 0.06); break;
      case 'bud': sfx.tone(500, 760, 0.12, 'triangle', 0.04); break;
      case 'hit': sfx.tone(180, 90, 0.12, 'square', 0.06); sfx.noise(0.05, 900, 0.12); break;
      case 'fell': sfx.tone(240, 70, 0.3, 'triangle', 0.08); addSap(e.sap ?? Math.round(SAP[e.foe ?? 'levy'] * mul)); break;
      case 'nectar': sfx.tone(660, 990, 0.2, 'sine', 0.07); setTimeout(() => sfx.tone(990, 1320, 0.25, 'sine', 0.05), 90); break;
      case 'chain': banner = { text: e.n! >= 6 ? 'Hunt chain! Sap ×3' : 'Hunt chain! Sap ×2', t: 1.8 }; sfx.chord(e.n! >= 6 ? [523, 659, 784] : [440, 554]); break;
      case 'sweep': save.leaves += e.n ?? 0; sweptLast = true; break;
      case 'hurt': sfx.tone(160, 70, 0.3, 'sawtooth', 0.06); break;
      case 'leaf': sfx.tone(1320, 1760, 0.12, 'sine', 0.07); setTimeout(() => sfx.tone(1760, 2200, 0.16, 'sine', 0.06), 70); save.leaves++; addSap(Math.max(1, Math.round(SAP.leaf * mul))); break;
      case 'lantern': banner = { text: 'A lantern lit: you will wake here', t: 2.6 }; sfx.tone(660, 655, 1.4, 'sine', 0.07); sfx.tone(990, 985, 1.2, 'sine', 0.04); break;
      case 'die': banner = { text: 'Back to the last lantern', t: 2 }; sfx.tone(300, 110, 0.6, 'triangle', 0.08); break;
      case 'clear':
        save.runs++;
        if (save.bestTime === null || w.time < save.bestTime) save.bestTime = w.time;
        writeSave(save); sfx.chord([523, 659, 784, 1046]);
        show(save.pending > 0 ? 'levelup' : 'clear');
        break;
    }
  }
}
/** The Hunt-Master's horn: a long low call, rising and falling. */
function hornCall() { sfx.tone(146, 164, 0.9, 'sawtooth', 0.05); setTimeout(() => sfx.tone(164, 110, 0.9, 'sawtooth', 0.05), 600); }
function addSap(n: number) {
  const gained = gainSap(save, n);
  writeSave(save);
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
  ui.hidden = s === 'play' || s === 'paused';
  if (ui.hidden) { ui.innerHTML = ''; canvas.focus(); return; }
  if (s === 'title') titlePanel();
  else if (s === 'levelup') levelPanel();
  else if (s === 'clear') clearPanel();
  else if (s === 'shop') shopPanel();
  else if (s === 'sprig') sprigPanel();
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
    <p class="lede">A little root-walker who left the hunt, running home to Goosebridge across the downs at dusk.</p>
    ${sapBar()}
    <p class="purse"><span class="leaf"></span> ${save.leaves} Gilded Leaves</p>
    <nav class="col">
      <button data-go="play" class="primary" autofocus>${save.runs ? 'Run again' : 'Begin'}</button>
      <button data-go="shop">The wizard's shop<small>spend Gilded Leaves on weapons and charms</small></button>
      <button data-go="sprig">${esc(FORM_NAME[formOf(save)])}<small>level, growth, upgrades and gear</small></button>
    </nav>
    <p class="keys">← → run · Space jump (again in the air once you can glide) · X ${esc(MAINS[save.equip.main].name.toLowerCase())} · C ${esc(RANGEDS[save.equip.ranged].name.toLowerCase())} · P pause · M sound</p>
  </section>`;
  wire(); portraits();
}
function clearPanel() {
  const tm = Math.floor(world.time);
  ui.innerHTML = `<section class="panel">
    <h1>Home to Goosebridge</h1>
    <p class="lede">Gilded Leaves on the road: ${leafCount(world)} of ${world.leaves.length} · Time ${Math.floor(tm / 60)}:${String(tm % 60).padStart(2, '0')} · back to a lantern ${world.deaths} time${world.deaths === 1 ? '' : 's'}</p>
    <p class="tally">Creeps brought down: <b>${world.kills} of ${world.foesTotal}</b> · best hunt chain <b>${world.chain.best}</b>${sweptLast ? `<br><span class="sweep">A clean sweep! The wizard pays ${P.spoils.sweepLeaves} Gilded Leaves.</span>` : world.kills < world.foesTotal ? `<br><small>Bring down all ${world.foesTotal} for a clean sweep: ${P.spoils.sweepLeaves} more leaves.</small>` : ''}</p>
    ${sapBar()}
    <p class="purse"><span class="leaf"></span> ${save.leaves} Gilded Leaves in the purse</p>
    <nav class="col">
      <button data-go="play" class="primary" autofocus>Run it again</button>
      <button data-go="shop">The wizard's shop<small>spend Gilded Leaves on weapons and charms</small></button>
      <button data-go="sprig">${esc(FORM_NAME[formOf(save)])}<small>level, growth, upgrades and gear</small></button>
      <button data-go="title">Back to the title</button>
    </nav>
  </section>`;
  backTo = 'clear';
  wire();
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
      choosePath(save, b.dataset.path as 'scout' | 'knight'); writeSave(save); applyStats(); sfx.chord([523, 659, 784]); levelPanel();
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
    chooseUpgrade(save, b.dataset.pick as UpgradeId); writeSave(save); applyStats(); sfx.tone(880, 1320, 0.2, 'sine', 0.07);
    if (save.pending > 0) levelPanel();
    else show(world.state === 'clear' ? 'clear' : 'play');
  }));
  if (!offer.length) { save.pending = 0; writeSave(save); show(world.state === 'clear' ? 'clear' : 'play'); }
}
function shopPanel() {
  const row = (slot: Slot, id: string) => {
    const it = itemOf(slot, id), owned = (save.owned[slot] as string[]).includes(id), on = (save.equip as Record<Slot, string>)[slot] === id;
    const c = canBuy(save, slot, id);
    const act = on ? `<span class="on">Carried</span>` : owned ? `<button data-equip="${slot}:${id}">Carry</button>`
      : c.ok ? `<button data-buy="${slot}:${id}" class="primary"><span class="leaf"></span> ${it.price}</button>` : `<span class="no"><span class="leaf"></span> ${it.price}<small>${esc(c.reason)}</small></span>`;
    return `<li class="${on ? 'carried' : ''}"><canvas width="64" height="64" data-icon="${slot}:${id}"></canvas><div><b>${esc(it.name)}</b><span>${esc(it.text)}</span></div>${act}</li>`;
  };
  ui.innerHTML = `<section class="panel shop">
    <header><h1>The Wizard's Shop</h1><p class="purse"><span class="leaf"></span> ${save.leaves} Gilded Leaves</p></header>
    <p class="lede">"Leaves for the inkwell, gear for the road," says the old wizard, and lays out what the downs have given him.</p>
    <div class="cols">
      <div><h2>Close weapon <small>X</small></h2><ul>${(Object.keys(MAINS)).map((id) => row('main', id)).join('')}</ul></div>
      <div><h2>Ranged weapon <small>C</small></h2><ul>${(Object.keys(RANGEDS)).map((id) => row('ranged', id)).join('')}</ul></div>
      <div><h2>Charm</h2><ul>${(Object.keys(CHARMS)).map((id) => row('charm', id)).join('')}</ul></div>
    </div>
    <nav class="row"><button data-go="${backTo}" autofocus>Done</button><button data-go="play" class="primary">Run</button></nav>
  </section>`;
  ui.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) => b.addEventListener('click', () => {
    const [slot, id] = b.dataset.buy!.split(':') as [Slot, string];
    if (buy(save, slot, id)) { writeSave(save); sfx.chord([660, 880]); shopPanel(); }
  }));
  ui.querySelectorAll<HTMLButtonElement>('[data-equip]').forEach((b) => b.addEventListener('click', () => {
    const [slot, id] = b.dataset.equip!.split(':') as [Slot, string];
    equip(save, slot, id); writeSave(save); sfx.tone(700, 900, 0.1, 'triangle', 0.05); shopPanel();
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
        </dl>
        <p class="taken"><b>Upgrades:</b> ${taken.length ? esc(taken.join(' · ')) : 'none yet'}</p>
        <p class="taken"><b>Runs home:</b> ${save.runs}${save.bestTime !== null ? ` · best ${Math.floor(save.bestTime / 60)}:${String(Math.floor(save.bestTime) % 60).padStart(2, '0')}` : ''}</p>
      </div>
    </div>
    <nav class="row"><button data-go="${backTo}" autofocus>Done</button><button data-reset class="quiet">Start Sprig over…</button></nav>
  </section>`;
  ui.querySelector<HTMLButtonElement>('[data-reset]')!.addEventListener('click', (ev) => {
    const b = ev.currentTarget as HTMLButtonElement;
    if (b.dataset.sure) { save = newSave(); writeSave(save); world = newWorld(statsOf(save)); show('title'); return; }
    b.dataset.sure = '1'; b.textContent = 'Press again to forget every level, leaf and piece of gear';
  });
  wire(); portraits();
}
/** Buttons that just move between panels. */
function wire() {
  ui.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) => b.addEventListener('click', () => {
    const go = b.dataset.go as Screen | 'play';
    if (go === 'play') startRun();
    else { if (go === 'title') backTo = 'title'; show(go); }
  }));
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
let acc = 0, last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (screen === 'play') {
    acc += dt;
    while (acc >= DT) { step(world, input(), DT); onEvents(world); acc -= DT; if (screen !== 'play') break; }
  } else acc = 0;
  if (banner && screen === 'play') banner.t -= dt;
  const p = world.player;
  const target = Math.max(0, Math.min(world.width - SEE.w, p.x + p.w / 2 - SEE.w * 0.4 + p.face * 70));
  camX += (target - camX) * Math.min(1, dt * 5);
  const ty = Math.max(0, Math.min(world.height - SEE.h, p.y + p.h / 2 - SEE.h * 0.6));
  camY += (ty - camY) * Math.min(1, dt * 3);
  sound.update({ level: 'fields', phase: screen === 'clear' ? 'victory' : screen === 'title' || screen === 'shop' || screen === 'sprig' ? 'menu' : 'prep', paused: screen !== 'play' });
  draw(now / 1000);
  requestAnimationFrame(frame);
}
function draw(t: number) {
  ctx.setTransform(canvas.width / VIEW.w, 0, 0, canvas.height / VIEW.h, 0, 0);
  drawWorld(ctx, world, layers, camX, camY, t);
  const { into, need } = sapProgress(save);
  drawHud(ctx, world, banner, { level: save.level, into, need, purse: save.leaves });
  if (screen === 'paused') drawCard(ctx, 'Paused', ['The wind waits for you.'], 'Press P to go on');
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
show('title');
requestAnimationFrame(frame);

// debug hooks for checking in a browser
Object.assign(window, {
  __sprig: () => world, __save: () => save, __show: show, __keys: keys,
  /** Step the game by hand (for checking while the page is in the background), then draw. */
  __run: (secs: number, inp: Partial<Input> = {}) => {
    for (let t = 0; t < secs && screen === 'play'; t += DT) {
      step(world, { left: false, right: false, jump: false, lash: false, ...inp }, DT); onEvents(world);
      const p = world.player;
      camX = Math.max(0, Math.min(world.width - SEE.w, p.x + p.w / 2 - SEE.w * 0.4 + p.face * 70));
      camY = Math.max(0, Math.min(world.height - SEE.h, p.y + p.h / 2 - SEE.h * 0.6));
      if (banner) banner.t -= DT;
    }
    draw(performance.now() / 1000);
    return { screen, x: Math.round(world.player.x), hp: world.player.hp, level: save.level, sap: save.sap, leaves: save.leaves, deaths: world.deaths, state: world.state };
  },
});
