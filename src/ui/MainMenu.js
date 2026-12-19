import { CAR_SPECS, PAINT_COLORS } from '../vehicles/CarSpecs.js';
import { WEATHER_PRESETS } from '../environment/Weather.js';
import { GRAPHICS_PRESETS } from './Settings.js';

export class MainMenu {
  constructor(root, settings, callbacks) {
    this.settings = settings;
    this.callbacks = callbacks;
    this.activeTab = 'home';
    this.isPaused = false;

    this.el = document.createElement('div');
    this.el.className = 'menu-overlay';
    root.appendChild(this.el);
    this.render();
  }

  setVisible(visible, isPaused = false) {
    this.isPaused = isPaused;
    this.el.style.display = visible ? 'flex' : 'none';
    if (visible) {
      this.activeTab = 'home';
      this.render();
    }
  }

  render() {
    const selectedCar = CAR_SPECS.find((c) => c.id === this.settings.carId) || CAR_SPECS[0];

    this.el.innerHTML = `
      <div class="menu-card">
        <div class="menu-header">
          <div>
            <h1 class="game-title">ASTERION</h1>
            <p class="game-subtitle">OPEN-WORLD RAINY NEON RACING</p>
          </div>
          <div class="menu-nav">
            <button class="nav-btn ${this.activeTab === 'home' ? 'active' : ''}" data-tab="home">Play</button>
            <button class="nav-btn ${this.activeTab === 'cars' ? 'active' : ''}" data-tab="cars">Select Car</button>
            <button class="nav-btn ${this.activeTab === 'weather' ? 'active' : ''}" data-tab="weather">Weather</button>
            <button class="nav-btn ${this.activeTab === 'graphics' ? 'active' : ''}" data-tab="graphics">Graphics</button>
            <button class="nav-btn ${this.activeTab === 'audio' ? 'active' : ''}" data-tab="audio">Audio</button>
            <button class="nav-btn ${this.activeTab === 'controls' ? 'active' : ''}" data-tab="controls">Controls</button>
            <button class="nav-btn ${this.activeTab === 'about' ? 'active' : ''}" data-tab="about">About</button>
          </div>
        </div>

        <div class="menu-body">
          ${this._renderTab(selectedCar)}
        </div>
      </div>
    `;

    this.el.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab;
        this.render();
      });
    });

    this._bindTabEvents();
  }

  _renderTab(selectedCar) {
    if (this.activeTab === 'home') {
      const modes = [
        { id: 'free-roam', name: 'Free Roam', desc: 'Explore Downtown, Industrial & Residential zones at your own pace.' },
        { id: 'time-trial', name: 'Time Trial', desc: 'Race through city checkpoints against the clock.' },
        { id: 'drift-challenge', name: 'Drift Challenge', desc: 'Score maximum drift points in 90 seconds.' },
        { id: 'tour', name: 'Cinematic City Tour', desc: 'Automated scenic camera tour through all districts.' }
      ];
      return `
        <div class="home-grid">
          <div class="home-left">
            <h3>SELECT GAMEPLAY MODE</h3>
            <div class="mode-list">
              ${modes.map((m) => `
                <button class="mode-item ${this.settings.mode === m.id ? 'selected' : ''}" data-mode="${m.id}">
                  <strong>${m.name}</strong>
                  <span>${m.desc}</span>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="home-right">
            <div class="summary-box">
              <div class="summary-row"><span>Vehicle</span><strong>${selectedCar.name}</strong></div>
              <div class="summary-row"><span>Weather</span><strong>${WEATHER_PRESETS.find((w) => w.id === this.settings.weather)?.label}</strong></div>
              <div class="summary-row"><span>Graphics</span><strong>${this.settings.graphics.toUpperCase()}</strong></div>
              <div class="summary-row"><span>Environment</span><strong>${this.settings.comparisonBasic ? 'Basic (Before)' : 'Enhanced Neon (After)'}</strong></div>
            </div>
            <button id="btn-start-game" class="primary-btn">${this.isPaused ? 'RESUME GAME' : 'START GAME'}</button>
            ${this.isPaused ? '<button id="btn-restart-mode" class="secondary-btn">RESTART SESSION</button>' : ''}
          </div>
        </div>
      `;
    }

    if (this.activeTab === 'cars') {
      return `
        <div class="cars-grid">
          <div class="car-list">
            ${CAR_SPECS.map((c) => `
              <button class="car-item ${c.id === this.settings.carId ? 'selected' : ''}" data-car="${c.id}">
                <strong>${c.name}</strong>
                <span>${c.tagline} • ${c.topSpeedKmh} km/h</span>
              </button>
            `).join('')}
          </div>
          <div class="car-details">
            <h3>${selectedCar.name}</h3>
            <p>${selectedCar.tagline}</p>
            <div class="stat-bars">
              ${this._statBar('Top Speed', selectedCar.stats.speed)}
              ${this._statBar('Acceleration', selectedCar.stats.accel)}
              ${this._statBar('Handling', selectedCar.stats.handling)}
              ${this._statBar('Drift', selectedCar.stats.drift)}
            </div>
            <h4>PAINT COLOR</h4>
            <div class="color-swatches">
              ${PAINT_COLORS.map((col) => `
                <button class="swatch ${this.settings.paintColor === col.hex ? 'selected' : ''}"
                  data-color="${col.hex}"
                  title="${col.name}"
                  style="background:#${col.hex.toString(16).padStart(6, '0')}">
                </button>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeTab === 'weather') {
      return `
        <h3>WEATHER & ATMOSPHERE</h3>
        <div class="option-grid">
          ${WEATHER_PRESETS.map((w) => `
            <button class="option-card ${this.settings.weather === w.id ? 'selected' : ''}" data-weather="${w.id}">
              <strong>${w.label}</strong>
              <span>Rain: ${Math.round(w.rain * 100)}% • Road Wetness: ${Math.round(w.wetness * 100)}%</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    if (this.activeTab === 'graphics') {
      return `
        <h3>GRAPHICS & OPTIMIZATION</h3>
        <div class="option-grid">
          ${Object.entries(GRAPHICS_PRESETS).map(([key, g]) => `
            <button class="option-card ${this.settings.graphics === key ? 'selected' : ''}" data-gfx="${key}">
              <strong>${g.label}</strong>
              <span>Traffic: ${g.trafficCount} • Pedestrians: ${g.pedestrianCount}</span>
            </button>
          `).join('')}
        </div>
        <div class="toggle-list">
          <label><input type="checkbox" id="chk-dynres" ${this.settings.dynamicResolution ? 'checked' : ''} /> Adaptive Dynamic Resolution Scaling</label>
          <label><input type="checkbox" id="chk-perf" ${this.settings.showPerfPanel ? 'checked' : ''} /> Show Performance Monitor Panel</label>
          <label><input type="checkbox" id="chk-compare" ${this.settings.comparisonBasic ? 'checked' : ''} /> Before/After Comparison: Basic Environment Mode</label>
        </div>
      `;
    }

    if (this.activeTab === 'audio') {
      return `
        <h3>PROCEDURAL WEB AUDIO SETTINGS</h3>
        <div class="audio-controls">
          <label>Master Volume: <strong id="vol-label">${Math.round(this.settings.volume * 100)}%</strong></label>
          <input type="range" id="rng-volume" min="0" max="100" value="${Math.round(this.settings.volume * 100)}" />
          <label><input type="checkbox" id="chk-mute" ${this.settings.muted ? 'checked' : ''} /> Mute All Audio</label>
          <p class="hint">All engine, tire, drift, rain, passing traffic, and city hum sounds are synthesized in real time using the browser Web Audio API.</p>
        </div>
      `;
    }

    if (this.activeTab === 'controls') {
      return `
        <h3>KEYBOARD & TOUCH CONTROLS</h3>
        <div class="controls-table">
          <div><span>W / Arrow Up</span><strong>Accelerate</strong></div>
          <div><span>S / Arrow Down</span><strong>Brake / Reverse</strong></div>
          <div><span>A / Arrow Left</span><strong>Steer Left</strong></div>
          <div><span>D / Arrow Right</span><strong>Steer Right</strong></div>
          <div><span>Space</span><strong>Handbrake / Drift</strong></div>
          <div><span>Shift / N</span><strong>Nitrous Boost</strong></div>
          <div><span>C</span><strong>Cycle Camera (5 Views)</strong></div>
          <div><span>L</span><strong>Headlights (Low / High / Off)</strong></div>
          <div><span>B</span><strong>Look Behind</strong></div>
          <div><span>R</span><strong>Reset to Nearest Road</strong></div>
          <div><span>M</span><strong>Toggle Mini-Map</strong></div>
          <div><span>V</span><strong>Cycle Weather</strong></div>
          <div><span>T</span><strong>Cinematic City Tour</strong></div>
          <div><span>Esc</span><strong>Pause / Main Menu</strong></div>
        </div>
        <div class="toggle-list">
          <label><input type="checkbox" id="chk-touch" ${this.settings.touchControls ? 'checked' : ''} /> Show Mobile Touch Controls Overlay</label>
        </div>
      `;
    }

    return `
      <h3>ABOUT ASTERION</h3>
      <p><strong>ASTERION</strong> is an original open-world 3D racing game built with Three.js, Vite, and the Web Audio API.</p>
      <ul class="about-list">
        <li>4 original procedural sports cars with steerable/rotating wheels and full cockpit interiors.</li>
        <li>900m × 900m city with Downtown, Industrial Zone, Residential Zone, bridges, and a neon canal waterfall.</li>
        <li>Zero external paid APIs, zero copyrighted assets, 100% procedural geometry, shaders, and audio.</li>
        <li>Licensed under MIT dependencies (Three.js & Vite).</li>
      </ul>
    `;
  }

  _statBar(label, val) {
    return `
      <div class="stat-row">
        <span>${label}</span>
        <div class="stat-track"><div class="stat-fill" style="width:${val}%"></div></div>
        <strong>${val}</strong>
      </div>
    `;
  }

  _bindTabEvents() {
    this.el.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.mode = btn.dataset.mode;
        this.callbacks.onSettingsChanged?.();
        this.render();
      });
    });

    const startBtn = this.el.querySelector('#btn-start-game');
    if (startBtn) startBtn.addEventListener('click', () => this.callbacks.onStartGame?.());

    const restartBtn = this.el.querySelector('#btn-restart-mode');
    if (restartBtn) restartBtn.addEventListener('click', () => this.callbacks.onRestartSession?.());

    this.el.querySelectorAll('[data-car]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.carId = btn.dataset.car;
        const spec = CAR_SPECS.find((c) => c.id === this.settings.carId);
        if (spec) this.settings.paintColor = spec.defaultColor;
        this.callbacks.onCarChanged?.();
        this.render();
      });
    });

    this.el.querySelectorAll('[data-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.paintColor = Number(btn.dataset.color);
        this.callbacks.onCarChanged?.();
        this.render();
      });
    });

    this.el.querySelectorAll('[data-weather]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.weather = btn.dataset.weather;
        this.callbacks.onSettingsChanged?.();
        this.render();
      });
    });

    this.el.querySelectorAll('[data-gfx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.graphics = btn.dataset.gfx;
        this.callbacks.onSettingsChanged?.();
        this.render();
      });
    });

    const chkDyn = this.el.querySelector('#chk-dynres');
    if (chkDyn) chkDyn.addEventListener('change', (e) => {
      this.settings.dynamicResolution = e.target.checked;
      this.callbacks.onSettingsChanged?.();
    });

    const chkPerf = this.el.querySelector('#chk-perf');
    if (chkPerf) chkPerf.addEventListener('change', (e) => {
      this.settings.showPerfPanel = e.target.checked;
      this.callbacks.onSettingsChanged?.();
    });

    const chkComp = this.el.querySelector('#chk-compare');
    if (chkComp) chkComp.addEventListener('change', (e) => {
      this.settings.comparisonBasic = e.target.checked;
      this.callbacks.onSettingsChanged?.();
    });

    const rngVol = this.el.querySelector('#rng-volume');
    if (rngVol) rngVol.addEventListener('input', (e) => {
      this.settings.volume = Number(e.target.value) / 100;
      const lbl = this.el.querySelector('#vol-label');
      if (lbl) lbl.textContent = `${e.target.value}%`;
      this.callbacks.onSettingsChanged?.();
    });

    const chkMute = this.el.querySelector('#chk-mute');
    if (chkMute) chkMute.addEventListener('change', (e) => {
      this.settings.muted = e.target.checked;
      this.callbacks.onSettingsChanged?.();
    });

    const chkTouch = this.el.querySelector('#chk-touch');
    if (chkTouch) chkTouch.addEventListener('change', (e) => {
      this.settings.touchControls = e.target.checked;
      this.callbacks.onSettingsChanged?.();
    });
  }
}
