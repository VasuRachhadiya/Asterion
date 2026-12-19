export const WORLD_HALF_SIZE = 800; // 1600m x 1600m open world

// Major N-S and E-W Avenues (spaced 200m apart, plus outer ring highway at ±700)
export const MAJOR_ROADS_X = [-700, -500, -300, 0, 200, 400, 600, 700];
export const MAJOR_ROADS_Z = [-700, -500, -300, -100, 100, 300, 500, 700];

// Bridge Z-coordinates where E-W avenues cross the grand N-S River
export const BRIDGE_ZS = [-500, -100, 300];
export const BRIDGE_HALF_SPAN = 64; // 128m total bridge + approach ramp
export const BRIDGE_MAX_HEIGHT = 6.5;

// Central Park bounds (Manhattan-style green heart of the city)
export const CENTRAL_PARK = {
  minX: 220,
  maxX: 580,
  minZ: -80,
  maxZ: 280
};

/**
 * Grand S-curved Hudson/East-style River running North-South.
 * Returns the X center of the river at a given Z.
 */
export function getRiverCenterX(z) {
  return -155 + Math.sin(z * 0.0038) * 55;
}

export function getRiverHalfWidth() {
  return 38; // 76m wide river
}

/**
 * Shared 4-way synchronized traffic light phase for all major intersections.
 * axis: 'z' (North-South) | 'x' (East-West)
 * Returns 'green' | 'yellow' | 'red'.
 */
export function getIntersectionLight(axis, time) {
  const cycle = ((time % 16) + 16) % 16;
  if (axis === 'z') {
    if (cycle < 6.5) return 'green';
    if (cycle < 8.0) return 'yellow';
    return 'red';
  }
  if (cycle >= 8.0 && cycle < 14.5) return 'green';
  if (cycle >= 14.5) return 'yellow';
  return 'red';
}

/**
 * Returns the district name at world coordinates (x, z).
 */
export function getDistrictAt(x, z) {
  const rx = getRiverCenterX(z);
  if (x < rx - getRiverHalfWidth()) {
    return 'West Harbor & Industrial';
  }
  if (
    x >= CENTRAL_PARK.minX &&
    x <= CENTRAL_PARK.maxX &&
    z >= CENTRAL_PARK.minZ &&
    z <= CENTRAL_PARK.maxZ
  ) {
    return 'Central Park';
  }
  if (z < 100) {
    return 'Midtown & Downtown';
  }
  return 'Brooklyn Heights';
}

/**
 * Returns drivable surface height at (x, z), including elevated suspension/arch bridges over the river.
 */
/**
 * Returns drivable surface height at (x, z), including elevated bridges over the river.
 * If currentY is passed, cars underneath an elevated bridge stay below it instead of snapping up inside it!
 */
export function getGroundHeight(x, z, currentY = 999, prevZ = null, wasOnBridge = true) {
  for (let i = 0; i < BRIDGE_ZS.length; i++) {
    const bz = BRIDGE_ZS[i];
    // CRITICAL FIX: Match Roads.js & CollisionSystem.js by centering each bridge at getRiverCenterX(bz)!
    // Using getRiverCenterX(z) shifted the physics ramp sideways by ~1.9m on curved river bends.
    const bridgeRx = getRiverCenterX(bz);
    const dx = Math.abs(x - bridgeRx);
    if (dx < BRIDGE_HALF_SPAN) {
      // Slightly wider lookup when already on the bridge so grazing a guardrail never drops to -1.8 before clamp
      const halfW = wasOnBridge ? 10.8 : 9.4;
      if (Math.abs(z - bz) <= halfW) {
        const t = dx / BRIDGE_HALF_SPAN; // 0 at center, 1 at ends
        const deckY = 0.012 + BRIDGE_MAX_HEIGHT * 0.5 * (1 + Math.cos(Math.PI * t));
        // Prevent snapping onto a bridge deck from OUTSIDE its side guardrails!
        if (prevZ !== null && !wasOnBridge && Math.abs(prevZ - bz) > 8.6 && currentY < deckY + 1.2) {
          continue;
        }
        if (currentY >= deckY - 1.85 || deckY <= 0.85) {
          return deckY;
        }
      }
    }
  }
  // Inside the river channel -> river bed / water level
  const riverDx = Math.abs(x - getRiverCenterX(z));
  if (riverDx < getRiverHalfWidth()) {
    return -1.8;
  }
  return 0;
}

/**
 * Returns true if (x, z) is on a road, highway, bridge, river, or Central Park.
 */
export function isOnRoadOrWaterOrPark(x, z, margin = 5.0) {
  // River
  const rx = getRiverCenterX(z);
  if (Math.abs(x - rx) < getRiverHalfWidth() + margin + 6) {
    return true;
  }

  // Central Park
  if (
    x >= CENTRAL_PARK.minX - margin &&
    x <= CENTRAL_PARK.maxX + margin &&
    z >= CENTRAL_PARK.minZ - margin &&
    z <= CENTRAL_PARK.maxZ + margin
  ) {
    return true;
  }

  // Major N-S roads
  for (const roadX of MAJOR_ROADS_X) {
    const hw = Math.abs(roadX) === 700 ? 11.0 : 9.0;
    if (Math.abs(x - roadX) < hw + margin) return true;
  }

  // Major E-W roads
  for (const roadZ of MAJOR_ROADS_Z) {
    const hw = Math.abs(roadZ) === 700 ? 11.0 : 9.0;
    if (Math.abs(z - roadZ) < hw + margin) return true;
  }

  return false;
}
