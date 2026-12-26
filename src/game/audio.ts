import type { SurfaceType } from '../types/scene';

/**
 * Zero-dependency procedural Web Audio soundscape for a calm sunlit city street:
 * - Soft warm urban air & distant breeze ambience
 * - Crisp surface-aware footsteps (asphalt, sidewalk stone, cobblestone plaza)
 * - Jump / land & subtle UI click chime
 */
export class StreetAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private fountainGain: GainNode | null = null;
  private bosphorusGain: GainNode | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientStarted = false;
  private muted = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.42;
    master.connect(ctx.destination);

    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }

    this.ctx = ctx;
    this.masterGain = master;
    this.noiseBuffer = buffer;
    this.startAmbience();
  }

  private startAmbience(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ambientStarted) return;
    this.ambientStarted = true;

    // Very soft distant street hum / open air
    const air = this.ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    air.loop = true;

    const lowFilter = this.ctx.createBiquadFilter();
    lowFilter.type = 'lowpass';
    lowFilter.frequency.value = 190;

    const airGain = this.ctx.createGain();
    airGain.gain.value = 0.14;

    air.connect(lowFilter);
    lowFilter.connect(airGain);
    airGain.connect(this.masterGain);
    air.start();

    // Gentle high breeze passing between buildings
    const breeze = this.ctx.createBufferSource();
    breeze.buffer = this.noiseBuffer;
    breeze.loop = true;

    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 680;
    band.Q.value = 0.7;

    const breezeGain = this.ctx.createGain();
    breezeGain.gain.value = 0.032;

    breeze.connect(band);
    band.connect(breezeGain);
    breezeGain.connect(this.masterGain);
    breeze.start();

    // Spatial fountain water splash murmur (attenuated by distance to north plaza fountain)
    const fountain = this.ctx.createBufferSource();
    fountain.buffer = this.noiseBuffer;
    fountain.loop = true;

    const fFilter = this.ctx.createBiquadFilter();
    fFilter.type = 'bandpass';
    fFilter.frequency.value = 1350;
    fFilter.Q.value = 0.55;

    const fGain = this.ctx.createGain();
    fGain.gain.value = 0.0;

    fountain.connect(fFilter);
    fFilter.connect(fGain);
    fGain.connect(this.masterGain);
    fountain.start();
    this.fountainGain = fGain;

    // Spatial Bosphorus sea-wave murmur with gentle rhythmic tide swell (attenuated by proximity to z = 96 quay)
    const bosphorus = this.ctx.createBufferSource();
    bosphorus.buffer = this.noiseBuffer;
    bosphorus.loop = true;

    const seaFilter = this.ctx.createBiquadFilter();
    seaFilter.type = 'lowpass';
    seaFilter.frequency.value = 340;
    seaFilter.Q.value = 0.65;

    const seaSwell = this.ctx.createGain();
    seaSwell.gain.value = 0.78;
    const swellLfo = this.ctx.createOscillator();
    const swellDepth = this.ctx.createGain();
    swellLfo.type = 'sine';
    swellLfo.frequency.value = 0.14;
    swellDepth.gain.value = 0.22;
    swellLfo.connect(swellDepth);
    swellDepth.connect(seaSwell.gain);
    swellLfo.start();

    const bGain = this.ctx.createGain();
    bGain.gain.value = 0.0;

    bosphorus.connect(seaFilter);
    seaFilter.connect(seaSwell);
    seaSwell.connect(bGain);
    bGain.connect(this.masterGain);
    bosphorus.start();
    this.bosphorusGain = bGain;

    // Smooth dual-oscillator vehicle engine synthesizer (silent until driving)
    const engOscA = this.ctx.createOscillator();
    const engOscB = this.ctx.createOscillator();
    engOscA.type = 'sawtooth';
    engOscB.type = 'triangle';
    engOscA.frequency.value = 48;
    engOscB.frequency.value = 96;

    const engFilter = this.ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 220;
    engFilter.Q.value = 1.4;

    const engGain = this.ctx.createGain();
    engGain.gain.value = 0.0;

    engOscA.connect(engFilter);
    engOscB.connect(engFilter);
    engFilter.connect(engGain);
    engGain.connect(this.masterGain);
    engOscA.start();
    engOscB.start();

    this.engineOscA = engOscA;
    this.engineOscB = engOscB;
    this.engineFilter = engFilter;
    this.engineGain = engGain;
  }

  public setEngineState(active: boolean, speedNorm: number): void {
    if (!this.ctx || !this.engineGain || !this.engineOscA || !this.engineOscB || !this.engineFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.09);
      return;
    }
    const clamped = Math.min(1.25, Math.max(0, speedNorm));
    const baseFreq = 46 + clamped * 92;
    this.engineOscA.frequency.setTargetAtTime(baseFreq, now, 0.08);
    this.engineOscB.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(190 + clamped * 440, now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.055 + clamped * 0.075, now, 0.08);
  }

  public playCarDoor(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public updateFountainDistance(distanceMeters: number): void {
    if (!this.fountainGain || !this.ctx) return;
    const proximity = Math.max(0, 1 - distanceMeters / 22);
    const target = proximity * proximity * 0.34;
    this.fountainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
  }

  public updateBosphorusProximity(distToShoreMeters: number): void {
    if (!this.bosphorusGain || !this.ctx) return;
    const proximity = Math.max(0, Math.min(1, 1 - distToShoreMeters / 68));
    const target = proximity * proximity * 0.3;
    this.bosphorusGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.2);
  }

  public playTramBell(distanceMeters: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const atten = Math.max(0, 1 - distanceMeters / 60);
    if (atten <= 0.03) return;
    const vol = atten * atten * 0.14;
    const now = this.ctx.currentTime;
    const strikeOffsets = [0, 0.19];
    const partials = [
      { freq: 1185, amp: 1.0, decay: 0.55 },
      { freq: 2370, amp: 0.45, decay: 0.36 },
      { freq: 3290, amp: 0.22, decay: 0.22 },
    ];
    for (const offset of strikeOffsets) {
      for (const p of partials) {
        const t = now + offset;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.freq, t);
        gain.gain.setValueAtTime(0.0005, t);
        gain.gain.linearRampToValueAtTime(vol * p.amp, t + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0005, t + p.decay);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + p.decay + 0.02);
      }
    }
  }

  public playFerryHorn(distanceMeters: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const atten = Math.max(0.14, 1 - distanceMeters / 230);
    const vol = atten * atten * 0.085;
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 390;
    filter.Q.value = 1.1;

    const masterEnv = this.ctx.createGain();
    masterEnv.gain.setValueAtTime(0.0005, now);
    masterEnv.gain.linearRampToValueAtTime(vol, now + 0.28);
    masterEnv.gain.setValueAtTime(vol * 0.94, now + 1.35);
    masterEnv.gain.exponentialRampToValueAtTime(0.0005, now + 2.15);

    filter.connect(masterEnv);
    masterEnv.connect(this.masterGain);

    const freqs = [134, 201, 268];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.988, now + 2.0);
      g.gain.value = idx === 0 ? 0.55 : idx === 1 ? 0.35 : 0.16;
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(now + 2.2);
    });
  }

  public playSeagullCry(distanceMeters: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const atten = Math.max(0.08, 1 - distanceMeters / 145);
    const vol = atten * atten * 0.055;
    const now = this.ctx.currentTime;

    const calls = [0, 0.36];
    calls.forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const startFreq = idx === 0 ? 2040 : 1860;
      const peakFreq = idx === 0 ? 2280 : 1980;
      const endFreq = idx === 0 ? 1360 : 1220;
      osc.frequency.setValueAtTime(startFreq, t);
      osc.frequency.linearRampToValueAtTime(peakFreq, t + 0.08);
      osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.3);

      filter.type = 'bandpass';
      filter.frequency.value = 1750;
      filter.Q.value = 2.4;

      gain.gain.setValueAtTime(0.0005, t);
      gain.gain.linearRampToValueAtTime(vol * (idx === 0 ? 1 : 0.72), t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.32);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.06);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playFootstep(surface: SurfaceType, sprinting: boolean, volumeScale = 1): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const startOffset = Math.random() * 2.0;

    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    const volume = Math.min(0.36, (sprinting ? 0.22 : 0.14) * volumeScale);

    if (surface === 'wood') {
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(120 + Math.random() * 20, now);
      osc.frequency.exponentialRampToValueAtTime(56, now + 0.07);
      oscGain.gain.setValueAtTime(volume * 0.9, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(oscGain);
      oscGain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.085);

      filter.type = 'bandpass';
      filter.frequency.value = 520 + Math.random() * 110;
      filter.Q.value = 1.2;
    } else if (surface === 'sidewalk' || surface === 'stone') {
      filter.type = 'bandpass';
      filter.frequency.value = 1180 + Math.random() * 280;
      filter.Q.value = 1.4;
    } else if (surface === 'plaza') {
      filter.type = 'bandpass';
      filter.frequency.value = 980 + Math.random() * 240;
      filter.Q.value = 1.1;
    } else if (surface === 'park') {
      filter.type = 'bandpass';
      filter.frequency.value = 1620 + Math.random() * 420;
      filter.Q.value = 0.7;
    } else {
      // asphalt
      filter.type = 'lowpass';
      filter.frequency.value = 780 + Math.random() * 190;
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, startOffset, 0.11);
  }

  public playDoorToggle(opening: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    if (opening) {
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.12);
    } else {
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(125, now + 0.12);
    }
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playJump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(195, now + 0.085);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playLand(surface: SurfaceType, impactNorm = 1): void {
    const clamped = Math.min(1.6, Math.max(0.5, impactNorm));
    this.playFootstep(surface, true, clamped);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(86 * clamped, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.09);
    gain.gain.setValueAtTime(0.085 * clamped, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playSlide(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.42);
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 1.6, 0.48);
  }

  public playDashRoll(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // Crisp air/cloth whoosh
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.34);
    filter.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 1.8, 0.38);

    // Subtle body tuck impulse
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.16);
    oscGain.gain.setValueAtTime(0.07, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playSelectClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.055);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playCashRegister(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [880, 1318.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  public playSip(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playVehicleImpact(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const clamped = Math.max(0.12, Math.min(1.0, intensity));
    const now = this.ctx.currentTime;

    // Low damped chassis thump
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(105 + clamped * 35, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.16);
    oscGain.gain.setValueAtTime(0.08 + clamped * 0.14, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);

    // Brief low-passed bumper knock noise
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(380 + clamped * 420, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.05 + clamped * 0.1, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now, Math.random() * 1.5, 0.14);
  }

  public playMissionAccept(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  public playMissionPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.095, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  public playMissionComplete(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.085;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
    }
  }
}
