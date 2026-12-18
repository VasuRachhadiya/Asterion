import * as THREE from 'three';

const sharedGeo = {};
const sharedMat = {};

function getSharedMat(key, factory) {
  if (!sharedMat[key]) sharedMat[key] = factory();
  return sharedMat[key];
}

function getSharedGeo(key, factory) {
  if (!sharedGeo[key]) sharedGeo[key] = factory();
  return sharedGeo[key];
}

/**
 * Sculpted lower chassis + fender haunches profile.
 * Shape X -> +Z (front), Shape Y -> +Y (up).
 */
function createLowerChassisGeo(style) {
  return getSharedGeo(`lower_chassis_${style}`, () => {
    const s = new THREE.Shape();
    if (style === 'gt') {
      s.moveTo(-2.34, 0.24);
      s.lineTo(2.28, 0.20);
      s.lineTo(2.40, 0.34);
      s.lineTo(2.32, 0.52);
      s.lineTo(1.55, 0.64);
      s.lineTo(0.82, 0.68);
      s.lineTo(-1.10, 0.72);
      s.lineTo(-2.18, 0.68);
      s.lineTo(-2.36, 0.52);
      s.closePath();
    } else if (style === 'spectre') {
      s.moveTo(-2.28, 0.22);
      s.lineTo(2.24, 0.19);
      s.lineTo(2.36, 0.33);
      s.lineTo(2.15, 0.50);
      s.lineTo(1.05, 0.64);
      s.lineTo(-1.15, 0.66);
      s.lineTo(-2.20, 0.62);
      s.lineTo(-2.30, 0.44);
      s.closePath();
    } else if (style === 'drift') {
      s.moveTo(-2.18, 0.22);
      s.lineTo(2.16, 0.19);
      s.lineTo(2.26, 0.36);
      s.lineTo(2.04, 0.54);
      s.lineTo(0.86, 0.66);
      s.lineTo(-1.05, 0.68);
      s.lineTo(-2.05, 0.66);
      s.lineTo(-2.20, 0.50);
      s.closePath();
    } else {
      // 'apex' — Asterion Apex low-wide supercar
      s.moveTo(-2.26, 0.21);
      s.lineTo(2.22, 0.17);
      s.lineTo(2.34, 0.29);
      s.lineTo(2.02, 0.48);
      s.lineTo(0.92, 0.62);
      s.lineTo(-1.12, 0.66);
      s.lineTo(-2.16, 0.64);
      s.lineTo(-2.28, 0.46);
      s.closePath();
    }

    const width = style === 'gt' ? 1.82 : 1.80;
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.06,
      bevelSegments: 3,
      curveSegments: 10
    });
    geo.rotateY(-Math.PI / 2);
    geo.translate(width / 2, 0, 0);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * Tapered greenhouse / cabin roof profile (narrower than lower body for realistic shoulder line).
 */
function createCabinRoofGeo(style) {
  return getSharedGeo(`cabin_roof_${style}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-1.35, 0.62);
    s.lineTo(0.88, 0.62);
    s.lineTo(0.24, 1.07);
    s.lineTo(-0.88, 1.07);
    s.closePath();

    const width = 1.44;
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.04,
      bevelSegments: 2
    });
    geo.rotateY(-Math.PI / 2);
    geo.translate(width / 2, 0, 0);
    geo.computeVertexNormals();
    return geo;
  });
}

function createRealisticWheel(rimMat, tireMat, caliperMat, isLeft) {
  const wheelGroup = new THREE.Group();

  // Tire with slightly rounded profile
  const tireGeo = getSharedGeo('real_tire', () => {
    const g = new THREE.CylinderGeometry(0.34, 0.34, 0.28, 28);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Inner rim barrel
  const barrelGeo = getSharedGeo('real_barrel', () => {
    const g = new THREE.CylinderGeometry(0.24, 0.24, 0.25, 22);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  wheelGroup.add(new THREE.Mesh(barrelGeo, rimMat));

  // Center hub
  const hubGeo = getSharedGeo('real_hub', () => {
    const g = new THREE.CylinderGeometry(0.06, 0.06, 0.29, 12);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  wheelGroup.add(new THREE.Mesh(hubGeo, rimMat));

  // 10 thin Y-style alloy spokes on outer face
  const spokeGeo = getSharedGeo('real_spoke', () => new THREE.BoxGeometry(0.02, 0.44, 0.026));
  const xOff = isLeft ? -0.132 : 0.132;
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.position.x = xOff;
    spoke.rotation.x = (i * Math.PI) / 5;
    wheelGroup.add(spoke);
  }

  // Perforated brake disc + caliper
  const discGeo = getSharedGeo('real_disc', () => {
    const g = new THREE.CylinderGeometry(0.19, 0.19, 0.03, 18);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const disc = new THREE.Mesh(discGeo, getSharedMat('disc_steel', () => new THREE.MeshStandardMaterial({
    color: 0x77808d,
    metalness: 0.85,
    roughness: 0.35
  })));
  wheelGroup.add(disc);

  const calGeo = getSharedGeo('real_caliper', () => new THREE.BoxGeometry(0.07, 0.12, 0.08));
  const cal = new THREE.Mesh(calGeo, caliperMat);
  cal.position.set(isLeft ? -0.04 : 0.04, 0.09, -0.11);
  wheelGroup.add(cal);

  return wheelGroup;
}

export class CarFactory {
  static createCar(spec, paintHex = spec.defaultColor) {
    const root = new THREE.Group();
    root.name = `car_${spec.id}`;

    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'bodyGroup';
    root.add(bodyGroup);

    const paintMat = new THREE.MeshPhysicalMaterial({
      color: paintHex,
      metalness: 0.72,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08
    });

    const carbonMat = getSharedMat('carbon', () => new THREE.MeshStandardMaterial({
      color: 0x12151b,
      metalness: 0.35,
      roughness: 0.45
    }));

    const glassMat = getSharedMat('car_glass', () => new THREE.MeshPhysicalMaterial({
      color: 0x060d16,
      metalness: 0.1,
      roughness: 0.04,
      transparent: true,
      opacity: 0.52,
      clearcoat: 1.0
    }));

    const interiorMat = getSharedMat('interior', () => new THREE.MeshStandardMaterial({
      color: 0x1a1d24,
      metalness: 0.1,
      roughness: 0.82
    }));

    const seatMat = getSharedMat('seat_leather', () => new THREE.MeshStandardMaterial({
      color: 0x262b36,
      metalness: 0.1,
      roughness: 0.65
    }));

    const tireMat = getSharedMat('tire', () => new THREE.MeshStandardMaterial({
      color: 0x121316,
      metalness: 0.05,
      roughness: 0.88
    }));

    const rimMat = getSharedMat('rim', () => new THREE.MeshStandardMaterial({
      color: 0xd5dce6,
      metalness: 0.94,
      roughness: 0.18
    }));

    const caliperMat = getSharedMat('caliper', () => new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      metalness: 0.55,
      roughness: 0.35
    }));

    const headlightMat = getSharedMat('headlight', () => new THREE.MeshBasicMaterial({
      color: 0xf0f9ff
    }));

    const drlMat = getSharedMat('drl_blade', () => new THREE.MeshBasicMaterial({
      color: 0x38bdf8
    }));

    const taillightMat = new THREE.MeshStandardMaterial({
      color: 0xff1a35,
      emissive: 0xff0d28,
      emissiveIntensity: 2.8,
      roughness: 0.15
    });

    const dashGlowMat = getSharedMat('dash_glow', () => new THREE.MeshBasicMaterial({
      color: 0x00e5ff
    }));

    // 1. Sculpted Lower Chassis & Tapered Greenhouse
    const lowerBody = new THREE.Mesh(createLowerChassisGeo(spec.style), paintMat);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    bodyGroup.add(lowerBody);

    const cabinGlass = new THREE.Mesh(createCabinRoofGeo(spec.style), glassMat);
    bodyGroup.add(cabinGlass);

    // Painted Roof Cap & A/C-Pillars
    const roofCapGeo = getSharedGeo('roof_cap', () => new THREE.BoxGeometry(1.34, 0.04, 1.06));
    const roofCap = new THREE.Mesh(roofCapGeo, spec.style === 'apex' ? carbonMat : paintMat);
    roofCap.position.set(0, 1.09, -0.32);
    bodyGroup.add(roofCap);

    // Sculpted Wheel Arch Fenders & Side Intakes
    const archGeo = getSharedGeo('wheel_arch_flare', () => new THREE.BoxGeometry(2.04, 0.20, 0.86));
    const frontArch = new THREE.Mesh(archGeo, paintMat);
    frontArch.position.set(0, 0.36, 1.38);
    bodyGroup.add(frontArch);

    const rearArch = new THREE.Mesh(archGeo, paintMat);
    rearArch.position.set(0, 0.38, -1.36);
    bodyGroup.add(rearArch);

    // Dark recessed wheel well liners
    const wellGeo = getSharedGeo('wheel_well', () => new THREE.BoxGeometry(1.94, 0.36, 0.78));
    for (const wz of [1.38, -1.36]) {
      const well = new THREE.Mesh(wellGeo, carbonMat);
      well.position.set(0, 0.36, wz);
      bodyGroup.add(well);
    }

    // Side Aero Intakes & Skirts
    const skirtGeo = getSharedGeo('side_skirt', () => new THREE.BoxGeometry(2.02, 0.08, 2.76));
    const skirt = new THREE.Mesh(skirtGeo, carbonMat);
    skirt.position.set(0, 0.19, 0);
    bodyGroup.add(skirt);

    const intakeGeo = getSharedGeo('side_intake', () => new THREE.BoxGeometry(1.96, 0.20, 0.52));
    const intake = new THREE.Mesh(intakeGeo, carbonMat);
    intake.position.set(0, 0.44, -0.78);
    bodyGroup.add(intake);

    // 2. Front Splitter, Grille & Rear Diffuser + Quad Exhausts
    const splitterGeo = getSharedGeo('front_splitter', () => new THREE.BoxGeometry(2.00, 0.05, 0.36));
    const splitter = new THREE.Mesh(splitterGeo, carbonMat);
    splitter.position.set(0, 0.16, 2.20);
    bodyGroup.add(splitter);

    const grilleGeo = getSharedGeo('front_grille', () => new THREE.BoxGeometry(1.36, 0.16, 0.10));
    const grille = new THREE.Mesh(grilleGeo, carbonMat);
    grille.position.set(0, 0.26, 2.30);
    bodyGroup.add(grille);

    const diffuserGeo = getSharedGeo('rear_diffuser', () => new THREE.BoxGeometry(1.88, 0.20, 0.18));
    const diffuser = new THREE.Mesh(diffuserGeo, carbonMat);
    diffuser.position.set(0, 0.24, -2.26);
    bodyGroup.add(diffuser);

    const exhaustGeo = getSharedGeo('exhaust', () => {
      const g = new THREE.CylinderGeometry(0.052, 0.052, 0.16, 12);
      g.rotateX(Math.PI / 2);
      return g;
    });
    for (const ex of [-0.54, -0.38, 0.38, 0.54]) {
      const pipe = new THREE.Mesh(exhaustGeo, rimMat);
      pipe.position.set(ex, 0.21, -2.31);
      bodyGroup.add(pipe);
    }

    // 3. Sculpted Side Mirrors
    const mirrorStemGeo = getSharedGeo('mirror_stem', () => new THREE.BoxGeometry(0.14, 0.035, 0.05));
    const mirrorCapGeo = getSharedGeo('mirror_cap', () => new THREE.BoxGeometry(0.18, 0.075, 0.12));
    for (const side of [-1, 1]) {
      const stem = new THREE.Mesh(mirrorStemGeo, carbonMat);
      stem.position.set(side * 0.94, 0.68, 0.48);
      bodyGroup.add(stem);
      const cap = new THREE.Mesh(mirrorCapGeo, paintMat);
      cap.position.set(side * 1.03, 0.70, 0.45);
      cap.rotation.y = side * -0.18;
      bodyGroup.add(cap);
    }

    // 4. Spoiler
    if (spec.style === 'gt') {
      const duckGeo = getSharedGeo('spoiler_duck', () => new THREE.BoxGeometry(1.82, 0.09, 0.22));
      const duck = new THREE.Mesh(duckGeo, paintMat);
      duck.position.set(0, 0.76, -2.14);
      duck.rotation.x = 0.25;
      bodyGroup.add(duck);
    } else {
      const wingH = spec.style === 'drift' ? 0.34 : 0.22;
      const bladeGeo = getSharedGeo('spoiler_blade', () => new THREE.BoxGeometry(1.90, 0.045, 0.26));
      const blade = new THREE.Mesh(bladeGeo, carbonMat);
      blade.position.set(0, 0.70 + wingH, -2.04);
      blade.rotation.x = 0.12;
      blade.castShadow = true;
      bodyGroup.add(blade);

      const pylonGeo = getSharedGeo(`spoiler_pylon_${spec.style}`, () => new THREE.BoxGeometry(0.038, wingH, 0.14));
      for (const px of [-0.52, 0.52]) {
        const pylon = new THREE.Mesh(pylonGeo, carbonMat);
        pylon.position.set(px, 0.70 + wingH / 2, -2.04);
        bodyGroup.add(pylon);
      }
      const epGeo = getSharedGeo('spoiler_ep', () => new THREE.BoxGeometry(0.03, 0.15, 0.30));
      for (const px of [-0.95, 0.95]) {
        const ep = new THREE.Mesh(epGeo, paintMat);
        ep.position.set(px, 0.70 + wingH, -2.04);
        bodyGroup.add(ep);
      }
    }

    // 5. Realistic Interior Cockpit
    const dashGeo = getSharedGeo('dashboard', () => new THREE.BoxGeometry(1.42, 0.20, 0.36));
    const dash = new THREE.Mesh(dashGeo, interiorMat);
    dash.position.set(0, 0.62, 0.38);
    bodyGroup.add(dash);

    const clusterGeo = getSharedGeo('dash_cluster', () => new THREE.BoxGeometry(0.36, 0.09, 0.04));
    const cluster = new THREE.Mesh(clusterGeo, dashGlowMat);
    cluster.position.set(-0.36, 0.72, 0.30);
    cluster.rotation.x = -0.25;
    bodyGroup.add(cluster);

    const steeringWheelGroup = new THREE.Group();
    steeringWheelGroup.position.set(-0.36, 0.71, 0.16);
    steeringWheelGroup.rotation.x = -0.35;
    const swRimGeo = getSharedGeo('sw_rim', () => new THREE.TorusGeometry(0.14, 0.02, 8, 20));
    steeringWheelGroup.add(new THREE.Mesh(swRimGeo, carbonMat));
    const swSpokeGeo = getSharedGeo('sw_spoke', () => new THREE.BoxGeometry(0.24, 0.03, 0.02));
    steeringWheelGroup.add(new THREE.Mesh(swSpokeGeo, rimMat));
    bodyGroup.add(steeringWheelGroup);

    const seatBaseGeo = getSharedGeo('seat_base', () => new THREE.BoxGeometry(0.46, 0.12, 0.48));
    const seatBackGeo = getSharedGeo('seat_back', () => new THREE.BoxGeometry(0.44, 0.56, 0.12));
    for (const sx of [-0.36, 0.36]) {
      const base = new THREE.Mesh(seatBaseGeo, seatMat);
      base.position.set(sx, 0.36, -0.26);
      bodyGroup.add(base);
      const back = new THREE.Mesh(seatBackGeo, seatMat);
      back.position.set(sx, 0.64, -0.48);
      back.rotation.x = -0.20;
      bodyGroup.add(back);
    }

    // 6. Slanted LED Headlights + DRL Blades + Rear Lightbar
    const hlGeo = getSharedGeo('hl_housing', () => new THREE.BoxGeometry(0.38, 0.06, 0.10));
    const drlGeo = getSharedGeo('drl_geo', () => new THREE.BoxGeometry(0.40, 0.022, 0.11));
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(hlGeo, headlightMat);
      hl.position.set(side * 0.66, 0.40, 2.26);
      hl.rotation.y = side * -0.18;
      bodyGroup.add(hl);

      const drl = new THREE.Mesh(drlGeo, drlMat);
      drl.position.set(side * 0.66, 0.36, 2.27);
      drl.rotation.y = side * -0.18;
      bodyGroup.add(drl);
    }

    const tlGeo = getSharedGeo('tl_bar', () => new THREE.BoxGeometry(1.74, 0.055, 0.08));
    const tailBar = new THREE.Mesh(tlGeo, taillightMat);
    tailBar.position.set(0, 0.55, -2.25);
    bodyGroup.add(tailBar);

    // 7. Four Functional Realistic Wheels
    const wheelRadius = 0.34;
    const frontZ = spec.style === 'gt' ? 1.46 : 1.38;
    const rearZ = -1.36;
    const trackX = 0.96;

    const wheelNodes = {
      flSteer: new THREE.Group(),
      frSteer: new THREE.Group(),
      flSpin: createRealisticWheel(rimMat, tireMat, caliperMat, true),
      frSpin: createRealisticWheel(rimMat, tireMat, caliperMat, false),
      rlSpin: createRealisticWheel(rimMat, tireMat, caliperMat, true),
      rrSpin: createRealisticWheel(rimMat, tireMat, caliperMat, false)
    };

    wheelNodes.flSteer.position.set(-trackX, wheelRadius, frontZ);
    wheelNodes.flSteer.add(wheelNodes.flSpin);
    root.add(wheelNodes.flSteer);

    wheelNodes.frSteer.position.set(trackX, wheelRadius, frontZ);
    wheelNodes.frSteer.add(wheelNodes.frSpin);
    root.add(wheelNodes.frSteer);

    wheelNodes.rlSpin.position.set(-trackX, wheelRadius, rearZ);
    root.add(wheelNodes.rlSpin);

    wheelNodes.rrSpin.position.set(trackX, wheelRadius, rearZ);
    root.add(wheelNodes.rrSpin);

    return {
      root,
      bodyGroup,
      paintMat,
      taillightMat,
      steeringWheelGroup,
      wheelNodes
    };
  }

  static countTriangles(object3D) {
    let triangles = 0;
    object3D.traverse((child) => {
      if (child.isMesh && child.geometry) {
        const geom = child.geometry;
        if (geom.index) {
          triangles += geom.index.count / 3;
        } else if (geom.attributes.position) {
          triangles += geom.attributes.position.count / 3;
        }
      }
    });
    return Math.round(triangles);
  }
}
