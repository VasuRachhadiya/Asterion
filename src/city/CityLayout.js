export const WORLD_HALF_SIZE = 450; // 900m x 900m
export const MAJOR_ROADS = [-300, -150, 0, 150, 300];
export const MINOR_ROADS_X = [-225, -75, 75, 225];
export const MINOR_ROADS_Z = [-225, 225];
export const CANAL_Z = -75;
export const CANAL_HALF_WIDTH = 14;
export const BRIDGE_HALF_LENGTH = 34; // total 68m ramp + span
export const BRIDGE_MAX_HEIGHT = 3.2;

export function getDistrictAt(x, z) {
  if (x < -150) return 'Industrial Zone';
  if (z < CANAL_Z) return 'Downtown';
  return 'Residential Zone';
}

/**
 * Returns the drivable surface height at (x, z).
 * On bridges (major X avenues crossing the canal at z = -75), returns smooth cosine ramp up to 3.2m.
 */
export function getGroundHeight(x, z) {
  const dz = Math.abs(z - CANAL_Z);
  if (dz < BRIDGE_HALF_LENGTH) {
    for (let i = 0; i < MAJOR_ROADS.length; i++) {
      if (Math.abs(x - MAJOR_ROADS[i]) <= 9.5) {
        const t = dz / BRIDGE_HALF_LENGTH; // 0 at center, 1 at ends
        return BRIDGE_MAX_HEIGHT * 0.5 * (1 + Math.cos(Math.PI * t));
      }
    }
  }
  return 0;
}

/**
 * Returns true if (x, z) is on a road carriageway (used to prevent spawning buildings/trees on roads).
 */
export function isOnRoadOrCanal(x, z, margin = 4.5) {
  if (Math.abs(z - CANAL_Z) < CANAL_HALF_WIDTH + margin) {
    return true;
  }
  for (const rx of MAJOR_ROADS) {
    if (Math.abs(x - rx) < 8.5 + margin) return true;
  }
  for (const rz of MAJOR_ROADS) {
    if (Math.abs(z - rz) < 8.5 + margin) return true;
  }
  for (const rx of MINOR_ROADS_X) {
    if (Math.abs(x - rx) < 5.2 + margin) return true;
  }
  for (const rz of MINOR_ROADS_Z) {
    if (Math.abs(z - rz) < 5.2 + margin) return true;
  }
  return false;
}
