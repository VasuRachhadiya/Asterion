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

    // Grounded Contact Shadow Blob (looks crisp at 60 FPS even without shadow maps)
    const shadowGeo = new THREE.PlaneGeometry(2.65, 5.4);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false
    });
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.position.set(0, 0.055, 0);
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

    // Dual Tapered Headlight Ground Beams (left + right warm-white LED cones)
    const beamTex = createHeadlightBeamTexture();
    const beamGeo = new THREE.PlaneGeometry(4.4, 24);
    beamGeo.rotateX(-Math.PI / 2);
    this.beamMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.beamGroup = new THREE.Group();
    for (const bx of [-0.62, 0.62]) {
      const bm = new THREE.Mesh(beamGeo, this.beamMat);
      bm.position.set(bx, 0.085, 14.0);
      this.beamGroup.add(bm);
    }
    this.mesh.add(this.beamGroup);

    // Real Headlight SpotLight pair (physically-calibrated high candela for wet asphalt & buildings!)
    this.headlightGroup = new THREE.Group();
    this.headlightLeft = new THREE.SpotLight(0xfff4dc, 165, 88, Math.PI / 5.2, 0.68, 1.25);
    this.headlightLeft.position.set(-0.60, 0.56, 2.28);
    this.headlightLeft.target.position.set(-0.60, -0.3, 28);
    this.headlightGroup.add(this.headlightLeft);
    this.headlightGroup.add(this.headlightLeft.target);

    this.headlightRight = new THREE.SpotLight(0xfff4dc, 165, 88, Math.PI / 5.2, 0.68, 1.25);
    this.headlightRight.position.set(0.60, 0.56, 2.28);
    this.headlightRight.target.position.set(0.60, -0.3, 28);
    this.headlightGroup.add(this.headlightRight);
    this.headlightGroup.add(this.headlightRight.target);
    this.mesh.add(this.headlightGroup);

    // Crisp Headlight Lens Flares & Tail-Light Glow Halos (additive sprites)
    const hlGlowMat = new THREE.SpriteMaterial({
      map: createGlowSpriteTexture('rgba(255,252,240,0.95)', 'rgba(180,225,255,0.35)'),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    for (const hx of [-0.56, 0.56]) {
      const sp = new THREE.Sprite(hlGlowMat);
      sp.position.set(hx, 0.40, 2.28);
      sp.scale.set(0.85, 0.55, 1);
      this.visual.bodyGroup.add(sp);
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
      sp.position.set(tx, 0.58, -2.30);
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
      f.position.set(fx, 0.23, -2.32);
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

  setHeadlightsEnabled(enabled, intensity = 165) {
    const val = enabled ? intensity : 0;
    this.headlightLeft.intensity = val;
    this.headlightRight.intensity = val;
    this.beamGroup.visible = true;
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
