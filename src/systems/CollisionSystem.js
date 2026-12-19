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
    this.staticCylinders = [];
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

  addStaticCylinder(x, z, radius) {
    this.staticCylinders.push({ x, z, radius });
  }

  resolve(car, trafficVehicles, dynamicBoxes = null) {
    const p = car.physics;
    const radius = 1.65;
    let collided = false;
    let crashContact = null;

    // 1. World perimeter walls
    const limit = WORLD_HALF_SIZE - 10;
    if (p.x < -limit) { p.notifyCollision?.(Math.abs(p.vx)); p.x = -limit; p.vx = Math.abs(p.vx) * 0.4; collided = true; }
    if (p.x > limit) { p.notifyCollision?.(Math.abs(p.vx)); p.x = limit; p.vx = -Math.abs(p.vx) * 0.4; collided = true; }
    if (p.z < -limit) { p.notifyCollision?.(Math.abs(p.vz)); p.z = -limit; p.vz = Math.abs(p.vz) * 0.4; collided = true; }
    if (p.z > limit) { p.notifyCollision?.(Math.abs(p.vz)); p.z = limit; p.vz = -Math.abs(p.vz) * 0.4; collided = true; }

    // 2. Airtight Solid Bridge Side Walls, Guardrails & Piers
    // Cars outside a bridge can NEVER enter sideways at ANY height (ramp, mid, or center)!
    const bridgeHalfW = 9.0;
    let onBridgeSurface = false;
    const prevZ = p.prevZ ?? p.z;
    const prevX = p.prevX ?? p.x;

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
      const prevAdz = Math.abs(prevZ - bz);
      const prevAdx = Math.abs(prevX - rx);

      // Was the car legitimately on this bridge (or entering straight from the open road end)?
      const enteredFromRoadEnd = prevAdx >= BRIDGE_HALF_SPAN - 4.0 && prevAdz <= bridgeHalfW + 0.5;
      const wasInsideDeck = (p.onBridge || enteredFromRoadEnd) && prevAdz <= bridgeHalfW + 1.8 && p.y >= deckY - 2.0;

      // Case A: Car is OUTSIDE the bridge side OR BELOW the bridge deck!
      // Solid full-length barrier from -BRIDGE_HALF_SPAN to +BRIDGE_HALF_SPAN (blocks ramps too!).
      if (!wasInsideDeck && adx < BRIDGE_HALF_SPAN - 0.25) {
        if (adz < bridgeHalfW + radius && p.y < deckY + 1.25) {
          const signZ = (prevZ - bz) !== 0 ? Math.sign(prevZ - bz) : (dz >= 0 ? 1 : -1);
          // Push completely outside the bridge wall/guardrail
          if (prevAdz >= bridgeHalfW - 0.5 || p.y < deckY - 1.0) {
            p.z = bz + signZ * (bridgeHalfW + radius);
            if (p.vz * signZ < 0) {
              p.notifyCollision?.(Math.abs(p.vz));
              p.vz = -p.vz * 0.45;
              p.vx *= 0.85;
            }
            // Keep grounded at ground/river level instead of teleporting up!
            if (p.y > 0 && p.y < deckY) p.y = 0;
            collided = true;
          }
        }
        // Solid river piers underneath the bridge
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

      // Case B: Car is legitimately ON the bridge deck — enforce solid side guardrails & prevent dipping under deck!
      if (adz <= bridgeHalfW + 1.8 && p.y >= deckY - 2.0) {
        onBridgeSurface = true;
        if (!p.isAirborne && p.y < deckY) {
          p.y = deckY;
        }
        const railLimit = bridgeHalfW - radius * 0.72;
        if (p.y < deckY + 1.25 && adz > railLimit) {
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
    p.onBridge = onBridgeSurface;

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

    // 3b. Central Park Stone Lake Rim & Waterfall Rock (prevents driving straight through fountain/rock)
    const parkCx = 400;
    const parkCz = 100;
    const ldx = p.x - parkCx;
    const ldz = p.z - parkCz;
    const lDist = Math.hypot(ldx, ldz);
    const lakeSolidR = 41.2 + radius;
    if (lDist < lakeSolidR && p.y < 3.5) {
      const inv = 1 / (lDist || 0.001);
      const nx = ldx * inv;
      const nz = ldz * inv;
      p.x = parkCx + nx * lakeSolidR;
      p.z = parkCz + nz * lakeSolidR;
      const vn = p.vx * nx + p.vz * nz;
      if (vn < 0) {
        p.notifyCollision?.(Math.abs(vn));
        p.vx -= 1.35 * vn * nx;
        p.vz -= 1.35 * vn * nz;
      }
      collided = true;
    }

    // 3c. Moving Dynamic Obstacle Boxes (e.g. 5-car Commuter Train)
    if (dynamicBoxes) {
      for (let i = 0; i < dynamicBoxes.length; i++) {
        const b = dynamicBoxes[i];
        if (!b) continue;
        const closestX = Math.max(b.minX, Math.min(p.x, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(p.z, b.maxZ));
        const dx = p.x - closestX;
        const dz = p.z - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          let nx, nz, overlap;
          if (distSq < 0.0001) {
            // Car center penetrated inside box: push out along nearest face
            const dl = Math.abs(p.x - b.minX);
            const dr = Math.abs(b.maxX - p.x);
            const dt = Math.abs(p.z - b.minZ);
            const db = Math.abs(b.maxZ - p.z);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) { nx = -1; nz = 0; overlap = dl + radius; }
            else if (m === dr) { nx = 1; nz = 0; overlap = dr + radius; }
            else if (m === dt) { nx = 0; nz = -1; overlap = dt + radius; }
            else { nx = 0; nz = 1; overlap = db + radius; }
          } else {
            const dist = Math.sqrt(distSq);
            nx = dx / dist;
            nz = dz / dist;
            overlap = radius - dist;
          }
          p.x += nx * overlap;
          p.z += nz * overlap;
          const vn = p.vx * nx + p.vz * nz;
          if (vn < 0) {
            p.notifyCollision?.(Math.abs(vn) + 8);
            p.vx -= 1.45 * vn * nx;
            p.vz -= 1.45 * vn * nz;
          }
          collided = true;
        }
      }
    }

    // 4. Static building, fence, parked-vehicle & signal-post AABBs (with deep-penetration face push-out)
    for (let i = 0; i < this.staticBoxes.length; i++) {
      const b = this.staticBoxes[i];
      const closestX = Math.max(b.minX, Math.min(p.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(p.z, b.maxZ));
      const dx = p.x - closestX;
      const dz = p.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        let nx, nz, overlap;
        if (distSq < 0.0001) {
          const dl = Math.abs(p.x - b.minX);
          const dr = Math.abs(b.maxX - p.x);
          const dt = Math.abs(p.z - b.minZ);
          const db = Math.abs(b.maxZ - p.z);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) { nx = -1; nz = 0; overlap = dl + radius; }
          else if (m === dr) { nx = 1; nz = 0; overlap = dr + radius; }
          else if (m === dt) { nx = 0; nz = -1; overlap = dt + radius; }
          else { nx = 0; nz = 1; overlap = db + radius; }
        } else {
          const dist = Math.sqrt(distSq);
          nx = dx / dist;
          nz = dz / dist;
          overlap = radius - dist;
        }
        p.x += nx * overlap;
        p.z += nz * overlap;

        const vn = p.vx * nx + p.vz * nz;
        if (vn < 0) {
          const impact = Math.abs(vn);
          p.notifyCollision?.(impact);
          p.vx -= 1.35 * vn * nx;
          p.vz -= 1.35 * vn * nz;
          p.vx *= 0.85;
          p.vz *= 0.85;
          if (impact > 9.0) {
            crashContact = { x: closestX, y: p.y + 0.72, z: closestZ, intensity: Math.min(1, impact / 24) };
          }
        }
        collided = true;
      }
    }

    // 4b. Static circular objects (Central Park & neighborhood tree trunks, Carousel stone plinth)
    for (let i = 0; i < this.staticCylinders.length; i++) {
      const c = this.staticCylinders[i];
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const minDist = radius + c.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;
        p.x += nx * overlap;
        p.z += nz * overlap;

        const vn = p.vx * nx + p.vz * nz;
        if (vn < 0) {
          const impact = Math.abs(vn);
          p.notifyCollision?.(impact);
          p.vx -= 1.35 * vn * nx;
          p.vz -= 1.35 * vn * nz;
          p.vx *= 0.84;
          p.vz *= 0.84;
          if (impact > 8.0) {
            crashContact = { x: c.x + nx * c.radius, y: p.y + 0.72, z: c.z + nz * c.radius, intensity: Math.min(1, impact / 22) };
          }
        }
        collided = true;
      }
    }

    // 5. Realistic Inelastic Car-to-Car Crash Physics (no pinball throwing!)
    if (trafficVehicles) {
      const carRadius = 2.05;
      const m1 = car.spec?.mass || 1350;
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
          const m2 = t.mass || 1450;
          const totalM = m1 + m2;
          const r1 = m2 / totalM; // lighter vehicle separates more
          const r2 = m1 / totalM;

          p.x += nx * overlap * r1;
          p.z += nz * overlap * r1;
          t.x -= nx * overlap * r2;
          t.z -= nz * overlap * r2;

          // Traffic car current world velocity
          const tvx = t.crashedTimer > 0 ? t.crashVx : (t.axis === 'x' ? t.dir * t.speed : 0);
          const tvz = t.crashedTimer > 0 ? t.crashVz : (t.axis === 'z' ? t.dir * t.speed : 0);

          // Relative velocity along contact normal
          const rvx = p.vx - tvx;
          const rvz = p.vz - tvz;
          const velAlongNormal = rvx * nx + rvz * nz;

          if (velAlongNormal < 0) {
            const impactSpeed = Math.abs(velAlongNormal);
            // Low restitution (e = 0.18) -> heavy realistic metal crunch, NOT pinball bounce!
            const e = 0.18;
            const j = (-(1 + e) * velAlongNormal) / (1 / m1 + 1 / m2);
            const impX = j * nx;
            const impZ = j * nz;

            // Player absorbs realistic momentum transfer & scrape damping
            p.vx += impX / m1;
            p.vz += impZ / m1;
            p.vx *= 0.86;
            p.vz *= 0.86;

            // Struck traffic car absorbs knockback slide + spin + crash stop state!
            t.crashVx = tvx - impX / m2;
            t.crashVz = tvz - impZ / m2;
            t.crashYawVel = (nx * rvz - nz * rvx) * 0.08;
            t.crashedTimer = Math.max(t.crashedTimer || 0, impactSpeed > 8 ? 4.2 : 2.2);
            t.speed = 0;

            p.notifyCollision?.(impactSpeed);
            if (t.isPolice) {
              p.addWantedHeat?.(1.0);
            } else if (impactSpeed > 11) {
              p.addWantedHeat?.(0.65);
            }
            if (impactSpeed > 4.5) {
              crashContact = { x: (p.x + t.x) * 0.5, y: p.y + 0.75, z: (p.z + t.z) * 0.5, intensity: Math.min(1, impactSpeed / 25) };
            }
          }
          collided = true;
        }
      }
    }

    this.lastCrashContact = crashContact;
    return collided;
  }
}
