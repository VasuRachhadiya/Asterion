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
 * Linearly + cosine-interpolates longitudinal stations for buttery curved bodywork
 * without boxy step creases along the hood, fenders, or rear haunches.
 */
function subdivideStations(stations, stepsBetween = 1) {
  if (stepsBetween <= 0) return stations;
  const out = [];
  const keys = Object.keys(stations[0]);
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i];
    const b = stations[i + 1];
    out.push(a);
    for (let s = 1; s <= stepsBetween; s++) {
      const tRaw = s / (stepsBetween + 1);
      const t = 0.5 - 0.5 * Math.cos(Math.PI * tRaw); // smooth C1 blend
      const st = {};
      for (const k of keys) {
        if (k === 'z') {
          st.z = a.z + (b.z - a.z) * tRaw;
        } else {
          st[k] = (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t;
        }
      }
      out.push(st);
    }
  }
  out.push(stations[stations.length - 1]);
  return out;
}

/**
 * Builds a high-resolution closed 18-point rounded cross-section lofted mesh.
 * Winding is mathematically verified outward (bottom->right->top->left, rear->front).
 */
function buildSmoothLoftedGeometry(rawStations, stepsBetween = 1) {
  const stations = subdivideStations(rawStations, stepsBetween);
  const ringPts = 19; // closed loop (first === last) for seamless UV/normal wrap
  const positions = [];
  const indices = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const z = st.z;
    const crown = st.crown ?? 0.035;
    const tuck = st.tuck ?? 0.06;
    const shY = st.shY ?? (st.midY + (st.topY - st.midY) * 0.58);
    const wSh = st.wSh ?? (st.wMid * 0.96 + st.wTop * 0.04);

    // Half-profile from bottom center (0) -> right (+X) -> top center (0)
    const rightHalf = [
      [0, st.botY],
      [st.wBot * 0.62, st.botY + 0.005],
      [st.wBot * 0.95, st.botY + tuck * 0.42],
      [st.wMid * 0.94, st.botY + (st.midY - st.botY) * 0.52],
      [st.wMid, st.midY],
      [wSh, shY],
      [st.wTop * 1.06, st.topY - (st.topY - shY) * 0.28],
      [st.wTop * 0.88, st.topY],
      [st.wTop * 0.46, st.topY + crown * 0.72],
      [0, st.topY + crown]
    ];

    // Full ring: bottom->right->top->left->bottom
    for (let j = 0; j < rightHalf.length; j++) {
      positions.push(rightHalf[j][0], rightHalf[j][1], z);
    }
    for (let j = rightHalf.length - 2; j >= 0; j--) {
      positions.push(-rightHalf[j][0], rightHalf[j][1], z);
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

  // Watertight rear & front caps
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
  return getSharedGeo(`smooth_body_v2_${style}`, () => {
    if (style === 'suv') {
      return buildSmoothLoftedGeometry([
        { z: -2.42, botY: 0.36, wBot: 0.84, midY: 0.78, wMid: 0.99, shY: 0.96, wSh: 0.95, topY: 1.04, wTop: 0.84, crown: 0.03, tuck: 0.08 },
        { z: -2.10, botY: 0.28, wBot: 0.95, midY: 0.80, wMid: 1.07, shY: 0.98, wSh: 1.02, topY: 1.07, wTop: 0.91, crown: 0.035, tuck: 0.08 },
        { z: -1.46, botY: 0.26, wBot: 1.00, midY: 0.83, wMid: 1.12, shY: 1.00, wSh: 1.06, topY: 1.07, wTop: 0.93, crown: 0.04, tuck: 0.07 },
        { z: -0.78, botY: 0.25, wBot: 0.96, midY: 0.79, wMid: 1.03, shY: 0.97, wSh: 1.00, topY: 1.05, wTop: 0.91, crown: 0.03, tuck: 0.07 },
        { z: 0.00,  botY: 0.25, wBot: 0.96, midY: 0.79, wMid: 1.03, shY: 0.97, wSh: 0.99, topY: 1.03, wTop: 0.91, crown: 0.03, tuck: 0.07 },
        { z: 0.78,  botY: 0.25, wBot: 0.98, midY: 0.80, wMid: 1.06, shY: 0.96, wSh: 1.01, topY: 1.01, wTop: 0.91, crown: 0.035, tuck: 0.07 },
        { z: 1.50,  botY: 0.26, wBot: 1.00, midY: 0.80, wMid: 1.11, shY: 0.92, wSh: 1.03, topY: 0.95, wTop: 0.89, crown: 0.05, tuck: 0.08 },
        { z: 2.12,  botY: 0.28, wBot: 0.91, midY: 0.68, wMid: 0.98, shY: 0.78, wSh: 0.91, topY: 0.81, wTop: 0.80, crown: 0.04, tuck: 0.07 },
        { z: 2.40,  botY: 0.34, wBot: 0.75, midY: 0.56, wMid: 0.81, shY: 0.62, wSh: 0.75, topY: 0.64, wTop: 0.64, crown: 0.02, tuck: 0.06 }
      ], 1);
    }

    const gt = style === 'gt';
    const sp = style === 'spectre';
    const drift = style === 'drift';
    const wb = drift ? 0.075 : gt ? 0.035 : sp ? 0.02 : 0.03;

    // Classic exotic Coke-bottle waist tuck + wide rear haunches + sculpted low nose
    return buildSmoothLoftedGeometry([
      { z: -2.28, botY: 0.28, wBot: 0.78, midY: 0.54, wMid: 0.89 + wb * 0.5, shY: 0.65, wSh: 0.87, topY: gt ? 0.72 : 0.66, wTop: 0.78, crown: 0.02, tuck: 0.06 },
      { z: -2.02, botY: 0.22, wBot: 0.90, midY: 0.58, wMid: 0.99 + wb * 0.8, shY: 0.69, wSh: 0.96, topY: gt ? 0.75 : 0.71, wTop: 0.85, crown: 0.035, tuck: 0.06 },
      { z: -1.38, botY: 0.19, wBot: 0.95, midY: 0.60, wMid: 1.07 + wb,       shY: 0.72, wSh: 1.01, topY: gt ? 0.77 : 0.73, wTop: 0.87, crown: 0.045, tuck: 0.06 },
      { z: -0.78, botY: 0.18, wBot: 0.89, midY: 0.53, wMid: 0.93,            shY: 0.65, wSh: 0.91, topY: 0.69, wTop: 0.82, crown: 0.025, tuck: 0.06 },
      { z: 0.00,  botY: 0.18, wBot: 0.89, midY: 0.52, wMid: 0.91,            shY: 0.64, wSh: 0.89, topY: 0.67, wTop: 0.81, crown: 0.025, tuck: 0.06 },
      { z: 0.82,  botY: 0.18, wBot: 0.91, midY: 0.55, wMid: 0.96,            shY: 0.64, wSh: 0.93, topY: sp ? 0.70 : 0.65, wTop: 0.82, crown: 0.035, tuck: 0.06 },
      { z: 1.42,  botY: 0.19, wBot: 0.93, midY: 0.56, wMid: 1.03 + wb,       shY: 0.62, wSh: 0.98, topY: sp ? 0.66 : gt ? 0.62 : 0.58, wTop: 0.81, crown: 0.03, tuck: 0.06 },
      { z: 1.98,  botY: 0.20, wBot: 0.85, midY: 0.45, wMid: 0.92,            shY: 0.49, wSh: 0.86, topY: sp ? 0.52 : 0.47, wTop: 0.72, crown: 0.025, tuck: 0.05 },
      { z: 2.30,  botY: 0.21, wBot: 0.70, midY: 0.34, wMid: 0.75,            shY: 0.37, wSh: 0.69, topY: 0.38, wTop: 0.56, crown: 0.015, tuck: 0.04 }
    ], 1);
  });
}

function createLoftedCabinGeo(style) {
  return getSharedGeo(`smooth_cabin_v2_${style}`, () => {
    if (style === 'suv') {
      return buildSmoothLoftedGeometry([
        { z: -2.02, botY: 1.01, wBot: 0.84, midY: 1.24, wMid: 0.79, shY: 1.39, wSh: 0.73, topY: 1.48, wTop: 0.64, crown: 0.035, tuck: 0.03 },
        { z: -1.16, botY: 1.03, wBot: 0.89, midY: 1.33, wMid: 0.82, shY: 1.52, wSh: 0.75, topY: 1.62, wTop: 0.67, crown: 0.045, tuck: 0.03 },
        { z: -0.10, botY: 1.02, wBot: 0.89, midY: 1.33, wMid: 0.81, shY: 1.52, wSh: 0.74, topY: 1.62, wTop: 0.66, crown: 0.045, tuck: 0.03 },
        { z: 0.52,  botY: 1.00, wBot: 0.88, midY: 1.26, wMid: 0.79, shY: 1.44, wSh: 0.72, topY: 1.53, wTop: 0.63, crown: 0.035, tuck: 0.03 },
        { z: 1.16,  botY: 0.96, wBot: 0.84, midY: 1.00, wMid: 0.81, shY: 1.03, wSh: 0.78, topY: 1.04, wTop: 0.72, crown: 0.02, tuck: 0.02 }
      ], 1);
    }
    if (style === 'gt') {
      // Sweeping rear-engine teardrop fastback greenhouse
      return buildSmoothLoftedGeometry([
        { z: -1.86, botY: 0.70, wBot: 0.79, midY: 0.76, wMid: 0.75, shY: 0.80, wSh: 0.69, topY: 0.83, wTop: 0.60, crown: 0.03, tuck: 0.02 },
        { z: -1.16, botY: 0.71, wBot: 0.81, midY: 0.93, wMid: 0.71, shY: 1.04, wSh: 0.64, topY: 1.09, wTop: 0.54, crown: 0.045, tuck: 0.02 },
        { z: -0.34, botY: 0.68, wBot: 0.81, midY: 0.96, wMid: 0.69, shY: 1.10, wSh: 0.61, topY: 1.16, wTop: 0.52, crown: 0.055, tuck: 0.02 },
        { z: 0.30,  botY: 0.65, wBot: 0.80, midY: 0.91, wMid: 0.67, shY: 1.03, wSh: 0.60, topY: 1.09, wTop: 0.51, crown: 0.04, tuck: 0.02 },
        { z: 0.96,  botY: 0.62, wBot: 0.78, midY: 0.65, wMid: 0.75, shY: 0.67, wSh: 0.70, topY: 0.68, wTop: 0.62, crown: 0.02, tuck: 0.01 }
      ], 1);
    }
    // Sleek low canopy for mid-engine / grand tourer / drift coupe
    return buildSmoothLoftedGeometry([
      { z: -1.56, botY: 0.68, wBot: 0.79, midY: 0.74, wMid: 0.76, shY: 0.76, wSh: 0.71, topY: 0.77, wTop: 0.62, crown: 0.02, tuck: 0.02 },
      { z: -0.92, botY: 0.68, wBot: 0.81, midY: 0.92, wMid: 0.70, shY: 1.01, wSh: 0.62, topY: 1.06, wTop: 0.52, crown: 0.04, tuck: 0.02 },
      { z: -0.22, botY: 0.66, wBot: 0.81, midY: 0.94, wMid: 0.69, shY: 1.04, wSh: 0.61, topY: 1.09, wTop: 0.51, crown: 0.045, tuck: 0.02 },
      { z: 0.28,  botY: 0.64, wBot: 0.80, midY: 0.90, wMid: 0.67, shY: 1.01, wSh: 0.59, topY: 1.06, wTop: 0.50, crown: 0.035, tuck: 0.02 },
      { z: 0.96,  botY: 0.62, wBot: 0.78, midY: 0.66, wMid: 0.74, shY: 0.67, wSh: 0.70, topY: 0.68, wTop: 0.62, crown: 0.02, tuck: 0.01 }
    ], 1);
  });
}

function addPillarTube(parent, p1, p2, radius, mat) {
  const curve = new THREE.LineCurve3(new THREE.Vector3(...p1), new THREE.Vector3(...p2));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 1, radius, 6, false), mat);
  parent.add(mesh);
}

function createRoundedTireGeo(radius, width) {
  return getSharedGeo(`rounded_tire_${radius}_${width}`, () => {
    const hw = width * 0.5;
    const innerR = radius * 0.70;
    const midR = radius * 0.95;
    // Closed profile rotated around Y, then rotated onto X axle
    const pts = [
      new THREE.Vector2(innerR, -hw + 0.018),
      new THREE.Vector2(radius * 0.84, -hw),
      new THREE.Vector2(midR, -hw * 0.93),
      new THREE.Vector2(radius, -hw * 0.74),
      new THREE.Vector2(radius, hw * 0.74),
      new THREE.Vector2(midR, hw * 0.93),
      new THREE.Vector2(radius * 0.84, hw),
      new THREE.Vector2(innerR, hw - 0.018),
      new THREE.Vector2(innerR, -hw + 0.018)
    ];
    const g = new THREE.LatheGeometry(pts, 28);
    g.rotateZ(Math.PI / 2);
    g.computeVertexNormals();
    return g;
  });
}

function createRealisticWheel(rimMat, tireMat, caliperMat, isLeft, radius = 0.34, width = 0.28) {
  const wheelGroup = new THREE.Group();
  const key = `${radius}_${width}`;

  // 1. Rounded-shoulder sport tire
  wheelGroup.add(new THREE.Mesh(createRoundedTireGeo(radius, width), tireMat));

  // 2. Stepped alloy barrel & outer polished rim lip
  wheelGroup.add(new THREE.Mesh(getSharedGeo(`real_barrel_v2_${key}`, () => {
    const g = new THREE.CylinderGeometry(radius * 0.705, radius * 0.705, width - 0.035, 24, 1, true);
    g.rotateZ(Math.PI / 2);
    return g;
  }), rimMat));

  const outerX = isLeft ? -(width * 0.45) : width * 0.45;
  const lip = new THREE.Mesh(getSharedGeo(`rim_lip_${key}`, () => {
    const g = new THREE.TorusGeometry(radius * 0.70, 0.018, 8, 28);
    g.rotateY(Math.PI / 2);
    return g;
  }), rimMat);
  lip.position.x = outerX;
  wheelGroup.add(lip);

  // 3. Center-lock hub cap & anodized ring
  wheelGroup.add(new THREE.Mesh(getSharedGeo(`real_hub_v2_${key}`, () => {
    const g = new THREE.CylinderGeometry(radius * 0.16, radius * 0.18, width * 0.96, 12);
    g.rotateZ(Math.PI / 2);
    return g;
  }), rimMat));

  const nut = new THREE.Mesh(getSharedGeo(`center_nut_${key}`, () => {
    const g = new THREE.CylinderGeometry(radius * 0.085, radius * 0.095, 0.04, 6);
    g.rotateZ(Math.PI / 2);
    return g;
  }), caliperMat);
  nut.position.x = isLeft ? -(width * 0.49) : width * 0.49;
  wheelGroup.add(nut);

  // 4. Forged 10-blade Y-Spoke alloy wheel pattern
  const spokeGeo = getSharedGeo(`y_spoke_${key}`, () => new THREE.BoxGeometry(0.022, radius * 0.56, 0.026));
  const spokeX = isLeft ? -(width * 0.43) : width * 0.43;
  for (let i = 0; i < 5; i++) {
    const baseAngle = (i * Math.PI * 2) / 5;
    for (const spread of [-0.17, 0.17]) {
      const a = baseAngle + spread;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(
        spokeX,
        Math.cos(a) * radius * 0.40,
        Math.sin(a) * radius * 0.40
      );
      spoke.rotation.x = a + spread * 0.45;
      wheelGroup.add(spoke);
    }
  }

  // 5. Cross-drilled brake rotor & painted multi-piston caliper
  const disc = new THREE.Mesh(getSharedGeo(`real_disc_v2_${key}`, () => {
    const g = new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, 0.028, 20);
    g.rotateZ(Math.PI / 2);
    return g;
  }), getSharedMat('disc_steel', () => new THREE.MeshStandardMaterial({
    color: 0x8a94a3, metalness: 0.90, roughness: 0.28
  })));
  disc.position.x = isLeft ? -0.02 : 0.02;
  wheelGroup.add(disc);

  const cal = new THREE.Mesh(getSharedGeo('real_caliper_v2', () => new THREE.BoxGeometry(0.08, 0.15, 0.095)), caliperMat);
  cal.position.set(isLeft ? -0.05 : 0.05, radius * 0.26, -radius * 0.34);
  wheelGroup.add(cal);

  return wheelGroup;
}

function addWheelArchFlare(parent, side, wz, archR, width, mat) {
  // Curved semicircular fender lip arching smoothly over each tire
  const geo = getSharedGeo(`arch_${archR.toFixed(2)}_${width.toFixed(2)}`, () => {
    const g = new THREE.TorusGeometry(archR, width, 8, 20, Math.PI * 1.04);
    g.rotateY(Math.PI / 2);
    g.rotateX(-0.02);
    return g;
  });
  const arch = new THREE.Mesh(geo, mat);
  arch.position.set(side, archR * 0.80, wz);
  parent.add(arch);
}

export class CarFactory {
  static createCar(spec, paintHex = spec.defaultColor) {
    const isSUV = spec.style === 'suv';
    const isGT = spec.style === 'gt';
    const isSpectre = spec.style === 'spectre';
    const isDrift = spec.style === 'drift';

    const root = new THREE.Group();
    root.name = `car_${spec.id}`;

    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'bodyGroup';
    root.add(bodyGroup);

    // Rich clearcoat metallic showroom paint (only 1 player car -> virtually zero GPU cost!)
    const paintMat = new THREE.MeshPhysicalMaterial({
      color: paintHex,
      metalness: 0.82,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.65
    });

    const carbonMat = getSharedMat('carbon', () => new THREE.MeshStandardMaterial({
      color: 0x11151d, metalness: 0.42, roughness: 0.36
    }));

    const trimDarkMat = getSharedMat('trim_dark', () => new THREE.MeshStandardMaterial({
      color: 0x0b0e14, metalness: 0.28, roughness: 0.65
    }));

    const glassMat = getSharedMat('car_glass_v2', () => new THREE.MeshPhysicalMaterial({
      color: 0x050d1a,
      metalness: 0.25,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.72,
      envMapIntensity: 1.85
    }));

    const interiorMat = getSharedMat('interior', () => new THREE.MeshStandardMaterial({
      color: 0x1a1d24, metalness: 0.1, roughness: 0.82
    }));

    const seatMat = getSharedMat('seat_leather', () => new THREE.MeshStandardMaterial({
      color: 0x262b36, metalness: 0.1, roughness: 0.62
    }));

    const tireMat = getSharedMat('tire', () => new THREE.MeshStandardMaterial({
      color: 0x121316, metalness: 0.04, roughness: 0.86
    }));

    const rimMat = getSharedMat('rim', () => new THREE.MeshStandardMaterial({
      color: 0xe2e8f0, metalness: 0.94, roughness: 0.14
    }));

    const caliperMat = getSharedMat(`caliper_${spec.style}`, () => new THREE.MeshStandardMaterial({
      color: isGT ? 0xfacc15 : isSUV ? 0xff4500 : isDrift ? 0x00e5ff : 0xe11d48,
      metalness: 0.55, roughness: 0.28
    }));

    const headlightMat = getSharedMat('headlight', () => new THREE.MeshBasicMaterial({
      color: 0xffffff, toneMapped: false
    }));

    const drlMat = getSharedMat('drl_blade', () => new THREE.MeshBasicMaterial({
      color: 0x7ae7ff, toneMapped: false
    }));

    const taillightMat = new THREE.MeshStandardMaterial({
      color: 0xff1a35, emissive: 0xff0d28, emissiveIntensity: 3.2, roughness: 0.12
    });

    const dashGlowMat = getSharedMat('dash_glow', () => new THREE.MeshBasicMaterial({ color: 0x00e5ff }));

    // 1. Sculpted Smooth Lofted Body + Curved Glass Greenhouse
    bodyGroup.add(new THREE.Mesh(createLoftedBodyGeo(spec.style), paintMat));
    bodyGroup.add(new THREE.Mesh(createLoftedCabinGeo(spec.style), glassMat));

    // Wheel dimensions & arch positions
    const wzF = isSUV ? 1.50 : isGT ? 1.44 : 1.38;
    const wzR = isSUV ? -1.46 : -1.36;
    const wheelRadius = isSUV ? 0.43 : 0.34;
    const wheelWidth = isSUV ? 0.32 : 0.28;
    const trackX = isSUV ? 1.01 : 0.95;

    // 2. Sculpted Wheel Arch Fender Flares
    const archMat = isSUV || isDrift ? carbonMat : paintMat;
    const archX = isSUV ? 1.055 : isDrift ? 1.045 : 0.985;
    const archR = wheelRadius + 0.055;
    const archTube = isSUV ? 0.068 : isDrift ? 0.065 : 0.044;
    for (const side of [-1, 1]) {
      addWheelArchFlare(bodyGroup, side * archX, wzF, archR, archTube, archMat);
      addWheelArchFlare(bodyGroup, side * archX, wzR, archR, archTube, archMat);
    }

    // 3. Structural Roof, Metallic A/B/C Pillars & Flying Buttresses
    if (isSUV) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.06, 1.92), paintMat);
      roof.position.set(0, 1.64, -0.38);
      bodyGroup.add(roof);
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 1.95), carbonMat);
        rail.position.set(side * 0.61, 1.69, -0.38);
        bodyGroup.add(rail);
        // Sculpted A/B/C pillars wrapping glass greenhouse
        addPillarTube(bodyGroup, [side * 0.80, 1.00, 1.12], [side * 0.65, 1.54, 0.50], 0.036, paintMat);
        addPillarTube(bodyGroup, [side * 0.82, 1.03, -0.22], [side * 0.67, 1.62, -0.18], 0.032, trimDarkMat);
        addPillarTube(bodyGroup, [side * 0.82, 1.02, -1.96], [side * 0.65, 1.50, -1.24], 0.048, paintMat);
      }
      // Sculpted SUV Hood Power-Dome & Front Hex Grille Slats
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.045, 1.05), paintMat);
      hood.position.set(0, 1.00, 1.56);
      hood.rotation.x = 0.14;
      bodyGroup.add(hood);
      for (let s = -1; s <= 1; s++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.025, 0.05), rimMat);
        bar.position.set(0, 0.48 + s * 0.08, 2.42);
        bodyGroup.add(bar);
      }
    } else {
      const roofY = isGT ? 1.17 : 1.10;
      const roofMat = spec.style === 'apex' ? carbonMat : paintMat;
      const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.045, 0.96), roofMat);
      roofCap.position.set(0, roofY, -0.24);
      bodyGroup.add(roofCap);

      // A-pillars, B-pillars, and aerodynamic rear Flying Buttresses / C-pillars
      for (const side of [-1, 1]) {
        addPillarTube(bodyGroup, [side * 0.76, 0.65, 0.92], [side * 0.54, roofY - 0.02, 0.25], 0.028, roofMat);
        addPillarTube(bodyGroup, [side * 0.74, 0.67, -0.24], [side * 0.55, roofY - 0.02, -0.28], 0.024, trimDarkMat);
        if (spec.style === 'apex' || isSpectre) {
          // Exotic flying buttress arches sweeping from roof corners to rear fenders
          addPillarTube(bodyGroup, [side * 0.54, roofY - 0.03, -0.68], [side * 0.74, 0.73, -1.68], 0.042, paintMat);
        } else {
          addPillarTube(bodyGroup, [side * 0.54, roofY - 0.03, -0.72], [side * 0.78, 0.71, -1.78], 0.038, paintMat);
        }
        // Sculpted Side Air-Intake Scoop Blades
        const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.22, 0.95), carbonMat);
        scoop.position.set(side * (isDrift ? 0.99 : 0.94), 0.43, -0.45);
        scoop.rotation.y = side * -0.05;
        bodyGroup.add(scoop);

        const ventFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.48), trimDarkMat);
        ventFin.position.set(side * 0.95, 0.48, -0.42);
        bodyGroup.add(ventFin);
      }

      // Hood Aero Crease / Carbon Vent
      const hood = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.036, 1.12),
        spec.style === 'apex' || isDrift ? carbonMat : paintMat
      );
      hood.position.set(0, isSpectre ? 0.60 : 0.56, 1.48);
      hood.rotation.x = 0.145;
      bodyGroup.add(hood);

      const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.26), trimDarkMat);
      hoodVent.position.set(0, isSpectre ? 0.61 : 0.57, 1.45);
      hoodVent.rotation.x = 0.15;
      bodyGroup.add(hoodVent);

      // Mid-Engine Glass Bay Louvers
      if (!isGT) {
        for (let lv = 0; lv < 4; lv++) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.92 - lv * 0.04, 0.022, 0.08), carbonMat);
          slat.position.set(0, 0.80 - lv * 0.028, -1.04 - lv * 0.16);
          slat.rotation.x = -0.18;
          bodyGroup.add(slat);
        }
      }
    }

    // 4. Recessed Dark Wheel Wells, Lower Aero Skirts, Front Splitter & Multi-Fin Diffuser
    const wellY = isSUV ? 0.45 : 0.34;
    const wellGeo = new THREE.BoxGeometry(isSUV ? 2.02 : 1.84, isSUV ? 0.46 : 0.33, isSUV ? 0.88 : 0.72);
    for (const wz of [wzF, wzR]) {
      const well = new THREE.Mesh(wellGeo, trimDarkMat);
      well.position.set(0, wellY, wz);
      bodyGroup.add(well);
    }

    const skirt = new THREE.Mesh(new THREE.BoxGeometry(isSUV ? 2.08 : 1.94, 0.065, isSUV ? 3.12 : 2.74), carbonMat);
    skirt.position.set(0, isSUV ? 0.25 : 0.17, 0);
    bodyGroup.add(skirt);

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(isSUV ? 1.84 : 1.72, 0.048, 0.32), carbonMat);
    splitter.position.set(0, isSUV ? 0.31 : 0.185, isSUV ? 2.34 : 2.25);
    bodyGroup.add(splitter);

    if (isDrift || spec.style === 'apex') {
      // Front corner dive-plane canards
      for (const side of [-1, 1]) {
        const canard = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.024, 0.14), carbonMat);
        canard.position.set(side * 0.86, 0.28, 2.12);
        canard.rotation.z = side * 0.26;
        canard.rotation.y = side * -0.35;
        bodyGroup.add(canard);
      }
    }

    const grille = new THREE.Mesh(new THREE.BoxGeometry(isSUV ? 1.44 : 1.24, isSUV ? 0.28 : 0.14, 0.07), trimDarkMat);
    grille.position.set(0, isSUV ? 0.48 : 0.27, isSUV ? 2.40 : 2.29);
    bodyGroup.add(grille);

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(isSUV ? 1.76 : 1.62, isSUV ? 0.22 : 0.16, 0.16), carbonMat);
    diffuser.position.set(0, isSUV ? 0.32 : 0.24, isSUV ? -2.38 : -2.26);
    bodyGroup.add(diffuser);

    // 5 vertical carbon aero diffuser strakes
    for (let fx = -2; fx <= 2; fx++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.024, isSUV ? 0.20 : 0.15, 0.18), trimDarkMat);
      fin.position.set(fx * 0.28, isSUV ? 0.31 : 0.23, isSUV ? -2.42 : -2.29);
      bodyGroup.add(fin);
    }

    // Quad Beveled Exhaust Tips with dark inner bore
    const exhaustOuterGeo = getSharedGeo('exhaust_outer_v2', () => {
      const g = new THREE.CylinderGeometry(0.056, 0.056, 0.18, 14);
      g.rotateX(Math.PI / 2);
      return g;
    });
    const exhaustInnerGeo = getSharedGeo('exhaust_inner_v2', () => {
      const g = new THREE.CylinderGeometry(0.042, 0.042, 0.19, 10);
      g.rotateX(Math.PI / 2);
      return g;
    });
    for (const ex of isDrift ? [-0.62, 0.62] : [-0.56, -0.40, 0.40, 0.56]) {
      const y = isSUV ? 0.33 : 0.23;
      const z = isSUV ? -2.43 : -2.30;
      const pipe = new THREE.Mesh(exhaustOuterGeo, rimMat);
      pipe.position.set(ex, y, z);
      bodyGroup.add(pipe);
      const bore = new THREE.Mesh(exhaustInnerGeo, trimDarkMat);
      bore.position.set(ex, y, z - 0.006);
      bodyGroup.add(bore);
    }

    // 5. Aerodynamic Teardrop Side Mirrors
    for (const side of [-1, 1]) {
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.048), carbonMat);
      stem.position.set(side * (isSUV ? 0.99 : 0.89), isSUV ? 1.07 : 0.69, isSUV ? 0.68 : 0.48);
      stem.rotation.z = side * 0.18;
      bodyGroup.add(stem);
      const cap = new THREE.Mesh(getSharedGeo('mirror_cap_v2', () => {
        const g = new THREE.SphereGeometry(0.085, 10, 8);
        g.scale(1.18, 0.56, 0.85);
        return g;
      }), paintMat);
      cap.position.set(side * (isSUV ? 1.09 : 0.99), isSUV ? 1.10 : 0.72, isSUV ? 0.66 : 0.45);
      cap.rotation.y = side * -0.22;
      bodyGroup.add(cap);
    }

    // 6. Archetype-Specific Sculpted Spoilers & Wings
    if (isGT) {
      const duck = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.085, 0.26), paintMat);
      duck.position.set(0, 0.77, -2.14);
      duck.rotation.x = 0.30;
      bodyGroup.add(duck);
    } else if (isSUV) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.08, 0.34), carbonMat);
      lip.position.set(0, 1.56, -2.04);
      bodyGroup.add(lip);
      const lowerLip = new THREE.Mesh(new THREE.BoxGeometry(1.60, 0.05, 0.18), paintMat);
      lowerLip.position.set(0, 1.09, -2.32);
      bodyGroup.add(lowerLip);
    } else {
      const wingH = isDrift ? 0.36 : 0.23;
      const wingW = isDrift ? 1.92 : 1.84;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.042, 0.28), carbonMat);
      blade.position.set(0, 0.71 + wingH, -2.08);
      blade.rotation.x = 0.13;
      bodyGroup.add(blade);
      // Swan-neck carbon pylons
      for (const px of [-0.46, 0.46]) {
        addPillarTube(bodyGroup, [px, 0.71, -1.96], [px, 0.73 + wingH, -2.08], 0.022, carbonMat);
      }
      for (const px of [-wingW * 0.5, wingW * 0.5]) {
        const ep = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.16, 0.32), paintMat);
        ep.position.set(px, 0.71 + wingH, -2.08);
        bodyGroup.add(ep);
      }
    }

    // 7. Interior Cockpit (Dashboard, Digital Cluster, Steering Wheel, Twin Bucket Seats, Center Console)
    const cabinY = isSUV ? 0.96 : 0.62;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.18, 0.34), interiorMat);
    dash.position.set(0, cabinY, 0.38);
    bodyGroup.add(dash);

    const consoleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 1.15), interiorMat);
    consoleMesh.position.set(0, cabinY - 0.18, -0.18);
    bodyGroup.add(consoleMesh);

    const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.04), dashGlowMat);
    cluster.position.set(-0.34, cabinY + 0.10, 0.30);
    cluster.rotation.x = -0.25;
    bodyGroup.add(cluster);

    const steeringWheelGroup = new THREE.Group();
    steeringWheelGroup.position.set(-0.34, cabinY + 0.09, 0.16);
    steeringWheelGroup.rotation.x = -0.35;
    steeringWheelGroup.add(new THREE.Mesh(getSharedGeo('sw_rim', () => new THREE.TorusGeometry(0.135, 0.018, 8, 22)), carbonMat));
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

    // 8. Signature Flush LED Headlights + DRLs + Sculpted Rear Tail Lights
    const hlY = isSUV ? 0.68 : 0.40;
    const hlZ = isSUV ? 2.34 : 2.24;
    for (const side of [-1, 1]) {
      if (isGT) {
        // Sculpted oval projector ring headlights
        const ring = new THREE.Mesh(getSharedGeo('gt_hl_ring', () => new THREE.TorusGeometry(0.12, 0.022, 8, 18)), headlightMat);
        ring.position.set(side * 0.60, hlY + 0.05, hlZ - 0.08);
        ring.rotation.x = -0.42;
        ring.rotation.y = side * -0.22;
        bodyGroup.add(ring);
        const core = new THREE.Mesh(getSharedGeo('gt_hl_core', () => new THREE.SphereGeometry(0.065, 8, 8)), drlMat);
        core.position.set(side * 0.60, hlY + 0.04, hlZ - 0.09);
        bodyGroup.add(core);
      } else {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, isSUV ? 0.072 : 0.052, 0.09), headlightMat);
        hl.position.set(side * (isSUV ? 0.64 : 0.56), hlY, hlZ);
        hl.rotation.y = side * -0.24;
        hl.rotation.x = 0.18;
        bodyGroup.add(hl);

        const drl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.024, 0.10), drlMat);
        drl.position.set(side * (isSUV ? 0.64 : 0.56), hlY - 0.044, hlZ + 0.01);
        drl.rotation.y = side * -0.24;
        drl.rotation.x = 0.18;
        bodyGroup.add(drl);
      }
    }

    const tlY = isSUV ? 0.90 : 0.58;
    const tlZ = isSUV ? -2.38 : -2.25;
    if (isSpectre) {
      // Quad sculpted LED ring tail lamps
      const ringGeo = getSharedGeo('quad_tail_ring', () => new THREE.TorusGeometry(0.095, 0.022, 8, 16));
      for (const tx of [-0.66, -0.44, 0.44, 0.66]) {
        const lamp = new THREE.Mesh(ringGeo, taillightMat);
        lamp.position.set(tx, tlY, tlZ);
        bodyGroup.add(lamp);
      }
    } else {
      const tailBar = new THREE.Mesh(new THREE.BoxGeometry(isSUV ? 1.76 : 1.60, isSUV ? 0.075 : 0.052, 0.065), taillightMat);
      tailBar.position.set(0, tlY, tlZ);
      bodyGroup.add(tailBar);
      // Flanking sculpted LED corner accents
      for (const side of [-1, 1]) {
        const wingTl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.095, 0.08), taillightMat);
        wingTl.position.set(side * (isSUV ? 0.72 : 0.64), tlY, tlZ + 0.02);
        wingTl.rotation.y = side * 0.22;
        bodyGroup.add(wingTl);
      }
    }

    // 9. Four Functional Wheels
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
