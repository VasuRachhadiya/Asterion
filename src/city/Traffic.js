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

const TRAFFIC_COLORS = [0x1e3a8a, 0x991b1b, 0x334155, 0x0f766e, 0x64748b, 0x475569, 0x7c2d12, 0xe2e8f0];

function createTrafficBodyGeo(variant) {
  const s = new THREE.Shape();
  if (variant === 'suv') {
    s.moveTo(-2.15, 0.28);
    s.lineTo(2.10, 0.26);
    s.lineTo(2.22, 0.56);
    s.lineTo(2.05, 0.88);
    s.lineTo(1.05, 0.96);
    s.lineTo(0.45, 1.56);
    s.lineTo(-1.75, 1.56);
    s.lineTo(-2.12, 0.96);
    s.lineTo(-2.18, 0.54);
    s.closePath();
  } else if (variant === 'coupe') {
    s.moveTo(-2.12, 0.20);
    s.lineTo(2.12, 0.18);
    s.lineTo(2.22, 0.42);
    s.lineTo(1.85, 0.64);
    s.lineTo(0.82, 0.76);
    s.lineTo(0.18, 1.24);
    s.lineTo(-0.98, 1.24);
    s.lineTo(-1.92, 0.82);
    s.lineTo(-2.14, 0.56);
    s.closePath();
  } else {
    // 'sedan'
    s.moveTo(-2.18, 0.22);
    s.lineTo(2.16, 0.20);
    s.lineTo(2.26, 0.46);
    s.lineTo(2.00, 0.72);
    s.lineTo(0.92, 0.80);
    s.lineTo(0.28, 1.32);
    s.lineTo(-1.05, 1.32);
    s.lineTo(-1.78, 0.86);
    s.lineTo(-2.18, 0.78);
    s.lineTo(-2.22, 0.48);
    s.closePath();
  }

  const width = variant === 'suv' ? 1.86 : 1.78;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 2
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(width / 2, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

export class Traffic {
  constructor(scene, maxCount = 24) {
    this.scene = scene;
    this.maxCount = maxCount;
    this.activeCount = maxCount;
    this.group = new THREE.Group();
    this.group.name = 'Traffic';
    this.vehicles = [];

    this._initPool();
    this.scene.add(this.group);
  }

  _initPool() {
    const bodyGeos = {
      sedan: createTrafficBodyGeo('sedan'),
      suv: createTrafficBodyGeo('suv'),
      coupe: createTrafficBodyGeo('coupe')
    };

    const cabinWinGeo = new THREE.BoxGeometry(1.48, 0.42, 1.65);
    const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.25, 12);
    rimGeo.rotateZ(Math.PI / 2);

    const glassMat = new THREE.MeshStandardMaterial({ color: 0x09101a, roughness: 0.08, metalness: 0.2 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.9 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });
    const tlMat = new THREE.MeshBasicMaterial({ color: 0xff1e38 });
    const hlGeo = new THREE.BoxGeometry(0.34, 0.08, 0.08);
    const tlGeo = new THREE.BoxGeometry(1.56, 0.07, 0.08);

    const variants = ['sedan', 'suv', 'coupe'];

    for (let i = 0; i < 34; i++) {
      const variant = variants[i % variants.length];
      const car = new THREE.Group();
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: TRAFFIC_COLORS[i % TRAFFIC_COLORS.length],
        metalness: 0.65,
        roughness: 0.25,
        clearcoat: 0.8
      });

      const body = new THREE.Mesh(bodyGeos[variant], bodyMat);
      car.add(body);

      const win = new THREE.Mesh(cabinWinGeo, glassMat);
      win.position.set(0, variant === 'suv' ? 1.24 : 1.04, variant === 'suv' ? -0.45 : -0.32);
      car.add(win);

      for (const [wx, wz] of [[-0.90, 1.32], [0.90, 1.32], [-0.90, -1.32], [0.90, -1.32]]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, 0.33, wz);
        car.add(w);
        const r = new THREE.Mesh(rimGeo, rimMat);
        r.position.set(wx, 0.33, wz);
        car.add(r);
      }

      const hlY = variant === 'suv' ? 0.68 : 0.54;
      for (const hx of [-0.62, 0.62]) {
        const hl = new THREE.Mesh(hlGeo, hlMat);
        hl.position.set(hx, hlY, 2.22);
        car.add(hl);
      }
      const tl = new THREE.Mesh(tlGeo, tlMat);
      tl.position.set(0, variant === 'suv' ? 0.82 : 0.66, -2.18);
      car.add(tl);

      const axis = i % 2 === 0 ? 'z' : 'x';
      const dir = i % 4 < 2 ? 1 : -1;
      let roadLine, posAlong, x, z;

      if (axis === 'z') {
        roadLine = MAJOR_ROADS_X[i % MAJOR_ROADS_X.length];
        posAlong = -620 + ((i * 79) % 1240);
        x = roadLine + (dir > 0 ? -4.5 : 4.5);
        z = posAlong;
      } else {
        roadLine = BRIDGE_ZS[i % BRIDGE_ZS.length];
        posAlong = -620 + ((i * 83) % 1240);
        z = roadLine + (dir > 0 ? 4.5 : -4.5);
        x = posAlong;
      }

      car.position.set(x, getGroundHeight(x, z), z);
      car.rotation.y = axis === 'z' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);

      this.group.add(car);
      this.vehicles.push({
        mesh: car,
        x,
        y: 0,
        z,
        axis,
        dir,
        roadLine,
        baseSpeed: 12 + (i % 5) * 2.5,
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

  update(dt, playerCar) {
    const px = playerCar.physics.x;
    const pz = playerCar.physics.z;
    const bound = WORLD_HALF_SIZE - 45;

    for (let i = 0; i < this.activeCount; i++) {
      const v = this.vehicles[i];
      if (v.turnCooldown > 0) v.turnCooldown -= dt;

      const fx = v.axis === 'x' ? v.dir : 0;
      const fz = v.axis === 'z' ? v.dir : 0;

      let targetSpeed = v.baseSpeed;
      const dpx = px - v.x;
      const dpz = pz - v.z;
      const projP = dpx * fx + dpz * fz;
      const perpP = Math.abs(dpx * (-fz) + dpz * fx);
      if (projP > 0 && projP < 20 && perpP < 3.6) {
        targetSpeed = 0;
      }

      for (let j = 0; j < this.activeCount; j++) {
        if (i === j) continue;
        const o = this.vehicles[j];
        const dx = o.x - v.x;
        const dz = o.z - v.z;
        const proj = dx * fx + dz * fz;
        const perp = Math.abs(dx * (-fz) + dz * fx);
        if (proj > 0 && proj < 15 && perp < 2.6) {
          targetSpeed = Math.min(targetSpeed, Math.max(0, o.speed - 2));
        }
      }

      v.speed += (targetSpeed - v.speed) * Math.min(1, dt * 4);
      v.x += fx * v.speed * dt;
      v.z += fz * v.speed * dt;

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
          if (Math.abs(pos - inter) < 1.5) {
            v.turnCooldown = 4.5;
            if (Math.random() < 0.35) {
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
