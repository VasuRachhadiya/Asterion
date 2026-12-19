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

function buildLoftedMeshGeometry(stations) {
  const ringPts = 8;
  const positions = [];
  const indices = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const z = st.z;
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
    for (const p of pts) positions.push(p[0], p[1], p[2]);
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const rowA = i * ringPts;
    const rowB = (i + 1) * ringPts;
    for (let j = 0; j < ringPts - 1; j++) {
      const a = rowA + j, b = rowA + j + 1, c = rowB + j + 1, d = rowB + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  const rC = positions.length / 3;
  const s0 = stations[0];
  positions.push(0, (s0.botY + s0.topY) * 0.5, s0.z);
  for (let j = 0; j < ringPts - 1; j++) indices.push(rC, j + 1, j);

  const fC = positions.length / 3;
  const sN = stations[stations.length - 1];
  const baseN = (stations.length - 1) * ringPts;
  positions.push(0, (sN.botY + sN.topY) * 0.5, sN.z);
  for (let j = 0; j < ringPts - 1; j++) indices.push(fC, baseN + j, baseN + j + 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createLoftedBodyGeo(style) {
  return getSharedGeo(`lofted_body_${style}`, () => {
    if (style === 'suv') {
      // Muscular aggressive Super-SUV profile
      return buildLoftedMeshGeometry([
        { z: -2.40, botY: 0.34, wBot: 0.88, midY: 0.78, wMid: 1.00, topY: 1.02, wTop: 0.86, crown: 0.03 },
        { z: -2.05, botY: 0.28, wBot: 0.96, midY: 0.82, wMid: 1.06, topY: 1.06, wTop: 0.92, crown: 0.03 },
        { z: -1.42, botY: 0.26, wBot: 1.00, midY: 0.84, wMid: 1.09, topY: 1.06, wTop: 0.94, crown: 0.03 },
        { z: -0.40, botY: 0.25, wBot: 0.98, midY: 0.82, wMid: 1.04, topY: 1.04, wTop: 0.92, crown: 0.02 },
        { z: 0.72,  botY: 0.25, wBot: 0.98, midY: 0.82, wMid: 1.04, topY: 1.02, wTop: 0.92, crown: 0.03 },
        { z: 1.50,  botY: 0.26, wBot: 0.99, midY: 0.80, wMid: 1.08, topY: 0.94, wTop: 0.90, crown: 0.04 },
        { z: 2.15,  botY: 0.28, wBot: 0.92, midY: 0.68, wMid: 0.98, topY: 0.80, wTop: 0.80, crown: 0.03 },
        { z: 2.42,  botY: 0.34, wBot: 0.78, midY: 0.56, wMid: 0.82, topY: 0.62, wTop: 0.66, crown: 0.01 }
      ]);
    }
    const gt = style === 'gt';
    const sp = style === 'spectre';
    const drift = style === 'drift';
    const wb = drift ? 0.06 : gt ? 0.03 : 0;
    return buildLoftedMeshGeometry([
      { z: -2.28, botY: 0.28, wBot: 0.80, midY: 0.58, wMid: 0.90 + wb, topY: gt ? 0.72 : 0.68, wTop: 0.76, crown: 0.02 },
      { z: -2.02, botY: 0.22, wBot: 0.90, midY: 0.60, wMid: 0.98 + wb, topY: gt ? 0.74 : 0.71, wTop: 0.84, crown: 0.03 },
      { z: -1.42, botY: 0.19, wBot: 0.94, midY: 0.62, wMid: 1.04 + wb, topY: gt ? 0.75 : 0.72, wTop: 0.86, crown: 0.04 },
      { z: -0.78, botY: 0.18, wBot: 0.90, midY: 0.56, wMid: 0.95,      topY: 0.68, wTop: 0.83, crown: 0.02 },
      { z: 0.00,  botY: 0.18, wBot: 0.90, midY: 0.55, wMid: 0.94,      topY: 0.66, wTop: 0.82, crown: 0.02 },
      { z: 0.84,  botY: 0.18, wBot: 0.91, midY: 0.56, wMid: 0.96,      topY: sp ? 0.69 : 0.65, wTop: 0.82, crown: 0.03 },
      { z: 1.44,  botY: 0.19, wBot: 0.92, midY: 0.55, wMid: 1.01 + wb, topY: sp ? 0.66 : gt ? 0.62 : 0.57, wTop: 0.80, crown: 0.03 },
      { z: 2.02,  botY: 0.20, wBot: 0.85, midY: 0.44, wMid: 0.92,      topY: sp ? 0.53 : 0.46, wTop: 0.72, crown: 0.02 },
      { z: 2.32,  botY: 0.21, wBot: 0.72, midY: 0.34, wMid: 0.77,      topY: 0.36, wTop: 0.58, crown: 0.01 }
    ]);
  });
}

function createLoftedCabinGeo(style) {
  return getSharedGeo(`lofted_cabin_${style}`, () => {
    if (style === 'suv') {
      // Sloped aggressive Coupe-SUV greenhouse
      return buildLoftedMeshGeometry([
        { z: -2.02, botY: 1.02, wBot: 0.86, midY: 1.24, wMid: 0.80, topY: 1.48, wTop: 0.68, crown: 0.04 },
        { z: -1.18, botY: 1.04, wBot: 0.90, midY: 1.32, wMid: 0.82, topY: 1.62, wTop: 0.70, crown: 0.04 },
        { z: -0.10, botY: 1.02, wBot: 0.90, midY: 1.32, wMid: 0.82, topY: 1.62, wTop: 0.68, crown: 0.04 },
        { z: 0.52,  botY: 1.00, wBot: 0.89, midY: 1.26, wMid: 0.80, topY: 1.54, wTop: 0.66, crown: 0.03 },
        { z: 1.18,  botY: 0.98, wBot: 0.86, midY: 1.02, wMid: 0.83, topY: 1.04, wTop: 0.76, crown: 0.02 }
      ]);
    }
    if (style === 'gt') {
      // Iconic sweeping teardrop fastback roofline (smooth continuous slope!)
      return buildLoftedMeshGeometry([
        { z: -1.78, botY: 0.70, wBot: 0.80, midY: 0.76, wMid: 0.76, topY: 0.82, wTop: 0.64, crown: 0.03 },
        { z: -1.15, botY: 0.72, wBot: 0.82, midY: 0.92, wMid: 0.72, topY: 1.08, wTop: 0.58, crown: 0.04 },
        { z: -0.35, botY: 0.68, wBot: 0.82, midY: 0.96, wMid: 0.70, topY: 1.15, wTop: 0.57, crown: 0.05 },
        { z: 0.28,  botY: 0.65, wBot: 0.80, midY: 0.92, wMid: 0.68, topY: 1.09, wTop: 0.55, crown: 0.03 },
        { z: 0.96,  botY: 0.62, wBot: 0.79, midY: 0.66, wMid: 0.76, topY: 0.67, wTop: 0.66, crown: 0.02 }
      ]);
    }
    return buildLoftedMeshGeometry([
      { z: -1.50, botY: 0.67, wBot: 0.80, midY: 0.74, wMid: 0.78, topY: 0.76, wTop: 0.68, crown: 0.02 },
      { z: -0.90, botY: 0.68, wBot: 0.81, midY: 0.92, wMid: 0.70, topY: 1.05, wTop: 0.58, crown: 0.04 },
      { z: -0.25, botY: 0.66, wBot: 0.81, midY: 0.94, wMid: 0.70, topY: 1.08, wTop: 0.58, crown: 0.04 },
      { z: 0.22,  botY: 0.64, wBot: 0.80, midY: 0.90, wMid: 0.68, topY: 1.05, wTop: 0.56, crown: 0.03 },
      { z: 0.94,  botY: 0.62, wBot: 0.79, midY: 0.66, wMid: 0.76, topY: 0.67, wTop: 0.66, crown: 0.02 }
    ]);
  });
}

function createRealisticWheel(rimMat, tireMat, caliperMat, isLeft, radius = 0.34, width = 0.28) {
  const wheelGroup = new THREE.Group();
  const key = `${radius}_${width}`;

  const tire = new THREE.Mesh(getSharedGeo(`real_tire_${key}`, () => {
    const g = new THREE.CylinderGeometry(radius, radius, width, 28);
    g.rotateZ(Math.PI / 2);
    return g;
  }), tireMat);
  wheelGroup.add(tire);

  wheelGroup.add(new THREE.Mesh(getSharedGeo(`real_barrel_${key}`, () => {
    const g = new THREE.CylinderGeometry(radius * 0.71, radius * 0.71, width - 0.03, 22);
    g.rotateZ(Math.PI / 2);
    return g;
  }), rimMat));

  wheelGroup.add(new THREE.Mesh(getSharedGeo(`real_hub_${key}`, () => {
    const g = new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width + 0.01, 12);
    g.rotateZ(Math.PI / 2);
    return g;
  }), rimMat));

  const spokeGeo = getSharedGeo(`real_spoke_${key}`, () => new THREE.BoxGeometry(0.02, radius * 1.3, 0.028));
  const xOff = isLeft ? -(width * 0.47) : width * 0.47;
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.position.x = xOff;
    spoke.rotation.x = (i * Math.PI) / 5;
    wheelGroup.add(spoke);
  }

  wheelGroup.add(new THREE.Mesh(getSharedGeo(`real_disc_${key}`, () => {
    const g = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.03, 18);
    g.rotateZ(Math.PI / 2);
    return g;
  }), getSharedMat('disc_steel', () => new THREE.MeshStandardMaterial({
    color: 0x77808d, metalness: 0.88, roughness: 0.32
  }))));

  const cal = new THREE.Mesh(getSharedGeo('real_caliper', () => new THREE.BoxGeometry(0.07, 0.12, 0.085)), caliperMat);
  cal.position.set(isLeft ? -0.04 : 0.04, radius * 0.28, -radius * 0.32);
  wheelGroup.add(cal);

  return wheelGroup;
}

export class CarFactory {
  static createCar(spec, paintHex = spec.defaultColor) {
    const isSUV = spec.style === 'suv';
    const root = new THREE.Group();
    root.name = `car_${spec.id}`;

    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'bodyGroup';
    root.add(bodyGroup);

    const paintMat = new THREE.MeshStandardMaterial({
      color: paintHex,
      metalness: 0.86,
      roughness: 0.14,
      envMapIntensity: 1.5
    });

    const carbonMat = getSharedMat('carbon', () => new THREE.MeshStandardMaterial({
      color: 0x11141a, metalness: 0.38, roughness: 0.42
    }));

    const glassMat = getSharedMat('car_glass', () => new THREE.MeshStandardMaterial({
      color: 0x060f1c, metalness: 0.55, roughness: 0.05, transparent: true, opacity: 0.68, envMapIntensity: 1.5
    }));

    const interiorMat = getSharedMat('interior', () => new THREE.MeshStandardMaterial({
      color: 0x1a1d24, metalness: 0.1, roughness: 0.82
    }));

    const seatMat = getSharedMat('seat_leather', () => new THREE.MeshStandardMaterial({
      color: 0x262b36, metalness: 0.1, roughness: 0.65
    }));

    const tireMat = getSharedMat('tire', () => new THREE.MeshStandardMaterial({
      color: 0x121316, metalness: 0.05, roughness: 0.88
    }));

    const rimMat = getSharedMat('rim', () => new THREE.MeshStandardMaterial({
      color: 0xd8dfe8, metalness: 0.94, roughness: 0.16
    }));

    const caliperMat = getSharedMat(`caliper_${spec.style}`, () => new THREE.MeshStandardMaterial({
      color: spec.style === 'gt' ? 0xfacc15 : spec.style === 'suv' ? 0xff4500 : 0xe11d48,
      metalness: 0.55, roughness: 0.32
    }));

    const headlightMat = getSharedMat('headlight', () => new THREE.MeshBasicMaterial({
      color: 0xffffff, toneMapped: false
    }));

    const drlMat = getSharedMat('drl_blade', () => new THREE.MeshBasicMaterial({
      color: 0x7ae7ff, toneMapped: false
    }));

    const taillightMat = new THREE.MeshStandardMaterial({
      color: 0xff1a35, emissive: 0xff0d28, emissiveIntensity: 3.0, roughness: 0.15
    });

    const dashGlowMat = getSharedMat('dash_glow', () => new THREE.MeshBasicMaterial({ color: 0x00e5ff }));

    // 1. Sculpted Lofted Body + Tapered Greenhouse
    bodyGroup.add(new THREE.Mesh(createLoftedBodyGeo(spec.style), paintMat));
    bodyGroup.add(new THREE.Mesh(createLoftedCabinGeo(spec.style), glassMat));

    // Roof Cap & SUV Roof Rails
    if (isSUV) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.06, 1.85), paintMat);
      roof.position.set(0, 1.63, -0.36);
      bodyGroup.add(roof);
      for (const rx of [-0.62, 0.62]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 1.9), carbonMat);
        rail.position.set(rx, 1.68, -0.36);
        bodyGroup.add(rail);
      }
    } else {
      const roofCap = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.04, 0.92),
        spec.style === 'apex' ? carbonMat : paintMat
      );
      roofCap.position.set(0, spec.style === 'gt' ? 1.15 : 1.09, -0.30);
      bodyGroup.add(roofCap);

      // Hood Power Bulge / Aero Ridge
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.035, 1.15), spec.style === 'apex' || spec.style === 'drift' ? carbonMat : paintMat);
      hood.position.set(0, 0.56, 1.48);
      hood.rotation.x = 0.14;
      bodyGroup.add(hood);

      for (const side of [-1, 1]) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.92), carbonMat);
        blade.position.set(side * 0.96, 0.42, -0.35);
        bodyGroup.add(blade);
      }
    }

    // Dark recessed wheel wells, skirts, splitter, grille & rear diffuser
    const wzF = isSUV ? 1.50 : spec.style === 'gt' ? 1.44 : 1.38;
    const wzR = isSUV ? -1.46 : -1.36;
    const wellY = isSUV ? 0.45 : 0.34;
    const wellGeo = new THREE.BoxGeometry(isSUV ? 2.08 : 1.90, isSUV ? 0.48 : 0.34, isSUV ? 0.92 : 0.76);
    for (const wz of [wzF, wzR]) {
      const well = new THREE.Mesh(wellGeo, carbonMat);
      well.position.set(0, wellY, wz);
      bodyGroup.add(well);
    }

    const skirt = new THREE.Mesh(new THREE.BoxGeometry(isSUV ? 2.06 : 1.92, 0.07, isSUV ? 3.1 : 2.74), carbonMat);
    skirt.position.set(0, isSUV ? 0.25 : 0.17, 0);
    bodyGroup.add(skirt);

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(isSUV ? 1.82 : 1.66, 0.05, 0.28), carbonMat);
    splitter.position.set(0, isSUV ? 0.32 : 0.19, isSUV ? 2.34 : 2.24);
    bodyGroup.add(splitter);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(isSUV ? 1.42 : 1.16, isSUV ? 0.28 : 0.13, 0.07), carbonMat);
    grille.position.set(0, isSUV ? 0.48 : 0.27, isSUV ? 2.40 : 2.29);
    bodyGroup.add(grille);

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(isSUV ? 1.72 : 1.58, isSUV ? 0.20 : 0.15, 0.12), carbonMat);
    diffuser.position.set(0, isSUV ? 0.32 : 0.24, isSUV ? -2.38 : -2.26);
    bodyGroup.add(diffuser);

    const exhaustGeo = getSharedGeo('exhaust', () => {
      const g = new THREE.CylinderGeometry(0.052, 0.052, 0.16, 12);
      g.rotateX(Math.PI / 2);
      return g;
    });
    for (const ex of [-0.54, -0.38, 0.38, 0.54]) {
      const pipe = new THREE.Mesh(exhaustGeo, rimMat);
      pipe.position.set(ex, isSUV ? 0.32 : 0.23, isSUV ? -2.41 : -2.29);
      bodyGroup.add(pipe);
    }

    // Side Mirrors
    for (const side of [-1, 1]) {
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.05), carbonMat);
      stem.position.set(side * (isSUV ? 0.98 : 0.88), isSUV ? 1.06 : 0.68, isSUV ? 0.68 : 0.48);
      bodyGroup.add(stem);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.12), paintMat);
      cap.position.set(side * (isSUV ? 1.08 : 0.98), isSUV ? 1.08 : 0.70, isSUV ? 0.65 : 0.45);
      cap.rotation.y = side * -0.22;
      bodyGroup.add(cap);
    }

    // Archetype-specific Spoilers
    if (spec.style === 'gt') {
      // Sweeping fastback ducktail spoiler
      const duck = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.09, 0.24), paintMat);
      duck.position.set(0, 0.76, -2.14);
      duck.rotation.x = 0.28;
      bodyGroup.add(duck);
    } else if (spec.style === 'suv') {
      // Sport roof spoiler
      const lip = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.32), carbonMat);
      lip.position.set(0, 1.56, -2.02);
      bodyGroup.add(lip);
    } else {
      const wingH = spec.style === 'drift' ? 0.32 : 0.21;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.045, 0.26), carbonMat);
      blade.position.set(0, 0.71 + wingH, -2.06);
      blade.rotation.x = 0.12;
      bodyGroup.add(blade);
      for (const px of [-0.46, 0.46]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.035, wingH, 0.12), carbonMat);
        pylon.position.set(px, 0.71 + wingH / 2, -2.06);
        bodyGroup.add(pylon);
      }
      for (const px of [-0.90, 0.90]) {
        const ep = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.30), paintMat);
        ep.position.set(px, 0.71 + wingH, -2.06);
        bodyGroup.add(ep);
      }
    }

    // Interior Cockpit
    const cabinY = isSUV ? 0.96 : 0.62;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.18, 0.34), interiorMat);
    dash.position.set(0, cabinY, 0.38);
    bodyGroup.add(dash);

    const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.04), dashGlowMat);
    cluster.position.set(-0.34, cabinY + 0.10, 0.30);
    cluster.rotation.x = -0.25;
    bodyGroup.add(cluster);

    const steeringWheelGroup = new THREE.Group();
    steeringWheelGroup.position.set(-0.34, cabinY + 0.09, 0.16);
    steeringWheelGroup.rotation.x = -0.35;
    steeringWheelGroup.add(new THREE.Mesh(getSharedGeo('sw_rim', () => new THREE.TorusGeometry(0.135, 0.018, 8, 20)), carbonMat));
    steeringWheelGroup.add(new THREE.Mesh(getSharedGeo('sw_spoke', () => new THREE.BoxGeometry(0.22, 0.028, 0.02)), rimMat));
    bodyGroup.add(steeringWheelGroup);

    const seatBaseGeo = getSharedGeo('seat_base', () => new THREE.BoxGeometry(0.44, 0.12, 0.46));
    const seatBackGeo = getSharedGeo('seat_back', () => new THREE.BoxGeometry(0.42, 0.52, 0.12));
    for (const sx of [-0.34, 0.34]) {
      const base = new THREE.Mesh(seatBaseGeo, seatMat);
      base.position.set(sx, cabinY - 0.26, -0.26);
      bodyGroup.add(base);
      const back = new THREE.Mesh(seatBackGeo, seatMat);
      back.position.set(sx, cabinY, -0.46);
      back.rotation.x = -0.20;
      bodyGroup.add(back);
    }

    // Proud Flush LED Headlights + DRL + Full-Width Tail Lightbar
    const hlY = isSUV ? 0.68 : 0.40;
    const hlZ = isSUV ? 2.34 : 2.24;
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, isSUV ? 0.075 : 0.055, 0.09), headlightMat);
      hl.position.set(side * (isSUV ? 0.64 : 0.56), hlY, hlZ);
      hl.rotation.y = side * -0.24;
      hl.rotation.x = 0.18;
      bodyGroup.add(hl);

      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.024, 0.10), drlMat);
      drl.position.set(side * (isSUV ? 0.64 : 0.56), hlY - 0.045, hlZ + 0.01);
      drl.rotation.y = side * -0.24;
      drl.rotation.x = 0.18;
      bodyGroup.add(drl);
    }

    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(isSUV ? 1.72 : 1.56, isSUV ? 0.08 : 0.055, 0.06), taillightMat);
    tailBar.position.set(0, isSUV ? 0.90 : 0.58, isSUV ? -2.37 : -2.24);
    bodyGroup.add(tailBar);

    // Four Functional Wheels (bigger beefy 22" wheels on Super-SUV!)
    const wheelRadius = isSUV ? 0.43 : 0.34;
    const wheelWidth = isSUV ? 0.32 : 0.28;
    const trackX = isSUV ? 1.01 : 0.95;

    const wheelNodes = {
      flSteer: new THREE.Group(),
      frSteer: new THREE.Group(),
      flSpin: createRealisticWheel(rimMat, tireMat, caliperMat, true, wheelRadius, wheelWidth),
      frSpin: createRealisticWheel(rimMat, tireMat, caliperMat, false, wheelRadius, wheelWidth),
      rlSpin: createRealisticWheel(rimMat, tireMat, caliperMat, true, wheelRadius, wheelWidth),
      rrSpin: createRealisticWheel(rimMat, tireMat, caliperMat, false, wheelRadius, wheelWidth)
    };

    wheelNodes.flSteer.position.set(-trackX, wheelRadius, wzF);
    wheelNodes.flSteer.add(wheelNodes.flSpin);
    root.add(wheelNodes.flSteer);

    wheelNodes.frSteer.position.set(trackX, wheelRadius, wzF);
    wheelNodes.frSteer.add(wheelNodes.frSpin);
    root.add(wheelNodes.frSteer);

    wheelNodes.rlSpin.position.set(-trackX, wheelRadius, wzR);
    root.add(wheelNodes.rlSpin);

    wheelNodes.rrSpin.position.set(trackX, wheelRadius, wzR);
    root.add(wheelNodes.rrSpin);

    return { root, bodyGroup, paintMat, taillightMat, steeringWheelGroup, wheelNodes };
  }

  static countTriangles(object3D) {
    let triangles = 0;
    object3D.traverse((child) => {
      if (child.isMesh && child.geometry) {
        const geom = child.geometry;
        triangles += geom.index ? geom.index.count / 3 : (geom.attributes.position?.count || 0) / 3;
      }
    });
    return Math.round(triangles);
  }
}
