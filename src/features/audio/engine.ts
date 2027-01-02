/**
 * Zero-dependency Web Audio API tactile sound synthesizer & Android haptic helper.
 * Respects a persistent mute toggle saved under `nap_lifeos_sound_muted`.
 */

const MUTE_STORAGE_KEY = 'nap_lifeos_sound_muted';

type MuteListener = (muted: boolean) => void;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastTickMs = 0;
  private listeners = new Set<MuteListener>();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
      } catch {
        this.muted = false;
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, String(next));
      } catch {
        // Storage unavailable
      }
    }
    this.listeners.forEach((cb) => cb(next));
  }

  public toggleMute(): boolean {
    const next = !this.muted;
    this.setMuted(next);
    return next;
  }

  public subscribe(listener: MuteListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private vibrate(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Haptics unsupported
    }
  }

  public playCoins(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      // Short, inharmonic impacts follow the falling coin and its bounce.
      for (const [delay, pitch, level] of [[.32, 1870, .044], [.41, 2320, .026], [.49, 1920, .014]]) {
        const at = ctx.currentTime + delay;
        for (const ratio of [1, 1.67, 2.13]) {
          const osc = ctx.createOscillator(), gain = ctx.createGain();
          osc.frequency.value = pitch * ratio;
          gain.gain.setValueAtTime(level / ratio, at);
          gain.gain.exponentialRampToValueAtTime(.0001, at + .23 / ratio);
          osc.connect(gain).connect(ctx.destination);
          osc.start(at);
          osc.stop(at + .24);
        }
      }
    } catch { /* Optional feedback */ }
  }

  public playPaper(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const at = ctx.currentTime;
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .45), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = buffer;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(850, at);
      filter.frequency.exponentialRampToValueAtTime(3500, at + .18);
      filter.frequency.exponentialRampToValueAtTime(1100, at + .4);
      for (const [time, volume] of [[0,.0001],[.07,.032],[.21,.012],[.29,.047],[.43,.0001]]) {
        gain.gain.linearRampToValueAtTime(volume, at + time);
      }
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start(at);
    } catch { /* Optional feedback */ }
  }

  /** Soft filtered stream + rising aqua droplet harmonics timed with pouring water jug. */
  public playWaterPour(): void {
    this.vibrate(14);
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      // Soft filtered water stream noise
      const len = Math.floor(ctx.sampleRate * 0.36);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * 0.45;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(650, now);
      filter.frequency.exponentialRampToValueAtTime(1450, now + 0.32);
      filter.Q.value = 2.4;

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.055, now + 0.06);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(now);

      // Rising aqua droplet plink harmonics
      [
        { t: 0.05, f0: 540, f1: 880 },
        { t: 0.16, f0: 680, f1: 1080 },
        { t: 0.3, f0: 1568, f1: 1568 },
      ].forEach(({ t, f0, f1 }) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f0, now + t);
        osc.frequency.exponentialRampToValueAtTime(f1, now + t + 0.09);
        g.gain.setValueAtTime(0.0001, now + t);
        g.gain.exponentialRampToValueAtTime(0.045, now + t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.14);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + t);
        osc.stop(now + t + 0.15);
      });
    } catch {
      // Ignore audio scheduling errors
    }
  }

  /** A brief, damped double pulse for a recorded workout. */
  public playMusclePulse(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    for (const delay of [0, .16]) {
      const pulse = ctx.createOscillator();
      const envelope = ctx.createGain();
      const t = ctx.currentTime + delay;
      pulse.frequency.setValueAtTime(delay ? 165 : 210, t);
      pulse.frequency.exponentialRampToValueAtTime(68, t + .18);
      envelope.gain.setValueAtTime(.0001, t);
      envelope.gain.exponentialRampToValueAtTime(delay ? .08 : .14, t + .012);
      envelope.gain.exponentialRampToValueAtTime(.0001, t + .23);
      pulse.connect(envelope);
      envelope.connect(ctx.destination);
      pulse.start(t);
      pulse.stop(t + .24);
    }
  }

  /** Warm, crisp two-note marimba/glass chime on task completion. */
  public playTaskComplete(): void {
    this.vibrate(12);
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const notes = [
        { freq: 523.25, offset: 0, gain: 0.055 },
        { freq: 783.99, offset: 0.065, gain: 0.06 },
      ];
      notes.forEach(({ freq, offset, gain }) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + offset);
        g.gain.setValueAtTime(0.0001, now + offset);
        g.gain.exponentialRampToValueAtTime(gain, now + offset + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.24);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.25);
      });
    } catch {
      // Ignore
    }
  }

  /** Warm ascending pentatonic chime when checking habits or extending streaks. */
  public playHabitStreak(): void {
    this.vibrate(15);
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [329.63, 392, 523.25, 587.33, 783.99].forEach((freq, i) => {
        const t = now + i * 0.055;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.045, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    } catch {
      // Ignore
    }
  }

  /** Ultra-quiet 8ms mechanical watch tick for sliders and drag detents. */
  public playMechanicalTick(): void {
    const perfNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (perfNow - this.lastTickMs < 28) return;
    this.lastTickMs = perfNow;

    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1450, now);
      osc.frequency.exponentialRampToValueAtTime(700, now + 0.008);
      g.gain.setValueAtTime(0.022, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.01);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.012);
    } catch {
      // Ignore
    }
  }

  /** Muted tactile detent on tab switches and pill selections. */
  public playSoftClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.02);
      g.gain.setValueAtTime(0.032, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.03);
    } catch {
      // Ignore
    }
  }

  /** Calm emerald ambient chord on 100% water, focus completion, shutdown, or blueprint apply. */
  public playSuccessChord(): void {
    this.vibrate([18, 35, 25]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 987.77];
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.035);
        g.gain.setValueAtTime(0.0001, now + i * 0.035);
        g.gain.exponentialRampToValueAtTime(0.035, now + i * 0.035 + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + i * 0.035);
        osc.stop(now + 0.7);
      });
    } catch {
      // Ignore
    }
  }
}

export const soundEffects = new SoundEngine();
