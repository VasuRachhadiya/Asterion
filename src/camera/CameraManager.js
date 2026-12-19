import * as THREE from 'three';

export const CAMERA_MODES = [
  { id: 'chase', label: 'Chase' },
  { id: 'far', label: 'Chase Far' },
  { id: 'hood', label: 'Hood' },
  { id: 'cockpit', label: 'Cockpit' },
  { id: 'cinematic', label: 'Cinematic' }
];

const TOUR_WAYPOINTS = [
  new THREE.Vector3(0, 18, -320),     // Midtown Skyscrapers
  new THREE.Vector3(-40, 20, -100),   // Midtown Suspension Bridge
  new THREE.Vector3(100, 26, 130),    // Asterion Amusement Park (Ferris Wheel + Carousel)
  new THREE.Vector3(-340, 18, -100),  // West Harbor & Industrial
  new THREE.Vector3(-120, 18, 300),   // South Bridge
  new THREE.Vector3(240, 18, 300),    // Brooklyn Heights
  new THREE.Vector3(400, 24, 100),    // Central Park & Waterfall Lake
  new THREE.Vector3(300, 24, -140),   // Shopping Mall & Midtown East
  new THREE.Vector3(620, 18, -100)    // Grand Railway Station
];

export class CameraManager {
  constructor(camera) {
    this.camera = camera;
    this.modeIndex = 0;
    this.tourActive = false;
    this.tourTime = 0;
    this.tourCurve = new THREE.CatmullRomCurve3(TOUR_WAYPOINTS, true);
    this.lookBack = false;

    this.currentPos = new THREE.Vector3(0, 4, -10);
    this.currentLook = new THREE.Vector3(0, 1, 0);
    this.currentRoll = 0;
    this.shakeAmt = 0;
    this._tmpPos = new THREE.Vector3();
    this._tmpLook = new THREE.Vector3();
  }

  getModeLabel() {
    if (this.tourActive) return 'Cinematic Tour';
    return CAMERA_MODES[this.modeIndex].label;
  }

  cycleMode() {
    this.tourActive = false;
    this.modeIndex = (this.modeIndex + 1) % CAMERA_MODES.length;
    return CAMERA_MODES[this.modeIndex];
  }

  toggleTour() {
    this.tourActive = !this.tourActive;
    return this.tourActive;
  }

  snapToCar(car) {
    const p = car.physics;
    const sinH = Math.sin(p.heading);
    const cosH = Math.cos(p.heading);
    this.currentPos.set(p.x - sinH * 6.8, p.y + 2.3, p.z - cosH * 6.8);
    this.currentLook.set(p.x + sinH * 7, p.y + 1.0, p.z + cosH * 7);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  update(dt, time, car) {
    if (this.tourActive) {
      this.tourTime = (this.tourTime + dt * 0.022) % 1;
      const nextT = (this.tourTime + 0.022) % 1;
      this.tourCurve.getPointAt(this.tourTime, this._tmpPos);
      this.tourCurve.getPointAt(nextT, this._tmpLook);
      this._tmpLook.y = Math.max(2, this._tmpLook.y - 4.5);

      this.currentPos.lerp(this._tmpPos, Math.min(1, dt * 3));
      this.currentLook.lerp(this._tmpLook, Math.min(1, dt * 3));
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
      this.camera.fov += (56 - this.camera.fov) * Math.min(1, dt * 4);
      this.camera.updateProjectionMatrix();
      return;
    }

    const p = car.physics;
    const sinH = Math.sin(p.heading);
    const cosH = Math.cos(p.heading);
    const rightX = -cosH;
    const rightZ = sinH;
    const speedRatio = Math.min(1, Math.abs(p.speed) / Math.max(1, car.spec.maxSpeed));

    // Accumulate shake from landings, collisions, and Nitro
    if (p.justLanded > 0) this.shakeAmt = Math.max(this.shakeAmt, p.justLanded * 0.35);
    if (p.justCollided > 0) this.shakeAmt = Math.max(this.shakeAmt, p.justCollided * 0.42);
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 2.4);

    const activeShake = this.shakeAmt + (p.isBoosting ? (p.isOverdrive ? 0.065 : 0.038) : speedRatio * 0.014);
    const sx = (Math.random() - 0.5) * activeShake;
    const sy = (Math.random() - 0.5) * activeShake * 0.7;

    const mode = CAMERA_MODES[this.modeIndex].id;
    let targetFov = 60;
    let targetRoll = 0;
    let smooth = 10;
    const dirFlip = this.lookBack ? -1 : 1;

    if (mode === 'chase' || mode === 'far') {
      const baseDist = mode === 'far' ? 8.2 : 6.1;
      // Forza/NFS Spring-arm lag: stretches back on acceleration/boost, tightens on brake
      const accelStretch = p.weightTransfer * 0.75 + (p.isBoosting ? 0.95 : 0);
      const dist = (baseDist + speedRatio * 1.1 + accelStretch) * dirFlip;
      const height = (mode === 'far' ? 2.75 : 2.08) + speedRatio * 0.22;
      const driftOffset = p.driftAngle * 2.1 * dirFlip;

      this._tmpPos.set(
        p.x - sinH * dist + rightX * driftOffset + sx,
        p.y + height + sy,
        p.z - cosH * dist + rightZ * driftOffset
      );
      this._tmpLook.set(
        p.x + sinH * 9.0 * dirFlip,
        p.y + 0.96,
        p.z + cosH * 9.0 * dirFlip
      );
      targetFov = 60 + speedRatio * 12 + (p.isBoosting ? (p.isOverdrive ? 7 : 4.5) : 0);
      targetRoll = this.lookBack ? 0 : -p.yawRate * 0.022 * speedRatio;
      smooth = this.lookBack ? 28 : 10.5;
    } else if (mode === 'hood') {
      const isSUV = car.spec.style === 'suv';
      this._tmpPos.set(p.x + sinH * 0.8 + sx * 0.35, p.y + (isSUV ? 1.44 : 1.08) + sy * 0.35, p.z + cosH * 0.8);
      this._tmpLook.set(p.x + sinH * 28 * dirFlip, p.y + (isSUV ? 1.24 : 0.88), p.z + cosH * 28 * dirFlip);
      targetFov = 66 + speedRatio * 15 + (p.isBoosting ? 8 : 0);
      targetRoll = -p.yawRate * 0.015 * speedRatio;
      smooth = 26;
    } else if (mode === 'cockpit') {
      const isSUV = car.spec.style === 'suv';
      this._tmpPos.set(
        p.x + rightX * (-0.34) + sinH * (-0.10) + sx * 0.25,
        p.y + (isSUV ? 1.32 : 0.97) + sy * 0.25,
        p.z + rightZ * (-0.34) + cosH * (-0.10)
      );
      this._tmpLook.set(
        p.x + rightX * (-0.28) + sinH * 24 * dirFlip,
        p.y + (isSUV ? 1.20 : 0.87),
        p.z + rightZ * (-0.28) + cosH * 24 * dirFlip
      );
      targetFov = 72 + speedRatio * 10 + (p.isBoosting ? 6 : 0);
      targetRoll = -p.roll * 0.45;
      smooth = 32;
    } else {
      const orbitAngle = time * 0.28;
      const ox = Math.sin(p.heading + Math.sin(orbitAngle) * 0.85) * 9.0;
      const oz = Math.cos(p.heading + Math.sin(orbitAngle) * 0.85) * 9.0;
      this._tmpPos.set(p.x - ox, p.y + 2.85, p.z - oz);
      this._tmpLook.set(p.x + sinH * 2.5, p.y + 0.85, p.z + cosH * 2.5);
      targetFov = 54 + speedRatio * 8;
      smooth = 5;
    }

    const alpha = Math.min(1, dt * smooth);
    this.currentPos.lerp(this._tmpPos, alpha);
    this.currentLook.lerp(this._tmpLook, alpha);
    this.currentRoll += (targetRoll - this.currentRoll) * Math.min(1, dt * 8);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.camera.rotateZ(this.currentRoll);

    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 7);
      this.camera.updateProjectionMatrix();
    }
  }
}
