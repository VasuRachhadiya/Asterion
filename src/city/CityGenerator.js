import { Roads } from './Roads.js';
import { Buildings } from './Buildings.js';
import { Landmarks } from './Landmarks.js';
import { Traffic } from './Traffic.js';
import { Pedestrians } from './Pedestrians.js';

export class CityGenerator {
  constructor(scene, collisionSystem) {
    this.roads = new Roads(scene);
    this.buildings = new Buildings(scene, collisionSystem);
    this.landmarks = new Landmarks(scene, collisionSystem);
    this.traffic = new Traffic(scene, 18);
    this.pedestrians = new Pedestrians(scene, 24);
  }

  setComparisonMode(isBasic) {
    this.roads.setComparisonMode(isBasic);
    this.buildings.setComparisonMode(isBasic);
  }

  resetProps() {
    this.buildings.resetStreetLamps(this.roads);
  }

  update(dt, time, playerCar, isRaining = true) {
    this.roads.update(time);
    this.buildings.update(time, dt, playerCar, this.roads);
    this.landmarks.update(dt, time, playerCar);
    this.traffic.update(dt, playerCar, time);
    this.pedestrians.update(dt, time, playerCar, isRaining);
  }
}
