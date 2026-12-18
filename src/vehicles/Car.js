import * as THREE from 'three';
import { CarFactory } from './CarFactory.js';
import { VehiclePhysics } from './VehiclePhysics.js';

export class Car {
  constructor(spec, paintHex) {
    this.spec = spec;
    this.paintHex = paintHex ?? spec.defaultColor;
    this.visual = CarFactory.createCar(spec, this.paintHex);
    this.mesh = this.visual.root;
    this.physics = new VehiclePhysics(spec);
    this.triangleCount = CarFactory.countTriangles(this.mesh);

    // Headlights SpotLight pair
    this.headlightGroup = new THREE.Group();
    this.headlightLeft = new THREE.SpotLight(0xdff4ff, 0, 60, Math.PI / 5, 0.5, 1.4);
    this.headlightLeft.position.set(-0.65, 0.52, 2.25);
    this.headlightLeft.target.position.set(-0.65, 0.0, 22);
    this.headlightGroup.add(this.headlightLeft);
    this.headlightGroup.add(this.headlightLeft.target);

    this.headlightRight = new THREE.SpotLight(0xdff4ff, 0, 60, Math.PI / 5, 0.5, 1.4);
    this.headlightRight.position.set(0.65, 0.52, 2.25);
    this.headlightRight.target.position.set(0.65, 0.0, 22);
    this.headlightGroup.add(this.headlightRight);
    this.headlightGroup.add(this.headlightRight.target);
    this.mesh.add(this.headlightGroup);

    // Nitro Exhaust Flames
    const flameGeo = new THREE.ConeGeometry(0.11, 0.75, 8);
    flameGeo.rotateX(-Math.PI / 2);
    flameGeo.translate(0, 0, -0.38);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.85
    });
    this.nitroFlames = [];
    for (const fx of [-0.45, 0.45]) {
      const f = new THREE.Mesh(flameGeo, flameMat);
      f.position.set(fx, 0.21, -2.35);
      f.visible = false;
      this.visual.bodyGroup.add(f);
      this.nitroFlames.push(f);
    }

    // Subtle Underbody Neon Strip
    const underGeo = new THREE.PlaneGeometry(1.75, 3.6);
    underGeo.rotateX(-Math.PI / 2);
    const underMat = new THREE.MeshBasicMaterial({
      color: 0x00d8ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false
    });
    this.underglow = new THREE.Mesh(underGeo, underMat);
    this.underglow.position.set(0, 0.06, 0);
    this.mesh.add(this.underglow);

    // Lightweight Rear Wheel Rain Spray / Drift Smoke (60 pooled particles)
    this.sprayCount = 60;
    this.sprayCursor = 0;
    this.sprayPos = new Float32Array(this.sprayCount * 3);
    this.sprayVel = new Float32Array(this.sprayCount * 3);
    this.sprayLife = new Float32Array(this.sprayCount);
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(this.sprayPos, 3));
    const sprayMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.55,
      transparent: true,
      opacity: 0.36,
      depthWrite: false
    });
    this.sprayPoints = new THREE.Points(sprayGeo, sprayMat);
    this.sprayPoints.frustumCulled = false;
  }

  setPaintColor(hex) {
    this.paintHex = hex;
    this.visual.paintMat.color.setHex(hex);
  }

  setHeadlightsEnabled(enabled, intensity = 20) {
    const val = enabled ? intensity : 0;
    this.headlightLeft.intensity = val;
    this.headlightRight.intensity = val;
  }

  syncVisuals() {
    const p = this.physics;
    this.mesh.position.set(p.x, p.y, p.z);
    this.mesh.rotation.set(0, p.heading, 0);

    this.visual.bodyGroup.rotation.x = p.pitch;
    this.visual.bodyGroup.rotation.z = p.roll;
    this.visual.bodyGroup.position.y = p.heave;

    this.visual.wheelNodes.flSteer.rotation.y = p.steerAngle;
    this.visual.wheelNodes.frSteer.rotation.y = p.steerAngle;
    this.visual.steeringWheelGroup.rotation.z = -p.steerAngle * 2.4;

    this.visual.wheelNodes.flSpin.rotation.x = p.wheelSpin;
    this.visual.wheelNodes.frSpin.rotation.x = p.wheelSpin;
    this.visual.wheelNodes.rlSpin.rotation.x = p.wheelSpin;
    this.visual.wheelNodes.rrSpin.rotation.x = p.wheelSpin;

    this.visual.taillightMat.emissiveIntensity = p.isBraking ? 6.5 : 2.2;

    // Nitro exhaust flames
    const flicker = 0.8 + Math.random() * 0.55;
    for (const f of this.nitroFlames) {
      f.visible = p.isBoosting;
      if (p.isBoosting) {
        f.scale.set(1, 1, flicker);
      }
    }
  }

  updateSpray(dt) {
    const p = this.physics;
    const emit = p.isDrifting || p.speedKmh > 65;
    const sinH = Math.sin(p.heading);
    const cosH = Math.cos(p.heading);
    const rightX = -cosH;
    const rightZ = sinH;

    if (emit) {
      for (const side of [-0.95, 0.95]) {
        const i = this.sprayCursor;
        this.sprayCursor = (this.sprayCursor + 1) % this.sprayCount;
        this.sprayPos[i * 3] = p.x - sinH * 1.45 + rightX * side + (Math.random() - 0.5) * 0.2;
        this.sprayPos[i * 3 + 1] = p.y + 0.16 + Math.random() * 0.15;
        this.sprayPos[i * 3 + 2] = p.z - cosH * 1.45 + rightZ * side + (Math.random() - 0.5) * 0.2;
        this.sprayVel[i * 3] = -p.vx * 0.15 + (Math.random() - 0.5) * 1.2;
        this.sprayVel[i * 3 + 1] = 1.2 + Math.random() * 1.4;
        this.sprayVel[i * 3 + 2] = -p.vz * 0.15 + (Math.random() - 0.5) * 1.2;
        this.sprayLife[i] = p.isDrifting ? 0.55 : 0.35;
      }
    }

    for (let i = 0; i < this.sprayCount; i++) {
      if (this.sprayLife[i] > 0) {
        this.sprayLife[i] -= dt;
        this.sprayPos[i * 3] += this.sprayVel[i * 3] * dt;
        this.sprayPos[i * 3 + 1] += this.sprayVel[i * 3 + 1] * dt;
        this.sprayPos[i * 3 + 2] += this.sprayVel[i * 3 + 2] * dt;
      } else {
        this.sprayPos[i * 3 + 1] = -999;
      }
    }
    this.sprayPoints.geometry.attributes.position.needsUpdate = true;
  }
}
