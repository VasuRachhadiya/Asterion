import { Roads } from './Roads.js';
import { Buildings } from './Buildings.js';
import { Traffic } from './Traffic.js';
import { Pedestrians } from './Pedestrians.js';

export class CityGenerator {
  constructor(scene, collisionSystem) {
    this.roads = new Roads(scene);
    this.buildings = new Buildings(scene, collisionSystem);
    this.traffic = new Traffic(scene, 20);
    this.pedestrians = new Pedestrians(scene, 30);
  }

  setComparisonMode(isBasic) {
    this.roads.setComparisonMode(isBasic);
    this.buildings.setComparisonMode(isBasic);
  }

  update(dt, time, playerCar) {
    this.roads.update(time);
    this.traffic.update(dt, playerCar);
    this.pedestrians.update(dt, time, playerCar);
  }
}
