export class SoundEngine {
  public enabled = true;
  private ctx: AudioContext | null = null;

  ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  playNoise(
    duration = 0.1,
    gainPeak = 0.12,
    filterFreq = 1200,
    filterType: BiquadFilterType = 'bandpass',
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    if (filterType === 'bandpass') filter.Q.value = 1.4;
    const gain = ctx.createGain();
    const now = ctx.currentTime + delaySec;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  whoosh(heavy = false): void {
    this.playNoise(heavy ? 0.18 : 0.1, heavy ? 0.13 : 0.08, heavy ? 700 : 1400);
    this.playTone(heavy ? 240 : 420, heavy ? 90 : 170, heavy ? 0.16 : 0.09, 'triangle', 0.07);
  }

  bowShoot(heavy = false): void {
    this.playTone(heavy ? 520 : 680, heavy ? 180 : 260, 0.13, 'triangle', 0.11);
    this.playNoise(0.08, 0.08, 2200);
  }

  hit(heavy = false): void {
    this.playTone(heavy ? 180 : 260, heavy ? 42 : 75, heavy ? 0.22 : 0.13, 'sawtooth', heavy ? 0.18 : 0.13);
    this.playNoise(heavy ? 0.16 : 0.09, heavy ? 0.18 : 0.12, heavy ? 900 : 1600);
  }

  block(): void {
    this.playTone(740, 340, 0.11, 'square', 0.09);
    this.playTone(1180, 920, 0.09, 'triangle', 0.07);
  }

  /**
   * Resonant metallic parry clang: layered inharmonic steel harmonics + crisp spark transient.
   */
  parry(deflected = false): void {
    // Immediate bright spark noise transient
    this.playNoise(0.08, 0.18, 4200, 'highpass');
    // Sharp metallic clang partials (inharmonic ring characteristic of tempered steel)
    this.playTone(1180, 1135, 0.42, 'triangle', 0.18);
    this.playTone(1890, 1810, 0.36, 'sine', 0.13);
    this.playTone(2840, 2720, 0.28, 'sine', 0.1);
    this.playTone(4120, 3890, 0.19, 'sine', 0.06);
    // Low punch body
    this.playTone(360, 140, 0.12, 'sawtooth', 0.11);
    if (deflected) {
      // Extra upward harmonic zip when deflecting a projectile back
      this.playTone(960, 2280, 0.16, 'triangle', 0.09, 0.03);
    }
  }

  /**
   * Distinct shadow-warp blink audio for Shadow Step.
   */
  shadowStep(): void {
    this.playTone(145, 52, 0.22, 'sine', 0.16);
    this.playTone(260, 740, 0.16, 'triangle', 0.09, 0.02);
    this.playNoise(0.18, 0.13, 950, 'bandpass');
    this.playNoise(0.11, 0.09, 2600, 'highpass', 0.05);
  }

  entryImpact(): void {
    this.playTone(130, 36, 0.42, 'sine', 0.2);
    this.playNoise(0.28, 0.16, 420, 'lowpass');
  }

  guardBreak(): void {
    this.playTone(460, 80, 0.34, 'sawtooth', 0.18);
    this.playNoise(0.28, 0.18, 1800);
  }

  dash(): void {
    this.playNoise(0.12, 0.1, 1800);
    this.playTone(320, 560, 0.1, 'sine', 0.07);
  }

  jump(): void {
    this.playTone(210, 440, 0.12, 'sine', 0.08);
  }

  bell(): void {
    this.playTone(880, 875, 0.45, 'sine', 0.14);
    this.playTone(1320, 1310, 0.35, 'triangle', 0.07);
  }

  ko(): void {
    this.playTone(220, 45, 0.55, 'sawtooth', 0.2);
    this.playNoise(0.35, 0.2, 650);
  }
}
