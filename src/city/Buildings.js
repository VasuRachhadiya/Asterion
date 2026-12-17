import * as THREE from 'three';
import {
  WORLD_HALF_SIZE,
  MAJOR_ROADS,
  MINOR_ROADS_X,
  MINOR_ROADS_Z,
  CANAL_Z,
  CANAL_HALF_WIDTH,
  getDistrictAt,
  isOnRoadOrCanal
} from './CityLayout.js';

function createWindowTexture(style) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Base wall color
  ctx.fillStyle = style === 'industrial' ? '#1c2026' : style === 'residential' ? '#242934' : '#101520';
  ctx.fillRect(0, 0, 128, 256);

  const cols = style === 'industrial' ? 4 : 8;
  const rows = style === 'industrial' ? 8 : 16;
  const cellW = 128 / cols;
  const cellH = 256 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random() > (style === 'industrial' ? 0.68 : 0.42);
      if (lit) {
        if (style === 'downtown') {
          ctx.fillStyle = Math.random() > 0.25 ? '#7fe8ff' : '#ff70c8';
        } else if (style === 'industrial') {
          ctx.fillStyle = '#ffaa44';
        } else {
          ctx.fillStyle = Math.random() > 0.3 ? '#ffe099' : '#9ed8ff';
        }
      } else {
        ctx.fillStyle = '#090c12';
      }
      ctx.fillRect(c * cellW + 3, r * cellH + 3, cellW - 6, cellH - 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
    this.enhancedMaterials = [];

    this._buildCityBlocks();
    this._buildStreetLamps();
    this._buildTreesAndParks();
    this._buildStreetSigns();

    this.scene.add(this.group);
  }

  _buildCityBlocks() {
    // 12 reusable building module definitions (4 per district)
    const moduleDefs = [
      // Downtown (0..3)
      { id: 0, district: 'Downtown', w: 22, h: 64, d: 22, matType: 'downtown', neon: 0x00e5ff },
      { id: 1, district: 'Downtown', w: 26, h: 48, d: 20, matType: 'downtown', neon: 0xff2a85 },
      { id: 2, district: 'Downtown', w: 18, h: 82, d: 18, matType: 'downtown', neon: 0x38bdf8 },
      { id: 3, district: 'Downtown', w: 28, h: 32, d: 26, matType: 'downtown', neon: 0xa855f7 },
      // Industrial Zone (4..7)
      { id: 4, district: 'Industrial Zone', w: 34, h: 14, d: 24, matType: 'industrial', neon: 0xff9500 },
      { id: 5, district: 'Industrial Zone', w: 26, h: 22, d: 26, matType: 'industrial', neon: 0xffb703 },
      { id: 6, district: 'Industrial Zone', w: 30, h: 11, d: 18, matType: 'industrial', neon: 0xf97316 },
      { id: 7, district: 'Industrial Zone', w: 20, h: 28, d: 20, matType: 'industrial', neon: 0xef4444 },
      // Residential Zone (8..11)
      { id: 8, district: 'Residential Zone', w: 16, h: 16, d: 16, matType: 'residential', neon: 0x22d3ee },
      { id: 9, district: 'Residential Zone', w: 22, h: 24, d: 18, matType: 'residential', neon: 0x34d399 },
      { id: 10, district: 'Residential Zone', w: 14, h: 10, d: 14, matType: 'residential', neon: 0xfbbf24 },
      { id: 11, district: 'Residential Zone', w: 20, h: 12, d: 15, matType: 'residential', neon: 0xf472b6 }
    ];

    const buckets = moduleDefs.map(() => []);
    const neonPlacements = [];
    const sidewalkPlacements = [];

    //Deterministic pseudo-random helper
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Place buildings in block cells between roads
    for (let x = -410; x <= 410; x += 48) {
      for (let z = -410; z <= 410; z += 48) {
        if (isOnRoadOrCanal(x, z, 15)) continue;

        const district = getDistrictAt(x, z);
        // Leave a green park in Residential Zone around (112, 185) and (185, 260)
        if (district === 'Residential Zone' && x > 60 && x < 240 && z > 150 && z < 300 && rand() > 0.55) {
          sidewalkPlacements.push({ x, z, w: 36, d: 36, isPark: true });
          continue;
        }

        // Leave a parking / loading yard in Industrial Zone
        if (district === 'Industrial Zone' && rand() > 0.72) {
          sidewalkPlacements.push({ x, z, w: 38, d: 38, isPark: false });
          continue;
        }

        let candidates;
        if (district === 'Downtown') candidates = [0, 1, 2, 3];
        else if (district === 'Industrial Zone') candidates = [4, 5, 6, 7];
        else candidates = [8, 9, 10, 11];

        const modIdx = candidates[Math.floor(rand() * candidates.length)];
        const def = moduleDefs[modIdx];
        const rotY = Math.floor(rand() * 4) * (Math.PI / 2);
        const hScale = 0.85 + rand() * 0.45;

        buckets[modIdx].push({ x, z, rotY, hScale });
        sidewalkPlacements.push({ x, z, w: def.w + 8, d: def.d + 8, isPark: false });

        // Register AABB collider
        const hw = (rotY % Math.PI === 0 ? def.w : def.d) * 0.5;
        const hd = (rotY % Math.PI === 0 ? def.d : def.w) * 0.5;
        this.collisionSystem.addStaticBox(x - hw, x + hw, z - hd, z + hd);

        // Neon shop sign on lower facade
        if (rand() > 0.25) {
          neonPlacements.push({
            x,
            y: Math.min(7.5, def.h * hScale * 0.35),
            z,
            w: def.w * 0.55,
            d: def.d,
            rotY,
            color: def.neon
          });
        }
      }
    }

    // Create InstancedMesh per building module (only 12 draw calls for ALL buildings!)
    const mats = {
      downtown: new THREE.MeshStandardMaterial({
        map: this.downtownTex,
        emissiveMap: this.downtownTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.75,
        roughness: 0.35,
        metalness: 0.45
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
        emissiveIntensity: 0.55,
        roughness: 0.65,
        metalness: 0.1
      })
    };

    const dummy = new THREE.Object3D();
    moduleDefs.forEach((def, idx) => {
      const list = buckets[idx];
      if (list.length === 0) return;

      const geo = new THREE.BoxGeometry(def.w, def.h, def.d);
      geo.translate(0, def.h / 2, 0);
      const inst = new THREE.InstancedMesh(geo, mats[def.matType], list.length);
      inst.castShadow = true;
      inst.receiveShadow = true;

      list.forEach((item, i) => {
        dummy.position.set(item.x, 0, item.z);
        dummy.rotation.set(0, item.rotY, 0);
        dummy.scale.set(1, item.hScale, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      this.group.add(inst);
    });

    // Sidewalk & Park Base Pads (2 instanced meshes)
    const swList = sidewalkPlacements.filter((s) => !s.isPark);
    const parkList = sidewalkPlacements.filter((s) => s.isPark);

    if (swList.length > 0) {
      const swGeo = new THREE.BoxGeometry(1, 0.22, 1);
      const swMat = new THREE.MeshStandardMaterial({ color: 0x222733, roughness: 0.85 });
      const swInst = new THREE.InstancedMesh(swGeo, swMat, swList.length);
      swInst.receiveShadow = true;
      swList.forEach((s, i) => {
        dummy.position.set(s.x, 0.05, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s.w, 1, s.d);
        dummy.updateMatrix();
        swInst.setMatrixAt(i, dummy.matrix);
      });
      this.group.add(swInst);
    }

    if (parkList.length > 0) {
      const pkGeo = new THREE.BoxGeometry(1, 0.24, 1);
      const pkMat = new THREE.MeshStandardMaterial({ color: 0x133822, roughness: 0.9 });
      const pkInst = new THREE.InstancedMesh(pkGeo, pkMat, parkList.length);
      pkInst.receiveShadow = true;
      parkList.forEach((s, i) => {
        dummy.position.set(s.x, 0.06, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s.w, 1, s.d);
        dummy.updateMatrix();
        pkInst.setMatrixAt(i, dummy.matrix);
      });
      this.group.add(pkInst);
    }

    // Neon Shop Signs (1 InstancedMesh with per-instance color!)
    if (neonPlacements.length > 0) {
      const neonGeo = new THREE.BoxGeometry(1, 1.4, 0.25);
      const neonMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const neonInst = new THREE.InstancedMesh(neonGeo, neonMat, neonPlacements.length);
      const col = new THREE.Color();

      neonPlacements.forEach((n, i) => {
        const offset = n.d * 0.5 + 0.2;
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

  _buildStreetLamps() {
    const positions = [];
    for (const rx of MAJOR_ROADS) {
      for (let z = -390; z <= 390; z += 45) {
        if (MAJOR_ROADS.some((rz) => Math.abs(z - rz) < 15)) continue;
        if (Math.abs(z - CANAL_Z) < 35) continue;
        positions.push({ x: rx + 9.2, z, rotY: Math.PI });
        positions.push({ x: rx - 9.2, z, rotY: 0 });
      }
    }

    const poleGeo = new THREE.CylinderGeometry(0.10, 0.14, 6.2, 6);
    poleGeo.translate(0, 3.1, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x323946, metalness: 0.7, roughness: 0.4 });
    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, positions.length);

    const headGeo = new THREE.BoxGeometry(0.9, 0.18, 0.35);
    const headInst = new THREE.InstancedMesh(headGeo, this.lampHeadMat, positions.length);

    const dummy = new THREE.Object3D();
    positions.forEach((p, i) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x + (p.rotY === 0 ? 0.5 : -0.5), 6.2, p.z);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);
    });

    this.group.add(poleInst);
    this.group.add(headInst);
  }

  _buildTreesAndParks() {
    const treePositions = [];
    for (let x = -130; x <= 410; x += 32) {
      for (let z = -30; z <= 410; z += 32) {
        if (isOnRoadOrCanal(x, z, 10)) continue;
        // More trees in Residential Zone
        if (z > CANAL_Z + 20 || Math.abs(x) < 140) {
          if ((Math.abs(x * 7 + z * 13) % 10) < 4) {
            treePositions.push({ x, z, scale: 0.8 + ((Math.abs(x + z) % 5) * 0.12) });
          }
        }
      }
    }

    if (treePositions.length === 0) return;

    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 2.4, 6);
    trunkGeo.translate(0, 1.2, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.9 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);

    const crownGeo = new THREE.ConeGeometry(1.9, 4.4, 7);
    crownGeo.translate(0, 4.1, 0);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x184d2b, roughness: 0.85 });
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

  _buildStreetSigns() {
    const signPositions = [];
    for (const rx of MAJOR_ROADS) {
      for (const rz of MAJOR_ROADS) {
        signPositions.push({ x: rx + 9.5, z: rz + 9.5 });
      }
    }
    const postGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.8, 6);
    postGeo.translate(0, 1.4, 0);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x8b95a5, metalness: 0.8 });
    const postInst = new THREE.InstancedMesh(postGeo, postMat, signPositions.length);

    const boardGeo = new THREE.BoxGeometry(0.65, 0.65, 0.06);
    const boardMat = new THREE.MeshBasicMaterial({ color: 0x00d8ff });
    const boardInst = new THREE.InstancedMesh(boardGeo, boardMat, signPositions.length);

    const dummy = new THREE.Object3D();
    signPositions.forEach((s, i) => {
      dummy.position.set(s.x, 0, s.z);
      dummy.rotation.set(0, Math.PI / 4, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(s.x, 2.7, s.z);
      dummy.updateMatrix();
      boardInst.setMatrixAt(i, dummy.matrix);
    });

    this.group.add(postInst);
    this.group.add(boardInst);
  }

  setComparisonMode(isBasic) {
    this.neonMeshes.forEach((m) => {
      m.visible = !isBasic;
    });
    this.lampHeadMat.color.setHex(isBasic ? 0x555555 : 0xfff0cc);
  }
}
