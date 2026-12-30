import * as THREE from 'three';

const GRAVITY = 28;

export class SistemaProyectiles {
  constructor(scene, vfx) {
    this.group = new THREE.Group();
    this.group.name = 'ProjectilesGroup';
    scene.add(this.group);

    this.vfx = vfx;
    this.projectiles = [];

    this._shellGeo = new THREE.SphereGeometry(0.32, 8, 8);
    this._missileGeo = new THREE.ConeGeometry(0.24, 1.9, 8);
    this._missileGeo.rotateX(Math.PI / 2);
    this._torpGeo = new THREE.CylinderGeometry(0.18, 0.18, 2.1, 8);
    this._torpGeo.rotateX(Math.PI / 2);

    this._shellMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    this._missileMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    this._torpMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  }

  fireGuns(attacker, target) {
    if (!attacker.alive || !attacker.spec.hasGuns || attacker.cooldowns.guns > 0) return false;
    if (!target || !target.alive || target.isSubmerged) return false;

    attacker.cooldowns.guns = attacker.spec.gunCooldown;
    attacker.triggerRecoil();

    const origin = new THREE.Vector3();
    for (const turret of attacker.turrets) {
      for (const muzzle of turret.muzzlePoints) {
        muzzle.getWorldPosition(origin);
        this.vfx.spawnMuzzleFlash(origin);

        // Solución balística parabólica con ligera dispersión realista
        const aimPos = target.position.clone().add(
          new THREE.Vector3((Math.random() - 0.5) * 7, 1.5, (Math.random() - 0.5) * 7)
        );
        const dx = aimPos.x - origin.x;
        const dz = aimPos.z - origin.z;
        const horizDist = Math.max(10, Math.hypot(dx, dz));
        const flightTime = THREE.MathUtils.clamp(horizDist / 95, 0.5, 4.2);

        const vx = dx / flightTime;
        const vz = dz / flightTime;
        const vy = (aimPos.y - origin.y + 0.5 * GRAVITY * flightTime * flightTime) / flightTime;

        const mesh = new THREE.Mesh(this._shellGeo, this._shellMat);
        mesh.position.copy(origin);
        this.group.add(mesh);

        this.projectiles.push({
          kind: 'shell',
          mesh,
          pos: origin.clone(),
          vel: new THREE.Vector3(vx, vy, vz),
          attacker,
          target,
          damage: attacker.spec.gunDamage / Math.max(1, attacker.turrets.length),
          age: 0,
          trailTimer: 0,
        });
      }
    }
    return true;
  }

  fireVLS(attacker, target) {
    if (!attacker.alive || !attacker.spec.hasVLS || attacker.cooldowns.vls > 0) return false;
    if (!target || !target.alive || target.isSubmerged) return false;

    attacker.cooldowns.vls = attacker.spec.vlsCooldown;
    const count = Math.min(2, Math.max(1, attacker.vlsPoints.length));
    const origin = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      const pt = attacker.vlsPoints[i % attacker.vlsPoints.length];
      if (pt) {
        pt.getWorldPosition(origin);
      } else {
        origin.copy(attacker.group.position).add(new THREE.Vector3(0, 3, 0));
      }

      this.vfx.spawnMuzzleFlash(origin);
      const mesh = new THREE.Mesh(this._missileGeo, this._missileMat);
      mesh.position.copy(origin);
      this.group.add(mesh);

      this.projectiles.push({
        kind: 'vls',
        mesh,
        pos: origin.clone(),
        vel: new THREE.Vector3((Math.random() - 0.5) * 4, 24, (Math.random() - 0.5) * 4),
        attacker,
        target,
        damage: attacker.spec.vlsDamage / count,
        age: 0,
        trailTimer: 0,
      });
    }
    return true;
  }

  fireTorpedoes(attacker, target) {
    if (!attacker.alive || !attacker.spec.hasTorpedoes || attacker.cooldowns.torp > 0) return false;
    if (!target || !target.alive) return false;

    attacker.cooldowns.torp = attacker.spec.torpCooldown;
    const origin = new THREE.Vector3();
    const pt = attacker.torpPoints[0];
    if (pt) {
      pt.getWorldPosition(origin);
    } else {
      origin.copy(attacker.position);
    }
    origin.y = -0.35;

    const dir = new THREE.Vector3(
      target.position.x - origin.x,
      0,
      target.position.z - origin.z
    ).normalize();

    const mesh = new THREE.Mesh(this._torpGeo, this._torpMat);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.group.add(mesh);

    this.projectiles.push({
      kind: 'torp',
      mesh,
      pos: origin.clone(),
      vel: dir.multiplyScalar(32),
      attacker,
      target,
      damage: attacker.spec.torpDamage,
      age: 0,
      trailTimer: 0,
    });
    return true;
  }

  update(dt, allShips, onHit, onSunk) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      p.trailTimer -= dt;

      if (p.kind === 'shell') {
        p.vel.y -= GRAVITY * dt;
        p.pos.addScaledVector(p.vel, dt);
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.05;
          this.vfx.spawnSmokeTrail(p.pos, 0xfef08a, 0.22);
        }
      } else if (p.kind === 'vls') {
        // Fase 1: ascenso vertical -> Fase 2: crucero guiado sea-skimming
        if (p.age > 0.65 && p.target && p.target.alive) {
          const desired = p.target.position.clone();
          desired.y = p.pos.distanceTo(p.target.position) > 45 ? 12 : 2.2;
          const dir = desired.sub(p.pos).normalize();
          p.vel.lerp(dir.multiplyScalar(62), Math.min(1, dt * 4.5));
        }
        p.pos.addScaledVector(p.vel, dt);
        p.mesh.lookAt(p.pos.clone().add(p.vel));
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.04;
          this.vfx.spawnSmokeTrail(p.pos, 0xe2e8f0, 0.42);
        }
      } else if (p.kind === 'torp') {
        if (p.target && p.target.alive) {
          const dir = new THREE.Vector3(
            p.target.position.x - p.pos.x,
            0,
            p.target.position.z - p.pos.z
          ).normalize();
          p.vel.lerp(dir.multiplyScalar(32), Math.min(1, dt * 1.6));
        }
        p.pos.addScaledVector(p.vel, dt);
        p.pos.y = -0.3;
        p.mesh.lookAt(p.pos.clone().add(p.vel));
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.07;
          this.vfx.spawnSmokeTrail(new THREE.Vector3(p.pos.x, 0.15, p.pos.z), 0xa7f3d0, 0.45);
        }
      }

      p.mesh.position.copy(p.pos);

      // Comprobación de impacto contra buques del bando contrario
      let hitShip = null;
      for (const ship of allShips) {
        if (!ship.alive || ship.isEnemy === p.attacker.isEnemy) continue;
        if (ship.isSubmerged && p.kind !== 'torp') continue;
        const hitRadius = ship.spec.length * 0.36;
        const dx = p.pos.x - ship.position.x;
        const dz = p.pos.z - ship.position.z;
        const dy = Math.abs(p.pos.y - (ship.isSubmerged ? -2 : 2.2));
        if (Math.hypot(dx, dz) < hitRadius && dy < 7.5) {
          hitShip = ship;
          break;
        }
      }

      if (hitShip) {
        this.vfx.spawnExplosion(p.pos, p.kind === 'shell' ? 0.9 : 1.35);
        hitShip.takeDamage(p.damage, this.vfx, onSunk);
        if (onHit) onHit(p.attacker, hitShip, p.kind, Math.round(p.damage));
        this._removeAt(i);
        continue;
      }

      // Impacto en el agua (salpicadura) o tiempo expirado
      if ((p.kind !== 'torp' && p.pos.y <= 0) || p.age > 14) {
        if (p.kind !== 'torp' && p.pos.y <= 0) {
          this.vfx.spawnWaterSplash(p.pos, p.kind === 'vls' ? 1.4 : 1.0);
        }
        this._removeAt(i);
      }
    }
  }

  _removeAt(index) {
    const p = this.projectiles[index];
    this.group.remove(p.mesh);
    this.projectiles.splice(index, 1);
  }

  clear() {
    for (const p of this.projectiles) {
      this.group.remove(p.mesh);
    }
    this.projectiles.length = 0;
  }
}
