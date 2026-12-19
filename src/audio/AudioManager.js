import { SoundGenerator } from './SoundGenerator.js';

export class AudioManager {
  constructor() {
    this.generator = new SoundGenerator();
    this.masterVolume = 0.65;
    this.muted = false;

    const unlock = () => {
      this.generator.init();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  setVolume(val) {
    this.masterVolume = Math.max(0, Math.min(1, val));
  }

  setMuted(muted) {
    this.muted = muted;
  }

  update(dt, car, rainIntensity, trafficVehicles) {
    if (!this.generator.initialized) return;

    const p = car.physics;
    if (p.justShifted) this.generator.triggerShiftPop(car.spec.style === 'drift');
    if (p.justNearMissed) this.generator.triggerNearMissChime();
    if (p.justLanded > 0.25) this.generator.triggerLanding(p.justLanded);
    if (p.justSplashed) this.generator.triggerSplash();
    if (p.justCollided > 0.35) this.generator.triggerCollision(p.justCollided);

    if (Math.abs(p.speed) > 14 && trafficVehicles) {
      for (let i = 0; i < trafficVehicles.length; i++) {
        const t = trafficVehicles[i];
        if (!t.visible) continue;
        const dx = t.x - p.x;
        const dz = t.z - p.z;
        if (dx * dx + dz * dz < 64) {
          this.generator.triggerTrafficWhoosh(Math.min(1, Math.abs(p.speed) / 45));
          break;
        }
      }
    }

    this.generator.update(dt, {
      rpm: p.rpm,
      maxSpeed: car.spec.maxSpeed,
      speed: p.speed,
      slipRatio: p.slipRatio,
      isDrifting: p.isDrifting,
      isBoosting: p.isBoosting,
      carStyle: car.spec.style,
      rainIntensity,
      masterVolume: this.masterVolume,
      muted: this.muted
    });
  }
}
