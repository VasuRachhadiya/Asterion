import * as THREE from 'three';

function makeSignTexture(text, bg, fg) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 58);
  ctx.fillStyle = fg;
  ctx.font = 'bold 28px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Landmarks {
  constructor(scene, collisionSystem) {
    this.scene = scene;
    this.collisionSystem = collisionSystem;
    this.group = new THREE.Group();
    this.group.name = 'RealWorldLandmarks';

    this.flashLights = [];
    this.trainGroup = null;
    this.trainZ = -400;
    this.trainDir = 1;

    this._buildHospital(100, -200);
    this._buildPoliceStation(100, 0);
    this._buildSchool(100, 400);
    this._buildShoppingMall(300, -200);
    this._buildRailwayAndTrain(645);

    this.scene.add(this.group);
  }

  _addBoxCollider(cx, cz, w, d) {
    this.collisionSystem.addStaticBox(cx - w * 0.5, cx + w * 0.5, cz - d * 0.5, cz + d * 0.5);
  }

  _buildVehicleProp(x, z, rotY, bodyColor, roofColor, hasLightbar = false, isBus = false) {
    const g = new THREE.Group();
    const len = isBus ? 8.2 : 4.2;
    const w = isBus ? 2.2 : 1.85;
    const h = isBus ? 2.1 : 0.75;

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, len),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.3, metalness: 0.4 })
    );
    body.position.y = 0.35 + h * 0.5;
    g.add(body);

    if (!isBus) {
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.85, 0.55, len * 0.48),
        new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.25 })
      );
      cab.position.set(0, 0.35 + h + 0.25, -0.15);
      g.add(cab);
    }

    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
    for (const [wx, wz] of [[-w * 0.48, len * 0.3], [w * 0.48, len * 0.3], [-w * 0.48, -len * 0.3], [w * 0.48, -len * 0.3]]) {
      const wh = new THREE.Mesh(wheelGeo, wheelMat);
      wh.position.set(wx, 0.32, wz);
      g.add(wh);
    }

    if (hasLightbar) {
      const barY = isBus ? 0.35 + h + 0.1 : 0.35 + h + 0.58;
      const redBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.14, 0.22),
        new THREE.MeshBasicMaterial({ color: 0xff1133 })
      );
      redBar.position.set(-0.24, barY, 0.1);
      g.add(redBar);

      const blueBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.14, 0.22),
        new THREE.MeshBasicMaterial({ color: 0x0088ff })
      );
      blueBar.position.set(0.24, barY, 0.1);
      g.add(blueBar);
      this.flashLights.push({ red: redBar, blue: blueBar });
    }

    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.group.add(g);
  }

  _buildPersonProp(x, z, shirtColor, hasBackpack = false) {
    const g = new THREE.Group();
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.55, 0.22),
      new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.75 })
    );
    torso.position.y = 0.95;
    g.add(torso);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xd9a78b, roughness: 0.8 })
    );
    head.position.y = 1.42;
    g.add(head);

    const legs = new THREE.Mesh(
      new THREE.BoxGeometry(0.30, 0.65, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
    );
    legs.position.y = 0.35;
    g.add(legs);

    if (hasBackpack) {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.36, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 })
      );
      pack.position.set(0, 0.95, -0.16);
      g.add(pack);
    }

    g.position.set(x, 0, z);
    this.group.add(g);
  }

  _buildHospital(cx, cz) {
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(44, 24, 34),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.15 })
    );
    bldg.position.set(cx, 12, cz);
    this.group.add(bldg);
    this._addBoxCollider(cx, cz, 44, 34);

    // Glowing Red Cross on front & roof
    const redMat = new THREE.MeshBasicMaterial({ color: 0xff1e38 });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(2.2, 7.5, 0.4), redMat);
    crossV.position.set(cx, 15, cz + 17.2);
    this.group.add(crossV);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(7.5, 2.2, 0.4), redMat);
    crossH.position.set(cx, 15, cz + 17.2);
    this.group.add(crossH);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 3.5),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('CITY HOSPITAL', '#0f172a', '#ff3b5c') })
    );
    sign.position.set(cx, 7.5, cz + 17.2);
    this.group.add(sign);

    // Parked Ambulances
    this._buildVehicleProp(cx - 12, cz + 22, Math.PI / 2, 0xf8fafc, 0xff2244, true, false);
    this._buildVehicleProp(cx + 12, cz + 22, -Math.PI / 2, 0xf8fafc, 0xff2244, true, false);
  }

  _buildPoliceStation(cx, cz) {
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(38, 16, 30),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.3 })
    );
    bldg.position.set(cx, 8, cz);
    this.group.add(bldg);
    this._addBoxCollider(cx, cz, 38, 30);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 3.5),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('POLICE PRECINCT', '#09152b', '#38bdf8') })
    );
    sign.position.set(cx, 11, cz + 15.2);
    this.group.add(sign);

    // Parked Police Cars & Officers
    this._buildVehicleProp(cx - 10, cz + 19, Math.PI / 2, 0x0f172a, 0xf8fafc, true, false);
    this._buildVehicleProp(cx + 10, cz + 19, Math.PI / 2, 0x0f172a, 0xf8fafc, true, false);
    this._buildPersonProp(cx - 4, cz + 16.5, 0x1d4ed8, false);
    this._buildPersonProp(cx + 4, cz + 16.5, 0x1d4ed8, false);
  }

  _buildSchool(cx, cz) {
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(46, 12, 28),
      new THREE.MeshStandardMaterial({ color: 0x993d2b, roughness: 0.78 })
    );
    bldg.position.set(cx, 6, cz - 6);
    this.group.add(bldg);
    this._addBoxCollider(cx, cz - 6, 46, 28);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 3.5),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('METRO HIGH SCHOOL', '#1e293b', '#facc15') })
    );
    sign.position.set(cx, 9.5, cz + 8.2);
    this.group.add(sign);

    // Yellow School Bus & Students with Backpacks
    this._buildVehicleProp(cx - 14, cz + 18, Math.PI / 2, 0xfacc15, 0xfacc15, false, true);
    const shirtColors = [0x38bdf8, 0xf43f5e, 0x22c55e, 0xa855f7, 0xf97316];
    for (let i = 0; i < 6; i++) {
      this._buildPersonProp(cx - 4 + i * 3.2, cz + 13 + (i % 2) * 2.5, shirtColors[i % shirtColors.length], true);
    }
  }

  _buildShoppingMall(cx, cz) {
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(58, 20, 42),
      new THREE.MeshStandardMaterial({ color: 0x1e2538, roughness: 0.3, metalness: 0.55 })
    );
    bldg.position.set(cx, 10, cz);
    this.group.add(bldg);
    this._addBoxCollider(cx, cz, 58, 42);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 4.2),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('ASTERION MALL & MARKET', '#180c2e', '#ff2a85') })
    );
    sign.position.set(cx, 14, cz + 21.2);
    this.group.add(sign);

    // Parked shopper cars & shoppers
    this._buildVehicleProp(cx - 18, cz + 25, 0, 0x3b82f6, 0x3b82f6, false, false);
    this._buildVehicleProp(cx - 10, cz + 25, 0, 0xe11d48, 0xe11d48, false, false);
    this._buildPersonProp(cx + 4, cz + 23, 0xec4899, false);
    this._buildPersonProp(cx + 8, cz + 24, 0x22d3ee, false);
  }

  _buildRailwayAndTrain(railX) {
    // Dual steel rails running N-S along railX
    const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.25 });
    for (const rx of [railX - 1.1, railX + 1.1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 1480), railMat);
      rail.position.set(rx, 0.12, 0);
      this.group.add(rail);
    }

    // Instanced railway sleepers
    const tieGeo = new THREE.BoxGeometry(3.4, 0.10, 0.42);
    const tieMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.9 });
    const tieCount = 480;
    const tieInst = new THREE.InstancedMesh(tieGeo, tieMat, tieCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < tieCount; i++) {
      dummy.position.set(railX, 0.05, -720 + i * 3.0);
      dummy.updateMatrix();
      tieInst.setMatrixAt(i, dummy.matrix);
    }
    this.group.add(tieInst);

    // Railway Station Platform & Canopy at (railX + 12, -100)
    const plat = new THREE.Mesh(
      new THREE.BoxGeometry(10, 1.1, 68),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
    );
    plat.position.set(railX + 9, 0.55, -100);
    this.group.add(plat);
    this._addBoxCollider(railX + 9, -100, 10, 68);

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(11, 0.5, 64),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
    );
    canopy.position.set(railX + 9, 6.2, -100);
    this.group.add(canopy);

    const stSign = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 3.5),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('RAILWAY STATION', '#081b2e', '#00e5ff') })
    );
    stSign.rotation.y = -Math.PI / 2;
    stSign.position.set(railX + 3.4, 5.2, -100);
    this.group.add(stSign);

    // Animated 4-car Commuter Train
    this.trainGroup = new THREE.Group();
    const trainMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.25 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x00d8ff });
    for (let c = 0; c < 4; c++) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.4, 16), trainMat);
      car.position.set(0, 1.9, (c - 1.5) * 17.5);
      this.trainGroup.add(car);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.35, 16), stripeMat);
      stripe.position.set(0, 2.2, (c - 1.5) * 17.5);
      this.trainGroup.add(stripe);
    }
    this.trainGroup.position.set(railX, 0.15, this.trainZ);
    this.group.add(this.trainGroup);
  }

  update(dt, time) {
    // Flash police/ambulance lightbars
    const phase = Math.floor(time * 5) % 2 === 0;
    for (const fl of this.flashLights) {
      fl.red.visible = phase;
      fl.blue.visible = !phase;
    }

    // Move commuter train smoothly along the railway line
    if (this.trainGroup) {
      this.trainZ += this.trainDir * 24 * dt;
      if (this.trainZ > 640) this.trainDir = -1;
      if (this.trainZ < -640) this.trainDir = 1;
      this.trainGroup.position.z = this.trainZ;
    }
  }
}
