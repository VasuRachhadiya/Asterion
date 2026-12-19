import {
  WORLD_HALF_SIZE,
  BRIDGE_ZS,
  BRIDGE_HALF_SPAN,
  BRIDGE_MAX_HEIGHT,
  getRiverCenterX,
  getRiverHalfWidth
} from '../city/CityLayout.js';

export class CollisionSystem {
  constructor() {
    this.staticBoxes = [];
    this._addBridgeStructures();
  }

  _addBridgeStructures() {
    // Solid AABBs for Midtown Suspension Bridge towers & all river piers
    for (const bz of BRIDGE_ZS) {
      const rx = getRiverCenterX(bz);
      // River piers (below deck) are handled dynamically in resolve() by height check,
      // while the tall Midtown Suspension Bridge towers extend through/above the deck!
      if (bz === -100) {
        for (const px of [-24, 24]) {
          for (const side of [-1, 1]) {
            const tx = rx + px;
            const tz = bz + side * 9.3;
            this.addStaticBox(tx - 1.25, tx + 1.25, tz - 1.25, tz + 1.25);
          }
        }
      }
    }
  }

  addStaticBox(minX, maxX, minZ, maxZ) {
    this.staticBoxes.push({ minX, maxX, minZ, maxZ });
  }

  resolve(car, trafficVehicles) {
    const p = car.physics;
    const radius = 1.65;
    let collided = false;

    // 1. World perimeter walls
    const limit = WORLD_HALF_SIZE - 10;
    if (p.x < -limit) { p.notifyCollision?.(Math.abs(p.vx)); p.x = -limit; p.vx = Math.abs(p.vx) * 0.4; collided = true; }
    if (p.x > limit) { p.notifyCollision?.(Math.abs(p.vx)); p.x = limit; p.vx = -Math.abs(p.vx) * 0.4; collided = true; }
    if (p.z < -limit) { p.notifyCollision?.(Math.abs(p.vz)); p.z = -limit; p.vz = Math.abs(p.vz) * 0.4; collided = true; }
    if (p.z > limit) { p.notifyCollision?.(Math.abs(p.vz)); p.z = limit; p.vz = -Math.abs(p.vz) * 0.4; collided = true; }

    // 2. Solid Bridge Walls, Guardrails & Piers (fixes driving into bridge sides/underside!)
    const bridgeHalfW = 9.0;
    let onBridgeSurface = false;
    for (let i = 0; i < BRIDGE_ZS.length; i++) {
      const bz = BRIDGE_ZS[i];
      const rx = getRiverCenterX(bz);
      const dx = p.x - rx;
      const adx = Math.abs(dx);
      if (adx > BRIDGE_HALF_SPAN + radius) continue;

      const t = Math.min(1, adx / BRIDGE_HALF_SPAN);
      const deckY = 0.012 + BRIDGE_MAX_HEIGHT * 0.5 * (1 + Math.cos(Math.PI * t));
      const dz = p.z - bz;
      const adz = Math.abs(dz);

      // Case A: Car is BELOW bridge deck — solid concrete side embankment / girder wall!
      if (deckY > 0.85 && p.y < deckY - 1.15) {
        if (adz < bridgeHalfW + radius) {
          const signZ = dz >= 0 ? 1 : -1;
          // If car is outside bridge sides, push it cleanly away from the solid bridge wall
          if (adx > 38 || p.y >= -0.6) {
            p.z = bz + signZ * (bridgeHalfW + radius);
            if (p.vz * signZ < 0) {
              p.notifyCollision?.(Math.abs(p.vz));
              p.vz = -p.vz * 0.45;
              p.vx *= 0.85;
            }
            collided = true;
          }
        }
        // River piers under the bridge
        for (const px of [-24, 24]) {
          const pdx = p.x - (rx + px);
          const pdz = p.z - bz;
          if (Math.abs(pdx) < 1.8 + radius && Math.abs(pdz) < bridgeHalfW + 0.6 + radius) {
            if (Math.abs(pdx) > Math.abs(pdz) * 0.35) {
              const s = pdx >= 0 ? 1 : -1;
              p.x = rx + px + s * (1.8 + radius);
              if (p.vx * s < 0) { p.notifyCollision?.(Math.abs(p.vx)); p.vx = -p.vx * 0.45; }
            } else {
              const s = pdz >= 0 ? 1 : -1;
              p.z = bz + s * (bridgeHalfW + 0.6 + radius);
              if (p.vz * s < 0) { p.notifyCollision?.(Math.abs(p.vz)); p.vz = -p.vz * 0.45; }
            }
            collided = true;
          }
        }
        continue;
      }

      // Case B: Car is ON the bridge deck — enforce solid side guardrails!
      // (Airborne jumps higher than deckY + 1.15 can still fly over the rail into the river!)
      if (adz <= bridgeHalfW + 0.6) {
        onBridgeSurface = true;
        const railLimit = bridgeHalfW - radius * 0.72; // keeps car body solidly inside guardrail
        if (p.y < deckY + 1.15 && adz > railLimit) {
          const signZ = dz >= 0 ? 1 : -1;
          p.z = bz + signZ * railLimit;
          if (p.vz * signZ > 0) {
            p.notifyCollision?.(Math.abs(p.vz));
            p.vz = -p.vz * 0.42;
            p.vx *= 0.90;
          }
          collided = true;
        }
      }
    }

    // 3. Curved River seawalls (block ground cars off-bridge; airborne cars fly into the river!)
    if (!onBridgeSurface && !p.isAirborne && p.y >= -0.3) {
      const rx = getRiverCenterX(p.z);
      const halfW = getRiverHalfWidth() + 2.0;
      const riverMin = rx - halfW;
      const riverMax = rx + halfW;
      if (p.x > riverMin && p.x < riverMax) {
        if (Math.abs(p.x - riverMin) < Math.abs(p.x - riverMax)) {
          p.notifyCollision?.(Math.abs(p.vx));
          p.x = riverMin;
          p.vx = -Math.abs(p.vx) * 0.35;
        } else {
          p.notifyCollision?.(Math.abs(p.vx));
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
