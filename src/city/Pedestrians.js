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

      // Umbrella shown automatically during rain!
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
        armL,
        armR,
        legL,
        legR,
        x: roadX + side,
        z,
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
    const px = playerCar.physics.x;
    const pz = playerCar.physics.z;

    for (let i = 0; i < this.umbrellas.length; i++) {
      this.umbrellas[i].visible = isRaining;
    }

    for (let i = 0; i < this.activeCount; i++) {
      const p = this.people[i];
      // Recycle distant pedestrians near active player zone so sidewalks feel alive everywhere
      if (Math.abs(p.x - px) > 220 || Math.abs(p.z - pz) > 220) {
        let bestX = MAJOR_ROADS_X[0];
        let bestD = Infinity;
        for (const rx of MAJOR_ROADS_X) {
          const d = Math.abs(rx - (px + (Math.random() - 0.5) * 200));
          if (d < bestD) { bestD = d; bestX = rx; }
        }
        p.x = bestX + (i % 2 === 0 ? 11.4 : -11.4);
        p.z = Math.max(-650, Math.min(650, pz + (Math.random() - 0.5) * 240));
      }

      const distSq = (p.x - px) ** 2 + (p.z - pz) ** 2;
      let moveSpeed = distSq < 25 ? 0 : p.speed;

      p.z += p.dir * moveSpeed * dt;
      if (p.z > 660 || p.z < -660) p.dir *= -1;

      const y = getGroundHeight(p.x, p.z);
      p.mesh.position.set(p.x, y, p.z);
      p.mesh.rotation.y = p.dir > 0 ? 0 : Math.PI;

      const swing = moveSpeed > 0 ? Math.sin(time * 7 + p.phase) * 0.45 : 0;
      p.legL.rotation.x = swing;
      p.legR.rotation.x = -swing;
      p.armL.rotation.x = -swing * 0.7;
      p.armR.rotation.x = swing * 0.7;
    }
  }
}
