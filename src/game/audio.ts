class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private pickupCombo = 0;
  private lastPickupTime = 0;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted() {
    return this.muted;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private getReady(): AudioContext | null {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ) {
    const ctx = this.getReady();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  private noiseBurst(duration: number, volume: number, cutoff = 1600, delay = 0) {
    const ctx = this.getReady();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
  }

  playSlash() {
    this.noiseBurst(0.09, 0.06, 2200);
    this.tone(240, 95, 0.09, 'triangle', 0.055);
  }

  playCast() {
    this.tone(520, 880, 0.09, 'sine', 0.045);
    this.tone(360, 190, 0.11, 'triangle', 0.03, 0.02);
  }

  playBow() {
    this.noiseBurst(0.05, 0.04, 3000);
    this.tone(310, 130, 0.065, 'square', 0.025);
  }

  playHit(isCrit = false) {
    if (isCrit) {
      this.tone(680, 290, 0.09, 'sawtooth', 0.055);
      this.tone(980, 1240, 0.08, 'triangle', 0.045, 0.02);
    } else {
      this.tone(175, 78, 0.065, 'square', 0.032);
    }
  }

  playEnemyDie() {
    this.noiseBurst(0.11, 0.05, 950);
    this.tone(190, 62, 0.12, 'sawtooth', 0.04);
  }

  playPickup(kind: 'xp' | 'gold' | 'potion') {
    const ctx = this.getReady();
    if (!ctx) return;
    if (kind === 'potion') {
      this.tone(440, 587, 0.09, 'sine', 0.06);
      this.tone(587, 880, 0.14, 'triangle', 0.06, 0.07);
      return;
    }
    if (kind === 'gold') {
      this.tone(988, 1318, 0.08, 'square', 0.035);
      this.tone(1318, 1568, 0.1, 'triangle', 0.035, 0.05);
      return;
    }
    const now = ctx.currentTime;
    if (now - this.lastPickupTime < 0.45) {
      this.pickupCombo = Math.min(8, this.pickupCombo + 1);
    } else {
      this.pickupCombo = 0;
    }
    this.lastPickupTime = now;
    const pentatonic = [523, 587, 659, 784, 880, 1046, 1175, 1318, 1568];
    const freq = pentatonic[this.pickupCombo] ?? 523;
    this.tone(freq, freq * 1.12, 0.07, 'triangle', 0.04);
  }

  playDash() {
    this.noiseBurst(0.14, 0.065, 1400);
    this.tone(280, 520, 0.08, 'sine', 0.035);
  }

  playJetpackPulse() {
    this.noiseBurst(0.085, 0.04, 1900);
    this.tone(110, 155, 0.07, 'sawtooth', 0.02);
  }

  playSkill() {
    this.noiseBurst(0.24, 0.08, 1800);
    this.tone(220, 660, 0.18, 'sawtooth', 0.05);
    this.tone(440, 140, 0.25, 'triangle', 0.06, 0.06);
  }

  playLightning() {
    this.noiseBurst(0.1, 0.045, 3600);
    this.tone(1100, 320, 0.09, 'sawtooth', 0.025);
  }

  playHurt() {
    this.noiseBurst(0.14, 0.08, 700);
    this.tone(170, 58, 0.16, 'sawtooth', 0.075);
  }

  playLevelUp() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.02, 0.14, 'triangle', 0.065, i * 0.065);
    });
  }

  playBossSpawn() {
    this.tone(110, 55, 0.48, 'sawtooth', 0.08);
    this.tone(165, 82, 0.42, 'square', 0.045, 0.08);
    this.noiseBurst(0.38, 0.06, 500, 0.05);
  }

  playAscend() {
    const chord = [392, 494, 587, 784, 988];
    chord.forEach((n, i) => {
      this.tone(n, n * 1.03, 0.28, 'triangle', 0.06, i * 0.07);
    });
  }

  playChest() {
    const notes = [587, 740, 880, 1175];
    notes.forEach((n, i) => {
      this.tone(n, n, 0.11, 'square', 0.032, i * 0.05);
    });
  }

  playGameOver() {
    const notes = [330, 294, 247, 196];
    notes.forEach((n, i) => {
      this.tone(n, n * 0.94, 0.26, 'sawtooth', 0.055, i * 0.14);
    });
  }

  playHeroCollapse() {
    this.noiseBurst(0.28, 0.09, 550);
    this.tone(240, 62, 0.36, 'sawtooth', 0.075);
    this.tone(180, 48, 0.42, 'triangle', 0.06, 0.08);
  }

  playGateOpen() {
    // Low stone grinding rumble + rising radiant chime
    this.noiseBurst(0.65, 0.085, 360);
    this.tone(92, 58, 0.62, 'sawtooth', 0.065);
    const notes = [392, 523, 659, 784, 1046];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.03, 0.32, 'triangle', 0.06, 0.24 + i * 0.075);
    });
  }

  playShatter() {
    this.noiseBurst(0.18, 0.08, 3200);
    this.tone(1180, 420, 0.14, 'triangle', 0.07);
    this.tone(1568, 784, 0.12, 'square', 0.035, 0.03);
  }

  playBossEnrage() {
    this.noiseBurst(0.45, 0.095, 620);
    this.tone(98, 196, 0.42, 'sawtooth', 0.085);
    this.tone(146, 73, 0.5, 'square', 0.055, 0.12);
  }

  playHazardTrigger() {
    this.noiseBurst(0.16, 0.055, 1100);
    this.tone(140, 68, 0.14, 'sawtooth', 0.045);
  }

  playGoblinAlert() {
    const notes = [880, 1175, 1397, 1760];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.06, 0.085, 'square', 0.042, i * 0.055);
    });
  }

  playClick() {
    this.tone(620, 480, 0.05, 'triangle', 0.035);
  }
}

export const sound = new SoundEngine();
