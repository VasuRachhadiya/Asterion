export const PAINT_COLORS = [
  { name: 'Cyber Cyan', hex: 0x00b8ff },
  { name: 'Neon Magenta', hex: 0xff1e7a },
  { name: 'Midnight Obsidian', hex: 0x161a22 },
  { name: 'Solar Amber', hex: 0xff8c00 },
  { name: 'Emerald Pulse', hex: 0x00d48a },
  { name: 'Crimson Velocity', hex: 0xd91b24 },
  { name: 'Glacier Silver', hex: 0xc9d2dc }
];

export const CAR_SPECS = [
  {
    id: 'asterion-apex',
    name: 'Asterion Apex',
    tagline: 'Mid-Engine Aero Wedge',
    style: 'apex',
    topSpeedKmh: 245,
    maxSpeed: 68, // m/s (~245 km/h)
    acceleration: 28,
    brakeForce: 48,
    reverseSpeed: 20,
    handling: 3.1,
    grip: 7.8,
    driftGrip: 2.3,
    driftBoost: 1.08,
    mass: 1280,
    defaultColor: 0x00b8ff,
    dimensions: { width: 2.02, height: 1.12, length: 4.56 },
    stats: { speed: 90, accel: 92, handling: 88, drift: 82 }
  },
  {
    id: 'valkyrie-gt',
    name: 'Valkyrie GT',
    tagline: 'Long-Hood Grand Tourer',
    style: 'gt',
    topSpeedKmh: 260,
    maxSpeed: 72, // m/s (~260 km/h)
    acceleration: 24,
    brakeForce: 44,
    reverseSpeed: 18,
    handling: 2.75,
    grip: 7.4,
    driftGrip: 2.1,
    driftBoost: 1.06,
    mass: 1460,
    defaultColor: 0xd91b24,
    dimensions: { width: 2.08, height: 1.18, length: 4.74 },
    stats: { speed: 96, accel: 84, handling: 80, drift: 78 }
  },
  {
    id: 'spectre-ev',
    name: 'Spectre EV',
    tagline: 'Dual-Motor Hyper-Coupe',
    style: 'spectre',
    topSpeedKmh: 250,
    maxSpeed: 69.5, // m/s (~250 km/h)
    acceleration: 33,
    brakeForce: 52,
    reverseSpeed: 22,
    handling: 3.25,
    grip: 8.6,
    driftGrip: 2.6,
    driftBoost: 1.05,
    mass: 1390,
    defaultColor: 0xc9d2dc,
    dimensions: { width: 2.04, height: 1.14, length: 4.62 },
    stats: { speed: 92, accel: 98, handling: 90, drift: 75 }
  },
  {
    id: 'driftwing-rs',
    name: 'Driftwing RS',
    tagline: 'Widebody Street Tuner',
    style: 'drift',
    topSpeedKmh: 225,
    maxSpeed: 62.5, // m/s (~225 km/h)
    acceleration: 27,
    brakeForce: 46,
    reverseSpeed: 20,
    handling: 3.45,
    grip: 6.9,
    driftGrip: 1.75,
    driftBoost: 1.14,
    mass: 1190,
    defaultColor: 0xff8c00,
    dimensions: { width: 2.10, height: 1.20, length: 4.44 },
    stats: { speed: 82, accel: 86, handling: 92, drift: 98 }
  }
];

export function getCarSpec(id) {
  return CAR_SPECS.find((c) => c.id === id) || CAR_SPECS[0];
}
