# Optional Local `.glb` Models

ASTERION ships with 100% original, zero-cost procedural Three.js vehicles (`src/vehicles/CarFactory.js`) so the game works offline without external assets, trademarks, or copyrighted models.

## Using a Sketchfab Model Yourself (Manual Only)

If you want to import a model you personally downloaded from Sketchfab:

1. **Check the license before downloading** — pick only **CC0** or **CC-BY** (with attribution recorded in `ASSET_ATTRIBUTION.md`) **original/non-trademarked** vehicles (avoid copyrighted manufacturer logos/models if you plan to redistribute or publish the project).
2. Download the **glTF / `.glb`** file manually from Sketchfab while signed into your own account and place it in this folder (`public/models/my-car.glb`).
3. Load it locally with Three.js's built-in `GLTFLoader` (`three/examples/jsm/loaders/GLTFLoader.js`, already included in `three` MIT):
   ```js
   import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
   const loader = new GLTFLoader();
   loader.load('/models/my-car.glb', (gltf) => {
     // Scale, center, and map steering/wheel child meshes into CarFactory's wheelNodes
   });
   ```
4. Never commit unlicensed `.glb` files or hotlink external CDN URLs.
