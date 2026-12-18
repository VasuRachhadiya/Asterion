import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  MAJOR_ROADS_X,
  MAJOR_ROADS_Z,
  BRIDGE_HALF_SPAN,
  CENTRAL_PARK,
  getRiverCenterX,
  getDistrictAt,
  isOnRoadOrWaterOrPark
} from './CityLayout.js';

function createWindowTexture(style) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = style === 'industrial' ? '#1e222a' : style === 'residential' ? '#282d38' : '#0e1420';
  ctx.fillRect(0, 0, 256, 512);

  const cols = style === 'industrial' ? 6 : 12;
  const rows = style === 'industrial' ? 12 : 28;
  const cellW = 256 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    // Architectural floor slab band
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, r * cellH, 256, 3);

    for (let c = 0; c < cols; c++) {
      const lit = Math.random() > (style === 'industrial' ? 0.65 : 0.42);
      if (lit) {
        if (style === 'downtown') {
          ctx.fillStyle = Math.random() > 0.22 ? '#8be9ff' : '#ff79c6';
        } else if (style === 'industrial') {
          ctx.fillStyle = '#ffb86c';
        } else {
          ctx.fillStyle = Math.random() > 0.28 ? '#ffe5a3' : '#a8dcff';
        }
      } else {
        ctx.fillStyle = '#080c14';
      }
      ctx.fillRect(c * cellW + 3, r * cellH + 4, cellW - 6, cellH - 7);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArchitecturalModuleGeo(def) {
  const parts = [];
  const addPart = (geo, x = 0, y = 0, z = 0) => {
    const g = geo.toNonIndexed ? geo.toNonIndexed() : geo;
    g.translate(x, y, z);
    parts.push(g);
  };

  if (def.matType === 'downtown') {
    // Ground-floor podium + main tower + stepped crown + penthouse + spire
    addPart(new THREE.BoxGeometry(def.w + 3, 7, def.d + 3), 0, 3.5, 0);
    addPart(new THREE.BoxGeometry(def.w, def.h - 14, def.d), 0, 7 + (def.h - 14) / 2, 0);
    addPart(new THREE.BoxGeometry(def.w * 0.72, 9, def.d * 0.72), 0, def.h - 7 + 4.5, 0);
    addPart(new THREE.BoxGeometry(def.w * 0.38, 4, def.d * 0.38), 0, def.h + 4, 0);
    if (def.h > 75) {
      addPart(new THREE.CylinderGeometry(0.35, 0.7, 14, 6), 0, def.h + 13, 0);
    }
  } else if (def.matType === 'industrial') {
    // Industrial warehouse/factory + roof monitor + twin smokestacks
    addPart(new THREE.BoxGeometry(def.w, def.h, def.d), 0, def.h / 2, 0);
    addPart(new THREE.BoxGeometry(def.w * 0.6, 2.5, def.d * 0.45), 0, def.h + 1.25, 0);
    addPart(new THREE.CylinderGeometry(0.9, 1.2, 8, 8), -def.w * 0.3, def.h + 4, -def.d * 0.25);
    addPart(new THREE.CylinderGeometry(0.9, 1.2, 8, 8), -def.w * 0.15, def.h + 4, -def.d * 0.25);
  } else {
    // Residential home / apartment + cornice + pitched roof on smaller homes
    addPart(new THREE.BoxGeometry(def.w, def.h, def.d), 0, def.h / 2, 0);
    addPart(new THREE.BoxGeometry(def.w + 1.0, 0.8, def.d + 1.0), 0, def.h + 0.4, 0);
    if (def.h <= 16) {
      const roof = new THREE.ConeGeometry(Math.max(def.w, def.d) * 0.74, 5.5, 4);
      roof.rotateY(Math.PI / 4);
      addPart(roof, 0, def.h + 3.4, 0);
    } else {
      addPart(new THREE.BoxGeometry(def.w * 0.45, 2.5, def.d * 0.45), 0, def.h + 1.9, 0);
    }
  }

  const merged = mergeGeometries(parts, false);
  merged.computeVertexNormals();
  return merged;
}

export class Buildings {
  constructor(scene, collisionSystem) {
    this.scene = scene;
    this.collisionSystem = collisionSystem;
    this.group = new THREE.Group();
    this.group.name = 'CityBuildingsAndProps';

    this.downtownTex = createWindowTexture('downtown');
    this.industrialTex = createWindowTexture('industrial');
    this.residentialTex = createWindowTexture('residential');

    this.neonMeshes = [];
    this.lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff0cc });

    this._buildCityBlocks();
    this._buildStreetLampsAndSignals();
    this._buildTreesAndParkFoliage();

    this.scene.add(this.group);
  }

  _buildCityBlocks() {
    // 12 reusable building modules (4 Downtown/Midtown, 4 Industrial, 4 Brooklyn/Residential)
    const moduleDefs = [
      // Midtown & Downtown (0..3)
      { id: 0, w: 28, h: 86, d: 28, matType: 'downtown', neon: 0x00e5ff },
      { id: 1, w: 32, h: 64, d: 24, matType: 'downtown', neon: 0xff2a85 },
      { id: 2, w: 22, h: 118, d: 22, matType: 'downtown', neon: 0x38bdf8 },
      { id: 3, w: 34, h: 42, d: 30, matType: 'downtown', neon: 0xa855f7 },
      // West Harbor & Industrial (4..7)
      { id: 4, w: 38, h: 15, d: 26, matType: 'industrial', neon: 0xff9500 },
      { id: 5, w: 28, h: 24, d: 28, matType: 'industrial', neon: 0xffb703 },
      { id: 6, w: 34, h: 12, d: 20, matType: 'industrial', neon: 0xf97316 },
      { id: 7, w: 22, h: 32, d: 22, matType: 'industrial', neon: 0xef4444 },
      // Brooklyn Heights Residential (8..11)
      { id: 8, w: 20, h: 18, d: 20, matType: 'residential', neon: 0x22d3ee },
      { id: 9, w: 26, h: 28, d: 22, matType: 'residential', neon: 0x34d399 },
      { id: 10, w: 16, h: 12, d: 16, matType: 'residential', neon: 0xfbbf24 },
      { id: 11, w: 24, h: 15, d: 18, matType: 'residential', neon: 0xf472b6 }
    ];

    const buckets = moduleDefs.map(() => []);
    const neonPlacements = [];
    const sidewalkPlacements = [];

    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let x = -660; x <= 660; x += 56) {
      for (let z = -660; z <= 660; z += 56) {
        if (isOnRoadOrWaterOrPark(x, z, 20)) continue;
        // Reserve space for Railway corridor (x ≈ 645) and Landmarks (Hospital, Police, School, Mall)
        if (Math.abs(x - 645) < 32) continue;
        if (Math.hypot(x - 100, z + 200) < 42) continue;
        if (Math.hypot(x - 100, z) < 38) continue;
        if (Math.hypot(x - 100, z - 400) < 42) continue;
        if (Math.hypot(x - 300, z + 200) < 48) continue;

        const district = getDistrictAt(x, z);
        if (district === 'West Harbor & Industrial' && rand() > 0.72) {
          sidewalkPlacements.push({ x, z, w: 42, d: 42 });
          continue;
        }

        let candidates;
        if (district === 'Midtown & Downtown') candidates = [0, 1, 2, 3];
        else if (district === 'West Harbor & Industrial') candidates = [4, 5, 6, 7];
        else candidates = [8, 9, 10, 11];

        const modIdx = candidates[Math.floor(rand() * candidates.length)];
        const def = moduleDefs[modIdx];
        const rotY = Math.floor(rand() * 4) * (Math.PI / 2);
        const hScale = 0.85 + rand() * 0.45;

        buckets[modIdx].push({ x, z, rotY, hScale });
        sidewalkPlacements.push({ x, z, w: def.w + 10, d: def.d + 10 });

        const hw = (rotY % Math.PI === 0 ? def.w : def.d) * 0.5;
        const hd = (rotY % Math.PI === 0 ? def.d : def.w) * 0.5;
        this.collisionSystem.addStaticBox(x - hw, x + hw, z - hd, z + hd);

        if (rand() > 0.25) {
          neonPlacements.push({
            x,
            y: Math.min(8.5, def.h * hScale * 0.35),
            z,
            w: def.w * 0.55,
            d: def.d,
            rotY,
            color: def.neon
          });
        }
      }
    }

    const mats = {
      downtown: new THREE.MeshStandardMaterial({
        map: this.downtownTex,
        emissiveMap: this.downtownTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.78,
        roughness: 0.32,
        metalness: 0.48
      }),
      industrial: new THREE.MeshStandardMaterial({
        map: this.industrialTex,
        emissiveMap: this.industrialTex,
        emissive: 0xffd2a0,
        emissiveIntensity: 0.45,
        roughness: 0.75,
        metalness: 0.25
      }),
      residential: new THREE.MeshStandardMaterial({
        map: this.residentialTex,
        emissiveMap: this.residentialTex,
        emissive: 0xffe8c2,
        emissiveIntensity: 0.58,
        roughness: 0.65,
        metalness: 0.1
      })
    };

    const dummy = new THREE.Object3D();
    moduleDefs.forEach((def, idx) => {
      const list = buckets[idx];
      if (list.length === 0) return;

      const geo = createArchitecturalModuleGeo(def);
      const inst = new THREE.InstancedMesh(geo, mats[def.matType], list.length);
      inst.castShadow = false;
      inst.receiveShadow = false;

      list.forEach((item, i) => {
        dummy.position.set(item.x, 0, item.z);
        dummy.rotation.set(0, item.rotY, 0);
        dummy.scale.set(1, item.hScale, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      this.group.add(inst);
    });

    if (sidewalkPlacements.length > 0) {
      const swGeo = new THREE.BoxGeometry(1, 0.22, 1);
      const swMat = new THREE.MeshStandardMaterial({ color: 0x222733, roughness: 0.85 });
      const swInst = new THREE.InstancedMesh(swGeo, swMat, sidewalkPlacements.length);
      swInst.receiveShadow = true;
      sidewalkPlacements.forEach((s, i) => {
        dummy.position.set(s.x, 0.05, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s.w, 1, s.d);
        dummy.updateMatrix();
        swInst.setMatrixAt(i, dummy.matrix);
      });
      this.group.add(swInst);
    }

    if (neonPlacements.length > 0) {
      const neonGeo = new THREE.BoxGeometry(1, 1.5, 0.28);
      const neonMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const neonInst = new THREE.InstancedMesh(neonGeo, neonMat, neonPlacements.length);
      const col = new THREE.Color();

      neonPlacements.forEach((n, i) => {
        const offset = n.d * 0.5 + 0.22;
        const ox = Math.sin(n.rotY) * offset;
        const oz = Math.cos(n.rotY) * offset;
        dummy.position.set(n.x + ox, n.y, n.z + oz);
        dummy.rotation.set(0, n.rotY, 0);
        dummy.scale.set(n.w, 1, 1);
        dummy.updateMatrix();
        neonInst.setMatrixAt(i, dummy.matrix);
        col.setHex(n.color);
        neonInst.setColorAt(i, col);
      });
      neonInst.instanceColor.needsUpdate = true;
      this.group.add(neonInst);
      this.neonMeshes.push(neonInst);
    }
  }

  _buildStreetLampsAndSignals() {
    const positions = [];
    for (const rx of MAJOR_ROADS_X) {
      for (let z = -680; z <= 680; z += 55) {
        if (MAJOR_ROADS_Z.some((rz) => Math.abs(z - rz) < 16)) continue;
        positions.push({ x: rx + 10.2, z, rotY: Math.PI });
        positions.push({ x: rx - 10.2, z, rotY: 0 });
      }
    }

    const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 6.5, 6);
    poleGeo.translate(0, 3.25, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x323946, metalness: 0.7, roughness: 0.4 });
    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, positions.length);

    const headGeo = new THREE.BoxGeometry(1.0, 0.2, 0.38);
    const headInst = new THREE.InstancedMesh(headGeo, this.lampHeadMat, positions.length);

    const dummy = new THREE.Object3D();
    positions.forEach((p, i) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x + (p.rotY === 0 ? 0.55 : -0.55), 6.5, p.z);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);
    });

    this.group.add(poleInst);
    this.group.add(headInst);

    // Intersection Traffic Signals
    const sigPos = [];
    for (const ix of MAJOR_ROADS_X) {
      for (const iz of MAJOR_ROADS_Z) {
        if (Math.abs(ix - getRiverCenterX(iz)) < BRIDGE_HALF_SPAN) continue;
        sigPos.push({ x: ix + 10.5, z: iz + 10.5 });
      }
    }

    const sigPostGeo = new THREE.CylinderGeometry(0.10, 0.12, 4.6, 6);
    sigPostGeo.translate(0, 2.3, 0);
    const sigPostInst = new THREE.InstancedMesh(sigPostGeo, poleMat, sigPos.length);

    const sigLightGeo = new THREE.BoxGeometry(0.45, 1.1, 0.45);
    const sigLightMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const sigLightInst = new THREE.InstancedMesh(sigLightGeo, sigLightMat, sigPos.length);

    sigPos.forEach((s, i) => {
      dummy.position.set(s.x, 0, s.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sigPostInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(s.x, 4.6, s.z);
      dummy.updateMatrix();
      sigLightInst.setMatrixAt(i, dummy.matrix);
    });
    this.group.add(sigPostInst);
    this.group.add(sigLightInst);
  }

  _buildTreesAndParkFoliage() {
    const treePositions = [];
    const parkCx = (CENTRAL_PARK.minX + CENTRAL_PARK.maxX) * 0.5;
    const parkCz = (CENTRAL_PARK.minZ + CENTRAL_PARK.maxZ) * 0.5;

    // Dense trees inside Central Park (avoiding loop road & central lake)
    for (let x = CENTRAL_PARK.minX + 36; x <= CENTRAL_PARK.maxX - 36; x += 22) {
      for (let z = CENTRAL_PARK.minZ + 36; z <= CENTRAL_PARK.maxZ - 36; z += 22) {
        const distLake = Math.hypot(x - parkCx, z - parkCz);
        if (distLake < 52) continue;
        if ((Math.abs(x * 3 + z * 5) % 7) < 4) {
          treePositions.push({ x, z, scale: 0.9 + ((Math.abs(x + z) % 5) * 0.14) });
        }
      }
    }

    // Street trees in Brooklyn Heights
    for (let x = 20; x <= 680; x += 48) {
      for (let z = 320; z <= 680; z += 48) {
        if (isOnRoadOrWaterOrPark(x, z, 14)) continue;
        if ((Math.abs(x + z) % 3) === 0) {
          treePositions.push({ x, z, scale: 0.95 });
        }
      }
    }

    if (treePositions.length === 0) return;

    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 2.6, 6);
    trunkGeo.translate(0, 1.3, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.9 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);

    const crownGeo = new THREE.ConeGeometry(2.1, 4.8, 7);
    crownGeo.translate(0, 4.4, 0);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x165b33, roughness: 0.85 });
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);

    const dummy = new THREE.Object3D();
    treePositions.forEach((t, i) => {
      dummy.position.set(t.x, 0, t.z);
      dummy.rotation.set(0, (i * 1.1) % Math.PI, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      crownInst.setMatrixAt(i, dummy.matrix);
    });

    this.group.add(trunkInst);
    this.group.add(crownInst);
  }

  setComparisonMode(isBasic) {
    this.neonMeshes.forEach((m) => {
      m.visible = !isBasic;
    });
    this.lampHeadMat.color.setHex(isBasic ? 0x555555 : 0xfff0cc);
  }
}
