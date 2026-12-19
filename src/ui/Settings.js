export const GRAPHICS_PRESETS = {
  low: {
    label: 'Low (Max FPS)',
    pixelRatio: 0.78,
    trafficCount: 18,
    pedestrianCount: 28,
    headlights: false
  },
  medium: {
    label: 'Medium (60 FPS Balanced)',
    pixelRatio: 0.92,
    trafficCount: 34,
    pedestrianCount: 54,
    headlights: true
  },
  high: {
    label: 'High (Visual)',
    pixelRatio: 1.15,
    trafficCount: 52,
    pedestrianCount: 84,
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
