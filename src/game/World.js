import * as THREE from 'three';
import { CityGenerator } from '../city/CityGenerator.js';
import { Weather } from '../environment/Weather.js';
import { CollisionSystem } from '../systems/CollisionSystem.js';
import { Car } from '../vehicles/Car.js';
import { getCarSpec } from '../vehicles/CarSpecs.js';
import { getGroundHeight } from '../city/CityLayout.js';

const TIME_TRIAL_POINTS = [
  { x: 0, z: -100 },
  { x: -300, z: -100 },  // Across Midtown Suspension Bridge into West Harbor
  { x: -300, z: 300 },   // Industrial South
  { x: 0, z: 300 },      // Across South Arch Bridge into Brooklyn
  { x: 400, z: 300 },    // Brooklyn Heights
  { x: 600, z: 100 },    // East Riverfront / Park Edge
  { x: 400, z: -300 },   // Midtown East
  { x: 0, z: -300 }      // Midtown Core
];

export class World {
  constructor(scene) {
    this.scene = scene;
    this.collisionSystem = new CollisionSystem();
    this.city = new CityGenerator(scene, this.collisionSystem);
    this.weather = new Weather(scene, this.city.roads);

    this.playerCar = null;
    this.spawnCar('asterion-apex', 0x00b8ff);

    // Time trial checkpoint beacon
    const beaconGeo = new THREE.CylinderGeometry(4.5, 4.5, 16, 16, 1, true);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.checkpointBeacon = new THREE.Mesh(beaconGeo, beaconMat);
    this.checkpointBeacon.visible = false;
    this.scene.add(this.checkpointBeacon);
    this.checkpointIndex = 0;
  }

  spawnCar(carId, paintHex) {
    const prevState = this.playerCar
      ? {
          x: this.playerCar.physics.x,
          z: this.playerCar.physics.z,
          heading: this.playerCar.physics.heading
        }
      : { x: 0, z: -100, heading: -Math.PI / 2 };

    if (this.playerCar) {
      this.scene.remove(this.playerCar.mesh);
      this.scene.remove(this.playerCar.sprayPoints);
    }

    const spec = getCarSpec(carId);
    this.playerCar = new Car(spec, paintHex);
    this.playerCar.physics.reset(prevState.x, prevState.z, prevState.heading);
    this.playerCar.physics.y = getGroundHeight(prevState.x, prevState.z);
    this.playerCar.syncVisuals();
    this.scene.add(this.playerCar.mesh);
    this.scene.add(this.playerCar.sprayPoints);
  }

  resetPlayerCar() {
    this.playerCar.physics.reset(0, -100, -Math.PI / 2);
    this.playerCar.syncVisuals();
  }

  getActiveCheckpoint(mode) {
    if (mode !== 'time-trial') {
      this.checkpointBeacon.visible = false;
      return null;
    }
    const pt = TIME_TRIAL_POINTS[this.checkpointIndex % TIME_TRIAL_POINTS.length];
    this.checkpointBeacon.visible = true;
    this.checkpointBeacon.position.set(pt.x, 8, pt.z);
    return pt;
  }

  advanceCheckpointIfReached() {
    const pt = TIME_TRIAL_POINTS[this.checkpointIndex % TIME_TRIAL_POINTS.length];
    const dx = this.playerCar.physics.x - pt.x;
    const dz = this.playerCar.physics.z - pt.z;
    if (dx * dx + dz * dz < 64) {
      this.checkpointIndex = (this.checkpointIndex + 1) % TIME_TRIAL_POINTS.length;
      return true;
    }
    return false;
  }

  setComparisonMode(isBasic) {
    this.city.setComparisonMode(isBasic);
    this.weather.setComparisonMode(isBasic);
  }

  update(dt, time, inputControl) {
    this.playerCar.physics.update(dt, inputControl, getGroundHeight);
    this.collisionSystem.resolve(this.playerCar, this.city.traffic.vehicles);
    this.playerCar.syncVisuals();
    this.playerCar.updateSpray(dt);

    this.city.update(dt, time, this.playerCar);
    this.weather.update(dt, time, this.playerCar.physics.x, this.playerCar.physics.z);
  }
}
