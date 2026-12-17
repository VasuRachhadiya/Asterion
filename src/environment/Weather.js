import { Rain } from './Rain.js';
import { Fog } from './Fog.js';
import { Lighting } from './Lighting.js';

export const WEATHER_PRESETS = [
  { id: 'light', label: 'Light Rain', rain: 0.35, wetness: 0.55 },
  { id: 'moderate', label: 'Moderate Rain', rain: 0.65, wetness: 0.85 },
  { id: 'heavy', label: 'Heavy Rain', rain: 1.0, wetness: 1.0 },
  { id: 'clear', label: 'Clear Night', rain: 0.0, wetness: 0.25 }
];

export class Weather {
  constructor(scene, roads) {
    this.roads = roads;
    this.rain = new Rain(scene, 2200);
    this.fog = new Fog(scene);
    this.lighting = new Lighting(scene);

    this.currentPreset = 'moderate';
    this.qualityMultiplier = 1.0;
    this.isBasicComparison = false;
    this.applyPreset('moderate');
  }

  getPresetLabel() {
    const p = WEATHER_PRESETS.find((w) => w.id === this.currentPreset);
    return p ? p.label : 'Moderate Rain';
  }

  getRainIntensity() {
    const p = WEATHER_PRESETS.find((w) => w.id === this.currentPreset);
    return p ? p.rain : 0.65;
  }

  getParticleCount() {
    return this.rain.mesh.visible ? this.rain.activeDrops : 0;
  }

  setQualityPreset(quality) {
    this.qualityMultiplier = quality === 'low' ? 0.35 : quality === 'medium' ? 0.7 : 1.0;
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
    const p = WEATHER_PRESETS.find((w) => w.id === presetId) || WEATHER_PRESETS[1];
    this.fog.setPreset(p.id, this.isBasicComparison);
    if (!this.isBasicComparison) {
      this.rain.setIntensity(p.rain, this.qualityMultiplier);
      this.roads.setWetness(p.wetness);
    }
  }

  update(dt, time, playerX, playerZ) {
    this.fog.update(dt);
    this.rain.update(dt, playerX, playerZ);
    this.lighting.update(dt, time, playerX, playerZ);
  }
}
