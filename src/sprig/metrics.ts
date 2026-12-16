// Playtest notes, kept in this browser only and never sent anywhere: how long until the first move, where Sprig
// falls, how often each place is retried, and how much each ability is used. Shown (and cleared, or saved to a file
// by the player) in Controls.
export interface Metrics {
  /** Seconds from the first page load with this browser to the first step Sprig took. */
  firstMove: number | null;
  /** Deaths, by place. */
  deaths: Record<string, number>;
  /** Times a place was set out on again after a death there (retries). */
  retries: Record<string, number>;
  /** Uses of each ability. */
  uses: Record<string, number>;
  /** Trial runs, by kind. */
  trials: Record<string, number>;
  since: string;
}
const KEY = 'sprig.metrics';
const fresh = (): Metrics => ({ firstMove: null, deaths: {}, retries: {}, uses: {}, trials: {}, since: new Date().toISOString().slice(0, 10) });

export function loadMetrics(): Metrics {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return v && typeof v === 'object' ? { ...fresh(), ...v } : fresh(); } catch { return fresh(); }
}
function store(m: Metrics) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* fine */ } }
export function clearMetrics() { try { localStorage.removeItem(KEY); } catch { /* fine */ } }

/** The events of a world step that the notes care about (batched: written at most every few seconds). */
const USES = new Set(['lash', 'sling', 'cast', 'vine', 'sprout', 'bridge', 'burrow', 'bark', 'bounce']);
export class MetricsLog {
  m = loadMetrics();
  private dirty = false;
  private lastDeath: string | null = null;
  private t = 0;

  moved(sinceLoad: number) { if (this.m.firstMove === null) { this.m.firstMove = Math.round(sinceLoad * 10) / 10; this.dirty = true; } }
  events(area: string, evs: { kind: string; id?: string }[]) {
    for (const e of evs) {
      if (e.kind === 'die') { this.m.deaths[area] = (this.m.deaths[area] ?? 0) + 1; this.lastDeath = area; this.dirty = true; }
      else if (USES.has(e.kind)) { this.m.uses[e.kind] = (this.m.uses[e.kind] ?? 0) + 1; this.dirty = true; }
    }
  }
  /** Arriving somewhere already visited after a fall there, or setting out on it again: a retry. */
  arrived(area: string, before: boolean) { if (before && (this.lastDeath === area || area !== 'green')) { this.m.retries[area] = (this.m.retries[area] ?? 0) + 1; this.dirty = true; } }
  trial(kind: string) { this.m.trials[kind] = (this.m.trials[kind] ?? 0) + 1; this.dirty = true; this.flush(); }
  tick(dt: number) { this.t += dt; if (this.t > 5) { this.t = 0; this.flush(); } }
  flush() { if (this.dirty) { store(this.m); this.dirty = false; } }
  reset() { clearMetrics(); this.m = fresh(); }
}
