import * as THREE from 'three';
import {
  WORLD_HALF_SIZE,
  MAJOR_ROADS_X,
  MAJOR_ROADS_Z,
  BRIDGE_ZS,
  BRIDGE_HALF_SPAN,
  BRIDGE_MAX_HEIGHT,
  CENTRAL_PARK,
  getRiverCenterX,
  getRiverHalfWidth
} from './CityLayout.js';

function createAsphaltTextures() {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const actx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');

  actx.fillStyle = '#1b1f29';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#888888';
  rctx.fillRect(0, 0, size, size);

  // Subtle worn glossy tire ruts
  for (const lx of [0.22, 0.36, 0.64, 0.78]) {
    const grad = actx.createLinearGradient(size * (lx - 0.08), 0, size * (lx + 0.08), 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(6,8,12,0.38)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    actx.fillStyle = grad;
    actx.fillRect(0, 0, size, size);

    const rgrad = rctx.createLinearGradient(size * (lx - 0.08), 0, size * (lx + 0.08), 0);
    rgrad.addColorStop(0, 'rgba(140,140,140,0)');
    rgrad.addColorStop(0.5, 'rgba(40,40,40,0.65)');
    rgrad.addColorStop(1, 'rgba(140,140,140,0)');
    rctx.fillStyle = rgrad;
    rctx.fillRect(0, 0, size, size);
  }

  // Fine bitumen stone aggregate grain (fast lightweight speckle)
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const bright = 22 + Math.floor(Math.random() * 26);
    actx.fillStyle = `rgb(${bright},${bright + 3},${bright + 8})`;
    actx.fillRect(x, y, 2, 2);

    const rVal = 65 + Math.floor(Math.random() * 140);
    rctx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rctx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.repeat.set(1, 24);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 24);

  return { map, roughnessMap };
}

export class Roads {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'RoadsRiverAndBridges';
    this.uniforms = {
      uTime: { value: 0 },
      uWetness: { value: 0.88 },
      uRain: { value: 0.65 },
      uEnhanced: { value: 1.0 }
    };
    this.waterfallStrips = [];
    this.asphaltTex = createAsphaltTextures();
    this.roadMaterial = this._createWetRoadMaterial();
    this.basicRoadMaterial = new THREE.MeshLambertMaterial({ color: 0x26282e });
    this.roadMeshes = [];
    this.waterMaterial = this._createRiverMaterial();
    this.lampPools = null;

    this._build();
    this.scene.add(this.group);
  }

  _createWetRoadMaterial() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.asphaltTex.map,
      roughnessMap: this.asphaltTex.roughnessMap,
      roughness: 0.55,
      metalness: 0.22
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.uniforms.uTime;
      shader.uniforms.uWetness = this.uniforms.uWetness;
      shader.uniforms.uRain = this.uniforms.uRain;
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
           #ifdef USE_INSTANCING
             vWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
           #else
             vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
           #endif`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vWorldPos;
           uniform float uTime;
           uniform float uWetness;
           uniform float uRain;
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
           float puddle = noise2D(vWorldPos.xz * 0.055) * 0.68 + noise2D(vWorldPos.xz * 0.17) * 0.32;
           float pMask = smoothstep(0.46, 0.72, puddle) * uWetness * uEnhanced;
           // Mirror-slick puddles contrasted against damp stone tarmac
           roughnessFactor = mix(roughnessFactor * 0.85, 0.045, pMask);`
        )
        .replace(
          '#include <fog_fragment>',
          `if (uEnhanced > 0.5) {
             float pd = noise2D(vWorldPos.xz * 0.055) * 0.68 + noise2D(vWorldPos.xz * 0.17) * 0.32;
             float pm = smoothstep(0.48, 0.74, pd) * uWetness;
             vec2 cell = fract(vWorldPos.xz * 0.65) - 0.5;
             float rSeed = hash21(floor(vWorldPos.xz * 0.65));
             float rLife = fract(uTime * 1.4 + rSeed * 6.28);
             float ring = smoothstep(0.06, 0.0, abs(length(cell) - rLife * 0.42)) * (1.0 - rLife) * uRain;
             float patchX = pow(max(0.0, sin(vWorldPos.x * 0.052 + 0.8)), 14.0);
             float patchZ = pow(max(0.0, sin(vWorldPos.z * 0.052)), 14.0);
             vec3 refl = vec3(0.0, 0.72, 1.0) * patchX * 0.24 + vec3(1.0, 0.16, 0.55) * patchZ * 0.18;
             refl += vec3(0.55, 0.82, 1.0) * ring * 0.55;
             gl_FragColor.rgb += refl * pm;
           }
           #include <fog_fragment>`
        );
    };
    return mat;
  }

  _createRiverMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.uniforms.uTime,
        uEnhanced: this.uniforms.uEnhanced
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPos;
        varying vec2 vUv;
        uniform float uTime;
        uniform float uEnhanced;

        void main() {
          vec3 deep = vec3(0.012, 0.06, 0.13);
          vec3 mid = vec3(0.025, 0.16, 0.28);
          float w1 = sin(vWorldPos.z * 0.16 + uTime * 1.45) * cos(vWorldPos.x * 0.24 - uTime * 1.0);
          float w2 = sin(vWorldPos.z * 0.39 - uTime * 2.1 + vWorldPos.x * 0.18);
          float shimmer = smoothstep(0.38, 0.96, (w1 + w2) * 0.5 + 0.5);

          float bank = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
          float foam = (1.0 - bank) * 0.16 * shimmer;

          vec3 col = mix(deep, mid, shimmer * 0.65);
          if (uEnhanced > 0.5) {
            float bandC = pow(max(0.0, sin(vWorldPos.z * 0.032)), 10.0);
            float bandM = pow(max(0.0, cos(vWorldPos.z * 0.044 + 1.2)), 12.0);
            col += vec3(0.0, 0.62, 0.95) * shimmer * (0.24 + bandC * 0.34);
            col += vec3(1.0, 0.18, 0.55) * shimmer * bandM * 0.24;
            col += vec3(0.65, 0.85, 1.0) * foam;
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  _build() {
    const size = WORLD_HALF_SIZE * 2;

    // Ground base slab
    const groundGeo = new THREE.PlaneGeometry(size + 400, size + 400);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0d121a,
      roughness: 0.92,
      metalness: 0.08
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.14;
    this.group.add(ground);

    // N-S Avenues & Ring Highway
    for (const x of MAJOR_ROADS_X) {
      const w = Math.abs(x) === 700 ? 22 : 18;
      const geo = new THREE.PlaneGeometry(w, size);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, this.roadMaterial);
      m.position.set(x, 0.01, 0);
      this.group.add(m);
      this.roadMeshes.push(m);
    }

    // E-W Avenues (split cleanly at ±BRIDGE_HALF_SPAN)
    for (const z of MAJOR_ROADS_Z) {
      const w = Math.abs(z) === 700 ? 22 : 18;
      const rx = getRiverCenterX(z);
      const isBridge = BRIDGE_ZS.includes(z);
      const gapHalf = isBridge ? BRIDGE_HALF_SPAN : getRiverHalfWidth() + 4;

      const westEnd = rx - gapHalf;
      const westLen = westEnd - (-WORLD_HALF_SIZE);
      if (westLen > 10) {
        const geoW = new THREE.PlaneGeometry(westLen, w);
        geoW.rotateX(-Math.PI / 2);
        // Align texture UV along road travel direction
        const uv = geoW.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
          const u = uv.getX(i);
          const v = uv.getY(i);
          uv.setXY(i, v, u * (westLen / 65));
        }
        const mW = new THREE.Mesh(geoW, this.roadMaterial);
        mW.position.set(-WORLD_HALF_SIZE + westLen / 2, 0.012, z);
        this.group.add(mW);
        this.roadMeshes.push(mW);
      }

      const eastStart = rx + gapHalf;
      const eastLen = WORLD_HALF_SIZE - eastStart;
      if (eastLen > 10) {
        const geoE = new THREE.PlaneGeometry(eastLen, w);
        geoE.rotateX(-Math.PI / 2);
        const uv = geoE.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
          const u = uv.getX(i);
          const v = uv.getY(i);
          uv.setXY(i, v, u * (eastLen / 65));
        }
        const mE = new THREE.Mesh(geoE, this.roadMaterial);
        mE.position.set(eastStart + eastLen / 2, 0.012, z);
        this.group.add(mE);
        this.roadMeshes.push(mE);
      }
    }

    // Smooth intersection asphalt pads to eliminate seam/z-fighting
    const padGeo = new THREE.PlaneGeometry(20, 20);
    padGeo.rotateX(-Math.PI / 2);
    const padMatrices = [];
    const dummy = new THREE.Object3D();
    for (const ix of MAJOR_ROADS_X) {
      for (const iz of MAJOR_ROADS_Z) {
        if (Math.abs(ix - getRiverCenterX(iz)) < BRIDGE_HALF_SPAN + 2) continue;
        dummy.position.set(ix, 0.018, iz);
        dummy.updateMatrix();
        padMatrices.push(dummy.matrix.clone());
      }
    }
    const padInst = new THREE.InstancedMesh(padGeo, this.roadMaterial, padMatrices.length);
    padMatrices.forEach((mat, i) => padInst.setMatrixAt(i, mat));
    this.group.add(padInst);
    this.roadMeshes.push(padInst);

    this._buildRiver(size);
    this._buildBridges();
    this._buildCentralPark();
    this._buildBoundaryWalls(size);
    this._buildMarkings();
    this._buildStreetLampPools();
  }

  _buildBoundaryWalls(size) {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1c2432, roughness: 0.78, metalness: 0.2 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x00d8ff });
    const limit = WORLD_HALF_SIZE - 6;
    const len = size - 10;

    const specs = [
      { x: 0, z: -limit, w: len, d: 2.0 },
      { x: 0, z: limit, w: len, d: 2.0 },
      { x: -limit, z: 0, w: 2.0, d: len },
      { x: limit, z: 0, w: 2.0, d: len }
    ];

    for (const s of specs) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(s.w, 3.6, s.d), wallMat);
      wall.position.set(s.x, 1.8, s.z);
      this.group.add(wall);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(s.w, 0.22, s.d + 0.12), stripeMat);
      stripe.position.set(s.x, 3.35, s.z);
      this.group.add(stripe);
    }
  }

  _buildRiver(size) {
    const segsZ = 80;
    const riverHalfW = getRiverHalfWidth();
    const riverGeo = new THREE.PlaneGeometry(riverHalfW * 2, size + 160, 4, segsZ);
    riverGeo.rotateX(-Math.PI / 2);
    const pos = riverGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      pos.setX(i, getRiverCenterX(z) + pos.getX(i));
    }
    riverGeo.computeVertexNormals();

    const riverMesh = new THREE.Mesh(riverGeo, this.waterMaterial);
    riverMesh.position.y = -1.8;
    this.group.add(riverMesh);

    const wallGeo = new THREE.BoxGeometry(2.2, 2.8, 22);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x222a38, roughness: 0.78 });
    const count = Math.floor((size + 80) / 20) * 2;
    const wallInst = new THREE.InstancedMesh(wallGeo, wallMat, count);
    const bollardGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.35, 6);
    const bollardMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const bollardInst = new THREE.InstancedMesh(bollardGeo, bollardMat, count);

    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let z = -WORLD_HALF_SIZE - 20; z <= WORLD_HALF_SIZE + 20 && idx + 1 < count; z += 20) {
      const cx = getRiverCenterX(z);
      const nextCx = getRiverCenterX(z + 20);
      const angle = Math.atan2(nextCx - cx, 20);
      for (const side of [-1, 1]) {
        const bx = cx + side * (riverHalfW + 1);
        dummy.position.set(bx, -0.9, z);
        dummy.rotation.set(0, angle, 0);
        dummy.updateMatrix();
        wallInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(bx, 0.65, z);
        dummy.updateMatrix();
        bollardInst.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }
    wallInst.count = idx;
    bollardInst.count = idx;
    this.group.add(wallInst);
    this.group.add(bollardInst);
  }

  _buildBridges() {
    const segs = 64;
    const bridgeW = 18;
    const stepX = (BRIDGE_HALF_SPAN * 2) / segs;

    const railMat = new THREE.MeshStandardMaterial({
      color: 0x455063,
      emissive: 0x0088cc,
      emissiveIntensity: 0.42,
      metalness: 0.8,
      roughness: 0.25
    });
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x2d3748,
      metalness: 0.85,
      roughness: 0.24
    });
    const cableMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const pierMat = new THREE.MeshStandardMaterial({ color: 0x1e2532, roughness: 0.78 });

    const deckY = (lx) => {
      const t = Math.min(1, Math.abs(lx) / BRIDGE_HALF_SPAN);
      return 0.012 + BRIDGE_MAX_HEIGHT * 0.5 * (1 + Math.cos(Math.PI * t));
    };

    BRIDGE_ZS.forEach((bz) => {
      const rx = getRiverCenterX(bz);

      const deckGeo = new THREE.PlaneGeometry(BRIDGE_HALF_SPAN * 2, bridgeW, segs, 1);
      deckGeo.rotateX(-Math.PI / 2);
      const pos = deckGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, deckY(pos.getX(i)));
      }
      deckGeo.computeVertexNormals();
      const deck = new THREE.Mesh(deckGeo, this.roadMaterial);
      deck.position.set(rx, 0, bz);
      this.group.add(deck);
      this.roadMeshes.push(deck);

      // Clean Extruded Underside Girder
      const girderShape = new THREE.Shape();
      girderShape.moveTo(-BRIDGE_HALF_SPAN, 0.0);
      for (let s = 0; s <= segs; s++) {
        const lx = -BRIDGE_HALF_SPAN + s * stepX;
        girderShape.lineTo(lx, deckY(lx) - 0.04);
      }
      girderShape.lineTo(BRIDGE_HALF_SPAN, 0.0);
      for (let s = segs; s >= 0; s--) {
        const lx = -BRIDGE_HALF_SPAN + s * stepX;
        const thickness = 0.16 + 0.78 * Math.cos((lx / BRIDGE_HALF_SPAN) * Math.PI * 0.5);
        girderShape.lineTo(lx, Math.max(-0.5, deckY(lx) - thickness));
      }
      girderShape.closePath();

      const girderGeo = new THREE.ExtrudeGeometry(girderShape, {
        depth: bridgeW + 0.4,
        bevelEnabled: false
      });
      girderGeo.translate(0, 0, -(bridgeW + 0.4) / 2);
      const girder = new THREE.Mesh(girderGeo, pierMat);
      girder.position.set(rx, 0, bz);
      this.group.add(girder);

      // Continuous guardrails + slim neon edge strip
      for (const side of [-1, 1]) {
        const railPts = [];
        for (let s = 0; s <= 20; s++) {
          const lx = -BRIDGE_HALF_SPAN + (s / 20) * (BRIDGE_HALF_SPAN * 2);
          railPts.push(new THREE.Vector3(rx + lx, deckY(lx) + 0.52, bz + side * (bridgeW / 2 + 0.12)));
        }
        const railCurve = new THREE.CatmullRomCurve3(railPts);
        this.group.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 24, 0.16, 6, false), railMat));
      }

      for (const px of [-24, 24]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 8.5, bridgeW + 1.0), pierMat);
        pier.position.set(rx + px, -0.2, bz);
        this.group.add(pier);
      }

      if (bz === -100) {
        const towerX = 24;
        const towerTopY = 24.5;
        for (const px of [-towerX, towerX]) {
          for (const side of [-1, 1]) {
            const zEdge = bz + side * (bridgeW / 2 + 0.3);
            const tower = new THREE.Mesh(new THREE.BoxGeometry(2.1, 26.5, 2.1), towerMat);
            tower.position.set(rx + px, 11.4, zEdge);
            this.group.add(tower);

            const tip = new THREE.Mesh(
              new THREE.SphereGeometry(0.45, 8, 8),
              new THREE.MeshBasicMaterial({ color: 0xff2a55 })
            );
            tip.position.set(rx + px, towerTopY + 0.4, zEdge);
            this.group.add(tip);
          }
          const crossbeam = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, bridgeW + 2.0), towerMat);
          crossbeam.position.set(rx + px, 20.5, bz);
          this.group.add(crossbeam);
        }

        for (const side of [-1, 1]) {
          const zEdge = bz + side * (bridgeW / 2 + 0.3);
          const cablePts = [
            new THREE.Vector3(rx - BRIDGE_HALF_SPAN + 4, deckY(-BRIDGE_HALF_SPAN + 4) + 0.5, zEdge),
            new THREE.Vector3(rx - towerX, towerTopY, zEdge),
            new THREE.Vector3(rx, 10.6, zEdge),
            new THREE.Vector3(rx + towerX, towerTopY, zEdge),
            new THREE.Vector3(rx + BRIDGE_HALF_SPAN - 4, deckY(BRIDGE_HALF_SPAN - 4) + 0.5, zEdge)
          ];
          const mainCurve = new THREE.CatmullRomCurve3(cablePts);
          this.group.add(new THREE.Mesh(new THREE.TubeGeometry(mainCurve, 32, 0.14, 6, false), cableMat));
        }
      }
    });
  }

  _buildCentralPark() {
    const pw = CENTRAL_PARK.maxX - CENTRAL_PARK.minX;
    const pd = CENTRAL_PARK.maxZ - CENTRAL_PARK.minZ;
    const cx = (CENTRAL_PARK.minX + CENTRAL_PARK.maxX) * 0.5;
    const cz = (CENTRAL_PARK.minZ + CENTRAL_PARK.maxZ) * 0.5;

    const lawn = new THREE.Mesh(
      new THREE.BoxGeometry(pw, 0.22, pd),
      new THREE.MeshStandardMaterial({ color: 0x133e24, roughness: 0.94 })
    );
    lawn.position.set(cx, 0.0, cz);
    this.group.add(lawn);

    const loopMat = this.roadMaterial;
    const loopTop = new THREE.Mesh(new THREE.PlaneGeometry(pw - 36, 10), loopMat);
    loopTop.rotation.x = -Math.PI / 2;
    loopTop.position.set(cx, 0.13, CENTRAL_PARK.minZ + 22);
    this.group.add(loopTop);
    this.roadMeshes.push(loopTop);

    const loopBot = new THREE.Mesh(new THREE.PlaneGeometry(pw - 36, 10), loopMat);
    loopBot.rotation.x = -Math.PI / 2;
    loopBot.position.set(cx, 0.13, CENTRAL_PARK.maxZ - 22);
    this.group.add(loopBot);
    this.roadMeshes.push(loopBot);

    const loopL = new THREE.Mesh(new THREE.PlaneGeometry(10, pd - 36), loopMat);
    loopL.rotation.x = -Math.PI / 2;
    loopL.position.set(CENTRAL_PARK.minX + 22, 0.14, cz);
    this.group.add(loopL);
    this.roadMeshes.push(loopL);

    const loopR = new THREE.Mesh(new THREE.PlaneGeometry(10, pd - 36), loopMat);
    loopR.rotation.x = -Math.PI / 2;
    loopR.position.set(CENTRAL_PARK.maxX - 22, 0.14, cz);
    this.group.add(loopR);
    this.roadMeshes.push(loopR);

    // Stone Lake Rim + Water + Illuminated Fountain
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(41, 44.5, 28),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(cx, 0.17, cz);
    this.group.add(rim);

    const lake = new THREE.Mesh(new THREE.CircleGeometry(41.5, 28), this.waterMaterial);
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(cx, 0.15, cz);
    this.group.add(lake);

    const rock = new THREE.Mesh(
      new THREE.BoxGeometry(16, 10, 6),
      new THREE.MeshStandardMaterial({ color: 0x1e2532, roughness: 0.88 })
    );
    rock.position.set(cx, 4.5, cz - 34);
    this.group.add(rock);

    const wfMat = new THREE.MeshBasicMaterial({ color: 0x38d9ff, transparent: true, opacity: 0.8 });
    for (let i = 0; i < 4; i++) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 8.5), wfMat);
      strip.position.set(cx - 4.2 + i * 2.8, 4.2, cz - 30.8);
      this.group.add(strip);
      this.waterfallStrips.push({ mesh: strip, phase: i * 1.1 });
    }
  }

  _buildMarkings() {
    const dashGeo = new THREE.PlaneGeometry(0.24, 4.5);
    dashGeo.rotateX(-Math.PI / 2);
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    const crossGeo = new THREE.PlaneGeometry(0.62, 3.6);
    crossGeo.rotateX(-Math.PI / 2);

    const dashMatrices = [];
    const yellowMatrices = [];
    const crossMatrices = [];
    const dummy = new THREE.Object3D();

    // N-S roads: double yellow center + white outer lane dividers
    for (const x of MAJOR_ROADS_X) {
      for (let z = -WORLD_HALF_SIZE + 16; z < WORLD_HALF_SIZE - 10; z += 14) {
        if (MAJOR_ROADS_Z.some((rz) => Math.abs(z - rz) < 13)) continue;
        dummy.rotation.set(0, 0, 0);
        // Double yellow centerlines
        dummy.position.set(x - 0.22, 0.032, z);
        dummy.scale.set(0.7, 3.1, 1);
        dummy.updateMatrix();
        yellowMatrices.push(dummy.matrix.clone());
        dummy.position.set(x + 0.22, 0.032, z);
        dummy.updateMatrix();
        yellowMatrices.push(dummy.matrix.clone());

        // Dashed white lane dividers
        dummy.scale.set(1, 1, 1);
        for (const lx of [-4.5, 4.5]) {
          dummy.position.set(x + lx, 0.032, z);
          dummy.updateMatrix();
          dashMatrices.push(dummy.matrix.clone());
        }
      }
    }

    // E-W roads: double yellow + white lane dividers
    for (const z of MAJOR_ROADS_Z) {
      const rx = getRiverCenterX(z);
      for (let x = -WORLD_HALF_SIZE + 16; x < WORLD_HALF_SIZE - 10; x += 14) {
        if (MAJOR_ROADS_X.some((rx2) => Math.abs(x - rx2) < 13)) continue;
        if (Math.abs(x - rx) < BRIDGE_HALF_SPAN + 4) continue;
        dummy.rotation.set(0, Math.PI / 2, 0);
        dummy.scale.set(0.7, 3.1, 1);
        dummy.position.set(x, 0.032, z - 0.22);
        dummy.updateMatrix();
        yellowMatrices.push(dummy.matrix.clone());
        dummy.position.set(x, 0.032, z + 0.22);
        dummy.updateMatrix();
        yellowMatrices.push(dummy.matrix.clone());

        dummy.scale.set(1, 1, 1);
        for (const lz of [-4.5, 4.5]) {
          dummy.position.set(x, 0.032, z + lz);
          dummy.updateMatrix();
          dashMatrices.push(dummy.matrix.clone());
        }
      }
    }

    // 4-way crosswalks
    for (const ix of MAJOR_ROADS_X) {
      for (const iz of MAJOR_ROADS_Z) {
        if (Math.abs(ix - getRiverCenterX(iz)) < BRIDGE_HALF_SPAN + 2) continue;
        dummy.scale.set(1, 1, 1);
        for (let s = -6.8; s <= 6.8; s += 2.2) {
          dummy.rotation.set(0, 0, 0);
          dummy.position.set(ix + s, 0.034, iz + 11.2);
          dummy.updateMatrix();
          crossMatrices.push(dummy.matrix.clone());
          dummy.position.set(ix + s, 0.034, iz - 11.2);
          dummy.updateMatrix();
          crossMatrices.push(dummy.matrix.clone());
        }
      }
    }

    const dashInst = new THREE.InstancedMesh(dashGeo, whiteMat, dashMatrices.length);
    dashMatrices.forEach((m, i) => dashInst.setMatrixAt(i, m));
    this.group.add(dashInst);

    const yellowInst = new THREE.InstancedMesh(dashGeo, yellowMat, yellowMatrices.length);
    yellowMatrices.forEach((m, i) => yellowInst.setMatrixAt(i, m));
    this.group.add(yellowInst);

    const crossInst = new THREE.InstancedMesh(crossGeo, whiteMat, crossMatrices.length);
    crossMatrices.forEach((m, i) => crossInst.setMatrixAt(i, m));
    this.group.add(crossInst);
  }

  /**
   * Adds soft warm-white & cyan radial ground glow pools under avenue street lamps
   * in a single InstancedMesh draw call for dramatic NFS-style night illumination at 60 FPS.
   */
  _buildStreetLampPools() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255, 224, 178, 0.36)');
    g.addColorStop(0.55, 'rgba(130, 195, 255, 0.12)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);

    const tex = new THREE.CanvasTexture(canvas);
    const geo = new THREE.PlaneGeometry(18, 18);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const matrices = [];
    const dummy = new THREE.Object3D();
    for (const rx of MAJOR_ROADS_X) {
      for (let z = -660; z <= 660; z += 55) {
        if (MAJOR_ROADS_Z.some((rz) => Math.abs(z - rz) < 16)) continue;
        dummy.position.set(rx + 6.5, 0.045, z);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
        dummy.position.set(rx - 6.5, 0.045, z);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
      }
    }
    this.lampPools = new THREE.InstancedMesh(geo, mat, matrices.length);
    this._lampPoolBaseMatrices = matrices;
    this._lampPoolHiddenMatrix = new THREE.Matrix4().makeTranslation(0, -999, 0);
    matrices.forEach((m, i) => this.lampPools.setMatrixAt(i, m));
    this.group.add(this.lampPools);
  }

  setLampPoolVisible(index, visible) {
    if (!this.lampPools || !this._lampPoolBaseMatrices || index < 0 || index >= this._lampPoolBaseMatrices.length) return;
    this.lampPools.setMatrixAt(index, visible ? this._lampPoolBaseMatrices[index] : this._lampPoolHiddenMatrix);
    this.lampPools.instanceMatrix.needsUpdate = true;
  }

  resetLampPools() {
    if (!this.lampPools || !this._lampPoolBaseMatrices) return;
    for (let i = 0; i < this._lampPoolBaseMatrices.length; i++) {
      this.lampPools.setMatrixAt(i, this._lampPoolBaseMatrices[i]);
    }
    this.lampPools.instanceMatrix.needsUpdate = true;
  }

  setComparisonMode(isBasic) {
    this.uniforms.uEnhanced.value = isBasic ? 0.0 : 1.0;
    if (this.lampPools) this.lampPools.visible = !isBasic;
    const targetMat = isBasic ? this.basicRoadMaterial : this.roadMaterial;
    for (const m of this.roadMeshes) {
      m.material = targetMat;
    }
  }

  setWetness(val) {
    this.uniforms.uWetness.value = val;
  }

  setRainIntensity(val) {
    this.uniforms.uRain.value = val;
  }

  update(time) {
    this.uniforms.uTime.value = time;
    for (const s of this.waterfallStrips) {
      s.mesh.position.y = 4.2 - ((time * 2.8 + s.phase) % 1.2) * 0.7;
    }
  }
}
