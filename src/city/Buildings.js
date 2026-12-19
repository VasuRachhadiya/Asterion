import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  MAJOR_ROADS_X,
  MAJOR_ROADS_Z,
  BRIDGE_HALF_SPAN,
  CENTRAL_PARK,
  getRiverCenterX,
  getDistrictAt,
  isOnRoadOrWaterOrPark,
  getIntersectionLight
} from './CityLayout.js';

function createFacadeTexture(style) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (style === 'downtown') {
    ctx.fillStyle = '#0c1320';
    ctx.fillRect(0, 0, 256, 512);
    const cols = 12;
    const rows = 30;
    const cw = 256 / cols;
    const ch = 512 / rows;

    for (let r = 0; r < rows; r++) {
      // Realistic dark mechanical floors every 10th floor
      const isMech = r === 0 || r === 10 || r === 20;
      ctx.fillStyle = '#05080f';
      ctx.fillRect(0, r * ch, 256, 3);
      if (isMech) {
        ctx.fillStyle = '#0a0f18';
        ctx.fillRect(0, r * ch + 3, 256, ch - 3);
        continue;
      }
      // Entire office suites lit together rather than noisy confetti
      const floorLitBias = Math.random() > 0.35 ? 0.55 : 0.16;
      const floorHue = Math.random() > 0.25 ? '#9ce9ff' : Math.random() > 0.5 ? '#ffe7b3' : '#ff99d6';
      for (let c = 0; c < cols; c++) {
        if (Math.random() < floorLitBias) {
          ctx.fillStyle = floorHue;
        } else {
          ctx.fillStyle = '#080e18';
        }
        ctx.fillRect(c * cw + 2, r * ch + 4, cw - 4, ch - 6);
      }
    }
  } else if (style === 'industrial') {
    ctx.fillStyle = '#20252d';
    ctx.fillRect(0, 0, 256, 512);
    // Corrugated vertical siding ribs
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.18)';
      ctx.fillRect(x, 0, 4, 512);
    }
    // Amber clerestory factory windows
    for (let r = 1; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        ctx.fillStyle = Math.random() > 0.4 ? '#ffbe6e' : '#0f141c';
        ctx.fillRect(c * 42 + 6, r * 72 + 12, 30, 18);
      }
    }
    // Bottom hazard stripe band
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 492, 256, 20);
    ctx.fillStyle = '#14171d';
    for (let x = -20; x < 276; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 512);
      ctx.lineTo(x + 12, 492);
      ctx.lineTo(x + 24, 492);
      ctx.lineTo(x + 12, 512);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Residential warm brick / stucco facade with cozy curtains
    ctx.fillStyle = '#2e2a2c';
    ctx.fillRect(0, 0, 256, 512);
    const cols = 6;
    const rows = 14;
    const cw = 256 / cols;
    const ch = 512 / rows;
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = '#1a1719';
      ctx.fillRect(0, r * ch, 256, 4);
      for (let c = 0; c < cols; c++) {
        const lit = Math.random() > 0.42;
        ctx.fillStyle = lit ? (Math.random() > 0.3 ? '#ffd89b' : '#b2dcff') : '#0b0e15';
        ctx.fillRect(c * cw + 8, r * ch + 9, cw - 16, ch - 15);
        // Dark window mullion cross
        ctx.fillStyle = '#1a1719';
        ctx.fillRect(c * cw + cw * 0.5 - 1, r * ch + 9, 2, ch - 15);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBillboardTexture(title, sub, accent) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#090e1c';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.fillStyle = accent;
  ctx.font = 'bold 34px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 62);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 16px Segoe UI, sans-serif';
  ctx.fillText(sub, 128, 96);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Separates windowed wall geometry from solid roof/podium/spire geometry
 * so windows NEVER appear diagonally on pitched roofs, smokestacks, or spires!
 */
function createSplitBuildingModule(def) {
  const wallParts = [];
  const roofParts = [];

  const add = (target, geo, x = 0, y = 0, z = 0) => {
    const g = geo.toNonIndexed ? geo.toNonIndexed() : geo;
    g.translate(x, y, z);
    target.push(g);
  };

  if (def.matType === 'downtown') {
    // Windowed main shaft & stepped upper tier
    add(wallParts, new THREE.BoxGeometry(def.w, def.h - 14, def.d), 0, 7 + (def.h - 14) / 2, 0);
    add(wallParts, new THREE.BoxGeometry(def.w * 0.72, 9, def.d * 0.72), 0, def.h - 7 + 4.5, 0);
    // Solid architectural podium, ledge caps, mechanical penthouse & spire
    add(roofParts, new THREE.BoxGeometry(def.w + 3.4, 7, def.d + 3.4), 0, 3.5, 0);
    add(roofParts, new THREE.BoxGeometry(def.w + 0.8, 0.9, def.d + 0.8), 0, def.h - 7, 0);
    add(roofParts, new THREE.BoxGeometry(def.w * 0.40, 4.2, def.d * 0.40), 0, def.h + 4.1, 0);
    if (def.h > 75) {
      add(roofParts, new THREE.CylinderGeometry(0.3, 0.75, 16, 6), 0, def.h + 14, 0);
    }
  } else if (def.matType === 'industrial') {
    add(wallParts, new THREE.BoxGeometry(def.w, def.h, def.d), 0, def.h / 2, 0);
    add(roofParts, new THREE.BoxGeometry(def.w + 0.8, 0.8, def.d + 0.8), 0, def.h + 0.4, 0);
    add(roofParts, new THREE.BoxGeometry(def.w * 0.62, 2.4, def.d * 0.45), 0, def.h + 1.6, 0);
    add(roofParts, new THREE.CylinderGeometry(0.85, 1.2, 9, 8), -def.w * 0.30, def.h + 4.5, -def.d * 0.25);
    add(roofParts, new THREE.CylinderGeometry(0.85, 1.2, 9, 8), -def.w * 0.14, def.h + 4.5, -def.d * 0.25);
  } else {
    add(wallParts, new THREE.BoxGeometry(def.w, def.h, def.d), 0, def.h / 2, 0);
    add(roofParts, new THREE.BoxGeometry(def.w + 1.0, 0.7, def.d + 1.0), 0, def.h + 0.35, 0);
    if (def.h <= 16) {
      const roof = new THREE.ConeGeometry(Math.max(def.w, def.d) * 0.74, 5.2, 4);
      roof.rotateY(Math.PI / 4);
      add(roofParts, roof, 0, def.h + 3.25, 0);
    } else {
      add(roofParts, new THREE.BoxGeometry(def.w * 0.42, 2.6, def.d * 0.42), 0, def.h + 1.9, 0);
    }
  }

  const wallGeo = mergeGeometries(wallParts, false);
  wallGeo.computeVertexNormals();
  const roofGeo = mergeGeometries(roofParts, false);
  roofGeo.computeVertexNormals();
  return { wallGeo, roofGeo };
}

export class Buildings {
  constructor(scene, collisionSystem) {
    this.scene = scene;
    this.collisionSystem = collisionSystem;
    this.group = new THREE.Group();
    this.group.name = 'CityBuildingsAndProps';

    this.downtownTex = createFacadeTexture('downtown');
    this.industrialTex = createFacadeTexture('industrial');
    this.residentialTex = createFacadeTexture('residential');

    this.neonMeshes = [];
    this.lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xffe8c2 });
    this.sigZRed = new THREE.MeshBasicMaterial({ color: 0x330810 });
    this.sigZYel = new THREE.MeshBasicMaterial({ color: 0x332605 });
    this.sigZGrn = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    this.sigXRed = new THREE.MeshBasicMaterial({ color: 0xff2233 });
    this.sigXYel = new THREE.MeshBasicMaterial({ color: 0x332605 });
    this.sigXGrn = new THREE.MeshBasicMaterial({ color: 0x0a2e18 });
    this.beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2244 });
    this.streetLamps = [];
    this.lampsByRoadX = new Map();
    this.fallingLamps = [];
    this.lastPoleHit = null;
    this._lampYAxis = new THREE.Vector3(0, 1, 0);
    this._lampAxis = new THREE.Vector3();
    this._lampPos = new THREE.Vector3();
    this._lampScale = new THREE.Vector3(1, 1, 1);
    this._lampQuatYaw = new THREE.Quaternion();
    this._lampQuatTip = new THREE.Quaternion();
    this._lampMat4 = new THREE.Matrix4();

    this._buildCityBlocks();
    this._buildStreetLampsAndSignals();
    this._buildTreesAndParkFoliage();
    this._buildBillboards();

    this.scene.add(this.group);
  }

  _buildCityBlocks() {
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
    const beaconPlacements = [];
    const sidewalkPlacements = [];

    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let x = -660; x <= 660; x += 56) {
      for (let z = -660; z <= 660; z += 56) {
        if (isOnRoadOrWaterOrPark(x, z, 20)) continue;
        // Reserve clean footprints for Railway Corridor & ALL Real-World Landmarks
        if (Math.abs(x - 645) < 34) continue;
        if (Math.hypot(x - 100, z + 200) < 46) continue; // Hospital
        if (Math.hypot(x - 100, z) < 42) continue;       // Police Precinct
        if (Math.hypot(x - 100, z - 400) < 48) continue; // School
        if (Math.hypot(x - 300, z + 200) < 52) continue; // Shopping Mall & Market
        if (Math.hypot(x + 20, z + 240) < 36) continue;  // Apex Fuel Station
        if (Math.hypot(x - 300, z - 400) < 42) continue; // Fire Station
        if (Math.hypot(x - 100, z - 200) < 64) continue; // Asterion Amusement Park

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
        const hScale = 0.85 + rand() * 0.42;

        buckets[modIdx].push({ x, z, rotY, hScale });
        sidewalkPlacements.push({ x, z, w: def.w + 10, d: def.d + 10 });

        const pad = def.matType === 'downtown' ? 1.7 : 0;
        const hw = (rotY % Math.PI === 0 ? def.w : def.d) * 0.5 + pad;
        const hd = (rotY % Math.PI === 0 ? def.d : def.w) * 0.5 + pad;
        this.collisionSystem.addStaticBox(x - hw, x + hw, z - hd, z + hd);

        if (def.matType === 'downtown' && def.h > 75) {
          beaconPlacements.push({ x, y: (def.h + 22) * hScale, z });
        }

        if (rand() > 0.22) {
          const isDT = def.matType === 'downtown';
          neonPlacements.push({
            x,
            y: isDT ? Math.max(9.5, Math.min(14, def.h * hScale * 0.32)) : Math.min(8.0, def.h * hScale * 0.45),
            z,
            w: def.w * 0.56,
            d: def.d,
            rotY,
            color: def.neon
          });
        }
      }
    }

    const wallMats = {
      downtown: new THREE.MeshStandardMaterial({
        map: this.downtownTex,
        emissiveMap: this.downtownTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.82,
        roughness: 0.22,
        metalness: 0.65
      }),
      industrial: new THREE.MeshStandardMaterial({
        map: this.industrialTex,
        emissiveMap: this.industrialTex,
        emissive: 0xffc88a,
        emissiveIntensity: 0.42,
        roughness: 0.72,
        metalness: 0.32
      }),
      residential: new THREE.MeshStandardMaterial({
        map: this.residentialTex,
        emissiveMap: this.residentialTex,
        emissive: 0xffe4b8,
        emissiveIntensity: 0.55,
        roughness: 0.68,
        metalness: 0.08
      })
    };

    const roofMats = {
      downtown: new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.42, metalness: 0.55 }),
      industrial: new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.78, metalness: 0.35 }),
      residential: new THREE.MeshStandardMaterial({ color: 0x3b2420, roughness: 0.88, metalness: 0.05 })
    };

    const dummy = new THREE.Object3D();
    moduleDefs.forEach((def, idx) => {
      const list = buckets[idx];
      if (list.length === 0) return;

      const { wallGeo, roofGeo } = createSplitBuildingModule(def);
      const wallInst = new THREE.InstancedMesh(wallGeo, wallMats[def.matType], list.length);
      const roofInst = new THREE.InstancedMesh(roofGeo, roofMats[def.matType], list.length);

      list.forEach((item, i) => {
        dummy.position.set(item.x, 0, item.z);
        dummy.rotation.set(0, item.rotY, 0);
        dummy.scale.set(1, item.hScale, 1);
        dummy.updateMatrix();
        wallInst.setMatrixAt(i, dummy.matrix);
        roofInst.setMatrixAt(i, dummy.matrix);
      });
      this.group.add(wallInst);
      this.group.add(roofInst);
    });

    // Sidewalk Pads
    if (sidewalkPlacements.length > 0) {
      const swGeo = new THREE.BoxGeometry(1, 0.22, 1);
      const swMat = new THREE.MeshStandardMaterial({ color: 0x242a36, roughness: 0.82 });
      const swInst = new THREE.InstancedMesh(swGeo, swMat, sidewalkPlacements.length);
      sidewalkPlacements.forEach((s, i) => {
        dummy.position.set(s.x, 0.04, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s.w, 1, s.d);
        dummy.updateMatrix();
        swInst.setMatrixAt(i, dummy.matrix);
      });
      this.group.add(swInst);
    }

    // Neon Shop Fascia Signs
    if (neonPlacements.length > 0) {
      const neonGeo = new THREE.BoxGeometry(1, 1.35, 0.28);
      const neonMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const neonInst = new THREE.InstancedMesh(neonGeo, neonMat, neonPlacements.length);
      const col = new THREE.Color();

      neonPlacements.forEach((n, i) => {
        const offset = n.d * 0.5 + 0.24;
        dummy.position.set(n.x + Math.sin(n.rotY) * offset, n.y, n.z + Math.cos(n.rotY) * offset);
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

    // Blinking Rooftop Aviation Warning Beacons
    if (beaconPlacements.length > 0) {
      const bGeo = new THREE.SphereGeometry(0.95, 6, 6);
      const bInst = new THREE.InstancedMesh(bGeo, this.beaconMat, beaconPlacements.length);
      beaconPlacements.forEach((b, i) => {
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bInst.setMatrixAt(i, dummy.matrix);
      });
      this.group.add(bInst);
    }
  }

  _buildBillboards() {
    const ads = [
      { x: 35, y: 24, z: -145, rotY: 0, title: 'ASTERION', sub: 'NIGHT GRAND PRIX', accent: '#00e5ff' },
      { x: -35, y: 22, z: -310, rotY: 0, title: 'VELOCITY', sub: 'HYPER PERFORMANCE', accent: '#ff2a85' },
      { x: 195, y: 26, z: -120, rotY: -Math.PI / 2, title: 'NEO RAMEN', sub: 'OPEN 24 HOURS', accent: '#fbbf24' },
      { x: 165, y: 20, z: -315, rotY: Math.PI / 2, title: 'PULSE AUDIO', sub: 'STUDIO SOUND', accent: '#a855f7' }
    ];
    for (const a of ads) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(18, 9, 0.5),
        new THREE.MeshBasicMaterial({ map: createBillboardTexture(a.title, a.sub, a.accent) })
      );
      mesh.position.set(a.x, a.y, a.z);
      mesh.rotation.y = a.rotY;
      this.group.add(mesh);
      this.neonMeshes.push(mesh);
    }
  }

  _buildStreetLampsAndSignals() {
    const positions = [];
    for (const rx of MAJOR_ROADS_X) {
      for (let z = -660; z <= 660; z += 55) {
        if (MAJOR_ROADS_Z.some((rz) => Math.abs(z - rz) < 16)) continue;
        positions.push({ x: rx + 10.2, z, rotY: Math.PI, rx });
        positions.push({ x: rx - 10.2, z, rotY: 0, rx });
      }
    }

    const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 6.8, 6);
    poleGeo.translate(0, 3.4, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x333c4a, metalness: 0.72, roughness: 0.38 });
    this.poleInst = new THREE.InstancedMesh(poleGeo, poleMat, positions.length);
    this.poleInst.frustumCulled = false;

    // Anchor lamp head in the same local space as its pole so both fall together!
    const headGeo = new THREE.BoxGeometry(1.1, 0.18, 0.42);
    headGeo.translate(0.65, 6.8, 0);
    this.headInst = new THREE.InstancedMesh(headGeo, this.lampHeadMat, positions.length);
    this.headInst.frustumCulled = false;

    const dummy = new THREE.Object3D();
    positions.forEach((p, i) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      this.poleInst.setMatrixAt(i, dummy.matrix);
      this.headInst.setMatrixAt(i, dummy.matrix);

      const lamp = {
        index: i,
        x: p.x,
        z: p.z,
        rotY: p.rotY,
        roadX: p.rx,
        state: 'intact', // 'intact' | 'falling' | 'down'
        fallDirX: 0,
        fallDirZ: 1,
        angle: 0,
        angVel: 0,
        flyX: p.x,
        flyY: 0,
        flyZ: p.z,
        vx: 0,
        vy: 0,
        vz: 0,
        bounced: false
      };
      this.streetLamps.push(lamp);
      if (!this.lampsByRoadX.has(p.rx)) this.lampsByRoadX.set(p.rx, []);
      this.lampsByRoadX.get(p.rx).push(lamp);
    });

    this.group.add(this.poleInst);
    this.group.add(this.headInst);

    // Synchronized 4-Way Overhead Intersection Traffic Signals (N-S vs E-W Red/Yellow/Green!)
    const sigPos = [];
    for (const ix of MAJOR_ROADS_X) {
      for (const iz of MAJOR_ROADS_Z) {
        if (Math.abs(ix - getRiverCenterX(iz)) < BRIDGE_HALF_SPAN) continue;
        // Two opposite corners per intersection with horizontal overhead mast arms
        sigPos.push({ x: ix + 10.6, z: iz + 10.6, rotY: 0 });
        sigPos.push({ x: ix - 10.6, z: iz - 10.6, rotY: Math.PI });
      }
    }

    const sigPostGeo = new THREE.CylinderGeometry(0.11, 0.14, 6.2, 6);
    sigPostGeo.translate(0, 3.1, 0);
    const sigPostInst = new THREE.InstancedMesh(sigPostGeo, poleMat, sigPos.length);

    const armGeo = new THREE.BoxGeometry(7.2, 0.16, 0.16);
    armGeo.translate(-3.6, 5.95, 0);
    const armInst = new THREE.InstancedMesh(armGeo, poleMat, sigPos.length);

    const housingGeo = new THREE.BoxGeometry(0.56, 1.65, 0.56);
    const housingInst = new THREE.InstancedMesh(housingGeo, poleMat, sigPos.length * 2);

    const bulbGeo = new THREE.SphereGeometry(0.18, 6, 6);
    const zRedInst = new THREE.InstancedMesh(bulbGeo, this.sigZRed, sigPos.length);
    const zYelInst = new THREE.InstancedMesh(bulbGeo, this.sigZYel, sigPos.length);
    const zGrnInst = new THREE.InstancedMesh(bulbGeo, this.sigZGrn, sigPos.length);
    const xRedInst = new THREE.InstancedMesh(bulbGeo, this.sigXRed, sigPos.length);
    const xYelInst = new THREE.InstancedMesh(bulbGeo, this.sigXYel, sigPos.length);
    const xGrnInst = new THREE.InstancedMesh(bulbGeo, this.sigXGrn, sigPos.length);

    sigPos.forEach((s, i) => {
      this.collisionSystem?.addStaticBox(s.x - 0.25, s.x + 0.25, s.z - 0.25, s.z + 0.25);
      const sign = s.rotY === 0 ? 1 : -1;
      dummy.position.set(s.x, 0, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sigPostInst.setMatrixAt(i, dummy.matrix);
      armInst.setMatrixAt(i, dummy.matrix);

      // Z-axis (N-S) signal head on overhead arm
      const hx = s.x - sign * 4.5;
      const hz = s.z;
      dummy.position.set(hx, 5.2, hz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      housingInst.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(hx, 5.65, hz + sign * 0.28);
      dummy.updateMatrix();
      zRedInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(hx, 5.20, hz + sign * 0.28);
      dummy.updateMatrix();
      zYelInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(hx, 4.75, hz + sign * 0.28);
      dummy.updateMatrix();
      zGrnInst.setMatrixAt(i, dummy.matrix);

      // X-axis (E-W) signal head mounted on corner pole
      dummy.position.set(s.x, 4.6, s.z);
      dummy.updateMatrix();
      housingInst.setMatrixAt(i * 2 + 1, dummy.matrix);

      dummy.position.set(s.x + sign * 0.28, 5.05, s.z);
      dummy.updateMatrix();
      xRedInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(s.x + sign * 0.28, 4.60, s.z);
      dummy.updateMatrix();
      xYelInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(s.x + sign * 0.28, 4.15, s.z);
      dummy.updateMatrix();
      xGrnInst.setMatrixAt(i, dummy.matrix);
    });
    this.group.add(sigPostInst, armInst, housingInst, zRedInst, zYelInst, zGrnInst, xRedInst, xYelInst, xGrnInst);
  }

  _buildTreesAndParkFoliage() {
    const treePositions = [];
    const parkCx = (CENTRAL_PARK.minX + CENTRAL_PARK.maxX) * 0.5;
    const parkCz = (CENTRAL_PARK.minZ + CENTRAL_PARK.maxZ) * 0.5;

    for (let x = CENTRAL_PARK.minX + 36; x <= CENTRAL_PARK.maxX - 36; x += 22) {
      for (let z = CENTRAL_PARK.minZ + 36; z <= CENTRAL_PARK.maxZ - 36; z += 22) {
        if (Math.hypot(x - parkCx, z - parkCz) < 52) continue;
        if ((Math.abs(x * 3 + z * 5) % 7) < 4) {
          treePositions.push({ x, z, scale: 0.9 + ((Math.abs(x + z) % 5) * 0.14) });
        }
      }
    }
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

    const crownGeo = new THREE.DodecahedronGeometry(2.2, 0);
    crownGeo.translate(0, 4.1, 0);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x1a5e34, roughness: 0.85 });
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);

    const dummy = new THREE.Object3D();
    treePositions.forEach((t, i) => {
      dummy.position.set(t.x, 0, t.z);
      dummy.rotation.set(0, (i * 1.1) % Math.PI, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      crownInst.setMatrixAt(i, dummy.matrix);
      // Solid cylindrical collider for every Central Park & neighborhood tree trunk!
      this.collisionSystem?.addStaticCylinder(t.x, t.z, 0.44 * t.scale);
    });
    this.group.add(trunkInst);
    this.group.add(crownInst);
  }

  setComparisonMode(isBasic) {
    this.neonMeshes.forEach((m) => {
      m.visible = !isBasic;
    });
    this.lampHeadMat.color.setHex(isBasic ? 0x555555 : 0xffe8c2);
  }

  _writeLampMatrix(lamp) {
    this._lampAxis.set(lamp.fallDirZ, 0, -lamp.fallDirX);
    if (this._lampAxis.lengthSq() < 0.0001) this._lampAxis.set(1, 0, 0);
    this._lampAxis.normalize();
    this._lampQuatYaw.setFromAxisAngle(this._lampYAxis, lamp.rotY);
    this._lampQuatTip.setFromAxisAngle(this._lampAxis, lamp.angle);
    this._lampQuatTip.multiply(this._lampQuatYaw);
    this._lampPos.set(lamp.flyX, lamp.flyY, lamp.flyZ);
    this._lampMat4.compose(this._lampPos, this._lampQuatTip, this._lampScale);
    this.poleInst.setMatrixAt(lamp.index, this._lampMat4);
    this.headInst.setMatrixAt(lamp.index, this._lampMat4);
  }

  resetStreetLamps(roads = null) {
    if (!this.poleInst || !this.headInst) return;
    for (let i = 0; i < this.streetLamps.length; i++) {
      const lamp = this.streetLamps[i];
      if (lamp.state === 'intact') continue;
      lamp.state = 'intact';
      lamp.angle = 0;
      lamp.angVel = 0;
      lamp.flyX = lamp.x;
      lamp.flyY = 0;
      lamp.flyZ = lamp.z;
      lamp.vx = 0;
      lamp.vy = 0;
      lamp.vz = 0;
      lamp.bounced = false;
      this._writeLampMatrix(lamp);
    }
    this.fallingLamps.length = 0;
    this.poleInst.instanceMatrix.needsUpdate = true;
    this.headInst.instanceMatrix.needsUpdate = true;
    roads?.resetLampPools?.();
  }

  _updateStreetLamps(dt, playerCar, roads) {
    this.lastPoleHit = null;
    if (!this.poleInst || !this.headInst) return;
    let dirty = false;

    if (playerCar && dt > 0) {
      const p = playerCar.physics;
      const x1 = p.prevX ?? p.x;
      const z1 = p.prevZ ?? p.z;
      const x2 = p.x;
      const z2 = p.z;
      const hitR = 1.9;
      const hitRSq = hitR * hitR;

      if (p.y < 6.8) {
        const minX = Math.min(x1, x2) - 13.5;
        const maxX = Math.max(x1, x2) + 13.5;
        const segDx = x2 - x1;
        const segDz = z2 - z1;
        const segLenSq = segDx * segDx + segDz * segDz;

        for (const [rx, lamps] of this.lampsByRoadX) {
          if (rx < minX || rx > maxX) continue;
          for (let i = 0; i < lamps.length; i++) {
            const lamp = lamps[i];
            if (lamp.state !== 'intact') continue;
            if (Math.abs(lamp.z - z2) > 8.0 && Math.abs(lamp.z - z1) > 8.0) continue;

            // Segment-to-point distance prevents tunneling at 280 km/h Nitro!
            let t = 0;
            if (segLenSq > 0.0001) {
              t = Math.max(0, Math.min(1, ((lamp.x - x1) * segDx + (lamp.z - z1) * segDz) / segLenSq));
            }
            const cx = x1 + segDx * t;
            const cz = z1 + segDz * t;
            const dx = lamp.x - cx;
            const dz = lamp.z - cz;
            if (dx * dx + dz * dz <= hitRSq) {
              const carSpeed = Math.hypot(p.vx, p.vz);
              let fx = p.vx * 0.85 + dx * 2.4;
              let fz = p.vz * 0.85 + dz * 2.4;
              const flen = Math.hypot(fx, fz) || 1;
              fx /= flen;
              fz /= flen;

              lamp.state = 'falling';
              lamp.fallDirX = fx;
              lamp.fallDirZ = fz;
              lamp.angle = 0.04;
              lamp.angVel = Math.min(8.8, Math.max(2.9, carSpeed * 0.23));
              lamp.bounced = false;
              const pop = carSpeed > 12 ? Math.min(1.0, (carSpeed - 12) / 30) : 0;
              lamp.vx = fx * (1.2 + pop * 3.8);
              lamp.vz = fz * (1.2 + pop * 3.8);
              lamp.vy = pop * 2.6;
              this.fallingLamps.push(lamp);

              // Realistic smash bump (not a brick wall!)
              p.vx *= 0.91;
              p.vz *= 0.91;
              p.justCollided = Math.max(p.justCollided || 0, 0.35);
              p.triggerCallout?.('POLE SMASH! +75', '#facc15', 75, true);
              roads?.setLampPoolVisible?.(lamp.index, false);
              this.lastPoleHit = { x: lamp.x, y: 0.9, z: lamp.z, intensity: Math.min(1.0, 0.45 + carSpeed / 45) };
              this._writeLampMatrix(lamp);
              dirty = true;
            }
          }
        }
      }
    }

    if (this.fallingLamps.length > 0 && dt > 0) {
      for (let i = this.fallingLamps.length - 1; i >= 0; i--) {
        const lamp = this.fallingLamps[i];
        // Rotational gravity pulls the pole down onto the road/sidewalk
        lamp.angVel += Math.sin(Math.max(0.18, lamp.angle)) * 11.8 * dt;
        lamp.angle += lamp.angVel * dt;

        lamp.flyX += lamp.vx * dt;
        lamp.flyZ += lamp.vz * dt;
        lamp.vy -= 19.6 * dt;
        lamp.flyY += lamp.vy * dt;

        const damp = Math.max(0, 1 - 3.6 * dt);
        lamp.vx *= damp;
        lamp.vz *= damp;

        if (lamp.flyY < 0.14) {
          lamp.flyY = 0.14;
          if (Math.abs(lamp.vy) > 0.7) {
            lamp.vy = -lamp.vy * 0.25;
          } else {
            lamp.vy = 0;
          }
        }

        if (lamp.angle >= Math.PI / 2) {
          lamp.angle = Math.PI / 2;
          if (!lamp.bounced || Math.abs(lamp.angVel) > 0.65) {
            lamp.angVel = -Math.abs(lamp.angVel) * 0.22;
            lamp.bounced = true;
          } else {
            lamp.angVel = 0;
          }
        } else if (lamp.angle < 0.05) {
          lamp.angle = 0.05;
          lamp.angVel = Math.abs(lamp.angVel) * 0.2;
        }

        this._writeLampMatrix(lamp);
        dirty = true;

        if (lamp.bounced && lamp.angle >= Math.PI / 2 - 0.01 && Math.abs(lamp.angVel) < 0.1 && lamp.flyY <= 0.15 && Math.hypot(lamp.vx, lamp.vz) < 0.25) {
          lamp.state = 'down';
          lamp.angle = Math.PI / 2;
          lamp.flyY = 0.14;
          this._writeLampMatrix(lamp);
          this.fallingLamps.splice(i, 1);
        }
      }
    }

    if (dirty) {
      this.poleInst.instanceMatrix.needsUpdate = true;
      this.headInst.instanceMatrix.needsUpdate = true;
    }
  }

  update(time, dt = 0, playerCar = null, roads = null) {
    // Blink rooftop skyscraper aviation beacons
    const beaconOn = Math.sin(time * 2.8) > 0.35;
    this.beaconMat.color.setHex(beaconOn ? 0xff2244 : 0x33050c);

    // Cycle synchronized 4-way intersection traffic signals (N-S vs E-W Red/Yellow/Green)
    const zState = getIntersectionLight('z', time);
    const xState = getIntersectionLight('x', time);
    this.sigZRed.color.setHex(zState === 'red' ? 0xff2233 : 0x330810);
    this.sigZYel.color.setHex(zState === 'yellow' ? 0xfacc15 : 0x332605);
    this.sigZGrn.color.setHex(zState === 'green' ? 0x22c55e : 0x0a2e18);
    this.sigXRed.color.setHex(xState === 'red' ? 0xff2233 : 0x330810);
    this.sigXYel.color.setHex(xState === 'yellow' ? 0xfacc15 : 0x332605);
    this.sigXGrn.color.setHex(xState === 'green' ? 0x22c55e : 0x0a2e18);

    this._updateStreetLamps(dt, playerCar, roads);
  }
}
