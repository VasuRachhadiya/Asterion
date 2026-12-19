import { MiniMap } from './MiniMap.js';
import { getDistrictAt } from '../city/CityLayout.js';

const ARC_LEN = 220; // SVG arc circumference span

export class HUD {
  constructor(root, callbacks) {
    this.callbacks = callbacks;
    this.el = document.createElement('div');
    this.el.className = 'hud-layer';
    this.el.style.display = 'none';

    this.el.innerHTML = `
      <div class="speed-vignette" id="speed-vignette"></div>
      <div class="speed-lines" id="speed-lines"></div>

      <div class="callout-banner" id="callout-banner" style="opacity:0;">
        <div class="callout-text" id="callout-text">NEAR MISS +250</div>
        <div class="combo-pill" id="combo-pill">×1</div>
      </div>

      <div class="hud-top-left">
        <div class="hud-pill"><span class="hud-lbl">VEHICLE</span><span id="hud-car">Asterion Apex</span></div>
        <div class="hud-pill"><span class="hud-lbl">DISTRICT</span><span id="hud-district">Midtown & Downtown</span></div>
        <div class="hud-pill"><span class="hud-lbl">WEATHER [V]</span><span id="hud-weather">Neon Rain</span></div>
        <div class="hud-pill"><span class="hud-lbl">CAMERA [C]</span><span id="hud-camera">Chase</span></div>
        <div class="hud-pill"><span class="hud-lbl">LIGHTS [L]</span><span id="hud-lights">LOW</span></div>
        <div class="hud-pill"><span class="hud-lbl">MODE</span><span id="hud-mode">Free Roam</span></div>
        <div class="wanted-stars-box" id="wanted-stars-box" aria-label="Wanted level">
          <span class="w-star">★</span><span class="w-star">★</span><span class="w-star">★</span><span class="w-star">★</span><span class="w-star">★</span>
        </div>
        <div class="hud-pill mode-extra" id="hud-wanted" style="display:none;"></div>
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
          <div class="drift-total">SKILL / DRIFT: <span id="hud-drift-total">0</span></div>
          <div class="drift-active" id="hud-drift-active" style="opacity:0;">+0</div>
        </div>
        <div class="forza-gauge">
          <svg viewBox="0 0 180 120" class="tacho-svg">
            <path d="M 22 104 A 72 72 0 1 1 158 104" class="tacho-track" />
            <path d="M 22 104 A 72 72 0 1 1 158 104" class="tacho-fill" id="tacho-arc"
              stroke-dasharray="${ARC_LEN}" stroke-dashoffset="${ARC_LEN}" />
          </svg>
          <div class="gauge-center">
            <div class="gear-badge" id="hud-gear">N</div>
            <div class="speed-num" id="hud-speed">0</div>
            <div class="speed-unit">KM/H</div>
          </div>
          <div class="nitro-row">
            <span class="nitro-lbl" id="nitro-lbl">NITRO [SHIFT]</span>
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
    this.$lights = this.el.querySelector('#hud-lights');
    this.$mode = this.el.querySelector('#hud-mode');
    this.$wantedBox = this.el.querySelector('#wanted-stars-box');
    this.$stars = this.el.querySelectorAll('.w-star');
    this.$wanted = this.el.querySelector('#hud-wanted');
    this.$modeExtra = this.el.querySelector('#hud-mode-extra');
    this.$vignette = this.el.querySelector('#speed-vignette');
    this.$speedLines = this.el.querySelector('#speed-lines');

    this.$callout = this.el.querySelector('#callout-banner');
    this.$calloutText = this.el.querySelector('#callout-text');
    this.$comboPill = this.el.querySelector('#combo-pill');

    this.$speed = this.el.querySelector('#hud-speed');
    this.$gear = this.el.querySelector('#hud-gear');
    this.$tachoArc = this.el.querySelector('#tacho-arc');
    this.$nitroFill = this.el.querySelector('#hud-nitro-fill');
    this.$nitroLbl = this.el.querySelector('#nitro-lbl');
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
    this._cache = {};
    this._frameTick = 0;

    this.$compareBtn.addEventListener('click', () => callbacks.onToggleComparison?.());
    this.el.querySelector('#btn-tour').addEventListener('click', () => callbacks.onToggleTour?.());
    this.el.querySelector('#btn-pause').addEventListener('click', () => callbacks.onPause?.());

    this.el.querySelectorAll('.touch-btn').forEach((btn) => {
      const k = btn.dataset.key;
      const setState = (val) => callbacks.onTouchControl?.(k, val);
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

  _setText(key, el, val) {
    if (!el || this._cache[key] === val) return;
    this._cache[key] = val;
    el.textContent = val;
  }

  update({ car, weatherLabel, cameraLabel, modeLabel, modeExtraText, isBasicComparison, policeChasing, activePursuits, perf, trafficCount, particleCount, trafficVehicles, checkpoint }) {
    const p = car.physics;
    const tick = ++this._frameTick;

    this._setText('car', this.$car, car.spec.name);
    this._setText('district', this.$district, getDistrictAt(p.x, p.z));
    this._setText('weather', this.$weather, weatherLabel);
    this._setText('camera', this.$camera, cameraLabel);
    this._setText('lights', this.$lights, (car.headlightMode || 'low').toUpperCase());
    this._setText('mode', this.$mode, modeLabel);

    const stars = Math.min(5, Math.ceil(p.wantedStars || 0));
    const starKey = `${stars}_${policeChasing}`;
    if (this._cache.starKey !== starKey) {
      this._cache.starKey = starKey;
      if (this.$wantedBox) {
        this.$wantedBox.style.display = stars > 0 ? 'flex' : 'none';
        this.$wantedBox.classList.toggle('alert', stars > 0 && policeChasing);
        this.$stars.forEach((starEl, idx) => {
          starEl.classList.toggle('lit', idx < stars);
        });
      }
    }
    if (this.$wanted) {
      const secs = Math.max(1, Math.ceil(p.escapeTimer || 0));
      let wantedTxt = '';
      if (stars > 0 && policeChasing) wantedTxt = `${p.policeChasingCount || 1} POLICE • CLEAR IN ${secs}s`;
      else if (stars > 0) wantedTxt = `EVADING • CLEAR IN ${secs}s`;
      else if (activePursuits > 0) wantedTxt = `POLICE CHASING VIOLATOR (${activePursuits})`;
      if (this._cache.wantedTxt !== wantedTxt) {
        this._cache.wantedTxt = wantedTxt;
        this.$wanted.style.display = wantedTxt ? 'flex' : 'none';
        if (wantedTxt) this.$wanted.textContent = wantedTxt;
      }
    }
    if (this._cache.modeExtra !== modeExtraText) {
      this._cache.modeExtra = modeExtraText;
      this.$modeExtra.style.display = modeExtraText ? 'flex' : 'none';
      if (modeExtraText) this.$modeExtra.textContent = modeExtraText;
    }

    this._setText('speed', this.$speed, p.speedKmh);
    this._setText('gear', this.$gear, p.gear);
    const rpmNorm = Math.min(1, Math.max(0.04, (p.rpm - 800) / 7200));
    const dashOff = Math.round(ARC_LEN * (1 - rpmNorm));
    if (this._cache.dashOff !== dashOff) {
      this._cache.dashOff = dashOff;
      this.$tachoArc.style.strokeDashoffset = String(dashOff);
    }
    const arcColor = rpmNorm > 0.85 ? '#ff2a55' : p.isOverdrive ? '#d946ef' : '#00e5ff';
    if (this._cache.arcColor !== arcColor) {
      this._cache.arcColor = arcColor;
      this.$tachoArc.style.stroke = arcColor;
    }

    const nitroPct = Math.round(p.nitro);
    if (this._cache.nitroPct !== nitroPct) {
      this._cache.nitroPct = nitroPct;
      this.$nitroFill.style.width = `${nitroPct}%`;
    }
    const nitroLbl = p.isOverdrive ? 'OVERDRIVE!' : p.nitro >= 68 ? 'NITRO READY [SHIFT]' : 'NITRO [SHIFT]';
    this._setText('nitroLbl', this.$nitroLbl, nitroLbl);
    const nitroBg = p.isOverdrive
      ? 'linear-gradient(90deg, #a855f7, #ff2a85, #00f0ff)'
      : 'linear-gradient(90deg, #06b6d4, #22d3ee, #a855f7)';
    if (this._cache.nitroBg !== nitroBg) {
      this._cache.nitroBg = nitroBg;
      this.$nitroFill.style.background = nitroBg;
    }

    if (this._cache.driftScore !== p.driftScore) {
      this._cache.driftScore = p.driftScore;
      this.$driftTotal.textContent = p.driftScore.toLocaleString();
    }
    if (p.activeDriftPoints > 0) {
      const deg = Math.round(Math.abs(p.driftAngle) * (180 / Math.PI));
      const dTxt = p.isDrifting && deg >= 6
        ? `DRIFT ${deg}° +${p.activeDriftPoints} ×${p.comboMultiplier}`
        : `+${p.activeDriftPoints} ×${p.comboMultiplier}`;
      if (this._cache.driftActOp !== '1') { this._cache.driftActOp = '1'; this.$driftActive.style.opacity = '1'; }
      this._setText('driftAct', this.$driftActive, dTxt);
    } else if (this._cache.driftActOp !== '0') {
      this._cache.driftActOp = '0';
      this.$driftActive.style.opacity = '0';
    }

    if (p.calloutTimer > 0) {
      const cOp = String(Math.min(1, p.calloutTimer * 2).toFixed(2));
      if (this._cache.callOp !== cOp) { this._cache.callOp = cOp; this.$callout.style.opacity = cOp; }
      this._setText('callTxt', this.$calloutText, p.calloutText);
      if (this._cache.callCol !== p.calloutColor) { this._cache.callCol = p.calloutColor; this.$calloutText.style.color = p.calloutColor; }
      this._setText('combo', this.$comboPill, `×${p.comboMultiplier}`);
    } else if (this._cache.callOp !== '0') {
      this._cache.callOp = '0';
      this.$callout.style.opacity = '0';
    }

    const vOp = p.isBoosting ? '0.90' : String(Math.max(0, Math.min(0.72, (p.speedKmh - 105) / 150)).toFixed(2));
    if (this._cache.vOp !== vOp) { this._cache.vOp = vOp; this.$vignette.style.opacity = vOp; }
    if (this._cache.boosting !== p.isBoosting) {
      this._cache.boosting = p.isBoosting;
      this.$vignette.classList.toggle('boosting', p.isBoosting);
    }
    const slOp = p.isBoosting ? '0.72' : String(Math.max(0, (p.speedKmh - 150) / 130).toFixed(2));
    if (this._cache.slOp !== slOp) { this._cache.slOp = slOp; this.$speedLines.style.opacity = slOp; }

    // Throttle perf monitor text & 2D minimap redraws to cut main-thread work during Nitro
    if (tick % 15 === 0) {
      this.$perfFps.textContent = perf.fps;
      this.$perfMs.textContent = `${perf.frameTimeMs} ms`;
      this.$perfCalls.textContent = perf.drawCalls;
      this.$perfTris.textContent = perf.triangles.toLocaleString();
      this.$perfTraffic.textContent = trafficCount;
      this.$perfParticles.textContent = particleCount;
      this.$basicFps.textContent = perf.basicFps ?? '--';
      this.$enhFps.textContent = perf.enhancedFps ?? '--';
      this._setText('cmpBtn', this.$compareBtn, isBasicComparison ? 'Mode: Basic (Before)' : 'Mode: Enhanced (After)');
    }

    if (tick % 3 === 0) {
      this.miniMap.update(car, trafficVehicles, checkpoint);
    }
  }
}
