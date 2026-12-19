import * as THREE from 'three';
import { CityGenerator } from '../city/CityGenerator.js';
import { Weather } from '../environment/Weather.js';
import { CollisionSystem } from '../systems/CollisionSystem.js';
import { Car } from '../vehicles/Car.js';
import { getCarSpec } from '../vehicles/CarSpecs.js';
import { MAJOR_ROADS_X, MAJOR_ROADS_Z, getGroundHeight } from '../city/CityLayout.js';

const TIME_TRIAL_POINTS = [
  { x: 0, z: -100 },
  { x: -300, z: -100 },  // Midtown Suspension Bridge -> West Harbor
  { x: -300, z: 300 },   // Industrial South
  { x: 0, z: 300 },      // South Bridge -> Brooklyn Heights
  { x: 400, z: 300 },    // Fire Station / Brooklyn East
  { x: 600, z: -100 },   // Grand Railway Station
  { x: 400, z: -300 },   // Shopping Mall / Midtown East
  { x: 0, z: -300 }      // Midtown Skyscrapers
];

export class World {
  constructor(scene, renderer = null) {
    this.scene = scene;
    this.collisionSystem = new CollisionSystem();
    this.city = new CityGenerator(scene, this.collisionSystem);
    this.weather = new Weather(scene, this.city.roads, renderer);

    this.playerCar = null;
    this.spawnCar('asterion-apex', 0x00b8ff);

    // Time trial checkpoint beacon
    const beaconGeo = new THREE.CylinderGeometry(4.5, 4.5, 22, 16, 1, true);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.checkpointBeacon = new THREE.Mesh(beaconGeo, beaconMat);
    this.checkpointBeacon.visible = false;
    this.scene.add(this.checkpointBeacon);
    this.checkpointIndex = 0;

    // Pooled Drift Skidmarks (160 dark rubber marks stamped ONLY when drifting!)
    this.skidMax = 160;
    this.skidCursor = 0;
    this.skidTimer = 0;
    this._skidDummy = new THREE.Object3D();
    const skidGeo = new THREE.PlaneGeometry(0.32, 1.35);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x050608,
      transparent: true,
      opacity: 0.62,
      depthWrite: false
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, this.skidMax);
    this.skidMesh.frustumCulled = false;
    this._skidDummy.position.set(0, -999, 0);
    this._skidDummy.updateMatrix();
    for (let i = 0; i < this.skidMax; i++) {
      this.skidMesh.setMatrixAt(i, this._skidDummy.matrix);
    }
    this.scene.add(this.skidMesh);

    // Lightweight 36-particle Golden Metallic Crash Spark Pool
    this.sparkCount = 36;
    this.sparkPos = new Float32Array(this.sparkCount * 3);
    this.sparkVel = new Float32Array(this.sparkCount * 3);
    this.sparkLife = new Float32Array(this.sparkCount);
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xffd166,
      size: 0.38,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.scene.add(this.sparkPoints);
  }

  _spawnSparks(cx, cy, cz, intensity = 0.8) {
    for (let i = 0; i < this.sparkCount; i++) {
      this.sparkPos[i * 3] = cx + (Math.random() - 0.5) * 0.5;
      this.sparkPos[i * 3 + 1] = cy + (Math.random() - 0.5) * 0.3;
      this.sparkPos[i * 3 + 2] = cz + (Math.random() - 0.5) * 0.5;
      const a = Math.random() * Math.PI * 2;
      const sp = (4 + Math.random() * 11) * intensity;
      this.sparkVel[i * 3] = Math.cos(a) * sp;
      this.sparkVel[i * 3 + 1] = 2.5 + Math.random() * 6.5 * intensity;
      this.sparkVel[i * 3 + 2] = Math.sin(a) * sp;
      this.sparkLife[i] = 0.25 + Math.random() * 0.35;
    }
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
    }

    const spec = getCarSpec(carId);
    this.playerCar = new Car(spec, paintHex);
    this.playerCar.physics.reset(prevState.x, prevState.z, prevState.heading);
    this.playerCar.physics.y = getGroundHeight(prevState.x, prevState.z);
    this.playerCar.syncVisuals(0.016);
    this.scene.add(this.playerCar.mesh);
  }

  /**
   * Smart road reset: snaps the player cleanly onto the nearest avenue facing straight down the road!
   */
  resetPlayerCar(toOrigin = false) {
    if (toOrigin) {
      this.city.resetProps?.();
      this.playerCar.physics.reset(0, -100, -Math.PI / 2);
      this.playerCar.syncVisuals(0.016);
      return;
    }
    const px = this.playerCar.physics.x;
    const pz = this.playerCar.physics.z;
    let bestX = MAJOR_ROADS_X[0];
    let minDx = Infinity;
    for (const rx of MAJOR_ROADS_X) {
      const d = Math.abs(px - rx);
      if (d < minDx) { minDx = d; bestX = rx; }
    }
    let bestZ = MAJOR_ROADS_Z[0];
    let minDz = Infinity;
    for (const rz of MAJOR_ROADS_Z) {
      const d = Math.abs(pz - rz);
      if (d < minDz) { minDz = d; bestZ = rz; }
    }
    if (minDx < minDz) {
      this.playerCar.physics.reset(bestX, Math.max(-680, Math.min(680, pz)), 0);
    } else {
      this.playerCar.physics.reset(Math.max(-680, Math.min(680, px)), bestZ, Math.PI / 2);
    }
    this.playerCar.physics.y = getGroundHeight(this.playerCar.physics.x, this.playerCar.physics.z);
    this.playerCar.syncVisuals(0.016);
  }

  getActiveCheckpoint(mode) {
    if (mode !== 'time-trial') {
      this.checkpointBeacon.visible = false;
      return null;
    }
    const pt = TIME_TRIAL_POINTS[this.checkpointIndex % TIME_TRIAL_POINTS.length];
    this.checkpointBeacon.visible = true;
    this.checkpointBeacon.position.set(pt.x, 11, pt.z);
    return pt;
  }

  advanceCheckpointIfReached() {
    const pt = TIME_TRIAL_POINTS[this.checkpointIndex % TIME_TRIAL_POINTS.length];
    const dx = this.playerCar.physics.x - pt.x;
    const dz = this.playerCar.physics.z - pt.z;
    if (dx * dx + dz * dz < 81) {
      this.checkpointIndex = (this.checkpointIndex + 1) % TIME_TRIAL_POINTS.length;
      this.playerCar.physics.triggerCallout('CHECKPOINT! +500', '#22d3ee', 500, true);
      return true;
    }
    return false;
  }

  setComparisonMode(isBasic) {
    this.city.setComparisonMode(isBasic);
    this.weather.setComparisonMode(isBasic);
  }

  update(dt, time, inputControl) {
    const gripMul = this.weather.getSurfaceGripMultiplier();
    this.playerCar.physics.update(dt, inputControl, getGroundHeight, gripMul);
    const trainBox = this.city.landmarks?.getTrainBounds?.();
    this.collisionSystem.resolve(this.playerCar, this.city.traffic.vehicles, trainBox ? [trainBox] : null);
    if (this.collisionSystem.lastCrashContact) {
      const cc = this.collisionSystem.lastCrashContact;
      this._spawnSparks(cc.x, cc.y, cc.z, cc.intensity);
    }
    // Update spark particles
    let sparksActive = false;
    for (let i = 0; i < this.sparkCount; i++) {
      if (this.sparkLife[i] > 0) {
        this.sparkLife[i] -= dt;
        this.sparkVel[i * 3 + 1] -= 18 * dt;
        this.sparkPos[i * 3] += this.sparkVel[i * 3] * dt;
        this.sparkPos[i * 3 + 1] += this.sparkVel[i * 3 + 1] * dt;
        this.sparkPos[i * 3 + 2] += this.sparkVel[i * 3 + 2] * dt;
        sparksActive = true;
      } else {
        this.sparkPos[i * 3 + 1] = -999;
      }
    }
    if (sparksActive) this.sparkPoints.geometry.attributes.position.needsUpdate = true;
    this.playerCar.physics.checkNearMisses(this.city.traffic.vehicles, time);
    this.playerCar.syncVisuals(dt);

    const p = this.playerCar.physics;
    // Stamp dual rubber skidmarks behind rear tires ONLY when drifting
    if (p.isDrifting && Math.abs(p.driftAngle) > 0.12 && p.speedKmh > 24 && !p.isAirborne) {
      this.skidTimer += dt;
      if (this.skidTimer >= 0.035) {
        this.skidTimer = 0;
        const sinH = Math.sin(p.heading);
        const cosH = Math.cos(p.heading);
        const rightX = -cosH;
        const rightZ = sinH;
        for (const side of [-0.94, 0.94]) {
          this._skidDummy.position.set(
            p.x - sinH * 1.36 + rightX * side,
            p.y + 0.055,
            p.z - cosH * 1.36 + rightZ * side
          );
          const velAngle = Math.atan2(p.vx, p.vz);
          this._skidDummy.rotation.set(0, velAngle, 0);
          this._skidDummy.updateMatrix();
          this.skidMesh.setMatrixAt(this.skidCursor, this._skidDummy.matrix);
          this.skidCursor = (this.skidCursor + 1) % this.skidMax;
        }
        this.skidMesh.instanceMatrix.needsUpdate = true;
      }
    }

    const isRaining = this.weather.getRainIntensity() > 0.05 && !this.weather.isBasicComparison;
    this.city.update(dt, time, this.playerCar, isRaining);
    if (this.city.buildings.lastPoleHit) {
      const ph = this.city.buildings.lastPoleHit;
      this._spawnSparks(ph.x, ph.y, ph.z, ph.intensity);
      this.sparkPoints.geometry.attributes.position.needsUpdate = true;
    }
    this.weather.update(dt, time, p.x, p.z, p.vx, p.vz);
  }
}
