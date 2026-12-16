// A clip of a trial run, recorded from the game's canvas where the browser can (MediaRecorder with a canvas
// stream), and kept in memory only: it is saved to the player's own device when, and only when, they press the
// button for it. Where recording is not possible, the result card (a still image) stands in.
const CAP = 120;

export class Clip {
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private stopAt = 0;
  blob: Blob | null = null;
  mime = '';

  static supported(): boolean {
    return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
  }
  static pickMime(): string {
    for (const m of ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']) if (MediaRecorder.isTypeSupported?.(m)) return m;
    return '';
  }

  start(canvas: HTMLCanvasElement) {
    if (!Clip.supported()) return;
    try {
      const stream = (canvas as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
      this.mime = Clip.pickMime();
      this.rec = new MediaRecorder(stream, this.mime ? { mimeType: this.mime, videoBitsPerSecond: 2_500_000 } : undefined);
      this.chunks = []; this.blob = null;
      this.rec.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
      this.rec.start(1000);
      // never more than two minutes: a long run keeps its first two
      this.stopAt = window.setTimeout(() => this.rec?.state === 'recording' && this.rec.stop(), CAP * 1000);
    } catch { this.rec = null; }
  }

  /** Stop and hold the clip (null where it could not be recorded). */
  stop(): Promise<Blob | null> {
    window.clearTimeout(this.stopAt);
    const r = this.rec;
    if (!r) return Promise.resolve(null);
    return new Promise((done) => {
      const finish = () => { this.blob = this.chunks.length ? new Blob(this.chunks, { type: this.mime || 'video/webm' }) : null; this.rec = null; done(this.blob); };
      if (r.state === 'inactive') finish();
      else { r.onstop = finish; r.stop(); }
    });
  }

  /** Throw a recording away. */
  drop() { window.clearTimeout(this.stopAt); try { this.rec?.stop(); } catch { /* fine */ } this.rec = null; this.chunks = []; this.blob = null; }

  get ext() { return this.mime.includes('mp4') ? 'mp4' : 'webm'; }
}

/** Save a blob to the player's device. */
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
