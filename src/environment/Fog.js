import * as THREE from 'three';

export class Fog {
  constructor(scene) {
    this.scene = scene;
    this.fog = new THREE.FogExp2(0x0a1020, 0.0034);
    this.scene.fog = this.fog;
    this.targetDensity = 0.0034;
    this.targetColor = new THREE.Color(0x0a1020);
  }

  setPreset(preset, isBasic = false) {
    if (isBasic) {
      this.targetDensity = 0.0007;
      this.targetColor.setHex(0x222834);
      return;
    }
    switch (preset) {
      case 'clear':
        this.targetDensity = 0.0019;
        this.targetColor.setHex(0x080e1d);
        break;
      case 'dusk':
        this.targetDensity = 0.0024;
        this.targetColor.setHex(0x2a1830);
        break;
      case 'light':
        this.targetDensity = 0.0031;
        this.targetColor.setHex(0x0b1224);
        break;
      case 'heavy':
        this.targetDensity = 0.0056;
        this.targetColor.setHex(0x09111f);
        break;
      case 'moderate':
      default:
        this.targetDensity = 0.0038;
        this.targetColor.setHex(0x0a1122);
        break;
    }
  }

  update(dt) {
    const k = Math.min(1, dt * 2.5);
    this.fog.density += (this.targetDensity - this.fog.density) * k;
    this.fog.color.lerp(this.targetColor, k);
    if (this.scene.background && this.scene.background.isColor) {
      this.scene.background.lerp(this.targetColor, k);
    }
  }
}
