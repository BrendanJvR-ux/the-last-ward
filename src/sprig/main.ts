// Sprig: a playable slice. Keyboard: arrows or A/D to run, Space/W/Up/Z to jump (hold for higher), X/J to lash the whip, C/K to sling a seed.
import './sprig.css';
import { Ambience } from '../audio';
import { newWorld, step, leafCount, type World, type Input } from './world';
import { VIEW, SEE, buildLayers, drawWorld, drawHud, drawCard, type Layers } from './draw';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

let world: World = newWorld();
let layers: Layers = buildLayers(world);
let screen: 'title' | 'play' | 'clear' | 'paused' = 'title';
let camX = 0, camY = 166;
let banner: { text: string; t: number } | null = null;

// ── input ──
const keys = new Set<string>();
const LEFT = ['ArrowLeft', 'KeyA'], RIGHT = ['ArrowRight', 'KeyD'], JUMP = ['Space', 'ArrowUp', 'KeyW', 'KeyZ'], LASH = ['KeyX', 'KeyJ'], SLING = ['KeyC', 'KeyK'];
const any = (codes: string[]) => codes.some((c) => keys.has(c));
const input = (): Input => ({ left: any(LEFT), right: any(RIGHT), jump: any(JUMP), lash: any(LASH), sling: any(SLING) });
window.addEventListener('keydown', (e) => {
  if ([...LEFT, ...RIGHT, ...JUMP, 'ArrowDown'].includes(e.code)) e.preventDefault();
  sound.unlock(); sfx.unlock();
  if (e.repeat) return;
  keys.add(e.code);
  if (screen === 'title' && (e.code === 'Enter' || JUMP.includes(e.code))) { screen = 'play'; keys.delete(e.code); return; }
  if (screen === 'clear' && (e.code === 'Enter' || e.code === 'KeyR')) { restart(); return; }
  if (e.code === 'KeyR' && screen === 'play') { restart(); return; }
  if ((e.code === 'KeyP' || e.code === 'Escape') && (screen === 'play' || screen === 'paused')) { screen = screen === 'play' ? 'paused' : 'play'; return; }
  if (e.code === 'KeyM') { sound.setEnabled(!sound.enabled); sfx.on = sound.enabled; saveSound(); }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

// on-screen buttons for touch screens
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-key]')) {
  const code = b.dataset.key!;
  const down = (ev: Event) => { ev.preventDefault(); sound.unlock(); sfx.unlock(); keys.add(code); if (screen === 'title') { screen = 'play'; keys.delete(code); } else if (screen === 'clear') restart(); };
  const up = (ev: Event) => { ev.preventDefault(); keys.delete(code); };
  b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
}
canvas.addEventListener('pointerdown', () => { sound.unlock(); sfx.unlock(); if (screen === 'title') screen = 'play'; else if (screen === 'clear') restart(); });

function restart() { world = newWorld(); layers = buildLayers(world); camX = 0; camY = 166; screen = 'play'; banner = null; }

// ── sound: the fields' ambience under everything, and a few small effects ──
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
};

function onEvents(w: World) {
  for (const e of w.events) {
    switch (e.kind) {
      case 'jump': sfx.tone(300, 620, 0.14, 'triangle', 0.08); break;
      case 'land': sfx.noise(0.06, 400, 0.08); break;
      case 'lash': sfx.noise(0.18, 2400, 0.1); break;
      case 'sling': sfx.noise(0.12, 1500, 0.07); sfx.tone(520, 880, 0.1, 'triangle', 0.04); break;
      case 'thud': sfx.noise(0.05, 600, 0.05); break;
      case 'hit': sfx.tone(180, 90, 0.12, 'square', 0.06); sfx.noise(0.05, 900, 0.12); break;
      case 'fell': sfx.tone(240, 70, 0.3, 'triangle', 0.08); break;
      case 'hurt': sfx.tone(160, 70, 0.3, 'sawtooth', 0.06); break;
      case 'leaf': sfx.tone(1320, 1760, 0.12, 'sine', 0.07); setTimeout(() => sfx.tone(1760, 2200, 0.16, 'sine', 0.06), 70); break;
      case 'lantern': banner = { text: 'A lantern lit: you will wake here', t: 2.6 }; sfx.tone(660, 655, 1.4, 'sine', 0.07); sfx.tone(990, 985, 1.2, 'sine', 0.04); break;
      case 'die': banner = { text: 'Back to the last lantern', t: 2 }; sfx.tone(300, 110, 0.6, 'triangle', 0.08); break;
      case 'clear': screen = 'clear'; [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => sfx.tone(f, f, 0.5, 'sine', 0.07), i * 140)); break;
    }
  }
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
  if (banner) banner.t -= dt;
  // the camera leads a little in the direction Sprig faces
  const p = world.player;
  const target = Math.max(0, Math.min(world.width - SEE.w, p.x + p.w / 2 - SEE.w * 0.4 + p.face * 70));
  camX += (target - camX) * Math.min(1, dt * 5);
  const ty = Math.max(0, Math.min(world.height - SEE.h, p.y + p.h / 2 - SEE.h * 0.6));
  camY += (ty - camY) * Math.min(1, dt * 3);
  sound.update({ level: 'fields', phase: screen === 'clear' ? 'victory' : screen === 'title' ? 'menu' : 'prep', paused: screen === 'paused' });
  draw(now / 1000);
  requestAnimationFrame(frame);
}

function draw(t: number) {
  ctx.setTransform(canvas.width / VIEW.w, 0, 0, canvas.height / VIEW.h, 0, 0);
  drawWorld(ctx, world, layers, camX, camY, t);
  drawHud(ctx, world, banner);
  if (screen === 'title') drawCard(ctx, 'Sprig', ['A little root-walker who left the hunt,', 'running home to Goosebridge across the downs at dusk.', '← → or A D to run · Space / W / Z to jump (hold for higher)', 'X or J to crack the root whip · C or K to sling a seed', 'P to pause · M for sound'], 'Press Space or Enter to begin');
  else if (screen === 'paused') drawCard(ctx, 'Paused', ['The wind waits for you.'], 'Press P to go on');
  else if (screen === 'clear') {
    const tm = Math.floor(world.time);
    drawCard(ctx, 'Home to Goosebridge', [`Gilded Leaves: ${leafCount(world)} of ${world.leaves.length}`, `Time: ${Math.floor(tm / 60)}:${String(tm % 60).padStart(2, '0')} · Back to a lantern ${world.deaths} time${world.deaths === 1 ? '' : 's'}`], 'Press Enter to run it again');
  }
}

function resize() {
  const k = Math.min(window.innerWidth / VIEW.w, (window.innerHeight - 4) / VIEW.h);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.style.width = `${Math.floor(VIEW.w * k)}px`; canvas.style.height = `${Math.floor(VIEW.h * k)}px`;
  canvas.width = Math.floor(VIEW.w * k * dpr); canvas.height = Math.floor(VIEW.h * k * dpr);
}
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);

// debug hooks for checking in a browser
Object.assign(window, {
  __sprig: () => world, __screen: (s: typeof screen) => { screen = s; }, __keys: keys,
  /** Step the game by hand (for checking while the page is in the background), then draw. */
  __run: (secs: number, inp: Partial<Input> = {}) => {
    for (let t = 0; t < secs; t += DT) {
      step(world, { left: false, right: false, jump: false, lash: false, ...inp }, DT); onEvents(world);
      const p = world.player;
      camX = Math.max(0, Math.min(world.width - SEE.w, p.x + p.w / 2 - SEE.w * 0.4 + p.face * 70));
      camY = Math.max(0, Math.min(world.height - SEE.h, p.y + p.h / 2 - SEE.h * 0.6));
      if (banner) banner.t -= DT;
    }
    draw(performance.now() / 1000);
    return { x: Math.round(world.player.x), y: Math.round(world.player.y), hp: world.player.hp, leaves: leafCount(world), deaths: world.deaths, state: world.state };
  },
});
