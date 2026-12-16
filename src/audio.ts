// Background sound, made in the browser with Web Audio: no sound files.
// Each level has its own ambience (wind and birds over the fields, crows in the courtyard, the hearth
// crackling in the keep, water and frogs in the fen, a howling wind and owls on the downs) under a
// quiet modal tune: a slow pad and a few plucked notes, which quicken a little during a wave.
import type { LevelId } from './balance';

export type Phase = 'menu' | 'prep' | 'combat' | 'victory' | 'defeat';
/**
 * How tense the moment is, for a game that knows (Sprig does; the tower game leaves it out): exploring, a creep
 * near, being chased, a boss fight, or down to the last heart. Each changes the tempo, the drum, a bass line and how
 * muffled the tune is, switching on the beat.
 */
export type Intensity = 'explore' | 'danger' | 'chase' | 'boss' | 'low';
export interface Mood { level: LevelId; phase: Phase; paused: boolean; intensity?: Intensity }

interface LevelSound {
  /** Root of the tune in Hz, and the scale it walks (semitones above the root). */
  root: number;
  scale: number[];
  /** Pad voicing, semitones above the root. */
  pad: number[];
  /** Base wind: band-pass centre and loudness. */
  wind: [number, number];
  /** Occasional sounds: which kind, and the gap range in seconds. */
  calls: { kind: 'bird' | 'crow' | 'crackle' | 'frog' | 'owl' | 'drip' | 'chime'; every: [number, number] }[];
  /** A low rumble under everything (the keep's stone, the downs). */
  rumble?: number;
  /** Water lapping (the fen). */
  water?: boolean;
}

const D = 146.83, A = 110, E = 164.81, G = 98, C = 130.81;
const LEVELS: Record<LevelId, LevelSound> = {
  fields: { root: D, scale: [0, 2, 5, 7, 9, 12, 14], pad: [0, 7, 14], wind: [700, 0.035], calls: [{ kind: 'bird', every: [2.5, 7] }] },
  courtyard: { root: A, scale: [0, 2, 3, 7, 9, 12, 14], pad: [0, 7, 15], wind: [520, 0.04], calls: [{ kind: 'crow', every: [7, 16] }, { kind: 'chime', every: [18, 34] }] },
  keep: { root: C, scale: [0, 2, 3, 5, 7, 10, 12], pad: [0, 3, 10], wind: [300, 0.015], rumble: 0.05, calls: [{ kind: 'crackle', every: [0.06, 0.5] }, { kind: 'drip', every: [4, 11] }] },
  fen: { root: E, scale: [0, 2, 3, 7, 8, 12, 14], pad: [0, 7, 12], wind: [900, 0.02], water: true, calls: [{ kind: 'frog', every: [3, 9] }, { kind: 'bird', every: [9, 20] }] },
  barrows: { root: G, scale: [0, 1, 5, 7, 8, 12, 13], pad: [0, 7, 13], wind: [420, 0.07], rumble: 0.04, calls: [{ kind: 'owl', every: [9, 20] }] },
};

const semi = (f: number, n: number) => f * Math.pow(2, n / 12);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class Ambience {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  /** A low-pass over the tune alone: closes when Sprig is down to his last heart. */
  private tint!: BiquadFilterNode;
  private amb!: GainNode;
  private echo!: DelayNode;
  private noise!: AudioBuffer;
  private layer: { stop: () => void } | null = null;
  private mood: Mood = { level: 'fields', phase: 'menu', paused: false };
  private layerFor = '';
  private nextBeat = 0;
  private beat = 0;
  private nextCall: number[] = [];
  enabled: boolean;
  /** 0..1, the overall loudness. */
  volume = 0.8;

  constructor(enabled: boolean) { this.enabled = enabled; }

  /** Browsers only allow sound after a click or key press: call this from one. */
  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination);
      // a gentle low-pass over everything keeps it soft, like a page of old paper
      const soft = c.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 5200; soft.connect(this.master);
      this.tint = c.createBiquadFilter(); this.tint.type = 'lowpass'; this.tint.frequency.value = 6000; this.tint.connect(soft);
      this.music = c.createGain(); this.music.gain.value = 0.9; this.music.connect(this.tint);
      this.amb = c.createGain(); this.amb.gain.value = 1; this.amb.connect(soft);
      // a long, quiet echo for the plucked notes
      this.echo = c.createDelay(2); this.echo.delayTime.value = 0.42;
      const fb = c.createGain(); fb.gain.value = 0.38;
      const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 1800;
      this.echo.connect(tone); tone.connect(fb); fb.connect(this.echo); tone.connect(this.music);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      window.setInterval(() => this.tick(), 100);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.fade();
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (on) this.unlock();
    else this.fade();
  }

  /** The page was hidden or shown again. */
  onVisibility() { this.fade(); }

  setVolume(v: number) { this.volume = Math.max(0, Math.min(1, v)); this.fade(); }

  /** Called every frame with what is happening; acts only when something changes. */
  update(m: Mood) {
    const changed = m.level !== this.mood.level || m.phase !== this.mood.phase || m.paused !== this.mood.paused || m.intensity !== this.mood.intensity;
    this.mood = m;
    if (changed) this.fade();
  }

  /** Bring the levels to where the mood says, smoothly. */
  private fade() {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime;
    const hidden = typeof document !== 'undefined' && document.hidden;
    const on = this.enabled && !hidden;
    const target = on ? 0.9 * this.volume : 0;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(target, t, on ? 0.8 : 0.25);
    // while paused the tune drops away and only the place itself is heard
    this.music.gain.setTargetAtTime(this.mood.paused ? 0.25 : this.mood.phase === 'defeat' ? 0.5 : 0.9, t, 0.6);
    const I = this.mood.intensity;
    this.tint.frequency.setTargetAtTime(I === 'low' ? 700 : I === 'chase' || I === 'boss' ? 6000 : I === 'danger' ? 4200 : 3400, t, 0.8);
    if (on && this.layerFor !== this.mood.level) this.startLayer();
    if (!on && c.state === 'running' && this.layerFor) {
      // let the fade finish, then rest the audio thread
      window.setTimeout(() => { if (!this.enabled || document.hidden) void c.suspend(); }, 1500);
    } else if (on && c.state === 'suspended') void c.resume();
  }

  /** The steady bed of the level: wind, water, rumble, and the pad. */
  private startLayer() {
    const c = this.ctx!;
    this.layer?.stop();
    const L = LEVELS[this.mood.level];
    this.layerFor = this.mood.level;
    this.nextCall = L.calls.map((k) => c.currentTime + rand(k.every[0], k.every[1]));
    const stops: (() => void)[] = [];
    const t0 = c.currentTime;
    const bed = c.createGain(); bed.gain.value = 0; bed.gain.setTargetAtTime(1, t0, 1.5); bed.connect(this.amb);
    const lfo = (rate: number, depth: number, param: AudioParam) => {
      const o = c.createOscillator(); o.frequency.value = rate;
      const g = c.createGain(); g.gain.value = depth; o.connect(g); g.connect(param); o.start(); stops.push(() => o.stop());
    };
    const noiseThrough = (type: BiquadFilterType, f: number, q: number, gain: number) => {
      const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
      src.playbackRate.value = rand(0.9, 1.1);
      const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
      const g = c.createGain(); g.gain.value = gain;
      src.connect(flt); flt.connect(g); g.connect(bed); src.start(t0, Math.random() * 1.5);
      stops.push(() => src.stop());
      return { flt, g };
    };
    // wind, breathing slowly
    const w = noiseThrough('bandpass', L.wind[0], 0.7, L.wind[1]);
    lfo(0.07, L.wind[1] * 0.6, w.g.gain);
    lfo(0.05, L.wind[0] * 0.35, w.flt.frequency);
    if (L.rumble) noiseThrough('lowpass', 110, 0.5, L.rumble);
    if (L.water) {
      const lap = noiseThrough('lowpass', 520, 0.9, 0.05);
      lfo(0.32, 0.035, lap.g.gain);
      lfo(0.19, 220, lap.flt.frequency);
    }
    // the pad: three soft voices, slightly detuned, swelling in and out
    const pad = c.createGain(); pad.gain.value = 0.022; pad.connect(this.music);
    const padF = c.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 760; padF.connect(pad);
    lfo(0.045, 0.012, pad.gain);
    for (const n of L.pad) for (const det of [-5, 5]) {
      const o = c.createOscillator(); o.type = 'triangle';
      o.frequency.value = semi(L.root, n); o.detune.value = det;
      o.connect(padF); o.start(t0); stops.push(() => o.stop());
    }
    this.layer = { stop: () => { const t = c.currentTime; bed.gain.setTargetAtTime(0, t, 0.6); pad.gain.cancelScheduledValues(t); pad.gain.setTargetAtTime(0, t, 0.6); window.setTimeout(() => stops.forEach((f) => { try { f(); } catch { /* already stopped */ } }), 3000); } };
  }

  /** Every 100 ms: schedule the tune's next notes and the level's occasional calls. */
  private tick() {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.enabled) return;
    const L = LEVELS[this.mood.level];
    const now = c.currentTime;
    const I = this.mood.paused ? undefined : this.mood.intensity;
    const combat = (this.mood.phase === 'combat' || I === 'danger' || I === 'boss' || I === 'chase') && !this.mood.paused;
    const beatLen = I === 'chase' ? 0.3 : I === 'boss' ? 0.38 : I === 'danger' ? 0.48 : I === 'low' ? 0.7 : combat ? 0.42 : 0.62;
    if (this.nextBeat < now) this.nextBeat = now + 0.05;
    while (this.nextBeat < now + 0.3) {
      this.playBeat(L, this.nextBeat, combat);
      this.nextBeat += beatLen; this.beat++;
    }
    L.calls.forEach((k, i) => {
      if (now < this.nextCall[i]) return;
      this.call(k.kind, now + 0.02);
      this.nextCall[i] = now + rand(k.every[0], k.every[1]);
    });
  }

  private playBeat(L: LevelSound, t: number, combat: boolean) {
    const p = this.mood.phase, I = this.mood.paused ? undefined : this.mood.intensity;
    if (I === 'chase') {
      // running: a driving drum on the off-beat and a bass line walking root and fifth
      if (this.beat % 2 === 0) this.thump(t, 0.1);
      this.pluck(t, semi(L.root / 2, this.beat % 4 === 3 ? 7 : this.beat % 8 < 4 ? 0 : 5), 0.05, 0.5);
      if (Math.random() < 0.35) this.pluck(t, semi(L.root * 2, L.scale[Math.floor(Math.random() * L.scale.length)]), 0.035, 0.7);
      return;
    }
    if (I === 'boss') {
      // a fight: a heavy drum on one and three, a low drone note each bar, a darker turn in the tune
      if (this.beat % 4 === 0) this.thump(t, 0.16);
      if (this.beat % 4 === 2) this.thump(t, 0.09);
      if (this.beat % 8 === 0) this.pluck(t, semi(L.root / 2, this.beat % 16 === 0 ? 0 : 8), 0.06, 2.4);
      if (Math.random() < 0.3) this.pluck(t, semi(L.root * 2, [0, 1, 3, 7, 8, 12][Math.floor(Math.random() * 6)]), 0.04, 1.1);
      return;
    }
    if (I === 'low') {
      // the last heart: a slow heartbeat, lub-dub, and the tune muffled and sparse
      if (this.beat % 2 === 0) { this.thump(t, 0.1); this.thump(t + 0.18, 0.06); }
      if (Math.random() < 0.1) this.pluck(t, semi(L.root * 2, L.scale[Math.floor(Math.random() * L.scale.length)]), 0.03, 2.4);
      return;
    }
    // a soft, low heartbeat on the drum while a wave is on
    if (combat && this.beat % 4 === 0) this.thump(t, 0.12);
    if (combat && this.beat % 4 === 2) this.thump(t, 0.06);
    const chance = p === 'victory' ? 0.6 : combat ? 0.34 : p === 'defeat' ? 0.08 : 0.16;
    if (Math.random() > chance) return;
    const scale = p === 'victory' ? [0, 4, 7, 12, 16, 19] : L.scale;
    // walk the scale: mostly near the last note, now and then a leap
    const idx = Math.floor(Math.random() * scale.length);
    const oct = Math.random() < 0.25 ? 12 : 0;
    this.pluck(t, semi(L.root * 2, scale[idx] + oct), combat ? 0.05 : 0.04, combat ? 1.2 : 2.2);
  }

  /** A plucked note: a sine with a little triangle, decaying, into the echo. */
  private pluck(t: number, f: number, gain: number, decay: number) {
    const c = this.ctx!;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    const o1 = c.createOscillator(); o1.type = 'sine'; o1.frequency.value = f;
    const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 2; const g2 = c.createGain(); g2.gain.value = 0.18;
    o1.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(this.music); g.connect(this.echo);
    o1.start(t); o2.start(t); o1.stop(t + decay + 0.1); o2.stop(t + decay + 0.1);
  }

  private thump(t: number, gain: number) {
    const c = this.ctx!;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.25);
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(g); g.connect(this.music); o.start(t); o.stop(t + 0.45);
  }

  /** A short burst of filtered noise. */
  private burst(t: number, type: BiquadFilterType, f: number, q: number, gain: number, dur: number, attack = 0.005) {
    const c = this.ctx!;
    const src = c.createBufferSource(); src.buffer = this.noise;
    const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(this.amb);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
    return flt;
  }

  private tone(t: number, type: OscillatorType, f0: number, f1: number, gain: number, dur: number, attack = 0.01) {
    const c = this.ctx!;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.amb); o.start(t); o.stop(t + dur + 0.05);
  }

  /** The level's occasional sounds. */
  private call(kind: LevelSound['calls'][number]['kind'], t: number) {
    switch (kind) {
      case 'bird': { // a little run of chirps, far off
        const n = 2 + Math.floor(Math.random() * 4), base = rand(2600, 3800);
        for (let i = 0; i < n; i++) this.tone(t + i * rand(0.09, 0.16), 'sine', base * rand(0.95, 1.15), base * rand(1.2, 1.5), 0.012, 0.08);
        break;
      }
      case 'crow': { // two rough caws
        for (let i = 0; i < 2; i++) { const f = this.burst(t + i * 0.32, 'bandpass', 900, 3, 0.05, 0.22, 0.02); f.frequency.setValueAtTime(1100, t + i * 0.32); f.frequency.exponentialRampToValueAtTime(700, t + i * 0.32 + 0.2); }
        break;
      }
      case 'chime': { // a distant bell from the chapel
        const f = rand(520, 640);
        this.tone(t, 'sine', f, f * 0.995, 0.02, 4, 0.004); this.tone(t, 'sine', f * 2.76, f * 2.74, 0.006, 2.5, 0.004);
        break;
      }
      case 'crackle': // the hearth: tiny pops
        this.burst(t, 'highpass', rand(1800, 4200), 0.8, rand(0.004, 0.02), rand(0.01, 0.04), 0.001);
        break;
      case 'drip': { // a drip somewhere in the stone
        const f = rand(900, 1500);
        this.tone(t, 'sine', f, f * 1.8, 0.02, 0.12, 0.002);
        break;
      }
      case 'frog': { // a frog's rattling croak
        const f = rand(120, 190), n = 3 + Math.floor(Math.random() * 5);
        for (let i = 0; i < n; i++) this.tone(t + i * 0.055, 'square', f, f * 0.92, 0.006, 0.045, 0.004);
        break;
      }
      case 'owl': { // two soft hoots
        this.tone(t, 'sine', 392, 370, 0.03, 0.5, 0.08);
        this.tone(t + 0.7, 'sine', 370, 340, 0.026, 0.8, 0.1);
        break;
      }
    }
  }
}
