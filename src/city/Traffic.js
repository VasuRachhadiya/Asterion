import * as THREE from 'three';
import {
  MAJOR_ROADS_X,
  MAJOR_ROADS_Z,
  BRIDGE_ZS,
  BRIDGE_HALF_SPAN,
  WORLD_HALF_SIZE,
  getRiverCenterX,
  getGroundHeight
} from './CityLayout.js';

const TRAFFIC_COLORS = [0x1e3a8a, 0x991b1b, 0x334155, 0x0f766e, 0x64748b, 0xdbeafe, 0x7c2d12, 0x1e293b];

function createCappedLoftedGeo(stations) {
  const ringPts = 8;
  const positions = [];
  const indices = [];
  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const pts = [
      [-st.wBot, st.botY, st.z],
      [st.wBot, st.botY, st.z],
      [st.wMid, st.midY, st.z],
      [st.wTop, st.topY, st.z],
      [0, st.topY + 0.04, st.z],
      [-st.wTop, st.topY, st.z],
      [-st.wMid, st.midY, st.z],
      [-st.wBot, st.botY, st.z]
    ];
    for (const p of pts) positions.push(p[0], p[1], p[2]);
  }
  for (let i = 0; i < stations.length - 1; i++) {
    const rowA = i * ringPts;
    const rowB = (i + 1) * ringPts;
    for (let j = 0; j < ringPts - 1; j++) {
      indices.push(rowA + j, rowA + j + 1, rowB + j + 1, rowA + j, rowB + j + 1, rowB + j);
    }
  }
  // Proper front & rear caps (fixes hollow open-tube look!)
  const rC = positions.length / 3;
  const s0 = stations[0];
  positions.push(0, (s0.botY + s0.topY) * 0.5, s0.z);
  for (let j = 0; j < ringPts - 1; j++) indices.push(rC, j + 1, j);

  const fC = positions.length / 3;
  const sN = stations[stations.length - 1];
  const bN = (stations.length - 1) * ringPts;
  positions.push(0, (sN.botY + sN.topY) * 0.5, sN.z);
  for (let j = 0; j < ringPts - 1; j++) indices.push(fC, bN + j, bN + j + 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createHeadlightGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0, 'rgba(230, 246, 255, 0.42)');
  g.addColorStop(0.5, 'rgba(180, 224, 255, 0.14)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(22, 128);
  ctx.lineTo(42, 128);
  ctx.lineTo(62, 0);
  ctx.lineTo(2, 0);
  ctx.closePath();
  ctx.fill();
  return new THREE.CanvasTexture(c);
}

function createTrafficBodyGeo(variant) {
  if (variant === 'van') {
    return createCappedLoftedGeo([
      { z: -2.45, botY: 0.28, wBot: 0.90, midY: 1.05, wMid: 0.96, topY: 1.92, wTop: 0.90 },
      { z: 0.95,  botY: 0.26, wBot: 0.92, midY: 1.05, wMid: 0.96, topY: 1.92, wTop: 0.90 },
      { z: 1.55,  botY: 0.26, wBot: 0.90, midY: 0.85, wMid: 0.94, topY: 1.08, wTop: 0.84 },
      { z: 2.30,  botY: 0.28, wBot: 0.82, midY: 0.65, wMid: 0.86, topY: 0.72, wTop: 0.72 }
    ]);
  }
  if (variant === 'suv') {
    return createCappedLoftedGeo([
      { z: -2.18, botY: 0.30, wBot: 0.82, midY: 0.82, wMid: 0.92, topY: 1.50, wTop: 0.74 },
      { z: -1.65, botY: 0.26, wBot: 0.90, midY: 0.86, wMid: 0.96, topY: 1.58, wTop: 0.76 },
      { z: 0.45,  botY: 0.26, wBot: 0.90, midY: 0.86, wMid: 0.96, topY: 1.56, wTop: 0.74 },
      { z: 1.15,  botY: 0.26, wBot: 0.90, midY: 0.82, wMid: 0.94, topY: 0.96, wTop: 0.82 },
      { z: 2.08,  botY: 0.28, wBot: 0.82, midY: 0.66, wMid: 0.86, topY: 0.74, wTop: 0.70 },
      { z: 2.24,  botY: 0.32, wBot: 0.70, midY: 0.52, wMid: 0.74, topY: 0.56, wTop: 0.58 }
    ]);
  }
  const roofH = variant === 'coupe' ? 1.24 : 1.34;
  return createCappedLoftedGeo([
    { z: -2.20, botY: 0.26, wBot: 0.78, midY: 0.68, wMid: 0.88, topY: 0.78, wTop: 0.76 },
    { z: -1.65, botY: 0.22, wBot: 0.88, midY: 0.72, wMid: 0.94, topY: 0.84, wTop: 0.80 },
    { z: -1.05, botY: 0.21, wBot: 0.88, midY: 0.74, wMid: 0.92, topY: roofH, wTop: 0.64 },
    { z: 0.28,  botY: 0.21, wBot: 0.88, midY: 0.72, wMid: 0.92, topY: roofH, wTop: 0.62 },
    { z: 0.98,  botY: 0.21, wBot: 0.88, midY: 0.68, wMid: 0.92, topY: 0.76, wTop: 0.78 },
    { z: 2.04,  botY: 0.22, wBot: 0.80, midY: 0.52, wMid: 0.84, topY: 0.56, wTop: 0.68 },
    { z: 2.24,  botY: 0.26, wBot: 0.68, midY: 0.40, wMid: 0.72, topY: 0.42, wTop: 0.56 }
  ]);
}

export class Traffic {
  constructor(scene, maxCount = 34) {
    this.scene = scene;
    this.maxCount = maxCount;
    this.activeCount = maxCount;
    this.group = new THREE.Group();
    this.group.name = 'Traffic';
    this.vehicles = [];
    this.flashBars = [];

    this._initPool();
    this.scene.add(this.group);
  }

  _initPool() {
    const bodyGeos = {
      sedan: createTrafficBodyGeo('sedan'),
      suv: createTrafficBodyGeo('suv'),
      coupe: createTrafficBodyGeo('coupe'),
      van: createTrafficBodyGeo('van'),
      taxi: createTrafficBodyGeo('sedan'),
      police: createTrafficBodyGeo('sedan')
    };

    const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.20, 0.20, 0.25, 10);
    rimGeo.rotateZ(Math.PI / 2);

    const glassMat = new THREE.MeshStandardMaterial({ color: 0x060b14, roughness: 0.06, metalness: 0.4 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x131518, roughness: 0.88 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.2 });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xf4faff });
    const hlGeo = new THREE.BoxGeometry(0.34, 0.09, 0.08);
    const tlGeo = new THREE.BoxGeometry(1.56, 0.075, 0.08);
    const coneTex = createHeadlightGlowTexture();
    const coneGeo = new THREE.PlaneGeometry(3.2, 10.5);
    coneGeo.rotateX(-Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      map: coneTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const variants = ['sedan', 'suv', 'coupe', 'taxi', 'van', 'police', 'sedan', 'coupe'];
    const poolSize = 52;

    for (let i = 0; i < poolSize; i++) {
      const variant = variants[i % variants.length];
      const car = new THREE.Group();
      const baseColor = variant === 'taxi' ? 0xfacc15 : variant === 'police' ? 0x0f172a : variant === 'van' ? 0xe2e8f0 : TRAFFIC_COLORS[i % TRAFFIC_COLORS.length];

      const bodyMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        metalness: variant === 'van' ? 0.35 : 0.72,
        roughness: variant === 'van' ? 0.42 : 0.22
      });
      car.add(new THREE.Mesh(bodyGeos[variant], bodyMat));

      // Sleek recessed windshield band
      const wsGeo = new THREE.BoxGeometry(variant === 'van' ? 1.72 : 1.38, 0.36, variant === 'van' ? 0.9 : 1.35);
      const ws = new THREE.Mesh(wsGeo, glassMat);
      ws.position.set(0, variant === 'van' ? 1.38 : variant === 'suv' ? 1.24 : 1.06, variant === 'van' ? 1.0 : -0.35);
      car.add(ws);

      // Taxi roof sign
      if (variant === 'taxi') {
        const taxiSign = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.20, 0.24),
          new THREE.MeshBasicMaterial({ color: 0xffe066 })
        );
        taxiSign.position.set(0, 1.48, -0.30);
        car.add(taxiSign);
      }

      // Police Cruiser flashing red/blue lightbar
      if (variant === 'police') {
        const red = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.22), new THREE.MeshBasicMaterial({ color: 0xff1133 }));
        red.position.set(-0.24, 1.44, -0.25);
        car.add(red);
        const blue = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.22), new THREE.MeshBasicMaterial({ color: 0x0088ff }));
        blue.position.set(0.24, 1.44, -0.25);
        car.add(blue);
        this.flashBars.push({ red, blue });
      }

      const wheels = [];
      const wZ = variant === 'van' ? 1.48 : 1.34;
      for (const [wx, wz] of [[-0.90, wZ], [0.90, wZ], [-0.90, -wZ], [0.90, -wZ]]) {
        const wGroup = new THREE.Group();
        wGroup.position.set(wx, 0.33, wz);
        wGroup.add(new THREE.Mesh(wheelGeo, tireMat));
        wGroup.add(new THREE.Mesh(rimGeo, rimMat));
        car.add(wGroup);
        wheels.push(wGroup);
      }

      const hlY = variant === 'suv' || variant === 'van' ? 0.68 : 0.52;
      const frontZ = variant === 'van' ? 2.31 : 2.25;
      for (const hx of [-0.62, 0.62]) {
        const hl = new THREE.Mesh(hlGeo, hlMat);
        hl.position.set(hx, hlY, frontZ);
        car.add(hl);
      }

      // Lightweight ground headlight projection cone
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(0, 0.08, frontZ + 5.1);
      car.add(cone);

      const tlMat = new THREE.MeshStandardMaterial({
        color: 0xff1e38,
        emissive: 0xff1128,
        emissiveIntensity: 1.8
      });
      const tl = new THREE.Mesh(tlGeo, tlMat);
      tl.position.set(0, variant === 'suv' ? 0.82 : variant === 'van' ? 0.86 : 0.68, variant === 'van' ? -2.46 : -2.20);
      car.add(tl);

      const axis = i % 2 === 0 ? 'z' : 'x';
      const dir = i % 4 < 2 ? 1 : -1;
      let roadLine, posAlong, x, z;
      if (axis === 'z') {
        roadLine = MAJOR_ROADS_X[i % MAJOR_ROADS_X.length];
        posAlong = -420 + ((i * 67) % 840);
        x = roadLine + (dir > 0 ? -4.5 : 4.5);
        z = posAlong;
      } else {
        roadLine = BRIDGE_ZS[i % BRIDGE_ZS.length];
        posAlong = -420 + ((i * 73) % 840);
        z = roadLine + (dir > 0 ? 4.5 : -4.5);
        x = posAlong;
      }

      car.position.set(x, getGroundHeight(x, z), z);
      car.rotation.y = axis === 'z' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);

      this.group.add(car);
      this.vehicles.push({
        mesh: car,
        wheels,
        tlMat,
        x,
        y: 0,
        z,
        axis,
        dir,
        roadLine,
        baseSpeed: 12 + (i % 6) * 2.4,
        speed: 14,
        turnCooldown: 0,
        radius: 2.1,
        visible: i < this.activeCount
      });
      car.visible = i < this.activeCount;
    }
  }

  setCount(count) {
    this.activeCount = Math.min(this.vehicles.length, count);
    this.vehicles.forEach((v, i) => {
      v.visible = i < this.activeCount;
      v.mesh.visible = v.visible;
    });
  }

  /**
   * Streams distant vehicles closer to the player so EVERY avenue feels bustling with traffic
   * without rendering unused vehicles across the far corners of the 1600m city.
   */
  _recycleNearPlayer(v, px, pz) {
    const pickNS = Math.random() < 0.6;
    const dir = Math.random() < 0.5 ? 1 : -1;
    if (pickNS) {
      let bestX = MAJOR_ROADS_X[0];
      let bestD = Infinity;
      for (const rx of MAJOR_ROADS_X) {
        const d = Math.abs(rx - (px + (Math.random() - 0.5) * 260));
        if (d < bestD) { bestD = d; bestX = rx; }
      }
      v.axis = 'z';
      v.dir = dir;
      v.roadLine = bestX;
      v.x = bestX + (dir > 0 ? -4.5 : 4.5);
      v.z = Math.max(-680, Math.min(680, pz + (Math.random() < 0.5 ? 1 : -1) * (130 + Math.random() * 140)));
    } else {
      const bz = BRIDGE_ZS[Math.floor(Math.random() * BRIDGE_ZS.length)];
      v.axis = 'x';
      v.dir = dir;
      v.roadLine = bz;
      v.z = bz + (dir > 0 ? 4.5 : -4.5);
      v.x = Math.max(-680, Math.min(680, px + (Math.random() < 0.5 ? 1 : -1) * (130 + Math.random() * 140)));
    }
    v.speed = v.baseSpeed;
  }

  update(dt, playerCar, time = 0) {
    const px = playerCar.physics.x;
    const pz = playerCar.physics.z;
    const bound = WORLD_HALF_SIZE - 45;

    // Flash patrol cruiser lightbars
    const fPhase = Math.floor(time * 5.5) % 2 === 0;
    for (const fb of this.flashBars) {
      fb.red.visible = fPhase;
      fb.blue.visible = !fPhase;
    }

    for (let i = 0; i < this.activeCount; i++) {
      const v = this.vehicles[i];
      if (v.turnCooldown > 0) v.turnCooldown -= dt;

      // Stream distant traffic near the active area
      if (Math.abs(v.x - px) > 360 || Math.abs(v.z - pz) > 360) {
        this._recycleNearPlayer(v, px, pz);
      }

      const fx = v.axis === 'x' ? v.dir : 0;
      const fz = v.axis === 'z' ? v.dir : 0;

      let targetSpeed = v.baseSpeed;
      const dpx = px - v.x;
      const dpz = pz - v.z;
      const projP = dpx * fx + dpz * fz;
      const perpP = Math.abs(dpx * (-fz) + dpz * fx);
      if (projP > 0 && projP < 19 && perpP < 3.5) {
        targetSpeed = 0;
      }

      for (let j = 0; j < this.activeCount; j++) {
        if (i === j) continue;
        const o = this.vehicles[j];
        const dx = o.x - v.x;
        const dz = o.z - v.z;
        const proj = dx * fx + dz * fz;
        const perp = Math.abs(dx * (-fz) + dz * fx);
        if (proj > 0 && proj < 14 && perp < 2.6) {
          targetSpeed = Math.min(targetSpeed, Math.max(0, o.speed - 2));
        }
      }

      const braking = targetSpeed < v.speed - 1.5;
      v.tlMat.emissiveIntensity = braking ? 5.2 : 1.8;

      v.speed += (targetSpeed - v.speed) * Math.min(1, dt * 4.5);
      v.x += fx * v.speed * dt;
      v.z += fz * v.speed * dt;

      // Spin wheels smoothly
      const spin = (v.speed / 0.33) * dt;
      for (const w of v.wheels) w.rotation.x += spin;

      if (v.axis === 'z' && (v.z > bound || v.z < -bound)) {
        v.dir *= -1;
        v.z = Math.max(-bound, Math.min(bound, v.z));
        v.x = v.roadLine + (v.dir > 0 ? -4.5 : 4.5);
      } else if (v.axis === 'x' && (v.x > bound || v.x < -bound)) {
        v.dir *= -1;
        v.x = Math.max(-bound, Math.min(bound, v.x));
        v.z = v.roadLine + (v.dir > 0 ? 4.5 : -4.5);
      }

      if (v.axis === 'x' && !BRIDGE_ZS.includes(v.roadLine)) {
        const rx = getRiverCenterX(v.z);
        if (Math.abs(v.x - rx) < BRIDGE_HALF_SPAN - 10) {
          v.dir *= -1;
          v.x += v.dir * 4;
          v.z = v.roadLine + (v.dir > 0 ? 4.5 : -4.5);
        }
      }

      if (v.turnCooldown <= 0) {
        const pos = v.axis === 'z' ? v.z : v.x;
        const interList = v.axis === 'z' ? MAJOR_ROADS_Z : MAJOR_ROADS_X;
        for (const inter of interList) {
          if (Math.abs(pos - inter) < 1.6) {
            v.turnCooldown = 4.5;
            if (Math.random() < 0.32) {
              if (v.axis === 'z' && !BRIDGE_ZS.includes(inter) && Math.abs(v.x - getRiverCenterX(inter)) < 120) {
                break;
              }
              v.axis = v.axis === 'z' ? 'x' : 'z';
              v.dir = Math.random() < 0.5 ? 1 : -1;
              v.roadLine = inter;
              if (v.axis === 'z') {
                v.x = inter + (v.dir > 0 ? -4.5 : 4.5);
                v.z = pos;
              } else {
                v.z = inter + (v.dir > 0 ? 4.5 : -4.5);
                v.x = pos;
              }
            }
            break;
          }
        }
      }

      v.y = getGroundHeight(v.x, v.z);
      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.y = v.axis === 'z' ? (v.dir > 0 ? 0 : Math.PI) : (v.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
  }
}
