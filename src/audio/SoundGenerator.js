function makeDistortionCurve(amount = 28) {
  const n = 256;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export class SoundGenerator {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.initialized = false;
    this.whooshCooldown = 0;
  }

  init() {
    if (this.initialized) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.5;
    this.masterGain.connect(this.ctx.destination);

    // 1-3. Rich Engine Synth with Soft Saturation Waveshaper
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.14;
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 280;
    this.engineFilter.Q.value = 1.6;

    this.shaper = this.ctx.createWaveShaper();
    this.shaper.curve = makeDistortionCurve(24);
    this.shaper.oversample = 'none';

    this.oscBase = this.ctx.createOscillator();
    this.oscBase.type = 'sawtooth';
    this.oscBase.frequency.value = 46;

    this.oscHarmonic = this.ctx.createOscillator();
    this.oscHarmonic.type = 'triangle';
    this.oscHarmonic.frequency.value = 92;

    this.oscHigh = this.ctx.createOscillator();
    this.oscHigh.type = 'sawtooth';
    this.oscHigh.frequency.value = 138;
    this.highRpmGain = this.ctx.createGain();
    this.highRpmGain.gain.value = 0.0;

    // Electric / Turbo whine oscillator (prominent on Spectre EV & during Nitro!)
    this.whineOsc = this.ctx.createOscillator();
    this.whineOsc.type = 'sine';
    this.whineOsc.frequency.value = 260;
    this.whineGain = this.ctx.createGain();
    this.whineGain.gain.value = 0.0;

    this.oscBase.connect(this.shaper);
    this.oscHarmonic.connect(this.shaper);
    this.oscHigh.connect(this.highRpmGain);
    this.highRpmGain.connect(this.shaper);
    this.shaper.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.whineOsc.connect(this.whineGain);
    this.whineGain.connect(this.masterGain);

    this.oscBase.start();
    this.oscHarmonic.start();
    this.oscHigh.start();
    this.whineOsc.start();

    // Shared pink-tinted noise buffer (2 seconds)
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
    const d = this.noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      d[i] = (b0 + b1 + b2 + w * 0.18) * 0.42;
    }

    // 4. Tire Friction & Road Noise
    this.tireSrc = this.ctx.createBufferSource();
    this.tireSrc.buffer = this.noiseBuffer;
    this.tireSrc.loop = true;
    this.tireFilter = this.ctx.createBiquadFilter();
    this.tireFilter.type = 'bandpass';
    this.tireFilter.frequency.value = 500;
    this.tireFilter.Q.value = 1.2;
    this.tireGain = this.ctx.createGain();
    this.tireGain.gain.value = 0;
    this.tireSrc.connect(this.tireFilter);
    this.tireFilter.connect(this.tireGain);
    this.tireGain.connect(this.masterGain);
    this.tireSrc.start();

    // 5. Drifting Screech
    this.driftSrc = this.ctx.createBufferSource();
    this.driftSrc.buffer = this.noiseBuffer;
    this.driftSrc.loop = true;
    this.driftFilter = this.ctx.createBiquadFilter();
    this.driftFilter.type = 'bandpass';
    this.driftFilter.frequency.value = 1480;
    this.driftFilter.Q.value = 4.6;
    this.driftGain = this.ctx.createGain();
    this.driftGain.gain.value = 0;
    this.driftSrc.connect(this.driftFilter);
    this.driftFilter.connect(this.driftGain);
    this.driftGain.connect(this.masterGain);
    this.driftSrc.start();

    // 6. Rain Ambience
    this.rainSrc = this.ctx.createBufferSource();
    this.rainSrc.buffer = this.noiseBuffer;
    this.rainSrc.loop = true;
    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'highpass';
    this.rainFilter.frequency.value = 920;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.08;
    this.rainSrc.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    this.rainSrc.start();

    // 7. Ambient City Hum
    this.humOsc = this.ctx.createOscillator();
    this.humOsc.type = 'sine';
    this.humOsc.frequency.value = 58;
    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0.04;
    this.humOsc.connect(this.humGain);
    this.humGain.connect(this.masterGain);
    this.humOsc.start();

    this.initialized = true;
  }

  _noiseBurst(freqStart, freqEnd, dur, vol, Q = 1.8) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = Q;
    f.frequency.setValueAtTime(freqStart, now);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  triggerTrafficWhoosh(intensity = 0.5) {
    if (!this.initialized || this.whooshCooldown > 0) return;
    this.whooshCooldown = 0.6;
    this._noiseBurst(820, 190, 0.44, 0.22 * intensity, 2.2);
  }

  triggerShiftPop(isTurbo = false) {
    this._noiseBurst(isTurbo ? 2200 : 280, isTurbo ? 700 : 85, isTurbo ? 0.22 : 0.14, isTurbo ? 0.18 : 0.26, isTurbo ? 3.5 : 1.1);
  }

  triggerNearMissChime() {
    if (!this.initialized) return;
    this._noiseBurst(1100, 260, 0.32, 0.24, 2.4);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  triggerCollision(strength = 0.6) {
    this._noiseBurst(190, 52, 0.26, 0.34 * strength, 0.9);
  }

  triggerLanding(strength = 0.5) {
    this._noiseBurst(140, 48, 0.20, 0.28 * strength, 0.8);
  }

  triggerSplash() {
    this._noiseBurst(900, 160, 0.75, 0.34, 1.0);
  }

  triggerThunder() {
    this._noiseBurst(160, 42, 1.65, 0.30, 0.6);
  }

  update(dt, { rpm, maxSpeed, speed, slipRatio, isDrifting, isBoosting, carStyle, rainIntensity, masterVolume, muted }) {
    if (!this.initialized) return;
    if (this.whooshCooldown > 0) this.whooshCooldown -= dt;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});

    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(muted ? 0 : masterVolume, now, 0.05);

    const isEV = carStyle === 'spectre';
    const isGT = carStyle === 'gt';
    const rpmNorm = Math.max(0, Math.min(1, (rpm - 900) / 7000));

    // Unique harmonic voice per car
    const pitchBase = isGT ? 32 : isEV ? 54 : 40;
    const baseFreq = pitchBase + rpmNorm * (isGT ? 105 : isEV ? 160 : 142);

    this.oscBase.frequency.setTargetAtTime(baseFreq, now, 0.025);
    this.oscHarmonic.frequency.setTargetAtTime(baseFreq * (isGT ? 1.5 : 2.01), now, 0.025);
    this.oscHigh.frequency.setTargetAtTime(baseFreq * 3.0, now, 0.025);
    this.engineFilter.frequency.setTargetAtTime(isEV ? 650 + rpmNorm * 1400 : 210 + rpmNorm * 1850, now, 0.035);
    this.engineGain.gain.setTargetAtTime(isEV ? 0.04 + rpmNorm * 0.05 : 0.11 + rpmNorm * 0.16, now, 0.035);
    this.highRpmGain.gain.setTargetAtTime(isEV ? 0 : Math.max(0, (rpmNorm - 0.5) * 0.7), now, 0.04);

    // EV inverter whine / Turbo & Nitro jet whine
    const whineVol = isEV ? 0.04 + rpmNorm * 0.09 : isBoosting ? 0.11 : 0.0;
    const whineFreq = isEV ? 240 + rpmNorm * 1450 : 520 + rpmNorm * 1350;
    this.whineOsc.frequency.setTargetAtTime(whineFreq, now, 0.04);
    this.whineGain.gain.setTargetAtTime(whineVol, now, 0.05);

    const speedNorm = Math.min(1, Math.abs(speed) / Math.max(1, maxSpeed));
    this.tireGain.gain.setTargetAtTime(speedNorm * 0.10, now, 0.06);
    this.tireFilter.frequency.setTargetAtTime(340 + speedNorm * 720, now, 0.06);

    const driftVol = isDrifting ? Math.min(0.26, 0.09 + slipRatio * 0.22) : 0;
    this.driftGain.gain.setTargetAtTime(driftVol, now, 0.04);

    this.rainGain.gain.setTargetAtTime(rainIntensity * 0.16, now, 0.15);
  }
}
