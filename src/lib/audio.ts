/**
 * Pure Web Audio API Brown Noise Generator for deep focus.
 * Zero external audio files required; works 100% offline.
 */
class BrownNoiseEngine {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private isPlaying = false;
  private volume = 0.25;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  public start(vol?: number): boolean {
    if (typeof vol === 'number') this.volume = vol;
    const ctx = this.ensureContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    if (this.isPlaying) {
      this.setVolume(this.volume);
      return true;
    }

    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);

    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = output[i];
      output[i] *= 3.5; // Gain compensation for warm rumble
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, this.volume * 0.45), ctx.currentTime + 0.35);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    this.sourceNode = source;
    this.gainNode = gain;
    this.isPlaying = true;
    return true;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.gainNode && this.ctx && this.isPlaying) {
      const target = Math.max(0.0001, this.volume * 0.45);
      this.gainNode.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  public stop(): void {
    if (!this.isPlaying) return;
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    }
    const src = this.sourceNode;
    this.sourceNode = null;
    this.gainNode = null;
    this.isPlaying = false;
    if (src) {
      setTimeout(() => {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // Already stopped
        }
      }, 220);
    }
  }

  public getStatus(): boolean {
    return this.isPlaying;
  }
}

export const brownNoise = new BrownNoiseEngine();
