import type { MusicMoodId } from '../data/presets';

interface ChordStep {
  bass: number;
  pad: number[];
  arp: number[];
}

// D Major warm gala progression (Dmaj7 -> Bm7 -> Gmaj7 -> Aadd9)
const GALA_PROGRESSION: ChordStep[] = [
  { bass: 146.83, pad: [293.66, 369.99, 440.0, 554.37], arp: [587.33, 739.99, 880.0, 1108.73, 880.0, 739.99] },
  { bass: 123.47, pad: [246.94, 293.66, 369.99, 440.0], arp: [493.88, 587.33, 739.99, 880.0, 739.99, 587.33] },
  { bass: 196.0, pad: [246.94, 293.66, 369.99, 493.88], arp: [587.33, 739.99, 987.77, 1174.66, 987.77, 739.99] },
  { bass: 110.0, pad: [220.0, 277.18, 329.63, 493.88], arp: [440.0, 554.37, 659.25, 987.77, 880.0, 659.25] },
];

// C Major smooth midnight lounge progression (Cmaj9 -> Am9 -> Dm9 -> G13)
const LOUNGE_PROGRESSION: ChordStep[] = [
  { bass: 130.81, pad: [246.94, 293.66, 329.63, 392.0], arp: [523.25, 659.25, 783.99, 987.77] },
  { bass: 110.0, pad: [246.94, 261.63, 329.63, 392.0], arp: [493.88, 587.33, 659.25, 783.99] },
  { bass: 146.83, pad: [261.63, 329.63, 349.23, 440.0], arp: [523.25, 659.25, 698.46, 880.0] },
  { bass: 196.0, pad: [246.94, 329.63, 349.23, 440.0], arp: [493.88, 587.33, 698.46, 880.0] },
];

/**
 * Procedural luxury background music synthesizer + optional custom audio playback
 * and soft firework burst SFX. Works offline and reliably on Vercel without external MP3 dependencies.
 */
export class GalaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private customAudioEl: HTMLAudioElement | null = null;
  private customAudioUrl: string | null = null;
  private customAudioName: string | null = null;

  private isPlaying = false;
  private sfxEnabled = true;
  private volume = 0.55;
  private mood: MusicMoodId = 'gala';
  private loopTimer: number | null = null;
  private chordIndex = 0;
  private onEndedCallback: (() => void) | null = null;

  public setOnEnded(cb: (() => void) | null): void {
    this.onEndedCallback = cb;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.0001;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.45 : 0.0001;

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.7);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.05);
    }
    if (this.customAudioEl) {
      this.customAudioEl.volume = this.volume;
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(enabled ? 0.45 : 0.0001, this.ctx.currentTime, 0.05);
    }
  }

  public setMood(mood: MusicMoodId): void {
    if (this.mood === mood) return;
    this.mood = mood;
    this.chordIndex = 0;
    if (this.isPlaying) {
      this.stopActiveSource();
      this.startActiveSource();
    }
  }

  public setCustomTrack(file: File | null): string | null {
    if (this.customAudioUrl) {
      URL.revokeObjectURL(this.customAudioUrl);
      this.customAudioUrl = null;
    }
    if (this.customAudioEl) {
      this.customAudioEl.pause();
      this.customAudioEl = null;
    }
    if (!file) {
      this.customAudioName = null;
      if (this.mood === 'custom') {
        this.mood = 'gala';
      }
      return null;
    }

    this.customAudioUrl = URL.createObjectURL(file);
    this.customAudioName = file.name;
    const el = new Audio(this.customAudioUrl);
    el.loop = false;
    el.volume = this.volume;
    el.addEventListener('ended', () => {
      this.isPlaying = false;
      this.stopActiveSource();
      this.onEndedCallback?.();
    });
    this.customAudioEl = el;
    this.mood = 'custom';

    if (this.isPlaying) {
      this.stopSynthLoop();
      void el.play().catch(() => {});
    }
    return this.customAudioName;
  }

  public getCustomTrackName(): string | null {
    return this.customAudioName;
  }

  /** Silently unlocks Web Audio on a user gesture without starting audible music (for Standby mode). */
  public unlock(): void {
    this.ensureContext();
  }

  /** Starts (or rewinds and restarts from startSeconds, default 0:02) the active music source. */
  public restartFromStart(startSeconds = 2): void {
    this.ensureContext();
    this.chordIndex = 0;
    if (this.customAudioEl) {
      try {
        const safeStart = Math.max(0, startSeconds);
        this.customAudioEl.currentTime =
          Number.isFinite(this.customAudioEl.duration) && this.customAudioEl.duration > safeStart
            ? safeStart
            : 0;
      } catch {
        // Ignore seek errors before metadata is loaded
      }
    }
    this.stopSynthLoop();
    this.isPlaying = true;
    this.startActiveSource();
  }

  public play(): void {
    if (this.isPlaying) return;
    this.ensureContext();
    this.isPlaying = true;
    this.startActiveSource();
  }

  public pause(): void {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    this.stopActiveSource();
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
    return this.isPlaying;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  private startActiveSource(): void {
    if (this.mood === 'youtube') {
      this.stopSynthLoop();
      if (this.customAudioEl) {
        this.customAudioEl.pause();
      }
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.musicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
      }
      return;
    }

    if (this.mood === 'custom' && this.customAudioEl) {
      this.stopSynthLoop();
      this.customAudioEl.volume = this.volume;
      void this.customAudioEl.play().catch(() => {});
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    this.musicGain.gain.cancelScheduledValues(ctx.currentTime);
    this.musicGain.gain.setTargetAtTime(0.6, ctx.currentTime, 0.35);

    this.playChordStep();
    const stepMs = this.mood === 'gala' ? 4200 : 4800;
    this.loopTimer = window.setInterval(() => {
      if (this.isPlaying && this.mood !== 'custom' && this.mood !== 'youtube') {
        this.playChordStep();
      }
    }, stepMs);
  }

  private stopActiveSource(): void {
    this.stopSynthLoop();
    if (this.customAudioEl) {
      this.customAudioEl.pause();
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.18);
    }
  }

  private stopSynthLoop(): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  private playChordStep(): void {
    const ctx = this.ctx;
    const bus = this.musicGain;
    if (!ctx || !bus) return;

    const progression = this.mood === 'gala' ? GALA_PROGRESSION : LOUNGE_PROGRESSION;
    const step = progression[this.chordIndex % progression.length];
    this.chordIndex += 1;
    const now = ctx.currentTime;
    const duration = this.mood === 'gala' ? 4.4 : 5.0;

    // Warm bass foundation
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = 'sine';
    bassOsc.frequency.setValueAtTime(step.bass, now);
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.exponentialRampToValueAtTime(0.12, now + 0.5);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    bassOsc.connect(bassGain);
    bassGain.connect(bus);
    bassOsc.start(now);
    bassOsc.stop(now + duration + 0.1);

    // Filtered warm pad chord
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(this.mood === 'gala' ? 920 : 680, now);
    padFilter.connect(bus);

    step.pad.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      // Subtle detune for orchestral warmth
      osc.detune.setValueAtTime((idx - 1.5) * 4.5, now);
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.042, now + 0.9);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.2);

      osc.connect(gain);
      gain.connect(padFilter);
      osc.start(now);
      osc.stop(now + duration + 0.3);
    });

    // Delicate celesta/piano arpeggio
    const spacing = this.mood === 'gala' ? 0.58 : 0.95;
    step.arp.forEach((freq, idx) => {
      const t = now + 0.15 + idx * spacing;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(this.mood === 'gala' ? 0.048 : 0.032, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);

      osc.connect(gain);
      gain.connect(bus);
      osc.start(t);
      osc.stop(t + 2.0);
    });
  }

  /** Plays a soft distant firework thump & delicate shimmer crackle when audio is active */
  public playFireworkBurst(intensity = 0.7): void {
    if (!this.isPlaying || !this.sfxEnabled || !this.ctx || !this.sfxGain || !this.noiseBuffer) {
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Distant warm pop/thump
    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(118 + Math.random() * 26, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    thumpGain.gain.setValueAtTime(0.11 * intensity, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    thumpOsc.connect(thumpGain);
    thumpGain.connect(this.sfxGain);
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.3);

    // Filtered crackle tail
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200 + Math.random() * 1100, now);
    filter.Q.setValueAtTime(1.1, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.055 * intensity, now + 0.025);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.6);
  }

  /** Plays a warm celebratory chime arpeggio when midnight arrives and audio is active */
  public playCelebrationFanfare(): void {
    if (!this.isPlaying || !this.ctx || !this.sfxGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98];

    notes.forEach((freq, idx) => {
      const t = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.095, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.85);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 1.95);
    });
  }

  public dispose(): void {
    this.pause();
    if (this.customAudioUrl) {
      URL.revokeObjectURL(this.customAudioUrl);
      this.customAudioUrl = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
