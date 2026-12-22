import { MapId, TowerType } from '../types/game';

interface MapLyricConfig {
  steps: Record<number, string | null>;
  cycleSteps: number;
  rate: number;
  pitch: number;
  volume: number;
}

interface MapTrackConfig {
  bpm: number;
  bass: (number | null)[];
  arp: (number | null)[];
  bassWave: OscillatorType;
  arpWave: OscillatorType;
  kickSteps: number[];
  snareSteps: number[];
  hatSteps: number[];
  isDesert?: boolean;
  lyrics?: MapLyricConfig;
}

const MIN_FIRE_INTERVAL_MS: Record<TowerType, number> = {
  vulcan: 55,
  laser: 55,
  pulse: 80,
  railgun: 100,
  cryo: 100,
  mortar: 100,
  tesla: 100,
  nova: 100,
};

const DESERT_LYRICS: MapLyricConfig = {
  steps: {
    0: "One day there's a fighter from the alpha",
    16: 'coming to the sand, coming from the dunes',
    32: 'everyday I come again, coming in again',
    48: '1, 2, 3!',
    60: null,
  },
  cycleSteps: 80, // 4 vocal bars (64 steps) + 1 bar instrumental breather
  rate: 1.05,
  pitch: 0.92,
  volume: 0.72,
};

const CIRCUIT_LYRICS: MapLyricConfig = {
  steps: {
    0: 'Every time I see my friends',
    16: 'every single time I see my brain',
    32: 'every single time I see my friends again',
    48: 'and then I kill them with my little gun, in the army!',
    76: null,
  },
  cycleSteps: 96, // 5 vocal bars (80 steps) + 1 bar instrumental breather
  rate: 1.12,
  pitch: 0.96,
  volume: 0.72,
};

const MAP_TRACKS: Record<MapId, MapTrackConfig> = {
  // 116 BPM — A minor neon synthwave
  circuit: {
    bpm: 116,
    bass: [
      110.0, null, 110.0, null, 110.0, null, 130.81, null,
      87.31, null, 87.31, null, 98.0, null, 98.0, null,
    ],
    arp: [
      440.0, null, 523.25, 659.25, null, 523.25, 440.0, null,
      349.23, null, 440.0, 523.25, null, 392.0, 493.88, 587.33,
    ],
    bassWave: 'sawtooth',
    arpWave: 'triangle',
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12],
    hatSteps: [2, 6, 10, 14],
    lyrics: CIRCUIT_LYRICS,
  },

  // 122 BPM — D minor driving outrun
  switchback: {
    bpm: 122,
    bass: [
      73.42, 146.83, 73.42, null, 116.54, null, 116.54, 146.83,
      130.81, null, 130.81, 65.41, 110.0, null, 110.0, 130.81,
    ],
    arp: [
      587.33, 440.0, null, 523.25, 466.16, null, 349.23, 466.16,
      523.25, null, 392.0, 523.25, 440.0, 523.25, 659.25, null,
    ],
    bassWave: 'sawtooth',
    arpWave: 'square',
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  },

  // 108 BPM — E minor hypnotic cyberpunk
  spiral: {
    bpm: 108,
    bass: [
      82.41, null, null, 82.41, 98.0, null, 82.41, null,
      65.41, null, 73.42, null, 61.74, null, 73.42, null,
    ],
    arp: [
      329.63, 493.88, 659.25, null, 493.88, 587.33, null, 493.88,
      523.25, null, 392.0, 587.33, 493.88, null, 369.99, 493.88,
    ],
    bassWave: 'triangle',
    arpWave: 'sine',
    kickSteps: [0, 6, 8, 14],
    snareSteps: [4, 12],
    hatSteps: [2, 4, 10, 12],
  },

  // 112 BPM — C minor heavy industrial synth
  canyon: {
    bpm: 112,
    bass: [
      65.41, null, 65.41, 98.0, null, 65.41, 77.78, null,
      103.83, null, 103.83, null, 116.54, null, 98.0, null,
    ],
    arp: [
      261.63, null, 392.0, null, 311.13, 392.0, 523.25, null,
      415.3, null, 311.13, null, 466.16, null, 392.0, 311.13,
    ],
    bassWave: 'sawtooth',
    arpWave: 'sawtooth',
    kickSteps: [0, 3, 8, 10],
    snareSteps: [4, 12],
    hatSteps: [2, 6, 10, 14],
  },

  // 128 BPM — F# minor high-intensity gauntlet
  gauntlet: {
    bpm: 128,
    bass: [
      92.5, 92.5, 185.0, 92.5, 73.42, 73.42, 146.83, 73.42,
      82.41, 82.41, 164.81, 82.41, 69.3, 69.3, 138.59, 82.41,
    ],
    arp: [
      369.99, 440.0, 554.37, 739.99, 587.33, 440.0, 587.33, 739.99,
      659.25, 493.88, 659.25, 739.99, 554.37, 440.0, 554.37, 659.25,
    ],
    bassWave: 'sawtooth',
    arpWave: 'triangle',
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12, 15],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  },

  // 104 BPM — Scorched Dunes (D Phrygian Dominant: D Eb F# G A Bb C)
  desert: {
    bpm: 104,
    bass: [
      73.42, null, null, null, 73.42, null, 110.0, null,
      73.42, null, null, 77.78, 73.42, null, 110.0, null,
    ],
    arp: [
      293.66, null, 311.13, 369.99, 440.0, null, 369.99, 311.13,
      293.66, null, 369.99, 392.0, 466.16, 440.0, 369.99, null,
    ],
    bassWave: 'triangle',
    arpWave: 'triangle',
    // Classic Maqsum / Baladi darbuka groove
    kickSteps: [0, 6, 8], // Doum
    snareSteps: [2, 10, 14], // Tek
    hatSteps: [4, 12], // Ka
    isDesert: true,
    lyrics: DESERT_LYRICS,
  },
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private sfxMuted = false;
  private musicMuted = false;
  private currentMapId: MapId = 'circuit';
  private lyricListener: ((line: string | null) => void) | null = null;
  private lastLyric: string | null = null;

  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicStep = 0;
  private destroyed = false;

  private fireCooldowns: Partial<Record<TowerType, number>> = {};
  private lastExplosionTime = 0;
  private lastEnemyDeathTime = 0;

  public unlock(): void {
    if (this.destroyed || typeof window === 'undefined') return;

    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        const ctx = new AudioCtx();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-14, ctx.currentTime);
        compressor.knee.setValueAtTime(18, ctx.currentTime);
        compressor.ratio.setValueAtTime(8, ctx.currentTime);
        compressor.attack.setValueAtTime(0.004, ctx.currentTime);
        compressor.release.setValueAtTime(0.12, ctx.currentTime);
        compressor.connect(ctx.destination);

        const sfxGain = ctx.createGain();
        sfxGain.gain.setValueAtTime(this.sfxMuted ? 0 : 0.72, ctx.currentTime);
        sfxGain.connect(compressor);

        const musicGain = ctx.createGain();
        musicGain.gain.setValueAtTime(this.musicMuted ? 0 : 0.16, ctx.currentTime);
        musicGain.connect(compressor);

        this.ctx = ctx;
        this.masterCompressor = compressor;
        this.sfxGain = sfxGain;
        this.musicGain = musicGain;
        this.noiseBuffer = this.createNoiseBuffer(ctx);

        // Silent 1-sample ping helps iPad Safari unlock hardware playback immediately
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }

      if (!this.musicMuted && !this.musicTimer) {
        this.startMusicLoop();
      }
    } catch {
      // Never throw if audio hardware or browser blocks AudioContext
    }
  }

  public setSfxMuted(muted: boolean): void {
    this.sfxMuted = muted;
    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.015);
    }
  }

  public setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(muted ? 0 : 0.16, this.ctx.currentTime, 0.025);
    }

    if (muted) {
      this.stopMusicLoop();
      this.cancelSpeech();
      this.emitLyric(null);
    } else if (this.ctx && !this.destroyed) {
      this.startMusicLoop();
    }
  }

  public isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public setMapMusic(mapId: MapId): void {
    const changed = this.currentMapId !== mapId;
    this.currentMapId = mapId;

    if (changed) {
      this.cancelSpeech();
      this.emitLyric(null);
      if (this.ctx && !this.musicMuted && !this.destroyed) {
        this.startMusicLoop();
      }
    }
  }

  public setLyricListener(cb: (line: string | null) => void): void {
    this.lyricListener = cb;
  }

  public playTowerFire(type: TowerType): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const nowMs = performance.now();
    const minInterval = MIN_FIRE_INTERVAL_MS[type];
    const lastFired = this.fireCooldowns[type] ?? 0;
    if (nowMs - lastFired < minInterval) return;
    this.fireCooldowns[type] = nowMs;

    const { ctx, out } = ready;
    const t = ctx.currentTime;

    switch (type) {
      case 'pulse': {
        // Crisp neon laser chirp (triangle/saw pitch drop 880->260Hz, 70ms)
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc2.type = 'sawtooth';
        osc.frequency.setValueAtTime(880, t);
        osc.frequency.exponentialRampToValueAtTime(260, t + 0.07);
        osc2.frequency.setValueAtTime(885, t);
        osc2.frequency.exponentialRampToValueAtTime(255, t + 0.07);

        const mix2 = ctx.createGain();
        mix2.gain.setValueAtTime(0.35, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.24, t + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.072);

        osc.connect(gain);
        osc2.connect(mix2);
        mix2.connect(gain);
        gain.connect(out);

        osc.start(t);
        osc2.start(t);
        osc.stop(t + 0.075);
        osc2.stop(t + 0.075);
        break;
      }

      case 'railgun': {
        // High-voltage snap + deep sub-bass punch (1800->120Hz + noise burst, 220ms)
        const snap = ctx.createOscillator();
        const snapGain = ctx.createGain();
        snap.type = 'sawtooth';
        snap.frequency.setValueAtTime(1800, t);
        snap.frequency.exponentialRampToValueAtTime(120, t + 0.16);
        snapGain.gain.setValueAtTime(0.28, t);
        snapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        snap.connect(snapGain);
        snapGain.connect(out);
        snap.start(t);
        snap.stop(t + 0.19);

        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(150, t);
        sub.frequency.exponentialRampToValueAtTime(42, t + 0.22);
        subGain.gain.setValueAtTime(0.42, t);
        subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.225);
        sub.connect(subGain);
        subGain.connect(out);
        sub.start(t);
        sub.stop(t + 0.23);

        this.playNoiseBurst(ctx, out, t, 0.11, 'bandpass', 2400, 1.4, 0.26);
        break;
      }

      case 'cryo': {
        // Crystalline shimmering sweep (high sine/triangle triad + filtered white noise whoosh, 180ms)
        const freqs = [1567.98, 1975.53, 2349.32];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = idx === 1 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f, t);
          osc.frequency.exponentialRampToValueAtTime(f * 1.18, t + 0.17);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.09, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
          osc.connect(g);
          g.connect(out);
          osc.start(t);
          osc.stop(t + 0.185);
        });

        this.playNoiseSweep(ctx, out, t, 0.18, 'bandpass', 3400, 1200, 2.2, 0.18);
        break;
      }

      case 'mortar': {
        // Deep hollow cannon thump (160->55Hz, 150ms)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(160, t);
        osc.frequency.exponentialRampToValueAtTime(55, t + 0.15);
        gain.gain.setValueAtTime(0.42, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.155);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.16);

        this.playNoiseBurst(ctx, out, t, 0.09, 'lowpass', 520, 0.9, 0.24);
        break;
      }

      case 'tesla': {
        // Snappy electric crackle/zap (FM-modulated square/sawtooth + short bandpass noise bursts, 130ms)
        const carrier = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modGain = ctx.createGain();
        const outGain = ctx.createGain();

        carrier.type = 'sawtooth';
        carrier.frequency.setValueAtTime(640, t);
        carrier.frequency.exponentialRampToValueAtTime(220, t + 0.13);

        mod.type = 'square';
        mod.frequency.setValueAtTime(185, t);
        modGain.gain.setValueAtTime(340, t);
        modGain.gain.exponentialRampToValueAtTime(40, t + 0.12);

        outGain.gain.setValueAtTime(0.22, t);
        outGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

        mod.connect(modGain);
        modGain.connect(carrier.frequency);
        carrier.connect(outGain);
        outGain.connect(out);

        carrier.start(t);
        mod.start(t);
        carrier.stop(t + 0.135);
        mod.stop(t + 0.135);

        this.playNoiseBurst(ctx, out, t, 0.04, 'bandpass', 3600, 3.0, 0.22);
        this.playNoiseBurst(ctx, out, t + 0.055, 0.045, 'bandpass', 4200, 3.2, 0.16);
        break;
      }

      case 'laser': {
        // Tight emerald beam tick (high-Q bandpass sawtooth 1100->900Hz, 55ms)
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1100, t);
        osc.frequency.exponentialRampToValueAtTime(900, t + 0.055);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1400, t);
        filter.Q.setValueAtTime(6.0, t);

        gain.gain.setValueAtTime(0.26, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(out);

        osc.start(t);
        osc.stop(t + 0.06);
        break;
      }

      case 'vulcan': {
        // Punchy staccato rapid kinetic pop (short noise + 320->140Hz click, 40ms)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, t);
        osc.frequency.exponentialRampToValueAtTime(140, t + 0.038);
        gain.gain.setValueAtTime(0.24, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);

        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.042);

        this.playNoiseBurst(ctx, out, t, 0.028, 'highpass', 1500, 0.8, 0.16);
        break;
      }

      case 'nova': {
        // Resonant antimatter discharge (dual detuned saw/sine drop 620->65Hz + shimmering harmonic, 260ms)
        const saw = ctx.createOscillator();
        const sine = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        saw.type = 'sawtooth';
        sine.type = 'sine';
        saw.frequency.setValueAtTime(620, t);
        saw.frequency.exponentialRampToValueAtTime(65, t + 0.25);
        sine.frequency.setValueAtTime(628, t);
        sine.frequency.exponentialRampToValueAtTime(62, t + 0.25);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2200, t);
        filter.frequency.exponentialRampToValueAtTime(220, t + 0.25);
        filter.Q.setValueAtTime(4.5, t);

        gain.gain.setValueAtTime(0.32, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

        saw.connect(filter);
        sine.connect(filter);
        filter.connect(gain);
        gain.connect(out);

        saw.start(t);
        sine.start(t);
        saw.stop(t + 0.265);
        sine.stop(t + 0.265);

        // Shimmering harmonic
        const shimmer = ctx.createOscillator();
        const shimGain = ctx.createGain();
        shimmer.type = 'sine';
        shimmer.frequency.setValueAtTime(1240, t);
        shimmer.frequency.exponentialRampToValueAtTime(480, t + 0.24);
        shimGain.gain.setValueAtTime(0.001, t);
        shimGain.gain.linearRampToValueAtTime(0.14, t + 0.03);
        shimGain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        shimmer.connect(shimGain);
        shimGain.connect(out);
        shimmer.start(t);
        shimmer.stop(t + 0.26);
        break;
      }
    }
  }

  public playExplosion(heavy = false): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const nowMs = performance.now();
    if (!heavy && nowMs - this.lastExplosionTime < 45) return;
    this.lastExplosionTime = nowMs;

    const { ctx, out } = ready;
    const t = ctx.currentTime;
    const dur = heavy ? 0.42 : 0.24;

    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(heavy ? 115 : 150, t);
    boom.frequency.exponentialRampToValueAtTime(heavy ? 32 : 48, t + dur);
    boomGain.gain.setValueAtTime(heavy ? 0.48 : 0.3, t);
    boomGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    boom.connect(boomGain);
    boomGain.connect(out);
    boom.start(t);
    boom.stop(t + dur + 0.01);

    this.playNoiseSweep(
      ctx,
      out,
      t,
      dur,
      'lowpass',
      heavy ? 1400 : 1800,
      heavy ? 160 : 280,
      1.0,
      heavy ? 0.36 : 0.24,
    );
  }

  public playPlaceTower(): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const { ctx, out } = ready;
    const t = ctx.currentTime;

    // Crisp mechanical lock-in click + two-note fifth chime
    this.playNoiseBurst(ctx, out, t, 0.025, 'bandpass', 2200, 1.5, 0.16);
    this.playTone(ctx, out, 'triangle', 523.25, t, 0.075, 0.22);
    this.playTone(ctx, out, 'triangle', 783.99, t + 0.055, 0.11, 0.22);
  }

  public playUpgradeTower(): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const { ctx, out } = ready;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 1046.5];

    notes.forEach((freq, i) => {
      const start = t + i * 0.065;
      this.playTone(ctx, out, 'triangle', freq, start, 0.16, 0.22);
      this.playTone(ctx, out, 'sine', freq * 2, start, 0.12, 0.07);
    });
  }

  public playSellTower(): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const { ctx, out } = ready;
    const t = ctx.currentTime;
    // Bright metallic credit clink
    this.playTone(ctx, out, 'sine', 1318.51, t, 0.08, 0.2);
    this.playTone(ctx, out, 'sine', 1760.0, t + 0.055, 0.14, 0.22);
  }

  public playEnemyDeath(isBoss = false): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const nowMs = performance.now();
    if (!isBoss && nowMs - this.lastEnemyDeathTime < 35) return;
    this.lastEnemyDeathTime = nowMs;

    const { ctx, out } = ready;
    const t = ctx.currentTime;

    if (isBoss) {
      // Dramatic multi-stage boss collapse
      this.playExplosion(true);
      const drop = ctx.createOscillator();
      const dropGain = ctx.createGain();
      drop.type = 'sawtooth';
      drop.frequency.setValueAtTime(340, t);
      drop.frequency.exponentialRampToValueAtTime(42, t + 0.65);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, t);
      filter.frequency.exponentialRampToValueAtTime(180, t + 0.65);

      dropGain.gain.setValueAtTime(0.32, t);
      dropGain.gain.exponentialRampToValueAtTime(0.001, t + 0.68);

      drop.connect(filter);
      filter.connect(dropGain);
      dropGain.connect(out);
      drop.start(t);
      drop.stop(t + 0.7);

      this.playNoiseSweep(ctx, out, t + 0.12, 0.45, 'bandpass', 1800, 240, 1.2, 0.28);
      return;
    }

    // Crisp digital pop/shatter
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.085);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.095);

    this.playNoiseBurst(ctx, out, t, 0.045, 'highpass', 2200, 1.0, 0.1);
  }

  public playCoreHit(): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const { ctx, out } = ready;
    const t = ctx.currentTime;

    // Warning alarm buzz + heavy low thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(135, t);
    thud.frequency.exponentialRampToValueAtTime(42, t + 0.22);
    thudGain.gain.setValueAtTime(0.45, t);
    thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
    thud.connect(thudGain);
    thudGain.connect(out);
    thud.start(t);
    thud.stop(t + 0.24);

    [220, 233.08].forEach((freq) => {
      const buzz = ctx.createOscillator();
      const g = ctx.createGain();
      buzz.type = 'sawtooth';
      buzz.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.13, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      buzz.connect(g);
      g.connect(out);
      buzz.start(t);
      buzz.stop(t + 0.21);
    });
  }

  public playWaveStart(isBossWave = false): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const { ctx, out } = ready;
    const t = ctx.currentTime;

    if (isBossWave) {
      // Ominous brassy boss horn swell + tense warning pulse
      const freqs = [110.0, 116.54, 164.81];
      freqs.forEach((freq) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(280, t);
        filter.frequency.linearRampToValueAtTime(1100, t + 0.35);
        filter.frequency.exponentialRampToValueAtTime(320, t + 0.72);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.78);
      });
      return;
    }

    // Crisp tactical 2-note wave start chime
    this.playTone(ctx, out, 'triangle', 440.0, t, 0.1, 0.2);
    this.playTone(ctx, out, 'triangle', 659.25, t + 0.09, 0.18, 0.22);
  }

  public playVictory(): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const { ctx, out } = ready;
    const t = ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5];

    fanfare.forEach((freq, i) => {
      const start = t + i * 0.1;
      this.playTone(ctx, out, 'triangle', freq, start, 0.28, 0.24);
      this.playTone(ctx, out, 'sine', freq * 0.5, start, 0.32, 0.12);
    });

    // Final warm major chord resolve
    const chordStart = t + 0.42;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq) => {
      this.playTone(ctx, out, 'triangle', freq, chordStart, 0.65, 0.12);
    });
  }

  public playDefeat(): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const { ctx, out } = ready;
    const t = ctx.currentTime;
    const notes = [329.63, 293.66, 261.63, 220.0];

    notes.forEach((freq, i) => {
      const start = t + i * 0.16;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, start);
      filter.frequency.exponentialRampToValueAtTime(240, start + 0.28);
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.32);
    });
  }

  public playWarriorMeanMug(): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const { ctx, out } = ready;
    const t = ctx.currentTime;

    // Low suspicious western-style twang + gruff bass stinger (two-note minor drop + vibrato)
    const notes = [
      { freq: 155.56, start: t, dur: 0.2 }, // Eb3
      { freq: 146.83, start: t + 0.18, dur: 0.36 }, // D3
    ];

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const vibrato = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.freq * 1.04, n.start);
      osc.frequency.exponentialRampToValueAtTime(n.freq, n.start + 0.045);

      vibrato.type = 'sine';
      vibrato.frequency.setValueAtTime(6.5, n.start);
      vibGain.gain.setValueAtTime(5.0, n.start);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, n.start);
      filter.frequency.exponentialRampToValueAtTime(340, n.start + n.dur);
      filter.Q.setValueAtTime(3.2, n.start);

      gain.gain.setValueAtTime(0.001, n.start);
      gain.gain.linearRampToValueAtTime(0.28, n.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, n.start + n.dur);

      vibrato.connect(vibGain);
      vibGain.connect(osc.frequency);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);

      osc.start(n.start);
      vibrato.start(n.start);
      osc.stop(n.start + n.dur + 0.02);
      vibrato.stop(n.start + n.dur + 0.02);
    });
  }

  public playWarriorCharge(): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const { ctx, out } = ready;
    const t = ctx.currentTime;

    // Fierce rising 3-note brassy battle horn call (D4 -> F#4 -> A4)
    const call = [
      { freq: 293.66, start: t, dur: 0.13 },
      { freq: 369.99, start: t + 0.11, dur: 0.14 },
      { freq: 440.0, start: t + 0.23, dur: 0.3 },
    ];

    call.forEach((n) => {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.freq, n.start);
      osc2.frequency.setValueAtTime(n.freq * 1.006, n.start);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(500, n.start);
      filter.frequency.linearRampToValueAtTime(2200, n.start + 0.05);
      filter.frequency.exponentialRampToValueAtTime(850, n.start + n.dur);

      gain.gain.setValueAtTime(0.001, n.start);
      gain.gain.linearRampToValueAtTime(0.2, n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, n.start + n.dur);

      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(out);

      osc.start(n.start);
      osc2.start(n.start);
      osc.stop(n.start + n.dur + 0.02);
      osc2.stop(n.start + n.dur + 0.02);
    });
  }

  public playWarriorSlash(): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const { ctx, out } = ready;
    const t = ctx.currentTime;

    // Crisp metallic sword shing! (highpass noise sweep + metallic FM ring 2400Hz)
    this.playNoiseSweep(ctx, out, t, 0.14, 'highpass', 1600, 6200, 1.5, 0.26);

    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const gain = ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(2400, t);
    carrier.frequency.exponentialRampToValueAtTime(1950, t + 0.18);

    mod.type = 'triangle';
    mod.frequency.setValueAtTime(3810, t);
    modGain.gain.setValueAtTime(920, t);
    modGain.gain.exponentialRampToValueAtTime(80, t + 0.16);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(gain);
    gain.connect(out);

    carrier.start(t);
    mod.start(t);
    carrier.stop(t + 0.2);
    mod.stop(t + 0.2);
  }

  public playWarriorWin(): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const { ctx, out } = ready;
    const t = ctx.currentTime;

    // Short triumphant desert Phrygian 3-note fanfare (D4 -> F#4 -> A4)
    const notes = [
      { freq: 293.66, start: t, dur: 0.12 },
      { freq: 369.99, start: t + 0.1, dur: 0.12 },
      { freq: 440.0, start: t + 0.2, dur: 0.34 },
    ];

    notes.forEach((n) => {
      this.playTone(ctx, out, 'triangle', n.freq, n.start, n.dur, 0.26);
      this.playTone(ctx, out, 'sawtooth', n.freq * 2, n.start, n.dur * 0.7, 0.07);
    });
  }

  public playWarriorDefeat(): void {
    const ready = this.getSfxContext();
    if (!ready) return;

    const { ctx, out } = ready;
    const t = ctx.currentTime;

    // Dramatic descending low groan + sandy thud
    const groan = ctx.createOscillator();
    const groan2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    groan.type = 'sawtooth';
    groan2.type = 'triangle';
    groan.frequency.setValueAtTime(190, t);
    groan.frequency.exponentialRampToValueAtTime(52, t + 0.42);
    groan2.frequency.setValueAtTime(194, t);
    groan2.frequency.exponentialRampToValueAtTime(50, t + 0.42);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, t);
    filter.frequency.exponentialRampToValueAtTime(140, t + 0.42);

    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.44);

    groan.connect(filter);
    groan2.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    groan.start(t);
    groan2.start(t);
    groan.stop(t + 0.46);
    groan2.stop(t + 0.46);

    // Sandy thud at the end
    const thudTime = t + 0.22;
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(105, thudTime);
    thud.frequency.exponentialRampToValueAtTime(38, thudTime + 0.16);
    thudGain.gain.setValueAtTime(0.32, thudTime);
    thudGain.gain.exponentialRampToValueAtTime(0.001, thudTime + 0.17);
    thud.connect(thudGain);
    thudGain.connect(out);
    thud.start(thudTime);
    thud.stop(thudTime + 0.18);

    this.playNoiseSweep(ctx, out, thudTime, 0.2, 'lowpass', 900, 180, 0.9, 0.22);
  }

  public destroy(): void {
    this.destroyed = true;
    this.stopMusicLoop();
    this.cancelSpeech();
    this.emitLyric(null);
    this.lyricListener = null;

    if (this.masterCompressor) {
      try {
        this.masterCompressor.disconnect();
      } catch {
        // Ignore disconnect errors on already-closed context
      }
      this.masterCompressor = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.sfxGain = null;
    this.musicGain = null;
    this.noiseBuffer = null;
  }

  // ---- Internal Helpers ----

  private getSfxContext(): { ctx: AudioContext; out: GainNode } | null {
    if (this.destroyed || this.sfxMuted || !this.ctx || !this.sfxGain) return null;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return { ctx: this.ctx, out: this.sfxGain };
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private playTone(
    ctx: AudioContext,
    out: AudioNode,
    type: OscillatorType,
    freq: number,
    startTime: number,
    duration: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.01, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(out);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    volume: number,
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }

  private playNoiseSweep(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    q: number,
    volume: number,
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(startFreq, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }

  // ---- Procedural Music Sequencer ----

  private startMusicLoop(): void {
    this.stopMusicLoop();
    if (this.destroyed || this.musicMuted || !this.ctx || !this.musicGain) return;

    const track = MAP_TRACKS[this.currentMapId];
    const stepMs = Math.round((60 / track.bpm / 4) * 1000);
    this.musicStep = 0;

    // Trigger step 0 immediately so music begins cleanly without initial dead air
    this.tickMusicStep();
    this.musicTimer = setInterval(() => {
      this.tickMusicStep();
    }, stepMs);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private tickMusicStep(): void {
    if (this.destroyed || this.musicMuted || !this.ctx || !this.musicGain) return;
    if (this.ctx.state === 'suspended') return;

    const track = MAP_TRACKS[this.currentMapId];
    const ctx = this.ctx;
    const out = this.musicGain;
    const t = ctx.currentTime + 0.015;
    const stepInBar = this.musicStep % 16;

    // Bassline / Desert drone
    const bassFreq = track.bass[stepInBar];
    if (bassFreq !== null) {
      if (track.isDesert) {
        this.playDesertDrone(ctx, out, bassFreq, t);
      } else {
        this.playSynthBass(ctx, out, track.bassWave, bassFreq, t);
      }
    }

    // Melodic arpeggio / Plucked oud
    const arpFreq = track.arp[stepInBar];
    if (arpFreq !== null) {
      if (track.isDesert) {
        // Subtle melodic octave ornament during the instrumental breather bar
        const cycleStep = this.musicStep % DESERT_LYRICS.cycleSteps;
        const octaveLift = cycleStep >= 64 && stepInBar % 4 === 0 ? 2 : 1;
        this.playDesertOud(ctx, out, arpFreq * octaveLift, t);
      } else {
        this.playSynthArp(ctx, out, track.arpWave, arpFreq, t);
      }
    }

    // Percussion
    if (track.kickSteps.includes(stepInBar)) {
      if (track.isDesert) {
        this.playDarbukaDoum(ctx, out, t);
      } else {
        this.playSynthKick(ctx, out, t);
      }
    }
    if (track.snareSteps.includes(stepInBar)) {
      if (track.isDesert) {
        this.playDarbukaTek(ctx, out, t);
      } else {
        this.playSynthSnare(ctx, out, t);
      }
    }
    if (track.hatSteps.includes(stepInBar)) {
      this.playNoiseBurst(
        ctx,
        out,
        t,
        track.isDesert ? 0.03 : 0.025,
        'highpass',
        track.isDesert ? 4500 : 6500,
        1.0,
        track.isDesert ? 0.14 : 0.11,
      );
    }

    // Map-synced lyrics & vocal chant
    if (track.lyrics) {
      const cycleStep = this.musicStep % track.lyrics.cycleSteps;
      if (Object.prototype.hasOwnProperty.call(track.lyrics.steps, cycleStep)) {
        const phrase = track.lyrics.steps[cycleStep];
        this.emitLyric(phrase);
        if (phrase) {
          this.speakLyric(phrase, this.currentMapId, track.lyrics);
        }
      }
    }

    this.musicStep++;
  }

  private playSynthBass(
    ctx: AudioContext,
    out: AudioNode,
    wave: OscillatorType,
    freq: number,
    t: number,
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.exponentialRampToValueAtTime(180, t + 0.16);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.45, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  private playSynthArp(
    ctx: AudioContext,
    out: AudioNode,
    wave: OscillatorType,
    freq: number,
    t: number,
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, t);
    filter.frequency.exponentialRampToValueAtTime(650, t + 0.12);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  private playSynthKick(ctx: AudioContext, out: AudioNode, t: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    gain.gain.setValueAtTime(0.55, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  private playSynthSnare(ctx: AudioContext, out: AudioNode, t: number): void {
    this.playNoiseBurst(ctx, out, t, 0.09, 'bandpass', 1800, 1.0, 0.24);
    const body = ctx.createOscillator();
    const gain = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(210, t);
    body.frequency.exponentialRampToValueAtTime(110, t + 0.06);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    body.connect(gain);
    gain.connect(out);
    body.start(t);
    body.stop(t + 0.07);
  }

  private playDesertDrone(ctx: AudioContext, out: AudioNode, freq: number, t: number): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, t);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.42, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.46);
  }

  private playDesertOud(ctx: AudioContext, out: AudioNode, freq: number, t: number): void {
    // Plucked oud/sitar-like triangle + detuned sawtooth harmonic
    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    harm.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    harm.frequency.setValueAtTime(freq * 1.004, t);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.28, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2600, t);
    filter.frequency.exponentialRampToValueAtTime(520, t + 0.16);
    filter.Q.setValueAtTime(2.4, t);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.32, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

    osc.connect(filter);
    harm.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    osc.start(t);
    harm.start(t);
    osc.stop(t + 0.23);
    harm.stop(t + 0.23);
  }

  private playDarbukaDoum(ctx: AudioContext, out: AudioNode, t: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, t);
    osc.frequency.exponentialRampToValueAtTime(68, t + 0.16);
    gain.gain.setValueAtTime(0.55, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  private playDarbukaTek(ctx: AudioContext, out: AudioNode, t: number): void {
    this.playNoiseBurst(ctx, out, t, 0.055, 'bandpass', 1850, 2.8, 0.3);
    const slap = ctx.createOscillator();
    const gain = ctx.createGain();
    slap.type = 'triangle';
    slap.frequency.setValueAtTime(420, t);
    slap.frequency.exponentialRampToValueAtTime(220, t + 0.04);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    slap.connect(gain);
    gain.connect(out);
    slap.start(t);
    slap.stop(t + 0.05);
  }

  // ---- Lyrics & Speech Synthesis ----

  private emitLyric(line: string | null): void {
    if (this.lastLyric === line) return;
    this.lastLyric = line;
    if (this.lyricListener) {
      try {
        this.lyricListener(line);
      } catch {
        // Ignore listener errors
      }
    }
  }

  private speakLyric(line: string, mapId: MapId, config: MapLyricConfig): void {
    if (this.destroyed || this.musicMuted || this.currentMapId !== mapId) return;
    try {
      if (
        typeof window === 'undefined' ||
        !('speechSynthesis' in window) ||
        typeof SpeechSynthesisUtterance === 'undefined'
      ) {
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(line);
      utterance.rate = config.rate;
      utterance.pitch = config.pitch;
      utterance.volume = config.volume;
      utterance.lang = 'en-US';
      window.speechSynthesis.speak(utterance);
    } catch {
      // Speech synthesis may be unavailable or blocked on some browsers
    }
  }

  private cancelSpeech(): void {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore
    }
  }
}
