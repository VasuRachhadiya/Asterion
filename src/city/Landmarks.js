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
  ctx.font = 'bold 26px Segoe UI, sans-serif';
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
    this.trainZ = -320;
    this.trainDir = 1;
    this.ferrisWheel = null;

    this._buildHospital(100, -200);
    this._buildPoliceStation(100, 0);
    this._buildSchool(100, 400);
    this._buildShoppingMall(300, -200);
    this._buildGasStation(-20, -240);
    this._buildFireStation(300, 400);
    this._buildFerrisWheel(-80, 100);
    this._buildRailwayAndTrain(645);

    this.scene.add(this.group);
  }

  _addBoxCollider(cx, cz, w, d) {
    this.collisionSystem.addStaticBox(cx - w * 0.5, cx + w * 0.5, cz - d * 0.5, cz + d * 0.5);
  }

  _makeSignBox(text, bg, fg, w, h, x, y, z, rotY = 0) {
    const tex = makeSignTexture(text, bg, fg);
    const faceMat = new THREE.MeshBasicMaterial({ map: tex });
    const sideMat = new THREE.MeshBasicMaterial({ color: fg });
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, 0.35),
      [sideMat, sideMat, sideMat, sideMat, faceMat, faceMat]
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.group.add(mesh);
    return mesh;
  }

  _buildVehicleProp(x, z, rotY, bodyColor, roofColor, hasLightbar = false, kind = 'car') {
    const g = new THREE.Group();
    const isBus = kind === 'bus';
    const isTruck = kind === 'fire';
    const len = isBus ? 8.4 : isTruck ? 7.6 : 4.3;
    const w = isBus || isTruck ? 2.25 : 1.88;
    const h = isBus ? 2.15 : isTruck ? 1.85 : 0.72;

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, len),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.28, metalness: 0.45 })
    );
    body.position.y = 0.36 + h * 0.5;
    g.add(body);

    if (!isBus) {
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.88, isTruck ? 0.85 : 0.52, isTruck ? 2.4 : len * 0.48),
        new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.22, metalness: 0.35 })
      );
      cab.position.set(0, 0.36 + h + (isTruck ? 0.32 : 0.24), isTruck ? 2.2 : -0.15);
      g.add(cab);
    }

    // Glowing headlights & tail lights
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xeef8ff });
    const tlMat = new THREE.MeshBasicMaterial({ color: 0xff1e38 });
    const hlBar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.14, 0.08), hlMat);
    hlBar.position.set(0, 0.68, len * 0.5 + 0.02);
    g.add(hlBar);
    const tlBar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.14, 0.08), tlMat);
    tlBar.position.set(0, 0.72, -len * 0.5 - 0.02);
    g.add(tlBar);

    const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.9 });
    for (const [wx, wz] of [[-w * 0.48, len * 0.31], [w * 0.48, len * 0.31], [-w * 0.48, -len * 0.31], [w * 0.48, -len * 0.31]]) {
      const wh = new THREE.Mesh(wheelGeo, wheelMat);
      wh.position.set(wx, 0.33, wz);
      g.add(wh);
    }

    if (hasLightbar) {
      const barY = isTruck ? 0.36 + h + 0.82 : 0.36 + h + 0.56;
      const redBar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.24), new THREE.MeshBasicMaterial({ color: 0xff1133 }));
      redBar.position.set(-0.25, barY, isTruck ? 2.2 : 0.1);
      g.add(redBar);
      const blueBar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.24), new THREE.MeshBasicMaterial({ color: 0x0088ff }));
      blueBar.position.set(0.25, barY, isTruck ? 2.2 : 0.1);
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
      new THREE.BoxGeometry(0.36, 0.56, 0.22),
      new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.72 })
    );
    torso.position.y = 0.96;
    g.add(torso);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xd9a78b, roughness: 0.8 })
    );
    head.position.y = 1.44;
    g.add(head);
    const legs = new THREE.Mesh(
      new THREE.BoxGeometry(0.30, 0.66, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
    );
    legs.position.y = 0.34;
    g.add(legs);
    if (hasBackpack) {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.38, 0.15),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 })
      );
      pack.position.set(0, 0.96, -0.17);
      g.add(pack);
    }
    g.position.set(x, 0, z);
    this.group.add(g);
  }

  _buildHospital(cx, cz) {
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(58, 0.22, 52), new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.8 }));
    plaza.position.set(cx, 0.05, cz + 4);
    this.group.add(plaza);

    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(44, 24, 34),
      new THREE.MeshStandardMaterial({ color: 0xdce6f2, roughness: 0.38, metalness: 0.2 })
    );
    bldg.position.set(cx, 12, cz);
    this.group.add(bldg);
    this._addBoxCollider(cx, cz, 44, 34);

    // Helipad ring on roof
    const pad = new THREE.Mesh(new THREE.RingGeometry(6, 7.2, 20), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(cx, 24.15, cz);
    this.group.add(pad);

    const redMat = new THREE.MeshBasicMaterial({ color: 0xff1e38 });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(2.2, 7.8, 0.45), redMat);
    crossV.position.set(cx, 15.5, cz + 17.2);
    this.group.add(crossV);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(7.8, 2.2, 0.45), redMat);
    crossH.position.set(cx, 15.5, cz + 17.2);
    this.group.add(crossH);

    this._makeSignBox('CITY HOSPITAL', '#0f172a', '#ff3b5c', 15, 3.6, cx, 7.6, cz + 17.3);
    this._buildVehicleProp(cx - 12, cz + 22, Math.PI / 2, 0xf8fafc, 0xff2244, true, 'car');
    this._buildVehicleProp(cx + 12, cz + 22, -Math.PI / 2, 0xf8fafc, 0xff2244, true, 'car');
    this._buildPersonProp(cx - 3, cz + 19, 0x10b981, false);
    this._buildPersonProp(cx + 3, cz + 19, 0xf8fafc, false);
  }

  _buildPoliceStation(cx, cz) {
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(38, 17, 30),
      new THREE.MeshStandardMaterial({ color: 0x1d283d, roughness: 0.45, metalness: 0.35 })
    );
    bldg.position.set(cx, 8.5, cz);
    this.group.add(bldg);
    this._addBoxCollider(cx, cz, 38, 30);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(38.6, 0.6, 30.6), new THREE.MeshBasicMaterial({ color: 0x00aaff }));
    trim.position.set(cx, 17.1, cz);
    this.group.add(trim);

    this._makeSignBox('POLICE PRECINCT', '#09152b', '#38bdf8', 15, 3.6, cx, 11.2, cz + 15.3);
    this._buildVehicleProp(cx - 10, cz + 19, Math.PI / 2, 0x0f172a, 0xf8fafc, true, 'car');
    this._buildVehicleProp(cx + 10, cz + 19, -Math.PI / 2, 0x0f172a, 0xf8fafc, true, 'car');
    this._buildPersonProp(cx - 4, cz + 16.5, 0x1d4ed8, false);
    this._buildPersonProp(cx, cz + 16.8, 0x1d4ed8, false);
    this._buildPersonProp(cx + 4, cz + 16.5, 0x1d4ed8, false);
  }

  _buildSchool(cx, cz) {
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(46, 13, 28),
      new THREE.MeshStandardMaterial({ color: 0x8d3a2c, roughness: 0.78 })
    );
    bldg.position.set(cx, 6.5, cz - 6);
    this.group.add(bldg);
    this._addBoxCollider(cx, cz - 6, 46, 28);

    // Painted courtyard basketball court
    const court = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 })
    );
    court.rotation.x = -Math.PI / 2;
    court.position.set(cx + 12, 0.08, cz + 18);
    this.group.add(court);

    this._makeSignBox('METRO HIGH SCHOOL', '#1e293b', '#facc15', 16, 3.5, cx, 9.8, cz + 8.3);
    this._buildVehicleProp(cx - 14, cz + 18, Math.PI / 2, 0xfacc15, 0xfacc15, false, 'bus');
    const shirtColors = [0x38bdf8, 0xf43f5e, 0x22c55e, 0xa855f7, 0xf97316, 0xec4899];
    for (let i = 0; i < 8; i++) {
      this._buildPersonProp(cx - 5 + i * 2.8, cz + 13 + (i % 2) * 3.0, shirtColors[i % shirtColors.length], true);
    }
  }

  _buildShoppingMall(cx, cz) {
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(58, 22, 42),
      new THREE.MeshStandardMaterial({ color: 0x1b2336, roughness: 0.25, metalness: 0.65 })
    );
    bldg.position.set(cx, 11, cz);
    this.group.add(bldg);
    this._addBoxCollider(cx, cz, 58, 42);

    this._makeSignBox('ASTERION MALL & MARKET', '#180c2e', '#ff2a85', 20, 4.4, cx, 14.8, cz + 21.3);

    // Night Market Canopy Stalls
    const stallColors = [0xff2a85, 0x00d8ff, 0xfbbf24, 0x22c55e];
    for (let i = 0; i < 4; i++) {
      const sx = cx - 18 + i * 12;
      const stallRoof = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 0.35, 3.6),
        new THREE.MeshBasicMaterial({ color: stallColors[i] })
      );
      stallRoof.position.set(sx, 3.2, cz + 25);
      this.group.add(stallRoof);
      this._buildPersonProp(sx, cz + 26.8, stallColors[(i + 1) % 4], false);
    }

    this._buildVehicleProp(cx - 22, cz + 31, 0, 0x2563eb, 0x1e3a8a, false, 'car');
    this._buildVehicleProp(cx - 14, cz + 31, 0, 0xe11d48, 0x881337, false, 'car');
    this._buildVehicleProp(cx + 14, cz + 31, 0, 0xe2e8f0, 0x94a3b8, false, 'car');
  }

  _buildGasStation(cx, cz) {
    // Glowing Apex Fuel Station canopy
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(22, 1.0, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.6 })
    );
    canopy.position.set(cx, 5.8, cz);
    this.group.add(canopy);

    const glowBand = new THREE.Mesh(
      new THREE.BoxGeometry(22.4, 0.35, 14.4),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    glowBand.position.set(cx, 6.2, cz);
    this.group.add(glowBand);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 });
    for (const [px, pz] of [[-8, -5], [8, -5], [-8, 5], [8, 5]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.8, 0.65), pillarMat);
      p.position.set(cx + px, 2.9, cz + pz);
      this.group.add(p);
    }

    const pumpMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 });
    for (const px of [-4, 4]) {
      const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.8), pumpMat);
      pump.position.set(cx + px, 0.95, cz);
      this.group.add(pump);
    }
    this._makeSignBox('APEX FUEL 24/7', '#061526', '#00f0ff', 10, 2.4, cx, 7.6, cz + 7.2);
    this._buildVehicleProp(cx, cz + 3.2, Math.PI / 2, 0xd91b24, 0x1e293b, false, 'car');
  }

  _buildFireStation(cx, cz) {
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(36, 15, 28),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.65, metalness: 0.15 })
    );
    bldg.position.set(cx, 7.5, cz);
    this.group.add(bldg);
    this._addBoxCollider(cx, cz, 36, 28);

    const doorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
    for (const dx of [-9, 0, 9]) {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.5, 0.3), doorMat);
      bay.position.set(cx + dx, 2.75, cz + 14.1);
      this.group.add(bay);
    }
    this._makeSignBox('METRO FIRE DEPT', '#1a0608', '#ff3b30', 15, 3.4, cx, 10.8, cz + 14.3);
    this._buildVehicleProp(cx, cz + 19, Math.PI / 2, 0xdc2626, 0xf8fafc, true, 'fire');
  }

  _buildFerrisWheel(cx, cz) {
    // Rotating Giant Illuminated Riverfront Ferris Wheel
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(10, 2, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
    );
    base.position.set(cx, 1, cz);
    this.group.add(base);
    this._addBoxCollider(cx, cz, 10, 16);

    const legMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8 });
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.1, 28, 1.1), legMat);
      leg.position.set(cx, 14, cz + side * 4.5);
      this.group.add(leg);
    }

    this.ferrisWheel = new THREE.Group();
    this.ferrisWheel.position.set(cx, 27, cz);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(21, 0.55, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xff2a85 })
    );
    this.ferrisWheel.add(rim);

    const innerRim = new THREE.Mesh(
      new THREE.TorusGeometry(14, 0.32, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    this.ferrisWheel.add(innerRim);

    const podGeo = new THREE.BoxGeometry(2.2, 1.8, 2.2);
    const podMat = new THREE.MeshBasicMaterial({ color: 0xfff0c2 });
    const spokeGeo = new THREE.BoxGeometry(42, 0.25, 0.25);
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(spokeGeo, legMat);
      spoke.rotation.z = (i * Math.PI) / 6;
      this.ferrisWheel.add(spoke);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pod = new THREE.Mesh(podGeo, podMat);
      pod.position.set(Math.cos(a) * 21, Math.sin(a) * 21, 0);
      this.ferrisWheel.add(pod);
    }
    this.group.add(this.ferrisWheel);
  }

  _buildRailwayAndTrain(railX) {
    const railMat = new THREE.MeshStandardMaterial({ color: 0xa0aec0, metalness: 0.9, roughness: 0.22 });
    for (const rx of [railX - 1.1, railX + 1.1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 1480), railMat);
      rail.position.set(rx, 0.12, 0);
      this.group.add(rail);
    }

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

    const plat = new THREE.Mesh(new THREE.BoxGeometry(10, 1.1, 68), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 }));
    plat.position.set(railX + 9, 0.55, -100);
    this.group.add(plat);
    this._addBoxCollider(railX + 9, -100, 10, 68);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(11, 0.5, 64), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.28 }));
    canopy.position.set(railX + 9, 6.2, -100);
    this.group.add(canopy);

    this._makeSignBox('RAILWAY STATION', '#081b2e', '#00e5ff', 16, 3.5, railX + 3.4, 5.2, -100, -Math.PI / 2);

    this.trainGroup = new THREE.Group();
    const trainMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.22 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x00d8ff });
    for (let c = 0; c < 5; c++) {
      const cz = (c - 2) * 17.5;
      const car = new THREE.Mesh(new THREE.BoxGeometry(3.15, 3.4, 16), trainMat);
      car.position.set(0, 1.9, cz);
      this.trainGroup.add(car);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.32, 16), stripeMat);
      stripe.position.set(0, 1.3, cz);
      this.trainGroup.add(stripe);

      const winBand = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.85, 13.5), winMat);
      winBand.position.set(0, 2.45, cz);
      this.trainGroup.add(winBand);
    }
    this.trainGroup.position.set(railX, 0.15, this.trainZ);
    this.group.add(this.trainGroup);
  }

  update(dt, time) {
    const phase = Math.floor(time * 5) % 2 === 0;
    for (const fl of this.flashLights) {
      fl.red.visible = phase;
      fl.blue.visible = !phase;
    }

    if (this.ferrisWheel) {
      this.ferrisWheel.rotation.z = time * 0.18;
    }

    if (this.trainGroup) {
      this.trainZ += this.trainDir * 26 * dt;
      if (this.trainZ > 640) this.trainDir = -1;
      if (this.trainZ < -640) this.trainDir = 1;
      this.trainGroup.position.z = this.trainZ;
    }
  }
}
