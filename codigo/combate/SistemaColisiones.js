import * as THREE from 'three';

/**
 * Sistema físico de colisiones casco-a-casco entre barcos.
 * Modela cada buque con 3 esferas alineadas a lo largo de su eslora (proa, centro, popa)
 * para respetar su forma alargada y evitar superposiciones sin muros invisibles laterales.
 */
export class SistemaColisiones {
  constructor() {
    this._spheresA = [
      { x: 0, z: 0, r: 1 },
      { x: 0, z: 0, r: 1 },
      { x: 0, z: 0, r: 1 },
    ];
    this._spheresB = [
      { x: 0, z: 0, r: 1 },
      { x: 0, z: 0, r: 1 },
      { x: 0, z: 0, r: 1 },
    ];
  }

  _fillHullSpheres(ship, out) {
    const r = Math.max(1.4, ship.spec.beam * 0.56);
    const offset = ship.spec.length * 0.30;
    const fwdX = -Math.sin(ship.heading);
    const fwdZ = -Math.cos(ship.heading);

    out[0].x = ship.position.x + fwdX * offset;
    out[0].z = ship.position.z + fwdZ * offset;
    out[0].r = r;

    out[1].x = ship.position.x;
    out[1].z = ship.position.z;
    out[1].r = r * 1.04;

    out[2].x = ship.position.x - fwdX * offset;
    out[2].z = ship.position.z - fwdZ * offset;
    out[2].r = r;
  }

  resolve(ships, vfx, sound, onSunk) {
    const n = ships.length;
    for (let i = 0; i < n; i++) {
      const a = ships[i];
      if (!a.alive) continue;

      for (let j = i + 1; j < n; j++) {
        const b = ships[j];
        if (!b.alive) continue;

        // Un submarino sumergido pasa por debajo de los buques de superficie
        if (Math.abs(a.currentDepth - b.currentDepth) > 2.8) continue;

        // Filtro rápido por distancia máxima de esloras
        const maxDist = (a.spec.length + b.spec.length) * 0.55;
        const quickDx = b.position.x - a.position.x;
        const quickDz = b.position.z - a.position.z;
        if (quickDx * quickDx + quickDz * quickDz > maxDist * maxDist) continue;

        this._fillHullSpheres(a, this._spheresA);
        this._fillHullSpheres(b, this._spheresB);

        let maxPenetration = 0;
        let hitNx = 0;
        let hitNz = 0;
        let contactX = 0;
        let contactZ = 0;

        for (let si = 0; si < 3; si++) {
          const sa = this._spheresA[si];
          for (let sj = 0; sj < 3; sj++) {
            const sb = this._spheresB[sj];
            const dx = sb.x - sa.x;
            const dz = sb.z - sa.z;
            const minSep = sa.r + sb.r;
            const distSq = dx * dx + dz * dz;

            if (distSq < minSep * minSep) {
              const dist = Math.sqrt(distSq) || 0.001;
              const pen = minSep - dist;
              if (pen > maxPenetration) {
                maxPenetration = pen;
                hitNx = dx / dist;
                hitNz = dz / dist;
                contactX = sa.x + hitNx * sa.r;
                contactZ = sa.z + hitNz * sa.r;
              }
            }
          }
        }

        if (maxPenetration > 0) {
          this._applyCollisionResponse(a, b, maxPenetration, hitNx, hitNz, contactX, contactZ, vfx, sound, onSunk);
        }
      }
    }
  }

  _applyCollisionResponse(a, b, penetration, nx, nz, cx, cz, vfx, sound, onSunk) {
    // Reparto de empuje inversamente proporcional al desplazamiento/tonelaje
    const massA = a.spec.length * a.spec.beam;
    const massB = b.spec.length * b.spec.beam;
    const totalMass = massA + massB;
    const ratioA = massB / totalMass;
    const ratioB = massA / totalMass;

    const push = penetration * 1.02;
    a.position.x -= nx * push * ratioA;
    a.position.z -= nz * push * ratioA;
    b.position.x += nx * push * ratioB;
    b.position.z += nz * push * ratioB;

    // Sincronizar grupos de inmediato para que nunca se vean superpuestos en el frame
    a.group.position.x = a.position.x;
    a.group.position.z = a.position.z;
    b.group.position.x = b.position.x;
    b.group.position.z = b.position.z;

    const relSpeed = Math.abs(a.speed) + Math.abs(b.speed);
    a.speed *= 0.45;
    b.speed *= 0.45;

    // Desviar suavemente el rumbo para deslizarse alrededor del otro casco sin atascarse
    const crossA = -Math.sin(a.heading) * nz - -Math.cos(a.heading) * nx;
    a.heading += Math.sign(crossA || 1) * 0.03;
    b.heading -= Math.sign(crossA || 1) * 0.03;

    // Si chocan con velocidad apreciable y pasó el cooldown, aplicar escora, espuma y daño leve
    if (relSpeed > 2.5 && a.collisionCooldown <= 0 && b.collisionCooldown <= 0) {
      a.collisionCooldown = 0.9;
      b.collisionCooldown = 0.9;

      a.collisionRoll = (Math.random() > 0.5 ? 1 : -1) * 0.14 * ratioA;
      b.collisionRoll = (Math.random() > 0.5 ? 1 : -1) * 0.14 * ratioB;

      const hitPos = new THREE.Vector3(cx, 1.2, cz);
      vfx.spawnWaterSplash(hitPos, 0.8);

      // Si chocan bandos opuestos (embestida), daño y chispas de impacto
      if (a.isEnemy !== b.isEnemy) {
        const dmgToA = Math.round(relSpeed * 2.4 * ratioA);
        const dmgToB = Math.round(relSpeed * 2.4 * ratioB);
        vfx.spawnExplosion(hitPos, 0.55);
        a.takeDamage(dmgToA, vfx, onSunk);
        b.takeDamage(dmgToB, vfx, onSunk);
      }
      if (sound) sound.playCannon();
    }
  }
}
