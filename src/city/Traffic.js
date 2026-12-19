import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  MAJOR_ROADS_X,
  MAJOR_ROADS_Z,
  BRIDGE_ZS,
  BRIDGE_HALF_SPAN,
  WORLD_HALF_SIZE,
  getRiverCenterX,
  getRiverHalfWidth,
  getGroundHeight,
  getIntersectionLight
} from './CityLayout.js';

// Rich realistic automotive metallic paint palette
const TRAFFIC_COLORS = [
  0xdbeafe, // Pearl Ice White
  0x1e293b, // Obsidian Metallic
  0x991b1b, // Corsa Deep Crimson
  0x1e3a8a, // Sapphire Blue
  0x475569, // Gunmetal Graphite
  0x065f46, // British Racing Emerald
  0x94a3b8, // Liquid Silver
  0x7c2d12, // Burnt Copper Bronze
  0x0f766e, // Deep Teal Metallic
  0x3f3f46, // Charcoal Titanium
  0x2563eb, // Electric Cobalt
  0x78350f  // Espresso Bronze
];

const RECYCLE_DIST = 480; // Safely beyond camera.far (400m) & fog so cars NEVER pop out on screen!

function mergeParts(rawGeos) {
  const normalized = rawGeos.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g.clone();
    ni.deleteAttribute('uv');
    ni.deleteAttribute('color');
    if (!ni.attributes.normal) ni.computeVertexNormals();
    return ni;
  });
  const merged = mergeGeometries(normalized, false);
  merged.computeVertexNormals();
  return merged;
}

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
      const t = 0.5 - 0.5 * Math.cos(Math.PI * tRaw);
      const st = {};
      for (const k of keys) {
        st[k] = k === 'z' ? a.z + (b.z - a.z) * tRaw : (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t;
      }
      out.push(st);
    }
  }
  out.push(stations[stations.length - 1]);
  return out;
}

/**
 * Closed 15-point smooth rounded cross-section loft with outward-verified normals.
 */
function buildSmoothTrafficLoft(rawStations, stepsBetween = 1) {
  const stations = subdivideStations(rawStations, stepsBetween);
  const ringPts = 15;
  const positions = [];
  const indices = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const z = st.z;
    const crown = st.crown ?? 0.03;
    const shY = st.midY + (st.topY - st.midY) * 0.56;
    const wSh = st.wMid * 0.96 + st.wTop * 0.04;
    const rightHalf = [
      [0, st.botY],
      [st.wBot * 0.68, st.botY + 0.008],
      [st.wBot, st.botY + 0.04],
      [st.wMid, st.midY],
      [wSh, shY],
      [st.wTop * 1.04, st.topY - (st.topY - shY) * 0.28],
      [st.wTop, st.topY],
      [0, st.topY + crown]
    ];
    for (let j = 0; j < rightHalf.length; j++) positions.push(rightHalf[j][0], rightHalf[j][1], z);
    for (let j = rightHalf.length - 2; j >= 0; j--) positions.push(-rightHalf[j][0], rightHalf[j][1], z);
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const rowA = i * ringPts;
    const rowB = (i + 1) * ringPts;
    for (let j = 0; j < ringPts - 1; j++) {
      indices.push(rowA + j, rowA + j + 1, rowB + j + 1, rowA + j, rowB + j + 1, rowB + j);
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

function makeBox(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

function makePillar(p1, p2, radius) {
  const curve = new THREE.LineCurve3(new THREE.Vector3(...p1), new THREE.Vector3(...p2));
  return new THREE.TubeGeometry(curve, 1, radius, 5, false);
}

function makeArch(x, y, z, archR, tube) {
  const g = new THREE.TorusGeometry(archR, tube, 6, 14, Math.PI * 1.04);
  g.rotateY(Math.PI / 2);
  g.rotateX(-0.02);
  g.translate(x, y, z);
  return g;
}

function buildVariantAssets(variant) {
  const isVan = variant === 'van';
  const isSUV = variant === 'suv';
  const isSport = variant === 'sport';
  const isCoupe = variant === 'coupe';
  const isMuscle = variant === 'muscle';
  const isPolice = variant === 'police';

  const wZ = isVan ? 1.50 : isSUV ? 1.44 : 1.34;
  const wheelR = isSUV ? 0.39 : isVan ? 0.35 : 0.33;
  const wheelW = isSUV ? 0.28 : 0.25;
  const trackX = isSUV ? 0.96 : isVan ? 0.92 : isSport ? 0.96 : 0.91;

  let bodyStations, cabinStations, roofY, roofZ, roofW, roofL, hlY, hlZ, tlY, tlZ, frontW, rearZ;
  if (isVan) {
    bodyStations = [
      { z: -2.44, botY: 0.30, wBot: 0.86, midY: 0.98, wMid: 0.98, topY: 1.88, wTop: 0.88, crown: 0.04 },
      { z: -1.80, botY: 0.26, wBot: 0.92, midY: 1.02, wMid: 1.00, topY: 1.94, wTop: 0.90, crown: 0.04 },
      { z: 0.72,  botY: 0.26, wBot: 0.92, midY: 1.02, wMid: 1.00, topY: 1.92, wTop: 0.88, crown: 0.04 },
      { z: 1.42,  botY: 0.26, wBot: 0.91, midY: 0.86, wMid: 0.97, topY: 1.18, wTop: 0.84, crown: 0.03 },
      { z: 2.18,  botY: 0.28, wBot: 0.85, midY: 0.68, wMid: 0.91, topY: 0.84, wTop: 0.76, crown: 0.025 },
      { z: 2.38,  botY: 0.32, wBot: 0.74, midY: 0.56, wMid: 0.78, topY: 0.64, wTop: 0.64, crown: 0.015 }
    ];
    cabinStations = [
      { z: -1.55, botY: 1.12, wBot: 0.91, midY: 1.42, wMid: 0.89, topY: 1.72, wTop: 0.84, crown: 0.02 },
      { z: 0.75,  botY: 1.12, wBot: 0.91, midY: 1.44, wMid: 0.89, topY: 1.74, wTop: 0.83, crown: 0.02 },
      { z: 1.38,  botY: 1.08, wBot: 0.87, midY: 1.16, wMid: 0.85, topY: 1.22, wTop: 0.80, crown: 0.01 }
    ];
    roofY = 1.93; roofZ = -0.5; roofW = 1.56; roofL = 2.6;
    hlY = 0.70; hlZ = 2.33; tlY = 0.94; tlZ = -2.44; frontW = 1.44; rearZ = -2.42;
  } else if (isSUV) {
    bodyStations = [
      { z: -2.26, botY: 0.34, wBot: 0.84, midY: 0.76, wMid: 0.96, topY: 0.98, wTop: 0.82, crown: 0.03 },
      { z: -1.46, botY: 0.26, wBot: 0.96, midY: 0.80, wMid: 1.06, topY: 1.02, wTop: 0.89, crown: 0.035 },
      { z: 0.00,  botY: 0.26, wBot: 0.94, midY: 0.78, wMid: 1.00, topY: 0.99, wTop: 0.88, crown: 0.03 },
      { z: 1.44,  botY: 0.26, wBot: 0.96, midY: 0.78, wMid: 1.06, topY: 0.92, wTop: 0.86, crown: 0.04 },
      { z: 2.08,  botY: 0.28, wBot: 0.88, midY: 0.66, wMid: 0.94, topY: 0.77, wTop: 0.78, crown: 0.03 },
      { z: 2.28,  botY: 0.34, wBot: 0.74, midY: 0.54, wMid: 0.78, topY: 0.60, wTop: 0.64, crown: 0.015 }
    ];
    cabinStations = [
      { z: -1.96, botY: 0.96, wBot: 0.84, midY: 1.24, wMid: 0.78, topY: 1.48, wTop: 0.64, crown: 0.035 },
      { z: -1.06, botY: 0.98, wBot: 0.87, midY: 1.28, wMid: 0.80, topY: 1.56, wTop: 0.66, crown: 0.04 },
      { z: 0.25,  botY: 0.96, wBot: 0.86, midY: 1.26, wMid: 0.78, topY: 1.52, wTop: 0.64, crown: 0.035 },
      { z: 1.12,  botY: 0.94, wBot: 0.82, midY: 0.98, wMid: 0.80, topY: 1.02, wTop: 0.72, crown: 0.02 }
    ];
    roofY = 1.56; roofZ = -0.52; roofW = 1.22; roofL = 1.72;
    hlY = 0.66; hlZ = 2.24; tlY = 0.86; tlZ = -2.26; frontW = 1.38; rearZ = -2.24;
  } else if (isSport) {
    bodyStations = [
      { z: -2.24, botY: 0.26, wBot: 0.78, midY: 0.52, wMid: 0.90, topY: 0.66, wTop: 0.76, crown: 0.02 },
      { z: -1.36, botY: 0.19, wBot: 0.93, midY: 0.58, wMid: 1.05, topY: 0.72, wTop: 0.86, crown: 0.04 },
      { z: 0.00,  botY: 0.18, wBot: 0.88, midY: 0.51, wMid: 0.92, topY: 0.66, wTop: 0.81, crown: 0.02 },
      { z: 1.38,  botY: 0.19, wBot: 0.91, midY: 0.54, wMid: 1.02, topY: 0.57, wTop: 0.80, crown: 0.03 },
      { z: 1.98,  botY: 0.20, wBot: 0.83, midY: 0.43, wMid: 0.89, topY: 0.45, wTop: 0.70, crown: 0.02 },
      { z: 2.26,  botY: 0.22, wBot: 0.70, midY: 0.34, wMid: 0.74, topY: 0.37, wTop: 0.56, crown: 0.015 }
    ];
    cabinStations = [
      { z: -1.52, botY: 0.66, wBot: 0.78, midY: 0.74, wMid: 0.74, topY: 0.77, wTop: 0.60, crown: 0.02 },
      { z: -0.78, botY: 0.67, wBot: 0.80, midY: 0.90, wMid: 0.69, topY: 1.06, wTop: 0.52, crown: 0.04 },
      { z: 0.12,  botY: 0.64, wBot: 0.79, midY: 0.88, wMid: 0.66, topY: 1.05, wTop: 0.50, crown: 0.035 },
      { z: 0.94,  botY: 0.61, wBot: 0.76, midY: 0.65, wMid: 0.73, topY: 0.67, wTop: 0.60, crown: 0.02 }
    ];
    roofY = 1.07; roofZ = -0.32; roofW = 0.98; roofL = 0.92;
    hlY = 0.40; hlZ = 2.21; tlY = 0.56; tlZ = -2.23; frontW = 1.24; rearZ = -2.22;
  } else {
    // sedan, taxi, police, coupe, muscle
    const low = isCoupe || isMuscle;
    const roofH = isCoupe ? 1.20 : isMuscle ? 1.24 : 1.36;
    const beltY = low ? 0.72 : 0.78;
    bodyStations = [
      { z: -2.22, botY: 0.28, wBot: 0.78, midY: 0.62, wMid: 0.88, topY: beltY, wTop: 0.78, crown: 0.025 },
      { z: -1.36, botY: 0.22, wBot: 0.91, midY: 0.66, wMid: isMuscle ? 1.02 : 0.97, topY: beltY + 0.05, wTop: 0.84, crown: 0.035 },
      { z: 0.00,  botY: 0.21, wBot: 0.90, midY: 0.64, wMid: 0.94, topY: beltY, wTop: 0.82, crown: 0.025 },
      { z: 1.36,  botY: 0.22, wBot: 0.91, midY: 0.64, wMid: isMuscle ? 1.00 : 0.97, topY: beltY - 0.04, wTop: 0.82, crown: 0.035 },
      { z: 1.98,  botY: 0.23, wBot: 0.83, midY: 0.50, wMid: 0.88, topY: beltY - 0.16, wTop: 0.72, crown: 0.025 },
      { z: 2.24,  botY: 0.26, wBot: 0.68, midY: 0.40, wMid: 0.72, topY: beltY - 0.26, wTop: 0.58, crown: 0.015 }
    ];
    cabinStations = [
      { z: isCoupe ? -1.68 : -1.52, botY: beltY, wBot: 0.79, midY: beltY + 0.14, wMid: 0.72, topY: beltY + 0.22, wTop: 0.60, crown: 0.02 },
      { z: -0.92, botY: beltY + 0.02, wBot: 0.81, midY: roofH - 0.18, wMid: 0.70, topY: roofH, wTop: 0.58, crown: 0.04 },
      { z: 0.16,  botY: beltY, wBot: 0.81, midY: roofH - 0.20, wMid: 0.69, topY: roofH, wTop: 0.57, crown: 0.04 },
      { z: 0.94,  botY: beltY - 0.04, wBot: 0.78, midY: beltY + 0.02, wMid: 0.75, topY: beltY + 0.04, wTop: 0.66, crown: 0.02 }
    ];
    roofY = roofH + 0.01; roofZ = -0.34; roofW = 1.12; roofL = isCoupe ? 0.96 : 1.18;
    hlY = low ? 0.48 : 0.54; hlZ = 2.19; tlY = low ? 0.64 : 0.70; tlZ = -2.21; frontW = 1.24; rearZ = -2.19;
  }

  // Merge all dark trim (wheel wells, skirts, splitter, grille, diffuser, pillars, spoilers, mirrors stems, bull-bar)
  const trimParts = [
    makeBox(trackX * 2.02, wheelR * 1.15, wheelR * 2.25, 0, wheelR * 1.05, wZ),
    makeBox(trackX * 2.02, wheelR * 1.15, wheelR * 2.25, 0, wheelR * 1.05, -wZ),
    makeBox(trackX * 2.02, 0.06, wZ * 2.1, 0, isSUV ? 0.25 : 0.20, 0),
    makeBox(frontW + 0.28, 0.05, 0.26, 0, isSUV ? 0.30 : 0.21, hlZ - 0.02),
    makeBox(frontW - 0.16, isSUV ? 0.22 : 0.14, 0.06, 0, isSUV ? 0.48 : 0.32, hlZ + 0.04),
    makeBox(frontW + 0.18, 0.15, 0.12, 0, isSUV ? 0.32 : 0.24, rearZ - 0.02)
  ];

  // Semicircular wheel-arch fender flares
  for (const side of [-1, 1]) {
    trimParts.push(makeArch(side * (trackX + 0.04), wheelR * 0.88, wZ, wheelR + 0.05, isSUV ? 0.055 : 0.036));
    trimParts.push(makeArch(side * (trackX + 0.04), wheelR * 0.88, -wZ, wheelR + 0.05, isSUV ? 0.055 : 0.036));
    // Mirror stalks
    const my = isVan ? 1.14 : isSUV ? 1.04 : isSport ? 0.68 : 0.78;
    const mz = isVan ? 1.15 : isSUV ? 0.65 : 0.48;
    trimParts.push(makeBox(0.16, 0.03, 0.045, side * (trackX - 0.02), my, mz));
    // A/B/C pillars wrapping tinted glass greenhouse
    trimParts.push(makePillar([side * 0.76, isSUV ? 0.96 : isVan ? 1.12 : 0.72, isVan ? 1.38 : 0.94], [side * (roofW * 0.5), roofY - 0.02, roofZ + roofL * 0.48], 0.026));
    trimParts.push(makePillar([side * 0.76, isSUV ? 0.98 : isVan ? 1.12 : 0.74, roofZ - roofL * 0.46], [side * (roofW * 0.5), roofY - 0.02, roofZ - roofL * 0.48], 0.032));
  }

  // Sport rear wing / Police tactical push-bar
  if (isSport) {
    trimParts.push(makeBox(1.76, 0.04, 0.24, 0, 0.93, -2.04, 0.12));
    trimParts.push(makePillar([-0.44, 0.68, -1.96], [-0.44, 0.93, -2.04], 0.02));
    trimParts.push(makePillar([0.44, 0.68, -1.96], [0.44, 0.93, -2.04], 0.02));
  } else if (isSUV) {
    trimParts.push(makeBox(1.32, 0.06, 0.28, 0, 1.50, -1.96));
    trimParts.push(makeBox(0.05, 0.06, 1.65, -0.58, 1.61, -0.52));
    trimParts.push(makeBox(0.05, 0.06, 1.65, 0.58, 1.61, -0.52));
  } else if (isPolice) {
    // Front tactical bull push-bar bumper
    trimParts.push(makeBox(1.12, 0.055, 0.08, 0, 0.46, hlZ + 0.12));
    trimParts.push(makeBox(1.06, 0.055, 0.08, 0, 0.30, hlZ + 0.12));
    trimParts.push(makeBox(0.07, 0.36, 0.12, -0.34, 0.38, hlZ + 0.10));
    trimParts.push(makeBox(0.07, 0.36, 0.12, 0.34, 0.38, hlZ + 0.10));
    // Lightbar base mount
    trimParts.push(makeBox(1.06, 0.06, 0.22, 0, roofY + 0.04, -0.25));
  }

  // Paint-matched details merged into body (roof cap, mirror caps, muscle/coupe ducktail)
  const paintParts = [
    buildSmoothTrafficLoft(bodyStations, 1),
    makeBox(roofW, 0.045, roofL, 0, roofY, roofZ)
  ];
  for (const side of [-1, 1]) {
    const my = isVan ? 1.16 : isSUV ? 1.07 : isSport ? 0.70 : 0.80;
    const mz = isVan ? 1.13 : isSUV ? 0.63 : 0.46;
    const cap = new THREE.SphereGeometry(0.075, 8, 6);
    cap.scale(1.18, 0.56, 0.82);
    cap.translate(side * (trackX + 0.08), my, mz);
    paintParts.push(cap);
  }
  if (isCoupe || isMuscle) {
    paintParts.push(makeBox(1.54, 0.07, 0.22, 0, tlY + 0.11, rearZ + 0.06, 0.26));
  }

  // Merged dual LED headlights + DRL accent strips
  const hlParts = [];
  for (const side of [-1, 1]) {
    hlParts.push(makeBox(isSUV || isVan ? 0.34 : 0.38, isSport ? 0.048 : 0.068, 0.08, side * (isSport ? 0.54 : 0.58), hlY, hlZ, 0.14, side * -0.22));
  }

  // Merged metallic exhaust tips
  const exParts = [];
  const exOffsets = isSport ? [-0.52, -0.36, 0.36, 0.52] : [-0.48, 0.48];
  for (const ex of exOffsets) {
    const tip = new THREE.CylinderGeometry(0.048, 0.048, 0.14, 8);
    tip.rotateX(Math.PI / 2);
    tip.translate(ex, isSUV ? 0.31 : 0.24, rearZ - 0.06);
    exParts.push(tip);
  }

  // Merged realistic wheel rim + 5 twin-spokes + steel brake disc (only 2 meshes per wheel!)
  const rimParts = [];
  const barrel = new THREE.CylinderGeometry(wheelR * 0.69, wheelR * 0.69, wheelW - 0.03, 16, 1, true);
  barrel.rotateZ(Math.PI / 2);
  rimParts.push(barrel);
  const hub = new THREE.CylinderGeometry(wheelR * 0.18, wheelR * 0.18, wheelW * 0.94, 10);
  hub.rotateZ(Math.PI / 2);
  rimParts.push(hub);
  for (const sideX of [-wheelW * 0.44, wheelW * 0.44]) {
    const lip = new THREE.TorusGeometry(wheelR * 0.68, 0.016, 6, 18);
    lip.rotateY(Math.PI / 2);
    lip.translate(sideX, 0, 0);
    rimParts.push(lip);
    for (let s = 0; s < 5; s++) {
      const a = (s * Math.PI * 2) / 5;
      const spoke = new THREE.BoxGeometry(0.02, wheelR * 1.24, 0.032);
      spoke.rotateX(a);
      spoke.translate(sideX * 0.95, 0, 0);
      rimParts.push(spoke);
    }
  }

  // Rounded-shoulder Lathe tire profile
  const hw = wheelW * 0.5;
  const tirePts = [
    new THREE.Vector2(wheelR * 0.69, -hw + 0.016),
    new THREE.Vector2(wheelR * 0.85, -hw),
    new THREE.Vector2(wheelR, -hw * 0.72),
    new THREE.Vector2(wheelR, hw * 0.72),
    new THREE.Vector2(wheelR * 0.85, hw),
    new THREE.Vector2(wheelR * 0.69, hw - 0.016),
    new THREE.Vector2(wheelR * 0.69, -hw + 0.016)
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 18);
  tireGeo.rotateZ(Math.PI / 2);
  tireGeo.computeVertexNormals();

  return {
    bodyGeo: mergeParts(paintParts),
    cabinGeo: buildSmoothTrafficLoft(cabinStations, 1),
    trimGeo: mergeParts(trimParts),
    hlGeo: mergeParts(hlParts),
    exGeo: mergeParts(exParts),
    tlGeo: new THREE.BoxGeometry(frontW + 0.14, isSUV || isVan ? 0.07 : 0.055, 0.08),
    tireGeo,
    rimGeo: mergeParts(rimParts),
    wZ,
    wheelR,
    trackX,
    hlZ,
    tlY,
    tlZ,
    roofY
  };
}

function createHeadlightGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0, 'rgba(235, 248, 255, 0.36)');
  g.addColorStop(0.55, 'rgba(180, 224, 255, 0.10)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(22, 128);
  ctx.lineTo(42, 128);
  ctx.lineTo(62, 0);
  ctx.lineTo(2, 0);
  ctx.closePath();
  ctx.fill();
  return new THREE.CanvasTexture(c);
}

export class Traffic {
  constructor(scene, maxCount = 34) {
    this.scene = scene;
    this.maxCount = maxCount;
    this.activeCount = maxCount;
    this.group = new THREE.Group();
    this.group.name = 'Traffic';
    this.vehicles = [];
    this.flashBars = [];
    this.activePursuitCount = 0;
    this.policeChasingPlayer = false;

    this._initPool();
    this.scene.add(this.group);
  }

  _initPool() {
    const variantNames = ['sedan', 'suv', 'coupe', 'sport', 'muscle', 'van', 'taxi', 'police'];
    const assets = {};
    for (const name of variantNames) assets[name] = buildVariantAssets(name);

    const glassMat = new THREE.MeshStandardMaterial({ color: 0x050b16, roughness: 0.05, metalness: 0.65 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x11151e, roughness: 0.55, metalness: 0.35 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.88 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe8, metalness: 0.90, roughness: 0.18 });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xf4faff });
    const policeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.55, roughness: 0.25 });

    const coneTex = createHeadlightGlowTexture();
    const coneGeo = new THREE.PlaneGeometry(3.2, 11.0);
    coneGeo.rotateX(-Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      map: coneTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    // Mixed fleet: balanced police cruisers (~25% -> plenty for 5-star chases!) + rich civilian variety
    const spawnOrder = ['sedan', 'suv', 'coupe', 'taxi', 'police', 'sport', 'muscle', 'police', 'van', 'sedan', 'suv', 'police'];
    const poolSize = 52;

    for (let i = 0; i < poolSize; i++) {
      const variant = spawnOrder[i % spawnOrder.length];
      const isPolice = variant === 'police';
      const a = assets[variant];
      const car = new THREE.Group();

      const baseColor = variant === 'taxi'
        ? 0xfacc15
        : isPolice
          ? 0x0f172a
          : variant === 'van'
            ? 0xe2e8f0
            : variant === 'sport'
              ? [0xdc2626, 0x0284c7, 0xf97316, 0x10b981][i % 4]
              : TRAFFIC_COLORS[i % TRAFFIC_COLORS.length];

      const bodyMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        metalness: variant === 'van' ? 0.35 : 0.78,
        roughness: variant === 'van' ? 0.38 : 0.18
      });

      car.add(new THREE.Mesh(a.bodyGeo, bodyMat));
      car.add(new THREE.Mesh(a.cabinGeo, glassMat));
      car.add(new THREE.Mesh(a.trimGeo, trimMat));
      car.add(new THREE.Mesh(a.hlGeo, hlMat));
      car.add(new THREE.Mesh(a.exGeo, rimMat));

      if (variant === 'taxi') {
        const taxiSign = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.22), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
        taxiSign.position.set(0, a.roofY + 0.11, -0.30);
        car.add(taxiSign);
      }

      if (isPolice) {
        // White tactical interceptor door stripe panels
        const doorStripeGeo = new THREE.BoxGeometry(1.94, 0.28, 1.32);
        const stripe = new THREE.Mesh(doorStripeGeo, policeWhiteMat);
        stripe.position.set(0, 0.56, -0.05);
        car.add(stripe);
      }

      // Flashing alert beacon for wanted red-light runners
      let alertLight = null;
      if (!isPolice) {
        alertLight = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff6b00 }));
        alertLight.position.set(0, a.roofY + 0.32, 0);
        alertLight.visible = false;
        car.add(alertLight);
      }

      let policeLights = null;
      if (isPolice) {
        const red = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.22), new THREE.MeshBasicMaterial({ color: 0xff1133 }));
        red.position.set(-0.26, a.roofY + 0.12, -0.25);
        car.add(red);
        const blue = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.22), new THREE.MeshBasicMaterial({ color: 0x0088ff }));
        blue.position.set(0.26, a.roofY + 0.12, -0.25);
        car.add(blue);
        policeLights = { red, blue };
        this.flashBars.push(policeLights);
      }

      const wheels = [];
      for (const [wx, wz] of [[-a.trackX, a.wZ], [a.trackX, a.wZ], [-a.trackX, -a.wZ], [a.trackX, -a.wZ]]) {
        const wGroup = new THREE.Group();
        wGroup.position.set(wx, a.wheelR, wz);
        wGroup.add(new THREE.Mesh(a.tireGeo, tireMat));
        wGroup.add(new THREE.Mesh(a.rimGeo, rimMat));
        car.add(wGroup);
        wheels.push(wGroup);
      }

      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(0, 0.14, a.hlZ + 5.2);
      car.add(cone);

      const tlMat = new THREE.MeshStandardMaterial({ color: 0xff1e38, emissive: 0xff1128, emissiveIntensity: 1.8 });
      const tl = new THREE.Mesh(a.tlGeo, tlMat);
      tl.position.set(0, a.tlY, a.tlZ);
      car.add(tl);

      const axis = i % 2 === 0 ? 'z' : 'x';
      const dir = i % 4 < 2 ? 1 : -1;
      let roadLine, posAlong, x, z;
      if (axis === 'z') {
        roadLine = MAJOR_ROADS_X[i % MAJOR_ROADS_X.length];
        posAlong = -420 + ((i * 67) % 840);
        x = roadLine + (dir > 0 ? -4.5 : 4.5);
        z = posAlong;
      } else {
        roadLine = BRIDGE_ZS[i % BRIDGE_ZS.length];
        posAlong = -420 + ((i * 73) % 840);
        z = roadLine + (dir > 0 ? 4.5 : -4.5);
        x = posAlong;
      }

      const yaw = axis === 'z' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      car.position.set(x, getGroundHeight(x, z), z);
      car.rotation.y = yaw;

      this.group.add(car);
      this.vehicles.push({
        mesh: car,
        wheels,
        wheelR: a.wheelR,
        tlMat,
        alertLight,
        policeLights,
        variant,
        isPolice,
        isRebel: !isPolice && (i % 5 === 1),
        mass: variant === 'van' ? 2300 : variant === 'suv' ? 1950 : variant === 'sport' ? 1320 : 1480,
        x,
        y: getGroundHeight(x, z),
        z,
        yaw,
        axis,
        dir,
        roadLine,
        baseSpeed: variant === 'sport' ? 18 + (i % 4) * 2.0 : 12 + (i % 6) * 2.0,
        speed: 13,
        turnCooldown: 0,
        stopCooldown: 0,
        radius: 2.1,
        visible: i < this.activeCount,
        crashedTimer: 0,
        crashVx: 0,
        crashVz: 0,
        crashYawVel: 0,
        wanted: false,
        pulledOverTimer: 0,
        pursuingTarget: null,
        chaseSlot: 0
      });
      car.visible = i < this.activeCount;
    }
  }

  setCount(count) {
    this.activeCount = Math.min(this.vehicles.length, count);
    this.vehicles.forEach((v, i) => {
      v.visible = i < this.activeCount;
      v.mesh.visible = v.visible;
    });
  }

  /**
   * Streams cars cleanly out of view (in fog / behind camera) so vehicles NEVER vanish or pop in!
   */
  _recycleNearPlayer(v, px, pz, pHeading = 0, behindOnly = false) {
    const pFwdX = Math.sin(pHeading);
    const pFwdZ = Math.cos(pHeading);
    const riverHalfW = getRiverHalfWidth() + 14;
    let bestCandidate = null;
    let bestScore = -Infinity;

    const minDist = behindOnly ? 165 : 275;
    const maxDist = behindOnly ? 255 : 430;

    for (let attempt = 0; attempt < 22; attempt++) {
      const pickNS = Math.random() < 0.62;
      const dir = Math.random() < 0.5 ? 1 : -1;
      let cx, cz, axis, roadLine;

      if (pickNS) {
        const ang = Math.random() * Math.PI * 2;
        const dist = minDist + Math.random() * (maxDist - minDist);
        const rawX = px + Math.sin(ang) * dist;
        const rawZ = pz + Math.cos(ang) * dist;
        roadLine = MAJOR_ROADS_X[0];
        let bestD = Infinity;
        for (const rx of MAJOR_ROADS_X) {
          const d = Math.abs(rx - rawX);
          if (d < bestD) { bestD = d; roadLine = rx; }
        }
        axis = 'z';
        cx = roadLine + (dir > 0 ? -4.5 : 4.5);
        cz = Math.max(-680, Math.min(680, rawZ));
      } else {
        roadLine = BRIDGE_ZS[Math.floor(Math.random() * BRIDGE_ZS.length)];
        axis = 'x';
        const sign = Math.random() < 0.5 ? 1 : -1;
        cz = roadLine + (dir > 0 ? 4.5 : -4.5);
        cx = Math.max(-680, Math.min(680, px + sign * (minDist + Math.random() * (maxDist - minDist))));
      }

      // Skip points over the river channel off-bridge
      if (axis === 'z' && Math.abs(cx - getRiverCenterX(cz)) < riverHalfW) continue;
      if (getGroundHeight(cx, cz) < -0.5) continue;

      const dx = cx - px;
      const dz = cz - pz;
      const dPlayer = Math.hypot(dx, dz);
      if (dPlayer < (behindOnly ? 135 : 220)) continue;

      // Strongly prefer spawning BEHIND or well off-axis so player never sees pop-in ahead!
      const dot = (dx * pFwdX + dz * pFwdZ) / (dPlayer || 1);
      if (behindOnly && dot > -0.15) continue;

      let clear = true;
      for (let k = 0; k < this.activeCount; k++) {
        const o = this.vehicles[k];
        if (o === v || !o.visible) continue;
        if (Math.hypot(o.x - cx, o.z - cz) < 22) { clear = false; break; }
      }
      if (!clear) continue;

      // Higher score = more hidden (behind camera + nicely far in fog)
      const score = (1 - dot) * 140 + dPlayer * 0.45;
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = { cx, cz, axis, dir, roadLine };
      }
    }

    if (bestCandidate) {
      v.axis = bestCandidate.axis;
      v.dir = bestCandidate.dir;
      v.roadLine = bestCandidate.roadLine;
      v.x = bestCandidate.cx;
      v.z = bestCandidate.cz;
      v.yaw = v.axis === 'z' ? (v.dir > 0 ? 0 : Math.PI) : (v.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      v.y = getGroundHeight(v.x, v.z);
      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.y = v.yaw;
      v.speed = v.baseSpeed;
      v.crashedTimer = 0;
      v.wanted = false;
      v.pulledOverTimer = 0;
      v.pursuingTarget = null;
      if (v.alertLight) v.alertLight.visible = false;
    }
  }

  _isRedLightAhead(v, time) {
    const light = getIntersectionLight(v.axis, time);
    if (light === 'green') return false;
    const pos = v.axis === 'z' ? v.z : v.x;
    const interList = v.axis === 'z' ? MAJOR_ROADS_Z : MAJOR_ROADS_X;
    for (let i = 0; i < interList.length; i++) {
      const inter = interList[i];
      if (v.axis === 'x' && Math.abs(inter - getRiverCenterX(v.z)) < BRIDGE_HALF_SPAN) continue;
      const distAhead = (inter - pos) * v.dir;
      if (distAhead > 11.5 && distAhead < 24.0) return true;
    }
    return false;
  }

  update(dt, playerCar, time = 0) {
    const px = playerCar.physics.x;
    const pz = playerCar.physics.z;
    const pHeading = playerCar.physics.heading || 0;
    const pFwdX = Math.sin(pHeading);
    const pFwdZ = Math.cos(pHeading);
    const pRightX = -pFwdZ;
    const pRightZ = pFwdX;

    const bound = WORLD_HALF_SIZE - 45;
    const fastFlash = Math.floor(time * 9.0) % 2 === 0;
    const slowFlash = Math.floor(time * 3.5) % 2 === 0;

    let pursuits = 0;
    let chasingPlayerCount = 0;
    let policeCloseToPlayer = false;
    const playerStars = Math.ceil(playerCar.physics.wantedStars || 0);
    const maxPlayerChasers = Math.min(5, playerStars);

    // Count & recruit active Police Cruisers up to player's Wanted Star level
    const playerChasers = [];
    for (let i = 0; i < this.activeCount; i++) {
      const pv = this.vehicles[i];
      if (!pv.visible || !pv.isPolice || pv.crashedTimer > 0) continue;
      if (pv.pursuingTarget === playerCar) {
        if (playerChasers.length < maxPlayerChasers) {
          playerChasers.push(pv);
        } else {
          pv.pursuingTarget = null;
        }
      }
    }
    chasingPlayerCount = playerChasers.length;
    if (playerStars > 0 && chasingPlayerCount < maxPlayerChasers) {
      for (let i = 0; i < this.activeCount && chasingPlayerCount < maxPlayerChasers; i++) {
        const pv = this.vehicles[i];
        if (!pv.visible || !pv.isPolice || pv.crashedTimer > 0 || pv.pursuingTarget === playerCar) continue;
        // Stream far reinforcements ONLY behind the player (never popping in front of windshield!)
        const dp = Math.hypot(pv.x - px, pv.z - pz);
        if (dp > 340) {
          this._recycleNearPlayer(pv, px, pz, pHeading, true);
        }
        pv.pursuingTarget = playerCar;
        playerChasers.push(pv);
        chasingPlayerCount++;
      }
    } else if (playerStars === 0) {
      for (let i = 0; i < this.activeCount; i++) {
        const pv = this.vehicles[i];
        if (pv.isPolice && pv.pursuingTarget === playerCar) pv.pursuingTarget = null;
      }
      playerChasers.length = 0;
      chasingPlayerCount = 0;
    }

    const FLANK_SLOTS = [
      { back: 7.5, side: 0.0, speedMul: 1.06 },
      { back: 10.5, side: -7.2, speedMul: 1.01 },
      { back: 10.5, side: 7.2, speedMul: 1.03 },
      { back: 3.5, side: -10.5, speedMul: 1.10 },
      { back: 3.5, side: 10.5, speedMul: 1.09 }
    ];
    for (let i = 0; i < playerChasers.length; i++) {
      playerChasers[i].chaseSlot = i;
    }

    for (let i = 0; i < this.activeCount; i++) {
      const v = this.vehicles[i];
      if (v.turnCooldown > 0) v.turnCooldown -= dt;
      if (v.stopCooldown > 0) v.stopCooldown -= dt;

      if (v.policeLights) {
        const strobe = v.pursuingTarget ? fastFlash : slowFlash;
        v.policeLights.red.visible = strobe;
        v.policeLights.blue.visible = !strobe;
      }
      if (v.alertLight) {
        v.alertLight.visible = v.wanted && slowFlash;
      }

      // 1. Crashed / wrecked vehicle sliding smoothly to a stop
      if (v.crashedTimer > 0) {
        v.crashedTimer -= dt;
        v.x += v.crashVx * dt;
        v.z += v.crashVz * dt;
        v.yaw += v.crashYawVel * dt;
        const damp = Math.max(0, 1 - 3.8 * dt);
        v.crashVx *= damp;
        v.crashVz *= damp;
        v.crashYawVel *= Math.max(0, 1 - 4.5 * dt);
        v.tlMat.emissiveIntensity = slowFlash ? 5.5 : 1.0;
        v.y = getGroundHeight(v.x, v.z, v.y + 0.8, null, true);
        v.mesh.position.set(v.x, v.y, v.z);
        v.mesh.rotation.y = v.yaw;
        continue;
      }

      // 2. Pulled over by Police
      if (v.pulledOverTimer > 0) {
        v.pulledOverTimer -= dt;
        v.speed = 0;
        v.tlMat.emissiveIntensity = slowFlash ? 5.2 : 1.2;
        if (v.pulledOverTimer <= 0) {
          v.wanted = false;
          if (v.alertLight) v.alertLight.visible = false;
        }
        v.mesh.position.set(v.x, getGroundHeight(v.x, v.z, v.y + 0.8, null, true), v.z);
        continue;
      }

      // Stream ONLY cars safely beyond camera far plane (480m > 400m far!)
      if (!v.pursuingTarget && Math.hypot(v.x - px, v.z - pz) > RECYCLE_DIST) {
        this._recycleNearPlayer(v, px, pz, pHeading, false);
      }

      // 3. Police AI pursuit with flanking slots & vehicle separation
      if (v.isPolice) {
        if (!v.pursuingTarget || (!v.pursuingTarget.wanted && v.pursuingTarget !== playerCar)) {
          v.pursuingTarget = null;
          let bestDist = 280;
          for (let k = 0; k < this.activeCount; k++) {
            const c = this.vehicles[k];
            if (!c.visible || !c.wanted || c.pulledOverTimer > 0) continue;
            const d = Math.hypot(c.x - v.x, c.z - v.z);
            if (d < bestDist) {
              bestDist = d;
              v.pursuingTarget = c;
            }
          }
        }

        if (v.pursuingTarget) {
          pursuits++;
          const isPlayer = v.pursuingTarget === playerCar;
          const tx = isPlayer ? px : v.pursuingTarget.x;
          const tz = isPlayer ? pz : v.pursuingTarget.z;
          const dx = tx - v.x;
          const dz = tz - v.z;
          const dist = Math.hypot(dx, dz);

          if (!isPlayer && dist < 8.5) {
            v.pursuingTarget.pulledOverTimer = 6.0;
            v.pulledOverTimer = 6.0;
            v.pursuingTarget = null;
            v.tlMat.emissiveIntensity = 4.5;
            continue;
          }
          if (isPlayer) {
            if (dist < 115) policeCloseToPlayer = true;

            const slot = FLANK_SLOTS[(v.chaseSlot || 0) % FLANK_SLOTS.length];
            const slotScale = dist < 26 ? 0.85 : 1.0;
            const goalX = px - pFwdX * (slot.back * slotScale) + pRightX * (slot.side * slotScale);
            const goalZ = pz - pFwdZ * (slot.back * slotScale) + pRightZ * (slot.side * slotScale);

            const gdx = goalX - v.x;
            const gdz = goalZ - v.z;
            const gDist = Math.hypot(gdx, gdz);
            const dirX = gDist > 0.01 ? gdx / gDist : 0;
            const dirZ = gDist > 0.01 ? gdz / gDist : 0;

            let sepX = 0;
            let sepZ = 0;
            for (let j = 0; j < this.activeCount; j++) {
              if (i === j) continue;
              const o = this.vehicles[j];
              if (!o.visible) continue;
              const odx = v.x - o.x;
              const odz = v.z - o.z;
              const od = Math.hypot(odx, odz);
              const safeR = o.isPolice ? 11.0 : 7.5;
              if (od < safeR) {
                const ux = od > 0.01 ? odx / od : Math.cos(i * 1.7 + j);
                const uz = od > 0.01 ? odz / od : Math.sin(i * 1.7 + j);
                const w = ((safeR - od) / safeR) * (o.isPolice ? 2.6 : 1.3);
                sepX += ux * w;
                sepZ += uz * w;
              }
            }

            let moveX = dirX + sepX;
            let moveZ = dirZ + sepZ;
            const mLen = Math.hypot(moveX, moveZ) || 1;
            moveX /= mLen;
            moveZ /= mLen;

            const baseChaseSpeed = (24 + playerStars * 2.8) * slot.speedMul;
            const chaseSpeed = gDist < 3.5 && dist < 16
              ? Math.max(0, Math.min(baseChaseSpeed, (playerCar.physics.speed || 0) * 0.95 + gDist * 2.2))
              : baseChaseSpeed;

            v.speed = chaseSpeed;
            v.x += moveX * chaseSpeed * dt;
            v.z += moveZ * chaseSpeed * dt;

            if (chaseSpeed > 0.8) {
              const targetYaw = Math.atan2(moveX, moveZ);
              const diff = Math.atan2(Math.sin(targetYaw - v.yaw), Math.cos(targetYaw - v.yaw));
              v.yaw += diff * Math.min(1, dt * 6.0);
            }
            v.y = getGroundHeight(v.x, v.z, v.y + 0.8, null, true);
            v.mesh.position.set(v.x, v.y, v.z);
            v.mesh.rotation.y = v.yaw;
            const spin = (chaseSpeed / (v.wheelR || 0.33)) * dt;
            for (const w of v.wheels) w.rotation.x += spin;
            continue;
          } else {
            const chaseSpeed = 29;
            const nx = dx / (dist || 1);
            const nz = dz / (dist || 1);
            v.x += nx * chaseSpeed * dt;
            v.z += nz * chaseSpeed * dt;
            const targetYaw = Math.atan2(nx, nz);
            const diff = Math.atan2(Math.sin(targetYaw - v.yaw), Math.cos(targetYaw - v.yaw));
            v.yaw += diff * Math.min(1, dt * 6.0);
            v.y = getGroundHeight(v.x, v.z, v.y + 0.8, null, true);
            v.mesh.position.set(v.x, v.y, v.z);
            v.mesh.rotation.y = v.yaw;
            const spin = (chaseSpeed / (v.wheelR || 0.33)) * dt;
            for (const w of v.wheels) w.rotation.x += spin;
            continue;
          }
        }
      }

      // 4. Normal lane driving + smooth signal stops + smooth curved turns (NO teleporting!)
      const fx = v.axis === 'x' ? v.dir : 0;
      const fz = v.axis === 'z' ? v.dir : 0;

      let targetSpeed = v.wanted ? v.baseSpeed * 1.65 : v.baseSpeed;
      if (this._isRedLightAhead(v, time)) {
        if (v.isRebel && v.stopCooldown <= 0) {
          v.wanted = true;
          v.stopCooldown = 14.0;
          targetSpeed = v.baseSpeed * 1.7;
        } else if (!v.wanted) {
          targetSpeed = 0;
        }
      }

      // Obstacle avoidance
      const dpx = px - v.x;
      const dpz = pz - v.z;
      const projP = dpx * fx + dpz * fz;
      const perpP = Math.abs(dpx * (-fz) + dpz * fx);
      if (projP > 0 && projP < 19 && perpP < 3.5) targetSpeed = 0;

      for (let j = 0; j < this.activeCount; j++) {
        if (i === j) continue;
        const o = this.vehicles[j];
        if (!o.visible) continue;
        const dx = o.x - v.x;
        const dz = o.z - v.z;
        const proj = dx * fx + dz * fz;
        const perp = Math.abs(dx * (-fz) + dz * fx);
        if (proj > 0 && proj < 14 && perp < 2.6) {
          targetSpeed = Math.min(targetSpeed, Math.max(0, o.speed - 2));
        }
      }

      const braking = targetSpeed < v.speed - 1.2 || targetSpeed === 0;
      v.tlMat.emissiveIntensity = braking ? 5.2 : 1.8;

      v.speed += (targetSpeed - v.speed) * Math.min(1, dt * 5.0);
      v.x += fx * v.speed * dt;
      v.z += fz * v.speed * dt;

      // Smoothly guide vehicle laterally toward its lane center (zero sideways jumps on turns/U-turns!)
      const laneLerp = Math.min(1, dt * 3.8);
      if (v.axis === 'z') {
        const targetX = v.roadLine + (v.dir > 0 ? -4.5 : 4.5);
        v.x += (targetX - v.x) * laneLerp;
      } else {
        const targetZ = v.roadLine + (v.dir > 0 ? 4.5 : -4.5);
        v.z += (targetZ - v.z) * laneLerp;
      }

      const spin = (v.speed / (v.wheelR || 0.33)) * dt;
      for (const w of v.wheels) w.rotation.x += spin;

      // Smooth boundary U-turns (no 9m lateral teleport!)
      if (v.axis === 'z' && (v.z > bound || v.z < -bound)) {
        v.dir *= -1;
        v.z = Math.max(-bound, Math.min(bound, v.z));
      } else if (v.axis === 'x' && (v.x > bound || v.x < -bound)) {
        v.dir *= -1;
        v.x = Math.max(-bound, Math.min(bound, v.x));
      }

      // Smooth U-turn before river on non-bridge E-W roads
      if (v.axis === 'x' && !BRIDGE_ZS.includes(v.roadLine)) {
        const rx = getRiverCenterX(v.z);
        if (Math.abs(v.x - rx) < BRIDGE_HALF_SPAN - 4) {
          v.dir *= -1;
          v.x += v.dir * 2.5;
        }
      }

      // Smooth curved intersection turn (switches target roadLine without teleporting!)
      if (v.turnCooldown <= 0 && targetSpeed > 2) {
        const pos = v.axis === 'z' ? v.z : v.x;
        const interList = v.axis === 'z' ? MAJOR_ROADS_Z : MAJOR_ROADS_X;
        for (const inter of interList) {
          if (Math.abs(pos - inter) < 2.2) {
            v.turnCooldown = 4.5;
            if (Math.random() < 0.32) {
              if (v.axis === 'z' && !BRIDGE_ZS.includes(inter) && Math.abs(v.x - getRiverCenterX(inter)) < 120) {
                break;
              }
              v.axis = v.axis === 'z' ? 'x' : 'z';
              v.dir = Math.random() < 0.5 ? 1 : -1;
              v.roadLine = inter;
            }
            break;
          }
        }
      }

      // Smooth yaw blend toward target lane heading (zero 1-frame 90°/180° snaps!)
      const targetYaw = v.axis === 'z' ? (v.dir > 0 ? 0 : Math.PI) : (v.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      const yawDiff = Math.atan2(Math.sin(targetYaw - v.yaw), Math.cos(targetYaw - v.yaw));
      v.yaw += yawDiff * Math.min(1, dt * 6.5);

      v.y = getGroundHeight(v.x, v.z, v.y + 0.8, null, true);
      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.y = v.yaw;
    }

    // Hard anti-merge pass: guarantee police cruisers NEVER overlap each other or civilian traffic
    const MIN_POLICE_SEP = 5.0;
    const MIN_VEH_SEP = 4.4;
    const policeList = [];
    for (let i = 0; i < this.activeCount; i++) {
      const v = this.vehicles[i];
      if (v.visible && v.isPolice) policeList.push(v);
    }
    for (let iter = 0; iter < 3; iter++) {
      for (let a = 0; a < policeList.length; a++) {
        const pa = policeList[a];
        for (let b = a + 1; b < policeList.length; b++) {
          const pb = policeList[b];
          let dx = pb.x - pa.x;
          let dz = pb.z - pa.z;
          let d = Math.hypot(dx, dz);
          if (d < MIN_POLICE_SEP) {
            if (d < 0.01) {
              const ang = (a * 1.9 + b * 2.4) % (Math.PI * 2);
              dx = Math.cos(ang);
              dz = Math.sin(ang);
              d = 1;
            }
            const push = (MIN_POLICE_SEP - d) * 0.5;
            const nx = dx / d;
            const nz = dz / d;
            pa.x -= nx * push;
            pa.z -= nz * push;
            pb.x += nx * push;
            pb.z += nz * push;
          }
        }
        if (pa.pursuingTarget) {
          for (let j = 0; j < this.activeCount; j++) {
            const o = this.vehicles[j];
            if (!o.visible || o.isPolice) continue;
            const dx = pa.x - o.x;
            const dz = pa.z - o.z;
            const d = Math.hypot(dx, dz);
            if (d < MIN_VEH_SEP) {
              const nx = d > 0.01 ? dx / d : 1;
              const nz = d > 0.01 ? dz / d : 0;
              const push = MIN_VEH_SEP - d;
              pa.x += nx * push;
              pa.z += nz * push;
            }
          }
        }
      }
    }
    for (let a = 0; a < policeList.length; a++) {
      const pa = policeList[a];
      pa.y = getGroundHeight(pa.x, pa.z, pa.y + 0.8, null, true);
      pa.mesh.position.set(pa.x, pa.y, pa.z);
    }

    // Clean-escape countdown: ALWAYS ticks down while you don't hit people, police, or cars!
    // Outrunning police (>115m away) drains the timer 1.6x faster.
    if (playerStars > 0) {
      const drainRate = policeCloseToPlayer ? 1.0 : 1.6;
      playerCar.physics.escapeTimer = Math.max(0, playerCar.physics.escapeTimer - dt * drainRate);
      if (playerCar.physics.escapeTimer <= 0) {
        playerCar.physics.wantedStars = 0;
        playerCar.physics.escapeTimer = 0;
        playerCar.physics.triggerCallout?.('ESCAPED! +500', '#22c55e', 500, false);
      }
    }

    playerCar.physics.policeChasingCount = chasingPlayerCount;
    this.activePursuitCount = pursuits;
    this.policeChasingPlayer = chasingPlayerCount > 0;
  }
}
