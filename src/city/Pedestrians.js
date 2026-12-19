import * as THREE from 'three';
import { MAJOR_ROADS_X, getGroundHeight } from './CityLayout.js';

const SHIRT_COLORS = [0x0ea5e9, 0xf43f5e, 0xeab308, 0xa855f7, 0x22c55e, 0xe2e8f0, 0xf97316, 0x38bdf8];
const UMBRELLA_COLORS = [0x0f172a, 0xbe123c, 0x0369a1, 0x1e293b, 0x4c1d95];

export class Pedestrians {
  constructor(scene, maxCount = 56) {
    this.scene = scene;
    this.activeCount = maxCount;
    this.group = new THREE.Group();
    this.group.name = 'Pedestrians';
    this.people = [];
    this.umbrellas = [];

    this._initPool();
    this.scene.add(this.group);
  }

  _initPool() {
    const headGeo = new THREE.SphereGeometry(0.15, 7, 7);
    const torsoGeo = new THREE.BoxGeometry(0.36, 0.56, 0.22);
    const armGeo = new THREE.BoxGeometry(0.10, 0.48, 0.10);
    armGeo.translate(0, -0.22, 0);
    const legGeo = new THREE.BoxGeometry(0.13, 0.65, 0.13);
    legGeo.translate(0, -0.32, 0);
    const umbGeo = new THREE.ConeGeometry(0.58, 0.24, 7);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a78b, roughness: 0.8 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const umbMats = UMBRELLA_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35 }));

    const poolSize = 84;
    for (let i = 0; i < poolSize; i++) {
      const pGroup = new THREE.Group();
      const shirtMat = new THREE.MeshStandardMaterial({
        color: SHIRT_COLORS[i % SHIRT_COLORS.length],
        roughness: 0.72
      });

      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.y = 0.96;
      pGroup.add(torso);

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.42;
      pGroup.add(head);

      const armL = new THREE.Mesh(armGeo, shirtMat);
      armL.position.set(-0.23, 1.18, 0);
      pGroup.add(armL);
      const armR = new THREE.Mesh(armGeo, shirtMat);
      armR.position.set(0.23, 1.18, 0);
      pGroup.add(armR);

      const legL = new THREE.Mesh(legGeo, pantsMat);
      legL.position.set(-0.09, 0.68, 0);
      pGroup.add(legL);
      const legR = new THREE.Mesh(legGeo, pantsMat);
      legR.position.set(0.09, 0.68, 0);
      pGroup.add(legR);

      const umbrella = new THREE.Mesh(umbGeo, umbMats[i % umbMats.length]);
      umbrella.position.set(0, 1.88, 0);
      umbrella.visible = true;
      pGroup.add(umbrella);
      this.umbrellas.push(umbrella);

      const roadX = MAJOR_ROADS_X[i % MAJOR_ROADS_X.length];
      const side = i % 2 === 0 ? 11.4 : -11.4;
      const z = -400 + ((i * 39) % 800);
      const dir = i % 3 === 0 ? -1 : 1;

      pGroup.position.set(roadX + side, 0, z);
      this.group.add(pGroup);

      this.people.push({
        mesh: pGroup,
        umbrella,
        armL,
        armR,
        legL,
        legR,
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
        speed: 1.3 + (i % 5) * 0.25,
        phase: i * 0.7,
        visible: i < this.activeCount
      });
      pGroup.visible = i < this.activeCount;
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

      // Handle GTA-style airborne flung pedestrian physics
      if (p.knocked) {
        p.knockedTimer += dt;
        p.vy -= 24.0 * dt; // Gravity
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rotX += p.spinX * dt;
        p.rotZ += p.spinZ * dt;

        const gY = getGroundHeight(p.x, p.z);
        if (p.y <= gY) {
          p.y = gY;
          if (Math.abs(p.vy) > 4.0) {
            p.vy = -p.vy * 0.38; // Bounce on pavement!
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

        p.umbrella.visible = false;
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.set(p.rotX, p.dir > 0 ? 0 : Math.PI, p.rotZ);

        // Respawn upright on sidewalk after 3.4s
        if (p.knockedTimer > 3.4) {
          p.knocked = false;
          p.knockedTimer = 0;
          p.y = getGroundHeight(p.x, p.z);
          p.rotX = 0;
          p.rotZ = 0;
          p.vx = 0;
          p.vy = 0;
          p.vz = 0;
          p.umbrella.visible = isRaining;
        }
        continue;
      }

      // Recycle distant pedestrians near active player zone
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

      // GTA-style launch when hit by moving car!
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
        p.umbrella.visible = false;

        carP.justCollided = Math.max(carP.justCollided, 0.28);
        carP.triggerCallout?.('LAUNCHED! +150', '#ff2a85', 150, true);
        continue;
      }

      p.umbrella.visible = isRaining;
      const moveSpeed = distSq < 25 ? p.speed * 1.6 : p.speed;
      p.z += p.dir * moveSpeed * dt;
      if (p.z > 660 || p.z < -660) p.dir *= -1;

      p.y = getGroundHeight(p.x, p.z);
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.set(0, p.dir > 0 ? 0 : Math.PI, 0);

      const swing = Math.sin(time * 7 + p.phase) * 0.45;
      p.legL.rotation.x = swing;
      p.legR.rotation.x = -swing;
      p.armL.rotation.x = -swing * 0.7;
      p.armR.rotation.x = swing * 0.7;
    }
  }
}
