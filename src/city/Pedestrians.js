import * as THREE from 'three';
import { MAJOR_ROADS, CANAL_Z, BRIDGE_HALF_LENGTH, getGroundHeight } from './CityLayout.js';

const SHIRT_COLORS = [0x0ea5e9, 0xf43f5e, 0xeab308, 0xa855f7, 0x22c55e, 0xe2e8f0];

export class Pedestrians {
  constructor(scene, maxCount = 36) {
    this.scene = scene;
    this.activeCount = maxCount;
    this.group = new THREE.Group();
    this.group.name = 'Pedestrians';
    this.people = [];

    this._initPool();
    this.scene.add(this.group);
  }

  _initPool() {
    const headGeo = new THREE.SphereGeometry(0.16, 8, 8);
    const torsoGeo = new THREE.BoxGeometry(0.36, 0.55, 0.22);
    const legGeo = new THREE.BoxGeometry(0.14, 0.65, 0.14);
    legGeo.translate(0, -0.32, 0);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a78b, roughness: 0.8 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

    for (let i = 0; i < 40; i++) {
      const pGroup = new THREE.Group();
      const shirtMat = new THREE.MeshStandardMaterial({
        color: SHIRT_COLORS[i % SHIRT_COLORS.length],
        roughness: 0.75
      });

      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.y = 0.96;
      pGroup.add(torso);

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.42;
      pGroup.add(head);

      const legL = new THREE.Mesh(legGeo, pantsMat);
      legL.position.set(-0.09, 0.68, 0);
      pGroup.add(legL);

      const legR = new THREE.Mesh(legGeo, pantsMat);
      legR.position.set(0.09, 0.68, 0);
      pGroup.add(legR);

      const roadX = MAJOR_ROADS[i % MAJOR_ROADS.length];
      const side = i % 2 === 0 ? 10.0 : -10.0;
      const z = -320 + ((i * 37) % 640);
      const dir = i % 3 === 0 ? -1 : 1;

      pGroup.position.set(roadX + side, 0, z);
      this.group.add(pGroup);

      this.people.push({
        mesh: pGroup,
        legL,
        legR,
        x: roadX + side,
        z,
        dir,
        speed: 1.3 + (i % 4) * 0.25,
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

  update(dt, time, playerCar) {
    const px = playerCar.physics.x;
    const pz = playerCar.physics.z;

    for (let i = 0; i < this.activeCount; i++) {
      const p = this.people[i];
      // Pause if player car is very close
      const distSq = (p.x - px) ** 2 + (p.z - pz) ** 2;
      let moveSpeed = p.speed;
      if (distSq < 25) {
        moveSpeed = 0;
      }

      p.z += p.dir * moveSpeed * dt;
      // Keep out of canal unless on bridge sidewalk
      if (Math.abs(p.z - CANAL_Z) < BRIDGE_HALF_LENGTH + 2) {
        p.dir *= -1;
        p.z += p.dir * 2.5;
      }
      if (p.z > 360 || p.z < -360) {
        p.dir *= -1;
      }

      const y = getGroundHeight(p.x, p.z);
      p.mesh.position.set(p.x, y, p.z);
      p.mesh.rotation.y = p.dir > 0 ? 0 : Math.PI;

      const swing = moveSpeed > 0 ? Math.sin(time * 7 + p.phase) * 0.45 : 0;
      p.legL.rotation.x = swing;
      p.legR.rotation.x = -swing;
    }
  }
}
