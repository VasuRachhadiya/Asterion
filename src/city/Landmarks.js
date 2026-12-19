import * as THREE from 'three';
import { PersonFactory } from './PersonFactory.js';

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
    this.carousel = null;
    this.carouselPods = [];
    this.peopleRigs = [];

    this._buildHospital(100, -200);
    this._buildPoliceStation(100, 0);
    this._buildSchool(100, 400);
    this._buildShoppingMall(300, -200);
    this._buildGasStation(-20, -240);
    this._buildFireStation(300, 400);
    this._buildAmusementPark(100, 200);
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

    // Register solid AABB collider for every parked vehicle (bus, fire truck, police, ambulance, cars)
    const isTurned = Math.abs(Math.sin(rotY)) > 0.7;
    this._addBoxCollider(x, z, isTurned ? len : w, isTurned ? w : len);
  }

  _buildPersonProp(x, z, shirtColor, hasBackpack = false, role = 'civilian', action = null) {
    const seed = Math.abs(Math.round(x * 7 + z * 13));
    const rig = PersonFactory.createPerson(seed, {
      shirtColor,
      hasBackpack,
      role,
      action: action || ['talk', 'wave', 'phone', 'look'][seed % 4],
      showUmbrella: false
    });
    rig.mesh.position.set(x, 0, z);
    const homeRotY = (seed % 8) * (Math.PI / 4);
    rig.mesh.rotation.y = homeRotY;
    this.group.add(rig.mesh);
    this.peopleRigs.push({
      rig,
      homeX: x,
      homeZ: z,
      homeRotY,
      x,
      y: 0,
      z,
      launched: false,
      launchTimer: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spinX: 0,
      spinZ: 0
    });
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
    this._buildPersonProp(cx - 3, cz + 19, 0x059669, false, 'emt', 'talk');
    this._buildPersonProp(cx + 3, cz + 19, 0xf8fafc, false, 'emt', 'wave');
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
    this._buildPersonProp(cx - 4, cz + 16.5, 0x1e3a8a, false, 'police', 'look');
    this._buildPersonProp(cx, cz + 16.8, 0x1e3a8a, false, 'police', 'wave');
    this._buildPersonProp(cx + 4, cz + 16.5, 0x1e3a8a, false, 'police', 'talk');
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
      this._buildPersonProp(
        cx - 5 + i * 2.8,
        cz + 13 + (i % 2) * 3.0,
        shirtColors[i % shirtColors.length],
        true,
        'student',
        ['talk', 'wave', 'phone', 'look'][i % 4]
      );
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
      this._addBoxCollider(sx, cz + 25, 5.5, 3.6);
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
      this._addBoxCollider(cx + px, cz + pz, 0.9, 0.9);
    }

    const pumpMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 });
    for (const px of [-4, 4]) {
      const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.8), pumpMat);
      pump.position.set(cx + px, 0.95, cz);
      this.group.add(pump);
      this._addBoxCollider(cx + px, cz, 1.2, 1.0);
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

  _buildAmusementPark(cx, cz) {
    // Dedicated 94m x 94m paved plaza completely clear of all roads (x=0..200, z=100..300)
    const plaza = new THREE.Mesh(
      new THREE.BoxGeometry(94, 0.3, 94),
      new THREE.MeshStandardMaterial({ color: 0x1c2433, roughness: 0.78 })
    );
    plaza.position.set(cx, 0.05, cz);
    this.group.add(plaza);

    // Decorative neon entrance arch facing North Avenue (z = 100)
    const archMat = new THREE.MeshStandardMaterial({ color: 0x263248, metalness: 0.7 });
    for (const sx of [-10, 10]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.4, 9.5, 1.4), archMat);
      col.position.set(cx + sx, 4.75, cz - 42);
      this.group.add(col);
      this._addBoxCollider(cx + sx, cz - 42, 1.6, 1.6);
    }
    this._makeSignBox('ASTERION AMUSEMENT PARK', '#1a092e', '#ff2a85', 22, 3.6, cx, 10.5, cz - 42);

    // Solid low perimeter fence on West, East & South sides (prevents accidental drive-throughs)
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 });
    const fW = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 92), fenceMat);
    fW.position.set(cx - 46.5, 1.1, cz);
    this.group.add(fW);
    this._addBoxCollider(cx - 46.5, cz, 1.6, 92);

    const fE = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 92), fenceMat);
    fE.position.set(cx + 46.5, 1.1, cz);
    this.group.add(fE);
    this._addBoxCollider(cx + 46.5, cz, 1.6, 92);

    const fS = new THREE.Mesh(new THREE.BoxGeometry(92, 2.2, 1.2), fenceMat);
    fS.position.set(cx, 1.1, cz + 46.5);
    this.group.add(fS);
    this._addBoxCollider(cx, cz + 46.5, 92, 1.6);

    // 1. GRAND FERRIS WHEEL on proper A-frame steel base & solid concrete plinth
    const fx = cx - 22;
    const fz = cz + 12;
    const fBase = new THREE.Mesh(
      new THREE.BoxGeometry(16, 1.8, 18),
      new THREE.MeshStandardMaterial({ color: 0x263042, roughness: 0.65 })
    );
    fBase.position.set(fx, 0.9, fz);
    this.group.add(fBase);
    this._addBoxCollider(fx, fz, 17, 19);

    const legMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.25 });
    for (const side of [-1, 1]) {
      for (const splay of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.0, 29, 1.0), legMat);
        leg.position.set(fx + splay * 3.8, 14.5, fz + side * 4.8);
        leg.rotation.z = splay * 0.25;
        this.group.add(leg);
      }
    }

    this.ferrisWheel = new THREE.Group();
    this.ferrisWheel.position.set(fx, 27.5, fz);
    this.ferrisWheel.add(new THREE.Mesh(
      new THREE.TorusGeometry(20, 0.55, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xff2a85 })
    ));
    this.ferrisWheel.add(new THREE.Mesh(
      new THREE.TorusGeometry(13.5, 0.34, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    ));
    const spokeGeo = new THREE.BoxGeometry(40, 0.25, 0.25);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(spokeGeo, legMat);
      sp.rotation.z = (i * Math.PI) / 6;
      this.ferrisWheel.add(sp);
    }
    const podGeo = new THREE.BoxGeometry(2.2, 1.8, 2.2);
    const podMat = new THREE.MeshBasicMaterial({ color: 0xfff0c2 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pod = new THREE.Mesh(podGeo, podMat);
      pod.position.set(Math.cos(a) * 20, Math.sin(a) * 20, 0);
      this.ferrisWheel.add(pod);
    }
    this.group.add(this.ferrisWheel);

    // 2. ROTATING MERRY-GO-ROUND (CAROUSEL) on solid circular base & collider!
    const mx = cx + 22;
    const mz = cz + 10;
    const cPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(11.5, 12.2, 1.4, 24),
      new THREE.MeshStandardMaterial({ color: 0x2d3748, roughness: 0.65 })
    );
    cPlinth.position.set(mx, 0.7, mz);
    this.group.add(cPlinth);
    // Exact circular stone plinth collider matching outer 12.2m radius
    this.collisionSystem.addStaticCylinder(mx, mz, 12.2);

    this.carousel = new THREE.Group();
    this.carousel.position.set(mx, 1.4, mz);

    const floorDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(10.8, 10.8, 0.35, 24),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 })
    );
    floorDisc.position.y = 0.18;
    this.carousel.add(floorDisc);

    const centerPole = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.4, 7.2, 14),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.22 })
    );
    centerPole.position.y = 3.6;
    this.carousel.add(centerPole);

    // Illuminated circus dome canopy
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(11.8, 4.4, 16),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 })
    );
    canopy.position.y = 9.2;
    this.carousel.add(canopy);

    const canopyRing = new THREE.Mesh(
      new THREE.TorusGeometry(11.4, 0.28, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff })
    );
    canopyRing.rotation.x = Math.PI / 2;
    canopyRing.position.y = 7.1;
    this.carousel.add(canopyRing);

    // 8 Bobbing Carousel Horses/Seats on vertical brass poles
    const podColors = [0xff2a85, 0x00e5ff, 0xfacc15, 0xa855f7, 0x22c55e, 0xf97316, 0x38bdf8, 0xf43f5e];
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.08, 6.8, 6);
    const horseGeo = new THREE.BoxGeometry(0.85, 0.85, 1.65);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = Math.cos(a) * 7.8;
      const pz = Math.sin(a) * 7.8;
      const pole = new THREE.Mesh(poleGeo, centerPole.material);
      pole.position.set(px, 3.6, pz);
      this.carousel.add(pole);

      const pod = new THREE.Mesh(
        horseGeo,
        new THREE.MeshStandardMaterial({ color: podColors[i], roughness: 0.35, metalness: 0.2 })
      );
      pod.position.set(px, 2.2, pz);
      pod.rotation.y = -a;
      this.carousel.add(pod);
      this.carouselPods.push({ mesh: pod, phase: i * 0.9 });
    }
    this.group.add(this.carousel);

    // 3. Carnival Ticket Booth, Game Stalls & Visitors
    const stallColors = [0xff2a85, 0x00d8ff, 0xfbbf24, 0x22c55e];
    for (let i = 0; i < 4; i++) {
      const sx = cx - 22 + i * 14.5;
      const booth = new THREE.Mesh(
        new THREE.BoxGeometry(5.8, 3.4, 4.2),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 })
      );
      booth.position.set(sx, 1.7, cz - 24);
      this.group.add(booth);
      this._addBoxCollider(sx, cz - 24, 6.0, 4.4);

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(6.4, 0.4, 4.8),
        new THREE.MeshBasicMaterial({ color: stallColors[i] })
      );
      roof.position.set(sx, 3.6, cz - 24);
      this.group.add(roof);

      this._buildPersonProp(sx, cz - 19.5, stallColors[(i + 1) % 4], false);
    }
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

  getTrainBounds() {
    if (!this.trainGroup) return null;
    const tx = this.trainGroup.position.x;
    const tz = this.trainGroup.position.z;
    // 5 cars * ~17.5m = ~86m total length, 3.2m wide
    return {
      minX: tx - 1.7,
      maxX: tx + 1.7,
      minZ: tz - 43.0,
      maxZ: tz + 43.0
    };
  }

  update(dt, time, playerCar = null) {
    const phase = Math.floor(time * 5) % 2 === 0;
    for (const fl of this.flashLights) {
      fl.red.visible = phase;
      fl.blue.visible = !phase;
    }

    if (this.ferrisWheel) {
      this.ferrisWheel.rotation.z = time * 0.18;
    }

    if (this.carousel) {
      this.carousel.rotation.y = time * 0.65;
      for (const cp of this.carouselPods) {
        cp.mesh.position.y = 2.4 + Math.sin(time * 2.8 + cp.phase) * 0.55;
      }
    }

    // Animate & collide ALL landmark NPCs (police, EMTs, students, shoppers, carnival visitors)
    const carP = playerCar?.physics;
    const carSpeed = carP ? Math.hypot(carP.vx, carP.vz) : 0;
    for (let i = 0; i < this.peopleRigs.length; i++) {
      const p = this.peopleRigs[i];
      if (p.launched) {
        p.launchTimer -= dt;
        p.vy -= 22.0 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rig.mesh.rotation.x += p.spinX * dt;
        p.rig.mesh.rotation.z += p.spinZ * dt;

        if (p.y <= 0) {
          p.y = 0;
          if (Math.abs(p.vy) > 2.2) {
            p.vy = -p.vy * 0.34;
            p.vx *= 0.68;
            p.vz *= 0.68;
            p.spinX *= 0.6;
            p.spinZ *= 0.6;
          } else {
            p.vy = 0;
            p.vx *= 0.85;
            p.vz *= 0.85;
          }
        }
        p.rig.mesh.position.set(p.x, p.y, p.z);
        if (p.launchTimer <= 0) {
          p.launched = false;
          p.x = p.homeX;
          p.y = 0;
          p.z = p.homeZ;
          p.rig.mesh.position.set(p.homeX, 0, p.homeZ);
          p.rig.mesh.rotation.set(0, p.homeRotY, 0);
        }
        continue;
      }

      if (carP && carP.y < 2.6 && carSpeed > 1.0) {
        const dx = p.x - carP.x;
        const dz = p.z - carP.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < 5.0) {
          const dist = Math.sqrt(distSq) || 0.1;
          const nx = dx / dist;
          const nz = dz / dist;
          const power = Math.min(34, Math.max(9.5, carSpeed * 1.45));
          p.launched = true;
          p.launchTimer = 6.5;
          p.vx = carP.vx * 1.2 + nx * (power * 0.45);
          p.vz = carP.vz * 1.2 + nz * (power * 0.45);
          p.vy = 9.0 + Math.min(18, carSpeed * 0.36);
          p.spinX = (i % 2 === 0 ? 1 : -1) * 11;
          p.spinZ = (i % 3 === 0 ? 1 : -1) * 9;
          carP.justCollided = Math.max(carP.justCollided || 0, 0.28);
          carP.addWantedHeat?.(1.0);
          carP.triggerCallout?.('LAUNCHED! +150', '#ff2a85', 150, true);
          continue;
        }
      }

      PersonFactory.animate(p.rig, time, false);
    }

    if (this.trainGroup) {
      this.trainZ += this.trainDir * 26 * dt;
      if (this.trainZ > 640) this.trainDir = -1;
      if (this.trainZ < -640) this.trainDir = 1;
      this.trainGroup.position.z = this.trainZ;
    }
  }
}
