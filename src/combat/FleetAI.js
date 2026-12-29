import * as THREE from 'three';

export class FleetAI {
  constructor() {
    this._thinkTimer = 0;
  }

  update(dt, alliedShips, enemyShips, projectiles, autoFireAllies) {
    this._thinkTimer -= dt;
    if (this._thinkTimer > 0) return;
    this._thinkTimer = 0.65;

    const liveAllies = alliedShips.filter((s) => s.alive);
    const liveEnemies = enemyShips.filter((s) => s.alive);
    if (liveAllies.length === 0 || liveEnemies.length === 0) return;

    // IA de la flota hostil
    for (const enemy of liveEnemies) {
      if (!enemy.target || !enemy.target.alive) {
        enemy.target = this._findClosest(enemy, liveAllies);
      }

      if (!enemy.waypoint && enemy.target) {
        const dist = enemy.position.distanceTo(enemy.target.position);
        if (dist > 155 || Math.random() < 0.25) {
          const offset = new THREE.Vector3(
            (Math.random() - 0.5) * 90,
            0,
            -65 - Math.random() * 65
          );
          enemy.setWaypoint(enemy.target.position.clone().add(offset));
        }
      }

      if (enemy.target && enemy.target.alive) {
        const dist = enemy.position.distanceTo(enemy.target.position);
        if (dist < 260) {
          projectiles.fireGuns(enemy, enemy.target);
        }
        if (dist < 320 && Math.random() < 0.45) {
          projectiles.fireVLS(enemy, enemy.target);
        }
        if (dist < 190 && enemy.spec.hasTorpedoes) {
          projectiles.fireTorpedoes(enemy, enemy.target);
        }
      }
    }

    // Fuego automático opcional de la flota aliada
    if (autoFireAllies) {
      for (const ally of liveAllies) {
        if (!ally.target || !ally.target.alive) {
          ally.target = this._findClosest(ally, liveEnemies);
        }
        if (ally.target && ally.target.alive) {
          const dist = ally.position.distanceTo(ally.target.position);
          if (dist < 280) {
            projectiles.fireGuns(ally, ally.target);
          }
          if (dist < 340 && Math.random() < 0.3) {
            projectiles.fireVLS(ally, ally.target);
          }
          if (dist < 190 && ally.spec.hasTorpedoes && Math.random() < 0.35) {
            projectiles.fireTorpedoes(ally, ally.target);
          }
        }
      }
    }
  }

  _findClosest(ship, candidates) {
    let best = null;
    let bestDist = Infinity;
    for (const c of candidates) {
      if (c.isSubmerged && !ship.spec.hasTorpedoes) continue;
      const d = ship.position.distanceTo(c.position);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best || candidates[0];
  }
}
