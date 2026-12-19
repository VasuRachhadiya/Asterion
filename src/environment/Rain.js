import * as THREE from 'three';

/**
 * 100% GPU-animated 3D rain streaks + wet-asphalt splash rings.
 * Zero per-frame CPU vertex buffer updates for silky-smooth high FPS.
 */
export class Rain {
  constructor(scene, maxDrops = 3200) {
    this.scene = scene;
    this.maxDrops = maxDrops;
    this.activeDrops = 2000;
    this.intensity = 0.65;

    const boxW = 68;
    const boxH = 30;

    // 1. Speed-reactive 3D Rain Streaks
    const positions = new Float32Array(maxDrops * 2 * 3);
    const phases = new Float32Array(maxDrops * 2);
    const ends = new Float32Array(maxDrops * 2);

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
      uVel: { value: new THREE.Vector3() },
      uOpacity: { value: 0.48 },
      uSpeed: { value: 34.0 },
      uDropLen: { value: 1.55 },
      uBoxW: { value: boxW },
      uBoxH: { value: boxH }
    };

    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aPhase;
        attribute float aEnd;
        uniform float uTime;
        uniform vec3 uCenter;
        uniform vec3 uVel;
        uniform float uSpeed;
        uniform float uDropLen;
        uniform float uBoxW;
        uniform float uBoxH;
        varying float vEnd;
        varying float vDist;

        void main() {
          vEnd = aEnd;
          vec3 p = position;
          // Scroll rain smoothly inside a toroidal box centered on the player car
          float halfW = uBoxW * 0.5;
          p.x = mod(p.x - uCenter.x + halfW, uBoxW) - halfW + uCenter.x;
          p.z = mod(p.z - uCenter.z + halfW, uBoxW) - halfW + uCenter.z;
          p.y = mod(p.y - (uTime * uSpeed + aPhase * uBoxH), uBoxH);

          // Wind + car-velocity streaking for intense Forza/NFS high-speed rain feel
          vec3 slant = vec3(-0.18, -uDropLen, 0.08) - uVel * 0.022;
          p += slant * aEnd;

          vec3 rel = p - uCenter;
          vDist = length(rel.xz) / halfW;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying float vEnd;
        varying float vDist;
        void main() {
          float fade = smoothstep(1.0, 0.25, vDist);
          float alpha = uOpacity * fade * (0.28 + 0.72 * vEnd);
          gl_FragColor = vec4(0.68, 0.86, 1.0, alpha);
        }
      `
    });

    this.mesh = new THREE.LineSegments(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);

    // 2. GPU-animated Wet Ground Raindrop Splash Rings (single draw call via InstancedBufferGeometry)
    this._buildSplashes(boxW * 0.65);
  }

  _buildSplashes(span) {
    const count = 90;
    const baseRing = new THREE.RingGeometry(0.18, 0.26, 12);
    baseRing.rotateX(-Math.PI / 2);

    const geo = new THREE.InstancedBufferGeometry();
    geo.index = baseRing.index;
    geo.attributes.position = baseRing.attributes.position;
    geo.attributes.uv = baseRing.attributes.uv;

    const offsets = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      offsets[i * 3] = (Math.random() - 0.5) * span;
      offsets[i * 3 + 1] = 0.06;
      offsets[i * 3 + 2] = (Math.random() - 0.5) * span;
      seeds[i] = Math.random();
    }
    geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    geo.instanceCount = count;

    this.splashUniforms = {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector3() },
      uSpan: { value: span },
      uOpacity: { value: 0.28 }
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.splashUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 aOffset;
        attribute float aSeed;
        uniform float uTime;
        uniform vec3 uCenter;
        uniform float uSpan;
        varying float vLife;

        void main() {
          float life = fract(uTime * 1.45 + aSeed * 7.31);
          vLife = life;
          float scale = 0.4 + life * 2.2;
          vec3 p = position * scale;
          float halfS = uSpan * 0.5;
          float wx = mod(aOffset.x - uCenter.x + halfS, uSpan) - halfS + uCenter.x;
          float wz = mod(aOffset.z - uCenter.z + halfS, uSpan) - halfS + uCenter.z;
          p.x += wx;
          p.y += 0.055;
          p.z += wz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying float vLife;
        void main() {
          float alpha = (1.0 - vLife) * (1.0 - vLife) * uOpacity;
          gl_FragColor = vec4(0.65, 0.88, 1.0, alpha);
        }
      `
    });

    this.splashMesh = new THREE.Mesh(geo, mat);
    this.splashMesh.frustumCulled = false;
    this.scene.add(this.splashMesh);
  }

  setIntensity(intensity, qualityMultiplier = 1.0) {
    this.intensity = intensity;
    const vis = intensity > 0.02;
    this.mesh.visible = vis;
    this.splashMesh.visible = vis && qualityMultiplier > 0.4;
    this.activeDrops = Math.floor(this.maxDrops * intensity * qualityMultiplier);
    this.geometry.setDrawRange(0, this.activeDrops * 2);
    this.uniforms.uOpacity.value = 0.24 + intensity * 0.34;
    this.uniforms.uSpeed.value = 28.0 + intensity * 14.0;
    this.uniforms.uDropLen.value = 1.15 + intensity * 0.95;
    this.splashUniforms.uOpacity.value = 0.14 + intensity * 0.22;
  }

  update(dt, centerX, centerZ, vx = 0, vz = 0) {
    if (!this.mesh.visible) return;
    this.uniforms.uTime.value += dt;
    this.uniforms.uCenter.value.set(centerX, 0, centerZ);
    this.uniforms.uVel.value.set(vx, 0, vz);
    this.splashUniforms.uTime.value += dt;
    this.splashUniforms.uCenter.value.set(centerX, 0, centerZ);
  }
}
