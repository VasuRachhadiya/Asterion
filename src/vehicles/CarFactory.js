import * as THREE from 'three';

// Shared geometry and material caches to minimize GPU memory & draw overhead
const sharedGeo = {};
const sharedMat = {};

function getSharedMat(key, factory) {
  if (!sharedMat[key]) {
    sharedMat[key] = factory();
  }
  return sharedMat[key];
}

function getSharedGeo(key, factory) {
  if (!sharedGeo[key]) {
    sharedGeo[key] = factory();
  }
  return sharedGeo[key];
}

/**
 * Creates a sculpted extruded side profile for the car body.
 * X in shape = Z (length, front is +Z), Y in shape = Y (height).
 * Extruded along X (width) and centered.
 */
function createBodyProfileGeometry(style) {
  const key = `body_profile_${style}`;
  return getSharedGeo(key, () => {
    const s = new THREE.Shape();
    if (style === 'gt') {
      // Long-hood Grand Tourer
      s.moveTo(-2.32, 0.22);
      s.lineTo(2.26, 0.19);
      s.lineTo(2.36, 0.36);
      s.lineTo(2.20, 0.56);
      s.lineTo(0.85, 0.68);
      s.lineTo(0.20, 1.08);
      s.lineTo(-1.05, 1.10);
      s.lineTo(-2.05, 0.72);
      s.lineTo(-2.34, 0.60);
      s.closePath();
    } else if (style === 'spectre') {
      // Smooth aerodynamic hyper-coupe
      s.moveTo(-2.26, 0.20);
      s.lineTo(2.22, 0.18);
      s.lineTo(2.32, 0.34);
      s.lineTo(2.00, 0.52);
      s.lineTo(0.92, 0.70);
      s.lineTo(0.15, 1.06);
      s.lineTo(-0.98, 1.04);
      s.lineTo(-2.12, 0.64);
      s.lineTo(-2.28, 0.48);
      s.closePath();
    } else if (style === 'drift') {
      // Compact aggressive street-tuner coupe
      s.moveTo(-2.16, 0.20);
      s.lineTo(2.14, 0.18);
      s.lineTo(2.22, 0.38);
      s.lineTo(1.92, 0.56);
      s.lineTo(0.75, 0.70);
      s.lineTo(0.12, 1.12);
      s.lineTo(-0.92, 1.12);
      s.lineTo(-1.82, 0.74);
      s.lineTo(-2.18, 0.68);
      s.closePath();
    } else {
      // 'apex' — Asterion Apex flagship low-wide mid-engine wedge
      s.moveTo(-2.24, 0.19);
      s.lineTo(2.20, 0.16);
      s.lineTo(2.28, 0.30);
      s.lineTo(1.88, 0.48);
      s.lineTo(0.78, 0.62);
      s.lineTo(0.08, 1.04);
      s.lineTo(-0.96, 1.04);
      s.lineTo(-2.08, 0.66);
      s.lineTo(-2.26, 0.54);
      s.closePath();
    }

    const width = style === 'gt' ? 1.88 : style === 'drift' ? 1.84 : 1.86;
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
      curveSegments: 8
    });
    // Rotate so shape X -> +Z (front), shape Y -> +Y (up), extrude depth -> X (width)
    geo.rotateY(-Math.PI / 2);
    geo.translate(width / 2, 0, 0);
    geo.computeVertexNormals();
    return geo;
  });
}

function createWheelAssembly(rimMat, tireMat, caliperMat, isLeft) {
  const wheelGroup = new THREE.Group();

  const tireGeo = getSharedGeo('wheel_tire', () => {
    const g = new THREE.CylinderGeometry(0.34, 0.34, 0.27, 24);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  const rimGeo = getSharedGeo('wheel_rim', () => {
    const g = new THREE.CylinderGeometry(0.23, 0.23, 0.28, 16);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheelGroup.add(rim);

  // 5-spoke star detail on outer face
  const spokeGeo = getSharedGeo('wheel_spoke', () => new THREE.BoxGeometry(0.03, 0.40, 0.045));
  const xOffset = isLeft ? -0.135 : 0.135;
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.position.x = xOffset;
    spoke.rotation.x = (i * Math.PI) / 5;
    wheelGroup.add(spoke);
  }

  // Brake disc & caliper (non-rotating visually or inside rim)
  const discGeo = getSharedGeo('brake_disc', () => {
    const g = new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const disc = new THREE.Mesh(discGeo, caliperMat);
  wheelGroup.add(disc);

  return wheelGroup;
}

export class CarFactory {
  /**
   * Builds a complete procedural 3D sports car with steerable front wheels,
   * rotating wheels, interior cockpit, lights, mirrors, bumpers, and spoiler.
   */
  static createCar(spec, paintHex = spec.defaultColor) {
    const root = new THREE.Group();
    root.name = `car_${spec.id}`;

    // Body suspension group (pitches/rolls independently of wheels)
    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'bodyGroup';
    root.add(bodyGroup);

    const paintMat = new THREE.MeshStandardMaterial({
      color: paintHex,
      metalness: 0.78,
      roughness: 0.22
    });

    const carbonMat = getSharedMat('carbon', () => new THREE.MeshStandardMaterial({
      color: 0x15181e,
      metalness: 0.3,
      roughness: 0.55
    }));

    const glassMat = getSharedMat('car_glass', () => new THREE.MeshStandardMaterial({
      color: 0x0b1622,
      metalness: 0.2,
      roughness: 0.08,
      transparent: true,
      opacity: 0.58
    }));

    const interiorMat = getSharedMat('interior', () => new THREE.MeshStandardMaterial({
      color: 0x1d2028,
      metalness: 0.1,
      roughness: 0.8
    }));

    const seatAccentMat = getSharedMat('seat_accent', () => new THREE.MeshStandardMaterial({
      color: 0x2b303c,
      metalness: 0.15,
      roughness: 0.75
    }));

    const tireMat = getSharedMat('tire', () => new THREE.MeshStandardMaterial({
      color: 0x141518,
      metalness: 0.05,
      roughness: 0.88
    }));

    const rimMat = getSharedMat('rim', () => new THREE.MeshStandardMaterial({
      color: 0xcbd2dc,
      metalness: 0.92,
      roughness: 0.22
    }));

    const caliperMat = getSharedMat('caliper', () => new THREE.MeshStandardMaterial({
      color: 0xd92b3a,
      metalness: 0.5,
      roughness: 0.4
    }));

    const headlightMat = getSharedMat('headlight', () => new THREE.MeshStandardMaterial({
      color: 0xeaf6ff,
      emissive: 0xdcf2ff,
      emissiveIntensity: 3.2,
      roughness: 0.1
    }));

    const taillightMat = new THREE.MeshStandardMaterial({
      color: 0xff1e38,
      emissive: 0xff112b,
      emissiveIntensity: 2.5,
      roughness: 0.2
    });

    const dashGlowMat = getSharedMat('dash_glow', () => new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00c8ff,
      emissiveIntensity: 2.0
    }));

    // 1. Main Sculpted Body
    const bodyMesh = new THREE.Mesh(createBodyProfileGeometry(spec.style), paintMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyGroup.add(bodyMesh);

    // 2. Side Skirts & Widebody Fender Flares
    const skirtGeo = getSharedGeo('side_skirt', () => new THREE.BoxGeometry(2.04, 0.09, 2.75));
    const skirt = new THREE.Mesh(skirtGeo, carbonMat);
    skirt.position.set(0, 0.20, 0);
    bodyGroup.add(skirt);

    if (spec.style === 'drift' || spec.style === 'apex') {
      const flareGeo = getSharedGeo('fender_flare', () => new THREE.BoxGeometry(2.08, 0.22, 0.84));
      const frontFlare = new THREE.Mesh(flareGeo, paintMat);
      frontFlare.position.set(0, 0.36, 1.38);
      bodyGroup.add(frontFlare);
      const rearFlare = new THREE.Mesh(flareGeo, paintMat);
      rearFlare.position.set(0, 0.38, -1.38);
      bodyGroup.add(rearFlare);
    }

    // 3. Front & Rear Bumpers + Splitter + Diffuser
    const frontSplitterGeo = getSharedGeo('front_splitter', () => new THREE.BoxGeometry(2.02, 0.06, 0.38));
    const frontSplitter = new THREE.Mesh(frontSplitterGeo, carbonMat);
    frontSplitter.position.set(0, 0.16, 2.18);
    bodyGroup.add(frontSplitter);

    const grilleGeo = getSharedGeo('front_grille', () => new THREE.BoxGeometry(1.32, 0.16, 0.08));
    const grille = new THREE.Mesh(grilleGeo, carbonMat);
    grille.position.set(0, 0.28, 2.27);
    bodyGroup.add(grille);

    const rearBumperGeo = getSharedGeo('rear_bumper', () => new THREE.BoxGeometry(1.94, 0.22, 0.16));
    const rearBumper = new THREE.Mesh(rearBumperGeo, carbonMat);
    rearBumper.position.set(0, 0.24, -2.24);
    bodyGroup.add(rearBumper);

    // Dual Exhaust Tips
    const exhaustGeo = getSharedGeo('exhaust', () => {
      const g = new THREE.CylinderGeometry(0.055, 0.055, 0.16, 12);
      g.rotateX(Math.PI / 2);
      return g;
    });
    for (const ex of [-0.52, -0.38, 0.38, 0.52]) {
      const pipe = new THREE.Mesh(exhaustGeo, rimMat);
      pipe.position.set(ex, 0.21, -2.29);
      bodyGroup.add(pipe);
    }

    // 4. Windshield, Rear Window & Side Windows
    const windshieldGeo = getSharedGeo('windshield', () => new THREE.BoxGeometry(1.56, 0.03, 0.92));
    const windshield = new THREE.Mesh(windshieldGeo, glassMat);
    windshield.position.set(0, 0.85, 0.44);
    windshield.rotation.x = 0.56;
    bodyGroup.add(windshield);

    const rearGlassGeo = getSharedGeo('rear_glass', () => new THREE.BoxGeometry(1.48, 0.03, 0.95));
    const rearGlass = new THREE.Mesh(rearGlassGeo, glassMat);
    rearGlass.position.set(0, 0.88, -1.28);
    rearGlass.rotation.x = -0.38;
    bodyGroup.add(rearGlass);

    const sideWinGeo = getSharedGeo('side_win', () => new THREE.BoxGeometry(0.03, 0.30, 1.40));
    for (const sx of [-0.88, 0.88]) {
      const sw = new THREE.Mesh(sideWinGeo, glassMat);
      sw.position.set(sx, 0.84, -0.36);
      bodyGroup.add(sw);
    }

    // 5. Door Seams & Handles
    const doorSeamGeo = getSharedGeo('door_seam', () => new THREE.BoxGeometry(1.98, 0.34, 0.02));
    const seamFront = new THREE.Mesh(doorSeamGeo, carbonMat);
    seamFront.position.set(0, 0.46, 0.52);
    bodyGroup.add(seamFront);
    const seamRear = new THREE.Mesh(doorSeamGeo, carbonMat);
    seamRear.position.set(0, 0.46, -0.78);
    bodyGroup.add(seamRear);

    const handleGeo = getSharedGeo('door_handle', () => new THREE.BoxGeometry(0.04, 0.04, 0.18));
    for (const hx of [-0.99, 0.99]) {
      const h = new THREE.Mesh(handleGeo, carbonMat);
      h.position.set(hx, 0.58, -0.52);
      bodyGroup.add(h);
    }

    // 6. Side Mirrors
    const mirrorStemGeo = getSharedGeo('mirror_stem', () => new THREE.BoxGeometry(0.14, 0.04, 0.06));
    const mirrorCapGeo = getSharedGeo('mirror_cap', () => new THREE.BoxGeometry(0.18, 0.08, 0.12));
    for (const side of [-1, 1]) {
      const stem = new THREE.Mesh(mirrorStemGeo, carbonMat);
      stem.position.set(side * 0.98, 0.68, 0.48);
      bodyGroup.add(stem);
      const cap = new THREE.Mesh(mirrorCapGeo, paintMat);
      cap.position.set(side * 1.07, 0.70, 0.45);
      bodyGroup.add(cap);
    }

    // 7. Spoiler (tailored per car style)
    if (spec.style === 'gt') {
      // Sleek ducktail lip
      const duckGeo = getSharedGeo('spoiler_duck', () => new THREE.BoxGeometry(1.86, 0.10, 0.24));
      const duck = new THREE.Mesh(duckGeo, paintMat);
      duck.position.set(0, 0.76, -2.14);
      duck.rotation.x = 0.25;
      bodyGroup.add(duck);
    } else {
      const wingH = spec.style === 'drift' ? 0.36 : 0.24;
      const wingBladeGeo = getSharedGeo('spoiler_blade', () => new THREE.BoxGeometry(1.94, 0.05, 0.28));
      const blade = new THREE.Mesh(wingBladeGeo, carbonMat);
      blade.position.set(0, 0.72 + wingH, -2.02);
      blade.rotation.x = 0.14;
      blade.castShadow = true;
      bodyGroup.add(blade);

      const pylonGeo = getSharedGeo(`spoiler_pylon_${spec.style}`, () => new THREE.BoxGeometry(0.04, wingH, 0.16));
      for (const px of [-0.54, 0.54]) {
        const pylon = new THREE.Mesh(pylonGeo, carbonMat);
        pylon.position.set(px, 0.72 + wingH / 2, -2.02);
        bodyGroup.add(pylon);
      }
      // Endplates
      const endplateGeo = getSharedGeo('spoiler_endplate', () => new THREE.BoxGeometry(0.03, 0.16, 0.32));
      for (const px of [-0.97, 0.97]) {
        const ep = new THREE.Mesh(endplateGeo, paintMat);
        ep.position.set(px, 0.72 + wingH, -2.02);
        bodyGroup.add(ep);
      }
    }

    // 8. Interior Cockpit (Dashboard, Digital Cluster, Steering Wheel, Driver & Passenger Seats)
    const dashGeo = getSharedGeo('dashboard', () => new THREE.BoxGeometry(1.48, 0.22, 0.38));
    const dash = new THREE.Mesh(dashGeo, interiorMat);
    dash.position.set(0, 0.62, 0.38);
    bodyGroup.add(dash);

    const clusterGeo = getSharedGeo('dash_cluster', () => new THREE.BoxGeometry(0.36, 0.10, 0.04));
    const cluster = new THREE.Mesh(clusterGeo, dashGlowMat);
    cluster.position.set(-0.36, 0.72, 0.30);
    cluster.rotation.x = -0.25;
    bodyGroup.add(cluster);

    // Steering wheel (rotatable!)
    const steeringWheelGroup = new THREE.Group();
    steeringWheelGroup.position.set(-0.36, 0.71, 0.16);
    steeringWheelGroup.rotation.x = -0.35;
    const swRimGeo = getSharedGeo('sw_rim', () => new THREE.TorusGeometry(0.14, 0.02, 8, 20));
    const swRim = new THREE.Mesh(swRimGeo, carbonMat);
    steeringWheelGroup.add(swRim);
    const swSpokeGeo = getSharedGeo('sw_spoke', () => new THREE.BoxGeometry(0.24, 0.03, 0.02));
    const swSpoke = new THREE.Mesh(swSpokeGeo, rimMat);
    steeringWheelGroup.add(swSpoke);
    bodyGroup.add(steeringWheelGroup);

    // Driver & Passenger Bucket Seats
    const seatBaseGeo = getSharedGeo('seat_base', () => new THREE.BoxGeometry(0.46, 0.12, 0.48));
    const seatBackGeo = getSharedGeo('seat_back', () => new THREE.BoxGeometry(0.44, 0.56, 0.12));
    for (const sx of [-0.36, 0.36]) {
      const base = new THREE.Mesh(seatBaseGeo, seatAccentMat);
      base.position.set(sx, 0.36, -0.26);
      bodyGroup.add(base);
      const back = new THREE.Mesh(seatBackGeo, seatAccentMat);
      back.position.set(sx, 0.64, -0.48);
      back.rotation.x = -0.20;
      bodyGroup.add(back);
    }

    // 9. Headlights & Tail Lights
    const hlGeo = getSharedGeo('headlight_geo', () => new THREE.BoxGeometry(0.40, 0.07, 0.10));
    for (const hx of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(hlGeo, headlightMat);
      hl.position.set(hx, 0.40, 2.24);
      bodyGroup.add(hl);
    }

    const tlGeo = getSharedGeo('taillight_geo', () => new THREE.BoxGeometry(1.74, 0.07, 0.08));
    const tailBar = new THREE.Mesh(tlGeo, taillightMat);
    tailBar.position.set(0, 0.55, -2.23);
    bodyGroup.add(tailBar);

    // 10. Four Functional Wheels (Front steering knuckles + rotating wheels)
    const wheelRadius = 0.34;
    const frontZ = spec.style === 'gt' ? 1.46 : 1.38;
    const rearZ = -1.36;
    const trackX = 0.96;

    const wheelNodes = {
      flSteer: new THREE.Group(),
      frSteer: new THREE.Group(),
      flSpin: createWheelAssembly(rimMat, tireMat, caliperMat, true),
      frSpin: createWheelAssembly(rimMat, tireMat, caliperMat, false),
      rlSpin: createWheelAssembly(rimMat, tireMat, caliperMat, true),
      rrSpin: createWheelAssembly(rimMat, tireMat, caliperMat, false)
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

  /**
   * Computes approximate total triangle count of an Object3D hierarchy.
   */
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
