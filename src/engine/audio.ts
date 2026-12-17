class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private tone(type: OscillatorType, f0: number, f1: number | null, vol: number, dur: number, delay = 0, linear = false): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    if (f1 !== null) {
      if (linear) osc.frequency.linearRampToValueAtTime(f1, t0 + dur);
      else osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    }
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.01);
  }

  playShoot(): void {
    this.tone('sawtooth', 520, 110, 0.18, 0.14);
  }

  playShatter(): void {
    [980, 1340, 1760].forEach((f, i) => this.tone('triangle', f, f * 0.45, 0.12, 0.09, i * 0.025));
  }

  playHit(isCrit: boolean): void {
    this.tone('square', isCrit ? 320 : 190, 55, isCrit ? 0.24 : 0.16, 0.22);
  }

  playCombo(): void {
    [440, 554, 659, 880].forEach((f, i) => this.tone('sine', f, null, 0.14, 0.18, i * 0.05));
  }

  playBackfire(): void {
    this.tone('sawtooth', 160, 75, 0.2, 0.28, 0, true);
  }

  playVictory(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone('triangle', f, null, 0.16, 0.26, i * 0.09));
  }
}

export const sfx = new SoundEngine();
