class SoundEngine {
  private audioCtx: AudioContext | null = null;
  private hallTimerId: ReturnType<typeof setTimeout> | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private hallActive = false;

  private getCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.04);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }
    this.noiseBuffer = buf;
    return this.noiseBuffer;
  }

  private playHallKeystroke(panVal: number, volScale: number) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.ensureNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100 + Math.random() * 1900, now);
    filter.Q.setValueAtTime(1.8 + Math.random() * 1.4, now);

    const gain = ctx.createGain();
    const peak = (0.018 + Math.random() * 0.028) * volScale;
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);

    src.connect(filter);
    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(panVal, now);
      filter.connect(panner);
      panner.connect(gain);
    } else {
      filter.connect(gain);
    }
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.036);
  }

  private scheduleHallTick() {
    if (this.hallTimerId) clearTimeout(this.hallTimerId);
    this.hallTimerId = null;
    if (!this.hallActive) return;

    const burst = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < burst; i++) {
      const delayMs = i * (25 + Math.random() * 55);
      setTimeout(() => {
        if (!this.hallActive) return;
        const pan = Math.random() * 1.8 - 0.9;
        const distScale = 0.55 + Math.random() * 0.65;
        this.playHallKeystroke(pan, distScale);
      }, delayMs);
    }
    const nextMs = 95 + Math.random() * 185;
    this.hallTimerId = setTimeout(() => this.scheduleHallTick(), nextMs);
  }

  syncHallSound(shouldPlay: boolean) {
    this.hallActive = shouldPlay;
    if (shouldPlay) {
      this.getCtx();
      if (!this.hallTimerId) {
        this.scheduleHallTick();
      }
    } else if (this.hallTimerId) {
      clearTimeout(this.hallTimerId);
      this.hallTimerId = null;
    }
  }

  playClick(enabled: boolean) {
    if (!enabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 + (Math.random() - 0.5) * 80, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.032);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  playBlocked(enabled: boolean) {
    if (!enabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.09);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playCoinClink(enabled: boolean, delay = 0) {
    if (!enabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480 + Math.random() * 180, start);
    osc.frequency.exponentialRampToValueAtTime(2200, start + 0.08);
    g.gain.setValueAtTime(0.07, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.15);
  }

  playChime(enabled: boolean) {
    if (!enabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const start = ctx.currentTime + i * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.06, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.23);
    });
  }
}

export const soundEngine = new SoundEngine();
