type Ctor = typeof AudioContext;

const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private step = 0;

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }
  get isMuted() { return this.muted; }

  /** Call from a user gesture. Safe to call repeatedly and outside the browser. */
  unlock() {
    if (typeof window === 'undefined') return;
    try {
      if (!this.ctx) {
        const C: Ctor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
        if (!C) return;
        this.ctx = new C();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.5;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    } catch { this.ctx = null; this.master = null; }
  }

  private ready(): [AudioContext, GainNode] | null {
    if (this.muted || !this.ctx || !this.master || this.ctx.state !== 'running') return null;
    return [this.ctx, this.master];
  }

  private tone(freq: number, delay = 0, vol = 0.18, dur = 0.5) {
    const r = this.ready();
    if (!r) return;
    const [ctx, out] = r;
    const t = ctx.currentTime + delay;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(out);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    o.connect(g);
    const h = ctx.createOscillator();
    const hg = ctx.createGain();
    h.type = 'triangle';
    h.frequency.value = freq * 4;
    hg.gain.setValueAtTime(0.25, t);
    hg.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    h.connect(hg).connect(g);
    o.start(t); h.start(t);
    o.stop(t + dur + 0.05); h.stop(t + 0.1);
  }

  place() { this.tone(midi(72 + PENTATONIC[this.step++ % 5])); }
  select() { this.tone(midi(79), 0, 0.08, 0.25); }
  cat() { this.tone(midi(76), 0, 0.12); this.tone(midi(81), 0.08, 0.1); }
  active() { [72, 76, 79, 84].forEach((n, i) => this.tone(midi(n), i * 0.06, 0.1)); }
  undo() { this.tone(midi(76), 0, 0.1); this.tone(midi(72), 0.08, 0.1); }
  cascade(i: number) {
    const n = PENTATONIC[i % PENTATONIC.length] + 12 * Math.min(1, Math.floor(i / PENTATONIC.length));
    this.tone(midi(60 + n), 0, 0.12, 0.4);
  }
  finish(good: boolean) {
    (good ? [72, 76, 79, 84] : [72, 69, 65]).forEach((n, i) => this.tone(midi(n), i * 0.1, 0.12, 0.8));
  }

  purr() {
    const r = this.ready();
    if (!r) return;
    const [ctx, out] = r;
    const t = ctx.currentTime;
    const len = 1.6;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 55;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 180;
    const am = ctx.createGain();
    am.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 24;
    const depth = ctx.createGain();
    depth.gain.value = 0.45;
    lfo.connect(depth).connect(am.gain);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.12, t + 0.3);
    env.gain.setValueAtTime(0.12, t + len - 0.4);
    env.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp).connect(am).connect(env).connect(out);
    o.start(t); lfo.start(t);
    o.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
  }
}

export const sound = new Sound();
