import * as THREE from 'three';
import { CarFactory } from './CarFactory.js';
import { VehiclePhysics } from './VehiclePhysics.js';

function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 64, 6, 32, 64, 58);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  return new THREE.CanvasTexture(c);
}

function createHeadlightBeamTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, 'rgba(255, 248, 228, 0.56)');
  g.addColorStop(0.32, 'rgba(220, 240, 255, 0.24)');
  g.addColorStop(0.75, 'rgba(170, 215, 255, 0.06)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(46, 256);
  ctx.lineTo(82, 256);
  ctx.lineTo(126, 0);
  ctx.lineTo(2, 0);
  ctx.closePath();
  ctx.fill();
  return new THREE.CanvasTexture(c);
}

function createGlowSpriteTexture(innerRgba, outerRgba) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.38, outerRgba);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Car {
  constructor(spec, paintHex) {
    this.spec = spec;
    this.paintHex = paintHex ?? spec.defaultColor;
    this.visual = CarFactory.createCar(spec, this.paintHex);
    this.mesh = this.visual.root;
    this.physics = new VehiclePhysics(spec);
    this.triangleCount = CarFactory.countTriangles(this.mesh);
    this.backfireTimer = 0;

    // Removed wide protruding rear shadow plane; tight subtle under-chassis shadow only
    const shadowGeo = new THREE.PlaneGeometry(2.05, 4.35);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.position.set(0, 0.045, 0);
    this.mesh.add(this.contactShadow);

    // Subtle Underbody Neon Glow (tints with Overdrive!)
    const underGeo = new THREE.PlaneGeometry(1.85, 3.85);
    underGeo.rotateX(-Math.PI / 2);
    this.underMat = new THREE.MeshBasicMaterial({
      color: spec.style === 'drift' ? 0xff8c00 : spec.style === 'gt' ? 0xff1e56 : 0x00d8ff,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.underglow = new THREE.Mesh(underGeo, this.underMat);
    this.underglow.position.set(0, 0.06, 0);
    this.mesh.add(this.underglow);

    // Realistic 3D Volumetric Headlight Beam Cones pointing FORWARD (+Z)!
    // CRITICAL FIX: ConeGeometry apex is at +Y, base at -Y -> rotateX(-PI/2) aims base to +Z forward!
    const volGeo = new THREE.ConeGeometry(3.2, 26, 16, 1, true);
    volGeo.translate(0, -13, 0);
    volGeo.rotateX(-Math.PI / 2);
    this.volBeamUniforms = {
      uColor: { value: new THREE.Color(0xfff4dc) },
      uOpacity: { value: 0.16 }
    };
    this.volBeamMat = new THREE.ShaderMaterial({
      uniforms: this.volBeamUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vNormalV = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          // Soft axial fade from lens (vUv.y = 1) down to beam end (vUv.y = 0)
          float along = pow(clamp(vUv.y, 0.0, 1.0), 1.65);
          // Soft Fresnel edge fade so cone edges never look hard/polygonal!
          float fres = pow(abs(dot(normalize(vNormalV), normalize(vViewPos))), 1.5);
          float alpha = along * fres * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `
    });
    const isSUV = spec.style === 'suv';
    const hlY = isSUV ? 0.68 : 0.42;
    const hlZ = isSUV ? 2.38 : 2.30;
    const tlY = isSUV ? 0.90 : 0.58;
    const tlZ = isSUV ? -2.42 : -2.30;
    this.beamGroup = new THREE.Group();
    for (const bx of [-0.56, 0.56]) {
      const cone = new THREE.Mesh(volGeo, this.volBeamMat);
      cone.position.set(bx, hlY, hlZ);
      cone.rotation.x = isSUV ? 0.065 : 0.045;
      this.beamGroup.add(cone);
    }
    this.visual.bodyGroup.add(this.beamGroup);

    // Dual Ground-Lit Road Projection (soft overlapping elliptical pools — NOT flat sharp rectangles)
    const poolTex = createGlowSpriteTexture('rgba(255,248,224,0.52)', 'rgba(200,230,255,0.14)');
    const poolGeo = new THREE.PlaneGeometry(8.5, 28);
    poolGeo.rotateX(-Math.PI / 2);
    this.roadPoolMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.roadPool = new THREE.Mesh(poolGeo, this.roadPoolMat);
    this.roadPool.position.set(0, 0.085, 16.5);
    this.mesh.add(this.roadPool);

    // Real High-Power Headlight SpotLight Pair (illuminates roads, traffic, walls & people ahead!)
    this.headlightMode = 'low'; // 'low' | 'high' | 'off'
    this.headlightGroup = new THREE.Group();
    this.headlightLeft = new THREE.SpotLight(0xfff5e0, 260, 105, Math.PI / 5.4, 0.65, 1.05);
    this.headlightLeft.position.set(-0.56, 0.54, 2.36);
    this.headlightLeft.target.position.set(-0.45, -0.35, 42);
    this.headlightGroup.add(this.headlightLeft);
    this.headlightGroup.add(this.headlightLeft.target);

    this.headlightRight = new THREE.SpotLight(0xfff5e0, 260, 105, Math.PI / 5.4, 0.65, 1.05);
    this.headlightRight.position.set(0.56, 0.54, 2.36);
    this.headlightRight.target.position.set(0.45, -0.35, 42);
    this.headlightGroup.add(this.headlightRight);
    this.headlightGroup.add(this.headlightRight.target);
    this.visual.bodyGroup.add(this.headlightGroup);

    // Crisp Dual Headlight Lens Flares & Tail-Light Glow Halos
    const hlGlowMat = new THREE.SpriteMaterial({
      map: createGlowSpriteTexture('rgba(255,254,244,1.0)', 'rgba(185,228,255,0.42)'),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.headlightFlares = [];
    for (const hx of [-0.56, 0.56]) {
      const sp = new THREE.Sprite(hlGlowMat);
      sp.position.set(hx, hlY, hlZ + 0.02);
      sp.scale.set(0.95, 0.55, 1);
      this.visual.bodyGroup.add(sp);
      this.headlightFlares.push(sp);
    }

    this.tailGlowMat = new THREE.SpriteMaterial({
      map: createGlowSpriteTexture('rgba(255,40,70,0.95)', 'rgba(255,0,40,0.32)'),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.tailGlows = [];
    for (const tx of [-0.56, 0.56]) {
      const sp = new THREE.Sprite(this.tailGlowMat);
      sp.position.set(tx, tlY, tlZ);
      sp.scale.set(1.25, 0.62, 1);
      this.visual.bodyGroup.add(sp);
      this.tailGlows.push(sp);
    }

    // Twin Nitro / Shift-Backfire Exhaust Flames
    const flameGeo = new THREE.ConeGeometry(0.12, 0.92, 8);
    flameGeo.rotateX(-Math.PI / 2);
    flameGeo.translate(0, 0, -0.46);
    this.flameMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending
    });
    this.nitroFlames = [];
    for (const fx of [-0.43, 0.43]) {
      const f = new THREE.Mesh(flameGeo, this.flameMat);
      f.position.set(fx, isSUV ? 0.32 : 0.23, isSUV ? -2.44 : -2.32);
      f.visible = false;
      this.visual.bodyGroup.add(f);
      this.nitroFlames.push(f);
    }

    // Crisp White Reverse Lights
    this.revMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const revGeo = new THREE.BoxGeometry(0.26, 0.04, 0.05);
    this.revLights = [];
    for (const rx of [-0.62, 0.62]) {
      const rl = new THREE.Mesh(revGeo, this.revMat);
      rl.position.set(rx, 0.50, -2.26);
      rl.visible = false;
      this.visual.bodyGroup.add(rl);
      this.revLights.push(rl);
    }
  }

  setPaintColor(hex) {
    this.paintHex = hex;
    this.visual.paintMat.color.setHex(hex);
  }

  setHeadlightMode(mode = 'low') {
    this.headlightMode = mode;
    const isOff = mode === 'off';
    const isHigh = mode === 'high';

    this.beamGroup.visible = !isOff;
    this.roadPool.visible = !isOff;
    for (const sp of this.headlightFlares) sp.visible = !isOff;

    if (isOff) {
      this.headlightLeft.intensity = 0;
      this.headlightRight.intensity = 0;
      return;
    }

    const intensity = isHigh ? 420 : 255;
    const dist = isHigh ? 140 : 105;
    const angle = isHigh ? Math.PI / 4.2 : Math.PI / 5.4;
    const targetY = isHigh ? 0.65 : -0.35;
    const targetZ = isHigh ? 72 : 42;

    this.headlightLeft.intensity = intensity;
    this.headlightRight.intensity = intensity;
    this.headlightLeft.distance = dist;
    this.headlightRight.distance = dist;
    this.headlightLeft.angle = angle;
    this.headlightRight.angle = angle;
    this.headlightLeft.target.position.set(-0.45, targetY, targetZ);
    this.headlightRight.target.position.set(0.45, targetY, targetZ);

    this.volBeamUniforms.uOpacity.value = isHigh ? 0.24 : 0.14;
    this.beamGroup.scale.set(isHigh ? 1.28 : 1.0, isHigh ? 1.22 : 1.0, isHigh ? 1.45 : 1.0);
    this.roadPool.scale.set(isHigh ? 1.35 : 1.0, isHigh ? 1.45 : 1.0, 1);
    this.roadPool.position.z = isHigh ? 22.0 : 16.0;
    this.roadPoolMat.opacity = isHigh ? 0.95 : 0.72;
    const fScale = isHigh ? 1.35 : 0.95;
    for (const sp of this.headlightFlares) sp.scale.set(fScale, fScale * 0.56, 1);
  }

  cycleHeadlightMode() {
    const order = ['low', 'high', 'off'];
    const next = order[(order.indexOf(this.headlightMode) + 1) % order.length];
    this.setHeadlightMode(next);
    return next;
  }

  setHeadlightsEnabled(enabled) {
    if (!enabled) {
      this.headlightLeft.intensity = 0;
      this.headlightRight.intensity = 0;
      // Keep crisp volumetric cones + soft road pool even on Low preset!
      this.beamGroup.visible = this.headlightMode !== 'off';
      this.roadPool.visible = this.headlightMode !== 'off';
      return;
    }
    this.setHeadlightMode(this.headlightMode === 'off' ? 'low' : this.headlightMode);
  }

  syncVisuals(dt = 0.016) {
    const p = this.physics;
    this.mesh.position.set(p.x, p.y, p.z);
    this.mesh.rotation.set(0, p.heading, 0);

    this.visual.bodyGroup.rotation.x = p.pitch;
    this.visual.bodyGroup.rotation.z = p.roll;
    this.visual.bodyGroup.position.y = p.heave;

    const visualSteer = p.isDrifting
      ? p.steerAngle * 0.65 - Math.max(-0.45, Math.min(0.45, p.driftAngle * 0.55))
      : p.steerAngle;
    this.visual.wheelNodes.flSteer.rotation.y = visualSteer;
    this.visual.wheelNodes.frSteer.rotation.y = visualSteer;
    this.visual.steeringWheelGroup.rotation.z = -visualSteer * 2.4;

    this.visual.wheelNodes.flSpin.rotation.x = p.wheelSpin;
    this.visual.wheelNodes.frSpin.rotation.x = p.wheelSpin;
    this.visual.wheelNodes.rlSpin.rotation.x = p.wheelSpin;
    this.visual.wheelNodes.rrSpin.rotation.x = p.wheelSpin;

    this.visual.taillightMat.emissiveIntensity = p.isBraking ? 8.5 : 3.2;
    const tgScale = p.isBraking ? 1.85 : 1.15;
    for (const sp of this.tailGlows) {
      sp.scale.set(tgScale, tgScale * 0.48, 1);
    }

    for (const rl of this.revLights) rl.visible = p.isReversing;

    if (p.justShifted && this.spec.style !== 'spectre') {
      this.backfireTimer = 0.085;
    }
    if (this.backfireTimer > 0) this.backfireTimer = Math.max(0, this.backfireTimer - dt);

    const showFlame = p.isBoosting || this.backfireTimer > 0;
    if (showFlame) {
      this.flameMat.color.setHex(
        this.backfireTimer > 0 && !p.isBoosting ? 0xff7b29 : p.isOverdrive ? 0xd946ef : 0x00f0ff
      );
      const flicker = 0.8 + Math.random() * 0.65;
      const scaleLen = p.isOverdrive ? 1.45 * flicker : p.isBoosting ? 1.05 * flicker : 0.65;
      for (const f of this.nitroFlames) {
        f.visible = true;
        f.scale.set(1, 1, scaleLen);
      }
    } else {
      for (const f of this.nitroFlames) f.visible = false;
    }

    // Pulse contact shadow softer when airborne
    this.contactShadow.visible = !p.isAirborne || p.y < 3.5;
  }
}
