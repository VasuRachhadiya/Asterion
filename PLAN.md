# ASTERION — Development Plan & Technical Architecture

## 1. World Dimensions & Map Structure
- **Playable City Bounds**: `900m × 900m` (`x: [-450, +450]`, `z: [-450, +450]`), surrounded by perimeter barriers and distant skyline silhouettes.
- **Road Grid**: Major 4-lane avenues (`16m` wide) spaced every `150m` (`x, z ∈ {-300, -150, 0, 150, 300}`), plus `10m`-wide secondary streets inside blocks.
- **Canal & Bridges**: A `28m`-wide recessed neon-lit canal runs along `z = -75` (or `x = -75` / `z = 75` depending on district split) with elevated bridges carrying the main avenues, plus a multi-tier illuminated waterfall feature at the central-west canal plaza.
- **District Layout**:
  - **Downtown** (`x ∈ [-150, 450], z ∈ [-450, 75]`): Dense skyscraper core, commercial plazas, neon shop signs, wide boulevards, dense street lighting.
  - **Industrial Zone** (`x ∈ [-450, -150], z ∈ [-450, 450]`): Warehouses, smokestack factories, loading bays, parking yards, heavy-vehicle wide roads, steel truss bridges.
  - **Residential Zone** (`x ∈ [-150, 450], z ∈ [75, 450]`): Townhouses, mid-rise apartments, parks, trees, neighborhood shops, narrower side streets.

## 2. Three Unique City Districts
1. **Downtown**: 4 procedural high-rise/commercial modules (glass curtain-wall tower, stepped art-deco spire, neon-ringed plaza office, corner retail podium) with emissive window grids and vibrant cyan/magenta/amber neon signage.
2. **Industrial Zone**: 4 procedural industrial modules (corrugated warehouse, twin-stack factory, logistics loading depot with dock bays, fuel/silo complex) with hazard stripes and sodium-vapor amber lighting.
3. **Residential Zone**: 4 procedural residential modules (modern townhouse row, mid-rise balcony apartment, corner cafe/shopfront, park pavilion) with warm interior window glow, street trees, and park lawns.

## 3. Road & Intersection Design
- **Main Avenues**: `16m` asphalt carriageway (`4` lanes), `3m` raised concrete sidewalks on each side, dashed white lane dividers, double-yellow centerlines, stop bars, and zebra crosswalks at every intersection.
- **Side Streets**: `10m` carriageway (`2` lanes) with `2.5m` sidewalks.
- **Bridges**: Elevated deck spans (`y = 0` to `y = 4.5m` ramp approach) over the recessed water canal (`y = -3.5m`) with guardrails and bridge pylons.
- **Street Furniture**: Instanced street lamps, traffic signal poles, street signs (speed/stop/direction), trees, and park benches.

## 4. Car Design & Specifications (4 Original Vehicles)
All 4 vehicles are 100% original procedural Three.js `Group` hierarchies with separate steerable front wheel knuckles, rotating wheels/calipers, interior dashboard, steering wheel, driver & passenger seats, windshield/windows, side mirrors, bumpers, spoiler, headlights, and tail lights:
1. **Asterion Apex** (Flagship Mid-Engine Wedge): Top Speed `245 km/h`, Accel `9.2`, Handling `8.8`, Drift `8.2`.
2. **Valkyrie GT** (Wide-Stance Grand Tourer): Top Speed `260 km/h`, Accel `8.4`, Handling `8.0`, Drift `7.8`.
3. **Spectre EV** (Aero Electric Hyper-Coupe): Top Speed `250 km/h`, Accel `9.8`, Handling `9.0`, Drift `7.5`.
4. **Driftwing RS** (Street-Tuner Widebody): Top Speed `225 km/h`, Accel `8.6`, Handling `9.2`, Drift `9.8`.

## 5. Driving & Physics Architecture
- **2D Planar + Suspension Approximation**: Fast, deterministic `60 Hz` fixed-step integration (`dt` clamped) for longitudinal traction, braking, reverse, aerodynamic drag, and Ackermann-like speed-dependent steering.
- **Lateral Grip & Drift Model**: Decomposes velocity into forward and lateral components in car-local space. Normal driving applies high lateral tire grip; aggressive steering at speed or holding `Space` (handbrake) lowers rear lateral grip, initiating controlled oversteer, counter-steering recovery, tire-screech triggers, and drift score accumulation.
- **Suspension Visuals**: Spring-damped pitch (acceleration squat / brake dive), roll (cornering lean), and vertical heave over road/bridge elevation changes.
- **Collisions**: AABB/OBB building & barrier collision with impulse bounce + sliding response, plus dynamic sphere/box collision against AI traffic vehicles.

## 6. Camera System
Four smoothly interpolated camera modes (`C` key to cycle):
1. **Third-Person Chase**: Speed-reactive FOV & trailing distance with subtle lag on drift.
2. **Hood Camera**: Low forward perspective over the hood & aero vents.
3. **First-Person Cockpit**: Positioned at driver eye-point inside the procedural cabin, showing the rotating steering wheel, dashboard gauges, and A-pillars.
4. **Cinematic Wide**: Low-angle orbiting/tracking hero camera; also powers the **Cinematic City Tour** (`T` key) along a spline through all 3 districts.

## 7. Weather & Lighting
- **Weather Presets** (`V` key or menu): Light Rain, Moderate Rain, Heavy Rain, plus Clear/Mist night transition.
- **Sky & Clouds**: Procedural gradient sky dome with animated multi-layer cloud noise and subtle atmospheric day/dusk/night tinting.
- **Wet Road Shader**: Custom `onBeforeCompile` / `ShaderMaterial` enhancement on road surfaces using procedural puddle masks, roughness variation, and analytical neon/headlight/tail-light specular streaks—achieving convincing wet reflections at zero ray-tracing cost.
- **Before/After Comparison Mode**: Live toggle between *Basic* (dry unshaded/minimal lighting) and *Enhanced* (rainy neon + wet reflections + fog + glow) with real-time measured FPS for both.

## 8. Audio System (Web Audio API)
100% procedural synthesis via `AudioContext` (no audio files):
- **Engine**: Dual detuned sawtooth/triangle oscillators + lowpass filter + waveshaper saturation modulated by RPM and throttle load (covers idle, acceleration, and high-RPM roar).
- **Tires & Drift**: Bandpass-filtered white noise modulated by lateral slip speed.
- **Rain**: Pink/brown noise through dual shelf/bandpass filters scaled by rain intensity.
- **Passing Traffic & City Hum**: Low-frequency ambient drone + Doppler-like whoosh bursts when passing traffic vehicles at speed.

## 9. User Interface
- **Main Menu**: Start Game, Select Car (with live 3D rotating preview & paint picker), Select Weather, Graphics Settings (Low/Medium/High + Dynamic Resolution), Audio Settings, Controls, About.
- **HUD**: Digital/arc Speedometer (`km/h`), Gear (`R/N/1-6`), Drift Score & multiplier, live Canvas 2D Mini-map, Current Vehicle, Weather Status, Driving Mode (`Free Roam`, `Time Trial`, `Drift Challenge`, `Cinematic Tour`), and toggleable Performance Panel (FPS, frame time, draw calls, triangles, traffic count, particle count).
- **Mobile Touch Controls**: Optional on-screen steering/throttle/brake/handbrake overlay.

## 10. Performance Optimization (Target: 50–60 FPS on Integrated Graphics)
- `InstancedMesh` for buildings (12 reusable modules), street lamps, trees, signs, and road markings to keep draw calls low (`< 120` typical).
- Shared `BufferGeometry` and `Material` pools across traffic and city props.
- Single directional shadow-casting light with tight frustum around player car (disabled on Low preset).
- GPU-friendly `Points` / instanced streak rain system (`800`–`3500` particles depending on preset).
- Adaptive dynamic resolution scaling (`pixelRatio` `0.65`–`1.5`) when frame time exceeds target.

## Five Most Technically Challenging Features & Implementation Strategy
1. **Convincing Wet-Road Neon Reflections on Integrated GPUs (Intel HD 520)**
   - *Challenge*: Planar reflection render targets double scene draw calls and tank FPS on integrated graphics.
   - *Solution*: Combine a procedural multi-octave puddle roughness map with analytical/screen-aligned specular reflection streaks from nearby neon lights, headlights, and tail lights in a lightweight road shader, plus selective `MeshStandardMaterial` roughness modulation.
2. **Low-Draw-Call Open-World City with 3 Distinct Districts**
   - *Challenge*: Hundreds of buildings, lamps, trees, and signs would exceed 2,000+ draw calls if rendered as individual meshes.
   - *Solution*: Build ~12 modular procedural building archetypes and use `THREE.InstancedMesh` with per-instance color/transform matrices, plus merged static road/sidewalk geometry per district chunk for frustum culling.
3. **Responsive, Fun-to-Drift Browser Vehicle Physics**
   - *Challenge*: Full rigid-body multi-raycast suspension physics can feel jittery at variable browser frame rates or be heavy in JS.
   - *Solution*: Use a fixed-timestep (`1/60s`) 2D bicycle/four-corner hybrid slip-angle model with explicit forward/lateral velocity decomposition, speed-sensitive steering curves, and spring-damped visual body pitch/roll.
4. **Expressive Procedural Web Audio Engine & Tire Synthesis**
   - *Challenge*: Simple sine waves sound like toys; downloaded MP3s violate zero-asset/copyright rules.
   - *Solution*: Layer harmonic oscillators (fundamental + 2nd/3rd harmonics) through a dynamic RPM-tracked lowpass filter and soft-clipper `WaveShaperNode`, paired with slip-reactive bandpass noise for tire screech and filtered noise for rain.
5. **Real-Time Traffic & Pedestrian Simulation Without Pathfinding Overhead**
   - *Challenge*: A* pathfinding for 25+ vehicles and 40+ pedestrians every frame wastes CPU.
   - *Solution*: Encode the road grid as a lightweight directed lane graph with intersection turn rules and simple forward ray/distance checks for obstacle & player avoidance, and constrain pedestrians to sidewalk loop segments.
