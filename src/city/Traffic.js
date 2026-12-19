import * as THREE from 'three';
import {
  MAJOR_ROADS_X,
  MAJOR_ROADS_Z,
  BRIDGE_ZS,
  BRIDGE_HALF_SPAN,
  WORLD_HALF_SIZE,
  getRiverCenterX,
  getGroundHeight,
  getIntersectionLight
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
    this.activePursuitCount = 0;
    this.policeChasingPlayer = false;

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

    const variants = ['sedan', 'suv', 'coupe', 'taxi', 'van', 'police', 'sedan', 'police'];
    const poolSize = 52;

    for (let i = 0; i < poolSize; i++) {
      const variant = variants[i % variants.length];
      const isPolice = variant === 'police';
      const car = new THREE.Group();
      const baseColor = variant === 'taxi' ? 0xfacc15 : isPolice ? 0x0f172a : variant === 'van' ? 0xe2e8f0 : TRAFFIC_COLORS[i % TRAFFIC_COLORS.length];

      const bodyMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        metalness: variant === 'van' ? 0.35 : 0.72,
        roughness: variant === 'van' ? 0.42 : 0.22
      });
      car.add(new THREE.Mesh(bodyGeos[variant], bodyMat));

      const wsGeo = new THREE.BoxGeometry(variant === 'van' ? 1.72 : 1.38, 0.36, variant === 'van' ? 0.9 : 1.35);
      const ws = new THREE.Mesh(wsGeo, glassMat);
      ws.position.set(0, variant === 'van' ? 1.38 : variant === 'suv' ? 1.24 : 1.06, variant === 'van' ? 1.0 : -0.35);
      car.add(ws);

      if (variant === 'taxi') {
        const taxiSign = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.20, 0.24), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
        taxiSign.position.set(0, 1.48, -0.30);
        car.add(taxiSign);
      }

      // Flashing alert beacon for wanted red-light runners!
      let alertLight = null;
      if (!isPolice) {
        alertLight = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff6b00 }));
        alertLight.position.set(0, variant === 'van' ? 2.15 : variant === 'suv' ? 1.85 : 1.65, 0);
        alertLight.visible = false;
        car.add(alertLight);
      }

      let policeLights = null;
      if (isPolice) {
        const red = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.15, 0.24), new THREE.MeshBasicMaterial({ color: 0xff1133 }));
        red.position.set(-0.24, 1.46, -0.25);
        car.add(red);
        const blue = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.15, 0.24), new THREE.MeshBasicMaterial({ color: 0x0088ff }));
        blue.position.set(0.24, 1.46, -0.25);
        car.add(blue);
        policeLights = { red, blue };
        this.flashBars.push(policeLights);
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

      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(0, 0.14, frontZ + 5.1);
      car.add(cone);

      const tlMat = new THREE.MeshStandardMaterial({ color: 0xff1e38, emissive: 0xff1128, emissiveIntensity: 1.8 });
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

      const yaw = axis === 'z' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      car.position.set(x, getGroundHeight(x, z), z);
      car.rotation.y = yaw;

      this.group.add(car);
      this.vehicles.push({
        mesh: car,
        wheels,
        tlMat,
        alertLight,
        policeLights,
        variant,
        isPolice,
        isRebel: !isPolice && (i % 5 === 1), // ~20% occasionally run red lights!
        mass: variant === 'van' ? 2300 : variant === 'suv' ? 1950 : 1450,
        x,
        y: 0,
        z,
        yaw,
        axis,
        dir,
        roadLine,
        baseSpeed: 12 + (i % 6) * 2.2,
        speed: 13,
        turnCooldown: 0,
        radius: 2.1,
        visible: i < this.activeCount,
        // Crash & Wreck state
        crashedTimer: 0,
        crashVx: 0,
        crashVz: 0,
        crashYawVel: 0,
        // Red-light runner / Police Pursuit state
        wanted: false,
        pulledOverTimer: 0,
        pursuingTarget: null,
        stopCooldown: 0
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

  _recycleNearPlayer(v, px, pz) {
    let bestX = v.x;
    let bestZ = v.z;
    let bestAxis = 'z';
    let bestDir = 1;
    let bestLine = MAJOR_ROADS_X[0];
    for (let attempt = 0; attempt < 8; attempt++) {
      const pickNS = Math.random() < 0.6;
      const dir = Math.random() < 0.5 ? 1 : -1;
      let cx, cz, axis, roadLine;
      if (pickNS) {
        roadLine = MAJOR_ROADS_X[0];
        let bestD = Infinity;
        for (const rx of MAJOR_ROADS_X) {
          const d = Math.abs(rx - (px + (Math.random() - 0.5) * 260));
          if (d < bestD) { bestD = d; roadLine = rx; }
        }
        axis = 'z';
        cx = roadLine + (dir > 0 ? -4.5 : 4.5);
        cz = Math.max(-680, Math.min(680, pz + (Math.random() < 0.5 ? 1 : -1) * (120 + Math.random() * 145)));
      } else {
        roadLine = BRIDGE_ZS[Math.floor(Math.random() * BRIDGE_ZS.length)];
        axis = 'x';
        cz = roadLine + (dir > 0 ? 4.5 : -4.5);
        cx = Math.max(-680, Math.min(680, px + (Math.random() < 0.5 ? 1 : -1) * (120 + Math.random() * 145)));
      }
      bestX = cx; bestZ = cz; bestAxis = axis; bestDir = dir; bestLine = roadLine;
      let clear = true;
      for (let k = 0; k < this.activeCount; k++) {
        const o = this.vehicles[k];
        if (o === v || !o.visible) continue;
        if (Math.hypot(o.x - cx, o.z - cz) < 16) { clear = false; break; }
      }
      if (clear) break;
    }
    v.axis = bestAxis;
    v.dir = bestDir;
    v.roadLine = bestLine;
    v.x = bestX;
    v.z = bestZ;
    v.speed = v.baseSpeed;
    v.crashedTimer = 0;
    v.wanted = false;
    v.pulledOverTimer = 0;
    v.pursuingTarget = null;
    if (v.alertLight) v.alertLight.visible = false;
  }

  /**
   * Returns true if approaching a RED or YELLOW stop line ahead along v.axis.
   */
  _isRedLightAhead(v, time) {
    const light = getIntersectionLight(v.axis, time);
    if (light === 'green') return false;
    const pos = v.axis === 'z' ? v.z : v.x;
    const interList = v.axis === 'z' ? MAJOR_ROADS_Z : MAJOR_ROADS_X;
    for (let i = 0; i < interList.length; i++) {
      const inter = interList[i];
      if (v.axis === 'x' && Math.abs(inter - getRiverCenterX(v.z)) < BRIDGE_HALF_SPAN) continue;
      const distAhead = (inter - pos) * v.dir;
      if (distAhead > 11.5 && distAhead < 24.0) {
        return true;
      }
    }
    return false;
  }

  update(dt, playerCar, time = 0) {
    const px = playerCar.physics.x;
    const pz = playerCar.physics.z;
    const bound = WORLD_HALF_SIZE - 45;
    const fastFlash = Math.floor(time * 9.0) % 2 === 0;
    const slowFlash = Math.floor(time * 3.5) % 2 === 0;

    let pursuits = 0;
    let chasingPlayerCount = 0;
    let policeCloseToPlayer = false;
    const playerStars = Math.ceil(playerCar.physics.wantedStars || 0);
    const maxPlayerChasers = Math.min(5, playerStars);

    // Count & recruit active Police Cruisers up to player's Wanted Star level!
    const playerChasers = [];
    for (let i = 0; i < this.activeCount; i++) {
      const pv = this.vehicles[i];
      if (!pv.visible || !pv.isPolice || pv.crashedTimer > 0) continue;
      if (pv.pursuingTarget === playerCar) {
        if (playerChasers.length < maxPlayerChasers) {
          playerChasers.push(pv);
        } else {
          pv.pursuingTarget = null;
        }
      }
    }
    chasingPlayerCount = playerChasers.length;
    if (playerStars > 0 && chasingPlayerCount < maxPlayerChasers) {
      for (let i = 0; i < this.activeCount && chasingPlayerCount < maxPlayerChasers; i++) {
        const pv = this.vehicles[i];
        if (!pv.visible || !pv.isPolice || pv.crashedTimer > 0 || pv.pursuingTarget === playerCar) continue;
        // Stream reinforcement police cruiser closer if too far away!
        const dp = Math.hypot(pv.x - px, pv.z - pz);
        if (dp > 220) {
          this._recycleNearPlayer(pv, px, pz);
        }
        pv.pursuingTarget = playerCar;
        playerChasers.push(pv);
        chasingPlayerCount++;
      }
    } else if (playerStars === 0) {
      for (let i = 0; i < this.activeCount; i++) {
        const pv = this.vehicles[i];
        if (pv.isPolice && pv.pursuingTarget === playerCar) pv.pursuingTarget = null;
      }
      playerChasers.length = 0;
      chasingPlayerCount = 0;
    }

    // Assign each chasing cruiser a distinct flanking slot so they fan out instead of merging!
    const FLANK_SLOTS = [
      { back: 7.5, side: 0.0, speedMul: 1.06 },
      { back: 10.5, side: -7.2, speedMul: 1.01 },
      { back: 10.5, side: 7.2, speedMul: 1.03 },
      { back: 3.5, side: -10.5, speedMul: 1.10 },
      { back: 3.5, side: 10.5, speedMul: 1.09 }
    ];
    for (let i = 0; i < playerChasers.length; i++) {
      playerChasers[i].chaseSlot = i;
    }
    const pHeading = playerCar.physics.heading || 0;
    const pFwdX = Math.sin(pHeading);
    const pFwdZ = Math.cos(pHeading);
    const pRightX = -pFwdZ;
    const pRightZ = pFwdX;

    for (let i = 0; i < this.activeCount; i++) {
      const v = this.vehicles[i];
      if (v.turnCooldown > 0) v.turnCooldown -= dt;
      if (v.stopCooldown > 0) v.stopCooldown -= dt;

      // Police flashing lightbar (fast strobe during pursuit!)
      if (v.policeLights) {
        const strobe = v.pursuingTarget ? fastFlash : slowFlash;
        v.policeLights.red.visible = strobe;
        v.policeLights.blue.visible = !strobe;
      }
      if (v.alertLight) {
        v.alertLight.visible = v.wanted && slowFlash;
      }

      // 1. Handle crashed / wrecked vehicle sliding realistically to a stop
      if (v.crashedTimer > 0) {
        v.crashedTimer -= dt;
        v.x += v.crashVx * dt;
        v.z += v.crashVz * dt;
        v.yaw += v.crashYawVel * dt;
        const damp = Math.max(0, 1 - 3.8 * dt);
        v.crashVx *= damp;
        v.crashVz *= damp;
        v.crashYawVel *= Math.max(0, 1 - 4.5 * dt);
        v.tlMat.emissiveIntensity = slowFlash ? 5.5 : 1.0; // Hazard blink!
        v.y = getGroundHeight(v.x, v.z);
        v.mesh.position.set(v.x, v.y, v.z);
        v.mesh.rotation.y = v.yaw;
        continue;
      }

      // 2. Pulled over by Police!
      if (v.pulledOverTimer > 0) {
        v.pulledOverTimer -= dt;
        v.speed = 0;
        v.tlMat.emissiveIntensity = slowFlash ? 5.2 : 1.2;
        if (v.pulledOverTimer <= 0) {
          v.wanted = false;
          if (v.alertLight) v.alertLight.visible = false;
        }
        v.mesh.position.set(v.x, getGroundHeight(v.x, v.z), v.z);
        continue;
      }

      // Stream distant non-pursuing cars near player
      if (!v.pursuingTarget && (Math.abs(v.x - px) > 360 || Math.abs(v.z - pz) > 360)) {
        this._recycleNearPlayer(v, px, pz);
      }

      // 3. Police AI: seek & chase wanted red-light runners (or close player collisions!)
      if (v.isPolice) {
        if (!v.pursuingTarget || (!v.pursuingTarget.wanted && v.pursuingTarget !== playerCar)) {
          v.pursuingTarget = null;
          let bestDist = 280;
          for (let k = 0; k < this.activeCount; k++) {
            const c = this.vehicles[k];
            if (!c.visible || !c.wanted || c.pulledOverTimer > 0) continue;
            const d = Math.hypot(c.x - v.x, c.z - v.z);
            if (d < bestDist) {
              bestDist = d;
              v.pursuingTarget = c;
            }
          }
          // (Player wanted pursuit recruitment handled above by 5-star system)
        }

        if (v.pursuingTarget) {
          pursuits++;
          const isPlayer = v.pursuingTarget === playerCar;
          const tx = isPlayer ? px : v.pursuingTarget.x;
          const tz = isPlayer ? pz : v.pursuingTarget.z;
          const dx = tx - v.x;
          const dz = tz - v.z;
          const dist = Math.hypot(dx, dz);

          if (!isPlayer && dist < 8.5) {
            v.pursuingTarget.pulledOverTimer = 6.0;
            v.pulledOverTimer = 6.0;
            v.pursuingTarget = null;
            v.tlMat.emissiveIntensity = 4.5;
            continue;
          }
          if (isPlayer) {
            const distToPlayer = Math.hypot(px - v.x, pz - v.z);
            if (distToPlayer < 115) policeCloseToPlayer = true;

            const slot = FLANK_SLOTS[(v.chaseSlot || 0) % FLANK_SLOTS.length];
            const slotScale = distToPlayer < 26 ? 0.85 : 1.0;
            const goalX = px - pFwdX * (slot.back * slotScale) + pRightX * (slot.side * slotScale);
            const goalZ = pz - pFwdZ * (slot.back * slotScale) + pRightZ * (slot.side * slotScale);

            const gdx = goalX - v.x;
            const gdz = goalZ - v.z;
            const gDist = Math.hypot(gdx, gdz);
            let dirX = gDist > 0.01 ? gdx / gDist : 0;
            let dirZ = gDist > 0.01 ? gdz / gDist : 0;

            // Repulsion from other police cars & traffic so cruisers never merge!
            let sepX = 0;
            let sepZ = 0;
            for (let j = 0; j < this.activeCount; j++) {
              if (i === j) continue;
              const o = this.vehicles[j];
              if (!o.visible) continue;
              const odx = v.x - o.x;
              const odz = v.z - o.z;
              const od = Math.hypot(odx, odz);
              const safeR = o.isPolice ? 11.0 : 7.5;
              if (od < safeR) {
                const ux = od > 0.01 ? odx / od : Math.cos(i * 1.7 + j);
                const uz = od > 0.01 ? odz / od : Math.sin(i * 1.7 + j);
                const w = ((safeR - od) / safeR) * (o.isPolice ? 2.6 : 1.3);
                sepX += ux * w;
                sepZ += uz * w;
              }
            }

            let moveX = dirX + sepX;
            let moveZ = dirZ + sepZ;
            const mLen = Math.hypot(moveX, moveZ) || 1;
            moveX /= mLen;
            moveZ /= mLen;

            const baseChaseSpeed = (24 + playerStars * 2.8) * slot.speedMul;
            // Ease speed slightly once tucked right into assigned flank slot behind player
            const chaseSpeed = gDist < 3.5 && distToPlayer < 16
              ? Math.max(0, Math.min(baseChaseSpeed, (playerCar.physics.speed || 0) * 0.95 + gDist * 2.2))
              : baseChaseSpeed;

            v.speed = chaseSpeed;
            v.x += moveX * chaseSpeed * dt;
            v.z += moveZ * chaseSpeed * dt;

            if (chaseSpeed > 0.8) {
              const targetYaw = Math.atan2(moveX, moveZ);
              const diff = Math.atan2(Math.sin(targetYaw - v.yaw), Math.cos(targetYaw - v.yaw));
              v.yaw += diff * Math.min(1, dt * 6.0);
            }
            v.y = getGroundHeight(v.x, v.z);
            v.mesh.position.set(v.x, v.y, v.z);
            v.mesh.rotation.y = v.yaw;
            const spin = (chaseSpeed / 0.33) * dt;
            for (const w of v.wheels) w.rotation.x += spin;
            continue;
          } else {
            const chaseSpeed = 29;
            const nx = dx / (dist || 1);
            const nz = dz / (dist || 1);
            v.x += nx * chaseSpeed * dt;
            v.z += nz * chaseSpeed * dt;
            v.yaw = Math.atan2(nx, nz);
            v.y = getGroundHeight(v.x, v.z);
            v.mesh.position.set(v.x, v.y, v.z);
            v.mesh.rotation.y = v.yaw;
            const spin = (chaseSpeed / 0.33) * dt;
            for (const w of v.wheels) w.rotation.x += spin;
            continue;
          }
        }
      }

      // 4. Normal lane driving + Traffic Signal compliance + Red-Light Runner behavior
      const fx = v.axis === 'x' ? v.dir : 0;
      const fz = v.axis === 'z' ? v.dir : 0;

      let targetSpeed = v.wanted ? v.baseSpeed * 1.65 : v.baseSpeed;
      const redAhead = this._isRedLightAhead(v, time);
      if (redAhead) {
        if (v.isRebel && v.stopCooldown <= 0) {
          // Rebel BLOWS the red light -> becomes WANTED so Police chase & stop it!
          v.wanted = true;
          v.stopCooldown = 14.0;
          targetSpeed = v.baseSpeed * 1.7;
        } else if (!v.wanted) {
          // Obey the red/yellow traffic light!
          targetSpeed = 0;
        }
      }

      // Obstacle avoidance (player + other traffic)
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

      const braking = targetSpeed < v.speed - 1.2 || targetSpeed === 0;
      v.tlMat.emissiveIntensity = braking ? 5.2 : 1.8;

      v.speed += (targetSpeed - v.speed) * Math.min(1, dt * 5.0);
      v.x += fx * v.speed * dt;
      v.z += fz * v.speed * dt;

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

      if (v.turnCooldown <= 0 && targetSpeed > 2) {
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

      v.yaw = v.axis === 'z' ? (v.dir > 0 ? 0 : Math.PI) : (v.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      v.y = getGroundHeight(v.x, v.z);
      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.y = v.yaw;
    }

    // Hard anti-merge pass: guarantee police cruisers NEVER overlap each other or civilian traffic!
    const MIN_POLICE_SEP = 5.0;
    const MIN_VEH_SEP = 4.4;
    const policeList = [];
    for (let i = 0; i < this.activeCount; i++) {
      const v = this.vehicles[i];
      if (v.visible && v.isPolice) policeList.push(v);
    }
    for (let iter = 0; iter < 3; iter++) {
      for (let a = 0; a < policeList.length; a++) {
        const pa = policeList[a];
        for (let b = a + 1; b < policeList.length; b++) {
          const pb = policeList[b];
          let dx = pb.x - pa.x;
          let dz = pb.z - pa.z;
          let d = Math.hypot(dx, dz);
          if (d < MIN_POLICE_SEP) {
            if (d < 0.01) {
              const ang = (a * 1.9 + b * 2.4) % (Math.PI * 2);
              dx = Math.cos(ang);
              dz = Math.sin(ang);
              d = 1;
            }
            const push = (MIN_POLICE_SEP - d) * 0.5;
            const nx = dx / d;
            const nz = dz / d;
            pa.x -= nx * push;
            pa.z -= nz * push;
            pb.x += nx * push;
            pb.z += nz * push;
          }
        }
        // Also separate chasing police cleanly from civilian cars
        if (pa.pursuingTarget) {
          for (let j = 0; j < this.activeCount; j++) {
            const o = this.vehicles[j];
            if (!o.visible || o.isPolice) continue;
            const dx = pa.x - o.x;
            const dz = pa.z - o.z;
            const d = Math.hypot(dx, dz);
            if (d < MIN_VEH_SEP) {
              const nx = d > 0.01 ? dx / d : 1;
              const nz = d > 0.01 ? dz / d : 0;
              const push = MIN_VEH_SEP - d;
              pa.x += nx * push;
              pa.z += nz * push;
            }
          }
        }
      }
    }
    for (let a = 0; a < policeList.length; a++) {
      const pa = policeList[a];
      pa.y = getGroundHeight(pa.x, pa.z);
      pa.mesh.position.set(pa.x, pa.y, pa.z);
    }

    // Clean-escape countdown: ALWAYS ticks down while you don't hit people, police, or cars!
    // Outrunning police (>115m away) drains the timer 1.6x faster.
    if (playerStars > 0) {
      const drainRate = policeCloseToPlayer ? 1.0 : 1.6;
      playerCar.physics.escapeTimer = Math.max(0, playerCar.physics.escapeTimer - dt * drainRate);
      if (playerCar.physics.escapeTimer <= 0) {
        playerCar.physics.wantedStars = 0;
        playerCar.physics.escapeTimer = 0;
        playerCar.physics.triggerCallout?.('ESCAPED! +500', '#22c55e', 500, false);
      }
    }

    playerCar.physics.policeChasingCount = chasingPlayerCount;
    this.activePursuitCount = pursuits;
    this.policeChasingPlayer = chasingPlayerCount > 0;
  }
}
