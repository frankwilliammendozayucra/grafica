export class RenderizadorRadar {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sweepAngle = 0;
    this.worldRadius = 280;
  }

  render(dt, allShips, selectedShip, projectiles) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const maxR = w / 2 - 4;

    this.sweepAngle = (this.sweepAngle + dt * 1.8) % (Math.PI * 2);

    ctx.clearRect(0, 0, w, h);

    // Anillos concéntricos y ejes
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1;
    for (let r = maxR / 3; r <= maxR; r += maxR / 3) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx, 4);
    ctx.lineTo(cx, h - 4);
    ctx.moveTo(4, cy);
    ctx.lineTo(w - 4, cy);
    ctx.stroke();

    // Barrido rotativo verde/cian
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.sweepAngle);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, maxR);
    grad.addColorStop(0, 'rgba(16, 185, 129, 0.35)');
    grad.addColorStop(1, 'rgba(16, 185, 129, 0.02)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, maxR, -0.45, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(maxR, 0);
    ctx.stroke();
    ctx.restore();

    const toRadar = (wx, wz) => ({
      x: cx + (wx / this.worldRadius) * maxR,
      y: cy + (wz / this.worldRadius) * maxR,
    });

    // Proyectiles activos
    ctx.fillStyle = '#fbbf24';
    for (const p of projectiles) {
      const pt = toRadar(p.pos.x, p.pos.z);
      ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
    }

    // Contactos navales
    for (const ship of allShips) {
      if (!ship.alive) continue;
      if (ship.isEnemy && ship.isSubmerged) continue;

      const pt = toRadar(ship.position.x, ship.position.z);
      const distFromCenter = Math.hypot(pt.x - cx, pt.y - cy);
      if (distFromCenter > maxR - 3) continue;

      // Línea de waypoint para el buque seleccionado
      if (ship === selectedShip && ship.waypoint) {
        const wp = toRadar(ship.waypoint.x, ship.waypoint.z);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(wp.x, wp.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, ship === selectedShip ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = ship === selectedShip ? '#ffffff' : ship.isEnemy ? '#f43f5e' : '#38bdf8';
      ctx.fill();
    }
  }
}
