import * as THREE from 'three';

export class Fog {
  constructor(scene) {
    this.scene = scene;
    this.fog = new THREE.FogExp2(0x090d18, 0.0042);
    this.scene.fog = this.fog;
    this.targetDensity = 0.0042;
    this.targetColor = new THREE.Color(0x090d18);
  }

  setPreset(preset, isBasic = false) {
    if (isBasic) {
      this.targetDensity = 0.0008;
      this.targetColor.setHex(0x1f2430);
      return;
    }
    switch (preset) {
      case 'clear':
        this.targetDensity = 0.0022;
        this.targetColor.setHex(0x080d1a);
        break;
      case 'light':
        this.targetDensity = 0.0036;
        this.targetColor.setHex(0x090e1c);
        break;
      case 'heavy':
        this.targetDensity = 0.0072;
        this.targetColor.setHex(0x0a101d);
        break;
      case 'moderate':
      default:
        this.targetDensity = 0.0048;
        this.targetColor.setHex(0x090f1d);
        break;
    }
  }

  update(dt) {
    this.fog.density += (this.targetDensity - this.fog.density) * Math.min(1, dt * 2.5);
    this.fog.color.lerp(this.targetColor, Math.min(1, dt * 2.5));
  }
}
