import * as THREE from 'three';
import {
  WORLD_HALF_SIZE,
  MAJOR_ROADS,
  MINOR_ROADS_X,
  MINOR_ROADS_Z,
  CANAL_Z,
  CANAL_HALF_WIDTH,
  BRIDGE_HALF_LENGTH,
  BRIDGE_MAX_HEIGHT
} from './CityLayout.js';

export class Roads {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'RoadsAndWater';
    this.uniforms = {
      uTime: { value: 0 },
      uWetness: { value: 0.85 },
      uEnhanced: { value: 1.0 }
    };
    this.waterfallStrips = [];
    this.roadMaterial = this._createWetRoadMaterial();
    this.basicRoadMaterial = new THREE.MeshLambertMaterial({ color: 0x26282e });
    this.roadMeshes = [];
    this._build();
    this.scene.add(this.group);
  }

  _createWetRoadMaterial() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x161920,
      roughness: 0.28,
      metalness: 0.15
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.uniforms.uTime;
      shader.uniforms.uWetness = this.uniforms.uWetness;
      shader.uniforms.uEnhanced = this.uniforms.uEnhanced;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vWorldPos;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vWorldPos;
           uniform float uTime;
           uniform float uWetness;
           uniform float uEnhanced;

           float hash21(vec2 p) {
             p = fract(p * vec2(123.34, 456.21));
             p += dot(p, p + 45.32);
             return fract(p.x * p.y);
           }

           float noise2D(vec2 p) {
             vec2 i = floor(p);
             vec2 f = fract(p);
             f = f * f * (3.0 - 2.0 * f);
             float a = hash21(i);
             float b = hash21(i + vec2(1.0, 0.0));
             float c = hash21(i + vec2(0.0, 1.0));
             float d = hash21(i + vec2(1.0, 1.0));
             return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
           }`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           float puddle = noise2D(vWorldPos.xz * 0.08) * 0.65 + noise2D(vWorldPos.xz * 0.23) * 0.35;
           float puddleMask = smoothstep(0.45, 0.72, puddle) * uWetness * uEnhanced;
           roughnessFactor = mix(0.75, 0.06, puddleMask);`
        )
        .replace(
          '#include <dithering_fragment>',
          `if (uEnhanced > 0.5) {
             float ripple = sin(vWorldPos.x * 3.5 + uTime * 4.0) * cos(vWorldPos.z * 3.5 - uTime * 3.2);
             float pMask = smoothstep(0.48, 0.76, noise2D(vWorldPos.xz * 0.08) * 0.65 + noise2D(vWorldPos.xz * 0.23) * 0.35) * uWetness;
             // Analytical neon & street-lamp wet reflection streaks
             vec3 neonCyan = vec3(0.0, 0.75, 1.0);
             vec3 neonMag = vec3(1.0, 0.12, 0.52);
             vec3 neonAmber = vec3(1.0, 0.55, 0.12);
             float bandX = pow(max(0.0, cos(vWorldPos.x * 0.042)), 10.0);
             float bandZ = pow(max(0.0, cos(vWorldPos.z * 0.042)), 10.0);
             vec3 refl = (neonCyan * bandX + neonMag * bandZ + neonAmber * 0.25 * bandX * bandZ);
             gl_FragColor.rgb += refl * pMask * (0.28 + 0.08 * ripple);
           }
           #include <dithering_fragment>`
        );
    };
    return mat;
  }

  _build() {
    const size = WORLD_HALF_SIZE * 2;

    // Ground base slab
    const groundGeo = new THREE.PlaneGeometry(size + 200, size + 200);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0e1118,
      roughness: 0.9,
      metalness: 0.05
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.08;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Major Avenues (16m wide)
    const majorRoadGeoNS = new THREE.PlaneGeometry(16, size);
    majorRoadGeoNS.rotateX(-Math.PI / 2);
    for (const x of MAJOR_ROADS) {
      const m = new THREE.Mesh(majorRoadGeoNS, this.roadMaterial);
      m.position.set(x, 0.01, 0);
      m.receiveShadow = true;
      this.group.add(m);
      this.roadMeshes.push(m);
    }

    const majorRoadGeoEW = new THREE.PlaneGeometry(size, 16);
    majorRoadGeoEW.rotateX(-Math.PI / 2);
    for (const z of MAJOR_ROADS) {
      const m = new THREE.Mesh(majorRoadGeoEW, this.roadMaterial);
      m.position.set(0, 0.012, z);
      m.receiveShadow = true;
      this.group.add(m);
      this.roadMeshes.push(m);
    }

    // Minor Streets (10m wide)
    const minorRoadGeoNS = new THREE.PlaneGeometry(10, size);
    minorRoadGeoNS.rotateX(-Math.PI / 2);
    for (const x of MINOR_ROADS_X) {
      const m = new THREE.Mesh(minorRoadGeoNS, this.roadMaterial);
      m.position.set(x, 0.008, 0);
      m.receiveShadow = true;
      this.group.add(m);
      this.roadMeshes.push(m);
    }

    const minorRoadGeoEW = new THREE.PlaneGeometry(size, 10);
    minorRoadGeoEW.rotateX(-Math.PI / 2);
    for (const z of MINOR_ROADS_Z) {
      const m = new THREE.Mesh(minorRoadGeoEW, this.roadMaterial);
      m.position.set(0, 0.009, z);
      m.receiveShadow = true;
      this.group.add(m);
      this.roadMeshes.push(m);
    }

    // Instanced Lane Markings & Crosswalks
    this._buildMarkings(size);

    // Recessed Neon Canal + Bridges + Waterfall
    this._buildCanalAndBridges(size);
  }

  _buildMarkings(size) {
    const dashGeo = new THREE.PlaneGeometry(0.25, 4.0);
    dashGeo.rotateX(-Math.PI / 2);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xd9e2ec });

    const crossGeo = new THREE.PlaneGeometry(0.6, 3.2);
    crossGeo.rotateX(-Math.PI / 2);
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xe6edf5 });

    const dashMatrices = [];
    const crossMatrices = [];
    const dummy = new THREE.Object3D();

    // Dashed center lines along major N-S roads
    for (const x of MAJOR_ROADS) {
      for (let z = -WORLD_HALF_SIZE + 12; z < WORLD_HALF_SIZE; z += 12) {
        // Skip intersections and bridge center
        if (MAJOR_ROADS.some((rz) => Math.abs(z - rz) < 11)) continue;
        if (Math.abs(z - CANAL_Z) < BRIDGE_HALF_LENGTH) continue;
        dummy.position.set(x, 0.025, z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        dashMatrices.push(dummy.matrix.clone());
      }
    }

    // Dashed center lines along major E-W roads
    for (const z of MAJOR_ROADS) {
      for (let x = -WORLD_HALF_SIZE + 12; x < WORLD_HALF_SIZE; x += 12) {
        if (MAJOR_ROADS.some((rx) => Math.abs(x - rx) < 11)) continue;
        dummy.position.set(x, 0.025, z);
        dummy.rotation.set(0, Math.PI / 2, 0);
        dummy.updateMatrix();
        dashMatrices.push(dummy.matrix.clone());
      }
    }

    // Crosswalks at major intersections
    for (const ix of MAJOR_ROADS) {
      for (const iz of MAJOR_ROADS) {
        for (let s = -6; s <= 6; s += 2) {
          dummy.position.set(ix + s, 0.028, iz + 10.2);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          crossMatrices.push(dummy.matrix.clone());

          dummy.position.set(ix + s, 0.028, iz - 10.2);
          dummy.updateMatrix();
          crossMatrices.push(dummy.matrix.clone());
        }
      }
    }

    const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, dashMatrices.length);
    dashMatrices.forEach((m, i) => dashInst.setMatrixAt(i, m));
    this.group.add(dashInst);

    const crossInst = new THREE.InstancedMesh(crossGeo, crossMat, crossMatrices.length);
    crossMatrices.forEach((m, i) => crossInst.setMatrixAt(i, m));
    this.group.add(crossInst);
  }

  _buildCanalAndBridges(size) {
    // Canal water surface
    const waterGeo = new THREE.PlaneGeometry(size + 80, CANAL_HALF_WIDTH * 2);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x05283a,
      emissive: 0x031a29,
      emissiveIntensity: 0.7,
      roughness: 0.12,
      metalness: 0.65
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.set(0, -1.6, CANAL_Z);
    this.group.add(water);

    // Canal retaining walls
    const wallGeo = new THREE.BoxGeometry(size + 80, 2.2, 1.2);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.8 });
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.position.set(0, -0.9, CANAL_Z + side * CANAL_HALF_WIDTH);
      this.group.add(wall);
    }

    // Elevated Bridges at each Major X Road crossing the canal
    const segs = 16;
    const bridgeWidth = 17;
    const stepZ = (BRIDGE_HALF_LENGTH * 2) / segs;

    const railMat = new THREE.MeshStandardMaterial({
      color: 0x3b4454,
      emissive: 0x0088cc,
      emissiveIntensity: 0.35,
      metalness: 0.7,
      roughness: 0.3
    });

    for (const bx of MAJOR_ROADS) {
      const deckGeo = new THREE.PlaneGeometry(bridgeWidth, BRIDGE_HALF_LENGTH * 2, 1, segs);
      deckGeo.rotateX(-Math.PI / 2);
      const pos = deckGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const lz = pos.getZ(i);
        const t = Math.min(1, Math.abs(lz) / BRIDGE_HALF_LENGTH);
        const y = BRIDGE_MAX_HEIGHT * 0.5 * (1 + Math.cos(Math.PI * t));
        pos.setY(i, y + 0.03);
      }
      deckGeo.computeVertexNormals();
      const deck = new THREE.Mesh(deckGeo, this.roadMaterial);
      deck.position.set(bx, 0, CANAL_Z);
      deck.receiveShadow = true;
      this.group.add(deck);
      this.roadMeshes.push(deck);

      // Guardrails along bridge
      for (const side of [-1, 1]) {
        for (let s = 0; s < segs; s++) {
          const z0 = -BRIDGE_HALF_LENGTH + s * stepZ;
          const z1 = z0 + stepZ;
          const y0 = BRIDGE_MAX_HEIGHT * 0.5 * (1 + Math.cos(Math.PI * (Math.abs(z0) / BRIDGE_HALF_LENGTH)));
          const y1 = BRIDGE_MAX_HEIGHT * 0.5 * (1 + Math.cos(Math.PI * (Math.abs(z1) / BRIDGE_HALF_LENGTH)));
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.85, stepZ + 0.1), railMat);
          rail.position.set(bx + side * (bridgeWidth / 2 - 0.2), (y0 + y1) * 0.5 + 0.42, CANAL_Z + (z0 + z1) * 0.5);
          this.group.add(rail);
        }
      }
    }

    // Waterfall feature at (-95, CANAL_Z - 12)
    const wfGroup = new THREE.Group();
    wfGroup.position.set(-95, 0, CANAL_Z - CANAL_HALF_WIDTH + 1.5);
    const rockTower = new THREE.Mesh(
      new THREE.BoxGeometry(14, 9, 4),
      new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.85 })
    );
    rockTower.position.set(0, 2.5, -1.5);
    wfGroup.add(rockTower);

    const wfMat = new THREE.MeshBasicMaterial({
      color: 0x38d9ff,
      transparent: true,
      opacity: 0.78
    });
    for (let i = 0; i < 4; i++) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 8.2), wfMat);
      strip.position.set(-4.2 + i * 2.8, 2.6, 0.65);
      wfGroup.add(strip);
      this.waterfallStrips.push({ mesh: strip, phase: i * 1.3 });
    }
    this.group.add(wfGroup);
  }

  setComparisonMode(isBasic) {
    this.uniforms.uEnhanced.value = isBasic ? 0.0 : 1.0;
    const targetMat = isBasic ? this.basicRoadMaterial : this.roadMaterial;
    for (const m of this.roadMeshes) {
      m.material = targetMat;
    }
  }

  setWetness(val) {
    this.uniforms.uWetness.value = val;
  }

  update(time) {
    this.uniforms.uTime.value = time;
    for (const s of this.waterfallStrips) {
      s.mesh.position.y = 2.6 - ((time * 2.8 + s.phase) % 1.2) * 0.6;
    }
  }
}
