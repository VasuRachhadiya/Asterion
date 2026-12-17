export const GRAPHICS_PRESETS = {
  low: {
    label: 'Low (Integrated GPU)',
    pixelRatio: 0.85,
    trafficCount: 10,
    pedestrianCount: 14,
    headlights: false
  },
  medium: {
    label: 'Medium (Balanced)',
    pixelRatio: 1.0,
    trafficCount: 18,
    pedestrianCount: 24,
    headlights: true
  },
  high: {
    label: 'High (Visual)',
    pixelRatio: 1.35,
    trafficCount: 26,
    pedestrianCount: 36,
    headlights: true
  }
};

export class Settings {
  constructor() {
    this.carId = 'asterion-apex';
    this.paintColor = 0x00b8ff;
    this.weather = 'moderate';
    this.graphics = 'medium';
    this.dynamicResolution = true;
    this.volume = 0.65;
    this.muted = false;
    this.mode = 'free-roam'; // free-roam | time-trial | drift-challenge | tour
    this.comparisonBasic = false;
    this.showPerfPanel = true;
    this.showMiniMap = true;
    this.touchControls = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }
}
