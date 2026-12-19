# ASTERION — Open-World 3D Racing Game

**ASTERION** is an original, zero-cost, browser-based open-world 3D racing game set in a rainy neon city at night, built with **Three.js**, **Vite**, and the **Web Audio API**.

All 3D vehicles, city districts, roads, bridges, waterfall, shaders, weather effects, and sound effects are **100% procedurally generated** in JavaScript with no paid APIs, no external asset downloads, and no copyrighted models or audio.

---

## Features

- **4 Original Procedural Sports Cars**: *Asterion Apex*, *Valkyrie GT*, *Spectre EV*, and *Driftwing RS*, each with sculpted 3D lofted geometry, contact shadows, additive headlight beam cones, reverse lights, exhaust shift backfire pops, underbody neon glow, and 7 selectable paint colors.
- **Procedural PMREM Environment Reflections**: Night-city neon & Sunset Dusk `PMREMGenerator` environment maps give crisp metallic paint, alloy rim, glass, and wet-asphalt reflections at zero per-frame GPU cost.
- **1600m × 1600m Living City**:
  - **4 Districts**: *Midtown & Downtown* (skyscrapers with mechanical floors, podiums, spires, aviation beacons & billboards), *West Harbor & Industrial*, *Central Park* (loop road, illuminated lake & waterfall), and *Brooklyn Heights* (pitched-roof homes & apartments).
  - **Real-World Landmarks**: *City Hospital* (ambulances, EMTs, helipad), *Police Precinct* (cruisers & officers), *Metro High School* (basketball court, school bus & students), *Asterion Mall & Night Market*, *Apex Fuel 24/7*, *Metro Fire Dept* (fire truck), *Riverfront Ferris Wheel* (rotating), and *Grand Railway Station* (moving 5-car commuter train).
  - **Curved River & Bridges**: Grand S-curved river with seamless C1 bridge joins, vertical jump & river landing physics, and solid perimeter boundary walls.
- **Streaming Traffic & Rain-Aware Pedestrians**: Up to 52 traffic vehicles (Sedan, SUV, Coupe, Taxi, Delivery Van, Police Cruiser with flashing lightbar) streamed near the player with headlight cones and brake lights, plus up to 84 sidewalk pedestrians carrying umbrellas during rain.
- **Driving Physics, Audio & Weather**: Pacejka-inspired slip curve, dynamic weight transfer, 6-speed shifts with hysteresis & exhaust pops, two-stage **Overdrive Nitro (`Shift`)**, **Near-Miss / Air Time / Drift Skill Chains (`×1`–`×5`)**, Forza-style curved SVG tachometer, speed lines, GPU-animated speed-reactive rain + splash rings, *Sunset Horizon* & *Midnight Storm* (with lightning + thunder), unique per-car Web Audio engine voices, and 5 camera modes (`C`) + look-behind (`B`).

---

## Controls

| Key | Action |
|---|---|
| `W` / `Arrow Up` | Accelerate |
| `S` / `Arrow Down` | Brake / Reverse |
| `A` / `Arrow Left` | Steer Left |
| `D` / `Arrow Right` | Steer Right |
| `Space` | Handbrake / Drift |
| `Shift` / `N` | Nitro / Overdrive Boost |
| `C` | Cycle Camera (5 Views) |
| `B` | Look Behind |
| `R` | Reset to Nearest Road |
| `M` | Toggle Mini-Map |
| `V` | Cycle Weather (5 Presets) |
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
