import {
  WORLD_HALF_SIZE,
  BRIDGE_ZS,
  getRiverCenterX,
  getRiverHalfWidth
} from '../city/CityLayout.js';

export class CollisionSystem {
  constructor() {
    this.staticBoxes = [];
  }

  addStaticBox(minX, maxX, minZ, maxZ) {
    this.staticBoxes.push({ minX, maxX, minZ, maxZ });
  }

  resolve(car, trafficVehicles) {
    const p = car.physics;
    const radius = 1.65;
    let collided = false;

    // 1. World perimeter
    const limit = WORLD_HALF_SIZE - 10;
    if (p.x < -limit) { p.x = -limit; p.vx = Math.abs(p.vx) * 0.4; collided = true; }
    if (p.x > limit) { p.x = limit; p.vx = -Math.abs(p.vx) * 0.4; collided = true; }
    if (p.z < -limit) { p.z = -limit; p.vz = Math.abs(p.vz) * 0.4; collided = true; }
    if (p.z > limit) { p.z = limit; p.vz = -Math.abs(p.vz) * 0.4; collided = true; }

    // 2. Curved River guardrails (only block if on ground level off-bridge; allow jumping off bridge into river!)
    const onBridgeZ = BRIDGE_ZS.some((bz) => Math.abs(p.z - bz) <= 9.2);
    if (!onBridgeZ && !p.isAirborne && p.y >= -0.3) {
      const rx = getRiverCenterX(p.z);
      const halfW = getRiverHalfWidth() + 2.0;
      const riverMin = rx - halfW;
      const riverMax = rx + halfW;
      if (p.x > riverMin && p.x < riverMax) {
        if (Math.abs(p.x - riverMin) < Math.abs(p.x - riverMax)) {
          p.x = riverMin;
          p.vx = -Math.abs(p.vx) * 0.35;
        } else {
          p.x = riverMax;
          p.vx = Math.abs(p.vx) * 0.35;
        }
        collided = true;
      }
    }

    // 3. Static building AABBs
    for (let i = 0; i < this.staticBoxes.length; i++) {
      const b = this.staticBoxes[i];
      const closestX = Math.max(b.minX, Math.min(p.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(p.z, b.maxZ));
      const dx = p.x - closestX;
      const dz = p.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = radius - dist;
        p.x += nx * overlap;
        p.z += nz * overlap;

        const vn = p.vx * nx + p.vz * nz;
        if (vn < 0) {
          p.notifyCollision?.(Math.abs(vn));
          p.vx -= 1.35 * vn * nx;
          p.vz -= 1.35 * vn * nz;
          p.vx *= 0.85;
          p.vz *= 0.85;
        }
        collided = true;
      }
    }

    // 4. Dynamic traffic vehicles
    if (trafficVehicles) {
      const carRadius = 2.0;
      for (let i = 0; i < trafficVehicles.length; i++) {
        const t = trafficVehicles[i];
        if (!t.visible) continue;
        const dx = p.x - t.x;
        const dz = p.z - t.z;
        const minDist = radius + carRadius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.01;
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;
          p.x += nx * overlap * 0.7;
          p.z += nz * overlap * 0.7;
          t.x -= nx * overlap * 0.3;
          t.z -= nz * overlap * 0.3;

          const vn = p.vx * nx + p.vz * nz;
          if (vn < 0) {
            p.notifyCollision?.(Math.abs(vn));
            p.vx -= 1.2 * vn * nx;
            p.vz -= 1.2 * vn * nz;
          }
          t.speed *= 0.3;
          collided = true;
        }
      }
    }

    return collided;
  }
}
