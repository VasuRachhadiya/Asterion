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

    // 1-3. Engine Synthesis (Idle, Acceleration, High-RPM)
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.14;
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 260;

    this.oscBase = this.ctx.createOscillator();
    this.oscBase.type = 'sawtooth';
    this.oscBase.frequency.value = 48;

    this.oscHarmonic = this.ctx.createOscillator();
    this.oscHarmonic.type = 'triangle';
    this.oscHarmonic.frequency.value = 96;

    this.oscHigh = this.ctx.createOscillator();
    this.oscHigh.type = 'sawtooth';
    this.oscHigh.frequency.value = 144;
    this.highRpmGain = this.ctx.createGain();
    this.highRpmGain.gain.value = 0.0;

    this.oscBase.connect(this.engineFilter);
    this.oscHarmonic.connect(this.engineFilter);
    this.oscHigh.connect(this.highRpmGain);
    this.highRpmGain.connect(this.engineFilter);

    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.oscBase.start();
    this.oscHarmonic.start();
    this.oscHigh.start();

    // Create shared noise buffer (2 seconds)
    const sampleRate = this.ctx.sampleRate;
    const bufferSize = sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 0.4;
    }

    // 4. Tire Friction Sound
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

    // 5. Drifting Screech Sound
    this.driftSrc = this.ctx.createBufferSource();
    this.driftSrc.buffer = this.noiseBuffer;
    this.driftSrc.loop = true;
    this.driftFilter = this.ctx.createBiquadFilter();
    this.driftFilter.type = 'bandpass';
    this.driftFilter.frequency.value = 1450;
    this.driftFilter.Q.value = 4.8;
    this.driftGain = this.ctx.createGain();
    this.driftGain.gain.value = 0;
    this.driftSrc.connect(this.driftFilter);
    this.driftFilter.connect(this.driftGain);
    this.driftGain.connect(this.masterGain);
    this.driftSrc.start();

    // 6. Rain Sound
    this.rainSrc = this.ctx.createBufferSource();
    this.rainSrc.buffer = this.noiseBuffer;
    this.rainSrc.loop = true;
    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'highpass';
    this.rainFilter.frequency.value = 950;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.08;
    this.rainSrc.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    this.rainSrc.start();

    // 8. Ambient City Hum
    this.humOsc = this.ctx.createOscillator();
    this.humOsc.type = 'sine';
    this.humOsc.frequency.value = 62;
    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0.045;
    this.humOsc.connect(this.humGain);
    this.humGain.connect(this.masterGain);
    this.humOsc.start();

    this.initialized = true;
  }

  // 7. Passing Traffic Whoosh
  triggerTrafficWhoosh(intensity = 0.5) {
    if (!this.initialized || this.whooshCooldown > 0) return;
    this.whooshCooldown = 0.65;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.0;
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.42);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18 * intensity, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.48);
  }

  update(dt, { rpm, maxSpeed, speed, slipRatio, isDrifting, rainIntensity, masterVolume, muted }) {
    if (!this.initialized) return;
    if (this.whooshCooldown > 0) this.whooshCooldown -= dt;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const now = this.ctx.currentTime;
    const targetMaster = muted ? 0 : masterVolume;
    this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.05);

    // Engine RPM mapping (900..8000 RPM)
    const rpmNorm = Math.max(0, Math.min(1, (rpm - 900) / 7000));
    const baseFreq = 38 + rpmNorm * 135;
    this.oscBase.frequency.setTargetAtTime(baseFreq, now, 0.03);
    this.oscHarmonic.frequency.setTargetAtTime(baseFreq * 2.01, now, 0.03);
    this.oscHigh.frequency.setTargetAtTime(baseFreq * 3.0, now, 0.03);
    this.engineFilter.frequency.setTargetAtTime(220 + rpmNorm * 1650, now, 0.04);
    this.engineGain.gain.setTargetAtTime(0.10 + rpmNorm * 0.16, now, 0.04);
    this.highRpmGain.gain.setTargetAtTime(Math.max(0, (rpmNorm - 0.55) * 0.65), now, 0.05);

    // Tire friction
    const speedNorm = Math.min(1, Math.abs(speed) / maxSpeed);
    this.tireGain.gain.setTargetAtTime(speedNorm * 0.09, now, 0.06);
    this.tireFilter.frequency.setTargetAtTime(350 + speedNorm * 650, now, 0.06);

    // Drift screech
    const driftVol = isDrifting ? Math.min(0.24, 0.08 + slipRatio * 0.22) : 0;
    this.driftGain.gain.setTargetAtTime(driftVol, now, 0.04);

    // Rain
    this.rainGain.gain.setTargetAtTime(rainIntensity * 0.16, now, 0.15);
  }
}
