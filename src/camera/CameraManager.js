import * as THREE from 'three';

export const CAMERA_MODES = [
  { id: 'chase', label: 'Third-Person' },
  { id: 'hood', label: 'Hood' },
  { id: 'cockpit', label: 'Cockpit' },
  { id: 'cinematic', label: 'Cinematic Wide' }
];

const TOUR_WAYPOINTS = [
  new THREE.Vector3(0, 18, -320),     // Midtown Skyscrapers
  new THREE.Vector3(-40, 20, -100),   // Midtown Suspension Bridge
  new THREE.Vector3(-340, 18, -100),  // West Harbor & Industrial
  new THREE.Vector3(-320, 16, 300),   // South Industrial
  new THREE.Vector3(-120, 18, 300),   // South Arch Bridge
  new THREE.Vector3(240, 18, 300),    // Brooklyn Heights
  new THREE.Vector3(400, 24, 100),    // Central Park & Waterfall Lake
  new THREE.Vector3(180, 22, -260)    // Downtown Skyline
];

export class CameraManager {
  constructor(camera) {
    this.camera = camera;
    this.modeIndex = 0;
    this.tourActive = false;
    this.tourTime = 0;
    this.tourCurve = new THREE.CatmullRomCurve3(TOUR_WAYPOINTS, true);

    this.currentPos = new THREE.Vector3(0, 4, -10);
    this.currentLook = new THREE.Vector3(0, 1, 0);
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
    this.currentPos.set(p.x - sinH * 7.2, p.y + 2.6, p.z - cosH * 7.2);
    this.currentLook.set(p.x + sinH * 6, p.y + 1.1, p.z + cosH * 6);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  update(dt, time, car) {
    if (this.tourActive) {
      this.tourTime = (this.tourTime + dt * 0.025) % 1;
      const nextT = (this.tourTime + 0.02) % 1;
      this.tourCurve.getPointAt(this.tourTime, this._tmpPos);
      this.tourCurve.getPointAt(nextT, this._tmpLook);
      this._tmpLook.y = Math.max(2, this._tmpLook.y - 4);

      this.currentPos.lerp(this._tmpPos, Math.min(1, dt * 3));
      this.currentLook.lerp(this._tmpLook, Math.min(1, dt * 3));
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
      this.camera.fov += (58 - this.camera.fov) * Math.min(1, dt * 4);
      this.camera.updateProjectionMatrix();
      return;
    }

    const p = car.physics;
    const sinH = Math.sin(p.heading);
    const cosH = Math.cos(p.heading);
    const rightX = -cosH;
    const rightZ = sinH;
    const speedRatio = Math.min(1, Math.abs(p.speed) / car.spec.maxSpeed);

    const mode = CAMERA_MODES[this.modeIndex].id;
    let targetFov = 62;
    let smooth = 10;

    if (mode === 'chase') {
      const dist = 6.3 + speedRatio * 1.2;
      const height = 2.15 + speedRatio * 0.25;
      const driftOffset = p.driftAngle * 1.8;
      const shake = p.isBoosting ? (Math.random() - 0.5) * 0.045 : 0;
      this._tmpPos.set(
        p.x - sinH * dist + rightX * driftOffset + shake,
        p.y + height + shake * 0.5,
        p.z - cosH * dist + rightZ * driftOffset
      );
      this._tmpLook.set(p.x + sinH * 8.5, p.y + 0.98, p.z + cosH * 8.5);
      targetFov = 62 + speedRatio * 15 + (p.isBoosting ? 9 : 0);
      smooth = 10;
    } else if (mode === 'hood') {
      this._tmpPos.set(p.x + sinH * 0.75, p.y + 1.12, p.z + cosH * 0.75);
      this._tmpLook.set(p.x + sinH * 24, p.y + 0.9, p.z + cosH * 24);
      targetFov = 68 + speedRatio * 10;
      smooth = 24;
    } else if (mode === 'cockpit') {
      // Driver seat eye-level inside cabin (-0.36m left, +0.98m up, -0.15m back)
      this._tmpPos.set(
        p.x + rightX * (-0.36) + sinH * (-0.12),
        p.y + 0.98,
        p.z + rightZ * (-0.36) + cosH * (-0.12)
      );
      this._tmpLook.set(
        p.x + rightX * (-0.30) + sinH * 22,
        p.y + 0.88,
        p.z + rightZ * (-0.30) + cosH * 22
      );
      targetFov = 72;
      smooth = 30;
    } else {
      // Cinematic wide orbiting/tracking angle
      const orbitAngle = time * 0.25;
      const ox = Math.sin(p.heading + Math.sin(orbitAngle) * 0.85) * 9.5;
      const oz = Math.cos(p.heading + Math.sin(orbitAngle) * 0.85) * 9.5;
      this._tmpPos.set(p.x - ox, p.y + 3.2, p.z - oz);
      this._tmpLook.set(p.x + sinH * 2.5, p.y + 0.85, p.z + cosH * 2.5);
      targetFov = 54;
      smooth = 5;
    }

    const alpha = Math.min(1, dt * smooth);
    this.currentPos.lerp(this._tmpPos, alpha);
    this.currentLook.lerp(this._tmpLook, alpha);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);

    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
    }
  }
}
