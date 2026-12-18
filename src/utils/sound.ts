class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.08, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playLockIn(): void {
    this.tone(523.25, 0.09, 'triangle', 0.07, 0);
    this.tone(659.25, 0.12, 'triangle', 0.07, 0.05);
  }

  playCorrect(): void {
    this.tone(523.25, 0.12, 'sine', 0.09, 0);
    this.tone(659.25, 0.14, 'sine', 0.09, 0.08);
    this.tone(783.99, 0.22, 'sine', 0.09, 0.16);
  }

  playWrong(): void {
    this.tone(240, 0.14, 'sawtooth', 0.05, 0);
    this.tone(185, 0.2, 'sawtooth', 0.05, 0.09);
  }

  playTick(): void {
    this.tone(880, 0.05, 'sine', 0.035, 0);
  }

  playVictory(): void {
    this.tone(523.25, 0.12, 'triangle', 0.08, 0);
    this.tone(659.25, 0.12, 'triangle', 0.08, 0.1);
    this.tone(783.99, 0.14, 'triangle', 0.08, 0.2);
    this.tone(1046.5, 0.35, 'triangle', 0.09, 0.32);
  }
}

export const soundEngine = new SoundEngine();
