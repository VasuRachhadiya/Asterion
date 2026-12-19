import { SceneManager } from './SceneManager.js';
import { World } from './World.js';
import { GameLoop } from './GameLoop.js';
import { CameraManager } from '../camera/CameraManager.js';
import { InputManager } from '../systems/InputManager.js';
import { VehicleController } from '../vehicles/VehicleController.js';
import { AudioManager } from '../audio/AudioManager.js';
import { PerformanceMonitor } from '../systems/PerformanceMonitor.js';
import { Settings, GRAPHICS_PRESETS } from '../ui/Settings.js';
import { HUD } from '../ui/HUD.js';
import { MainMenu } from '../ui/MainMenu.js';

export class Game {
  constructor(canvas, uiRoot) {
    this.settings = new Settings();
    this.sceneManager = new SceneManager(canvas);
    this.world = new World(this.sceneManager.scene, this.sceneManager.renderer);
    this.cameraManager = new CameraManager(this.sceneManager.camera);
    this.input = new InputManager();
    this.controller = new VehicleController(this.input);
    this.audio = new AudioManager();
    this.world.weather.lighting.onThunder = () => this.audio.generator.triggerThunder();
    this.perf = new PerformanceMonitor(this.sceneManager.renderer);

    this.state = 'menu'; // 'menu' | 'playing'
    this.modeTimer = 0;
    this.checkpointsCleared = 0;
    this.driftChallengeTime = 90;

    this.hud = new HUD(uiRoot, {
      onPause: () => this.openMenu(true),
      onToggleTour: () => this.cameraManager.toggleTour(),
      onToggleComparison: () => {
        this.settings.comparisonBasic = !this.settings.comparisonBasic;
        this.applySettings();
      },
      onTouchControl: (key, val) => {
        this.input.touch[key] = val;
      }
    });

    this.menu = new MainMenu(uiRoot, this.settings, {
      onStartGame: () => this.startGame(),
      onRestartSession: () => this.restartSession(),
      onCarChanged: () => {
        this.world.spawnCar(this.settings.carId, this.settings.paintColor);
        this.applySettings();
      },
      onSettingsChanged: () => this.applySettings()
    });

    this.applySettings();
    this.cameraManager.snapToCar(this.world.playerCar);

    this.loop = new GameLoop((dt, time) => this.update(dt, time));
    this.loop.start();

    // Expose read-only/inspection handle for verification
    window.__ASTERION__ = this;
  }

  applySettings() {
    const gfx = GRAPHICS_PRESETS[this.settings.graphics] || GRAPHICS_PRESETS.medium;
    this.sceneManager.renderer.shadowMap.enabled = this.settings.graphics === 'high';
    this.perf.dynamicResolution = this.settings.dynamicResolution;
    this.perf.setBasePixelRatio(gfx.pixelRatio);

    this.world.city.traffic.setCount(gfx.trafficCount);
    this.world.city.pedestrians.setCount(gfx.pedestrianCount);
    this.world.playerCar.setHeadlightsEnabled(gfx.headlights && !this.settings.comparisonBasic);

    this.world.weather.setQualityPreset(this.settings.graphics);
    this.world.weather.applyPreset(this.settings.weather);
    this.world.setComparisonMode(this.settings.comparisonBasic);

    this.audio.setVolume(this.settings.volume);
    this.audio.setMuted(this.settings.muted);

    this.hud.setTouchEnabled(this.settings.touchControls);
    this.hud.setPerfVisible(this.settings.showPerfPanel);
    this.hud.miniMap.setVisible(this.settings.showMiniMap);
  }

  startGame() {
    this.state = 'playing';
    this.menu.setVisible(false);
    this.hud.setVisible(true);
    this.cameraManager.tourActive = this.settings.mode === 'tour';
    this.audio.generator.init();
  }

  restartSession() {
    this.world.resetPlayerCar(true);
    this.modeTimer = 0;
    this.checkpointsCleared = 0;
    this.driftChallengeTime = 90;
    this.cameraManager.snapToCar(this.world.playerCar);
    this.startGame();
  }

  openMenu(isPaused = true) {
    this.state = 'menu';
    this.hud.setVisible(false);
    this.menu.setVisible(true, isPaused);
  }

  _getModeLabel() {
    switch (this.settings.mode) {
      case 'time-trial': return 'Time Trial';
      case 'drift-challenge': return 'Drift Challenge';
      case 'tour': return 'Cinematic Tour';
      default: return 'Free Roam';
    }
  }

  update(dt, time) {
    if (this.input.consumePress('Escape')) {
      if (this.state === 'playing') this.openMenu(true);
      else this.startGame();
    }

    if (this.state === 'playing') {
      if (this.input.consumePress('KeyC')) this.cameraManager.cycleMode();
      if (this.input.consumePress('KeyR')) this.world.resetPlayerCar();
      if (this.input.consumePress('KeyM')) {
        this.settings.showMiniMap = !this.settings.showMiniMap;
        this.hud.miniMap.setVisible(this.settings.showMiniMap);
      }
      if (this.input.consumePress('KeyV')) {
        const next = this.world.weather.cyclePreset();
        this.settings.weather = next.id;
      }
      if (this.input.consumePress('KeyT')) {
        this.cameraManager.toggleTour();
      }
      if (this.input.consumePress('KeyL')) {
        this.world.playerCar.cycleHeadlightMode();
      }
      this.cameraManager.lookBack = this.input.isDown('KeyB');

      const control = this.cameraManager.tourActive
        ? { throttle: false, brake: false, left: false, right: false, handbrake: false }
        : this.controller.getControlState();

      this.world.update(dt, time, control);
      this.cameraManager.update(dt, time, this.world.playerCar);

      // Mode logic
      let modeExtraText = '';
      const checkpoint = this.world.getActiveCheckpoint(this.settings.mode);
      if (this.settings.mode === 'time-trial') {
        this.modeTimer += dt;
        if (this.world.advanceCheckpointIfReached()) {
          this.checkpointsCleared++;
        }
        modeExtraText = `CP: ${this.checkpointsCleared} | ${this.modeTimer.toFixed(1)}s`;
      } else if (this.settings.mode === 'drift-challenge') {
        this.driftChallengeTime = Math.max(0, this.driftChallengeTime - dt);
        modeExtraText = `TIME: ${this.driftChallengeTime.toFixed(1)}s`;
      }

      this.audio.update(
        dt,
        this.world.playerCar,
        this.world.weather.getRainIntensity(),
        this.world.city.traffic.vehicles
      );

      this.perf.update(dt, this.settings.comparisonBasic);

      this.hud.update({
        car: this.world.playerCar,
        weatherLabel: this.world.weather.getPresetLabel(),
        cameraLabel: this.cameraManager.getModeLabel(),
        modeLabel: this._getModeLabel(),
        modeExtraText,
        isBasicComparison: this.settings.comparisonBasic,
        policeChasing: this.world.city.traffic.policeChasingPlayer,
        activePursuits: this.world.city.traffic.activePursuitCount,
        perf: this.perf,
        trafficCount: this.world.city.traffic.activeCount,
        particleCount: this.world.weather.getParticleCount(),
        trafficVehicles: this.world.city.traffic.vehicles,
        checkpoint
      });
    } else {
      // Menu background slow orbit around player car
      const p = this.world.playerCar.physics;
      const angle = time * 0.32;
      this.sceneManager.camera.position.set(
        p.x + Math.sin(angle) * 6.5,
        p.y + 2.2,
        p.z + Math.cos(angle) * 6.5
      );
      this.sceneManager.camera.lookAt(p.x, p.y + 0.85, p.z);
      this.world.weather.update(dt, time, p.x, p.z, 0, 0);
      this.world.city.roads.update(time);
      this.world.city.buildings.update(time);
      this.world.city.landmarks.update(dt, time);
    }

    this.sceneManager.render();
    this.input.endFrame();
  }
}
