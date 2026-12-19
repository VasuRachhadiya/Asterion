import * as THREE from 'three';

/**
 * Generates lightweight procedural PMREM environment maps once at startup
 * so metallic cars, alloy wheels, glass, and wet asphalt reflect vibrant
 * neon skyscrapers & sky gradients at ZERO per-frame GPU cost.
 */
function buildProceduralEnvMap(renderer, isDusk = false) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isDusk ? 0x1a1428 : 0x060b16);

  // Soft overhead sky hemisphere panel
  const skyGeo = new THREE.SphereGeometry(50, 16, 10);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTop: { value: new THREE.Color(isDusk ? 0x1d2d5c : 0x081326) },
      uMid: { value: new THREE.Color(isDusk ? 0xd96045 : 0x122645) },
      uBot: { value: new THREE.Color(0x05070d) }
    },
    vertexShader: `
      varying vec3 vP;
      void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      varying vec3 vP;
      uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBot;
      void main() {
        vec3 c = vP.y >= 0.0 ? mix(uMid, uTop, pow(vP.y, 0.55)) : mix(uMid * 0.4, uBot, pow(-vP.y, 0.5));
        gl_FragColor = vec4(c, 1.0);
      }
    `
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Neon skyline light strips & warm street-lamp bands that carve gorgeous car-body reflections
  const palette = isDusk
    ? [0xff9e64, 0xff5ca8, 0x62d2ff, 0xffd27d, 0xffffff]
    : [0x00e5ff, 0xff2a85, 0x38bdf8, 0xffb703, 0xa855f7, 0xebf8ff];

  const stripGeo = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2;
    const radius = 20 + (i % 3) * 5;
    const isBand = i % 3 === 0;
    const mat = new THREE.MeshBasicMaterial({
      color: palette[i % palette.length]
    });
    const m = new THREE.Mesh(stripGeo, mat);
    if (isBand) {
      m.scale.set(10, 0.7, 0.7);
      m.position.set(Math.cos(angle) * radius, 5.5 + (i % 2) * 3.5, Math.sin(angle) * radius);
      m.lookAt(0, m.position.y, 0);
    } else {
      const h = 6 + (i % 5) * 3;
      m.scale.set(1.8, h, 1.8);
      m.position.set(Math.cos(angle) * radius, h * 0.4 - 2, Math.sin(angle) * radius);
    }
    envScene.add(m);
  }

  // Bright overhead softbox light strips (simulates highway overhead street lamps!)
  for (let i = 0; i < 6; i++) {
    const lamp = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 16),
      new THREE.MeshBasicMaterial({ color: isDusk ? 0xffe4c4 : 0xdbf4ff, side: THREE.DoubleSide })
    );
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set((i - 2.5) * 8, 22, 0);
    envScene.add(lamp);
  }

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}

export class Lighting {
  constructor(scene, renderer = null) {
    this.scene = scene;
    this.renderer = renderer;
    this.time = 0;
    this.isBasic = false;
    this.currentPreset = 'moderate';
    this.onThunder = null;

    // Lightning state for Heavy Storm
    this.lightningTimer = 7.0;
    this.lightningFlash = 0;

    // Procedural PMREM environment maps (huge visual leap for zero FPS cost!)
    this.nightEnv = null;
    this.duskEnv = null;
    if (renderer) {
      this.nightEnv = buildProceduralEnvMap(renderer, false);
      this.duskEnv = buildProceduralEnvMap(renderer, true);
      this.scene.environment = this.nightEnv;
      this.scene.environmentIntensity = 1.15;
    }

    // Hemisphere ambient
    this.hemiLight = new THREE.HemisphereLight(0x4a7fb8, 0x0e1422, 0.9);
    this.scene.add(this.hemiLight);

    // Main directional key/moon light
    this.dirLight = new THREE.DirectionalLight(0xa8ceff, 1.45);
    this.dirLight.position.set(45, 75, 35);
    this.dirLight.castShadow = false;
    this.dirLight.shadow.mapSize.set(512, 512);
    this.dirLight.shadow.camera.near = 10;
    this.dirLight.shadow.camera.far = 140;
    const d = 36;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0008;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // 3 pooled dynamic neon accent lights around the player car for real-time wet paint reflections
    this.neonLights = [
      new THREE.PointLight(0x00e5ff, 20, 44, 1.5),
      new THREE.PointLight(0xff2a85, 18, 42, 1.5),
      new THREE.PointLight(0xffa726, 14, 38, 1.5)
    ];
    this.neonLights.forEach((l) => this.scene.add(l));

    // Procedural Sky Dome with layered clouds, horizon neon glow, stars & dusk sun
    this.skyUniforms = {
      uTime: { value: 0 },
      uNightFactor: { value: 0.9 },
      uCloudDensity: { value: 0.7 },
      uLightning: { value: 0.0 }
    };

    const skyGeo = new THREE.SphereGeometry(430, 24, 14);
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
        uniform float uLightning;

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
          vec3 horizonNight = vec3(0.04, 0.10, 0.22);
          vec3 zenithNight = vec3(0.01, 0.02, 0.06);
          vec3 horizonDusk = vec3(0.75, 0.26, 0.32);
          vec3 zenithDusk = vec3(0.09, 0.10, 0.28);

          vec3 col = mix(
            mix(horizonDusk, zenithDusk, pow(h, 0.52)),
            mix(horizonNight, zenithNight, pow(h, 0.62)),
            uNightFactor
          );

          // City neon light-pollution horizon band
          float band = pow(1.0 - h, 5.0);
          col += mix(vec3(0.45, 0.16, 0.28), vec3(0.05, 0.20, 0.36), uNightFactor) * band * 0.65;

          // Subtle stars on clearer nights
          if (vDir.y > 0.12 && uCloudDensity < 0.5) {
            vec2 sUv = floor(vDir.xz / (vDir.y + 0.15) * 140.0);
            float st = step(0.9965, hash(sUv)) * smoothstep(0.12, 0.5, vDir.y) * (1.0 - uCloudDensity * 1.8);
            col += vec3(0.85, 0.92, 1.0) * st * uNightFactor;
          }

          // Low sunset/dusk sun disc
          if (uNightFactor < 0.6) {
            vec3 sunDir = normalize(vec3(-0.75, 0.14, -0.58));
            float sunDot = max(0.0, dot(vDir, sunDir));
            col += vec3(1.0, 0.58, 0.26) * pow(sunDot, 12.0) * (1.0 - uNightFactor) * 0.9;
            col += vec3(1.0, 0.88, 0.7) * smoothstep(0.9985, 0.9996, sunDot) * (1.0 - uNightFactor) * 1.4;
          }

          // Multi-layer drifting storm clouds lit from below by city neon
          if (vDir.y > 0.02) {
            vec2 uv = vDir.xz / (vDir.y + 0.16) * 1.55 + vec2(uTime * 0.018, uTime * 0.010);
            float c = noise(uv) * 0.58 + noise(uv * 2.4 + 3.1) * 0.42;
            float cloud = smoothstep(0.38, 0.84, c) * uCloudDensity * smoothstep(0.02, 0.22, vDir.y);
            vec3 cloudCol = mix(vec3(0.36, 0.22, 0.34), vec3(0.08, 0.15, 0.28), uNightFactor);
            cloudCol += vec3(0.55, 0.75, 1.0) * uLightning * 1.8;
            col = mix(col, cloudCol, cloud * 0.82);
          }

          col += vec3(0.45, 0.65, 1.0) * uLightning * 0.55;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);
  }

  applyWeatherPreset(presetId) {
    this.currentPreset = presetId;
    if (this.isBasic) return;

    const isDusk = presetId === 'dusk';
    if (this.renderer) {
      this.scene.environment = isDusk ? this.duskEnv : this.nightEnv;
      this.scene.environmentIntensity = isDusk ? 1.25 : 1.15;
    }

    if (isDusk) {
      this.hemiLight.color.setHex(0xff9b7a);
      this.hemiLight.groundColor.setHex(0x1f1930);
      this.hemiLight.intensity = 1.05;
      this.dirLight.color.setHex(0xffaa6e);
      this.dirLight.intensity = 1.7;
      this.skyUniforms.uCloudDensity.value = 0.42;
    } else if (presetId === 'heavy') {
      this.hemiLight.color.setHex(0x2a4f7c);
      this.hemiLight.groundColor.setHex(0x090e18);
      this.hemiLight.intensity = 0.72;
      this.dirLight.color.setHex(0x88b4f0);
      this.dirLight.intensity = 1.1;
      this.skyUniforms.uCloudDensity.value = 0.92;
    } else if (presetId === 'clear') {
      this.hemiLight.color.setHex(0x467cb5);
      this.hemiLight.groundColor.setHex(0x0d1422);
      this.hemiLight.intensity = 0.92;
      this.dirLight.color.setHex(0xb5d6ff);
      this.dirLight.intensity = 1.45;
      this.skyUniforms.uCloudDensity.value = 0.18;
    } else {
      this.hemiLight.color.setHex(0x447ab5);
      this.hemiLight.groundColor.setHex(0x0d1320);
      this.hemiLight.intensity = 0.88;
      this.dirLight.color.setHex(0xa2caff);
      this.dirLight.intensity = 1.38;
      this.skyUniforms.uCloudDensity.value = 0.68;
    }
  }

  setShadowQuality(quality) {
    this.dirLight.castShadow = quality === 'high';
  }

  setComparisonMode(isBasic) {
    this.isBasic = isBasic;
    if (isBasic) {
      if (this.renderer) this.scene.environment = null;
      this.hemiLight.intensity = 1.25;
      this.dirLight.color.setHex(0xffffff);
      this.dirLight.intensity = 0.9;
      this.neonLights.forEach((l) => { l.intensity = 0; });
      this.skyUniforms.uCloudDensity.value = 0.08;
      this.skyUniforms.uNightFactor.value = 0.9;
      this.lightningFlash = 0;
    } else {
      this.neonLights[0].intensity = 20;
      this.neonLights[1].intensity = 18;
      this.neonLights[2].intensity = 14;
      this.applyWeatherPreset(this.currentPreset);
    }
  }

  update(dt, time, playerX, playerZ) {
    this.time = time;
    this.skyUniforms.uTime.value = time;

    const targetNight = this.currentPreset === 'dusk' ? 0.12 : 0.88 + 0.10 * Math.sin(time * 0.025);
    this.skyUniforms.uNightFactor.value += (targetNight - this.skyUniforms.uNightFactor.value) * Math.min(1, dt * 1.5);

    // Occasional distant lightning flash during Heavy Storm
    if (!this.isBasic && this.currentPreset === 'heavy') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer = 6.5 + Math.random() * 8.0;
        this.onThunder?.();
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.4);
    this.skyUniforms.uLightning.value = this.lightningFlash;
    if (!this.isBasic && this.lightningFlash > 0.05) {
      this.hemiLight.intensity = 0.72 + this.lightningFlash * 1.6;
    }

    this.skyDome.position.set(playerX, 0, playerZ);
    this.dirLight.position.set(playerX + 45, 75, playerZ + 35);
    this.dirLight.target.position.set(playerX, 0, playerZ);

    // Leapfrog dynamic neon accent lights around the player for crisp car-body reflections
    const gx = Math.round(playerX / 48) * 48;
    const gz = Math.round(playerZ / 48) * 48;
    this.neonLights[0].position.set(gx + 16, 6.5, gz + 16);
    this.neonLights[1].position.set(gx - 16, 6.5, gz - 16);
    this.neonLights[2].position.set(gx + 16, 6.5, gz - 16);
  }
}
