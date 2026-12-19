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
 * Builds a closed, smooth 3D lofted BufferGeometry from longitudinal cross-sections.
 * Each station has { z, botY, wBot, midY, wMid, topY, wTop }.
 */
function buildLoftedMeshGeometry(stations) {
  const ringPts = 8; // 8-point symmetric cross section per station
  const positions = [];
  const indices = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const z = st.z;
    // Closed ring counter-clockwise looking from +Z
    const pts = [
      [-st.wBot, st.botY, z],
      [st.wBot, st.botY, z],
      [st.wMid, st.midY, z],
      [st.wTop, st.topY, z],
      [0, st.topY + (st.crown || 0.03), z],
      [-st.wTop, st.topY, z],
      [-st.wMid, st.midY, z],
      [-st.wBot, st.botY, z]
    ];
    for (const p of pts) {
      positions.push(p[0], p[1], p[2]);
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const rowA = i * ringPts;
    const rowB = (i + 1) * ringPts;
    for (let j = 0; j < ringPts - 1; j++) {
      const a = rowA + j;
      const b = rowA + j + 1;
      const c = rowB + j + 1;
      const d = rowB + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Rear cap (station 0)
  const rCenterIdx = positions.length / 3;
  const s0 = stations[0];
  positions.push(0, (s0.botY + s0.topY) * 0.5, s0.z);
  for (let j = 0; j < ringPts - 1; j++) {
    indices.push(rCenterIdx, j + 1, j);
  }

  // Front cap (last station)
  const fCenterIdx = positions.length / 3;
  const sN = stations[stations.length - 1];
  const baseN = (stations.length - 1) * ringPts;
  positions.push(0, (sN.botY + sN.topY) * 0.5, sN.z);
  for (let j = 0; j < ringPts - 1; j++) {
    indices.push(fCenterIdx, baseN + j, baseN + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createLoftedBodyGeo(style) {
  return getSharedGeo(`lofted_body_${style}`, () => {
    const gt = style === 'gt';
    const drift = style === 'drift';
    const wBoost = drift ? 0.04 : 0;
    const stations = [
      { z: -2.26, botY: 0.28, wBot: 0.78, midY: 0.56, wMid: 0.88 + wBoost, topY: 0.68, wTop: 0.74, crown: 0.02 },
      { z: -2.05, botY: 0.22, wBot: 0.88, midY: 0.58, wMid: 0.96 + wBoost, topY: 0.70, wTop: 0.82, crown: 0.03 },
      { z: -1.45, botY: 0.19, wBot: 0.92, midY: 0.58, wMid: 1.01 + wBoost, topY: 0.71, wTop: 0.85, crown: 0.03 },
      { z: -0.80, botY: 0.18, wBot: 0.90, midY: 0.56, wMid: 0.96, topY: 0.69, wTop: 0.84, crown: 0.02 },
      { z: 0.00,  botY: 0.18, wBot: 0.90, midY: 0.55, wMid: 0.95, topY: 0.67, wTop: 0.83, crown: 0.02 },
      { z: 0.82,  botY: 0.18, wBot: 0.90, midY: 0.56, wMid: 0.96, topY: 0.65, wTop: 0.82, crown: 0.03 },
      { z: 1.42,  botY: 0.19, wBot: 0.91, midY: 0.54, wMid: 0.99 + wBoost, topY: gt ? 0.64 : 0.58, wTop: 0.80, crown: 0.03 },
      { z: 1.98,  botY: 0.20, wBot: 0.85, midY: 0.44, wMid: 0.91, topY: gt ? 0.52 : 0.46, wTop: 0.72, crown: 0.02 },
      { z: 2.28,  botY: 0.22, wBot: 0.72, midY: 0.34, wMid: 0.76, topY: 0.36, wTop: 0.58, crown: 0.01 }
    ];
    return buildLoftedMeshGeometry(stations);
  });
}

function createLoftedCabinGeo(style) {
  return getSharedGeo(`lofted_cabin_${style}`, () => {
    const stations = [
      { z: -1.48, botY: 0.67, wBot: 0.80, midY: 0.74, wMid: 0.78, topY: 0.76, wTop: 0.68, crown: 0.02 },
      { z: -0.90, botY: 0.68, wBot: 0.81, midY: 0.92, wMid: 0.70, topY: 1.04, wTop: 0.58, crown: 0.04 },
      { z: -0.25, botY: 0.66, wBot: 0.81, midY: 0.94, wMid: 0.70, topY: 1.07, wTop: 0.58, crown: 0.04 },
      { z: 0.22,  botY: 0.64, wBot: 0.80, midY: 0.90, wMid: 0.68, topY: 1.04, wTop: 0.56, crown: 0.03 },
      { z: 0.92,  botY: 0.62, wBot: 0.79, midY: 0.66, wMid: 0.76, topY: 0.67, wTop: 0.66, crown: 0.02 }
    ];
    return buildLoftedMeshGeometry(stations);
  });
}

function createRealisticWheel(rimMat, tireMat, caliperMat, isLeft) {
  const wheelGroup = new THREE.Group();

  const tireGeo = getSharedGeo('real_tire', () => {
    const g = new THREE.CylinderGeometry(0.34, 0.34, 0.28, 28);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  const barrelGeo = getSharedGeo('real_barrel', () => {
    const g = new THREE.CylinderGeometry(0.24, 0.24, 0.25, 22);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  wheelGroup.add(new THREE.Mesh(barrelGeo, rimMat));

  const hubGeo = getSharedGeo('real_hub', () => {
    const g = new THREE.CylinderGeometry(0.06, 0.06, 0.29, 12);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  wheelGroup.add(new THREE.Mesh(hubGeo, rimMat));

  const spokeGeo = getSharedGeo('real_spoke', () => new THREE.BoxGeometry(0.02, 0.44, 0.026));
  const xOff = isLeft ? -0.132 : 0.132;
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.position.x = xOff;
    spoke.rotation.x = (i * Math.PI) / 5;
    wheelGroup.add(spoke);
  }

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

    const paintMat = new THREE.MeshStandardMaterial({
      color: paintHex,
      metalness: 0.86,
      roughness: 0.14,
      envMapIntensity: 1.45
    });

    const carbonMat = getSharedMat('carbon', () => new THREE.MeshStandardMaterial({
      color: 0x11141a,
      metalness: 0.35,
      roughness: 0.45
    }));

    const glassMat = getSharedMat('car_glass', () => new THREE.MeshStandardMaterial({
      color: 0x07101c,
      metalness: 0.55,
      roughness: 0.05,
      transparent: true,
      opacity: 0.66,
      envMapIntensity: 1.5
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
      color: 0xffffff,
      toneMapped: false
    }));

    const drlMat = getSharedMat('drl_blade', () => new THREE.MeshBasicMaterial({
      color: 0x7ae7ff,
      toneMapped: false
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

    // 1. True 3D Lofted Body & Tapered Glass Greenhouse
    const lowerBody = new THREE.Mesh(createLoftedBodyGeo(spec.style), paintMat);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    bodyGroup.add(lowerBody);

    const cabinGlass = new THREE.Mesh(createLoftedCabinGeo(spec.style), glassMat);
    bodyGroup.add(cabinGlass);

    // Sculpted Roof Cap
    const roofCapGeo = getSharedGeo('roof_cap_loft', () => new THREE.BoxGeometry(1.12, 0.04, 0.92));
    const roofCap = new THREE.Mesh(roofCapGeo, spec.style === 'apex' ? carbonMat : paintMat);
    roofCap.position.set(0, 1.09, -0.30);
    bodyGroup.add(roofCap);

    // Dark recessed wheel well liners
    const wellGeo = getSharedGeo('wheel_well', () => new THREE.BoxGeometry(1.90, 0.34, 0.76));
    for (const wz of [1.38, -1.36]) {
      const well = new THREE.Mesh(wellGeo, carbonMat);
      well.position.set(0, 0.34, wz);
      bodyGroup.add(well);
    }

    // Subtle hood aero ridge & side blades for sharper automotive highlights
    const hoodGeo = getSharedGeo('hood_ridge', () => new THREE.BoxGeometry(0.68, 0.035, 1.15));
    const hood = new THREE.Mesh(hoodGeo, spec.style === 'apex' || spec.style === 'drift' ? carbonMat : paintMat);
    hood.position.set(0, 0.56, 1.48);
    hood.rotation.x = 0.14;
    bodyGroup.add(hood);

    const sideBladeGeo = getSharedGeo('side_blade', () => new THREE.BoxGeometry(0.06, 0.18, 0.92));
    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(sideBladeGeo, carbonMat);
      blade.position.set(side * 0.96, 0.42, -0.35);
      bodyGroup.add(blade);
    }

    // Carbon Side Skirts, Front Splitter & Rear Diffuser + Quad Exhausts
    const skirtGeo = getSharedGeo('side_skirt', () => new THREE.BoxGeometry(1.92, 0.06, 2.74));
    const skirt = new THREE.Mesh(skirtGeo, carbonMat);
    skirt.position.set(0, 0.17, 0);
    bodyGroup.add(skirt);

    const splitterGeo = getSharedGeo('front_splitter', () => new THREE.BoxGeometry(1.66, 0.045, 0.28));
    const splitter = new THREE.Mesh(splitterGeo, carbonMat);
    splitter.position.set(0, 0.19, 2.22);
    bodyGroup.add(splitter);

    const grilleGeo = getSharedGeo('front_grille', () => new THREE.BoxGeometry(1.12, 0.12, 0.06));
    const grille = new THREE.Mesh(grilleGeo, carbonMat);
    grille.position.set(0, 0.27, 2.27);
    bodyGroup.add(grille);

    const diffuserGeo = getSharedGeo('rear_diffuser', () => new THREE.BoxGeometry(1.58, 0.14, 0.12));
    const diffuser = new THREE.Mesh(diffuserGeo, carbonMat);
    diffuser.position.set(0, 0.24, -2.25);
    bodyGroup.add(diffuser);

    const exhaustGeo = getSharedGeo('exhaust', () => {
      const g = new THREE.CylinderGeometry(0.05, 0.05, 0.14, 12);
      g.rotateX(Math.PI / 2);
      return g;
    });
    for (const ex of [-0.50, -0.36, 0.36, 0.50]) {
      const pipe = new THREE.Mesh(exhaustGeo, rimMat);
      pipe.position.set(ex, 0.23, -2.28);
      bodyGroup.add(pipe);
    }

    // Side Mirrors
    const mirrorStemGeo = getSharedGeo('mirror_stem', () => new THREE.BoxGeometry(0.14, 0.03, 0.05));
    const mirrorCapGeo = getSharedGeo('mirror_cap', () => new THREE.BoxGeometry(0.17, 0.07, 0.11));
    for (const side of [-1, 1]) {
      const stem = new THREE.Mesh(mirrorStemGeo, carbonMat);
      stem.position.set(side * 0.88, 0.68, 0.48);
      bodyGroup.add(stem);
      const cap = new THREE.Mesh(mirrorCapGeo, paintMat);
      cap.position.set(side * 0.98, 0.70, 0.45);
      cap.rotation.y = side * -0.22;
      bodyGroup.add(cap);
    }

    // Spoiler
    if (spec.style === 'gt') {
      const duckGeo = getSharedGeo('spoiler_duck', () => new THREE.BoxGeometry(1.56, 0.07, 0.20));
      const duck = new THREE.Mesh(duckGeo, paintMat);
      duck.position.set(0, 0.72, -2.12);
      duck.rotation.x = 0.25;
      bodyGroup.add(duck);
    } else {
      const wingH = spec.style === 'drift' ? 0.30 : 0.20;
      const bladeGeo = getSharedGeo('spoiler_blade', () => new THREE.BoxGeometry(1.76, 0.04, 0.24));
      const blade = new THREE.Mesh(bladeGeo, carbonMat);
      blade.position.set(0, 0.71 + wingH, -2.06);
      blade.rotation.x = 0.12;
      blade.castShadow = true;
      bodyGroup.add(blade);

      const pylonGeo = getSharedGeo(`spoiler_pylon_${spec.style}`, () => new THREE.BoxGeometry(0.035, wingH, 0.12));
      for (const px of [-0.46, 0.46]) {
        const pylon = new THREE.Mesh(pylonGeo, carbonMat);
        pylon.position.set(px, 0.71 + wingH / 2, -2.06);
        bodyGroup.add(pylon);
      }
      const epGeo = getSharedGeo('spoiler_ep', () => new THREE.BoxGeometry(0.025, 0.13, 0.28));
      for (const px of [-0.88, 0.88]) {
        const ep = new THREE.Mesh(epGeo, paintMat);
        ep.position.set(px, 0.71 + wingH, -2.06);
        bodyGroup.add(ep);
      }
    }

    // Interior Cockpit
    const dashGeo = getSharedGeo('dashboard', () => new THREE.BoxGeometry(1.32, 0.18, 0.34));
    const dash = new THREE.Mesh(dashGeo, interiorMat);
    dash.position.set(0, 0.62, 0.36);
    bodyGroup.add(dash);

    const clusterGeo = getSharedGeo('dash_cluster', () => new THREE.BoxGeometry(0.34, 0.08, 0.04));
    const cluster = new THREE.Mesh(clusterGeo, dashGlowMat);
    cluster.position.set(-0.34, 0.72, 0.28);
    cluster.rotation.x = -0.25;
    bodyGroup.add(cluster);

    const steeringWheelGroup = new THREE.Group();
    steeringWheelGroup.position.set(-0.34, 0.71, 0.14);
    steeringWheelGroup.rotation.x = -0.35;
    const swRimGeo = getSharedGeo('sw_rim', () => new THREE.TorusGeometry(0.135, 0.018, 8, 20));
    steeringWheelGroup.add(new THREE.Mesh(swRimGeo, carbonMat));
    const swSpokeGeo = getSharedGeo('sw_spoke', () => new THREE.BoxGeometry(0.22, 0.028, 0.02));
    steeringWheelGroup.add(new THREE.Mesh(swSpokeGeo, rimMat));
    bodyGroup.add(steeringWheelGroup);

    const seatBaseGeo = getSharedGeo('seat_base', () => new THREE.BoxGeometry(0.44, 0.12, 0.46));
    const seatBackGeo = getSharedGeo('seat_back', () => new THREE.BoxGeometry(0.42, 0.52, 0.12));
    for (const sx of [-0.34, 0.34]) {
      const base = new THREE.Mesh(seatBaseGeo, seatMat);
      base.position.set(sx, 0.36, -0.26);
      bodyGroup.add(base);
      const back = new THREE.Mesh(seatBackGeo, seatMat);
      back.position.set(sx, 0.62, -0.46);
      back.rotation.x = -0.20;
      bodyGroup.add(back);
    }

    // Proud Flush Slanted LED Headlights + DRL + Rear Lightbar
    const hlGeo = getSharedGeo('hl_housing', () => new THREE.BoxGeometry(0.36, 0.055, 0.09));
    const drlGeo = getSharedGeo('drl_geo', () => new THREE.BoxGeometry(0.38, 0.022, 0.10));
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(hlGeo, headlightMat);
      hl.position.set(side * 0.56, 0.40, 2.24);
      hl.rotation.y = side * -0.26;
      hl.rotation.x = 0.20;
      bodyGroup.add(hl);

      const drl = new THREE.Mesh(drlGeo, drlMat);
      drl.position.set(side * 0.56, 0.36, 2.25);
      drl.rotation.y = side * -0.26;
      drl.rotation.x = 0.20;
      bodyGroup.add(drl);
    }

    const tlGeo = getSharedGeo('tl_bar', () => new THREE.BoxGeometry(1.52, 0.05, 0.06));
    const tailBar = new THREE.Mesh(tlGeo, taillightMat);
    tailBar.position.set(0, 0.58, -2.23);
    bodyGroup.add(tailBar);

    // Four Functional Realistic Wheels
    const wheelRadius = 0.34;
    const frontZ = spec.style === 'gt' ? 1.44 : 1.38;
    const rearZ = -1.36;
    const trackX = 0.94;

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
