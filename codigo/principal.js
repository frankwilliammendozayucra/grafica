import * as THREE from 'three';
import { Motor } from './nucleo/Motor.js';
import { ControladorCamara } from './nucleo/ControladorCamara.js';
import { GestorEntradas } from './nucleo/GestorEntradas.js';
import { SHIP_CLASSES, ALLIED_FLEET_ROSTER, ENEMY_FLEET_ROSTER } from './configuracion/catalogoBarcos.js';
import { WEATHER_PRESETS } from './configuracion/climas.js';
import { Oceano } from './mundo/Oceano.js';
import { CieloEntorno } from './mundo/CieloEntorno.js';
import { createShipMaterials } from './barcos/materiales.js';
import { createCarrierAircraft } from './barcos/SistemasArmas.js';
import { EntidadBarco } from './barcos/EntidadBarco.js';
import { CargadorModelos } from './barcos/CargadorModelos.js';
import { GestorEfectos } from './combate/GestorEfectos.js';
import { SistemaProyectiles } from './combate/SistemaProyectiles.js';
import { IAFlota } from './combate/IAFlota.js';
import { SistemaColisiones } from './combate/SistemaColisiones.js';
import { GestorInterfaz } from './interfaz/GestorInterfaz.js';
import { MotorSonido } from './sonido/MotorSonido.js';

class AplicacionBatallaNaval {
  constructor() {
    const container = document.getElementById('canvas-container');
    this.engine = new Motor(container);
    // Encuadre panorámico inicial mostrando la flota completa (USS Freedom LCS, Portacontenedores, Portaaviones, Iowa, etc.)
    this.engine.camera.position.set(-72, 36, 172);
    this.engine.controls.target.set(6, 5, 76);
    this.engine.controls.update();

    this.cameraCtrl = new ControladorCamara(this.engine.camera, this.engine.controls);
    this.ocean = new Oceano(this.engine.scene);
    this.sky = new CieloEntorno(this.engine.scene, this.engine.renderer);
    this.vfx = new GestorEfectos(this.engine.scene);
    this.projectiles = new SistemaProyectiles(this.engine.scene, this.vfx);
    this.ai = new IAFlota();
    this.collisions = new SistemaColisiones();
    this.sound = new MotorSonido();

    this.alliedGroup = new THREE.Group();
    this.enemyGroup = new THREE.Group();
    this.airGroup = new THREE.Group();
    this.propsGroup = new THREE.Group();
    this.engine.scene.add(this.alliedGroup, this.enemyGroup, this.airGroup, this.propsGroup);

    this.modelLoader = new CargadorModelos();
    this.heliTemplate = null;
    this.patrolHelis = [];
    this.jetSquadron = [];
    this.buoys = [];

    this.alliedMaterials = createShipMaterials(false);
    this.enemyMaterials = createShipMaterials(true);

    this.alliedShips = [];
    this.enemyShips = [];
    this.selectedShip = null;
    this._selectedIdx = 1;

    this.paused = false;
    this.autoFireAllies = true;
    this.soloContainerMode = false; // Mostrar toda la flota completa por defecto
    this._restartTimer = 0;
    this._jetTrailTimer = 0;

    // Indicador visual discreto de waypoint sobre el agua
    this.waypointMarker = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.5, 32),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    this.waypointMarker.rotation.x = -Math.PI / 2;
    this.waypointMarker.position.y = 0.35;
    this.waypointMarker.visible = false;
    this.engine.scene.add(this.waypointMarker);

    this.hud = new GestorInterfaz({
      onWaveHeightChange: (val) => this.ocean.setWaveHeight(val),
      onWaveSpeedChange: (val) => this.ocean.setWaveSpeed(val),
      onWeatherChange: (key) => this.applyWeather(key),
      onToggleSoloMode: () => this.toggleSoloContainerMode(),
      onNextShip: () => this.cycleNextShip(),
      onSelectShip: (ship) => this.selectShip(ship),
      onAddShip: (type) => this.spawnExtraShip(type),
      onFire: (kind) => this.fireSelectedWeapon(kind),
      onCameraMode: (mode) => this.cameraCtrl.setMode(mode, this.selectedShip),
      onMassiveSalvo: () => this.triggerMassiveSalvo(),
      onToggleSubDive: () => this.toggleSubmarineDive(),
      onTogglePause: () => this.togglePause(),
      onRestart: () => this.resetBattle(),
    });

    this.input = new GestorEntradas(this.engine.renderer.domElement, this.engine.camera, {
      getSelectableGroups: () => [this.alliedGroup, this.enemyGroup],
      onShipClicked: (ship) => this.handleShipClick(ship),
      onOceanWaypoint: (pt) => this.handleOceanWaypoint(pt),
      onWeaponKey: (w) => this.fireSelectedWeapon(w),
      onFireAllSelected: () => this.fireAllSelectedWeapons(),
      onMassiveSalvo: () => this.triggerMassiveSalvo(),
      onPrevShip: () => this.cycleShip(-1),
      onNextShip: () => this.cycleShip(1),
      onCycleTarget: () => this.cycleEnemyTarget(),
      onCycleCameraMode: () => this.hud.cycleCameraModeUI(),
      onCycleWeather: () => this.hud.cycleWeatherUI(),
      onToggleSubDive: () => this.toggleSubmarineDive(),
      onToggleAutoFire: () => { this.autoFireAllies = !this.autoFireAllies; },
      onRestart: () => this.resetBattle(),
      onTogglePause: () => this.togglePause(),
    });

    this.clock = new THREE.Clock();

    this._buildBuoys();
    this._buildJetSquadron();
    this.applyWeather('day');
    this.resetBattle();
    this._loadExternalModels();
    this.engine.renderer.setAnimationLoop(() => this.loop());
  }

  _buildBuoys() {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.25 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45, metalness: 0.25 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const spots = [
      [-115, 45, true], [118, 42, false], [-95, -20, true], [105, -25, false],
      [-55, 165, true], [72, 162, false],
    ];
    for (const [x, z, isRed] of spots) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.4, 12), isRed ? redMat : greenMat);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 3.2, 8), isRed ? redMat : greenMat);
      mast.position.y = 2.0;
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), beaconMat);
      light.position.y = 3.75;
      g.add(base, mast, light);
      g.position.set(x, 0, z);
      this.propsGroup.add(g);
      this.buoys.push({ group: g, x, z });
    }
  }

  _buildJetSquadron() {
    // Escuadrón de 3 cazas F-35C sobrevolando en formación V
    const offsets = [
      { ox: 0, oy: 0, oz: 0 },
      { ox: -9, oy: -1.2, oz: 7 },
      { ox: 9, oy: -1.2, oz: 7 },
    ];
    for (const o of offsets) {
      const jet = createCarrierAircraft(this.alliedMaterials);
      jet.scale.setScalar(2.4);
      this.propsGroup.add(jet);
      this.jetSquadron.push({ mesh: jet, ...o });
    }
  }

  async _loadExternalModels() {
    try {
      const heli = await this.modelLoader.loadNormalizedModel(
        './recursos/modelos/helicoptero-transporte-militar.glb',
        4.4
      );
      this.heliTemplate = heli;
      this._applyHelicopterModels();
      this._spawnPatrolHelicopters();
    } catch (err) {
      console.warn('No se pudo cargar helicoptero-transporte-militar.glb:', err);
    }
  }

  _applyHelicopterModels() {
    if (!this.heliTemplate) return;
    for (const ship of [...this.alliedShips, ...this.enemyShips]) {
      ship.mountHelicopterModel(this.heliTemplate);
    }
  }

  _spawnPatrolHelicopters() {
    this.airGroup.clear();
    this.patrolHelis = [];
    if (!this.heliTemplate) return;

    const configs = [
      { centerX: 45, centerZ: 105, radius: 42, altitude: 17, speed: 0.34, phase: 0 },
      { centerX: -35, centerZ: 88, radius: 48, altitude: 23, speed: -0.27, phase: Math.PI },
      { centerX: 5, centerZ: 30, radius: 68, altitude: 28, speed: 0.22, phase: 1.5 },
    ];
    for (const cfg of configs) {
      const mesh = this.heliTemplate.clone(true);
      mesh.scale.setScalar(1.38);
      this.airGroup.add(mesh);
      this.patrolHelis.push({ mesh, ...cfg });
    }
  }

  applyWeather(key) {
    const preset = WEATHER_PRESETS[key];
    if (!preset) return;
    this.sky.applyPreset(preset, key);
    this.ocean.applyPreset(preset);
    this.hud.setWaveSliders(preset.waveAmplitude, key === 'storm' ? 1.55 : 1.0);
    this.ocean.setWaveSpeed(key === 'storm' ? 1.55 : 1.0);
  }

  resetBattle() {
    this.alliedGroup.clear();
    this.enemyGroup.clear();
    this.projectiles.clear();
    this.vfx.clear();

    this.alliedShips = ALLIED_FLEET_ROSTER.map((entry) => {
      const ship = new EntidadBarco(entry, SHIP_CLASSES[entry.type], false, this.alliedMaterials);
      this.alliedGroup.add(ship.group);
      return ship;
    });

    this.enemyShips = ENEMY_FLEET_ROSTER.map((entry) => {
      const ship = new EntidadBarco(entry, SHIP_CLASSES[entry.type], true, this.enemyMaterials);
      this.enemyGroup.add(ship.group);
      return ship;
    });

    this._restartTimer = 0;
    this._spawnSeq = 1;
    this._selectedIdx = 1;
    this._targetIdx = 0;
    this.hud.hideBanner();
    this.selectShip(this.alliedShips[1]); // Iniciar jugando con USS Freedom (LCS-1)
    this.cameraCtrl.setMode('follow', this.selectedShip);
    this.hud.buildShipChips(this.alliedShips, this.selectedShip);
    this._applyHelicopterModels();
    this._applySoloVisibility();
  }

  spawnExtraShip(type) {
    const spec = SHIP_CLASSES[type];
    if (!spec) return;
    const anchor = this.selectedShip ? this.selectedShip.position : new THREE.Vector3(0, 0, 90);
    const offsetX = (Math.random() - 0.5) * 70;
    const offsetZ = 22 + Math.random() * 25;
    const entry = {
      id: `allied-extra-${Date.now()}-${this._spawnSeq}`,
      type,
      code: `${type}-${10 + this._spawnSeq++}`,
      name: `${spec.className}`,
      pos: [anchor.x + offsetX, 0, anchor.z + offsetZ],
    };
    const ship = new EntidadBarco(entry, spec, false, this.alliedMaterials);
    if (this.heliTemplate) ship.mountHelicopterModel(this.heliTemplate);
    this.alliedShips.push(ship);
    this.alliedGroup.add(ship.group);
    this.hud.buildShipChips(this.alliedShips, this.selectedShip);
    this.selectShip(ship);
    this.cameraCtrl.setMode('follow', ship);
  }

  toggleSoloContainerMode() {
    this.soloContainerMode = !this.soloContainerMode;
    this._applySoloVisibility();
    if (this.soloContainerMode && this.alliedShips[0]) {
      const s = this.alliedShips[0];
      this.engine.camera.position.set(s.position.x - 26, 10.5, s.position.z - 46);
      this.engine.controls.target.set(s.position.x, 6.2, s.position.z);
      this.engine.controls.update();
    }
    return this.soloContainerMode;
  }

  _applySoloVisibility() {
    const solo = this.soloContainerMode;
    for (let i = 0; i < this.alliedShips.length; i++) {
      this.alliedShips[i].group.visible = solo ? i === 0 : this.alliedShips[i].alive;
    }
    this.enemyGroup.visible = !solo;
    this.airGroup.visible = !solo;
    this.propsGroup.visible = !solo;
    this.projectiles.group.visible = !solo;
    if (solo) {
      this.projectiles.clear();
      this.vfx.clear();
      this.ocean.setWaveHeight(0.45);
      this.hud.setWaveSliders(0.45, 0.85);
      this.ocean.setWaveSpeed(0.85);
    }
  }

  cycleNextShip() {
    this.cycleShip(1);
  }

  cycleShip(step = 1) {
    const alive = this.alliedShips.filter((s) => s.alive);
    if (alive.length === 0) return;
    const currentIdx = Math.max(0, alive.indexOf(this.selectedShip));
    const nextIdx = (currentIdx + step + alive.length) % alive.length;
    this.selectShip(alive[nextIdx]);
    if (this.cameraCtrl.mode === 'free') {
      this.cameraCtrl.setMode('follow', this.selectedShip);
    }
  }

  cycleEnemyTarget() {
    const liveEnemies = this.enemyShips.filter((e) => e.alive);
    if (liveEnemies.length === 0 || !this.selectedShip) return;
    this._targetIdx = (this._targetIdx + 1) % liveEnemies.length;
    const target = liveEnemies[this._targetIdx];
    this.selectedShip.target = target;
    this.enemyShips.forEach((e) => e.setSelected(e === target));
  }

  fireAllSelectedWeapons() {
    this.fireSelectedWeapon('guns');
    this.fireSelectedWeapon('vls');
    this.fireSelectedWeapon('torp');
  }

  selectShip(ship) {
    if (!ship || ship.isEnemy) return;
    if (this.selectedShip) this.selectedShip.setSelected(false);
    this.selectedShip = ship;
    this.selectedShip.setSelected(true);
    if (this.cameraCtrl.mode !== 'free') {
      this.cameraCtrl.setMode(this.cameraCtrl.mode, ship);
    }
  }

  handleShipClick(ship) {
    if (!ship.alive) return;
    if (!ship.isEnemy) {
      this.selectShip(ship);
    } else if (this.selectedShip && this.selectedShip.alive) {
      this.selectedShip.target = ship;
      this.enemyShips.forEach((e) => e.setSelected(e === ship));
    }
  }

  handleOceanWaypoint(point) {
    if (!this.selectedShip || !this.selectedShip.alive) return;
    this.selectedShip.setWaypoint(point);
    this.waypointMarker.position.set(point.x, 0.35, point.z);
    this.waypointMarker.visible = true;
  }

  triggerMassiveSalvo() {
    const liveEnemies = this.enemyShips.filter((e) => e.alive);
    if (liveEnemies.length === 0) return;
    for (const ally of this.alliedShips) {
      if (!ally.alive) continue;
      const target = ally.target && ally.target.alive
        ? ally.target
        : liveEnemies[Math.floor(Math.random() * liveEnemies.length)];
      ally.cooldowns.guns = 0;
      ally.cooldowns.vls = 0;
      this.projectiles.fireGuns(ally, target);
      this.projectiles.fireVLS(ally, target);
    }
    this.sound.playCannon();
  }

  fireSelectedWeapon(kind) {
    const ship = this.selectedShip;
    if (!ship || !ship.alive) return;
    if (!ship.target || !ship.target.alive) {
      const liveEnemies = this.enemyShips.filter((e) => e.alive);
      if (liveEnemies.length > 0) ship.target = liveEnemies[0];
    }
    if (!ship.target) return;
    if (kind === 'guns') this.projectiles.fireGuns(ship, ship.target);
    if (kind === 'vls') this.projectiles.fireVLS(ship, ship.target);
    if (kind === 'torp') this.projectiles.fireTorpedoes(ship, ship.target);
  }

  toggleSubmarineDive() {
    if (this.selectedShip && this.selectedShip.spec.isSubmarine && this.selectedShip.alive) {
      this.selectedShip.toggleSubmerge();
      return;
    }
    const sub = this.alliedShips.find((s) => s.spec.isSubmarine && s.alive);
    if (sub) sub.toggleSubmerge();
  }

  togglePause() {
    this.paused = !this.paused;
    this.hud.setPausedUI(this.paused);
  }

  loop() {
    const rawDt = Math.min(this.clock.getDelta(), 0.05);
    const dt = this.paused ? 0 : rawDt;
    const allShips = [...this.alliedShips, ...this.enemyShips];

    if (dt > 0) {
      this.ocean.update(dt);
      this.sky.update(dt, this.ocean.amplitude);

      const driveInput = this.input.getDriveInput();
      for (const ship of allShips) {
        const inputForShip = ship === this.selectedShip ? driveInput : null;
        ship.update(dt, this.ocean, this.vfx, inputForShip);
      }

      // Evitar superposición: colisiones físicas casco-a-casco entre barcos
      if (!this.soloContainerMode) {
        this.collisions.resolve(allShips, this.vfx, this.sound, (sunkShip) => {
          this.engine.addCameraShake(1.6);
          this.sound.playExplosion(1.4);
          if (sunkShip === this.selectedShip) {
            const nextAlive = this.alliedShips.find((s) => s.alive);
            if (nextAlive) this.selectShip(nextAlive);
          }
          this._checkBattleEnd();
        });
      }

      // Boyas flotando sobre las olas Gerstner reales
      for (const b of this.buoys) {
        const wy = this.ocean.getWaveHeight(b.x, b.z);
        const wx = this.ocean.getWaveHeight(b.x + 2, b.z) - wy;
        const wz = this.ocean.getWaveHeight(b.x, b.z + 2) - wy;
        b.group.position.y = wy;
        b.group.rotation.z = -wx * 0.25;
        b.group.rotation.x = wz * 0.25;
      }

      // Escuadrón de 3 cazas F-35C sobrevolando con estelas
      const t = this.sky.skyUniforms.uTime.value;
      const jetAngle = t * 0.28;
      const jx = Math.cos(jetAngle) * 195;
      const jz = Math.sin(jetAngle) * 185;
      const jYaw = Math.atan2(-Math.sin(jetAngle), Math.cos(jetAngle)) + Math.PI;
      this._jetTrailTimer -= dt;
      for (const j of this.jetSquadron) {
        const cosY = Math.cos(jYaw);
        const sinY = Math.sin(jYaw);
        const rx = j.ox * cosY + j.oz * sinY;
        const rz = -j.ox * sinY + j.oz * cosY;
        j.mesh.position.set(jx + rx, 48 + j.oy, jz + rz);
        j.mesh.rotation.y = jYaw;
        j.mesh.rotation.z = 0.35;
        if (!this.soloContainerMode && this._jetTrailTimer <= 0) {
          this.vfx.spawnSmokeTrail(j.mesh.position.clone(), 0xf1f5f9, 0.38);
        }
      }
      if (this._jetTrailTimer <= 0) this._jetTrailTimer = 0.06;

      // Helicópteros .glb en vuelo de patrulla
      for (const h of this.patrolHelis) {
        const angle = t * h.speed + h.phase;
        const nx = h.centerX + Math.cos(angle) * h.radius;
        const nz = h.centerZ + Math.sin(angle) * h.radius;
        const ny = h.altitude + Math.sin(t * 2.2 + h.phase) * 0.9;
        h.mesh.position.set(nx, ny, nz);
        h.mesh.rotation.y = Math.atan2(-Math.sin(angle) * Math.sign(h.speed), Math.cos(angle) * Math.sign(h.speed));
        h.mesh.rotation.z = -0.14 * Math.sign(h.speed);
      }

      if (!this.soloContainerMode) {
        this.ai.update(dt, this.alliedShips, this.enemyShips, this.projectiles, this.autoFireAllies);
        this.projectiles.update(
          dt,
          allShips,
          (_att, victim, kind) => {
            const dist = this.engine.camera.position.distanceTo(victim.position);
            const prox = THREE.MathUtils.clamp(1.2 - dist / 280, 0.15, 1.0);
            this.engine.addCameraShake((kind === 'shell' ? 0.35 : 0.7) * prox);
            this.sound.playExplosion(prox);
          },
          (sunkShip) => {
            this.engine.addCameraShake(1.6);
            this.sound.playExplosion(1.4);
            if (sunkShip === this.selectedShip) {
              const nextAlive = this.alliedShips.find((s) => s.alive);
              if (nextAlive) this.selectShip(nextAlive);
            }
            this._checkBattleEnd();
          }
        );
      }
      this.vfx.update(dt);

      if (this._restartTimer > 0) {
        this._restartTimer -= dt;
        if (this._restartTimer <= 0) this.resetBattle();
      }

      if (this.selectedShip && this.selectedShip.waypoint) {
        this.waypointMarker.visible = true;
        this.waypointMarker.position.set(this.selectedShip.waypoint.x, 0.35, this.selectedShip.waypoint.z);
        this.waypointMarker.rotation.z += dt * 1.5;
      } else {
        this.waypointMarker.visible = false;
      }
    }

    this.cameraCtrl.update(rawDt, this.selectedShip);
    this.hud.update(this.alliedShips, this.enemyShips, this.selectedShip);
    this.engine.render(rawDt);
  }

  _checkBattleEnd() {
    const alliesAlive = this.alliedShips.some((s) => s.alive);
    const enemiesAlive = this.enemyShips.some((s) => s.alive);
    if (!enemiesAlive) {
      this.hud.showBanner(true);
    } else if (!alliesAlive) {
      this.hud.showBanner(false);
    }
  }
}

new AplicacionBatallaNaval();
