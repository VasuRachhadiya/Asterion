import { Rain } from './Rain.js';
import { Fog } from './Fog.js';
import { Lighting } from './Lighting.js';

export const WEATHER_PRESETS = [
  { id: 'moderate', label: 'Neon Rain', rain: 0.65, wetness: 0.88, gripMul: 0.94 },
  { id: 'heavy', label: 'Midnight Storm', rain: 1.0, wetness: 1.0, gripMul: 0.86 },
  { id: 'light', label: 'Drizzle Mist', rain: 0.35, wetness: 0.58, gripMul: 0.97 },
  { id: 'dusk', label: 'Sunset Horizon', rain: 0.0, wetness: 0.35, gripMul: 1.02 },
  { id: 'clear', label: 'Clear Night', rain: 0.0, wetness: 0.22, gripMul: 1.0 }
];

export class Weather {
  constructor(scene, roads, renderer = null) {
    this.roads = roads;
    this.rain = new Rain(scene, 2200);
    this.fog = new Fog(scene);
    this.lighting = new Lighting(scene, renderer);

    this.currentPreset = 'moderate';
    this.qualityMultiplier = 1.0;
    this.isBasicComparison = false;
    this.applyPreset('moderate');
  }

  getPresetLabel() {
    const p = WEATHER_PRESETS.find((w) => w.id === this.currentPreset);
    return p ? p.label : 'Neon Rain';
  }

  getRainIntensity() {
    const p = WEATHER_PRESETS.find((w) => w.id === this.currentPreset);
    return p ? p.rain : 0.65;
  }

  getSurfaceGripMultiplier() {
    const p = WEATHER_PRESETS.find((w) => w.id === this.currentPreset);
    return p ? p.gripMul : 1.0;
  }

  getParticleCount() {
    return this.rain.mesh.visible ? this.rain.activeDrops : 0;
  }

  setQualityPreset(quality) {
    this.qualityMultiplier = quality === 'low' ? 0.38 : quality === 'medium' ? 0.72 : 1.0;
    this.lighting.setShadowQuality(quality);
    this.applyPreset(this.currentPreset);
  }

  setComparisonMode(isBasic) {
    this.isBasicComparison = isBasic;
    this.lighting.setComparisonMode(isBasic);
    this.roads.setComparisonMode(isBasic);
    this.fog.setPreset(this.currentPreset, isBasic);
    if (isBasic) {
      this.rain.setIntensity(0, 0);
    } else {
      this.applyPreset(this.currentPreset);
    }
  }

  cyclePreset() {
    const idx = WEATHER_PRESETS.findIndex((w) => w.id === this.currentPreset);
    const next = WEATHER_PRESETS[(idx + 1) % WEATHER_PRESETS.length];
    this.applyPreset(next.id);
    return next;
  }

  applyPreset(presetId) {
    this.currentPreset = presetId;
    const p = WEATHER_PRESETS.find((w) => w.id === presetId) || WEATHER_PRESETS[0];
    this.fog.setPreset(p.id, this.isBasicComparison);
    this.lighting.applyWeatherPreset(p.id);
    if (!this.isBasicComparison) {
      this.rain.setIntensity(p.rain, this.qualityMultiplier);
      this.roads.setWetness(p.wetness);
      this.roads.setRainIntensity?.(p.rain);
    }
  }

  update(dt, time, playerX, playerZ, vx = 0, vz = 0) {
    this.fog.update(dt);
    this.rain.update(dt, playerX, centerZSafe(playerZ), vx, vz);
    this.lighting.update(dt, time, playerX, playerZ);
  }
}

function centerZSafe(z) {
  return Number.isFinite(z) ? z : 0;
}
