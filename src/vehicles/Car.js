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

    // Optional headlights SpotLight pair attached to car
    this.headlightGroup = new THREE.Group();
    this.headlightLeft = new THREE.SpotLight(0xdff4ff, 0, 55, Math.PI / 5, 0.5, 1.4);
    this.headlightLeft.position.set(-0.65, 0.52, 2.25);
    this.headlightLeft.target.position.set(-0.65, 0.0, 22);
    this.headlightGroup.add(this.headlightLeft);
    this.headlightGroup.add(this.headlightLeft.target);

    this.headlightRight = new THREE.SpotLight(0xdff4ff, 0, 55, Math.PI / 5, 0.5, 1.4);
    this.headlightRight.position.set(0.65, 0.52, 2.25);
    this.headlightRight.target.position.set(0.65, 0.0, 22);
    this.headlightGroup.add(this.headlightRight);
    this.headlightGroup.add(this.headlightRight.target);

    this.mesh.add(this.headlightGroup);
  }

  setPaintColor(hex) {
    this.paintHex = hex;
    this.visual.paintMat.color.setHex(hex);
  }

  setHeadlightsEnabled(enabled, intensity = 18) {
    const val = enabled ? intensity : 0;
    this.headlightLeft.intensity = val;
    this.headlightRight.intensity = val;
  }

  syncVisuals() {
    const p = this.physics;
    this.mesh.position.set(p.x, p.y, p.z);
    this.mesh.rotation.set(0, p.heading, 0);

    // Suspension pitch, roll, heave on bodyGroup
    this.visual.bodyGroup.rotation.x = p.pitch;
    this.visual.bodyGroup.rotation.z = p.roll;
    this.visual.bodyGroup.position.y = p.heave;

    // Front wheel steering
    this.visual.wheelNodes.flSteer.rotation.y = p.steerAngle;
    this.visual.wheelNodes.frSteer.rotation.y = p.steerAngle;

    // Steering wheel rotation inside cockpit
    this.visual.steeringWheelGroup.rotation.z = -p.steerAngle * 2.4;

    // Wheel spin
    this.visual.wheelNodes.flSpin.rotation.x = p.wheelSpin;
    this.visual.wheelNodes.frSpin.rotation.x = p.wheelSpin;
    this.visual.wheelNodes.rlSpin.rotation.x = p.wheelSpin;
    this.visual.wheelNodes.rrSpin.rotation.x = p.wheelSpin;

    // Brake light emissive boost
    this.visual.taillightMat.emissiveIntensity = p.isBraking ? 6.5 : 2.2;
  }
}
