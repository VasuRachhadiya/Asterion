import * as THREE from 'three';

export class Rain {
  constructor(scene, maxDrops = 3200) {
    this.scene = scene;
    this.maxDrops = maxDrops;
    this.activeDrops = 2000;
    this.intensity = 0.65;

    const boxW = 72;
    const boxH = 34;

    const positions = new Float32Array(maxDrops * 2 * 3);
    const phases = new Float32Array(maxDrops * 2);
    const ends = new Float32Array(maxDrops * 2); // 0 = top of drop, 1 = bottom tail

    for (let i = 0; i < maxDrops; i++) {
      const x = (Math.random() - 0.5) * boxW;
      const y = Math.random() * boxH;
      const z = (Math.random() - 0.5) * boxW;
      const phase = Math.random();

      const idx = i * 6;
      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;

      positions[idx + 3] = x;
      positions[idx + 4] = y;
      positions[idx + 5] = z;

      phases[i * 2] = phase;
      phases[i * 2 + 1] = phase;
      ends[i * 2] = 0.0;
      ends[i * 2 + 1] = 1.0;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.geometry.setAttribute('aEnd', new THREE.BufferAttribute(ends, 1));
    this.geometry.setDrawRange(0, this.activeDrops * 2);

    this.uniforms = {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector3() },
      uOpacity: { value: 0.48 },
      uSpeed: { value: 32.0 },
      uDropLen: { value: 1.55 },
      uBoxH: { value: boxH }
    };

    // 100% GPU-animated 3D rain streaks (zero per-frame CPU vertex updates!)
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute float aPhase;
        attribute float aEnd;
        uniform float uTime;
        uniform vec3 uCenter;
        uniform float uSpeed;
        uniform float uDropLen;
        uniform float uBoxH;
        varying float vEnd;

        void main() {
          vEnd = aEnd;
          vec3 p = position;
          float fall = mod(p.y - (uTime * uSpeed + aPhase * uBoxH), uBoxH);
          p.y = fall;
          // Slight wind slant
          p.x -= aEnd * 0.14;
          p.y -= aEnd * uDropLen;
          p.z += aEnd * 0.08;
          p.x += uCenter.x;
          p.z += uCenter.z;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying float vEnd;
        void main() {
          float alpha = uOpacity * (0.35 + 0.65 * vEnd);
          gl_FragColor = vec4(0.72, 0.88, 1.0, alpha);
        }
      `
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
    this.uniforms.uOpacity.value = 0.25 + intensity * 0.36;
    this.uniforms.uSpeed.value = 26.0 + intensity * 14.0;
    this.uniforms.uDropLen.value = 1.1 + intensity * 0.9;
  }

  update(dt, centerX, centerZ) {
    if (!this.mesh.visible) return;
    this.uniforms.uTime.value += dt;
    this.uniforms.uCenter.value.set(centerX, 0, centerZ);
  }
}
