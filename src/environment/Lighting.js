import * as THREE from 'three';

export class Lighting {
  constructor(scene) {
    this.scene = scene;
    this.time = 0;
    this.isBasic = false;

    // Hemisphere ambient
    this.hemiLight = new THREE.HemisphereLight(0x3a6ea5, 0x0b0f18, 0.75);
    this.scene.add(this.hemiLight);

    // Main directional moon/sky light (follows player for crisp local shadows)
    this.dirLight = new THREE.DirectionalLight(0x9ec5ff, 1.15);
    this.dirLight.position.set(45, 75, 35);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 10;
    this.dirLight.shadow.camera.far = 160;
    const d = 42;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0008;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // 3 pooled dynamic neon accent lights that leapfrog with the player
    this.neonLights = [
      new THREE.PointLight(0x00e5ff, 14, 38, 1.6),
      new THREE.PointLight(0xff2a85, 14, 38, 1.6),
      new THREE.PointLight(0xff9500, 10, 34, 1.6)
    ];
    this.neonLights.forEach((l) => this.scene.add(l));

    // Procedural Sky Dome with animated clouds & atmospheric cycle
    this.skyUniforms = {
      uTime: { value: 0 },
      uNightFactor: { value: 0.85 },
      uCloudDensity: { value: 0.65 }
    };

    const skyGeo = new THREE.SphereGeometry(1250, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        uniform float uTime;
        uniform float uNightFactor;
        uniform float uCloudDensity;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 horizonNight = vec3(0.04, 0.08, 0.16);
          vec3 zenithNight = vec3(0.01, 0.02, 0.05);
          vec3 horizonDusk = vec3(0.18, 0.12, 0.28);
          vec3 zenithDusk = vec3(0.05, 0.07, 0.16);

          vec3 col = mix(
            mix(horizonDusk, zenithDusk, pow(h, 0.65)),
            mix(horizonNight, zenithNight, pow(h, 0.65)),
            uNightFactor
          );

          // Moving cloud layer
          if (vDir.y > 0.03) {
            vec2 uv = vDir.xz / (vDir.y + 0.18) * 1.4 + vec2(uTime * 0.015, uTime * 0.008);
            float c = noise(uv) * 0.6 + noise(uv * 2.3) * 0.4;
            float cloud = smoothstep(0.45, 0.85, c) * uCloudDensity * smoothstep(0.03, 0.25, vDir.y);
            vec3 cloudCol = mix(vec3(0.12, 0.18, 0.28), vec3(0.06, 0.12, 0.22), uNightFactor);
            col = mix(col, cloudCol, cloud * 0.75);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);
  }

  setShadowQuality(quality) {
    if (quality === 'low') {
      this.dirLight.castShadow = false;
    } else {
      this.dirLight.castShadow = true;
      const size = quality === 'high' ? 1536 : 1024;
      if (this.dirLight.shadow.mapSize.x !== size) {
        this.dirLight.shadow.mapSize.set(size, size);
        if (this.dirLight.shadow.map) {
          this.dirLight.shadow.map.dispose();
          this.dirLight.shadow.map = null;
        }
      }
    }
  }

  setComparisonMode(isBasic) {
    this.isBasic = isBasic;
    if (isBasic) {
      this.hemiLight.intensity = 1.25;
      this.dirLight.intensity = 0.9;
      this.neonLights.forEach((l) => { l.intensity = 0; });
      this.skyUniforms.uCloudDensity.value = 0.1;
    } else {
      this.hemiLight.intensity = 0.75;
      this.dirLight.intensity = 1.15;
      this.neonLights[0].intensity = 14;
      this.neonLights[1].intensity = 14;
      this.neonLights[2].intensity = 10;
      this.skyUniforms.uCloudDensity.value = 0.65;
    }
  }

  update(dt, time, playerX, playerZ) {
    this.time = time;
    this.skyUniforms.uTime.value = time;
    // Gentle atmospheric dusk/night breathing cycle
    this.skyUniforms.uNightFactor.value = 0.78 + 0.22 * Math.sin(time * 0.03);

    this.skyDome.position.set(playerX, 0, playerZ);
    this.dirLight.position.set(playerX + 45, 75, playerZ + 35);
    this.dirLight.target.position.set(playerX, 0, playerZ);

    // Snap pooled neon lights to nearby street corners around player
    const gx = Math.round(playerX / 48) * 48;
    const gz = Math.round(playerZ / 48) * 48;
    this.neonLights[0].position.set(gx + 16, 6, gz + 16);
    this.neonLights[1].position.set(gx - 16, 6, gz - 16);
    this.neonLights[2].position.set(gx + 16, 6, gz - 16);
  }
}
