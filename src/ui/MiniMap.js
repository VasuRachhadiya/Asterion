import {
  MAJOR_ROADS_X,
  MAJOR_ROADS_Z,
  BRIDGE_ZS,
  BRIDGE_HALF_SPAN,
  CENTRAL_PARK,
  WORLD_HALF_SIZE,
  getRiverCenterX
} from '../city/CityLayout.js';

const LANDMARK_ICONS = [
  { x: 100, z: -200, label: 'H', color: '#ff3b5c' }, // Hospital
  { x: 100, z: 0,    label: 'P', color: '#38bdf8' }, // Police
  { x: 100, z: 400,  label: 'S', color: '#facc15' }, // School
  { x: 300, z: -200, label: 'M', color: '#ff2a85' }, // Mall
  { x: -20, z: -240, label: 'F', color: '#00f0ff' }, // Fuel
  { x: 300, z: 400,  label: '!', color: '#ef4444' }, // Fire Dept
  { x: 645, z: -100, label: 'R', color: '#22d3ee' }, // Railway
  { x: 100, z: 200,  label: 'A', color: '#d946ef' }  // Amusement Park
];

export class MiniMap {
  constructor(container) {
    this.wrapper = document.createElement('div');
    this.wrapper.className = 'minimap-box';

    this.canvas = document.createElement('canvas');
    this.canvas.width = 182;
    this.canvas.height = 182;
    this.ctx = this.canvas.getContext('2d');
    this.wrapper.appendChild(this.canvas);

    const label = document.createElement('div');
    label.className = 'minimap-label';
    label.textContent = 'ASTERION METRO [M]';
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

    // Subtle district backdrop
    ctx.fillStyle = 'rgba(0, 184, 255, 0.11)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
    ctx.fillRect(0, toMap(100), w, h - toMap(100));

    // Central Park
    ctx.fillStyle = 'rgba(22, 163, 74, 0.38)';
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

    // Rail Line
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(toMap(645), toMap(-720));
    ctx.lineTo(toMap(645), toMap(720));
    ctx.stroke();
    ctx.setLineDash([]);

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

    // Bridges highlight
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    for (const bz of BRIDGE_ZS) {
      const rx = getRiverCenterX(bz);
      ctx.beginPath();
      ctx.moveTo(toMap(rx - BRIDGE_HALF_SPAN), toMap(bz));
      ctx.lineTo(toMap(rx + BRIDGE_HALF_SPAN), toMap(bz));
      ctx.stroke();
    }

    // Landmark Badges
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const lm of LANDMARK_ICONS) {
      const lx = toMap(lm.x);
      const lz = toMap(lm.z);
      ctx.fillStyle = '#090e1c';
      ctx.beginPath();
      ctx.arc(lx, lz, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lm.color;
      ctx.fillText(lm.label, lx, lz + 0.5);
    }

    // Time trial checkpoint
    if (checkpoint) {
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(toMap(checkpoint.x), toMap(checkpoint.z), 6.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Traffic dots
    if (trafficVehicles) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
      for (let i = 0; i < trafficVehicles.length; i++) {
        const t = trafficVehicles[i];
        if (!t.visible) continue;
        ctx.fillRect(toMap(t.x) - 1.3, toMap(t.z) - 1.3, 2.6, 2.6);
      }
    }

    // Player arrow + subtle heading view cone
    const px = toMap(playerCar.physics.x);
    const pz = toMap(playerCar.physics.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-playerCar.physics.heading + Math.PI);

    ctx.fillStyle = 'rgba(0, 229, 255, 0.18)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-10, -18);
    ctx.lineTo(10, -18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
