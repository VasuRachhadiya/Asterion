import { MAJOR_ROADS_X, getGroundHeight } from './CityLayout.js';
import { PersonFactory } from './PersonFactory.js';

export class Pedestrians {
  constructor(scene, maxCount = 56) {
    this.scene = scene;
    this.activeCount = maxCount;
    this.people = [];
    this._initPool(scene);
  }

  _initPool(scene) {
    // Dynamically import Group reference cleanly via mesh parent container
    const poolSize = 84;
    for (let i = 0; i < poolSize; i++) {
      const rig = PersonFactory.createPerson(i * 13 + 7, {
        role: i % 16 === 0 ? 'student' : 'civilian',
        showUmbrella: true
      });
      const roadX = MAJOR_ROADS_X[i % MAJOR_ROADS_X.length];
      const side = i % 2 === 0 ? 11.4 : -11.4;
      const z = -400 + ((i * 39) % 800);
      const dir = i % 3 === 0 ? -1 : 1;

      rig.mesh.position.set(roadX + side, 0, z);
      scene.add(rig.mesh);

      const baseSpeed = rig.action === 'jog' ? 3.2 : rig.action === 'phone' ? 0.95 : rig.action === 'talk' ? 0.55 : 1.45;

      this.people.push({
        rig,
        mesh: rig.mesh,
        x: roadX + side,
        y: 0,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotZ: 0,
        spinX: 0,
        spinZ: 0,
        knocked: false,
        knockedTimer: 0,
        dir,
        speed: baseSpeed + (i % 4) * 0.16,
        visible: i < this.activeCount
      });
      rig.mesh.visible = i < this.activeCount;
    }
  }

  setCount(count) {
    this.activeCount = Math.min(this.people.length, count);
    this.people.forEach((p, i) => {
      p.visible = i < this.activeCount;
      p.mesh.visible = p.visible;
    });
  }

  update(dt, time, playerCar, isRaining = true) {
    const carP = playerCar.physics;
    const px = carP.x;
    const pz = carP.z;
    const carSpeed = Math.hypot(carP.vx, carP.vz);

    for (let i = 0; i < this.activeCount; i++) {
      const p = this.people[i];

      if (p.knocked) {
        p.knockedTimer += dt;
        p.vy -= 24.0 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rotX += p.spinX * dt;
        p.rotZ += p.spinZ * dt;

        const gY = getGroundHeight(p.x, p.z);
        if (p.y <= gY) {
          p.y = gY;
          if (Math.abs(p.vy) > 4.0) {
            p.vy = -p.vy * 0.38;
            p.vx *= 0.62;
            p.vz *= 0.62;
            p.spinX *= 0.5;
            p.spinZ *= 0.5;
          } else {
            p.vy = 0;
            p.vx *= Math.max(0, 1 - 5.5 * dt);
            p.vz *= Math.max(0, 1 - 5.5 * dt);
            p.spinX *= 0.7;
            p.spinZ *= 0.7;
            p.rotX = Math.PI / 2;
          }
        }

        p.rig.umbrella.visible = false;
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.set(p.rotX, p.dir > 0 ? 0 : Math.PI, p.rotZ);

        if (p.knockedTimer > 3.4) {
          p.knocked = false;
          p.knockedTimer = 0;
          p.y = getGroundHeight(p.x, p.z);
          p.rotX = 0;
          p.rotZ = 0;
          p.vx = 0;
          p.vy = 0;
          p.vz = 0;
          p.rig.umbrella.visible = isRaining;
        }
        continue;
      }

      if (Math.abs(p.x - px) > 220 || Math.abs(p.z - pz) > 220) {
        let bestX = MAJOR_ROADS_X[0];
        let bestD = Infinity;
        for (const rx of MAJOR_ROADS_X) {
          const d = Math.abs(rx - (px + (Math.random() - 0.5) * 200));
          if (d < bestD) { bestD = d; bestX = rx; }
        }
        p.x = bestX + (i % 2 === 0 ? 11.4 : -11.4);
        p.z = Math.max(-650, Math.min(650, pz + (Math.random() - 0.5) * 240));
        p.y = getGroundHeight(p.x, p.z);
      }

      const dx = p.x - px;
      const dz = p.z - pz;
      const distSq = dx * dx + dz * dz;

      // GTA-style airborne launch on car impact!
      if (distSq < 5.2 && carSpeed > 3.5 && Math.abs(carP.y - p.y) < 2.2) {
        p.knocked = true;
        p.knockedTimer = 0;
        const invDist = 1 / Math.max(0.2, Math.sqrt(distSq));
        const nx = dx * invDist;
        const nz = dz * invDist;
        const power = Math.min(48, 12 + carSpeed * 1.15);
        p.vx = carP.vx * 1.25 + nx * (power * 0.45) + (Math.random() - 0.5) * 5;
        p.vz = carP.vz * 1.25 + nz * (power * 0.45) + (Math.random() - 0.5) * 5;
        p.vy = 9.0 + Math.min(18, carSpeed * 0.36);
        p.spinX = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 8);
        p.spinZ = (Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 8);
        p.rig.umbrella.visible = false;

        carP.justCollided = Math.max(carP.justCollided, 0.28);
        carP.addWantedHeat?.(1.0); // GTA-style: hitting pedestrians adds 1 Police Star!
        carP.triggerCallout?.('LAUNCHED! +150', '#ff2a85', 150, true);
        continue;
      }

      p.rig.umbrella.visible = isRaining && p.rig.action !== 'jog';
      const moveSpeed = distSq < 28 ? Math.max(2.6, p.speed * 1.8) : p.speed;
      p.z += p.dir * moveSpeed * dt;
      if (p.z > 660 || p.z < -660) p.dir *= -1;

      p.y = getGroundHeight(p.x, p.z);
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.set(0, p.dir > 0 ? 0 : Math.PI, 0);

      PersonFactory.animate(p.rig, time, moveSpeed > 0.1);
    }
  }
}
