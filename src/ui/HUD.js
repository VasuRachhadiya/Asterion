import { MiniMap } from './MiniMap.js';
import { getDistrictAt } from '../city/CityLayout.js';

export class HUD {
  constructor(root, callbacks) {
    this.callbacks = callbacks;
    this.el = document.createElement('div');
    this.el.className = 'hud-layer';
    this.el.style.display = 'none';

    this.el.innerHTML = `
      <div class="speed-vignette" id="speed-vignette"></div>
      <div class="hud-top-left">
        <div class="hud-pill"><span class="hud-lbl">VEHICLE</span><span id="hud-car">Asterion Apex</span></div>
        <div class="hud-pill"><span class="hud-lbl">DISTRICT</span><span id="hud-district">Downtown</span></div>
        <div class="hud-pill"><span class="hud-lbl">WEATHER [V]</span><span id="hud-weather">Moderate Rain</span></div>
        <div class="hud-pill"><span class="hud-lbl">CAMERA [C]</span><span id="hud-camera">Third-Person</span></div>
        <div class="hud-pill"><span class="hud-lbl">MODE</span><span id="hud-mode">Free Roam</span></div>
        <div class="hud-pill mode-extra" id="hud-mode-extra" style="display:none;"></div>
      </div>

      <div class="hud-top-right">
        <div class="perf-panel" id="perf-panel">
          <div class="perf-title">PERFORMANCE MONITOR</div>
          <div class="perf-grid">
            <span>FPS</span><strong id="perf-fps">60</strong>
            <span>Frame</span><strong id="perf-ms">16.6 ms</strong>
            <span>Draw Calls</span><strong id="perf-calls">0</strong>
            <span>Triangles</span><strong id="perf-tris">0</strong>
            <span>Traffic</span><strong id="perf-traffic">0</strong>
            <span>Particles</span><strong id="perf-particles">0</strong>
          </div>
          <div class="perf-compare">
            <div>Basic FPS: <strong id="perf-basic-fps">--</strong> | Enhanced FPS: <strong id="perf-enh-fps">--</strong></div>
            <button id="btn-compare-mode" class="hud-btn">Mode: Enhanced</button>
          </div>
        </div>
        <div class="hud-quick-actions">
          <button id="btn-tour" class="hud-btn">Tour [T]</button>
          <button id="btn-pause" class="hud-btn">Menu [Esc]</button>
        </div>
      </div>

      <div class="hud-bottom-right">
        <div class="drift-box" id="drift-box">
          <div class="drift-total">DRIFT SCORE: <span id="hud-drift-total">0</span></div>
          <div class="drift-active" id="hud-drift-active" style="opacity:0;">+0</div>
        </div>
        <div class="speedo-box">
          <div class="gear-badge" id="hud-gear">N</div>
          <div class="speed-readout">
            <span class="speed-num" id="hud-speed">0</span>
            <span class="speed-unit">KM/H</span>
          </div>
          <div class="rpm-bar-bg"><div class="rpm-bar-fill" id="hud-rpm-fill"></div></div>
          <div class="nitro-row">
            <span class="nitro-lbl">NITRO [SHIFT]</span>
            <div class="nitro-bar-bg"><div class="nitro-bar-fill" id="hud-nitro-fill"></div></div>
          </div>
        </div>
      </div>

      <div class="touch-controls" id="touch-controls" style="display:none;">
        <div class="touch-left">
          <button class="touch-btn" data-key="left">◀</button>
          <button class="touch-btn" data-key="right">▶</button>
        </div>
        <div class="touch-right">
          <button class="touch-btn" data-key="boost">NITRO</button>
          <button class="touch-btn" data-key="handbrake">DRIFT</button>
          <button class="touch-btn" data-key="brake">BRAKE</button>
          <button class="touch-btn accel" data-key="throttle">GAS</button>
        </div>
      </div>
    `;

    root.appendChild(this.el);

    this.miniMap = new MiniMap(this.el);

    this.$car = this.el.querySelector('#hud-car');
    this.$district = this.el.querySelector('#hud-district');
    this.$weather = this.el.querySelector('#hud-weather');
    this.$camera = this.el.querySelector('#hud-camera');
    this.$mode = this.el.querySelector('#hud-mode');
    this.$modeExtra = this.el.querySelector('#hud-mode-extra');
    this.$vignette = this.el.querySelector('#speed-vignette');

    this.$speed = this.el.querySelector('#hud-speed');
    this.$gear = this.el.querySelector('#hud-gear');
    this.$rpmFill = this.el.querySelector('#hud-rpm-fill');
    this.$nitroFill = this.el.querySelector('#hud-nitro-fill');
    this.$driftTotal = this.el.querySelector('#hud-drift-total');
    this.$driftActive = this.el.querySelector('#hud-drift-active');

    this.$perfPanel = this.el.querySelector('#perf-panel');
    this.$perfFps = this.el.querySelector('#perf-fps');
    this.$perfMs = this.el.querySelector('#perf-ms');
    this.$perfCalls = this.el.querySelector('#perf-calls');
    this.$perfTris = this.el.querySelector('#perf-tris');
    this.$perfTraffic = this.el.querySelector('#perf-traffic');
    this.$perfParticles = this.el.querySelector('#perf-particles');
    this.$basicFps = this.el.querySelector('#perf-basic-fps');
    this.$enhFps = this.el.querySelector('#perf-enh-fps');
    this.$compareBtn = this.el.querySelector('#btn-compare-mode');
    this.$touchControls = this.el.querySelector('#touch-controls');

    this.$compareBtn.addEventListener('click', () => callbacks.onToggleComparison?.());
    this.el.querySelector('#btn-tour').addEventListener('click', () => callbacks.onToggleTour?.());
    this.el.querySelector('#btn-pause').addEventListener('click', () => callbacks.onPause?.());

    this.el.querySelectorAll('.touch-btn').forEach((btn) => {
      const k = btn.dataset.key;
      const setState = (val) => {
        callbacks.onTouchControl?.(k, val);
      };
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); setState(true); });
      btn.addEventListener('pointerup', () => setState(false));
      btn.addEventListener('pointerleave', () => setState(false));
      btn.addEventListener('pointercancel', () => setState(false));
    });
  }

  setVisible(visible) {
    this.el.style.display = visible ? 'block' : 'none';
  }

  setTouchEnabled(enabled) {
    this.$touchControls.style.display = enabled ? 'flex' : 'none';
  }

  setPerfVisible(visible) {
    this.$perfPanel.style.display = visible ? 'block' : 'none';
  }

  update({ car, weatherLabel, cameraLabel, modeLabel, modeExtraText, isBasicComparison, perf, trafficCount, particleCount, trafficVehicles, checkpoint }) {
    const p = car.physics;
    this.$car.textContent = car.spec.name;
    this.$district.textContent = getDistrictAt(p.x, p.z);
    this.$weather.textContent = weatherLabel;
    this.$camera.textContent = cameraLabel;
    this.$mode.textContent = modeLabel;

    if (modeExtraText) {
      this.$modeExtra.style.display = 'flex';
      this.$modeExtra.textContent = modeExtraText;
    } else {
      this.$modeExtra.style.display = 'none';
    }

    this.$speed.textContent = p.speedKmh;
    this.$gear.textContent = p.gear;
    const rpmPct = Math.min(100, Math.max(8, ((p.rpm - 800) / 7200) * 100));
    this.$rpmFill.style.width = `${rpmPct}%`;
    this.$rpmFill.style.background = rpmPct > 84 ? '#ff2a55' : 'linear-gradient(90deg, #00d2ff, #38bdf8)';
    if (this.$nitroFill) {
      this.$nitroFill.style.width = `${Math.round(p.nitro)}%`;
    }
    if (this.$vignette) {
      const speedAlpha = Math.max(0, Math.min(0.75, (p.speedKmh - 95) / 160));
      this.$vignette.style.opacity = p.isBoosting ? '0.9' : String(speedAlpha.toFixed(2));
      this.$vignette.classList.toggle('boosting', p.isBoosting);
    }

    this.$driftTotal.textContent = p.driftScore.toLocaleString();
    if (p.activeDriftPoints > 0) {
      this.$driftActive.style.opacity = '1';
      this.$driftActive.textContent = `DRIFT +${p.activeDriftPoints}`;
    } else {
      this.$driftActive.style.opacity = '0';
    }

    this.$perfFps.textContent = perf.fps;
    this.$perfMs.textContent = `${perf.frameTimeMs} ms`;
    this.$perfCalls.textContent = perf.drawCalls;
    this.$perfTris.textContent = perf.triangles.toLocaleString();
    this.$perfTraffic.textContent = trafficCount;
    this.$perfParticles.textContent = particleCount;
    this.$basicFps.textContent = perf.basicFps ?? '--';
    this.$enhFps.textContent = perf.enhancedFps ?? '--';
    this.$compareBtn.textContent = isBasicComparison ? 'Mode: Basic (Before)' : 'Mode: Enhanced (After)';

    this.miniMap.update(car, trafficVehicles, checkpoint);
  }
}
