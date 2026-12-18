import {
  MAJOR_ROADS_X,
  MAJOR_ROADS_Z,
  BRIDGE_ZS,
  BRIDGE_HALF_SPAN,
  CENTRAL_PARK,
  WORLD_HALF_SIZE,
  getRiverCenterX
} from '../city/CityLayout.js';

export class MiniMap {
  constructor(container) {
    this.wrapper = document.createElement('div');
    this.wrapper.className = 'minimap-box';

    this.canvas = document.createElement('canvas');
    this.canvas.width = 176;
    this.canvas.height = 176;
    this.ctx = this.canvas.getContext('2d');
    this.wrapper.appendChild(this.canvas);

    const label = document.createElement('div');
    label.className = 'minimap-label';
    label.textContent = 'NYC METRO MAP [M]';
    this.wrapper.appendChild(label);

    container.appendChild(this.wrapper);
  }

  setVisible(visible) {
    this.wrapper.style.display = visible ? 'block' : 'none';
  }

  update(playerCar, trafficVehicles, checkpoint = null) {
    if (this.wrapper.style.display === 'none') return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const scale = w / (WORLD_HALF_SIZE * 2);
    const toMap = (val) => (val + WORLD_HALF_SIZE) * scale;

    ctx.clearRect(0, 0, w, h);

    // Base district tinting
    ctx.fillStyle = 'rgba(0, 184, 255, 0.12)';
    ctx.fillRect(0, 0, w, h);

    // Brooklyn Heights (z > 100)
    ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
    ctx.fillRect(0, toMap(100), w, h - toMap(100));

    // Central Park
    ctx.fillStyle = 'rgba(22, 163, 74, 0.35)';
    ctx.fillRect(
      toMap(CENTRAL_PARK.minX),
      toMap(CENTRAL_PARK.minZ),
      (CENTRAL_PARK.maxX - CENTRAL_PARK.minX) * scale,
      (CENTRAL_PARK.maxZ - CENTRAL_PARK.minZ) * scale
    );

    // Curved River
    ctx.strokeStyle = '#075985';
    ctx.lineWidth = 9;
    ctx.beginPath();
    for (let z = -WORLD_HALF_SIZE; z <= WORLD_HALF_SIZE; z += 40) {
      const mx = toMap(getRiverCenterX(z));
      const mz = toMap(z);
      if (z === -WORLD_HALF_SIZE) ctx.moveTo(mx, mz);
      else ctx.lineTo(mx, mz);
    }
    ctx.stroke();

    // Roads
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    for (const rx of MAJOR_ROADS_X) {
      const p = toMap(rx);
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();
    }
    for (const rz of MAJOR_ROADS_Z) {
      const p = toMap(rz);
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
      ctx.stroke();
    }

    // Highlight Bridges
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    for (const bz of BRIDGE_ZS) {
      const rx = getRiverCenterX(bz);
      ctx.beginPath();
      ctx.moveTo(toMap(rx - BRIDGE_HALF_SPAN), toMap(bz));
      ctx.lineTo(toMap(rx + BRIDGE_HALF_SPAN), toMap(bz));
      ctx.stroke();
    }

    // Time trial checkpoint
    if (checkpoint) {
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(toMap(checkpoint.x), toMap(checkpoint.z), 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Traffic dots
    if (trafficVehicles) {
      ctx.fillStyle = '#fbbf24';
      for (let i = 0; i < trafficVehicles.length; i++) {
        const t = trafficVehicles[i];
        if (!t.visible) continue;
        ctx.fillRect(toMap(t.x) - 1.5, toMap(t.z) - 1.5, 3, 3);
      }
    }

    // Player arrow
    const px = toMap(playerCar.physics.x);
    const pz = toMap(playerCar.physics.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-playerCar.physics.heading + Math.PI);
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
