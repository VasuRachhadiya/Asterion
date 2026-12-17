# ASTERION — Open-World 3D Racing Game

**ASTERION** is an original, zero-cost, browser-based open-world 3D racing game set in a rainy neon city at night, built with **Three.js**, **Vite**, and the **Web Audio API**.

All 3D vehicles, city districts, roads, bridges, waterfall, shaders, weather effects, and sound effects are **100% procedurally generated** in JavaScript with no paid APIs, no external asset downloads, and no copyrighted models or audio.

---

## Features

- **4 Original Procedural Sports Cars**: *Asterion Apex*, *Valkyrie GT*, *Spectre EV*, and *Driftwing RS*, each with sculpted body geometry, steerable/rotating wheels, interior dashboard, rotating steering wheel, driver & passenger seats, side mirrors, bumpers, spoiler, headlights, tail lights, and 7 selectable paint colors.
- **900m × 900m Open-World City**:
  - **Downtown**: Tall skyscrapers, neon shop signs, office towers, wide boulevards.
  - **Industrial Zone**: Warehouses, factories, loading areas, parking yards, bridges.
  - **Residential Zone**: Apartments, houses, parks, trees, neighborhood shops.
  - **Canal & Bridges**: Recessed neon canal with 5 elevated bridges and an animated waterfall feature.
- **AI Traffic & Pedestrians**: Lane-following traffic with intersection turns and obstacle avoidance, plus sidewalk pedestrians and AABB/circle collision detection.
- **Driving Physics & 4 Camera Modes**: Acceleration, braking, reverse, speed-dependent steering, handbrake drifting with drift score, suspension pitch/roll, and smooth transitions across *Third-Person*, *Hood*, *Cockpit*, and *Cinematic Wide* cameras.
- **Weather, Wet-Road Shaders & Comparison Mode**: Light/Moderate/Heavy rain, Clear Night, exponential fog, animated sky clouds, procedural wet-asphalt puddle reflections, and a live **Basic (Before) vs Enhanced (After)** comparison toggle with real-time FPS tracking.
- **Procedural Web Audio API**: Synthesized engine idle/accel/high-RPM, tire friction, drift screech, rain, passing traffic whoosh, and ambient city hum.
- **4 Gameplay Modes**: Free Roam, Time Trial, Drift Challenge, and Cinematic City Tour (`T`).

---

## Controls

| Key | Action |
|---|---|
| `W` / `Arrow Up` | Accelerate |
| `S` / `Arrow Down` | Brake / Reverse |
| `A` / `Arrow Left` | Steer Left |
| `D` / `Arrow Right` | Steer Right |
| `Space` | Handbrake / Drift |
| `C` | Cycle Camera (4 Views) |
| `R` | Reset Vehicle |
| `M` | Toggle Mini-Map |
| `V` | Cycle Weather |
| `T` | Toggle Cinematic City Tour |
| `Esc` | Pause / Main Menu |

Optional on-screen touch controls can be enabled in **Controls** settings.

---

## Local Installation & Development

1. **Install dependencies**:
   ```bash
   npm install
   ```
   *(On Windows PowerShell with restricted script execution policy, use `npm.cmd install`.)*

2. **Start local development server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173/` in a modern WebGL-capable browser (Chrome, Edge, Firefox).

3. **Build for production (local static bundle)**:
   ```bash
   npm run build
   ```
   Outputs static files to `dist/`. You can preview the production build locally with:
   ```bash
   npm run preview
   ```

> **Note**: Per project requirements, this project is configured for **local execution** and is not deployed to any live hosting platform.

---

## Architecture

- `src/game/` — `Game.js`, `GameLoop.js`, `World.js`, `SceneManager.js`
- `src/vehicles/` — `Car.js`, `CarFactory.js`, `CarSpecs.js`, `VehiclePhysics.js`, `VehicleController.js`
- `src/city/` — `CityGenerator.js`, `CityLayout.js`, `Roads.js`, `Buildings.js`, `Traffic.js`, `Pedestrians.js`
- `src/environment/` — `Weather.js`, `Rain.js`, `Lighting.js`, `Fog.js`
- `src/camera/` — `CameraManager.js`
- `src/audio/` — `AudioManager.js`, `SoundGenerator.js`
- `src/ui/` — `MainMenu.js`, `HUD.js`, `MiniMap.js`, `Settings.js`
- `src/systems/` — `CollisionSystem.js`, `InputManager.js`, `PerformanceMonitor.js`
- `scripts/export_asterion_car.py` — Optional standalone Blender export script (Blender is not required to run or build the game).

---

## Licensing & Zero-Cost Compliance

- See [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md) for verified MIT dependencies (`three`, `vite`).
- See [ASSET_ATTRIBUTION.md](./ASSET_ATTRIBUTION.md) confirming 100% original procedural assets.
