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

const TRAFFIC_COLORS = [0x3b82f6, 0xe11d48, 0xf59e0b, 0x10b981, 0x94a3b8, 0x6366f1, 0xd946ef];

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
    const bodyGeo = new THREE.BoxGeometry(1.95, 0.85, 4.25);
    bodyGeo.translate(0, 0.65, 0);
    const cabinGeo = new THREE.BoxGeometry(1.65, 0.56, 2.05);
    cabinGeo.translate(0, 1.32, -0.15);
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12);
    wheelGeo.rotateZ(Math.PI / 2);

    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x101824, roughness: 0.2, metalness: 0.3 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x151518, roughness: 0.9 });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xeef8ff });
    const tlMat = new THREE.MeshBasicMaterial({ color: 0xff1e38 });
    const hlGeo = new THREE.BoxGeometry(0.36, 0.12, 0.06);
    const tlGeo = new THREE.BoxGeometry(1.5, 0.10, 0.06);

    for (let i = 0; i < 34; i++) {
      const car = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: TRAFFIC_COLORS[i % TRAFFIC_COLORS.length],
        metalness: 0.55,
        roughness: 0.35
      });

      const body = new THREE.Mesh(bodyGeo, bodyMat);
      car.add(body);
      car.add(new THREE.Mesh(cabinGeo, cabinMat));

      for (const [wx, wz] of [[-0.94, 1.3], [0.94, 1.3], [-0.94, -1.3], [0.94, -1.3]]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, 0.32, wz);
        car.add(w);
      }

      for (const hx of [-0.6, 0.6]) {
        const hl = new THREE.Mesh(hlGeo, hlMat);
        hl.position.set(hx, 0.62, 2.13);
        car.add(hl);
      }
      const tl = new THREE.Mesh(tlGeo, tlMat);
      tl.position.set(0, 0.72, -2.13);
      car.add(tl);

      // Spawn on N-S avenues (never inside the river) or E-W bridges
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

      // Obstacle avoidance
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

      // Reverse at city boundary
      if (v.axis === 'z' && (v.z > bound || v.z < -bound)) {
        v.dir *= -1;
        v.z = Math.max(-bound, Math.min(bound, v.z));
        v.x = v.roadLine + (v.dir > 0 ? -4.5 : 4.5);
      } else if (v.axis === 'x' && (v.x > bound || v.x < -bound)) {
        v.dir *= -1;
        v.x = Math.max(-bound, Math.min(bound, v.x));
        v.z = v.roadLine + (v.dir > 0 ? 4.5 : -4.5);
      }

      // If on an E-W road without a bridge approaching the river, reverse safely
      if (v.axis === 'x' && !BRIDGE_ZS.includes(v.roadLine)) {
        const rx = getRiverCenterX(v.z);
        if (Math.abs(v.x - rx) < BRIDGE_HALF_SPAN - 10) {
          v.dir *= -1;
          v.x += v.dir * 4;
          v.z = v.roadLine + (v.dir > 0 ? 4.5 : -4.5);
        }
      }

      // Intersection turning
      if (v.turnCooldown <= 0) {
        const pos = v.axis === 'z' ? v.z : v.x;
        const interList = v.axis === 'z' ? MAJOR_ROADS_Z : MAJOR_ROADS_X;
        for (const inter of interList) {
          if (Math.abs(pos - inter) < 1.5) {
            v.turnCooldown = 4.5;
            if (Math.random() < 0.35) {
              // Only turn onto E-W if it's a bridge road or far from river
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
