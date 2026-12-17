import { MAJOR_ROADS, CANAL_Z, WORLD_HALF_SIZE } from '../city/CityLayout.js';

export class MiniMap {
  constructor(container) {
    this.wrapper = document.createElement('div');
    this.wrapper.className = 'minimap-box';

    this.canvas = document.createElement('canvas');
    this.canvas.width = 168;
    this.canvas.height = 168;
    this.ctx = this.canvas.getContext('2d');
    this.wrapper.appendChild(this.canvas);

    const label = document.createElement('div');
    label.className = 'minimap-label';
    label.textContent = 'CITY MAP [M]';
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

    // District tinting
    // Industrial (x < -150)
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.fillRect(0, 0, toMap(-150), h);
    // Downtown (x >= -150, z < CANAL_Z)
    ctx.fillStyle = 'rgba(0, 184, 255, 0.14)';
    ctx.fillRect(toMap(-150), 0, w - toMap(-150), toMap(CANAL_Z));
    // Residential (x >= -150, z >= CANAL_Z)
    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
    ctx.fillRect(toMap(-150), toMap(CANAL_Z), w - toMap(-150), h - toMap(CANAL_Z));

    // Canal
    ctx.fillStyle = '#074666';
    ctx.fillRect(0, toMap(CANAL_Z) - 2.5, w, 5);

    // Roads
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2.5;
    for (const r of MAJOR_ROADS) {
      const p = toMap(r);
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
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
