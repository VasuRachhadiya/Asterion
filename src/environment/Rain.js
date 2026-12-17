import * as THREE from 'three';

export class Rain {
  constructor(scene, maxDrops = 2200) {
    this.scene = scene;
    this.maxDrops = maxDrops;
    this.activeDrops = 1200;
    this.intensity = 0.65;
    this.boxSize = 85;
    this.height = 38;

    const positions = new Float32Array(maxDrops * 2 * 3);
    this.velocities = new Float32Array(maxDrops);

    for (let i = 0; i < maxDrops; i++) {
      const x = (Math.random() - 0.5) * this.boxSize;
      const y = Math.random() * this.height;
      const z = (Math.random() - 0.5) * this.boxSize;
      const len = 0.9 + Math.random() * 0.7;

      const idx = i * 6;
      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;
      positions[idx + 3] = x - 0.12;
      positions[idx + 4] = y - len;
      positions[idx + 5] = z + 0.08;

      this.velocities[i] = 28 + Math.random() * 14;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setDrawRange(0, this.activeDrops * 2);

    this.material = new THREE.LineBasicMaterial({
      color: 0x99d6ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });

    this.mesh = new THREE.LineSegments(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  setIntensity(intensity, qualityMultiplier = 1.0) {
    this.intensity = intensity;
    this.mesh.visible = intensity > 0.02;
    this.activeDrops = Math.floor(this.maxDrops * intensity * qualityMultiplier);
    this.geometry.setDrawRange(0, this.activeDrops * 2);
    this.material.opacity = 0.22 + intensity * 0.35;
  }

  update(dt, centerX, centerZ) {
    if (!this.mesh.visible || this.activeDrops === 0) return;

    this.mesh.position.set(centerX, 0, centerZ);
    const pos = this.geometry.attributes.position;
    const arr = pos.array;
    const h = this.height;
    const half = this.boxSize * 0.5;

    for (let i = 0; i < this.activeDrops; i++) {
      const idx = i * 6;
      const dy = this.velocities[i] * dt;
      arr[idx + 1] -= dy;
      arr[idx + 4] -= dy;

      if (arr[idx + 4] < 0) {
        const x = (Math.random() - 0.5) * this.boxSize;
        const z = (Math.random() - 0.5) * this.boxSize;
        const y = h + Math.random() * 4;
        const len = 0.9 + Math.random() * 0.7;
        arr[idx] = x;
        arr[idx + 1] = y;
        arr[idx + 2] = z;
        arr[idx + 3] = x - 0.12;
        arr[idx + 4] = y - len;
        arr[idx + 5] = z + 0.08;
      }
      // Keep within box
      if (arr[idx] < -half) arr[idx] += this.boxSize;
    }
    pos.needsUpdate = true;
  }
}
