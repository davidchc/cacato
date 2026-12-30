import type { SettingsState } from './types';

/**
 * Original procedural Web Audio API sound & tropical music engine.
 * Starts only after first user interaction.
 */
class TropicalAudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private isPlayingMusic = false;
  private musicMode: 'menu' | 'play' | 'night' | 'party' = 'menu';

  private musicEnabled = true;
  private sfxEnabled = true;
  private musicVolume = 0.42;
  private sfxVolume = 0.72;

  // Tropical pentatonic / major marimba melodies (original)
  private readonly playMelody = [
    523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 659.25,
    523.25, 0, 783.99, 880.0, 783.99, 659.25, 587.33, 0,
    523.25, 587.33, 659.25, 0, 880.0, 0, 783.99, 659.25,
    698.46, 0, 659.25, 587.33, 523.25, 0, 0, 0,
  ];
  private readonly bassLine = [
    130.81, 0, 0, 0, 196.0, 0, 0, 0,
    174.61, 0, 0, 0, 196.0, 0, 0, 0,
    130.81, 0, 0, 0, 164.81, 0, 0, 0,
    174.61, 0, 196.0, 0, 130.81, 0, 0, 0,
  ];
  private readonly nightMelody = [
    392.0, 0, 493.88, 587.33, 0, 659.25, 587.33, 0,
    493.88, 0, 392.0, 440.0, 0, 392.0, 0, 0,
  ];

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.musicEnabled && !this.isPlayingMusic) {
      this.startMusic(this.musicMode);
    }
  }

  applySettings(settings: Pick<SettingsState, 'musicEnabled' | 'sfxEnabled' | 'musicVolume' | 'sfxVolume'>): void {
    this.musicEnabled = settings.musicEnabled;
    this.sfxEnabled = settings.sfxEnabled;
    this.musicVolume = settings.musicVolume;
    this.sfxVolume = settings.sfxVolume;
    this.applyVolumes();
    if (!this.musicEnabled) {
      this.stopMusic();
    } else if (this.ctx && this.ctx.state === 'running' && !this.isPlayingMusic) {
      this.startMusic(this.musicMode);
    }
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    this.musicGain.gain.setTargetAtTime(
      this.musicEnabled ? this.musicVolume * 0.28 : 0,
      this.ctx.currentTime,
      0.04
    );
    this.sfxGain.gain.setTargetAtTime(
      this.sfxEnabled ? this.sfxVolume * 0.48 : 0,
      this.ctx.currentTime,
      0.02
    );
  }

  setMusicMode(mode: 'menu' | 'play' | 'night' | 'party'): void {
    this.musicMode = mode;
    if (this.isPlayingMusic) {
      this.stopMusic();
      this.startMusic(mode);
    }
  }

  startMusic(mode: 'menu' | 'play' | 'night' | 'party' = 'play'): void {
    this.musicMode = mode;
    if (!this.ctx || !this.musicEnabled || this.isPlayingMusic) return;
    this.isPlayingMusic = true;
    const tempoMs = mode === 'night' ? 270 : mode === 'menu' ? 240 : mode === 'party' ? 165 : 195;

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || !this.musicEnabled) return;
      const now = this.ctx.currentTime;
      if (mode === 'night') {
        const freq = this.nightMelody[this.step % this.nightMelody.length];
        if (freq > 0) this.playTone(freq, 'sine', 0.42, 0.22, now, this.musicGain);
        if (this.step % 4 === 0) {
          this.playTone(196, 'triangle', 0.5, 0.12, now, this.musicGain);
        }
      } else {
        const melodyFreq = this.playMelody[this.step % this.playMelody.length];
        const bassFreq = this.bassLine[this.step % this.bassLine.length];
        if (melodyFreq > 0) {
          // Warm marimba tone
          const octaveBoost = mode === 'party' ? 1.0 : 1.0;
          this.playMarimba(melodyFreq * octaveBoost, 0.24, now, this.musicGain);
        }
        if (bassFreq > 0) {
          this.playTone(bassFreq, 'triangle', 0.22, 0.34, now, this.musicGain);
        }
        // Soft tropical shaker
        if (mode === 'play' || mode === 'party') {
          if (this.step % 2 === 1) {
            this.playShaker(now, this.musicGain, 0.045);
          }
        }
        // Subtle gentle jungle bird chirp occasionally in menu/play
        if ((mode === 'menu' || mode === 'play') && this.step % 32 === 18) {
          this.playBirdChirp(now, this.musicGain);
        }
      }
      this.step++;
    }, tempoMs);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.isPlayingMusic = false;
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    gainLevel: number,
    startTime: number,
    dest: AudioNode,
    endFreq?: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(gainLevel, startTime + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(g);
    g.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playMarimba(freq: number, gainLevel: number, startTime: number, dest: AudioNode): void {
    this.playTone(freq, 'sine', 0.22, gainLevel, startTime, dest);
    this.playTone(freq * 2, 'triangle', 0.07, gainLevel * 0.25, startTime, dest);
  }

  private playShaker(startTime: number, dest: AudioNode, level: number): void {
    if (!this.ctx) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.045);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 4200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(level, startTime);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(startTime);
  }

  private playBirdChirp(startTime: number, dest: AudioNode): void {
    this.playTone(1750, 'sine', 0.08, 0.04, startTime, dest, 2350);
    this.playTone(2100, 'sine', 0.09, 0.035, startTime + 0.11, dest, 2600);
  }

  // ---- Sound Effects ----

  playClick(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    this.playTone(580, 'sine', 0.07, 0.25, now, this.sfxGain, 760);
  }

  playJump(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    this.playTone(260, 'sine', 0.16, 0.26, now, this.sfxGain, 540);
  }

  playBanana(combo = 1): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const boost = Math.min(8, combo - 1) * 32;
    this.playTone(587 + boost, 'sine', 0.1, 0.34, now, this.sfxGain, 880 + boost);
    this.playTone(880 + boost, 'triangle', 0.12, 0.18, now + 0.045, this.sfxGain);
  }

  playBunch(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    this.playMarimba(523.25, 0.34, now, this.sfxGain);
    this.playMarimba(659.25, 0.34, now + 0.055, this.sfxGain);
    this.playMarimba(783.99, 0.38, now + 0.11, this.sfxGain);
  }

  playGolden(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone(f, 'triangle', 0.24, 0.3, now + idx * 0.055, this.sfxGain!);
    });
  }

  playPowerup(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    this.playTone(440, 'sine', 0.12, 0.28, now, this.sfxGain, 660);
    this.playTone(660, 'sine', 0.16, 0.28, now + 0.08, this.sfxGain, 990);
    this.playTone(990, 'triangle', 0.2, 0.22, now + 0.16, this.sfxGain, 1320);
  }

  playThrow(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    this.playTone(460, 'sine', 0.13, 0.16, now, this.sfxGain, 190);
  }

  playCaquitoLaugh(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    [680, 740, 660].forEach((f, idx) => {
      const t = now + idx * 0.09;
      this.playTone(f, 'triangle', 0.065, 0.18, t, this.sfxGain!, f + 190);
    });
  }

  playBonk(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    this.playTone(230, 'triangle', 0.18, 0.42, now, this.sfxGain, 75);
    this.playTone(130, 'square', 0.09, 0.14, now, this.sfxGain, 65);
  }

  playSlip(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    this.playTone(540, 'sine', 0.22, 0.28, now, this.sfxGain, 1180);
    this.playTone(1040, 'sine', 0.18, 0.22, now + 0.1, this.sfxGain, 320);
  }

  playSplash(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      this.playShaker(now + i * 0.04, this.sfxGain, 0.22 - i * 0.05);
    }
    this.playTone(340, 'sine', 0.14, 0.2, now, this.sfxGain, 160);
  }

  playShieldBlock(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    this.playTone(520, 'sine', 0.16, 0.28, now, this.sfxGain, 980);
    this.playTone(780, 'triangle', 0.12, 0.2, now + 0.04, this.sfxGain, 1200);
  }

  playLevelComplete(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.34, 0.52, 0.65];
    notes.forEach((n, i) => {
      this.playMarimba(n, 0.36, now + times[i], this.sfxGain!);
    });
  }

  playGameOver(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const notes = [392.0, 349.23, 329.63, 261.63];
    notes.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.24, 0.25, now + i * 0.14, this.sfxGain!, n * 0.94);
    });
  }
}

export const audio = new TropicalAudioEngine();
