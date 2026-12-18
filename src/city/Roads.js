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

export class Roads {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'RoadsRiverAndBridges';
    this.uniforms = {
      uTime: { value: 0 },
      uWetness: { value: 0.85 },
      uEnhanced: { value: 1.0 }
    };
    this.waterfallStrips = [];
    this.roadMaterial = this._createWetRoadMaterial();
    this.basicRoadMaterial = new THREE.MeshLambertMaterial({ color: 0x26282e });
    this.roadMeshes = [];
    this.waterMaterial = this._createRiverMaterial();

    this._build();
    this.scene.add(this.group);
  }

  _createWetRoadMaterial() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x151820,
      roughness: 0.28,
      metalness: 0.16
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
           float puddle = noise2D(vWorldPos.xz * 0.07) * 0.65 + noise2D(vWorldPos.xz * 0.21) * 0.35;
           float puddleMask = smoothstep(0.45, 0.72, puddle) * uWetness * uEnhanced;
           roughnessFactor = mix(0.75, 0.05, puddleMask);`
        )
        .replace(
          '#include <dithering_fragment>',
          `if (uEnhanced > 0.5) {
             float ripple = sin(vWorldPos.x * 3.5 + uTime * 4.0) * cos(vWorldPos.z * 3.5 - uTime * 3.2);
             float pMask = smoothstep(0.48, 0.76, noise2D(vWorldPos.xz * 0.07) * 0.65 + noise2D(vWorldPos.xz * 0.21) * 0.35) * uWetness;
             vec3 neonCyan = vec3(0.0, 0.78, 1.0);
             vec3 neonMag = vec3(1.0, 0.14, 0.54);
             vec3 neonAmber = vec3(1.0, 0.58, 0.15);
             float bandX = pow(max(0.0, cos(vWorldPos.x * 0.036)), 10.0);
             float bandZ = pow(max(0.0, cos(vWorldPos.z * 0.036)), 10.0);
             vec3 refl = (neonCyan * bandX + neonMag * bandZ + neonAmber * 0.3 * bandX * bandZ);
             gl_FragColor.rgb += refl * pMask * (0.28 + 0.08 * ripple);
           }
           #include <dithering_fragment>`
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
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPos;
        uniform float uTime;
        uniform float uEnhanced;

        void main() {
          vec3 deep = vec3(0.015, 0.08, 0.15);
          vec3 shallow = vec3(0.03, 0.18, 0.28);
          float wave1 = sin(vWorldPos.z * 0.18 + uTime * 1.6) * cos(vWorldPos.x * 0.22 - uTime * 1.1);
          float wave2 = sin(vWorldPos.z * 0.45 - uTime * 2.3 + vWorldPos.x * 0.15);
          float shimmer = smoothstep(0.45, 0.95, (wave1 + wave2) * 0.5 + 0.5);

          vec3 col = mix(deep, shallow, shimmer * 0.55);
          if (uEnhanced > 0.5) {
            float neonLine = pow(max(0.0, sin(vWorldPos.z * 0.04)), 8.0);
            col += vec3(0.0, 0.65, 0.95) * shimmer * 0.32;
            col += vec3(1.0, 0.15, 0.55) * neonLine * shimmer * 0.22;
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
      color: 0x0c1017,
      roughness: 0.92,
      metalness: 0.05
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.10;
    ground.receiveShadow = true;
    this.group.add(ground);

    // N-S Avenues & Ring Highway
    for (const x of MAJOR_ROADS_X) {
      const w = Math.abs(x) === 700 ? 22 : 18;
      const geo = new THREE.PlaneGeometry(w, size);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, this.roadMaterial);
      m.position.set(x, 0.01, 0);
      m.receiveShadow = true;
      this.group.add(m);
      this.roadMeshes.push(m);
    }

    // E-W Avenues (split at river so bridges carry traffic over the river!)
    for (const z of MAJOR_ROADS_Z) {
      const w = Math.abs(z) === 700 ? 22 : 18;
      const rx = getRiverCenterX(z);
      const isBridge = BRIDGE_ZS.includes(z);
      // East-West avenue segments meet bridge deck at exact ±BRIDGE_HALF_SPAN (y = 0.012)
      const gapHalf = isBridge ? BRIDGE_HALF_SPAN : getRiverHalfWidth() + 4;

      // West segment
      const westEnd = rx - gapHalf;
      const westLen = westEnd - (-WORLD_HALF_SIZE);
      if (westLen > 10) {
        const geoW = new THREE.PlaneGeometry(westLen, w);
        geoW.rotateX(-Math.PI / 2);
        const mW = new THREE.Mesh(geoW, this.roadMaterial);
        mW.position.set(-WORLD_HALF_SIZE + westLen / 2, 0.012, z);
        mW.receiveShadow = true;
        this.group.add(mW);
        this.roadMeshes.push(mW);
      }

      // East segment
      const eastStart = rx + gapHalf;
      const eastLen = WORLD_HALF_SIZE - eastStart;
      if (eastLen > 10) {
        const geoE = new THREE.PlaneGeometry(eastLen, w);
        geoE.rotateX(-Math.PI / 2);
        const mE = new THREE.Mesh(geoE, this.roadMaterial);
        mE.position.set(eastStart + eastLen / 2, 0.012, z);
        mE.receiveShadow = true;
        this.group.add(mE);
        this.roadMeshes.push(mE);
      }
    }

    // Curved River Mesh & Seawalls
    this._buildRiver(size);

    // 3 Grand Bridges over the River
    this._buildBridges();

    // Central Park (Lush Lawn, Loop Road, Lake & Waterfall)
    this._buildCentralPark();

    // Lane Markings & Crosswalks
    this._buildMarkings();
  }

  _buildRiver(size) {
    const segsZ = 80;
    const riverHalfW = getRiverHalfWidth();
    const riverGeo = new THREE.PlaneGeometry(riverHalfW * 2, size + 160, 2, segsZ);
    riverGeo.rotateX(-Math.PI / 2);
    const pos = riverGeo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const localX = pos.getX(i);
      pos.setX(i, getRiverCenterX(z) + localX);
    }
    riverGeo.computeVertexNormals();

    const riverMesh = new THREE.Mesh(riverGeo, this.waterMaterial);
    riverMesh.position.y = -1.8;
    this.group.add(riverMesh);

    // River seawalls (instanced concrete blocks along both banks)
    const wallGeo = new THREE.BoxGeometry(2.0, 2.8, 22);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x222936, roughness: 0.8 });
    const count = Math.floor((size + 80) / 20) * 2;
    const wallInst = new THREE.InstancedMesh(wallGeo, wallMat, count);
    const dummy = new THREE.Object3D();
    let idx = 0;

    for (let z = -WORLD_HALF_SIZE - 20; z <= WORLD_HALF_SIZE + 20 && idx + 1 < count; z += 20) {
      const cx = getRiverCenterX(z);
      const nextCx = getRiverCenterX(z + 20);
      const angle = Math.atan2(nextCx - cx, 20);

      for (const side of [-1, 1]) {
        dummy.position.set(cx + side * (riverHalfW + 1), -0.9, z);
        dummy.rotation.set(0, angle, 0);
        dummy.updateMatrix();
        wallInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    wallInst.count = idx;
    this.group.add(wallInst);
  }

  _createCable(p1, p2, radius, mat) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(radius, radius, len, 6);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(p1).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  }

  _buildBridges() {
    const segs = 48;
    const bridgeW = 18; // Exact match to E-W avenue width
    const stepX = (BRIDGE_HALF_SPAN * 2) / segs;

    const railMat = new THREE.MeshStandardMaterial({
      color: 0x3b4454,
      emissive: 0x0088cc,
      emissiveIntensity: 0.4,
      metalness: 0.78,
      roughness: 0.28
    });
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x2a3342,
      metalness: 0.82,
      roughness: 0.25
    });
    const cableMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
    const pierMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.8 });
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    const deckY = (lx) => {
      const t = Math.min(1, Math.abs(lx) / BRIDGE_HALF_SPAN);
      return 0.012 + BRIDGE_MAX_HEIGHT * 0.5 * (1 + Math.cos(Math.PI * t));
    };

    BRIDGE_ZS.forEach((bz) => {
      const rx = getRiverCenterX(bz);

      // 1. Seamless Bridge Road Deck (exact y = 0.012 at ±BRIDGE_HALF_SPAN)
      const deckGeo = new THREE.PlaneGeometry(BRIDGE_HALF_SPAN * 2, bridgeW, segs, 1);
      deckGeo.rotateX(-Math.PI / 2);
      const pos = deckGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, deckY(pos.getX(i)));
      }
      deckGeo.computeVertexNormals();
      const deck = new THREE.Mesh(deckGeo, this.roadMaterial);
      deck.position.set(rx, 0, bz);
      deck.receiveShadow = true;
      this.group.add(deck);
      this.roadMeshes.push(deck);

      // 2. Smooth Extruded Underside Girder (never pokes through the road!)
      const girderShape = new THREE.Shape();
      girderShape.moveTo(-BRIDGE_HALF_SPAN, -0.5);
      for (let s = 0; s <= segs; s++) {
        const lx = -BRIDGE_HALF_SPAN + s * stepX;
        girderShape.lineTo(lx, deckY(lx) - 0.03);
      }
      girderShape.lineTo(BRIDGE_HALF_SPAN, -0.5);
      for (let s = segs; s >= 0; s--) {
        const lx = -BRIDGE_HALF_SPAN + s * stepX;
        const thickness = 0.35 + 0.85 * Math.cos((lx / BRIDGE_HALF_SPAN) * Math.PI * 0.5);
        girderShape.lineTo(lx, deckY(lx) - thickness);
      }
      girderShape.closePath();

      const girderGeo = new THREE.ExtrudeGeometry(girderShape, {
        depth: bridgeW + 0.6,
        bevelEnabled: false
      });
      girderGeo.translate(0, 0, -(bridgeW + 0.6) / 2);
      const girder = new THREE.Mesh(girderGeo, pierMat);
      girder.position.set(rx, 0, bz);
      this.group.add(girder);

      // 3. Continuous Smooth TubeGeometry Guardrails along both edges
      for (const side of [-1, 1]) {
        const railPts = [];
        for (let s = 0; s <= 24; s++) {
          const lx = -BRIDGE_HALF_SPAN + (s / 24) * (BRIDGE_HALF_SPAN * 2);
          railPts.push(new THREE.Vector3(rx + lx, deckY(lx) + 0.55, bz + side * (bridgeW / 2 + 0.12)));
        }
        const railCurve = new THREE.CatmullRomCurve3(railPts);
        const railGeo = new THREE.TubeGeometry(railCurve, 32, 0.18, 6, false);
        this.group.add(new THREE.Mesh(railGeo, railMat));
      }

      // 4. Centerline dashed markings following the bridge slope
      for (let s = 1; s < segs; s += 2) {
        const x0 = -BRIDGE_HALF_SPAN + s * stepX;
        const x1 = x0 + stepX;
        const y0 = deckY(x0);
        const y1 = deckY(x1);
        const dash = new THREE.Mesh(new THREE.BoxGeometry(stepX * 0.72, 0.02, 0.28), dashMat);
        dash.position.set(rx + (x0 + x1) * 0.5, (y0 + y1) * 0.5 + 0.018, bz);
        dash.rotation.z = Math.atan2(y1 - y0, stepX);
        this.group.add(dash);
      }

      // 5. Bridge Piers in the river
      for (const px of [-24, 24]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(3.4, 10, bridgeW + 1.4), pierMat);
        pier.position.set(rx + px, 0.4, bz);
        this.group.add(pier);
      }

      // 6. Iconic Suspension Bridge (z = -100) with Parabolic Main Cables & Vertical Hangers
      if (bz === -100) {
        const towerX = 24;
        const towerTopY = 26.0;
        for (const px of [-towerX, towerX]) {
          for (const side of [-1, 1]) {
            const zEdge = bz + side * (bridgeW / 2 + 0.35);
            const tower = new THREE.Mesh(new THREE.BoxGeometry(2.2, 28, 2.2), towerMat);
            tower.position.set(rx + px, 12.2, zEdge);
            this.group.add(tower);

            const beacon = new THREE.Mesh(
              new THREE.SphereGeometry(0.6, 8, 8),
              new THREE.MeshBasicMaterial({ color: 0x00e5ff })
            );
            beacon.position.set(rx + px, towerTopY + 0.4, zEdge);
            this.group.add(beacon);
          }
          const crossbeam = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.0, bridgeW + 2.2), towerMat);
          crossbeam.position.set(rx + px, 21.5, bz);
          this.group.add(crossbeam);
        }

        // Parabolic main cables + vertical suspender hangers
        for (const side of [-1, 1]) {
          const zEdge = bz + side * (bridgeW / 2 + 0.35);
          const cablePts = [
            new THREE.Vector3(rx - BRIDGE_HALF_SPAN + 4, deckY(-BRIDGE_HALF_SPAN + 4) + 0.6, zEdge),
            new THREE.Vector3(rx - 44, 10.5, zEdge),
            new THREE.Vector3(rx - towerX, towerTopY - 0.5, zEdge),
            new THREE.Vector3(rx - 12, 16.0, zEdge),
            new THREE.Vector3(rx, 11.2, zEdge),
            new THREE.Vector3(rx + 12, 16.0, zEdge),
            new THREE.Vector3(rx + towerX, towerTopY - 0.5, zEdge),
            new THREE.Vector3(rx + 44, 10.5, zEdge),
            new THREE.Vector3(rx + BRIDGE_HALF_SPAN - 4, deckY(BRIDGE_HALF_SPAN - 4) + 0.6, zEdge)
          ];
          const mainCurve = new THREE.CatmullRomCurve3(cablePts);
          const mainCableGeo = new THREE.TubeGeometry(mainCurve, 48, 0.16, 6, false);
          this.group.add(new THREE.Mesh(mainCableGeo, cableMat));

          // Vertical suspender cables from main curve down to deck
          for (let i = 1; i < 16; i++) {
            const t = i / 16;
            const pt = mainCurve.getPointAt(t);
            const lx = pt.x - rx;
            if (Math.abs(Math.abs(lx) - towerX) < 3.5) continue;
            const dY = deckY(lx) + 0.4;
            if (pt.y > dY + 0.8) {
              const hanger = this._createCable(pt, new THREE.Vector3(pt.x, dY, zEdge), 0.055, cableMat);
              this.group.add(hanger);
            }
          }
        }
      } else {
        // Steel Arch ribs anchored cleanly onto bridge deck
        for (const side of [-1, 1]) {
          const arch = new THREE.Mesh(
            new THREE.TorusGeometry(26, 0.6, 6, 22, Math.PI),
            railMat
          );
          arch.position.set(rx, deckY(26) - 0.3, bz + side * (bridgeW / 2 + 0.12));
          this.group.add(arch);
        }
      }
    });
  }

  _buildCentralPark() {
    const pw = CENTRAL_PARK.maxX - CENTRAL_PARK.minX;
    const pd = CENTRAL_PARK.maxZ - CENTRAL_PARK.minZ;
    const cx = (CENTRAL_PARK.minX + CENTRAL_PARK.maxX) * 0.5;
    const cz = (CENTRAL_PARK.minZ + CENTRAL_PARK.maxZ) * 0.5;

    // Lush park grass lawn
    const lawn = new THREE.Mesh(
      new THREE.BoxGeometry(pw, 0.25, pd),
      new THREE.MeshStandardMaterial({ color: 0x103520, roughness: 0.92 })
    );
    lawn.position.set(cx, 0.04, cz);
    lawn.receiveShadow = true;
    this.group.add(lawn);

    // Park Perimeter Drive Loop (10m wide drivable loop inside Central Park)
    const loopMat = this.roadMaterial;
    const loopTop = new THREE.Mesh(new THREE.PlaneGeometry(pw - 36, 10), loopMat);
    loopTop.rotation.x = -Math.PI / 2;
    loopTop.position.set(cx, 0.18, CENTRAL_PARK.minZ + 22);
    this.group.add(loopTop);
    this.roadMeshes.push(loopTop);

    const loopBot = new THREE.Mesh(new THREE.PlaneGeometry(pw - 36, 10), loopMat);
    loopBot.rotation.x = -Math.PI / 2;
    loopBot.position.set(cx, 0.18, CENTRAL_PARK.maxZ - 22);
    this.group.add(loopBot);
    this.roadMeshes.push(loopBot);

    const loopL = new THREE.Mesh(new THREE.PlaneGeometry(10, pd - 36), loopMat);
    loopL.rotation.x = -Math.PI / 2;
    loopL.position.set(CENTRAL_PARK.minX + 22, 0.18, cz);
    this.group.add(loopL);
    this.roadMeshes.push(loopL);

    const loopR = new THREE.Mesh(new THREE.PlaneGeometry(10, pd - 36), loopMat);
    loopR.rotation.x = -Math.PI / 2;
    loopR.position.set(CENTRAL_PARK.maxX - 22, 0.18, cz);
    this.group.add(loopR);
    this.roadMeshes.push(loopR);

    // Central Park Illuminated Lake & Waterfall Feature
    const lake = new THREE.Mesh(
      new THREE.CircleGeometry(42, 24),
      this.waterMaterial
    );
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(cx, 0.22, cz);
    this.group.add(lake);

    // Waterfall Rock & Cascading Neon Water in Park Lake
    const rock = new THREE.Mesh(
      new THREE.BoxGeometry(16, 10, 6),
      new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.85 })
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
    const dashGeo = new THREE.PlaneGeometry(0.28, 4.5);
    dashGeo.rotateX(-Math.PI / 2);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xd9e2ec });

    const crossGeo = new THREE.PlaneGeometry(0.65, 3.6);
    crossGeo.rotateX(-Math.PI / 2);
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xe6edf5 });

    const dashMatrices = [];
    const crossMatrices = [];
    const dummy = new THREE.Object3D();

    // Dashed lines along N-S roads
    for (const x of MAJOR_ROADS_X) {
      for (let z = -WORLD_HALF_SIZE + 16; z < WORLD_HALF_SIZE - 10; z += 14) {
        if (MAJOR_ROADS_Z.some((rz) => Math.abs(z - rz) < 13)) continue;
        dummy.position.set(x, 0.025, z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        dashMatrices.push(dummy.matrix.clone());
      }
    }

    // Dashed lines along E-W roads (skip river)
    for (const z of MAJOR_ROADS_Z) {
      const rx = getRiverCenterX(z);
      for (let x = -WORLD_HALF_SIZE + 16; x < WORLD_HALF_SIZE - 10; x += 14) {
        if (MAJOR_ROADS_X.some((rx2) => Math.abs(x - rx2) < 13)) continue;
        if (Math.abs(x - rx) < BRIDGE_HALF_SPAN + 4) continue;
        dummy.position.set(x, 0.025, z);
        dummy.rotation.set(0, Math.PI / 2, 0);
        dummy.updateMatrix();
        dashMatrices.push(dummy.matrix.clone());
      }
    }

    // Crosswalks at major intersections
    for (const ix of MAJOR_ROADS_X) {
      for (const iz of MAJOR_ROADS_Z) {
        if (Math.abs(ix - getRiverCenterX(iz)) < BRIDGE_HALF_SPAN) continue;
        for (let s = -7; s <= 7; s += 2.2) {
          dummy.position.set(ix + s, 0.028, iz + 11.5);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          crossMatrices.push(dummy.matrix.clone());

          dummy.position.set(ix + s, 0.028, iz - 11.5);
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
      s.mesh.position.y = 4.2 - ((time * 2.8 + s.phase) % 1.2) * 0.7;
    }
  }
}
