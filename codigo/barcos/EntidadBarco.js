import * as THREE from 'three';
import { buildWarshipModel } from './ConstructorBarcos.js';

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class EntidadBarco {
  constructor(rosterEntry, spec, isEnemy, materials) {
    this.id = rosterEntry.id;
    this.code = rosterEntry.code;
    this.name = rosterEntry.name;
    this.spec = spec;
    this.isEnemy = isEnemy;

    this.hp = spec.maxHp;
    this.maxHp = spec.maxHp;
    this.alive = true;
    this.sinkingProgress = 0;

    // Cinemática naval
    this.position = new THREE.Vector3(...rosterEntry.pos);
    this.heading = isEnemy ? Math.PI : 0; // 0 = mirando hacia -Z (norte)
    this.speed = 0;
    this.waypoint = null;

    // Estado submarino
    this.isSubmerged = false;
    this.currentDepth = 0;

    // Combate y colisiones
    this.target = null;
    this.cooldowns = { guns: 0, vls: 0, torp: 0 };
    this.collisionCooldown = 0;
    this.collisionRoll = 0;
    this._fireSmokeTimer = 0;

    // Construcción 3D
    const built = buildWarshipModel(spec, isEnemy, materials);
    this.group = built.group;
    this.turrets = built.turrets;
    this.radars = built.radars;
    this.vlsPoints = built.vlsPoints;
    this.torpPoints = built.torpPoints;
    this.heliSlots = built.heliSlots || [];
    this.selectionRing = built.selectionRing;
    this.modelTick = built.tick || null;

    this.group.position.copy(this.position);
    this.group.rotation.y = this.heading;
    this.group.userData.shipEntity = this;
  }

  setSelected(selected) {
    this.selectionRing.visible = selected;
  }

  mountHelicopterModel(modelTemplate) {
    for (const { slot, scale } of this.heliSlots) {
      slot.clear();
      const clone = modelTemplate.clone(true);
      clone.scale.setScalar(scale);
      slot.add(clone);
    }
  }

  setWaypoint(vec3) {
    if (!this.alive) return;
    this.waypoint = new THREE.Vector3(vec3.x, 0, vec3.z);
  }

  toggleSubmerge() {
    if (!this.spec.isSubmarine || !this.alive) return false;
    this.isSubmerged = !this.isSubmerged;
    return this.isSubmerged;
  }

  takeDamage(amount, vfx, onSunk) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) {
      this.alive = false;
      this.waypoint = null;
      this.selectionRing.visible = false;
      vfx.spawnExplosion(this.position.clone().add(new THREE.Vector3(0, 2.5, 0)), 2.2);
      if (onSunk) onSunk(this);
    }
  }

  update(dt, ocean, vfx, driveInput = null) {
    // Cooldowns
    this.cooldowns.guns = Math.max(0, this.cooldowns.guns - dt);
    this.cooldowns.vls = Math.max(0, this.cooldowns.vls - dt);
    this.cooldowns.torp = Math.max(0, this.cooldowns.torp - dt);
    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    this.collisionRoll = THREE.MathUtils.lerp(this.collisionRoll, 0, Math.min(1, dt * 4));

    // Animación de hundimiento
    if (!this.alive) {
      this.sinkingProgress = Math.min(1, this.sinkingProgress + dt * 0.14);
      this.group.position.y -= dt * 1.4;
      this.group.rotation.z += dt * 0.18;
      this.group.rotation.x += dt * 0.08;
      if (this.sinkingProgress >= 1) {
        this.group.visible = false;
      }
      return;
    }

    // Rotación de radares
    for (const r of this.radars) {
      r.rotation.y += dt * 2.4;
    }

    // Navegación manual (W/A/S/D) o piloto automático hacia waypoint
    let targetSpeed = 0;
    let turnDelta = 0;
    const hasManualInput = driveInput && (driveInput.throttle !== 0 || driveInput.steer !== 0);

    if (hasManualInput) {
      this.waypoint = null;
      // Giro más ágil en control manual con teclado (permite virar incluso desde parado)
      turnDelta = driveInput.steer * this.spec.turnRate * 1.45 * dt;
      this.heading = normalizeAngle(this.heading + turnDelta);
      targetSpeed = driveInput.throttle * this.spec.maxSpeed;
    } else if (this.waypoint) {
      const dx = this.waypoint.x - this.position.x;
      const dz = this.waypoint.z - this.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 6) {
        this.waypoint = null;
      } else {
        const desiredHeading = Math.atan2(-dx, -dz);
        const angleDiff = normalizeAngle(desiredHeading - this.heading);
        const maxTurn = this.spec.turnRate * dt;
        turnDelta = THREE.MathUtils.clamp(angleDiff, -maxTurn, maxTurn);
        this.heading = normalizeAngle(this.heading + turnDelta);
        targetSpeed = this.spec.maxSpeed * (Math.abs(angleDiff) > 1.2 ? 0.55 : 1.0);
      }
    }

    const accelRate = hasManualInput ? 3.2 : 1.8;
    this.speed = THREE.MathUtils.lerp(this.speed, targetSpeed, Math.min(1, dt * accelRate));
    this.position.x += -Math.sin(this.heading) * this.speed * dt;
    this.position.z += -Math.cos(this.heading) * this.speed * dt;

    // Profundidad de submarino
    const desiredDepth = this.isSubmerged ? -5.2 : 0;
    this.currentDepth = THREE.MathUtils.lerp(this.currentDepth, desiredDepth, Math.min(1, dt * 1.4));

    // Flotabilidad real sobre el oleaje Gerstner (cabeceo y balanceo)
    const halfL = this.spec.length * 0.42;
    const halfW = this.spec.beam * 0.45;
    const fwdX = -Math.sin(this.heading);
    const fwdZ = -Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);

    const hCenter = ocean.getWaveHeight(this.position.x, this.position.z);
    const hBow = ocean.getWaveHeight(this.position.x + fwdX * halfL, this.position.z + fwdZ * halfL);
    const hStern = ocean.getWaveHeight(this.position.x - fwdX * halfL, this.position.z - fwdZ * halfL);
    const hPort = ocean.getWaveHeight(this.position.x - rightX * halfW, this.position.z - rightZ * halfW);
    const hStbd = ocean.getWaveHeight(this.position.x + rightX * halfW, this.position.z + rightZ * halfW);

    const bs = this.spec.buoyancyScale * (this.isSubmerged ? 0.15 : 1.0);
    const pitch = Math.atan2(hBow - hStern, halfL * 2) * bs;
    const roll = Math.atan2(hPort - hStbd, halfW * 2) * bs - turnDelta * 1.6 + this.collisionRoll;

    this.group.position.set(this.position.x, hCenter * 0.65 + this.currentDepth, this.position.z);
    this.group.rotation.order = 'YXZ';
    this.group.rotation.y = this.heading;
    this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, pitch, Math.min(1, dt * 5));
    this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, roll, Math.min(1, dt * 5));

    // Seguimiento de torretas y recuperación de retroceso
    this._updateTurrets(dt);

    // Animación propia del modelo (estelas shader, rocío de proa/popa)
    if (this.modelTick) {
      this.modelTick(dt, this);
    }

    // Humo de daño si HP < 45%
    if (this.hp < this.maxHp * 0.45 && !this.isSubmerged) {
      this._fireSmokeTimer -= dt;
      if (this._fireSmokeTimer <= 0) {
        this._fireSmokeTimer = 0.28;
        vfx.spawnDamageSmoke(this.group.position.clone().add(new THREE.Vector3(0, 3.2, 0)));
      }
    }
  }

  _updateTurrets(dt) {
    let desiredWorldYaw = this.heading;
    let desiredPitch = 0.12;

    if (this.target && this.target.alive) {
      const dx = this.target.position.x - this.position.x;
      const dz = this.target.position.z - this.position.z;
      const dist = Math.hypot(dx, dz);
      desiredWorldYaw = Math.atan2(-dx, -dz);
      desiredPitch = THREE.MathUtils.clamp(0.08 + dist * 0.0011, 0.08, 0.48);
    }

    const localTargetYaw = normalizeAngle(desiredWorldYaw - this.heading);

    for (const turret of this.turrets) {
      const yawDiff = normalizeAngle(localTargetYaw - turret.group.rotation.y);
      turret.group.rotation.y = normalizeAngle(
        turret.group.rotation.y + THREE.MathUtils.clamp(yawDiff, -dt * 1.4, dt * 1.4)
      );

      turret.barrelPivot.rotation.x = THREE.MathUtils.lerp(
        turret.barrelPivot.rotation.x,
        desiredPitch,
        Math.min(1, dt * 3.5)
      );

      // Recuperación hidráulica del retroceso de cañones
      if (turret.recoilOffset > 0.001) {
        turret.recoilOffset = THREE.MathUtils.lerp(turret.recoilOffset, 0, Math.min(1, dt * 6.5));
        for (const bm of turret.barrelMeshes) {
          bm.position.z = turret.recoilOffset;
        }
      }
    }
  }

  triggerRecoil() {
    for (const turret of this.turrets) {
      turret.recoilOffset = 0.65;
      for (const bm of turret.barrelMeshes) {
        bm.position.z = turret.recoilOffset;
      }
    }
  }
}
